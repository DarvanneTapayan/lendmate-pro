import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";

dotenv.config();

const db = new Database("lending.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT
  );

  CREATE TABLE IF NOT EXISTS borrowers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    address TEXT,
    id_note TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS loans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    borrower_id INTEGER,
    amount REAL NOT NULL,
    interest_rate REAL NOT NULL,
    start_date TEXT NOT NULL,
    due_date TEXT NOT NULL,
    schedule TEXT NOT NULL, -- 'daily', 'weekly', 'monthly', 'custom'
    total_repayable REAL NOT NULL,
    status TEXT DEFAULT 'active', -- 'active', 'paid', 'overdue'
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (borrower_id) REFERENCES borrowers(id)
  );

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    loan_id INTEGER,
    amount REAL NOT NULL,
    date TEXT NOT NULL,
    method TEXT NOT NULL, -- 'cash', 'gcash', 'bank'
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (loan_id) REFERENCES loans(id)
  );
`);

// Create default admin if not exists
const adminCount = db.prepare("SELECT count(*) as count FROM admins").get() as { count: number };
if (adminCount.count === 0) {
  const password = process.env.ADMIN_PASSWORD || "admin123";
  const hashedPassword = bcrypt.hashSync(password, 10);
  db.prepare("INSERT INTO admins (username, password) VALUES (?, ?)").run("admin", hashedPassword);
  console.log("Default admin created: admin / " + password);
}

const app = express();
app.use(express.json());
app.use(cookieParser());

const JWT_SECRET = process.env.JWT_SECRET || "supersecret";

// Auth Middleware
const authenticate = (req: any, res: any, next: any) => {
  const token = req.cookies.token;
  if (!token) return res.status(401).json({ error: "Unauthorized" });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: "Invalid token" });
  }
};

// Auth Routes
app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  const admin = db.prepare("SELECT * FROM admins WHERE username = ?").get(username) as any;

  if (admin && bcrypt.compareSync(password, admin.password)) {
    const token = jwt.sign({ id: admin.id, username: admin.username }, JWT_SECRET, { expiresIn: "24h" });
    res.cookie("token", token, { httpOnly: true, secure: true, sameSite: "none" });
    res.json({ message: "Logged in" });
  } else {
    res.status(401).json({ error: "Invalid credentials" });
  }
});

app.post("/api/logout", (req, res) => {
  res.clearCookie("token");
  res.json({ message: "Logged out" });
});

app.get("/api/me", authenticate, (req: any, res) => {
  res.json({ username: req.user.username });
});

// Borrower Routes
app.get("/api/borrowers", authenticate, (req, res) => {
  const borrowers = db.prepare("SELECT * FROM borrowers ORDER BY name ASC").all();
  res.json(borrowers);
});

app.post("/api/borrowers", authenticate, (req, res) => {
  const { name, phone, address, id_note, notes } = req.body;
  const result = db.prepare("INSERT INTO borrowers (name, phone, address, id_note, notes) VALUES (?, ?, ?, ?, ?)").run(name, phone, address, id_note, notes);
  res.json({ id: result.lastInsertRowid });
});

app.put("/api/borrowers/:id", authenticate, (req, res) => {
  const { name, phone, address, id_note, notes } = req.body;
  db.prepare("UPDATE borrowers SET name = ?, phone = ?, address = ?, id_note = ?, notes = ? WHERE id = ?").run(name, phone, address, id_note, notes, req.params.id);
  res.json({ message: "Updated" });
});

app.delete("/api/borrowers/:id", authenticate, (req, res) => {
  db.prepare("DELETE FROM borrowers WHERE id = ?").run(req.params.id);
  res.json({ message: "Deleted" });
});

// Loan Routes
app.get("/api/loans", authenticate, (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  db.prepare("UPDATE loans SET status = 'overdue' WHERE due_date < ? AND status = 'active'").run(today);
  
  const loans = db.prepare(`
    SELECT 
      loans.*, 
      borrowers.name as borrower_name,
      COALESCE((SELECT SUM(amount) FROM payments WHERE loan_id = loans.id), 0) as total_paid
    FROM loans 
    JOIN borrowers ON loans.borrower_id = borrowers.id 
    ORDER BY loans.created_at DESC
  `).all();
  res.json(loans);
});

app.post("/api/loans", authenticate, (req, res) => {
  const { borrower_id, amount, interest_rate, start_date, due_date, schedule, total_repayable } = req.body;
  const result = db.prepare(`
    INSERT INTO loans (borrower_id, amount, interest_rate, start_date, due_date, schedule, total_repayable) 
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(borrower_id, amount, interest_rate, start_date, due_date, schedule, total_repayable);
  res.json({ id: result.lastInsertRowid });
});

