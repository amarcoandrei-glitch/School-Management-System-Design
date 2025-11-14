import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { Label } from '../ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { Textarea } from '../ui/textarea';
import { Alert, AlertDescription } from '../ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import {
  CreditCard,
  Search,
  Receipt,
  CheckCircle,
  AlertCircle,
  DollarSign,
  Printer,
} from 'lucide-react';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { StudentAccount, User } from '../../lib/types';
import { toast } from 'sonner@2.0.3';
import { paymentMethods, generateTransactionNumber } from '../../lib/feeStructure';
import { createPaymentNotification } from '../../lib/createNotification';

interface PaymentProcessingProps {
  user: User;
}

export function PaymentProcessing({ user }: PaymentProcessingProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAccount, setSelectedAccount] = useState<StudentAccount | null>(null);
  const [accounts, setAccounts] = useState<StudentAccount[]>([]);
  const [searching, setSearching] = useState(false);
  
  // Payment form
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [processing, setProcessing] = useState(false);
  
  // Receipt dialog
  const [receiptDialogOpen, setReceiptDialogOpen] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<any>(null);

  useEffect(() => {
    if (searchTerm.length >= 2) {
      setSearching(true);
      const accountsQuery = query(
        collection(db, 'student_accounts')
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
        }).filter(account => {
          // Safely handle undefined values
          const studentName = account.studentName || '';
          const studentNumber = account.studentNumber || '';
          const searchLower = searchTerm.toLowerCase();
          
          return studentName.toLowerCase().includes(searchLower) ||
                 studentNumber.toLowerCase().includes(searchLower);
        });
        setAccounts(accountsData);
        setSearching(false);
      });

      return () => unsubscribe();
    } else {
      setAccounts([]);
    }
  }, [searchTerm]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
    }).format(amount);
  };

  const handleSelectAccount = (account: StudentAccount) => {
    setSelectedAccount(account);
    setSearchTerm('');
    setAccounts([]);
    // Pre-fill amount with balance if unpaid
    if (account.balance > 0) {
      setAmount(account.balance.toString());
    }
  };

  const handleProcessPayment = async () => {
    if (!selectedAccount) {
      toast.error('Please select a student account');
      return;
    }

    const paymentAmount = parseFloat(amount);
    if (!paymentAmount || paymentAmount <= 0) {
      toast.error('Please enter a valid payment amount');
      return;
    }

    if (paymentAmount > selectedAccount.balance) {
      toast.error('Payment amount cannot exceed the balance');
      return;
    }

    setProcessing(true);

    try {
      // Generate transaction number
      const transactionNumber = generateTransactionNumber();

      // Ensure studentNumber exists (fallback to generating one if missing)
      const studentNumber = selectedAccount.studentNumber || `STU-${selectedAccount.studentId.substring(0, 8)}`;
      
      // If studentNumber was missing, update the account
      if (!selectedAccount.studentNumber) {
        console.warn(`⚠️ Student account ${selectedAccount.id} missing studentNumber, updating...`);
        const accountRef = doc(db, 'student_accounts', selectedAccount.id);
        await updateDoc(accountRef, {
          studentNumber,
          updatedAt: serverTimestamp(),
        });
      }

      // Create transaction record
      const transactionData = {
        transactionNumber,
        studentId: selectedAccount.studentId,
        studentName: selectedAccount.studentName,
        studentNumber,
        amount: paymentAmount,
        paymentMethod,
        referenceNumber: referenceNumber || transactionNumber,
        purpose: `${notes || 'Tuition Payment'} - ${selectedAccount.semester} ${selectedAccount.academicYear}`,
        processedBy: user.id,
        processedByName: user.name,
        isRefund: false,
        createdAt: serverTimestamp(),
      };

      const transactionRef = await addDoc(collection(db, 'transactions'), transactionData);

      // Update student account
      const newAmountPaid = selectedAccount.amountPaid + paymentAmount;
      const newBalance = selectedAccount.totalAmount - newAmountPaid;
      const newStatus = newBalance === 0 ? 'paid' : newBalance < selectedAccount.totalAmount ? 'partial' : 'unpaid';

      const accountRef = doc(db, 'student_accounts', selectedAccount.id);
      await updateDoc(accountRef, {
        amountPaid: newAmountPaid,
        balance: newBalance,
        status: newStatus,
        hasHold: false, // Remove hold when payment is made
        updatedAt: serverTimestamp(),
      });

      // Also remove hold from user document if exists
      const userRef = doc(db, 'users', selectedAccount.studentId);
      await updateDoc(userRef, {
        hasFinancialHold: false,
      });

      // Store receipt data
      const receipt = {
        transactionNumber,
        studentName: selectedAccount.studentName,
        studentNumber,
        program: selectedAccount.program,
        amount: paymentAmount,
        paymentMethod,
        referenceNumber: referenceNumber || transactionNumber,
        purpose: transactionData.purpose,
        processedBy: user.name,
        date: new Date(),
        newBalance,
      };
      setLastReceipt(receipt);

      toast.success('Payment processed successfully', {
        description: `Receipt #${transactionNumber}`,
      });

      // Reset form
      setAmount('');
      setPaymentMethod('cash');
      setReferenceNumber('');
      setNotes('');
      setSelectedAccount(null);

      // Show receipt
      setReceiptDialogOpen(true);

      // Send payment notification to student
      try {
        await createPaymentNotification(
          selectedAccount.studentId,
          paymentAmount,
          newBalance,
          undefined,
          transactionNumber
        );

        // Check if student has a parent and send notification to parent too
        const studentDoc = await getDoc(doc(db, 'users', selectedAccount.studentId));
        if (studentDoc.exists()) {
          const studentData = studentDoc.data();
          if (studentData.parentId) {
            // Send notification to parent
            await createPaymentNotification(
              studentData.parentId,
              paymentAmount,
              newBalance,
              selectedAccount.studentName,
              transactionNumber
            );
          }
        }
      } catch (error) {
        console.error('Error sending payment notification:', error);
        // Don't fail the payment if notification fails
      }

    } catch (error) {
      console.error('Error processing payment:', error);
      toast.error('Failed to process payment');
    } finally {
      setProcessing(false);
    }
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl shadow-lg border-2">
        <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-t-2xl">
          <CardTitle className="text-2xl flex items-center gap-2">
            <CreditCard className="h-6 w-6" />
            Process Payment
          </CardTitle>
          <CardDescription className="mt-2">
            Record a new student payment and generate receipt
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {/* Student Search */}
          <div className="space-y-2">
            <Label>Search Student</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Enter student name or number..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 rounded-xl"
                disabled={!!selectedAccount}
              />
            </div>

            {/* Search Results */}
            {accounts.length > 0 && (
              <Card className="rounded-xl border-2 max-h-64 overflow-y-auto">
                <CardContent className="p-2">
                  <div className="space-y-1">
                    {accounts.map((account) => (
                      <button
                        key={account.id}
                        onClick={() => handleSelectAccount(account)}
                        className="w-full p-3 text-left rounded-lg hover:bg-muted/50 transition-colors border"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">{account.studentName}</p>
                            <p className="text-sm text-muted-foreground">{account.studentNumber}</p>
                            <p className="text-xs text-muted-foreground">{account.program}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm text-muted-foreground">Balance</p>
                            <p className={`font-bold ${
                              account.balance > 0 ? 'text-red-600' : 'text-green-600'
                            }`}>
                              {formatCurrency(account.balance)}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Selected Student */}
          {selectedAccount && (
            <>
              <Alert className="rounded-xl border-2 bg-blue-50">
                <AlertCircle className="h-5 w-5 text-blue-600" />
                <AlertDescription className="ml-2">
                  <div className="space-y-2">
                    <p className="font-semibold text-blue-900">Selected Student</p>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-blue-600">Name</p>
                        <p className="font-medium text-blue-900">{selectedAccount.studentName}</p>
                      </div>
                      <div>
                        <p className="text-blue-600">Student Number</p>
                        <p className="font-medium text-blue-900">{selectedAccount.studentNumber}</p>
                      </div>
                      <div>
                        <p className="text-blue-600">Total Amount</p>
                        <p className="font-medium text-blue-900">{formatCurrency(selectedAccount.totalAmount)}</p>
                      </div>
                      <div>
                        <p className="text-blue-600">Amount Paid</p>
                        <p className="font-medium text-green-900">{formatCurrency(selectedAccount.amountPaid)}</p>
                      </div>
                      <div>
                        <p className="text-red-600">Outstanding Balance</p>
                        <p className="text-xl font-bold text-red-900">{formatCurrency(selectedAccount.balance)}</p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedAccount(null)}
                      className="mt-2 rounded-lg"
                    >
                      Change Student
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>

              {/* Payment Form */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="amount">Payment Amount *</Label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="amount"
                      type="number"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="pl-10 rounded-xl"
                      min="0"
                      max={selectedAccount.balance}
                      step="0.01"
                    />
                  </div>
                  <div className="flex gap-2 mt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setAmount((selectedAccount.balance / 2).toString())}
                      className="rounded-lg"
                    >
                      50%
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setAmount(selectedAccount.balance.toString())}
                      className="rounded-lg"
                    >
                      Full Amount
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="payment-method">Payment Method *</Label>
                  <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                    <SelectTrigger id="payment-method" className="rounded-xl">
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
                  <Label htmlFor="reference">Reference Number</Label>
                  <Input
                    id="reference"
                    placeholder="Optional reference number"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="rounded-xl"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notes">Notes / Purpose</Label>
                  <Input
                    id="notes"
                    placeholder="e.g., Tuition Payment"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
              </div>

              <div className="flex gap-4 pt-4">
                <Button
                  onClick={handleProcessPayment}
                  disabled={processing || !amount || parseFloat(amount) <= 0}
                  className="flex-1 rounded-xl h-12 text-lg"
                  size="lg"
                >
                  <CheckCircle className="h-5 w-5 mr-2" />
                  {processing ? 'Processing...' : 'Process Payment'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedAccount(null);
                    setAmount('');
                    setPaymentMethod('cash');
                    setReferenceNumber('');
                    setNotes('');
                  }}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
              </div>
            </>
          )}

          {!selectedAccount && (
            <div className="text-center py-12 text-muted-foreground">
              <CreditCard className="h-16 w-16 mx-auto mb-4 opacity-20" />
              <p>Search and select a student to process payment</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Receipt Dialog */}
      <Dialog open={receiptDialogOpen} onOpenChange={setReceiptDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl flex items-center gap-2">
              <Receipt className="h-6 w-6 text-green-600" />
              Payment Receipt
            </DialogTitle>
            <DialogDescription>
              Payment has been successfully processed
            </DialogDescription>
          </DialogHeader>

          {lastReceipt && (
            <div className="space-y-6 mt-4">
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 p-8 rounded-2xl border-2 border-green-200">
                <div className="text-center mb-6">
                  <h3 className="text-2xl font-bold text-green-900 mb-1">JUSTIN NABUNTURAN UNIVERSITY</h3>
                  <p className="text-green-700">Official Receipt</p>
                </div>

                <div className="bg-white p-6 rounded-xl space-y-4">
                  <div className="flex justify-between items-center pb-4 border-b-2">
                    <div>
                      <p className="text-sm text-muted-foreground">Receipt Number</p>
                      <p className="text-xl font-bold">{lastReceipt.transactionNumber}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground">Date</p>
                      <p className="font-medium">{lastReceipt.date.toLocaleDateString()}</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Student Name:</span>
                      <span className="font-medium">{lastReceipt.studentName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Student Number:</span>
                      <span className="font-medium">{lastReceipt.studentNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Program:</span>
                      <span className="font-medium">{lastReceipt.program}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Purpose:</span>
                      <span className="font-medium">{lastReceipt.purpose}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Payment Method:</span>
                      <span className="font-medium uppercase">{lastReceipt.paymentMethod}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Reference:</span>
                      <span className="font-medium">{lastReceipt.referenceNumber}</span>
                    </div>
                  </div>

                  <div className="border-t-2 border-b-2 py-4 my-4">
                    <div className="flex justify-between items-center">
                      <span className="text-lg">Amount Paid:</span>
                      <span className="text-3xl font-bold text-green-600">
                        {formatCurrency(lastReceipt.amount)}
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center bg-muted/50 p-3 rounded-lg">
                    <span className="font-medium">Remaining Balance:</span>
                    <span className={`text-xl font-bold ${
                      lastReceipt.newBalance > 0 ? 'text-red-600' : 'text-green-600'
                    }`}>
                      {formatCurrency(lastReceipt.newBalance)}
                    </span>
                  </div>

                  <div className="text-center pt-4 border-t">
                    <p className="text-sm text-muted-foreground">Processed by: {lastReceipt.processedBy}</p>
                    <p className="text-xs text-muted-foreground mt-2">
                      This is an official receipt. Please keep for your records.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={handlePrintReceipt}
                  variant="outline"
                  className="flex-1 rounded-xl"
                >
                  <Printer className="h-4 w-4 mr-2" />
                  Print Receipt
                </Button>
                <Button
                  onClick={() => setReceiptDialogOpen(false)}
                  className="flex-1 rounded-xl"
                >
                  Done
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}