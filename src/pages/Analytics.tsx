import React, { useState, useEffect } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { TrendingUp, DollarSign, PieChart as PieChartIcon, BarChart3 } from 'lucide-react';
import { motion } from 'motion/react';
import { format, startOfMonth, endOfMonth, eachMonthOfInterval, subMonths, isSameMonth } from 'date-fns';
import { Loan, Payment } from '../types';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useFirebase } from '../context/FirebaseContext';

export default function Analytics() {
  const { user } = useFirebase();
  const [loans, setLoans] = useState<Loan[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const qLoans = query(collection(db, 'loans'), where('uid', '==', user.uid));
    const qPayments = query(collection(db, 'payments'), where('uid', '==', user.uid));

    const unsubLoans = onSnapshot(qLoans, (snapshot) => {
      setLoans(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Loan)));
      
      const unsubPayments = onSnapshot(qPayments, (paySnapshot) => {
        setPayments(paySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Payment)));
        setLoading(false);
      });

      return () => unsubPayments();
    });

    return () => unsubLoans();
  }, [user]);

  if (loading) return <div className="flex justify-center py-20">
    <div className="w-10 h-10 border-4 border-neon-green border-t-transparent rounded-full animate-spin" />
  </div>;

  // Monthly Growth Data (Last 6 months)
  const last6Months = eachMonthOfInterval({
    start: subMonths(new Date(), 5),
    end: new Date()
  });

  const growthData = last6Months.map(month => {
    const monthLoans = loans.filter(l => isSameMonth(new Date(l.created_at), month));
    const monthPayments = payments.filter(p => isSameMonth(new Date(p.date), month));
    
    return {
      name: format(month, 'MMM'),
      lent: monthLoans.reduce((sum, l) => sum + l.amount, 0),
      collected: monthPayments.reduce((sum, p) => sum + p.amount, 0)
    };
  });

  // Loan Status Distribution
  const statusData = [
    { name: 'Active', value: loans.filter(l => l.status === 'active').length, color: '#60a5fa' },
    { name: 'Paid', value: loans.filter(l => l.status === 'paid').length, color: '#00ff88' },
    { name: 'Overdue', value: loans.filter(l => l.status === 'overdue').length, color: '#f87171' },
  ].filter(d => d.value > 0);

  // Interest Profit Calculation
  const totalInterest = loans.reduce((sum, l) => sum + (l.total_repayable - l.amount), 0);
  const collectedInterest = payments.reduce((sum, p) => {
    const loan = loans.find(l => l.id === p.loan_id);
    if (!loan) return sum;
    // Simple proportional interest calculation
    const interestRatio = (loan.total_repayable - loan.amount) / loan.total_repayable;
    return sum + (p.amount * interestRatio);
  }, 0);

  return (
    <div className="space-y-10 pb-10">
      <header>
        <h1 className="text-3xl font-bold mb-2">Profit Analytics</h1>
        <p className="text-gray-400">Visualize your lending growth and interest performance.</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-neon-green/10 text-neon-green rounded-lg">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-bold">Lending vs Collections</h2>
            </div>
          </div>
          <div className="h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={growthData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f1f1f" vertical={false} />
                <XAxis dataKey="name" stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#6b7280" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `₱${v/1000}k`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#141414', border: '1px solid #1f1f1f', borderRadius: '12px' }}
                  itemStyle={{ fontSize: '12px' }}
                />
                <Bar dataKey="lent" fill="#60a5fa" radius={[4, 4, 0, 0]} name="Money Lent" />
                <Bar dataKey="collected" fill="#00ff88" radius={[4, 4, 0, 0]} name="Money Collected" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2 bg-purple-400/10 text-purple-400 rounded-lg">
              <PieChartIcon className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold">Loan Distribution</h2>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#141414', border: '1px solid #1f1f1f', borderRadius: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-3 mt-4">
            {statusData.map((item) => (
              <div key={item.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-sm text-gray-400">{item.name}</span>
                </div>
                <span className="text-sm font-bold">{item.value} loans</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card bg-gradient-to-br from-card-bg to-neon-green/5">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-neon-green/10 text-neon-green rounded-lg">
              <TrendingUp className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold">Interest Performance</h2>
          </div>
          <div className="space-y-6">
            <div>
              <div className="text-sm text-gray-500 mb-1">Total Expected Interest</div>
              <div className="text-3xl font-bold">₱{totalInterest.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-sm text-gray-500 mb-1">Interest Collected to Date</div>
              <div className="text-3xl font-bold text-neon-green">₱{collectedInterest.toLocaleString()}</div>
            </div>
            <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${(collectedInterest / totalInterest) * 100}%` }}
                className="h-full bg-neon-green shadow-[0_0_10px_rgba(0,255,136,0.5)]"
              />
            </div>
            <div className="text-right text-xs text-gray-500">
              {Math.round((collectedInterest / totalInterest) * 100)}% of interest target achieved
            </div>
          </div>
        </div>

        <div className="card bg-gradient-to-br from-card-bg to-blue-400/5">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-blue-400/10 text-blue-400 rounded-lg">
              <DollarSign className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold">Lending Growth</h2>
          </div>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growthData}>
                <defs>
                  <linearGradient id="colorLent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#60a5fa" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#60a5fa" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#141414', border: '1px solid #1f1f1f', borderRadius: '12px' }}
                />
                <Area type="monotone" dataKey="lent" stroke="#60a5fa" fillOpacity={1} fill="url(#colorLent)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 text-sm text-gray-400">
            Monthly lending volume trend over the last 6 months.
          </div>
        </div>
      </div>
    </div>
  );
}
