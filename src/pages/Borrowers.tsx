import React, { useState, useEffect } from 'react';
import { Plus, Search, Phone, MapPin, FileText, Edit2, Trash2, X, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Borrower } from '../types';
import Papa from 'papaparse';

import { collection, onSnapshot, query, where, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useFirebase, handleFirestoreError, OperationType } from '../context/FirebaseContext';

export default function Borrowers() {
  const { user } = useFirebase();
  const [borrowers, setBorrowers] = useState<Borrower[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBorrower, setEditingBorrower] = useState<Borrower | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: '',
    id_note: '',
    notes: ''
  });

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'borrowers'), where('uid', '==', user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Borrower));
      setBorrowers(data.sort((a, b) => a.name.localeCompare(b.name)));
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'borrowers');
    });

    return () => unsubscribe();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      if (editingBorrower) {
        const docRef = doc(db, 'borrowers', editingBorrower.id);
        await updateDoc(docRef, { ...formData });
      } else {
        await addDoc(collection(db, 'borrowers'), {
          ...formData,
          uid: user.uid,
          created_at: new Date().toISOString()
        });
      }
      closeModal();
    } catch (err) {
      handleFirestoreError(err, editingBorrower ? OperationType.UPDATE : OperationType.CREATE, 'borrowers');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this borrower?')) return;

    try {
      await deleteDoc(doc(db, 'borrowers', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'borrowers');
    }
  };

  const openModal = (borrower?: Borrower) => {
    if (borrower) {
      setEditingBorrower(borrower);
      setFormData({
        name: borrower.name,
        phone: borrower.phone,
        address: borrower.address,
        id_note: borrower.id_note,
        notes: borrower.notes
      });
    } else {
      setEditingBorrower(null);
      setFormData({ name: '', phone: '', address: '', id_note: '', notes: '' });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingBorrower(null);
  };

  const exportCSV = () => {
    const csv = Papa.unparse(borrowers);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'borrowers.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredBorrowers = borrowers.filter(b => 
    b.name.toLowerCase().includes(search.toLowerCase()) ||
    b.phone.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold mb-2">Borrowers</h1>
          <p className="text-gray-400">Manage your borrower database and history.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={exportCSV} className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" /> Export
          </button>
          <button onClick={() => openModal()} className="btn-primary flex items-center gap-2">
            <Plus className="w-5 h-5" /> Add Borrower
          </button>
        </div>
      </header>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
        <input
          type="text"
          placeholder="Search by name or phone..."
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
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredBorrowers.map((borrower) => (
            <motion.div
              key={borrower.id}
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="card group relative overflow-hidden"
            >
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-neon-green/10 text-neon-green rounded-2xl flex items-center justify-center font-bold text-xl">
                  {borrower.name.charAt(0)}
                </div>
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openModal(borrower)} className="p-2 bg-white/5 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors">
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(borrower.id)} className="p-2 bg-red-500/5 hover:bg-red-500/10 rounded-lg text-red-500/70 hover:text-red-500 transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <h3 className="text-xl font-bold mb-4">{borrower.name}</h3>
              
              <div className="space-y-3 text-sm text-gray-400">
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-neon-green" />
                  {borrower.phone || 'No phone'}
                </div>
                <div className="flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-neon-green" />
                  {borrower.address || 'No address'}
                </div>
                <div className="flex items-center gap-3">
                  <FileText className="w-4 h-4 text-neon-green" />
                  {borrower.id_note || 'No ID reference'}
                </div>
              </div>

              {borrower.notes && (
                <div className="mt-6 pt-6 border-t border-card-border">
                  <p className="text-xs text-gray-500 italic">"{borrower.notes}"</p>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeModal}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg bg-card-bg border border-card-border rounded-3xl p-8 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-bold">{editingBorrower ? 'Edit Borrower' : 'Add New Borrower'}</h2>
                <button onClick={closeModal} className="p-2 hover:bg-white/5 rounded-full transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-400">Full Name</label>
                    <input
                      required
                      type="text"
                      className="input-field w-full"
                      value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-gray-400">Phone Number</label>
                    <input
                      type="text"
                      className="input-field w-full"
                      value={formData.phone}
                      onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">Address</label>
                  <input
                    type="text"
                    className="input-field w-full"
                    value={formData.address}
                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">ID / Reference Note</label>
                  <input
                    type="text"
                    className="input-field w-full"
                    placeholder="e.g. Driver's License #, Passport"
                    value={formData.id_note}
                    onChange={e => setFormData({ ...formData, id_note: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-400">Notes</label>
                  <textarea
                    rows={3}
                    className="input-field w-full resize-none"
                    value={formData.notes}
                    onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  />
                </div>

                <div className="pt-4 flex gap-4">
                  <button type="button" onClick={closeModal} className="btn-secondary flex-1">Cancel</button>
                  <button type="submit" className="btn-primary flex-1">
                    {editingBorrower ? 'Update' : 'Create'}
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
