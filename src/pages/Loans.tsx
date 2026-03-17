import React, { useState, useEffect } from 'react';
import { Plus, Search, Calendar, DollarSign, Percent, Clock, X, Download, Trash2, Edit2, AlertCircle, CheckCircle2, FileText } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Loan, Borrower } from '../types';
import { format, addDays, addWeeks, addMonths, differenceInMonths, differenceInDays, parseISO } from 'date-fns';
import { calculateLoanDetails } from '../utils/loanUtils';
import { toPng } from 'html-to-image';
import Papa from 'papaparse';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

import { collection, onSnapshot, query, where, addDoc, updateDoc, deleteDoc, doc, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useFirebase, handleFirestoreError, OperationType } from '../context/FirebaseContext';

export default function Loans() {
  const { user } = useFirebase();
  const [loans, setLoans] = useState<Loan[]>([]);
  const [borrowers, setBorrowers] = useState<Borrower[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'paid' | 'overdue'>('all');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);
  const [exportingLoan, setExportingLoan] = useState<Loan | null>(null);
  const receiptRef = React.useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (!user) return;

    const qLoans = query(collection(db, 'loans'), where('uid', '==', user.uid), orderBy('created_at', 'desc'));
    const qBorrowers = query(collection(db, 'borrowers'), where('uid', '==', user.uid));
    const qPayments = query(collection(db, 'payments'), where('uid', '==', user.uid));

    const unsubLoans = onSnapshot(qLoans, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Loan));
      setLoans(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'loans'));

    const unsubBorrowers = onSnapshot(qBorrowers, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Borrower));
      setBorrowers(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'borrowers'));

    const unsubPayments = onSnapshot(qPayments, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPayments(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'payments'));

    setLoading(false);
    return () => {
      unsubLoans();
      unsubBorrowers();
      unsubPayments();
    };
  }, [user]);

  // Auto-calculate total repayable based on duration
  useEffect(() => {
    const amount = parseFloat(formData.amount) || 0;
    const rate = parseFloat(formData.interest_rate) || 0;
    
    if (formData.start_date) {
      const details = calculateLoanDetails(amount, rate, formData.start_date, formData.schedule);
      setFormData(prev => ({ ...prev, total_repayable: details.totalDue }));
    } else {
      const total = amount + (amount * (rate / 100));
      setFormData(prev => ({ ...prev, total_repayable: total }));
    }
  }, [formData.amount, formData.interest_rate, formData.start_date, formData.schedule]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      const amount = parseFloat(formData.amount);
      const interest_rate = parseFloat(formData.interest_rate);
      const loanData = {
        ...formData,
        amount,
        interest_rate,
        status: 'active' as const,
        uid: user.uid,
        created_at: new Date().toISOString()
      };

      if (editingLoan) {
        const docRef = doc(db, 'loans', editingLoan.id);
        await updateDoc(docRef, loanData);
      } else {
        await addDoc(collection(db, 'loans'), loanData);
      }
      closeModal();
    } catch (err) {
      handleFirestoreError(err, editingLoan ? OperationType.UPDATE : OperationType.CREATE, 'loans');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this loan?')) return;
    try {
      await deleteDoc(doc(db, 'loans', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'loans');
    }
  };

  const openModal = (loan?: Loan) => {
    if (loan) {
      setEditingLoan(loan);
      setFormData({
        borrower_id: loan.borrower_id,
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

  const exportReceipt = async (loan: Loan) => {
    setExportingLoan(loan);
    // Wait for state update and render
    setTimeout(async () => {
      if (receiptRef.current) {
        try {
          const dataUrl = await toPng(receiptRef.current, {
            cacheBust: true,
            backgroundColor: '#0a0a0a',
            style: {
              borderRadius: '0',
            }
          });
          const link = document.createElement('a');
          link.download = `receipt-${loan.borrower_name?.replace(/\s+/g, '-').toLowerCase()}-${format(new Date(), 'yyyyMMdd')}.png`;
          link.href = dataUrl;
          link.click();
        } catch (err) {
          console.error('Error exporting receipt:', err);
        } finally {
          setExportingLoan(null);
        }
      }
    }, 100);
  };

  const enrichedLoans = loans.map(loan => {
    const borrower = borrowers.find(b => b.id === loan.borrower_id);
    const loanPayments = payments.filter(p => p.loan_id === loan.id);
    const totalPaid = loanPayments.reduce((sum, p) => sum + p.amount, 0);
    return {
      ...loan,
      borrower_name: borrower?.name || 'Unknown',
      total_paid: totalPaid
    };
  });

  const filteredLoans = enrichedLoans.filter(l => {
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
              filteredLoans.map((loan) => {
                const liveDetails = calculateLoanDetails(loan.amount, loan.interest_rate, loan.start_date, loan.schedule);
                return (
                  <motion.div
                    key={loan.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="card flex flex-col md:flex-row md:items-center gap-6 group"
                  >
                    <div className="flex-1 grid grid-cols-2 md:grid-cols-5 gap-6">
                      <div>
                        <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Borrower</div>
                        <div className="font-bold text-lg">{loan.borrower_name}</div>
                        <div className="text-[10px] text-gray-500">Lent: {format(parseISO(loan.start_date), 'MMM dd, yyyy')}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Principal</div>
                        <div className="font-bold text-lg">₱{loan.amount.toLocaleString()}</div>
                        <div className="text-xs text-neon-green">{loan.interest_rate}% per {loan.schedule.replace('-', ' ')}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Live Status</div>
                        <div className="font-bold text-lg">{liveDetails.daysPassed} Days</div>
                        <div className="text-xs text-gray-400">{liveDetails.periods} Period(s) passed</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Total Due</div>
                        <div className="font-bold text-lg text-neon-green">₱{liveDetails.totalDue.toLocaleString()}</div>
                        <div className="text-[10px] text-gray-400">Paid: ₱{(loan.total_paid || 0).toLocaleString()}</div>
                        <div className="text-[10px] font-bold text-neon-green">Balance: ₱{Math.max(0, liveDetails.totalDue - (loan.total_paid || 0)).toLocaleString()}</div>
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
                      <button onClick={() => exportReceipt(loan)} title="Export Receipt" className="btn-secondary p-2.5 text-neon-green border-neon-green/20">
                        <FileText className="w-4 h-4" />
                      </button>
                      <button onClick={() => openModal(loan)} className="btn-secondary p-2.5">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(loan.id)} className="p-2.5 bg-red-500/5 hover:bg-red-500/10 rounded-xl text-red-500 transition-colors border border-red-500/10">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                );
              })
          )}
        </div>
      )}

      {/* Hidden Receipt Template */}
      <div className="fixed -left-[9999px] top-0">
        {exportingLoan && (
          <div 
            ref={receiptRef}
            className="w-[500px] bg-[#0a0a0a] text-white p-10 border border-white/10"
          >
            <div className="text-center mb-8 border-b border-white/10 pb-6">
              <h1 className="text-3xl font-bold text-neon-green mb-1">LOAN RECEIPT</h1>
              <p className="text-gray-500 text-sm uppercase tracking-widest">Official Transaction Record</p>
            </div>

            <div className="space-y-8">
              <div className="flex justify-between items-end">
                <div>
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Borrower Name</p>
                  <p className="text-2xl font-bold tracking-tight">{exportingLoan.borrower_name}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Receipt No.</p>
                  <p className="font-mono text-sm">#{exportingLoan.id.toString().padStart(6, '0')}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-8 py-8 border-y border-white/10">
                <div>
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-2">Principal Amount</p>
                  <p className="text-3xl font-bold text-white">₱{exportingLoan.amount.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-2">Interest Rate</p>
                  <p className="text-3xl font-bold text-white">
                    {exportingLoan.interest_rate}% 
                    <span className="text-xs text-gray-500 font-normal ml-2 uppercase tracking-widest">/ {exportingLoan.schedule}</span>
                  </p>
                </div>
              </div>

              {/* Timeline Section */}
              <div className="bg-white/5 rounded-2xl p-6 border border-white/5">
                <div className="grid grid-cols-3 gap-6">
                  <div className="space-y-1">
                    <p className="text-[9px] text-gray-500 uppercase tracking-widest">Date Lent</p>
                    <p className="text-sm font-bold">{format(parseISO(exportingLoan.start_date), 'MMM dd, yyyy')}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[9px] text-gray-500 uppercase tracking-widest">Days Passed</p>
                    <p className="text-sm font-bold">{calculateLoanDetails(exportingLoan.amount, exportingLoan.interest_rate, exportingLoan.start_date, exportingLoan.schedule).daysPassed} Days</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[9px] text-gray-500 uppercase tracking-widest">Periods</p>
                    <p className="text-sm font-bold">{calculateLoanDetails(exportingLoan.amount, exportingLoan.interest_rate, exportingLoan.start_date, exportingLoan.schedule).periods}</p>
                  </div>
                </div>
              </div>

              {/* Financial Summary */}
              <div className="space-y-4 px-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-500 uppercase tracking-widest text-[10px]">Total Interest Accrued</span>
                  <span className="font-bold">₱{calculateLoanDetails(exportingLoan.amount, exportingLoan.interest_rate, exportingLoan.start_date, exportingLoan.schedule).totalInterest.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-500 uppercase tracking-widest text-[10px]">Total Amount Paid</span>
                  <span className="font-bold text-neon-green">₱{(exportingLoan.total_paid || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center text-sm pt-4 border-t border-white/5">
                  <span className="text-gray-500 uppercase tracking-widest text-[10px]">Remaining Balance</span>
                  <span className="font-bold">₱{Math.max(0, calculateLoanDetails(exportingLoan.amount, exportingLoan.interest_rate, exportingLoan.start_date, exportingLoan.schedule).totalDue - (exportingLoan.total_paid || 0)).toLocaleString()}</span>
                </div>
              </div>

              <div className="mt-8 pt-8 border-t-2 border-dashed border-white/10">
                <div className="flex justify-between items-center bg-neon-green/5 p-6 rounded-2xl border border-neon-green/10">
                  <span className="text-sm font-bold uppercase tracking-[0.2em] text-neon-green">Total Payable</span>
                  <span className="text-4xl font-bold text-neon-green">
                    ₱{Math.max(0, calculateLoanDetails(exportingLoan.amount, exportingLoan.interest_rate, exportingLoan.start_date, exportingLoan.schedule).totalDue - (exportingLoan.total_paid || 0)).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-12 text-center">
              <p className="text-[10px] text-gray-600 uppercase tracking-[0.2em] mb-4">Thank you for your business</p>
              <div className="w-32 h-px bg-white/10 mx-auto mb-2"></div>
              <p className="text-[8px] text-gray-700">Generated by Lending System Pro</p>
            </div>
          </div>
        )}
      </div>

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
                      <option value="15-days">15 Days</option>
                      <option value="monthly">Monthly</option>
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
                    <div className="text-sm font-medium text-gray-400">Initial Total Due</div>
                    <div className="text-2xl font-bold text-neon-green">₱{formData.total_repayable.toLocaleString()}</div>
                  </div>
                  <p className="text-[10px] text-gray-500 italic">
                    * Calculation: Principal + (Principal * {formData.interest_rate}% * Periods). 
                    Currently {
                      formData.start_date 
                        ? calculateLoanDetails(parseFloat(formData.amount) || 0, parseFloat(formData.interest_rate) || 0, formData.start_date, formData.schedule).periods
                        : 1
                    } period(s) applied.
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
