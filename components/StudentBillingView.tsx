import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Separator } from './ui/separator';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { 
  AlertCircle, 
  Download, 
  Receipt, 
  DollarSign,
  Calendar,
  CreditCard,
  CheckCircle2,
  XCircle,
  Clock
} from 'lucide-react';
import { db } from '../lib/firebase';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { StudentAccount, Transaction } from '../lib/types';

interface StudentBillingViewProps {
  studentId: string;
  isParentView?: boolean;
}

export function StudentBillingView({ studentId, isParentView = false }: StudentBillingViewProps) {
  const [billing, setBilling] = useState<StudentAccount | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Listen to student account
    const accountQuery = query(
      collection(db, 'student_accounts'),
      where('studentId', '==', studentId)
    );

    const unsubscribeAccount = onSnapshot(accountQuery, (snapshot) => {
      if (!snapshot.empty) {
        const doc = snapshot.docs[0];
        const data = doc.data();
        setBilling({
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as StudentAccount);
      } else {
        setBilling(null);
      }
      setLoading(false);
    });

    // Listen to transactions
    const transactionsQuery = query(
      collection(db, 'transactions'),
      where('studentId', '==', studentId)
    );

    const unsubscribeTransactions = onSnapshot(transactionsQuery, (snapshot) => {
      const txs = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate() || new Date(),
        } as Transaction;
      }).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      setTransactions(txs);
    });

    return () => {
      unsubscribeAccount();
      unsubscribeTransactions();
    };
  }, [studentId]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'paid':
        return <CheckCircle2 className="h-5 w-5 text-green-600" />;
      case 'partial':
        return <Clock className="h-5 w-5 text-yellow-600" />;
      case 'unpaid':
        return <XCircle className="h-5 w-5 text-red-600" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'partial':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'unpaid':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
    }).format(amount);
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  };

  if (loading) {
    return (
      <Card className="rounded-2xl">
        <CardContent className="p-8">
          <div className="text-center text-muted-foreground">Loading billing information...</div>
        </CardContent>
      </Card>
    );
  }

  if (!billing) {
    return (
      <Card className="rounded-2xl">
        <CardContent className="p-8">
          <div className="text-center">
            <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No billing information available yet.</p>
            <p className="text-sm text-muted-foreground mt-2">
              Billing will be available after enrollment is approved.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Payment Status Alert */}
      {billing.amountPaid === 0 && (
        <Alert className="rounded-2xl border-2 border-orange-200 bg-orange-50">
          <AlertCircle className="h-5 w-5 text-orange-600" />
          <AlertTitle className="text-lg text-orange-900">Payment Required to Access Schedule</AlertTitle>
          <AlertDescription className="mt-2 text-orange-800">
            You need to make at least a partial payment to unlock your class schedule. 
            Please visit the Business Office to process your payment.
          </AlertDescription>
        </Alert>
      )}

      {/* Financial Hold Alert */}
      {billing.hasHold && (
        <Alert variant="destructive" className="rounded-2xl border-2">
          <AlertCircle className="h-5 w-5" />
          <AlertTitle className="text-lg">Financial Hold</AlertTitle>
          <AlertDescription className="mt-2">
            Your account has a financial hold due to an outstanding balance. Please settle your
            payment at the Business Office to access all features and services.
          </AlertDescription>
        </Alert>
      )}

      {/* Payment Confirmation Alert */}
      {billing.amountPaid > 0 && billing.balance > 0 && (
        <Alert className="rounded-2xl border-2 border-green-200 bg-green-50">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          <AlertTitle className="text-lg text-green-900">Payment Received - Schedule Unlocked</AlertTitle>
          <AlertDescription className="mt-2 text-green-800">
            Thank you for your payment! Your class schedule is now accessible in the Schedule tab. 
            You still have a remaining balance of <strong>{formatCurrency(billing.balance)}</strong>.
          </AlertDescription>
        </Alert>
      )}

      {/* Fully Paid Alert */}
      {billing.balance === 0 && billing.amountPaid > 0 && (
        <Alert className="rounded-2xl border-2 border-green-200 bg-green-50">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          <AlertTitle className="text-lg text-green-900">Account Fully Paid</AlertTitle>
          <AlertDescription className="mt-2 text-green-800">
            Congratulations! Your account is fully paid. You have full access to all features including your class schedule.
          </AlertDescription>
        </Alert>
      )}

      {/* Billing Summary */}
      <Card className="rounded-2xl shadow-lg border-2">
        <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-t-2xl">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl">Billing Summary</CardTitle>
              <CardDescription className="text-base mt-2">
                {billing.program} • {billing.yearLevel} • {billing.semester} {billing.academicYear}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {getStatusIcon(billing.status)}
              <Badge className={`${getStatusColor(billing.status)} px-4 py-1.5 text-sm uppercase`}>
                {billing.status}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {/* Amount Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-blue-50 p-4 rounded-xl border-2 border-blue-100">
              <div className="flex items-center gap-2 text-blue-600 mb-2">
                <Receipt className="h-5 w-5" />
                <span className="text-sm">Total Amount</span>
              </div>
              <p className="text-2xl text-blue-900">{formatCurrency(billing.totalAmount)}</p>
            </div>
            <div className="bg-green-50 p-4 rounded-xl border-2 border-green-100">
              <div className="flex items-center gap-2 text-green-600 mb-2">
                <CheckCircle2 className="h-5 w-5" />
                <span className="text-sm">Amount Paid</span>
              </div>
              <p className="text-2xl text-green-900">{formatCurrency(billing.amountPaid)}</p>
            </div>
            <div className={`p-4 rounded-xl border-2 ${
              billing.balance > 0 ? 'bg-red-50 border-red-100' : 'bg-green-50 border-green-100'
            }`}>
              <div className={`flex items-center gap-2 mb-2 ${
                billing.balance > 0 ? 'text-red-600' : 'text-green-600'
              }`}>
                <DollarSign className="h-5 w-5" />
                <span className="text-sm">Balance</span>
              </div>
              <p className={`text-2xl ${
                billing.balance > 0 ? 'text-red-900' : 'text-green-900'
              }`}>
                {formatCurrency(billing.balance)}
              </p>
            </div>
          </div>

          <Separator />

          {/* Fee Breakdown */}
          <div>
            <h3 className="text-lg mb-4 flex items-center gap-2">
              <Receipt className="h-5 w-5 text-primary" />
              Complete Fee Breakdown
            </h3>
            <div className="space-y-4">
              {/* Tuition Section */}
              <div className="border-2 border-primary/20 rounded-xl overflow-hidden">
                <div className="bg-primary/5 p-3 border-b border-primary/20">
                  <p className="font-semibold text-primary">Tuition Fee</p>
                </div>
                <div className="p-3">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Base Tuition per Semester</span>
                    <span className="text-lg font-bold text-primary">{formatCurrency(billing.tuitionFee)}</span>
                  </div>
                </div>
              </div>

              {/* Miscellaneous Fees Section */}
              <div className="border-2 border-blue-200 rounded-xl overflow-hidden">
                <div className="bg-blue-50 p-3 border-b border-blue-200">
                  <p className="font-semibold text-blue-900">Miscellaneous Fees</p>
                </div>
                <div className="p-3 space-y-2">
                  {Object.entries(billing.otherFees)
                    .filter(([feeName]) => feeName !== 'Course Fees')
                    .map(([feeName, amount]) => (
                      <div key={feeName} className="flex justify-between items-center py-2 border-b last:border-b-0">
                        <span className="text-sm text-muted-foreground">{feeName}</span>
                        <span className="font-medium">{formatCurrency(amount as number)}</span>
                      </div>
                    ))}
                  <div className="flex justify-between items-center pt-2 mt-2 border-t-2 border-blue-200">
                    <span className="font-semibold text-blue-900">Subtotal</span>
                    <span className="font-bold text-blue-900">
                      {formatCurrency(
                        Object.entries(billing.otherFees)
                          .filter(([feeName]) => feeName !== 'Course Fees')
                          .reduce((sum, [_, amount]) => sum + (amount as number), 0)
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Course Fees Section (if applicable) */}
              {billing.courseFeeBreakdown && billing.courseFeeBreakdown.length > 0 && (
                <div className="border-2 border-green-200 rounded-xl overflow-hidden">
                  <div className="bg-green-50 p-3 border-b border-green-200">
                    <p className="font-semibold text-green-900">Course-Specific Fees</p>
                  </div>
                  <div className="p-3 space-y-2">
                    {billing.courseFeeBreakdown.map((course) => (
                      <div key={course.courseId} className="flex justify-between items-start py-2 border-b last:border-b-0">
                        <div className="flex-1">
                          <p className="font-medium text-sm">{course.courseCode}</p>
                          <p className="text-xs text-muted-foreground">{course.courseName}</p>
                        </div>
                        <span className="font-medium">{formatCurrency(course.fee)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between items-center pt-2 mt-2 border-t-2 border-green-200">
                      <span className="font-semibold text-green-900">Subtotal</span>
                      <span className="font-bold text-green-900">
                        {formatCurrency(
                          billing.courseFeeBreakdown.reduce((sum, course) => sum + course.fee, 0)
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Total Section */}
              <Separator className="my-4" />
              <div className="bg-gradient-to-r from-primary/10 to-emerald-100 p-4 rounded-xl border-2 border-primary/30">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Amount Due</p>
                    <p className="text-xs text-muted-foreground mt-1">for {billing.semester} {billing.academicYear}</p>
                  </div>
                  <span className="text-3xl font-bold text-primary">{formatCurrency(billing.totalAmount)}</span>
                </div>
              </div>

              {/* Payment Summary */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-green-50 p-3 rounded-lg border border-green-200">
                  <p className="text-xs text-green-600 mb-1">Amount Paid</p>
                  <p className="text-lg font-bold text-green-900">{formatCurrency(billing.amountPaid)}</p>
                </div>
                <div className={`p-3 rounded-lg border ${
                  billing.balance > 0 ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'
                }`}>
                  <p className={`text-xs mb-1 ${billing.balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    Outstanding Balance
                  </p>
                  <p className={`text-lg font-bold ${billing.balance > 0 ? 'text-red-900' : 'text-green-900'}`}>
                    {formatCurrency(billing.balance)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <Button 
              variant="outline" 
              className="flex-1 rounded-xl"
              onClick={() => alert('Download feature coming soon!')}
            >
              <Download className="h-4 w-4 mr-2" />
              Download Statement
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Payment History */}
      <Card className="rounded-2xl shadow-lg border-2">
        <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-2xl">
          <CardTitle className="text-xl flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Payment History
          </CardTitle>
          <CardDescription>
            All payments and transactions
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          {transactions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Receipt className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No payment history yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {transactions.map((transaction) => (
                <div
                  key={transaction.id}
                  className="flex items-center justify-between p-4 border-2 rounded-xl hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-start gap-4">
                    <div className={`p-2 rounded-lg ${
                      transaction.isRefund ? 'bg-red-100' : 'bg-green-100'
                    }`}>
                      {transaction.isRefund ? (
                        <XCircle className="h-5 w-5 text-red-600" />
                      ) : (
                        <CheckCircle2 className="h-5 w-5 text-green-600" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium">
                        {transaction.isRefund ? 'Refund' : 'Payment Received'}
                      </p>
                      <p className="text-sm text-muted-foreground">{transaction.purpose}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDate(transaction.createdAt)}
                        </span>
                        <span className="flex items-center gap-1">
                          <CreditCard className="h-3 w-3" />
                          {transaction.paymentMethod.replace('_', ' ').toUpperCase()}
                        </span>
                        <span className="flex items-center gap-1">
                          <Receipt className="h-3 w-3" />
                          {transaction.transactionNumber}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className={`text-right ${
                    transaction.isRefund ? 'text-red-600' : 'text-green-600'
                  }`}>
                    <p className="text-lg font-bold">
                      {transaction.isRefund ? '-' : '+'}{formatCurrency(transaction.amount)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
