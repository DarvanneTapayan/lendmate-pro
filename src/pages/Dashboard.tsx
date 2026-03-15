import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  HandCoins, 
  HandHeart, 
  TrendingUp, 
  AlertCircle, 
  Calendar, 
  ArrowUpRight, 
  ArrowDownLeft,
  Clock,
  ChevronRight
} from 'lucide-react';
import { motion } from 'motion/react';
import { Stats, Loan, Payment } from '../types';
import { format } from 'date-fns';
import { calculateLoanDetails } from '../utils/loanUtils.ts';

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentLoans, setRecentLoans] = useState<Loan[]>([]);
  const [recentPayments, setRecentPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, loansRes, paymentsRes] = await Promise.all([
          fetch('/api/stats'),
          fetch('/api/loans'),
          fetch('/api/payments')
        ]);

        const statsData = await statsRes.json();
        const loansData: Loan[] = await loansRes.json();
        const paymentsData = await paymentsRes.json();

        // Calculate live outstanding balance
        const totalOutstanding = loansData.reduce((acc, loan) => {
          if (loan.status === 'paid') return acc;
          const details = calculateLoanDetails(loan.amount, loan.interest_rate, loan.start_date, loan.schedule);
          return acc + (details.totalDue - (loan.total_paid || 0));
        }, 0);

        setStats({ ...statsData, totalOutstanding });
        setRecentLoans(loansData.slice(0, 5));
        setRecentPayments(paymentsData.slice(0, 5));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) return <div className="flex items-center justify-center h-full">
    <div className="w-10 h-10 border-4 border-neon-green border-t-transparent rounded-full animate-spin" />
  </div>;

  const statCards = [
    { name: 'Total Lent', value: stats?.totalLent, icon: HandCoins, color: 'text-blue-400', bg: 'bg-blue-400/10' },
    { name: 'Total Collected', value: stats?.totalCollected, icon: HandHeart, color: 'text-neon-green', bg: 'bg-neon-green/10' },
    { name: 'Interest Earned', value: stats?.totalInterest, icon: TrendingUp, color: 'text-purple-400', bg: 'bg-purple-400/10' },
    { name: 'Outstanding Balance', value: stats?.totalOutstanding, icon: ArrowUpRight, color: 'text-neon-green', bg: 'bg-neon-green/10' },
    { name: 'Active Loans', value: stats?.activeLoans, icon: Clock, color: 'text-orange-400', bg: 'bg-orange-400/10', isCount: true },
    { name: 'Overdue Loans', value: stats?.overdueLoans, icon: AlertCircle, color: 'text-red-400', bg: 'bg-red-400/10', isCount: true },
  ];

  return (
    <div className="space-y-10">
      <header>
        <h1 className="text-3xl font-bold mb-2">Financial Overview</h1>
        <p className="text-gray-400">Track your lending performance and collections.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.name}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="card group hover:border-neon-green/30 transition-all"
          >
            <div className="flex items-start justify-between mb-4">
              <div className={`p-3 rounded-xl ${stat.bg} ${stat.color}`}>
                <stat.icon className="w-6 h-6" />
              </div>
              <div className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                {stat.name}
              </div>
            </div>
            <div className="text-3xl font-bold">
              {stat.isCount ? stat.value : `₱${stat.value?.toLocaleString()}`}
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-10">
        {/* Recent Loans */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold">Recent Loans</h2>
            <button 
              onClick={() => navigate('/loans')}
              className="text-neon-green text-sm font-medium flex items-center gap-1 hover:underline"
            >
              View all <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-4">
            {recentLoans.length === 0 ? (
              <div className="card text-center py-10 text-gray-500">No recent loans found.</div>
            ) : (
              recentLoans.map((loan) => (
                <div key={loan.id} className="card p-4 flex items-center justify-between hover:bg-white/5 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-blue-400/10 text-blue-400 rounded-full flex items-center justify-center">
                      <ArrowUpRight className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-semibold">{loan.borrower_name}</div>
                      <div className="text-xs text-gray-500">{format(new Date(loan.created_at), 'MMM dd, yyyy')}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">₱{loan.amount.toLocaleString()}</div>
                    <div className={`text-[10px] uppercase tracking-widest font-bold ${
                      loan.status === 'active' ? 'text-blue-400' : 
                      loan.status === 'paid' ? 'text-neon-green' : 'text-red-400'
                    }`}>
                      {loan.status}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Recent Payments */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold">Recent Payments</h2>
            <button 
              onClick={() => navigate('/payments')}
              className="text-neon-green text-sm font-medium flex items-center gap-1 hover:underline"
            >
              View all <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-4">
            {recentPayments.length === 0 ? (
              <div className="card text-center py-10 text-gray-500">No recent payments found.</div>
            ) : (
              recentPayments.map((payment) => (
                <div key={payment.id} className="card p-4 flex items-center justify-between hover:bg-white/5 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-neon-green/10 text-neon-green rounded-full flex items-center justify-center">
                      <ArrowDownLeft className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-semibold">{payment.borrower_name}</div>
                      <div className="text-xs text-gray-500">{format(new Date(payment.date), 'MMM dd, yyyy')}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-neon-green">+₱{payment.amount.toLocaleString()}</div>
                    <div className="text-[10px] uppercase tracking-widest font-bold text-gray-500">
                      {payment.method}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