app.put("/api/loans/:id", authenticate, (req, res) => {
  const { amount, interest_rate, start_date, due_date, schedule, total_repayable, status } = req.body;
  db.prepare(`
    UPDATE loans SET amount = ?, interest_rate = ?, start_date = ?, due_date = ?, schedule = ?, total_repayable = ?, status = ? 
    WHERE id = ?
  `).run(amount, interest_rate, start_date, due_date, schedule, total_repayable, status, req.params.id);
  res.json({ message: "Updated" });
});

app.delete("/api/loans/:id", authenticate, (req, res) => {
  db.prepare("DELETE FROM loans WHERE id = ?").run(req.params.id);
  res.json({ message: "Deleted" });
});

// Payment Routes
app.get("/api/payments", authenticate, (req, res) => {
  const payments = db.prepare(`
    SELECT payments.*, borrowers.name as borrower_name, loans.amount as loan_amount
    FROM payments 
    JOIN loans ON payments.loan_id = loans.id 
    JOIN borrowers ON loans.borrower_id = borrowers.id
    ORDER BY payments.date DESC
  `).all();
  res.json(payments);
});

app.get("/api/loans/:id/payments", authenticate, (req, res) => {
  const payments = db.prepare("SELECT * FROM payments WHERE loan_id = ? ORDER BY date DESC").all(req.params.id);
  res.json(payments);
});

app.post("/api/payments", authenticate, (req, res) => {
  const { loan_id, amount, date, method, notes } = req.body;
  const result = db.prepare("INSERT INTO payments (loan_id, amount, date, method, notes) VALUES (?, ?, ?, ?, ?)").run(loan_id, amount, date, method, notes);
  
  // Check if loan is fully paid
  const loan = db.prepare("SELECT total_repayable FROM loans WHERE id = ?").get(loan_id) as any;
  const totalPaid = db.prepare("SELECT SUM(amount) as total FROM payments WHERE loan_id = ?").get(loan_id) as any;
  
  if (totalPaid.total >= loan.total_repayable) {
    db.prepare("UPDATE loans SET status = 'paid' WHERE id = ?").run(loan_id);
  }

  res.json({ id: result.lastInsertRowid });
});

app.delete("/api/payments/:id", authenticate, (req, res) => {
  const payment = db.prepare("SELECT loan_id FROM payments WHERE id = ?").get(req.params.id) as any;
  db.prepare("DELETE FROM payments WHERE id = ?").run(req.params.id);
  
  // Re-check loan status
  if (payment) {
    const loan = db.prepare("SELECT total_repayable FROM loans WHERE id = ?").get(payment.loan_id) as any;
    const totalPaid = db.prepare("SELECT SUM(amount) as total FROM payments WHERE loan_id = ?").get(payment.loan_id) as any;
    if ((totalPaid.total || 0) < loan.total_repayable) {
      db.prepare("UPDATE loans SET status = 'active' WHERE id = ?").run(payment.loan_id);
    }
  }
  
  res.json({ message: "Deleted" });
});

// Dashboard Stats
app.get("/api/stats", authenticate, (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  db.prepare("UPDATE loans SET status = 'overdue' WHERE due_date < ? AND status = 'active'").run(today);

  const totalLent = db.prepare("SELECT SUM(amount) as total FROM loans").get() as any;
  const totalRepayable = db.prepare("SELECT SUM(total_repayable) as total FROM loans").get() as any;
  const totalCollected = db.prepare("SELECT SUM(amount) as total FROM payments").get() as any;
  const activeLoans = db.prepare("SELECT count(*) as count FROM loans WHERE status = 'active'").get() as any;
  const overdueLoans = db.prepare("SELECT count(*) as count FROM loans WHERE status = 'overdue'").get() as any;
  
  const dueToday = db.prepare("SELECT count(*) as count FROM loans WHERE due_date = ? AND status = 'active'").get(today) as any;

  res.json({
    totalLent: totalLent.total || 0,
    totalCollected: totalCollected.total || 0,
    totalInterest: (totalRepayable.total || 0) - (totalLent.total || 0),
    activeLoans: activeLoans.count || 0,
    overdueLoans: overdueLoans.count || 0,
    dueToday: dueToday.count || 0
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
