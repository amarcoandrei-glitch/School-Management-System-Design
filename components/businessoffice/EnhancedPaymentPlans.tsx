import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import {
  Calendar,
  Plus,
  Eye,
  CheckCircle,
  Clock,
  AlertCircle,
  Search,
  Filter,
  Trash2,
  DollarSign,
  CreditCard,
} from 'lucide-react';
import { collection, query, onSnapshot, orderBy, addDoc, doc, updateDoc, serverTimestamp, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { PaymentPlan, StudentAccount, User } from '../../lib/types';
import { toast } from 'sonner@2.0.3';

interface EnhancedPaymentPlansProps {
  user: User;
}

export function EnhancedPaymentPlans({ user }: EnhancedPaymentPlansProps) {
  const [plans, setPlans] = useState<PaymentPlan[]>([]);
  const [accounts, setAccounts] = useState<StudentAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PaymentPlan | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  
  // Create plan form
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [numberOfInstallments, setNumberOfInstallments] = useState('3');
  const [downPayment, setDownPayment] = useState('');
  const [startDate, setStartDate] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const plansQuery = query(
      collection(db, 'payment_plans'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(plansQuery, (snapshot) => {
      const plansData = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate() || new Date(),
          installments: data.installments?.map((inst: any) => ({
            ...inst,
            dueDate: inst.dueDate?.toDate() || new Date(),
            paidDate: inst.paidDate?.toDate(),
          })) || [],
        } as PaymentPlan;
      });
      setPlans(plansData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    // Load accounts with balance
    const accountsQuery = query(
      collection(db, 'student_accounts'),
      where('balance', '>', 0)
    );

    const unsubscribe = onSnapshot(accountsQuery, (snapshot) => {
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

    return () => unsubscribe();
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
    }).format(amount);
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      active: 'bg-blue-100 text-blue-800 border-blue-200',
      completed: 'bg-green-100 text-green-800 border-green-200',
      defaulted: 'bg-red-100 text-red-800 border-red-200',
    };
    return (
      <Badge className={styles[status as keyof typeof styles]}>
        {status.toUpperCase()}
      </Badge>
    );
  };

  const filteredPlans = plans.filter(plan => {
    const studentId = plan.studentId || '';
    const searchLower = searchTerm.toLowerCase();
    
    const matchesSearch = studentId.toLowerCase().includes(searchLower);
    
    const matchesStatus = statusFilter === 'all' || plan.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const handleCreatePlan = async () => {
    if (!selectedAccountId) {
      toast.error('Please select a student');
      return;
    }

    const account = accounts.find(a => a.id === selectedAccountId);
    if (!account) {
      toast.error('Student account not found');
      return;
    }

    const numInstallments = parseInt(numberOfInstallments);
    if (numInstallments < 2 || numInstallments > 12) {
      toast.error('Number of installments must be between 2 and 12');
      return;
    }

    const downPaymentAmount = parseFloat(downPayment) || 0;
    if (downPaymentAmount >= account.balance) {
      toast.error('Down payment must be less than the total balance');
      return;
    }

    const start = new Date(startDate);
    if (!startDate || isNaN(start.getTime())) {
      toast.error('Please select a valid start date');
      return;
    }

    setCreating(true);

    try {
      // Calculate installment amounts
      const remainingBalance = account.balance - downPaymentAmount;
      const baseInstallmentAmount = Math.floor((remainingBalance / numInstallments) * 100) / 100;
      const lastInstallmentAmount = remainingBalance - (baseInstallmentAmount * (numInstallments - 1));

      // Generate installments
      const installments = [];
      for (let i = 0; i < numInstallments; i++) {
        const dueDate = new Date(start);
        dueDate.setMonth(dueDate.getMonth() + i);

        installments.push({
          installmentNumber: i + 1,
          amount: i === numInstallments - 1 ? lastInstallmentAmount : baseInstallmentAmount,
          dueDate: dueDate,
          isPaid: false,
        });
      }

      const planData = {
        studentId: account.studentId,
        studentAccountId: account.id,
        totalAmount: account.balance,
        downPayment: downPaymentAmount,
        remainingAmount: remainingBalance,
        numberOfInstallments: numInstallments,
        installments,
        status: 'active',
        createdBy: user.id,
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, 'payment_plans'), planData);

      // Update student account with payment plan info
      const accountRef = doc(db, 'student_accounts', account.id);
      await updateDoc(accountRef, {
        paymentPlanId: 'pending', // Will be updated with actual ID
        hasPaymentPlan: true,
      });

      toast.success('Payment plan created successfully');
      setCreateDialogOpen(false);
      resetForm();
    } catch (error) {
      console.error('Error creating payment plan:', error);
      toast.error('Failed to create payment plan');
    } finally {
      setCreating(false);
    }
  };

  const handleRecordPayment = async (planId: string, installmentNumber: number) => {
    try {
      const plan = plans.find(p => p.id === planId);
      if (!plan) return;

      const updatedInstallments = plan.installments.map(inst => {
        if (inst.installmentNumber === installmentNumber) {
          return {
            ...inst,
            isPaid: true,
            paidDate: new Date(),
          };
        }
        return inst;
      });

      const allPaid = updatedInstallments.every(inst => inst.isPaid);

      const planRef = doc(db, 'payment_plans', planId);
      await updateDoc(planRef, {
        installments: updatedInstallments,
        status: allPaid ? 'completed' : 'active',
      });

      toast.success('Installment payment recorded');
    } catch (error) {
      console.error('Error recording payment:', error);
      toast.error('Failed to record payment');
    }
  };

  const resetForm = () => {
    setSelectedAccountId('');
    setNumberOfInstallments('3');
    setDownPayment('');
    setStartDate('');
  };

  const selectedAccount = accounts.find(a => a.id === selectedAccountId);

  const activePlans = plans.filter(p => p.status === 'active').length;
  const completedPlans = plans.filter(p => p.status === 'completed').length;
  const overdueInstallments = plans.reduce((count, plan) => {
    return count + plan.installments.filter(inst => 
      !inst.isPaid && new Date(inst.dueDate) < new Date()
    ).length;
  }, 0);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="rounded-xl bg-gradient-to-br from-blue-50 to-cyan-50 border-2 border-blue-100">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Calendar className="h-5 w-5 text-blue-600" />
              </div>
              <span className="text-sm text-blue-700">Active Plans</span>
            </div>
            <p className="text-3xl font-bold text-blue-900">{activePlans}</p>
          </CardContent>
        </Card>

        <Card className="rounded-xl bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-100">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <span className="text-sm text-green-700">Completed</span>
            </div>
            <p className="text-3xl font-bold text-green-900">{completedPlans}</p>
          </CardContent>
        </Card>

        <Card className="rounded-xl bg-gradient-to-br from-red-50 to-orange-50 border-2 border-red-100">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-red-100 rounded-lg">
                <AlertCircle className="h-5 w-5 text-red-600" />
              </div>
              <span className="text-sm text-red-700">Overdue</span>
            </div>
            <p className="text-3xl font-bold text-red-900">{overdueInstallments}</p>
          </CardContent>
        </Card>

        <Card className="rounded-xl bg-gradient-to-br from-purple-50 to-pink-50 border-2 border-purple-100">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-purple-100 rounded-lg">
                <CreditCard className="h-5 w-5 text-purple-600" />
              </div>
              <span className="text-sm text-purple-700">Total Plans</span>
            </div>
            <p className="text-3xl font-bold text-purple-900">{plans.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Card */}
      <Card className="rounded-2xl shadow-lg border-2">
        <CardHeader className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-t-2xl">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl flex items-center gap-2">
                <Calendar className="h-6 w-6" />
                Payment Plans Management
              </CardTitle>
              <CardDescription className="mt-2">
                Create and manage student installment payment plans
              </CardDescription>
            </div>
            <Button 
              onClick={() => setCreateDialogOpen(true)}
              className="rounded-xl bg-purple-600 hover:bg-purple-700"
            >
              <Plus className="h-4 w-4 mr-2" />
              Create Plan
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by student ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 rounded-xl"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-48 rounded-xl">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="defaulted">Defaulted</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Plans List */}
          {loading ? (
            <div className="text-center py-12 text-muted-foreground">
              Loading payment plans...
            </div>
          ) : filteredPlans.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-20" />
              <p className="text-muted-foreground mb-4">No payment plans found</p>
              <Button 
                onClick={() => setCreateDialogOpen(true)}
                className="rounded-xl"
              >
                <Plus className="h-4 w-4 mr-2" />
                Create First Plan
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredPlans.map((plan) => {
                const paidInstallments = plan.installments.filter(i => i.isPaid).length;
                const totalInstallments = plan.installments.length;
                const progress = (paidInstallments / totalInstallments) * 100;
                const nextDue = plan.installments.find(i => !i.isPaid);

                return (
                  <Card key={plan.id} className="rounded-xl border-2 hover:shadow-md transition-shadow">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <p className="font-semibold text-lg">Payment Plan #{plan.id.slice(-6)}</p>
                          <p className="text-sm text-muted-foreground">
                            Student ID: {plan.studentId}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Total: {formatCurrency(plan.totalAmount)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {getStatusBadge(plan.status)}
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="bg-muted/50 p-3 rounded-lg">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-sm">Progress</span>
                            <span className="text-sm font-medium">
                              {paidInstallments} / {totalInstallments} installments paid
                            </span>
                          </div>
                          <div className="w-full bg-muted rounded-full h-2">
                            <div
                              className="bg-primary h-2 rounded-full transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>

                        {nextDue && (
                          <div className="bg-orange-50 border-2 border-orange-200 p-3 rounded-lg">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Clock className="h-4 w-4 text-orange-600" />
                                <span className="text-sm text-orange-900">
                                  Next Payment Due: {nextDue.dueDate.toLocaleDateString()}
                                </span>
                              </div>
                              <span className="font-bold text-orange-900">
                                {formatCurrency(nextDue.amount)}
                              </span>
                            </div>
                          </div>
                        )}

                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            className="flex-1 rounded-lg"
                            onClick={() => {
                              setSelectedPlan(plan);
                              setViewDialogOpen(true);
                            }}
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            View Details
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Plan Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl flex items-center gap-2">
              <Plus className="h-6 w-6" />
              Create Payment Plan
            </DialogTitle>
            <DialogDescription>
              Set up an installment payment plan for a student
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 mt-4">
            <div className="space-y-2">
              <Label>Select Student</Label>
              <Select value={selectedAccountId} onValueChange={setSelectedAccountId}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Choose a student..." />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      {account.studentName} ({account.studentNumber}) - {formatCurrency(account.balance)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedAccount && (
              <div className="bg-blue-50 border-2 border-blue-200 p-4 rounded-xl">
                <p className="text-sm font-semibold text-blue-900 mb-2">Student Details</p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-blue-600">Program:</span>
                    <p className="font-medium text-blue-900">{selectedAccount.program}</p>
                  </div>
                  <div>
                    <span className="text-blue-600">Current Balance:</span>
                    <p className="font-bold text-blue-900">{formatCurrency(selectedAccount.balance)}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Number of Installments</Label>
                <Select value={numberOfInstallments} onValueChange={setNumberOfInstallments}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2, 3, 4, 6, 8, 10, 12].map((num) => (
                      <SelectItem key={num} value={num.toString()}>
                        {num} installments
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Down Payment (Optional)</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="number"
                    placeholder="0.00"
                    value={downPayment}
                    onChange={(e) => setDownPayment(e.target.value)}
                    className="pl-10 rounded-xl"
                    min="0"
                    step="0.01"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>First Payment Due Date</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-xl"
                min={new Date().toISOString().split('T')[0]}
              />
            </div>

            {selectedAccount && numberOfInstallments && (
              <div className="bg-muted/50 p-4 rounded-xl">
                <p className="text-sm font-semibold mb-2">Payment Plan Summary</p>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span>Total Balance:</span>
                    <span className="font-medium">{formatCurrency(selectedAccount.balance)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Down Payment:</span>
                    <span className="font-medium">{formatCurrency(parseFloat(downPayment) || 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Remaining to Split:</span>
                    <span className="font-medium">
                      {formatCurrency(selectedAccount.balance - (parseFloat(downPayment) || 0))}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t">
                    <span className="font-semibold">Installment Amount:</span>
                    <span className="font-bold">
                      ~{formatCurrency((selectedAccount.balance - (parseFloat(downPayment) || 0)) / parseInt(numberOfInstallments))}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <Button
                onClick={handleCreatePlan}
                disabled={creating || !selectedAccountId || !startDate}
                className="flex-1 rounded-xl h-12"
              >
                <Calendar className="h-4 w-4 mr-2" />
                {creating ? 'Creating...' : 'Create Payment Plan'}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setCreateDialogOpen(false);
                  resetForm();
                }}
                className="rounded-xl"
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Plan Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-2xl flex items-center gap-2">
              <Eye className="h-6 w-6" />
              Payment Plan Details
            </DialogTitle>
            <DialogDescription>
              Detailed view of the payment plan and all installments
            </DialogDescription>
          </DialogHeader>

          {selectedPlan && (
            <div className="space-y-6 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-muted/50 p-4 rounded-xl">
                  <p className="text-sm text-muted-foreground mb-1">Total Amount</p>
                  <p className="text-2xl font-bold">{formatCurrency(selectedPlan.totalAmount)}</p>
                </div>
                <div className="bg-muted/50 p-4 rounded-xl">
                  <p className="text-sm text-muted-foreground mb-1">Status</p>
                  <div className="mt-1">{getStatusBadge(selectedPlan.status)}</div>
                </div>
              </div>

              <div>
                <h3 className="font-semibold mb-3">Installment Schedule</h3>
                <div className="border-2 rounded-xl overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead>Installment</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Due Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedPlan.installments.map((inst) => {
                        const isOverdue = !inst.isPaid && new Date(inst.dueDate) < new Date();

                        return (
                          <TableRow key={inst.installmentNumber}>
                            <TableCell className="font-medium">
                              #{inst.installmentNumber}
                            </TableCell>
                            <TableCell className="font-bold">
                              {formatCurrency(inst.amount)}
                            </TableCell>
                            <TableCell>
                              <span className={isOverdue ? 'text-red-600' : ''}>
                                {inst.dueDate.toLocaleDateString()}
                                {isOverdue && <AlertCircle className="inline h-4 w-4 ml-1" />}
                              </span>
                            </TableCell>
                            <TableCell>
                              {inst.isPaid ? (
                                <Badge className="bg-green-100 text-green-800">
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  Paid
                                </Badge>
                              ) : isOverdue ? (
                                <Badge className="bg-red-100 text-red-800">
                                  <AlertCircle className="h-3 w-3 mr-1" />
                                  Overdue
                                </Badge>
                              ) : (
                                <Badge className="bg-yellow-100 text-yellow-800">
                                  <Clock className="h-3 w-3 mr-1" />
                                  Pending
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              {!inst.isPaid && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleRecordPayment(selectedPlan.id, inst.installmentNumber)}
                                  className="rounded-lg"
                                >
                                  Record Payment
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>

              <Button
                variant="outline"
                onClick={() => setViewDialogOpen(false)}
                className="w-full rounded-xl"
              >
                Close
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
