import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  FileText,
  Download,
  TrendingUp,
  DollarSign,
  Calendar,
  BarChart3,
} from 'lucide-react';
import { collection, query, onSnapshot, where, Timestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { StudentAccount, Transaction, User } from '../../lib/types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

interface FinancialReportsProps {
  user: User;
}

export function FinancialReports({ user }: FinancialReportsProps) {
  const [timeRange, setTimeRange] = useState('month');
  const [accounts, setAccounts] = useState<StudentAccount[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Listen to accounts
    const accountsQuery = query(collection(db, 'student_accounts'));
    const unsubscribeAccounts = onSnapshot(accountsQuery, (snapshot) => {
      const accountsData = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as StudentAccount;
      });
      setAccounts(accountsData);
    });

    // Listen to transactions
    const transactionsQuery = query(collection(db, 'transactions'));
    const unsubscribeTransactions = onSnapshot(transactionsQuery, (snapshot) => {
      const txs = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate() || new Date(),
        } as Transaction;
      });
      setTransactions(txs);
      setLoading(false);
    });

    return () => {
      unsubscribeAccounts();
      unsubscribeTransactions();
    };
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Calculate revenue by month
  const getRevenueByMonth = () => {
    const monthlyData: { [key: string]: number } = {};
    const last6Months = [];
    
    for (let i = 5; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const key = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      monthlyData[key] = 0;
      last6Months.push(key);
    }

    transactions.forEach(tx => {
      if (!tx.isRefund) {
        const key = tx.createdAt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        if (monthlyData[key] !== undefined) {
          monthlyData[key] += tx.amount;
        }
      }
    });

    return last6Months.map(month => ({
      month,
      revenue: monthlyData[month],
    }));
  };

  // Payment status distribution
  const getStatusDistribution = () => {
    const distribution = {
      paid: 0,
      partial: 0,
      unpaid: 0,
    };

    accounts.forEach(account => {
      distribution[account.status]++;
    });

    return [
      { name: 'Fully Paid', value: distribution.paid, color: '#22c55e' },
      { name: 'Partial Payment', value: distribution.partial, color: '#eab308' },
      { name: 'Unpaid', value: distribution.unpaid, color: '#ef4444' },
    ];
  };

  // Payment method breakdown
  const getPaymentMethodBreakdown = () => {
    const methods: { [key: string]: number } = {};
    
    transactions.forEach(tx => {
      if (!tx.isRefund) {
        methods[tx.paymentMethod] = (methods[tx.paymentMethod] || 0) + tx.amount;
      }
    });

    return Object.entries(methods).map(([method, amount]) => ({
      method: method.replace('_', ' ').toUpperCase(),
      amount,
    }));
  };

  const revenueData = getRevenueByMonth();
  const statusData = getStatusDistribution();
  const paymentMethodData = getPaymentMethodBreakdown();

  const totalRevenue = transactions.filter(t => !t.isRefund).reduce((sum, t) => sum + t.amount, 0);
  const totalRefunds = transactions.filter(t => t.isRefund).reduce((sum, t) => sum + t.amount, 0);
  const netRevenue = totalRevenue - totalRefunds;
  const totalPending = accounts.reduce((sum, a) => sum + a.balance, 0);

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl shadow-lg border-2">
        <CardHeader className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-t-2xl">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl flex items-center gap-2">
                <FileText className="h-6 w-6" />
                Financial Reports
              </CardTitle>
              <CardDescription className="mt-2">
                Comprehensive financial analytics and insights
              </CardDescription>
            </div>
            <Button className="rounded-xl">
              <Download className="h-4 w-4 mr-2" />
              Export Report
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="rounded-xl bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-100">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <DollarSign className="h-5 w-5 text-green-600" />
                  </div>
                  <span className="text-sm text-green-700">Total Revenue</span>
                </div>
                <p className="text-2xl text-green-900">{formatCurrency(totalRevenue)}</p>
              </CardContent>
            </Card>

            <Card className="rounded-xl bg-gradient-to-br from-blue-50 to-cyan-50 border-2 border-blue-100">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <TrendingUp className="h-5 w-5 text-blue-600" />
                  </div>
                  <span className="text-sm text-blue-700">Net Revenue</span>
                </div>
                <p className="text-2xl text-blue-900">{formatCurrency(netRevenue)}</p>
              </CardContent>
            </Card>

            <Card className="rounded-xl bg-gradient-to-br from-yellow-50 to-orange-50 border-2 border-yellow-100">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-yellow-100 rounded-lg">
                    <Calendar className="h-5 w-5 text-yellow-600" />
                  </div>
                  <span className="text-sm text-yellow-700">Pending</span>
                </div>
                <p className="text-2xl text-yellow-900">{formatCurrency(totalPending)}</p>
              </CardContent>
            </Card>

            <Card className="rounded-xl bg-gradient-to-br from-red-50 to-pink-50 border-2 border-red-100">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 bg-red-100 rounded-lg">
                    <FileText className="h-5 w-5 text-red-600" />
                  </div>
                  <span className="text-sm text-red-700">Refunds</span>
                </div>
                <p className="text-2xl text-red-900">{formatCurrency(totalRefunds)}</p>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <Tabs defaultValue="revenue" className="space-y-4">
            <TabsList className="grid w-full grid-cols-3 rounded-xl">
              <TabsTrigger value="revenue">Revenue Trend</TabsTrigger>
              <TabsTrigger value="status">Payment Status</TabsTrigger>
              <TabsTrigger value="methods">Payment Methods</TabsTrigger>
            </TabsList>

            <TabsContent value="revenue">
              <Card className="rounded-xl">
                <CardHeader>
                  <CardTitle>Revenue Trend (Last 6 Months)</CardTitle>
                  <CardDescription>Monthly revenue collection</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={revenueData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip 
                        formatter={(value) => formatCurrency(value as number)}
                        contentStyle={{ borderRadius: '8px' }}
                      />
                      <Legend />
                      <Bar dataKey="revenue" fill="#22c55e" name="Revenue" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="status">
              <Card className="rounded-xl">
                <CardHeader>
                  <CardTitle>Payment Status Distribution</CardTitle>
                  <CardDescription>Current billing status of all students</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={statusData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={(entry) => `${entry.name}: ${entry.value}`}
                          outerRadius={100}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {statusData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex flex-col justify-center space-y-3">
                      {statusData.map((item, index) => (
                        <div key={index} className="flex items-center justify-between p-3 rounded-lg border-2">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-4 h-4 rounded-full"
                              style={{ backgroundColor: item.color }}
                            />
                            <span>{item.name}</span>
                          </div>
                          <span className="font-bold">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="methods">
              <Card className="rounded-xl">
                <CardHeader>
                  <CardTitle>Payment Methods Breakdown</CardTitle>
                  <CardDescription>Revenue by payment method</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={paymentMethodData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" />
                      <YAxis dataKey="method" type="category" width={100} />
                      <Tooltip 
                        formatter={(value) => formatCurrency(value as number)}
                        contentStyle={{ borderRadius: '8px' }}
                      />
                      <Legend />
                      <Bar dataKey="amount" fill="#3b82f6" name="Amount" radius={[0, 8, 8, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Recent Transactions */}
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle>Recent Transactions</CardTitle>
              <CardDescription>Latest payment activities</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {transactions.slice(0, 10).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50"
                  >
                    <div>
                      <p className="font-medium">{tx.studentName}</p>
                      <p className="text-sm text-muted-foreground">
                        {tx.transactionNumber} • {tx.paymentMethod.toUpperCase()}
                      </p>
                    </div>
                    <p className={`font-bold ${tx.isRefund ? 'text-red-600' : 'text-green-600'}`}>
                      {tx.isRefund ? '-' : '+'}{formatCurrency(tx.amount)}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </CardContent>
      </Card>
    </div>
  );
}
