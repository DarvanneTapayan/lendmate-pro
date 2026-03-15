import React, { useState, useEffect } from 'react';
import { Plus, Search, Calendar, DollarSign, Wallet, X, Download, Trash2, ArrowDownLeft, ReceiptText } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Payment, Loan, Borrower } from '../types';
import { format } from 'date-fns';
import Papa from 'papaparse';

import { collection, onSnapshot, query, where, addDoc, deleteDoc, doc, orderBy, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useFirebase, handleFirestoreError, OperationType } from '../context/FirebaseContext';

export default function Payments() {
  const { user } = useFirebase();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [borrowers, setBorrowers] = useState<Borrower[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    loan_id: '',
    amount: '',
    date: format(new Date(), 'yyyy-MM-dd'),
    method: 'cash' as const,
    notes: ''
  });

  useEffect(() => {
    if (!user) return;

    const qPayments = query(collection(db, 'payments'), where('uid', '==', user.uid), orderBy('date', 'desc'));
    const qLoans = query(collection(db, 'loans'), where('uid', '==', user.uid));
    const qBorrowers = query(collection(db, 'borrowers'), where('uid', '==', user.uid));

    const unsubPayments = onSnapshot(qPayments, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPayments(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'payments'));

    const unsubLoans = onSnapshot(qLoans, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Loan));
      setLoans(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'loans'));

    const unsubBorrowers = onSnapshot(qBorrowers, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Borrower));
      setBorrowers(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'borrowers'));

    setLoading(false);
    return () => {
      unsubPayments();
      unsubLoans();
      unsubBorrowers();
    };
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      const amount = parseFloat(formData.amount);
      await addDoc(collection(db, 'payments'), {
        ...formData,
        amount,
        uid: user.uid,
        created_at: new Date().toISOString()
      });

      // Update loan status if fully paid
      const loanRef = doc(db, 'loans', formData.loan_id);
      const loanSnap = await getDoc(loanRef);
      if (loanSnap.exists()) {
        const loanData = loanSnap.data() as Loan;
        const loanPayments = payments.filter(p => p.loan_id === formData.loan_id);
        const totalPaid = loanPayments.reduce((sum, p) => sum + p.amount, 0) + amount;

        if (totalPaid >= loanData.total_repayable) {
          await updateDoc(loanRef, { status: 'paid' });
        }
      }

      closeModal();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'payments');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this payment record?')) return;
    try {
      const payment = payments.find(p => p.id === id);
      await deleteDoc(doc(db, 'payments', id));

      // Re-check loan status
      if (payment) {
        const loanRef = doc(db, 'loans', payment.loan_id);
        const loanSnap = await getDoc(loanRef);
        if (loanSnap.exists()) {
          const loanData = loanSnap.data() as Loan;
          const loanPayments = payments.filter(p => p.loan_id === payment.loan_id && p.id !== id);
          const totalPaid = loanPayments.reduce((sum, p) => sum + p.amount, 0);

          if (totalPaid < loanData.total_repayable && loanData.status === 'paid') {
            await updateDoc(loanRef, { status: 'active' });
          }
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'payments');
    }
  };

  const openModal = () => {
    setFormData({
      loan_id: '',
      amount: '',
      date: format(new Date(), 'yyyy-MM-dd'),
      method: 'cash',
      notes: ''
    });
    setIsModalOpen(true);
  };

  const closeModal = () => setIsModalOpen(false);

  const exportCSV = () => {
    const csv = Papa.unparse(payments);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'payments.csv');
    link.click();
  };

  const enrichedPayments = payments.map(payment => {
    const loan = loans.find(l => l.id === payment.loan_id);
    const borrower = borrowers.find(b => b.id === loan?.borrower_id);
    return {
      ...payment,
      borrower_name: borrower?.name || 'Unknown'
    };
  });

  const filteredPayments = enrichedPayments.filter(p => 
    p.borrower_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold mb-2">Payment Tracking</h1>
          <p className="text-gray-400">Record collections and view payment history.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={exportCSV} className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" /> Export
          </button>
          <button onClick={openModal} className="btn-primary flex items-center gap-2">
            <Plus className="w-5 h-5" /> Record Payment
          </button>
        </div>
      </header>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
        <input
          type="text"
          placeholder="Search by borrower name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input-field w-full pl-12 py-3"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-10 h-10 border-4 border-neon-green border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-card-border">
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Borrower</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Amount</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Method</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Notes</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border">
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-20 text-center text-gray-500">No payment records found.</td>
                  </tr>
                ) : (
                  filteredPayments.map((payment) => (
                    <tr key={payment.id} className="hover:bg-white/5 transition-colors group">
                      <td className="px-6 py-4 whitespace-nowrap font-medium">
                        {format(new Date(payment.date), 'MMM dd, yyyy')}
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-bold">{payment.borrower_name}</div>
                        <div className="text-xs text-gray-500">Loan: ₱{payment.loan_amount?.toLocaleString()}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-neon-green font-bold">
                          <ArrowDownLeft className="w-4 h-4" />
                          ₱{payment.amount.toLocaleString()}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs font-medium capitalize">
                          {payment.method}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-400 max-w-xs truncate">
                        {payment.notes || '-'}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => handleDelete(payment.id)}
                          className="p-2 text-red-500/50 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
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
              className="relative w-full max-w-lg bg-card-bg border border-card-border rounded-3xl p-8 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-bold flex items-center gap-3">
                  <ReceiptText className="text-neon-green" /> Record Payment
                </h2>
                <button onClick={closeModal} className="p-2 hover:bg-white/5 rounded-full transition-colors"><X className="w-6 h-6" /></button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">Select Active Loan</label>
                  <select
                    required
                    className="input-field w-full appearance-none"
                    value={formData.loan_id}
                    onChange={e => setFormData({ ...formData, loan_id: e.target.value })}
                  >
                    <option value="">Select a loan...</option>
                    {loans.map(l => (
                      <option key={l.id} value={l.id}>
                        {l.borrower_name} - ₱{l.amount.toLocaleString()} ({l.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-400">Amount Paid (₱)</label>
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
                    <label className="text-sm font-medium text-gray-400">Payment Method</label>
                    <div className="relative">
                      <Wallet className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                      <select
                        className="input-field w-full pl-10 appearance-none"
                        value={formData.method}
                        onChange={e => setFormData({ ...formData, method: e.target.value as any })}
                      >
                        <option value="cash">Cash</option>
                        <option value="gcash">GCash</option>
                        <option value="bank">Bank Transfer</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">Payment Date</label>
                  <input
                    required
                    type="date"
                    className="input-field w-full"
                    value={formData.date}
                    onChange={e => setFormData({ ...formData, date: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">Notes (Optional)</label>
                  <textarea
                    rows={2}
                    className="input-field w-full resize-none"
                    value={formData.notes}
                    onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  />
                </div>

                <div className="pt-4 flex gap-4">
                  <button type="button" onClick={closeModal} className="btn-secondary flex-1">Cancel</button>
                  <button type="submit" className="btn-primary flex-1">Record Payment</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
