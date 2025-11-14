import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  FileText,
  Search,
  DollarSign,
  AlertCircle,
  Eye,
  CreditCard,
  CheckCircle,
  Clock,
  Receipt,
} from 'lucide-react';
import { collection, query, where, onSnapshot, doc, updateDoc, addDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { User } from '../../lib/types';
import { toast } from 'sonner@2.0.3';
import { paymentMethods, generateTransactionNumber } from '../../lib/feeStructure';
import { createPaymentNotification } from '../../lib/createNotification';

interface Application {
  id: string;
  fullName: string;
  email: string;
  program: string;
  yearLevel: string;
  semester: string;
  academicYear: string;
  selectedCourses: string[];
  status: string;
  paymentStatus: string;
  applicationFeePaid?: number;
  submittedAt: any;
}

interface ApplicationPaymentsProps {
  user: User;
}

const APPLICATION_FEE = 5000; // Minimum application/enrollment fee

export function ApplicationPayments({ user }: ApplicationPaymentsProps) {
  const [applications, setApplications] = useState<Application[]>([]);
  const [selectedApplication, setSelectedApplication] = useState<Application | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  
  // Payment dialog
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [processing, setProcessing] = useState(false);

  // View dialog
  const [viewDialogOpen, setViewDialogOpen] = useState(false);

  useEffect(() => {
    // Listen to pending applications (before registrar approval)
    const applicationsQuery = query(
      collection(db, 'enrollments'),
      where('status', '==', 'pending_payment')
    );

    const unsubscribe = onSnapshot(applicationsQuery, (snapshot) => {
      const applicationData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as Application[];
      
      setApplications(applicationData.sort((a, b) => {
        const timeA = a.submittedAt?.toMillis?.() || 0;
        const timeB = b.submittedAt?.toMillis?.() || 0;
        return timeB - timeA;
      }));
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
    }).format(amount);
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'N/A';
    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
      return 'N/A';
    }
  };

  const getStatusBadge = (application: Application) => {
    if (application.applicationFeePaid && application.applicationFeePaid >= APPLICATION_FEE) {
      return <Badge className="rounded-full bg-green-600 text-white">Payment Complete</Badge>;
    } else if (application.applicationFeePaid && application.applicationFeePaid > 0) {
      return <Badge className="rounded-full bg-yellow-600 text-white">Partial ({formatCurrency(application.applicationFeePaid)})</Badge>;
    }
    return <Badge className="rounded-full bg-orange-600 text-white">Awaiting Payment</Badge>;
  };

  const handleViewDetails = (application: Application) => {
    setSelectedApplication(application);
    setViewDialogOpen(true);
  };

  const handleProcessPayment = (application: Application) => {
    setSelectedApplication(application);
    const alreadyPaid = application.applicationFeePaid || 0;
    const remaining = APPLICATION_FEE - alreadyPaid;
    setAmount(Math.max(remaining, 0).toString());
    setPaymentMethod('cash');
    setReferenceNumber('');
    setNotes('Application/Enrollment Fee');
    setPaymentDialogOpen(true);
  };

  const handleSubmitPayment = async () => {
    if (!selectedApplication) return;

    const paymentAmount = parseFloat(amount);
    if (!paymentAmount || paymentAmount <= 0) {
      toast.error('Please enter a valid payment amount');
      return;
    }

    const alreadyPaid = selectedApplication.applicationFeePaid || 0;
    const totalPaid = alreadyPaid + paymentAmount;

    setProcessing(true);

    try {
      const transactionNumber = generateTransactionNumber();

      // Create transaction record
      await addDoc(collection(db, 'transactions'), {
        transactionNumber,
        studentId: selectedApplication.email, // Use email as temporary ID
        studentName: selectedApplication.fullName,
        studentNumber: 'PENDING', // Will be assigned by registrar
        amount: paymentAmount,
        paymentMethod,
        referenceNumber: referenceNumber || transactionNumber,
        purpose: `${notes || 'Application Fee'} - ${selectedApplication.semester} ${selectedApplication.academicYear}`,
        processedBy: user.id,
        processedByName: user.name,
        isRefund: false,
        createdAt: serverTimestamp(),
      });

      // Update application record
      const applicationUpdate: any = {
        applicationFeePaid: totalPaid,
        paymentStatus: totalPaid >= APPLICATION_FEE ? 'paid' : 'partial',
        updatedAt: serverTimestamp(),
      };

      // If payment complete, change status to awaiting approval
      if (totalPaid >= APPLICATION_FEE) {
        applicationUpdate.status = 'awaiting_approval';
        applicationUpdate.paymentCompletedAt = serverTimestamp();
        applicationUpdate.paymentProcessedBy = user.id;
        
        toast.success(
          <div>
            <p className="font-medium">Payment Completed!</p>
            <p className="text-sm mt-1">
              {selectedApplication.fullName}'s application is now ready for Registrar approval.
            </p>
            <p className="text-xs mt-2 text-muted-foreground">
              Receipt #{transactionNumber}
            </p>
          </div>,
          { duration: 6000 }
        );
      } else {
        toast.success('Payment processed successfully', {
          description: `Receipt #${transactionNumber}. Remaining: ${formatCurrency(APPLICATION_FEE - totalPaid)}`,
        });
      }

      await updateDoc(doc(db, 'enrollments', selectedApplication.id), applicationUpdate);

      // Send payment notification if user has been activated
      try {
        // Try to find user by email
        const usersQuery = query(collection(db, 'users'), where('email', '==', selectedApplication.email));
        const usersSnapshot = await getDoc(doc(db, 'users', selectedApplication.email));
        
        // For applications, we might not have a userId yet, so this is optional
        if (usersSnapshot.exists()) {
          const userData = usersSnapshot.data();
          const userId = userData.id || usersSnapshot.id;
          
          const remaining = APPLICATION_FEE - totalPaid;
          await createPaymentNotification(
            userId,
            paymentAmount,
            remaining,
            undefined,
            transactionNumber
          );
        }
      } catch (notifError) {
        console.error('Error sending payment notification:', notifError);
        // Don't fail the payment if notification fails
      }

      // Reset and close
      setPaymentDialogOpen(false);
      setAmount('');
      setPaymentMethod('cash');
      setReferenceNumber('');
      setNotes('');
      setSelectedApplication(null);

    } catch (error) {
      console.error('Error processing payment:', error);
      toast.error('Failed to process payment');
    } finally {
      setProcessing(false);
    }
  };

  const filteredApplications = applications.filter(application => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      application.fullName.toLowerCase().includes(search) ||
      application.email.toLowerCase().includes(search) ||
      application.program.toLowerCase().includes(search)
    );
  });

  const stats = {
    total: applications.length,
    awaitingPayment: applications.filter(a => !a.applicationFeePaid || a.applicationFeePaid === 0).length,
    partialPayment: applications.filter(a => {
      const paid = a.applicationFeePaid || 0;
      return paid > 0 && paid < APPLICATION_FEE;
    }).length,
    paymentComplete: applications.filter(a => (a.applicationFeePaid || 0) >= APPLICATION_FEE).length,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto"></div>
          <p className="text-muted-foreground">Loading applications...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Total Applications</CardTitle>
            <FileText className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.total}</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Awaiting Payment</CardTitle>
            <Clock className="h-5 w-5 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.awaitingPayment}</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Partial Payments</CardTitle>
            <DollarSign className="h-5 w-5 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.partialPayment}</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Ready for Approval</CardTitle>
            <CheckCircle className="h-5 w-5 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.paymentComplete}</div>
          </CardContent>
        </Card>
      </div>

      {/* Main Table */}
      <Card className="rounded-2xl border-border shadow-sm">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Application Fee Processing</CardTitle>
              <CardDescription>Process application fees before Registrar approval</CardDescription>
            </div>
            <FileText className="h-5 w-5 text-primary" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, or program..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 rounded-xl"
              />
            </div>

            {/* Table */}
            {filteredApplications.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                <p>No applications found</p>
                <p className="text-sm mt-1">
                  {searchTerm ? 'Try adjusting your search' : 'New applications will appear here'}
                </p>
              </div>
            ) : (
              <div className="border rounded-xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Applicant</TableHead>
                      <TableHead>Program</TableHead>
                      <TableHead>Application Fee</TableHead>
                      <TableHead>Paid</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredApplications.map((application) => {
                      const paid = application.applicationFeePaid || 0;
                      return (
                        <TableRow key={application.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{application.fullName}</p>
                              <p className="text-sm text-muted-foreground">{application.email}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="max-w-[200px]">
                              <p className="text-sm truncate">{application.program}</p>
                              <p className="text-xs text-muted-foreground">{application.yearLevel} • {application.semester}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="font-medium">{formatCurrency(APPLICATION_FEE)}</span>
                          </TableCell>
                          <TableCell>
                            {paid > 0 ? (
                              <span className="text-green-600 font-medium">{formatCurrency(paid)}</span>
                            ) : (
                              <span className="text-muted-foreground">₱0.00</span>
                            )}
                          </TableCell>
                          <TableCell>{getStatusBadge(application)}</TableCell>
                          <TableCell>
                            <span className="text-sm text-muted-foreground">{formatDate(application.submittedAt)}</span>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleViewDetails(application)}
                                className="rounded-lg"
                              >
                                <Eye className="h-4 w-4 mr-1" />
                                View
                              </Button>
                              {paid < APPLICATION_FEE && (
                                <Button
                                  size="sm"
                                  onClick={() => handleProcessPayment(application)}
                                  className="rounded-lg bg-primary hover:bg-primary/90"
                                >
                                  <CreditCard className="h-4 w-4 mr-1" />
                                  Pay
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* View Details Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Application Details</DialogTitle>
            <DialogDescription>Complete application information</DialogDescription>
          </DialogHeader>

          {selectedApplication && (
            <div className="space-y-6">
              {/* Applicant Info */}
              <div className="space-y-3">
                <h3 className="font-medium text-primary">Applicant Information</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <Label className="text-muted-foreground">Name</Label>
                    <p>{selectedApplication.fullName}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Email</Label>
                    <p>{selectedApplication.email}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Program</Label>
                    <p>{selectedApplication.program}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Year Level</Label>
                    <p>{selectedApplication.yearLevel}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Semester</Label>
                    <p>{selectedApplication.semester}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Academic Year</Label>
                    <p>{selectedApplication.academicYear}</p>
                  </div>
                </div>
              </div>

              {/* Payment Summary */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border-2 border-blue-100">
                <div>
                  <p className="text-sm text-muted-foreground">Application Fee</p>
                  <p className="text-lg font-bold">{formatCurrency(APPLICATION_FEE)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Amount Paid</p>
                  <p className={`text-lg font-bold ${(selectedApplication.applicationFeePaid || 0) >= APPLICATION_FEE ? 'text-green-600' : 'text-orange-600'}`}>
                    {formatCurrency(selectedApplication.applicationFeePaid || 0)}
                  </p>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setViewDialogOpen(false)} className="rounded-xl">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Process Application Fee</DialogTitle>
            <DialogDescription>
              Process application fee for {selectedApplication?.fullName}
            </DialogDescription>
          </DialogHeader>

          {selectedApplication && (
            <div className="space-y-4">
              {/* Fee Info */}
              <div className="bg-blue-50 p-4 rounded-xl border-2 border-blue-100">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-blue-600">Application Fee</span>
                  <span className="text-2xl font-bold text-blue-900">{formatCurrency(APPLICATION_FEE)}</span>
                </div>
                {selectedApplication.applicationFeePaid && selectedApplication.applicationFeePaid > 0 && (
                  <p className="text-xs text-blue-600">
                    Already paid: {formatCurrency(selectedApplication.applicationFeePaid)} | 
                    Remaining: {formatCurrency(APPLICATION_FEE - selectedApplication.applicationFeePaid)}
                  </p>
                )}
              </div>

              {/* Payment Form */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="payment-amount">Payment Amount *</Label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="payment-amount"
                      type="number"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="pl-10 rounded-xl"
                      min="0"
                      step="0.01"
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setAmount(APPLICATION_FEE.toString())}
                    className="rounded-lg text-xs"
                  >
                    Full Amount ({formatCurrency(APPLICATION_FEE)})
                  </Button>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="payment-method-select">Payment Method *</Label>
                  <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                    <SelectTrigger id="payment-method-select" className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {paymentMethods.map((method) => (
                        <SelectItem key={method.value} value={method.value}>
                          {method.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reference-num">Reference Number</Label>
                  <Input
                    id="reference-num"
                    placeholder="Optional reference number"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="rounded-xl"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="payment-notes">Notes</Label>
                  <Input
                    id="payment-notes"
                    placeholder="e.g., Application Fee"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setPaymentDialogOpen(false)}
              disabled={processing}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitPayment}
              disabled={processing || !amount || parseFloat(amount) <= 0}
              className="rounded-xl bg-primary hover:bg-primary/90"
            >
              <Receipt className="h-4 w-4 mr-2" />
              {processing ? 'Processing...' : 'Process Payment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
