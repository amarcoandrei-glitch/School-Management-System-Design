import React, { useState, useEffect } from 'react';
import { User } from '../../lib/types';
import { DashboardLayout } from '../DashboardLayout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import {
  DollarSign,
  Users,
  TrendingUp,
  Receipt,
  CreditCard,
  FileText,
  Calendar,
  Settings as SettingsIcon,
  BookOpen,
  AlertCircle,
  CheckCircle2,
  Clock,
  BarChart3,
} from 'lucide-react';
import { collection, query, onSnapshot, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { StudentAccount, Transaction } from '../../lib/types';
import { ApplicationPayments } from '../businessoffice/ApplicationPayments';
import { StudentBillingManagement } from '../businessoffice/StudentBillingManagement';
import { PaymentProcessing } from '../businessoffice/PaymentProcessing';
import { EnhancedPaymentPlans } from '../businessoffice/EnhancedPaymentPlans';
import { FinancialReports } from '../businessoffice/FinancialReports';
import { AdvancedAnalytics } from '../businessoffice/AdvancedAnalytics';
import { PaymentReminders } from '../businessoffice/PaymentReminders';
import { CourseFeeManagement } from '../businessoffice/CourseFeeManagement';
import { EnrollmentBillingManagement } from '../businessoffice/EnrollmentBillingManagement';
import { FeeStructureManagement } from '../businessoffice/FeeStructureManagement';
import { Settings } from '../Settings';
import { Resources } from '../Resources';

interface BusinessOfficeDashboardProps {
  user: User;
  onLogout: () => void;
}

export function BusinessOfficeDashboard({ user, onLogout }: BusinessOfficeDashboardProps) {
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState({
    totalRevenue: 0,
    pendingPayments: 0,
    studentsWithHolds: 0,
    recentTransactions: 0,
    paidAccounts: 0,
    partialAccounts: 0,
    unpaidAccounts: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Listen to student accounts for stats
    const accountsQuery = query(collection(db, 'student_accounts'));
    const unsubscribeAccounts = onSnapshot(accountsQuery, (snapshot) => {
      let totalRevenue = 0;
      let pendingPayments = 0;
      let studentsWithHolds = 0;
      let paidAccounts = 0;
      let partialAccounts = 0;
      let unpaidAccounts = 0;

      snapshot.docs.forEach(doc => {
        const account = doc.data() as StudentAccount;
        totalRevenue += account.amountPaid || 0;
        pendingPayments += account.balance || 0;
        if (account.hasHold) studentsWithHolds++;
        
        if (account.status === 'paid') paidAccounts++;
        else if (account.status === 'partial') partialAccounts++;
        else if (account.status === 'unpaid') unpaidAccounts++;
      });

      setStats(prev => ({
        ...prev,
        totalRevenue,
        pendingPayments,
        studentsWithHolds,
        paidAccounts,
        partialAccounts,
        unpaidAccounts,
      }));
      setLoading(false);
    });

    // Listen to transactions for recent count
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const transactionsQuery = query(
      collection(db, 'transactions'),
      where('createdAt', '>=', thirtyDaysAgo)
    );
    
    const unsubscribeTransactions = onSnapshot(transactionsQuery, (snapshot) => {
      setStats(prev => ({
        ...prev,
        recentTransactions: snapshot.size,
      }));
    });

    return () => {
      unsubscribeAccounts();
      unsubscribeTransactions();
    };
  }, []);

  const sidebarItems = [
    { 
      label: 'Overview', 
      icon: <BarChart3 className="h-5 w-5" />, 
      active: activeTab === 'overview',
      onClick: () => setActiveTab('overview')
    },
    { 
      label: 'Enrollment Processing', 
      icon: <CheckCircle2 className="h-5 w-5" />, 
      active: activeTab === 'enrollments',
      onClick: () => setActiveTab('enrollments')
    },
    { 
      label: 'Student Billing', 
      icon: <Users className="h-5 w-5" />, 
      active: activeTab === 'billing',
      onClick: () => setActiveTab('billing')
    },
    { 
      label: 'Fee Structure', 
      icon: <SettingsIcon className="h-5 w-5" />, 
      active: activeTab === 'feestructure',
      onClick: () => setActiveTab('feestructure')
    },
    { 
      label: 'Course Fees', 
      icon: <BookOpen className="h-5 w-5" />, 
      active: activeTab === 'coursefees',
      onClick: () => setActiveTab('coursefees')
    },
    { 
      label: 'Process Payments', 
      icon: <CreditCard className="h-5 w-5" />, 
      active: activeTab === 'payments',
      onClick: () => setActiveTab('payments')
    },
    { 
      label: 'Payment Plans', 
      icon: <Calendar className="h-5 w-5" />, 
      active: activeTab === 'plans',
      onClick: () => setActiveTab('plans')
    },
    { 
      label: 'Payment Reminders', 
      icon: <AlertCircle className="h-5 w-5" />, 
      active: activeTab === 'reminders',
      onClick: () => setActiveTab('reminders')
    },
    { 
      label: 'Analytics', 
      icon: <BarChart3 className="h-5 w-5" />, 
      active: activeTab === 'analytics',
      onClick: () => setActiveTab('analytics')
    },
    { 
      label: 'Reports', 
      icon: <FileText className="h-5 w-5" />, 
      active: activeTab === 'reports',
      onClick: () => setActiveTab('reports')
    },
    { 
      label: 'Settings', 
      icon: <SettingsIcon className="h-5 w-5" />, 
      active: activeTab === 'settings',
      onClick: () => setActiveTab('settings')
    },
    { 
      label: 'Resources', 
      icon: <BookOpen className="h-5 w-5" />, 
      active: activeTab === 'resources',
      onClick: () => setActiveTab('resources')
    },
  ];

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <DashboardLayout user={user} onLogout={onLogout} sidebarItems={sidebarItems}>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl mb-2">Business Office</h1>
          <p className="text-muted-foreground">
            Manage student billing, process payments, and generate financial reports
          </p>
        </div>

        {/* Content Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 lg:grid-cols-10 rounded-xl p-1 bg-muted/50">
            <TabsTrigger value="overview" className="rounded-lg">Overview</TabsTrigger>
            <TabsTrigger value="enrollments" className="rounded-lg">Enrollments</TabsTrigger>
            <TabsTrigger value="billing" className="rounded-lg">Billing</TabsTrigger>
            <TabsTrigger value="feestructure" className="rounded-lg">Fee Structure</TabsTrigger>
            <TabsTrigger value="coursefees" className="rounded-lg">Course Fees</TabsTrigger>
            <TabsTrigger value="payments" className="rounded-lg">Payments</TabsTrigger>
            <TabsTrigger value="plans" className="rounded-lg">Plans</TabsTrigger>
            <TabsTrigger value="reports" className="rounded-lg">Reports</TabsTrigger>
            <TabsTrigger value="settings" className="rounded-lg">Settings</TabsTrigger>
            <TabsTrigger value="resources" className="rounded-lg">Resources</TabsTrigger>
          </TabsList>

          {/* Enrollment Processing Tab */}
          <TabsContent value="enrollments">
            <EnrollmentBillingManagement user={user} />
          </TabsContent>

          {/* Fee Structure Management Tab */}
          <TabsContent value="feestructure">
            <FeeStructureManagement />
          </TabsContent>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="rounded-2xl shadow-lg border-2 overflow-hidden">
                <div className="bg-gradient-to-br from-green-500 to-emerald-600 p-6 text-white">
                  <div className="flex items-center justify-between mb-4">
                    <DollarSign className="h-10 w-10 opacity-80" />
                    <TrendingUp className="h-6 w-6" />
                  </div>
                  <p className="text-sm opacity-90 mb-1">Total Revenue</p>
                  <p className="text-3xl">{formatCurrency(stats.totalRevenue)}</p>
                </div>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">Collected this academic year</p>
                </CardContent>
              </Card>

              <Card className="rounded-2xl shadow-lg border-2 overflow-hidden">
                <div className="bg-gradient-to-br from-yellow-500 to-orange-600 p-6 text-white">
                  <div className="flex items-center justify-between mb-4">
                    <Clock className="h-10 w-10 opacity-80" />
                    <AlertCircle className="h-6 w-6" />
                  </div>
                  <p className="text-sm opacity-90 mb-1">Pending Payments</p>
                  <p className="text-3xl">{formatCurrency(stats.pendingPayments)}</p>
                </div>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">Outstanding balance from students</p>
                </CardContent>
              </Card>

              <Card className="rounded-2xl shadow-lg border-2 overflow-hidden">
                <div className="bg-gradient-to-br from-red-500 to-pink-600 p-6 text-white">
                  <div className="flex items-center justify-between mb-4">
                    <AlertCircle className="h-10 w-10 opacity-80" />
                    <Users className="h-6 w-6" />
                  </div>
                  <p className="text-sm opacity-90 mb-1">Financial Holds</p>
                  <p className="text-3xl">{stats.studentsWithHolds}</p>
                </div>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">Students with account holds</p>
                </CardContent>
              </Card>

              <Card className="rounded-2xl shadow-lg border-2 overflow-hidden">
                <div className="bg-gradient-to-br from-blue-500 to-indigo-600 p-6 text-white">
                  <div className="flex items-center justify-between mb-4">
                    <Receipt className="h-10 w-10 opacity-80" />
                    <TrendingUp className="h-6 w-6" />
                  </div>
                  <p className="text-sm opacity-90 mb-1">Recent Transactions</p>
                  <p className="text-3xl">{stats.recentTransactions}</p>
                </div>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">Last 30 days</p>
                </CardContent>
              </Card>
            </div>

            {/* Payment Status Breakdown */}
            <Card className="rounded-2xl shadow-lg border-2">
              <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-2xl">
                <CardTitle className="text-xl">Payment Status Overview</CardTitle>
                <CardDescription>Current billing status of all students</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-green-50 p-6 rounded-xl border-2 border-green-100">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm text-green-600">Fully Paid</span>
                      <CheckCircle2 className="h-5 w-5 text-green-600" />
                    </div>
                    <p className="text-3xl text-green-900 mb-1">{stats.paidAccounts}</p>
                    <p className="text-xs text-green-600">students</p>
                  </div>
                  <div className="bg-yellow-50 p-6 rounded-xl border-2 border-yellow-100">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm text-yellow-600">Partial Payment</span>
                      <Clock className="h-5 w-5 text-yellow-600" />
                    </div>
                    <p className="text-3xl text-yellow-900 mb-1">{stats.partialAccounts}</p>
                    <p className="text-xs text-yellow-600">students</p>
                  </div>
                  <div className="bg-red-50 p-6 rounded-xl border-2 border-red-100">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm text-red-600">Unpaid</span>
                      <AlertCircle className="h-5 w-5 text-red-600" />
                    </div>
                    <p className="text-3xl text-red-900 mb-1">{stats.unpaidAccounts}</p>
                    <p className="text-xs text-red-600">students</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card className="rounded-2xl shadow-lg border-2">
              <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-t-2xl">
                <CardTitle className="text-xl">Quick Actions</CardTitle>
                <CardDescription>Common tasks and operations</CardDescription>
              </CardHeader>
              <CardContent className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  onClick={() => setActiveTab('enrollments')}
                  className="p-6 rounded-xl border-2 hover:border-primary hover:bg-primary/5 transition-all text-left group"
                >
                  <CheckCircle2 className="h-8 w-8 text-primary mb-3 group-hover:scale-110 transition-transform" />
                  <h3 className="font-semibold mb-1">Process Enrollments</h3>
                  <p className="text-sm text-muted-foreground">Handle enrollment payments & activation</p>
                </button>
                <button
                  onClick={() => setActiveTab('payments')}
                  className="p-6 rounded-xl border-2 hover:border-primary hover:bg-primary/5 transition-all text-left group"
                >
                  <CreditCard className="h-8 w-8 text-primary mb-3 group-hover:scale-110 transition-transform" />
                  <h3 className="font-semibold mb-1">Process Payment</h3>
                  <p className="text-sm text-muted-foreground">Record a new student payment</p>
                </button>
                <button
                  onClick={() => setActiveTab('billing')}
                  className="p-6 rounded-xl border-2 hover:border-primary hover:bg-primary/5 transition-all text-left group"
                >
                  <Users className="h-8 w-8 text-primary mb-3 group-hover:scale-110 transition-transform" />
                  <h3 className="font-semibold mb-1">Manage Billing</h3>
                  <p className="text-sm text-muted-foreground">View and manage student accounts</p>
                </button>
                <button
                  onClick={() => setActiveTab('feestructure')}
                  className="p-6 rounded-xl border-2 hover:border-primary hover:bg-primary/5 transition-all text-left group"
                >
                  <SettingsIcon className="h-8 w-8 text-primary mb-3 group-hover:scale-110 transition-transform" />
                  <h3 className="font-semibold mb-1">Fee Structure</h3>
                  <p className="text-sm text-muted-foreground">Configure program fees</p>
                </button>
                <button
                  onClick={() => setActiveTab('coursefees')}
                  className="p-6 rounded-xl border-2 hover:border-primary hover:bg-primary/5 transition-all text-left group"
                >
                  <BookOpen className="h-8 w-8 text-primary mb-3 group-hover:scale-110 transition-transform" />
                  <h3 className="font-semibold mb-1">Course Fees</h3>
                  <p className="text-sm text-muted-foreground">Manage course-specific fees</p>
                </button>
                <button
                  onClick={() => setActiveTab('reports')}
                  className="p-6 rounded-xl border-2 hover:border-primary hover:bg-primary/5 transition-all text-left group"
                >
                  <FileText className="h-8 w-8 text-primary mb-3 group-hover:scale-110 transition-transform" />
                  <h3 className="font-semibold mb-1">Generate Report</h3>
                  <p className="text-sm text-muted-foreground">Create financial reports</p>
                </button>
                <button
                  onClick={() => setActiveTab('plans')}
                  className="p-6 rounded-xl border-2 hover:border-primary hover:bg-primary/5 transition-all text-left group"
                >
                  <Calendar className="h-8 w-8 text-primary mb-3 group-hover:scale-110 transition-transform" />
                  <h3 className="font-semibold mb-1">Payment Plans</h3>
                  <p className="text-sm text-muted-foreground">Manage installment plans</p>
                </button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Student Billing Tab */}
          <TabsContent value="billing">
            <StudentBillingManagement user={user} />
          </TabsContent>

          {/* Course Fee Management Tab */}
          <TabsContent value="coursefees">
            <CourseFeeManagement />
          </TabsContent>

          {/* Payment Processing Tab */}
          <TabsContent value="payments">
            <PaymentProcessing user={user} />
          </TabsContent>

          {/* Payment Plans Tab */}
          <TabsContent value="plans">
            <EnhancedPaymentPlans user={user} />
          </TabsContent>

          {/* Payment Reminders Tab */}
          <TabsContent value="reminders">
            <PaymentReminders user={user} />
          </TabsContent>

          {/* Advanced Analytics Tab */}
          <TabsContent value="analytics">
            <AdvancedAnalytics user={user} />
          </TabsContent>

          {/* Reports Tab */}
          <TabsContent value="reports">
            <FinancialReports user={user} />
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings">
            <Settings user={user} />
          </TabsContent>

          {/* Resources Tab */}
          <TabsContent value="resources">
            <Resources user={user} />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}