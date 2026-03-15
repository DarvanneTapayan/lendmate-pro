import React, { useState, useEffect } from 'react';
import { Plus, Search, Calendar, DollarSign, Percent, Clock, X, Download, Trash2, Edit2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Loan, Borrower } from '../types';
import { format, addDays, addWeeks, addMonths, differenceInMonths, parseISO } from 'date-fns';
import Papa from 'papaparse';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function Loans() {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [borrowers, setBorrowers] = useState<Borrower[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'paid' | 'overdue'>('all');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    borrower_id: '',
    amount: '',
    interest_rate: '10',
    start_date: format(new Date(), 'yyyy-MM-dd'),
    due_date: '',
    schedule: 'monthly' as const,
    total_repayable: 0
  });

  const fetchData = async () => {
    try {
      const [loansRes, borrowersRes] = await Promise.all([
        fetch('/api/loans'),
        fetch('/api/borrowers')
      ]);
      setLoans(await loansRes.json());
      setBorrowers(await borrowersRes.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Auto-calculate total repayable based on duration
  useEffect(() => {
    const amount = parseFloat(formData.amount) || 0;
    const rate = parseFloat(formData.interest_rate) || 0;
    
    if (formData.start_date && formData.due_date) {
      try {
        const start = parseISO(formData.start_date);
        const due = parseISO(formData.due_date);
        
        if (isNaN(start.getTime()) || isNaN(due.getTime())) {
          throw new Error('Invalid date');
        }

        // Calculate full months passed
        // March 15 to April 15 = 1 month
        const months = Math.max(0, differenceInMonths(due, start));
        
        // Formula: Principal + (Principal * Rate% * (1 + Months))
        // 1 is for the immediate application, Months is for the duration
        const totalInterestRate = (rate / 100) * (1 + months);
        const total = amount * (1 + totalInterestRate);
        
        setFormData(prev => ({ ...prev, total_repayable: total }));
      } catch (err) {
        // Fallback if dates are invalid
        const total = amount + (amount * (rate / 100));
        setFormData(prev => ({ ...prev, total_repayable: total }));
      }
    } else {
      const total = amount + (amount * (rate / 100));
      setFormData(prev => ({ ...prev, total_repayable: total }));
    }
  }, [formData.amount, formData.interest_rate, formData.start_date, formData.due_date]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingLoan ? `/api/loans/${editingLoan.id}` : '/api/loans';
    const method = editingLoan ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        fetchData();
        closeModal();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this loan?')) return;
    try {
      const res = await fetch(`/api/loans/${id}`, { method: 'DELETE' });
      if (res.ok) fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const openModal = (loan?: Loan) => {
    if (loan) {
      setEditingLoan(loan);
      setFormData({
        borrower_id: loan.borrower_id.toString(),
        amount: loan.amount.toString(),
        interest_rate: loan.interest_rate.toString(),
        start_date: loan.start_date,
        due_date: loan.due_date,
        schedule: loan.schedule,
        total_repayable: loan.total_repayable
      });
    } else {
      setEditingLoan(null);
      setFormData({
        borrower_id: '',
        amount: '',
        interest_rate: '10',
        start_date: format(new Date(), 'yyyy-MM-dd'),
        due_date: '',
        schedule: 'monthly',
        total_repayable: 0
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingLoan(null);
  };

  const exportCSV = () => {
    const csv = Papa.unparse(loans);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'loans.csv');
    link.click();
  };

  const filteredLoans = loans.filter(l => {
    const matchesSearch = l.borrower_name?.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' || l.status === filter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold mb-2">Loan Management</h1>
          <p className="text-gray-400">Create and track active loans and schedules.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={exportCSV} className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" /> Export
          </button>
          <button onClick={() => openModal()} className="btn-primary flex items-center gap-2">
            <Plus className="w-5 h-5" /> New Loan
          </button>
        </div>
      </header>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
          <input
            type="text"
            placeholder="Search by borrower..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field w-full pl-12 py-3"
          />
        </div>
        <div className="flex gap-2">
          {(['all', 'active', 'paid', 'overdue'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "px-4 py-2 rounded-xl text-sm font-medium capitalize transition-all",
                filter === f ? "bg-neon-green text-black" : "bg-white/5 text-gray-400 hover:bg-white/10"
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-10 h-10 border-4 border-neon-green border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredLoans.length === 0 ? (
            <div className="card text-center py-20 text-gray-500">No loans found matching your criteria.</div>
          ) : (
            filteredLoans.map((loan) => (
              <motion.div
                key={loan.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="card flex flex-col md:flex-row md:items-center gap-6 group"
              >
                <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-6">
                  <div>
                    <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Borrower</div>
                    <div className="font-bold text-lg">{loan.borrower_name}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Amount</div>
                    <div className="font-bold text-lg">₱{loan.amount.toLocaleString()}</div>
                    <div className="text-xs text-neon-green">+{loan.interest_rate}% Interest</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Due Date</div>
                    <div className="font-bold text-lg">{format(new Date(loan.due_date), 'MMM dd, yyyy')}</div>
                    <div className="text-xs text-gray-500 capitalize">{loan.schedule} schedule</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Status</div>
                    <div className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider",
                      loan.status === 'active' ? "bg-blue-400/10 text-blue-400" :
                      loan.status === 'paid' ? "bg-neon-green/10 text-neon-green" :
                      "bg-red-400/10 text-red-400"
                    )}>
                      {loan.status === 'active' && <Clock className="w-3 h-3" />}
                      {loan.status === 'paid' && <CheckCircle2 className="w-3 h-3" />}
                      {loan.status === 'overdue' && <AlertCircle className="w-3 h-3" />}
                      {loan.status}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 md:opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openModal(loan)} className="btn-secondary p-2.5">
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(loan.id)} className="p-2.5 bg-red-500/5 hover:bg-red-500/10 rounded-xl text-red-500 transition-colors border border-red-500/10">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeModal} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-card-bg border border-card-border rounded-3xl p-8 shadow-2xl overflow-y-auto max-h-[90vh]"
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-bold">{editingLoan ? 'Edit Loan' : 'Create New Loan'}</h2>
                <button onClick={closeModal} className="p-2 hover:bg-white/5 rounded-full transition-colors"><X className="w-6 h-6" /></button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-400">Select Borrower</label>
                    <select
                      required
                      className="input-field w-full appearance-none"
                      value={formData.borrower_id}
                      onChange={e => setFormData({ ...formData, borrower_id: e.target.value })}
                    >
                      <option value="">Select a borrower...</option>
                      {borrowers.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-400">Payment Schedule</label>
                    <select
                      className="input-field w-full appearance-none"
                      value={formData.schedule}
                      onChange={e => setFormData({ ...formData, schedule: e.target.value as any })}
                    >
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-400">Loan Amount (₱)</label>
                    <div className="relative">
                      <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                      <input
                        required
                        type="number"
                        className="input-field w-full pl-10"
                        value={formData.amount}
                        onChange={e => setFormData({ ...formData, amount: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-400">Interest Rate (%)</label>
                    <div className="relative">
                      <Percent className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                      <input
                        required
                        type="number"
                        className="input-field w-full pl-10"
                        value={formData.interest_rate}
                        onChange={e => setFormData({ ...formData, interest_rate: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-400">Start Date</label>
                    <input
                      required
                      type="date"
                      className="input-field w-full"
                      value={formData.start_date}
                      onChange={e => setFormData({ ...formData, start_date: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-400">Due Date</label>
                    <input
                      required
                      type="date"
                      className="input-field w-full"
                      value={formData.due_date}
                      onChange={e => setFormData({ ...formData, due_date: e.target.value })}
                    />
                  </div>
                </div>

                <div className="p-6 bg-neon-green/5 border border-neon-green/20 rounded-2xl">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-sm font-medium text-gray-400">Total Repayable Amount</div>
                    <div className="text-2xl font-bold text-neon-green">₱{formData.total_repayable.toLocaleString()}</div>
                  </div>
                  <p className="text-[10px] text-gray-500 italic">
                    * Includes immediate {formData.interest_rate}% interest + {formData.interest_rate}% for every full month ({
                      formData.start_date && formData.due_date 
                        ? Math.max(0, differenceInMonths(parseISO(formData.due_date), parseISO(formData.start_date)))
                        : 0
                    } months).
                  </p>
                </div>

                <div className="pt-4 flex gap-4">
                  <button type="button" onClick={closeModal} className="btn-secondary flex-1">Cancel</button>
                  <button type="submit" className="btn-primary flex-1">
                    {editingLoan ? 'Update Loan' : 'Create Loan'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
