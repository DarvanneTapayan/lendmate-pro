export interface Borrower {
  id: number;
  name: string;
  phone: string;
  address: string;
  id_note: string;
  notes: string;
  created_at: string;
}

export interface Loan {
  id: number;
  borrower_id: number;
  borrower_name?: string;
  amount: number;
  interest_rate: number;
  start_date: string;
  due_date: string;
  schedule: 'daily' | 'weekly' | '15-days' | 'monthly';
  total_repayable: number;
  total_paid?: number;
  status: 'active' | 'paid' | 'overdue';
  created_at: string;
}

export interface Payment {
  id: number;
  loan_id: number;
  borrower_name?: string;
  loan_amount?: number;
  amount: number;
  date: string;
  method: 'cash' | 'gcash' | 'bank';
  notes: string;
  created_at: string;
}

export interface Stats {
  totalLent: number;
  totalCollected: number;
  totalInterest: number;
  totalOutstanding: number;
  activeLoans: number;
  overdueLoans: number;
  dueToday: number;
}
