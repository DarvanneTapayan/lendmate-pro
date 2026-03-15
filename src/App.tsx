import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Users, 
  HandCoins, 
  ReceiptText, 
  TrendingUp, 
  LogOut, 
  Menu, 
  X,
  Plus,
  Search,
  Download,
  Calendar,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  Clock,
  ChevronRight,
  ArrowUpRight,
  ArrowDownLeft,
  Wallet
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Pages (to be implemented)
import Dashboard from './pages/Dashboard';
import Borrowers from './pages/Borrowers';
import Loans from './pages/Loans';
import Payments from './pages/Payments';
import Collections from './pages/Collections';
import Analytics from './pages/Analytics';
import Login from './pages/Login';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    fetch('/api/me')
      .then(res => {
        if (res.ok) setAuthenticated(true);
        else setAuthenticated(false);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="h-screen w-screen flex items-center justify-center bg-matte-black">
    <motion.div 
      animate={{ rotate: 360 }}
      transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
      className="w-12 h-12 border-4 border-neon-green border-t-transparent rounded-full"
    />
  </div>;

  if (!authenticated) return <Navigate to="/login" />;

  return <>{children}</>;
};

const Sidebar = ({ isOpen, setIsOpen }: { isOpen: boolean, setIsOpen: (v: boolean) => void }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const menuItems = [
    { name: 'Dashboard', icon: LayoutDashboard, path: '/' },
    { name: 'Borrowers', icon: Users, path: '/borrowers' },
    { name: 'Loans', icon: HandCoins, path: '/loans' },
    { name: 'Payments', icon: ReceiptText, path: '/payments' },
    { name: 'Collections', icon: Calendar, path: '/collections' },
    { name: 'Analytics', icon: TrendingUp, path: '/analytics' },
  ];

  const handleLogout = async () => {
    await fetch('/api/logout', { method: 'POST' });
    navigate('/login');
  };

  return (
    <>
      {/* Mobile Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ x: isOpen ? 0 : (typeof window !== 'undefined' && window.innerWidth >= 1024 ? 0 : -300) }}
        className={cn(
          "fixed top-0 left-0 bottom-0 w-72 bg-card-bg border-r border-card-border z-50 transition-transform lg:translate-x-0 lg:static",
          !isOpen && "hidden lg:block"
        )}
      >
        <div className="flex flex-col h-full p-6">
          <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 bg-neon-green rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(0,255,136,0.3)]">
              <HandCoins className="text-black w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">LendMate <span className="text-neon-green">Pro</span></h1>
          </div>

          <nav className="flex-1 space-y-2">
            {menuItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-xl transition-all group",
                    isActive 
                      ? "bg-neon-green/10 text-neon-green" 
                      : "text-gray-400 hover:bg-white/5 hover:text-white"
                  )}
                >
                  <item.icon className={cn("w-5 h-5", isActive ? "text-neon-green" : "group-hover:text-white")} />
                  <span className="font-medium">{item.name}</span>
                  {isActive && (
                    <motion.div 
                      layoutId="active-pill"
                      className="ml-auto w-1.5 h-1.5 bg-neon-green rounded-full shadow-[0_0_10px_rgba(0,255,136,0.5)]"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <button
            onClick={handleLogout}
            className="mt-auto flex items-center gap-3 px-4 py-3 rounded-xl text-gray-400 hover:bg-red-500/10 hover:text-red-500 transition-all"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </motion.aside>
    </>
  );
};

export default function App() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <div className="flex h-screen overflow-hidden">
                <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />
                
                <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
                  <header className="h-16 flex items-center justify-between px-6 border-b border-card-border bg-matte-black/50 backdrop-blur-md lg:hidden">
                    <button onClick={() => setIsSidebarOpen(true)} className="p-2 -ml-2 text-gray-400">
                      <Menu className="w-6 h-6" />
                    </button>
                    <h1 className="text-lg font-bold">LendMate <span className="text-neon-green">Pro</span></h1>
                    <div className="w-10" />
                  </header>

                  <div className="flex-1 overflow-y-auto p-6 lg:p-10">
                    <Routes>
                      <Route path="/" element={<Dashboard />} />
                      <Route path="/borrowers" element={<Borrowers />} />
                      <Route path="/loans" element={<Loans />} />
                      <Route path="/payments" element={<Payments />} />
                      <Route path="/collections" element={<Collections />} />
                      <Route path="/analytics" element={<Analytics />} />
                    </Routes>
                  </div>
                </main>
              </div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </Router>
  );
}
