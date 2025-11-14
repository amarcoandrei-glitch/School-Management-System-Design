import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Users,
  Calendar,
  Download,
  FileText,
  PieChart,
  Activity,
  AlertCircle,
  CheckCircle,
  Clock,
} from 'lucide-react';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { StudentAccount, Transaction, User } from '../../lib/types';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  PieChart as RePieChart, 
  Pie, 
  Cell, 
  LineChart, 
  Line,
  Area,
  AreaChart
} from 'recharts';

interface AdvancedAnalyticsProps {
  user: User;
}

export function AdvancedAnalytics({ user }: AdvancedAnalyticsProps) {
  const [accounts, setAccounts] = useState<StudentAccount[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [timeRange, setTimeRange] = useState('month');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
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

  // Calculate Key Metrics
  const totalRevenue = transactions.filter(t => !t.isRefund).reduce((sum, t) => sum + t.amount, 0);
  const totalRefunds = transactions.filter(t => t.isRefund).reduce((sum, t) => sum + t.amount, 0);
  const netRevenue = totalRevenue - totalRefunds;
  const totalOutstanding = accounts.reduce((sum, a) => sum + a.balance, 0);
  const totalBilled = accounts.reduce((sum, a) => sum + a.totalAmount, 0);
  const collectionRate = totalBilled > 0 ? ((totalRevenue / totalBilled) * 100).toFixed(1) : '0';
  
  // Payment Status Distribution
  const paymentStatusData = [
    { name: 'Fully Paid', value: accounts.filter(a => a.status === 'paid').length, color: '#22c55e' },
    { name: 'Partial', value: accounts.filter(a => a.status === 'partial').length, color: '#eab308' },
    { name: 'Unpaid', value: accounts.filter(a => a.status === 'unpaid').length, color: '#ef4444' },
  ];

  // Program-wise Revenue
  const programRevenue = accounts.reduce((acc, account) => {
    const program = account.program || 'Unknown';
    if (!acc[program]) {
      acc[program] = {
        program,
        billed: 0,
        collected: 0,
        outstanding: 0,
      };
    }
    acc[program].billed += account.totalAmount;
    acc[program].collected += account.amountPaid;
    acc[program].outstanding += account.balance;
    return acc;
  }, {} as any);

  const programRevenueData = Object.values(programRevenue).slice(0, 10);

  // Monthly Revenue Trend (Last 12 months)
  const getMonthlyRevenue = () => {
    const monthlyData: { [key: string]: { revenue: number, transactions: number } } = {};
    const last12Months = [];
    
    for (let i = 11; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const key = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      monthlyData[key] = { revenue: 0, transactions: 0 };
      last12Months.push(key);
    }

    transactions.forEach(tx => {
      if (!tx.isRefund) {
        const key = tx.createdAt.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        if (monthlyData[key]) {
          monthlyData[key].revenue += tx.amount;
          monthlyData[key].transactions += 1;
        }
      }
    });

    return last12Months.map(month => ({
      month,
      revenue: monthlyData[month].revenue,
      transactions: monthlyData[month].transactions,
    }));
  };

  const monthlyRevenueData = getMonthlyRevenue();

  // Payment Method Distribution
  const paymentMethodData = transactions
    .filter(t => !t.isRefund)
    .reduce((acc, tx) => {
      const method = tx.paymentMethod.replace('_', ' ').toUpperCase();
      if (!acc[method]) {
        acc[method] = { method, amount: 0, count: 0 };
      }
      acc[method].amount += tx.amount;
      acc[method].count += 1;
      return acc;
    }, {} as any);

  const paymentMethodChartData = Object.values(paymentMethodData);

  // Daily Revenue (Last 30 days)
  const getDailyRevenue = () => {
    const dailyData: { [key: string]: number } = {};
    const last30Days = [];
    
    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const key = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      dailyData[key] = 0;
      last30Days.push(key);
    }

    transactions.forEach(tx => {
      if (!tx.isRefund) {
        const key = tx.createdAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        if (dailyData[key] !== undefined) {
          dailyData[key] += tx.amount;
        }
      }
    });

    return last30Days.map(day => ({
      day,
      revenue: dailyData[day],
    }));
  };

  const dailyRevenueData = getDailyRevenue();

  // Collection Efficiency by Year Level
  const yearLevelCollection = accounts.reduce((acc, account) => {
    const yearLevel = account.yearLevel || 'Unknown';
    if (!acc[yearLevel]) {
      acc[yearLevel] = {
        yearLevel,
        students: 0,
        collected: 0,
        outstanding: 0,
        rate: 0,
      };
    }
    acc[yearLevel].students += 1;
    acc[yearLevel].collected += account.amountPaid;
    acc[yearLevel].outstanding += account.balance;
    return acc;
  }, {} as any);

  Object.values(yearLevelCollection).forEach((item: any) => {
    const total = item.collected + item.outstanding;
    item.rate = total > 0 ? ((item.collected / total) * 100).toFixed(1) : 0;
  });

  const yearLevelData = Object.values(yearLevelCollection);

  // Average Transaction Size
  const avgTransactionSize = transactions.length > 0 
    ? totalRevenue / transactions.filter(t => !t.isRefund).length 
    : 0;

  // Compare to previous period
  const currentMonth = new Date().getMonth();
  const currentMonthRevenue = transactions
    .filter(t => !t.isRefund && t.createdAt.getMonth() === currentMonth)
    .reduce((sum, t) => sum + t.amount, 0);
  
  const lastMonthRevenue = transactions
    .filter(t => {
      const txMonth = t.createdAt.getMonth();
      return !t.isRefund && txMonth === (currentMonth === 0 ? 11 : currentMonth - 1);
    })
    .reduce((sum, t) => sum + t.amount, 0);

  const monthOverMonthGrowth = lastMonthRevenue > 0 
    ? (((currentMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100).toFixed(1)
    : '0';

  const COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold">Advanced Analytics</h2>
          <p className="text-muted-foreground mt-1">
            Comprehensive financial insights and reporting
          </p>
        </div>
        <div className="flex gap-3">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-40 rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">This Week</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="quarter">This Quarter</SelectItem>
              <SelectItem value="year">This Year</SelectItem>
            </SelectContent>
          </Select>
          <Button className="rounded-xl">
            <Download className="h-4 w-4 mr-2" />
            Export Report
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="rounded-xl bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-100">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <DollarSign className="h-6 w-6 text-green-600" />
              </div>
              <Badge className="bg-green-100 text-green-800">
                {monthOverMonthGrowth >= '0' ? '+' : ''}{monthOverMonthGrowth}%
              </Badge>
            </div>
            <p className="text-sm text-green-700 mb-1">Net Revenue</p>
            <p className="text-3xl font-bold text-green-900">{formatCurrency(netRevenue)}</p>
            <p className="text-xs text-green-600 mt-2">
              <TrendingUp className="inline h-3 w-3 mr-1" />
              vs last period
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl bg-gradient-to-br from-blue-50 to-cyan-50 border-2 border-blue-100">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Activity className="h-6 w-6 text-blue-600" />
              </div>
              <Badge className="bg-blue-100 text-blue-800">{collectionRate}%</Badge>
            </div>
            <p className="text-sm text-blue-700 mb-1">Collection Rate</p>
            <p className="text-3xl font-bold text-blue-900">
              {formatCurrency(totalRevenue)}
            </p>
            <p className="text-xs text-blue-600 mt-2">
              of {formatCurrency(totalBilled)} billed
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl bg-gradient-to-br from-orange-50 to-amber-50 border-2 border-orange-100">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-orange-100 rounded-lg">
                <AlertCircle className="h-6 w-6 text-orange-600" />
              </div>
              <Badge className="bg-orange-100 text-orange-800">
                {accounts.filter(a => a.balance > 0).length}
              </Badge>
            </div>
            <p className="text-sm text-orange-700 mb-1">Outstanding</p>
            <p className="text-3xl font-bold text-orange-900">
              {formatCurrency(totalOutstanding)}
            </p>
            <p className="text-xs text-orange-600 mt-2">
              students with balance
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl bg-gradient-to-br from-purple-50 to-pink-50 border-2 border-purple-100">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Users className="h-6 w-6 text-purple-600" />
              </div>
              <Badge className="bg-purple-100 text-purple-800">
                {transactions.filter(t => !t.isRefund).length}
              </Badge>
            </div>
            <p className="text-sm text-purple-700 mb-1">Avg Transaction</p>
            <p className="text-3xl font-bold text-purple-900">
              {formatCurrency(avgTransactionSize)}
            </p>
            <p className="text-xs text-purple-600 mt-2">
              per payment
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Tabs */}
      <Tabs defaultValue="revenue" className="space-y-4">
        <TabsList className="grid w-full grid-cols-5 rounded-xl">
          <TabsTrigger value="revenue">Revenue Trends</TabsTrigger>
          <TabsTrigger value="programs">Programs</TabsTrigger>
          <TabsTrigger value="status">Payment Status</TabsTrigger>
          <TabsTrigger value="methods">Payment Methods</TabsTrigger>
          <TabsTrigger value="yearlevels">Year Levels</TabsTrigger>
        </TabsList>

        {/* Revenue Trends */}
        <TabsContent value="revenue" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="rounded-xl">
              <CardHeader>
                <CardTitle>Monthly Revenue Trend</CardTitle>
                <CardDescription>Last 12 months performance</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={monthlyRevenueData}>
                    <defs>
                      <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22c55e" stopOpacity={0.8}/>
                        <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip formatter={(value) => formatCurrency(value as number)} />
                    <Area type="monotone" dataKey="revenue" stroke="#22c55e" fillOpacity={1} fill="url(#colorRevenue)" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="rounded-xl">
              <CardHeader>
                <CardTitle>Daily Revenue (Last 30 Days)</CardTitle>
                <CardDescription>Recent payment activity</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={dailyRevenueData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="day" />
                    <YAxis />
                    <Tooltip formatter={(value) => formatCurrency(value as number)} />
                    <Line type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6' }} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Programs */}
        <TabsContent value="programs">
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle>Revenue by Program</CardTitle>
              <CardDescription>Financial performance across academic programs</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={programRevenueData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="program" type="category" width={150} />
                  <Tooltip formatter={(value) => formatCurrency(value as number)} />
                  <Legend />
                  <Bar dataKey="collected" fill="#22c55e" name="Collected" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="outstanding" fill="#ef4444" name="Outstanding" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payment Status */}
        <TabsContent value="status">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="rounded-xl">
              <CardHeader>
                <CardTitle>Payment Status Distribution</CardTitle>
                <CardDescription>Current billing status overview</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <RePieChart>
                    <Pie
                      data={paymentStatusData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={(entry) => `${entry.name}: ${entry.value}`}
                      outerRadius={100}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {paymentStatusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </RePieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="rounded-xl">
              <CardHeader>
                <CardTitle>Status Summary</CardTitle>
                <CardDescription>Detailed breakdown</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {paymentStatusData.map((item, index) => (
                    <div key={index} className="flex items-center justify-between p-4 border-2 rounded-xl">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-6 h-6 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <div>
                          <p className="font-medium">{item.name}</p>
                          <p className="text-sm text-muted-foreground">{item.value} students</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold">{((item.value / accounts.length) * 100).toFixed(0)}%</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Payment Methods */}
        <TabsContent value="methods">
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle>Payment Methods Analysis</CardTitle>
              <CardDescription>Revenue breakdown by payment method</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={paymentMethodChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="method" />
                  <YAxis />
                  <Tooltip formatter={(value) => formatCurrency(value as number)} />
                  <Legend />
                  <Bar dataKey="amount" fill="#3b82f6" name="Total Amount" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="count" fill="#8b5cf6" name="Transaction Count" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Year Levels */}
        <TabsContent value="yearlevels">
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle>Collection by Year Level</CardTitle>
              <CardDescription>Payment collection efficiency per year level</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={yearLevelData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="yearLevel" />
                  <YAxis />
                  <Tooltip formatter={(value) => formatCurrency(value as number)} />
                  <Legend />
                  <Bar dataKey="collected" fill="#22c55e" name="Collected" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="outstanding" fill="#ef4444" name="Outstanding" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-lg">Top Paying Program</CardTitle>
          </CardHeader>
          <CardContent>
            {programRevenueData.length > 0 && (
              <div>
                <p className="font-semibold text-2xl mb-2">
                  {programRevenueData[0].program}
                </p>
                <p className="text-muted-foreground">
                  {formatCurrency(programRevenueData[0].collected)} collected
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-lg">Most Used Payment Method</CardTitle>
          </CardHeader>
          <CardContent>
            {paymentMethodChartData.length > 0 && (
              <div>
                <p className="font-semibold text-2xl mb-2">
                  {paymentMethodChartData[0].method}
                </p>
                <p className="text-muted-foreground">
                  {paymentMethodChartData[0].count} transactions
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-lg">Best Collection Rate</CardTitle>
          </CardHeader>
          <CardContent>
            {yearLevelData.length > 0 && (
              <div>
                <p className="font-semibold text-2xl mb-2">
                  {yearLevelData.sort((a: any, b: any) => b.rate - a.rate)[0].yearLevel}
                </p>
                <p className="text-muted-foreground">
                  {yearLevelData[0].rate}% collection rate
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
