import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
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
  Bell,
  Send,
  Mail,
  MessageSquare,
  AlertCircle,
  CheckCircle,
  Clock,
  Filter,
  Search,
} from 'lucide-react';
import { collection, query, onSnapshot, addDoc, serverTimestamp, where, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { StudentAccount, User } from '../../lib/types';
import { toast } from 'sonner@2.0.3';

interface Reminder {
  id: string;
  studentId: string;
  studentName: string;
  studentNumber: string;
  type: 'email' | 'sms' | 'system';
  message: string;
  status: 'pending' | 'sent' | 'failed';
  scheduledFor: Date;
  sentAt?: Date;
  createdBy: string;
  createdAt: Date;
}

interface PaymentRemindersProps {
  user: User;
}

export function PaymentReminders({ user }: PaymentRemindersProps) {
  const [accounts, setAccounts] = useState<StudentAccount[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]);
  const [sendDialogOpen, setSendDialogOpen] = useState(false);
  const [reminderType, setReminderType] = useState<'email' | 'sms' | 'system'>('system');
  const [customMessage, setCustomMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    // Load unpaid/partial accounts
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

  useEffect(() => {
    // Load reminders
    const remindersQuery = query(
      collection(db, 'payment_reminders'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(remindersQuery, (snapshot) => {
      const remindersData = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          scheduledFor: data.scheduledFor?.toDate() || new Date(),
          sentAt: data.sentAt?.toDate(),
          createdAt: data.createdAt?.toDate() || new Date(),
        } as Reminder;
      });
      setReminders(remindersData);
    });

    return () => unsubscribe();
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
    }).format(amount);
  };

  const filteredAccounts = accounts.filter(account => {
    const studentName = account.studentName || '';
    const studentNumber = account.studentNumber || '';
    const searchLower = searchTerm.toLowerCase();
    
    const matchesSearch = 
      studentName.toLowerCase().includes(searchLower) ||
      studentNumber.toLowerCase().includes(searchLower);
    
    const matchesStatus = statusFilter === 'all' || account.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const handleToggleAccount = (accountId: string) => {
    setSelectedAccounts(prev =>
      prev.includes(accountId)
        ? prev.filter(id => id !== accountId)
        : [...prev, accountId]
    );
  };

  const handleSelectAll = () => {
    if (selectedAccounts.length === filteredAccounts.length) {
      setSelectedAccounts([]);
    } else {
      setSelectedAccounts(filteredAccounts.map(a => a.id));
    }
  };

  const handleSendReminders = async () => {
    if (selectedAccounts.length === 0) {
      toast.error('Please select at least one student');
      return;
    }

    if (!customMessage.trim()) {
      toast.error('Please enter a reminder message');
      return;
    }

    setSending(true);

    try {
      const selectedAccountsData = accounts.filter(a => selectedAccounts.includes(a.id));

      for (const account of selectedAccountsData) {
        const reminderData = {
          studentId: account.studentId,
          studentName: account.studentName,
          studentNumber: account.studentNumber,
          type: reminderType,
          message: customMessage,
          status: 'sent',
          scheduledFor: new Date(),
          sentAt: new Date(),
          createdBy: user.id,
          createdAt: serverTimestamp(),
        };

        await addDoc(collection(db, 'payment_reminders'), reminderData);

        // Create a system notification for the student
        await addDoc(collection(db, 'notifications'), {
          userId: account.studentId,
          type: 'payment_reminder',
          title: 'Payment Reminder',
          message: customMessage,
          read: false,
          createdAt: serverTimestamp(),
        });
      }

      toast.success(`Payment reminders sent to ${selectedAccounts.length} student(s)`);
      setSelectedAccounts([]);
      setCustomMessage('');
      setSendDialogOpen(false);
    } catch (error) {
      console.error('Error sending reminders:', error);
      toast.error('Failed to send reminders');
    } finally {
      setSending(false);
    }
  };

  const getDefaultMessage = () => {
    return `Dear Student,

This is a friendly reminder about your outstanding tuition balance. Please settle your payment at the Business Office during office hours.

Total Balance: [Amount will be automatically calculated]

Thank you for your cooperation.

Business Office
Justin Nabunturan University`;
  };

  const overdueAccounts = accounts.filter(a => {
    const daysSinceCreated = Math.floor((new Date().getTime() - a.createdAt.getTime()) / (1000 * 60 * 60 * 24));
    return a.balance > 0 && daysSinceCreated > 30;
  });

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="rounded-xl bg-gradient-to-br from-red-50 to-orange-50 border-2 border-red-100">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-red-100 rounded-lg">
                <AlertCircle className="h-5 w-5 text-red-600" />
              </div>
              <span className="text-sm text-red-700">Overdue</span>
            </div>
            <p className="text-3xl font-bold text-red-900">{overdueAccounts.length}</p>
            <p className="text-xs text-red-600 mt-1">Students with balance &gt; 30 days</p>
          </CardContent>
        </Card>

        <Card className="rounded-xl bg-gradient-to-br from-yellow-50 to-amber-50 border-2 border-yellow-100">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <span className="text-sm text-yellow-700">Pending</span>
            </div>
            <p className="text-3xl font-bold text-yellow-900">{accounts.length}</p>
            <p className="text-xs text-yellow-600 mt-1">Total students with balance</p>
          </CardContent>
        </Card>

        <Card className="rounded-xl bg-gradient-to-br from-blue-50 to-cyan-50 border-2 border-blue-100">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Send className="h-5 w-5 text-blue-600" />
              </div>
              <span className="text-sm text-blue-700">Sent Today</span>
            </div>
            <p className="text-3xl font-bold text-blue-900">
              {reminders.filter(r => {
                const today = new Date().toDateString();
                return r.createdAt.toDateString() === today;
              }).length}
            </p>
            <p className="text-xs text-blue-600 mt-1">Reminders sent</p>
          </CardContent>
        </Card>

        <Card className="rounded-xl bg-gradient-to-br from-purple-50 to-pink-50 border-2 border-purple-100">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-purple-100 rounded-lg">
                <CheckCircle className="h-5 w-5 text-purple-600" />
              </div>
              <span className="text-sm text-purple-700">Selected</span>
            </div>
            <p className="text-3xl font-bold text-purple-900">{selectedAccounts.length}</p>
            <p className="text-xs text-purple-600 mt-1">Students selected</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Card */}
      <Card className="rounded-2xl shadow-lg border-2">
        <CardHeader className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-t-2xl">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl flex items-center gap-2">
                <Bell className="h-6 w-6" />
                Payment Reminders
              </CardTitle>
              <CardDescription className="mt-2">
                Send payment reminders to students with outstanding balances
              </CardDescription>
            </div>
            <Button
              onClick={() => setSendDialogOpen(true)}
              disabled={selectedAccounts.length === 0}
              className="rounded-xl bg-orange-600 hover:bg-orange-700"
            >
              <Send className="h-4 w-4 mr-2" />
              Send Reminders ({selectedAccounts.length})
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or student number..."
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
                <SelectItem value="partial">Partial Payment</SelectItem>
                <SelectItem value="unpaid">Unpaid</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Students Table */}
          <div className="border-2 rounded-xl overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-12">
                    <input
                      type="checkbox"
                      checked={selectedAccounts.length === filteredAccounts.length && filteredAccounts.length > 0}
                      onChange={handleSelectAll}
                      className="rounded"
                    />
                  </TableHead>
                  <TableHead>Student Name</TableHead>
                  <TableHead>Student Number</TableHead>
                  <TableHead>Program</TableHead>
                  <TableHead>Balance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Days Outstanding</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAccounts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                      No students with outstanding balance found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredAccounts.map((account) => {
                    const daysSinceCreated = Math.floor((new Date().getTime() - account.createdAt.getTime()) / (1000 * 60 * 60 * 24));
                    const isOverdue = daysSinceCreated > 30;

                    return (
                      <TableRow key={account.id} className={selectedAccounts.includes(account.id) ? 'bg-blue-50' : ''}>
                        <TableCell>
                          <input
                            type="checkbox"
                            checked={selectedAccounts.includes(account.id)}
                            onChange={() => handleToggleAccount(account.id)}
                            className="rounded"
                          />
                        </TableCell>
                        <TableCell className="font-medium">{account.studentName}</TableCell>
                        <TableCell>{account.studentNumber}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{account.program}</TableCell>
                        <TableCell className="font-bold text-red-600">{formatCurrency(account.balance)}</TableCell>
                        <TableCell>
                          <Badge className={
                            account.status === 'partial' 
                              ? 'bg-yellow-100 text-yellow-800 border-yellow-200' 
                              : 'bg-red-100 text-red-800 border-red-200'
                          }>
                            {account.status.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className={isOverdue ? 'text-red-600 font-semibold' : 'text-muted-foreground'}>
                            {daysSinceCreated} days
                            {isOverdue && <AlertCircle className="inline h-4 w-4 ml-1" />}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Recent Reminders */}
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle className="text-lg">Recent Reminders</CardTitle>
              <CardDescription>Last 10 payment reminders sent</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {reminders.slice(0, 10).map((reminder) => (
                  <div
                    key={reminder.id}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${
                        reminder.type === 'email' ? 'bg-blue-100' :
                        reminder.type === 'sms' ? 'bg-green-100' :
                        'bg-purple-100'
                      }`}>
                        {reminder.type === 'email' ? (
                          <Mail className="h-4 w-4 text-blue-600" />
                        ) : reminder.type === 'sms' ? (
                          <MessageSquare className="h-4 w-4 text-green-600" />
                        ) : (
                          <Bell className="h-4 w-4 text-purple-600" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium">{reminder.studentName}</p>
                        <p className="text-sm text-muted-foreground">
                          {reminder.studentNumber} • {reminder.createdAt.toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <Badge className={
                      reminder.status === 'sent' ? 'bg-green-100 text-green-800' :
                      reminder.status === 'failed' ? 'bg-red-100 text-red-800' :
                      'bg-yellow-100 text-yellow-800'
                    }>
                      {reminder.status}
                    </Badge>
                  </div>
                ))}
                {reminders.length === 0 && (
                  <div className="text-center py-6 text-muted-foreground">
                    No reminders sent yet
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </CardContent>
      </Card>

      {/* Send Reminder Dialog */}
      <Dialog open={sendDialogOpen} onOpenChange={setSendDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl flex items-center gap-2">
              <Send className="h-6 w-6" />
              Send Payment Reminder
            </DialogTitle>
            <DialogDescription>
              Send payment reminder to {selectedAccounts.length} selected student(s)
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 mt-4">
            <div className="space-y-2">
              <Label>Reminder Type</Label>
              <Select value={reminderType} onValueChange={(v: any) => setReminderType(v)}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="system">System Notification</SelectItem>
                  <SelectItem value="email">Email (Simulated)</SelectItem>
                  <SelectItem value="sms">SMS (Simulated)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Email and SMS are simulated in this demo. System notifications appear in student dashboards.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Message</Label>
              <Textarea
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                placeholder={getDefaultMessage()}
                rows={8}
                className="rounded-xl"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCustomMessage(getDefaultMessage())}
                className="rounded-lg"
              >
                Use Default Template
              </Button>
            </div>

            <div className="flex gap-3">
              <Button
                onClick={handleSendReminders}
                disabled={sending || !customMessage.trim()}
                className="flex-1 rounded-xl h-12"
              >
                <Send className="h-4 w-4 mr-2" />
                {sending ? 'Sending...' : `Send to ${selectedAccounts.length} Student(s)`}
              </Button>
              <Button
                variant="outline"
                onClick={() => setSendDialogOpen(false)}
                className="rounded-xl"
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
