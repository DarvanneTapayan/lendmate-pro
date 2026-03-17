import React, { useState, useEffect } from 'react';
import { Calendar, Clock, AlertCircle, CheckCircle2, ChevronRight, User, Phone } from 'lucide-react';
import { motion } from 'motion/react';
import { Loan } from '../types';
import { format, isToday, isPast, isFuture, parseISO } from 'date-fns';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useFirebase } from '../context/FirebaseContext';

export default function Collections() {
  const { user } = useFirebase();
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'loans'), where('uid', '==', user.uid));
    const unsub = onSnapshot(q, (snapshot) => {
      setLoans(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Loan)));
      setLoading(false);
    });

    return () => unsub();
  }, [user]);

  if (loading) return <div className="flex justify-center py-20">
    <div className="w-10 h-10 border-4 border-neon-green border-t-transparent rounded-full animate-spin" />
  </div>;

  const dueToday = loans.filter(l => l.status === 'active' && isToday(parseISO(l.due_date)));
  const overdue = loans.filter(l => l.status === 'active' && isPast(parseISO(l.due_date)) && !isToday(parseISO(l.due_date)));
  const upcoming = loans.filter(l => l.status === 'active' && isFuture(parseISO(l.due_date)));

  const CollectionSection = ({ title, items, icon: Icon, colorClass }: { title: string, items: Loan[], icon: any, colorClass: string }) => (
    <section className="space-y-4">
      <div className="flex items-center gap-3 mb-6">
        <div className={cn("p-2 rounded-lg bg-opacity-10", colorClass.replace('text-', 'bg-'))}>
          <Icon className={cn("w-5 h-5", colorClass)} />
        </div>
        <h2 className="text-xl font-bold">{title} <span className="text-gray-500 font-normal ml-2">({items.length})</span></h2>
      </div>

      {items.length === 0 ? (
        <div className="card text-center py-10 text-gray-500">No collections in this category.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {items.map((loan) => (
            <motion.div
              key={loan.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="card hover:border-white/20 transition-all"
            >
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center">
                    <User className="w-5 h-5 text-gray-400" />
                  </div>
                  <div>
                    <div className="font-bold">{loan.borrower_name}</div>
                    <div className="text-xs text-gray-500">Loan #L-{loan.id}</div>
                  </div>
                </div>
                <div className={cn("text-sm font-bold", colorClass)}>
                  ₱{loan.amount.toLocaleString()}
                </div>
              </div>

              <div className="space-y-2 mb-6">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Due Date</span>
                  <span className="font-medium">{format(parseISO(loan.due_date), 'MMM dd, yyyy')}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Schedule</span>
                  <span className="font-medium capitalize">{loan.schedule}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <a 
                  href={`tel:${loan.id}`} // Placeholder for phone
                  className="btn-secondary flex-1 py-2 text-xs flex items-center justify-center gap-2"
                >
                  <Phone className="w-3.5 h-3.5" /> Call
                </a>
                <button className="btn-primary flex-1 py-2 text-xs">
                  Record
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-12">
      <header>
        <h1 className="text-3xl font-bold mb-2">Collections Tracker</h1>
        <p className="text-gray-400">Monitor daily dues and overdue payments.</p>
      </header>

      <CollectionSection 
        title="Due Today" 
        items={dueToday} 
        icon={Clock} 
        colorClass="text-yellow-400" 
      />

      <CollectionSection 
        title="Overdue" 
        items={overdue} 
        icon={AlertCircle} 
        colorClass="text-red-400" 
      />

      <CollectionSection 
        title="Upcoming" 
        items={upcoming} 
        icon={Calendar} 
        colorClass="text-blue-400" 
      />
    </div>
  );
}

// Helper for App.tsx style
function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
