import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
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
} from '../ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { Alert, AlertDescription } from '../ui/alert';
import {
  Search,
  Filter,
  Users,
  AlertCircle,
  CheckCircle2,
  Clock,
  XCircle,
  Eye,
  Lock,
  Unlock,
  Download,
  Receipt,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { collection, query, onSnapshot, doc, updateDoc, getDoc, getDocs, where, orderBy, deleteDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { StudentAccount, Transaction, User, Schedule } from '../../lib/types';
import { toast } from 'sonner@2.0.3';
import { syncAllStudentBilling, cleanupOrphanedStudentIds, backfillMissingStudentNumbers } from '../../lib/billingUtils';
import { mergeAllDuplicateBillingRecords } from '../../lib/mergeDuplicateBillingRecords';

interface StudentBillingManagementProps {
  user: User;
}

interface EnrolledCourse {
  id: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  teacherName: string;
  schedule: string;
  room: string;
  semester: string;
  academicYear: string;
  fee?: number;
}

export function StudentBillingManagement({ user }: StudentBillingManagementProps) {
  const [accounts, setAccounts] = useState<StudentAccount[]>([]);
  const [filteredAccounts, setFilteredAccounts] = useState<StudentAccount[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedAccount, setSelectedAccount] = useState<StudentAccount | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [merging, setMerging] = useState(false);
  const [currentFeeStructure, setCurrentFeeStructure] = useState<{
    tuitionFee: number;
    miscellaneousFees: Array<{ name: string; amount: number }>;
    isConfigured: boolean;
  } | null>(null);
  const [loadingFeeStructure, setLoadingFeeStructure] = useState(false);

  useEffect(() => {
    // Listen to all student accounts
    const accountsQuery = query(
      collection(db, 'student_accounts'),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(accountsQuery, (snapshot) => {
      const accountsData = snapshot.docs
        .map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
          } as StudentAccount;
        })
        .filter(account => !(account as any).deletedAt); // Exclude deleted/merged accounts
      setAccounts(accountsData);
      setFilteredAccounts(accountsData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    // Filter accounts based on search and status
    let filtered = accounts;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(account => {
        const studentName = account.studentName || '';
        const studentNumber = account.studentNumber || '';
        const program = account.program || '';
        const searchLower = searchTerm.toLowerCase();
        
        return studentName.toLowerCase().includes(searchLower) ||
               studentNumber.toLowerCase().includes(searchLower) ||
               program.toLowerCase().includes(searchLower);
      });
    }

    // Status filter
    if (statusFilter !== 'all') {
      if (statusFilter === 'hold') {
        filtered = filtered.filter(account => account.hasHold);
      } else {
        filtered = filtered.filter(account => account.status === statusFilter);
      }
    }

    setFilteredAccounts(filtered);
  }, [searchTerm, statusFilter, accounts]);

  useEffect(() => {
    if (selectedAccount) {
      // Load transactions for selected account
      const transactionsQuery = query(
        collection(db, 'transactions'),
        where('studentId', '==', selectedAccount.studentId)
      );

      const unsubscribe = onSnapshot(transactionsQuery, (snapshot) => {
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

      return () => unsubscribe();
    }
  }, [selectedAccount]);

  useEffect(() => {
    if (selectedAccount) {
      // Load enrolled courses (schedules) for selected student
      setLoadingCourses(true);
      const schedulesQuery = query(
        collection(db, 'schedules'),
        where('studentIds', 'array-contains', selectedAccount.studentId)
      );

      const unsubscribe = onSnapshot(schedulesQuery, async (snapshot) => {
        const coursesWithFees: EnrolledCourse[] = [];
        
        for (const scheduleDoc of snapshot.docs) {
          const data = scheduleDoc.data() as Schedule;
          
          // Format schedule time
          const days = Array.isArray(data.dayOfWeek) 
            ? data.dayOfWeek.join(', ') 
            : data.dayOfWeek;
          const scheduleTime = `${days} ${data.startTime}-${data.endTime}`;

          // Fetch course fee if courseId exists
          let courseFee: number | undefined = undefined;
          if (data.courseId) {
            try {
              const courseDoc = await getDoc(doc(db, 'courses', data.courseId));
              if (courseDoc.exists()) {
                const courseData = courseDoc.data();
                courseFee = courseData.fee;
              }
            } catch (error) {
              console.error('Error fetching course fee:', error);
            }
          }

          coursesWithFees.push({
            id: scheduleDoc.id,
            courseId: data.courseId,
            courseCode: data.courseCode || 'N/A',
            courseName: data.courseName || 'Unnamed Course',
            teacherName: data.teacherName || 'TBA',
            schedule: scheduleTime,
            room: data.room || 'TBA',
            semester: data.semester,
            academicYear: data.academicYear,
            fee: courseFee,
          });
        }
        
        setEnrolledCourses(coursesWithFees);
        setLoadingCourses(false);
      });

      return () => unsubscribe();
    } else {
      setEnrolledCourses([]);
      setLoadingCourses(false);
    }
  }, [selectedAccount]);

  // Fetch current fee structure from Firestore when account is selected
  useEffect(() => {
    if (selectedAccount) {
      setLoadingFeeStructure(true);
      
      // Use the student's actual academic year and semester from their account
      const feeStructureId = `${selectedAccount.academicYear}-${selectedAccount.semester}`;
      
      const feeStructureRef = doc(db, 'feeStructures', feeStructureId);
      
      const unsubscribe = onSnapshot(feeStructureRef, (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          
          // Find the tuition fee for this student's program and year level
          const tuitionFees = data.tuitionFees || [];
          const matchingTuition = tuitionFees.find(
            (fee: any) => 
              fee.program === selectedAccount.program && 
              fee.yearLevel === selectedAccount.yearLevel
          );
          
          // Get miscellaneous fees
          const miscFees = data.miscellaneousFees || [];
          const miscFeesArray: Array<{ name: string; amount: number }> = [];
          miscFees.forEach((fee: any) => {
            miscFeesArray.push({ name: fee.name, amount: fee.amount });
          });
          
          if (matchingTuition) {
            // Use configured fee structure
            setCurrentFeeStructure({
              tuitionFee: matchingTuition.amount,
              miscellaneousFees: miscFeesArray,
              isConfigured: true,
            });
            console.log('✅ Using configured fee structure for', selectedAccount.program, selectedAccount.yearLevel);
          } else {
            // No matching tuition found, convert account's stored object values to array
            console.warn('⚠️ No fee structure found for', selectedAccount.program, selectedAccount.yearLevel, '- using stored values');
            const storedMiscFees = Object.entries(selectedAccount.otherFees || {})
              .map(([name, amount]) => ({ name, amount: amount as number }));
            setCurrentFeeStructure({
              tuitionFee: selectedAccount.tuitionFee,
              miscellaneousFees: storedMiscFees,
              isConfigured: false,
            });
          }
        } else {
          // If no fee structure exists, convert account's stored object values to array
          console.warn('⚠️ No fee structure document found - using stored values');
          const storedMiscFees = Object.entries(selectedAccount.otherFees || {})
            .map(([name, amount]) => ({ name, amount: amount as number }));
          setCurrentFeeStructure({
            tuitionFee: selectedAccount.tuitionFee,
            miscellaneousFees: storedMiscFees,
            isConfigured: false,
          });
        }
        setLoadingFeeStructure(false);
      });

      return () => unsubscribe();
    } else {
      setCurrentFeeStructure(null);
      setLoadingFeeStructure(false);
    }
  }, [selectedAccount]);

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
    }).format(date);
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      paid: 'bg-green-100 text-green-800 border-green-200',
      partial: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      unpaid: 'bg-red-100 text-red-800 border-red-200',
    };
    const icons = {
      paid: <CheckCircle2 className="h-3 w-3 mr-1" />,
      partial: <Clock className="h-3 w-3 mr-1" />,
      unpaid: <XCircle className="h-3 w-3 mr-1" />,
    };
    return (
      <Badge className={`${styles[status as keyof typeof styles]} flex items-center gap-1`}>
        {icons[status as keyof typeof icons]}
        {status.toUpperCase()}
      </Badge>
    );
  };

  const handleToggleHold = async (account: StudentAccount) => {
    try {
      const accountRef = doc(db, 'student_accounts', account.id);
      await updateDoc(accountRef, {
        hasHold: !account.hasHold,
        updatedAt: new Date(),
      });

      // Also update the user document if it exists
      try {
        const userRef = doc(db, 'users', account.studentId);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          await updateDoc(userRef, {
            hasFinancialHold: !account.hasHold,
          });
        }
      } catch (userError) {
        console.warn('Could not update user document:', userError);
        // Don't throw error - account hold was still updated successfully
      }

      toast.success(
        account.hasHold ? 'Financial hold removed' : 'Financial hold applied',
        {
          description: `Account for ${account.studentName} has been updated.`,
        }
      );
    } catch (error) {
      console.error('Error toggling hold:', error);
      toast.error('Failed to update hold status');
    }
  };

  const handleViewDetails = async (account: StudentAccount) => {
    setSelectedAccount(account);
    setViewDialogOpen(true);
    
    // Automatically recalculate fees when viewing to ensure it's up to date
    try {
      await recalculateAccountFees(account);
    } catch (error) {
      console.error('Error recalculating fees:', error);
      // Don't show error toast - this is a background operation
    }
  };

  const recalculateAccountFees = async (account: StudentAccount) => {
    try {
      // Get all schedules for this student
      const schedulesQuery = query(
        collection(db, 'schedules'),
        where('studentIds', 'array-contains', account.studentId)
      );
      const schedulesSnapshot = await getDocs(schedulesQuery);
      
      // Calculate total course fees
      let totalCourseFees = 0;
      const courseIds = new Set<string>();
      
      for (const scheduleDoc of schedulesSnapshot.docs) {
        const scheduleData = scheduleDoc.data();
        if (scheduleData.courseId && !courseIds.has(scheduleData.courseId)) {
          courseIds.add(scheduleData.courseId);
          
          try {
            const courseDoc = await getDoc(doc(db, 'courses', scheduleData.courseId));
            if (courseDoc.exists()) {
              const courseData = courseDoc.data();
              totalCourseFees += courseData.fee || 0;
            }
          } catch (error) {
            console.error('Error fetching course:', error);
          }
        }
      }
      
      // Update other fees with course fees
      const updatedOtherFees = { ...account.otherFees };
      if (totalCourseFees > 0) {
        updatedOtherFees['Course Fees'] = totalCourseFees;
      } else {
        // Remove course fees if no courses enrolled
        delete updatedOtherFees['Course Fees'];
      }
      
      // Recalculate total
      const baseFees = account.tuitionFee + 
        Object.entries(updatedOtherFees)
          .filter(([key]) => key !== 'Course Fees')
          .reduce((sum, [, value]) => sum + value, 0);
      
      const newTotalAmount = baseFees + totalCourseFees;
      const newBalance = newTotalAmount - (account.amountPaid || 0);
      
      // Determine status
      let newStatus: 'paid' | 'partial' | 'unpaid' = 'unpaid';
      if (newBalance <= 0) {
        newStatus = 'paid';
      } else if (account.amountPaid > 0) {
        newStatus = 'partial';
      }
      
      // Only update if there are changes
      if (
        JSON.stringify(updatedOtherFees) !== JSON.stringify(account.otherFees) ||
        newTotalAmount !== account.totalAmount
      ) {
        await updateDoc(doc(db, 'student_accounts', account.id), {
          otherFees: updatedOtherFees,
          totalAmount: newTotalAmount,
          balance: newBalance,
          status: newStatus,
          updatedAt: new Date(),
        });
        
        console.log(`✅ Updated billing for ${account.studentName}: Course fees = ₱${totalCourseFees}, Total = ₱${newTotalAmount}`);
      }
    } catch (error) {
      console.error('Error recalculating account fees:', error);
      throw error;
    }
  };

  const handleDeleteAccount = async (account: StudentAccount) => {
    if (!confirm(`Are you sure you want to delete the billing account for ${account.studentName}?\n\nThis action cannot be undone.`)) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'student_accounts', account.id));
      toast.success('Billing account deleted successfully', {
        description: `Account for ${account.studentName} has been removed.`,
      });
    } catch (error) {
      console.error('Error deleting account:', error);
      toast.error('Failed to delete billing account');
    }
  };

  const handleSyncAllBilling = async () => {
    if (!confirm('This will:\n• Create billing accounts for students with courses but no billing account\n• Recalculate fees for all students based on their enrolled courses\n\nThis may take a few moments. Continue?')) {
      return;
    }

    setSyncing(true);
    try {
      toast.info('Starting billing sync for all students...', {
        description: 'Merging duplicates, creating missing accounts, and updating fees...'
      });
      const result = await syncAllStudentBilling();
      
      const messages: string[] = [];
      if (result.accountsMerged > 0) {
        messages.push(`${result.accountsMerged} duplicate accounts merged`);
      }
      if (result.accountsCreated > 0) {
        messages.push(`${result.accountsCreated} new billing accounts created`);
      }
      if (result.successful > 0) {
        messages.push(`${result.successful} accounts updated`);
      }
      
      if (result.failed > 0) {
        toast.warning('Sync completed with issues', {
          description: `${messages.join(', ')}. ${result.failed} failed.`
        });
        console.error('Failed syncs:', result.errors);
      } else {
        toast.success('Billing sync completed successfully!', {
          description: messages.join(', ')
        });
      }
    } catch (error) {
      console.error('Error syncing billing:', error);
      toast.error('Failed to sync student billing. Please try again.');
    } finally {
      setSyncing(false);
    }
  };

  const handleCleanupOrphanedStudents = async () => {
    if (!confirm('This will remove student IDs from schedules that no longer exist in the users collection.\n\nThis is safe and recommended if you see errors about missing students.\n\nContinue?')) {
      return;
    }

    setCleaning(true);
    try {
      toast.info('Cleaning up orphaned student IDs...', {
        description: 'Checking all schedules for invalid student references...'
      });
      
      const result = await cleanupOrphanedStudentIds();
      
      if (result.studentsRemoved > 0) {
        toast.success('Cleanup completed!', {
          description: `Removed ${result.studentsRemoved} orphaned student(s) from ${result.schedulesUpdated} schedule(s)`
        });
      } else {
        toast.success('No orphaned students found', {
          description: 'All student IDs in schedules are valid'
        });
      }
    } catch (error) {
      console.error('Error cleaning up orphaned students:', error);
      toast.error('Failed to cleanup orphaned students. Please try again.');
    } finally {
      setCleaning(false);
    }
  };

  const handleBackfillStudentNumbers = async () => {
    if (!confirm('This will add missing student numbers to billing accounts.\n\nThis fixes the "undefined studentNumber" error when processing payments.\n\nContinue?')) {
      return;
    }

    setBackfilling(true);
    try {
      toast.info('Backfilling student numbers...', {
        description: 'Updating billing accounts with missing student numbers...'
      });
      
      const result = await backfillMissingStudentNumbers();
      
      if (result.updated > 0) {
        toast.success('Backfill completed!', {
          description: `Updated ${result.updated} billing account(s) with student numbers`
        });
      } else {
        toast.success('All accounts have student numbers', {
          description: 'No accounts need updating'
        });
      }
      
      if (result.failed > 0) {
        console.error('Failed backfills:', result.errors);
      }
    } catch (error) {
      console.error('Error backfilling student numbers:', error);
      toast.error('Failed to backfill student numbers. Please try again.');
    } finally {
      setBackfilling(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl shadow-lg border-2">
        <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-2xl">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl flex items-center gap-2">
                <Users className="h-6 w-6" />
                Student Billing Management
              </CardTitle>
              <CardDescription className="mt-2">
                View and manage all student billing accounts
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <Button
                onClick={handleBackfillStudentNumbers}
                disabled={backfilling || syncing || cleaning}
                variant="outline"
                className="rounded-xl"
                title="Fix missing student numbers in billing accounts"
              >
                <CheckCircle2 className={`h-4 w-4 mr-2 ${backfilling ? 'animate-spin' : ''}`} />
                {backfilling ? 'Fixing...' : 'Fix Student Numbers'}
              </Button>
              <Button
                onClick={handleCleanupOrphanedStudents}
                disabled={cleaning || syncing || backfilling}
                variant="outline"
                className="rounded-xl"
                title="Remove invalid student IDs from schedules"
              >
                <Trash2 className={`h-4 w-4 mr-2 ${cleaning ? 'animate-spin' : ''}`} />
                {cleaning ? 'Cleaning...' : 'Cleanup'}
              </Button>
              <Button
                onClick={handleSyncAllBilling}
                disabled={syncing || cleaning || backfilling}
                className="rounded-xl bg-green-600 hover:bg-green-700"
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Syncing...' : 'Sync All Billing'}
              </Button>
              <Badge variant="outline" className="text-lg px-4 py-2">
                {filteredAccounts.length} accounts
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {/* Sync Info Alert */}
          <Alert className="border-blue-200 bg-blue-50 rounded-xl">
            <AlertCircle className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-900">
              <div className="space-y-3">
                <div>
                  <strong>Sync All Billing</strong> automatically:
                  <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
                    <li>Merges duplicate billing accounts for the same student into one account</li>
                    <li>Creates billing accounts for students enrolled in courses who don't have one yet</li>
                    <li>Calculates and adds course fees to existing student accounts</li>
                    <li>Enables students to make payments and unlock their class schedules</li>
                  </ul>
                </div>
                <div className="pt-2 border-t border-blue-300">
                  <strong>Cleanup Button</strong>: Use if you see errors about missing students. It removes invalid student IDs from schedules (students who were deleted but still referenced in schedules).
                </div>
              </div>
            </AlertDescription>
          </Alert>

          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, student number, or program..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 rounded-xl"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-48 rounded-xl">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="partial">Partial</SelectItem>
                <SelectItem value="unpaid">Unpaid</SelectItem>
                <SelectItem value="hold">With Hold</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Accounts Table */}
          {loading ? (
            <div className="text-center py-12 text-muted-foreground">
              Loading student accounts...
            </div>
          ) : filteredAccounts.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-20" />
              <p className="text-muted-foreground">No accounts found</p>
            </div>
          ) : (
            <div className="border-2 rounded-xl overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Student</TableHead>
                    <TableHead>Program</TableHead>
                    <TableHead>Total Amount</TableHead>
                    <TableHead>Paid</TableHead>
                    <TableHead>Balance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAccounts.map((account) => (
                    <TableRow key={account.id} className="hover:bg-muted/30">
                      <TableCell>
                        <div>
                          <p className="font-medium">{account.studentName}</p>
                          <p className="text-sm text-muted-foreground">{account.studentNumber}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm">{account.program}</p>
                          <p className="text-xs text-muted-foreground">
                            {account.yearLevel} • {account.semester}
                          </p>
                          <div className="flex gap-1 mt-1 flex-wrap">
                            {account.otherFees['Course Fees'] > 0 && (
                              <Badge variant="secondary" className="text-xs">
                                {formatCurrency(account.otherFees['Course Fees'])} in courses
                              </Badge>
                            )}
                            {/* Workflow Status */}
                            {account.amountPaid > 0 ? (
                              <Badge className="bg-green-100 text-green-800 border-green-200 text-xs">
                                Schedule Access Granted
                              </Badge>
                            ) : (
                              <Badge className="bg-orange-100 text-orange-800 border-orange-200 text-xs">
                                Awaiting Payment
                              </Badge>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">{formatCurrency(account.totalAmount)}</TableCell>
                      <TableCell className="text-green-600">{formatCurrency(account.amountPaid)}</TableCell>
                      <TableCell className={account.balance > 0 ? 'text-red-600 font-medium' : 'text-green-600'}>
                        {formatCurrency(account.balance)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-2">
                          {getStatusBadge(account.status)}
                          {account.hasHold && (
                            <Badge variant="destructive" className="flex items-center gap-1 w-fit">
                              <Lock className="h-3 w-3" />
                              HOLD
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="rounded-lg"
                            onClick={() => handleViewDetails(account)}
                            title="View Details"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant={account.hasHold ? 'default' : 'outline'}
                            className="rounded-lg"
                            onClick={() => handleToggleHold(account)}
                            title={account.hasHold ? 'Remove Hold' : 'Apply Hold'}
                          >
                            {account.hasHold ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="rounded-lg"
                            onClick={() => handleDeleteAccount(account)}
                            title="Delete Account"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Details Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-2xl">Student Billing Details</DialogTitle>
                <DialogDescription>
                  Complete billing information for {selectedAccount?.studentName}
                </DialogDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => selectedAccount && recalculateAccountFees(selectedAccount)}
                className="flex items-center gap-2"
              >
                <RefreshCw className="h-4 w-4" />
                Recalculate Fees
              </Button>
            </div>
          </DialogHeader>

          {selectedAccount && (
            <div className="space-y-6 mt-4">
              {/* Account Info */}
              <Card className="rounded-xl">
                <CardHeader className="bg-muted/50">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>{selectedAccount.studentName}</CardTitle>
                      <CardDescription className="mt-1">
                        {selectedAccount.studentNumber} • {selectedAccount.program}
                      </CardDescription>
                    </div>
                    {getStatusBadge(selectedAccount.status)}
                  </div>
                </CardHeader>
                <CardContent className="p-6 space-y-4">
                  {selectedAccount.hasHold && (
                    <Alert variant="destructive">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        This account has a financial hold. Student access may be restricted.
                      </AlertDescription>
                    </Alert>
                  )}

                  <div className="grid grid-cols-3 gap-4">
                    <div className="bg-blue-50 p-4 rounded-lg">
                      <p className="text-sm text-blue-600 mb-1">Total Amount</p>
                      <p className="text-xl text-blue-900">{formatCurrency(selectedAccount.totalAmount)}</p>
                    </div>
                    <div className="bg-green-50 p-4 rounded-lg">
                      <p className="text-sm text-green-600 mb-1">Amount Paid</p>
                      <p className="text-xl text-green-900">{formatCurrency(selectedAccount.amountPaid)}</p>
                    </div>
                    <div className={`p-4 rounded-lg ${
                      selectedAccount.balance > 0 ? 'bg-red-50' : 'bg-green-50'
                    }`}>
                      <p className={`text-sm mb-1 ${
                        selectedAccount.balance > 0 ? 'text-red-600' : 'text-green-600'
                      }`}>Balance</p>
                      <p className={`text-xl ${
                        selectedAccount.balance > 0 ? 'text-red-900' : 'text-green-900'
                      }`}>{formatCurrency(selectedAccount.balance)}</p>
                    </div>
                  </div>

                  {/* Enrolled Courses */}
                  <div>
                    <h4 className="font-semibold mb-3">Enrolled Courses</h4>
                    {loadingCourses ? (
                      <div className="text-center py-4 text-muted-foreground text-sm">
                        Loading courses...
                      </div>
                    ) : enrolledCourses.length === 0 ? (
                      <div className="text-center py-4 bg-muted/30 rounded-lg">
                        <p className="text-sm text-muted-foreground">No courses enrolled</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {enrolledCourses.map((course) => (
                          <div key={course.id} className="p-3 bg-blue-50 rounded-lg border border-blue-100">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <Badge variant="outline" className="bg-blue-100 text-blue-900 border-blue-200">
                                    {course.courseCode}
                                  </Badge>
                                  <span className="font-medium text-blue-900">{course.courseName}</span>
                                </div>
                                <div className="text-sm text-blue-700 space-y-0.5">
                                  <p>Instructor: {course.teacherName}</p>
                                  <p>Schedule: {course.schedule}</p>
                                  <p>Room: {course.room}</p>
                                </div>
                              </div>
                              {course.fee && course.fee > 0 && (
                                <div className="flex-shrink-0 text-right">
                                  <p className="text-xs text-blue-600 mb-1">Course Fee</p>
                                  <p className="font-semibold text-blue-900">{formatCurrency(course.fee)}</p>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                        <div className="mt-2 pt-2 border-t border-muted space-y-1">
                          <p className="text-sm text-muted-foreground">
                            Total Enrolled: <span className="font-medium text-foreground">{enrolledCourses.length} course{enrolledCourses.length !== 1 ? 's' : ''}</span>
                          </p>
                          {enrolledCourses.some(course => course.fee && course.fee > 0) && (
                            <p className="text-sm text-blue-700">
                              Total Course Fees: <span className="font-semibold text-blue-900">
                                {formatCurrency(
                                  enrolledCourses
                                    .filter(course => course.fee && course.fee > 0)
                                    .reduce((sum, course) => sum + (course.fee || 0), 0)
                                )}
                              </span>
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Complete Billing Breakdown */}
                  <div>
                    <h4 className="font-semibold mb-3 flex items-center gap-2">
                      <Receipt className="h-5 w-5" />
                      Complete Billing Breakdown
                    </h4>
                    <div className="space-y-3">
                      {/* Program Fee Structure */}
                      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl border-2 border-blue-100">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-blue-900">
                              Fee Structure ({selectedAccount.program})
                            </p>
                            {currentFeeStructure && (
                              <Badge variant="outline" className="bg-green-100 text-green-800 border-green-300 text-xs">
                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                Configured in System
                              </Badge>
                            )}
                          </div>
                          {loadingFeeStructure && (
                            <RefreshCw className="h-4 w-4 text-blue-600 animate-spin" />
                          )}
                        </div>
                        {currentFeeStructure ? (
                          <div className="space-y-2">
                            {/* Academic Period Info */}
                            <div className="flex items-center gap-2 mb-2 p-2 bg-blue-100/50 rounded text-xs text-blue-700">
                              <Receipt className="h-3 w-3" />
                              <span>Academic Year: {selectedAccount.academicYear} • {selectedAccount.semester}</span>
                            </div>
                            
                            {/* Tuition Fee */}
                            <div className="flex justify-between p-2 bg-white/60 rounded">
                              <span className="text-sm font-medium">Tuition Fee</span>
                              <span className="font-semibold">{formatCurrency(currentFeeStructure.tuitionFee || 0)}</span>
                            </div>
                            
                            {/* Miscellaneous Fees */}
                            {currentFeeStructure.miscellaneousFees && Array.isArray(currentFeeStructure.miscellaneousFees) && 
                              currentFeeStructure.miscellaneousFees.length > 0 ? (
                                <>
                                  <div className="text-xs font-medium text-blue-700 mt-3 mb-1 px-2">Miscellaneous Fees:</div>
                                  {currentFeeStructure.miscellaneousFees.map((fee: { name: string; amount: number }) => (
                                    <div key={fee.name} className="flex justify-between p-2 bg-white/40 rounded">
                                      <span className="text-sm">{fee.name}</span>
                                      <span className="text-sm font-medium">{formatCurrency(fee.amount)}</span>
                                    </div>
                                  ))}
                                </>
                              ) : (
                                <div className="text-xs text-blue-600 italic p-2">No miscellaneous fees configured</div>
                              )
                            }
                            
                            {/* Total */}
                            <div className="flex justify-between p-2 bg-blue-100 rounded border border-blue-200 mt-2">
                              <span className="font-semibold text-blue-900">Total Program Fees</span>
                              <span className="font-bold text-blue-900">
                                {formatCurrency(
                                  (currentFeeStructure.tuitionFee || 0) + 
                                  (Array.isArray(currentFeeStructure.miscellaneousFees) 
                                    ? currentFeeStructure.miscellaneousFees.reduce((sum: number, fee: { amount: number }) => sum + fee.amount, 0)
                                    : 0)
                                )}
                              </span>
                            </div>
                            
                            {/* Source indicator */}
                            <div className="text-xs text-green-700 mt-2 p-2 bg-green-50 rounded flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Fees from Fee Structure Management • Department: {currentFeeStructure.department || 'N/A'}</span>
                            </div>
                          </div>
                        ) : (
                          <div className="text-sm text-gray-500 text-center py-4">
                            {loadingFeeStructure ? (
                              <div className="flex items-center justify-center gap-2">
                                <RefreshCw className="h-4 w-4 animate-spin" />
                                <span>Loading fee structure from database...</span>
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <AlertCircle className="h-8 w-8 mx-auto text-amber-500" />
                                <p className="font-medium text-amber-700">No fee structure found</p>
                                <p className="text-xs text-amber-600">
                                  Configure fee structure in Business Office → Fee Structure Management
                                </p>
                                <p className="text-xs text-amber-600 font-semibold mt-2">
                                  Program: {selectedAccount.program}
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Enrolled Course Fees */}
                      {enrolledCourses.some(course => course.fee && course.fee > 0) && (
                        <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-4 rounded-xl border-2 border-green-100">
                          <p className="text-sm font-semibold text-green-900 mb-3">Enrolled Course Fees</p>
                          <div className="space-y-2">
                            {enrolledCourses
                              .filter(course => course.fee && course.fee > 0)
                              .map((course) => (
                                <div key={course.id} className="flex justify-between p-2 bg-white/60 rounded">
                                  <span className="flex items-center gap-2 text-sm">
                                    <Badge variant="outline" className="bg-green-100 text-green-900 border-green-200 text-xs">
                                      {course.courseCode}
                                    </Badge>
                                    <span>{course.courseName}</span>
                                  </span>
                                  <span className="font-medium">{formatCurrency(course.fee!)}</span>
                                </div>
                              ))}
                            <div className="flex justify-between p-2 bg-green-100 rounded border border-green-200 mt-2">
                              <span className="font-medium text-green-900">Subtotal (Course Fees)</span>
                              <span className="font-medium text-green-900">
                                {formatCurrency(
                                  enrolledCourses
                                    .filter(course => course.fee && course.fee > 0)
                                    .reduce((sum, course) => sum + (course.fee || 0), 0)
                                )}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Grand Total */}
                      <div className="bg-gradient-to-r from-primary to-green-600 p-4 rounded-xl shadow-lg">
                        <div className="flex justify-between items-center text-white">
                          <div>
                            <p className="text-sm opacity-90">Total Amount Due</p>
                            <p className="text-xs opacity-75 mt-0.5">
                              {selectedAccount.semester} • {selectedAccount.academicYear}
                            </p>
                          </div>
                          <p className="text-2xl font-bold">{formatCurrency(selectedAccount.totalAmount)}</p>
                        </div>
                        {selectedAccount.amountPaid > 0 && (
                          <div className="mt-3 pt-3 border-t border-white/30">
                            <div className="flex justify-between text-white/90 text-sm mb-1">
                              <span>Amount Paid</span>
                              <span>-{formatCurrency(selectedAccount.amountPaid)}</span>
                            </div>
                            <div className="flex justify-between text-white font-semibold">
                              <span>Remaining Balance</span>
                              <span>{formatCurrency(selectedAccount.balance)}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Payment History */}
              <Card className="rounded-xl">
                <CardHeader className="bg-muted/50">
                  <CardTitle className="flex items-center gap-2">
                    <Receipt className="h-5 w-5" />
                    Payment History
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  {transactions.length === 0 ? (
                    <p className="text-center text-muted-foreground py-4">No payment history</p>
                  ) : (
                    <div className="space-y-3">
                      {transactions.map((transaction) => (
                        <div
                          key={transaction.id}
                          className="flex items-center justify-between p-4 border rounded-lg"
                        >
                          <div>
                            <p className="font-medium">
                              {transaction.isRefund ? 'Refund' : 'Payment'}
                            </p>
                            <p className="text-sm text-muted-foreground">{transaction.purpose}</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {formatDate(transaction.createdAt)} • {transaction.paymentMethod.toUpperCase()} • {transaction.transactionNumber}
                            </p>
                          </div>
                          <p className={`text-lg font-bold ${
                            transaction.isRefund ? 'text-red-600' : 'text-green-600'
                          }`}>
                            {transaction.isRefund ? '-' : '+'}{formatCurrency(transaction.amount)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Billing Calculation Summary */}
              <Card className="rounded-xl border-2 border-blue-200 bg-blue-50/30">
                <CardHeader className="bg-blue-100/50">
                  <CardTitle className="flex items-center gap-2 text-blue-900">
                    <AlertCircle className="h-5 w-5" />
                    Billing Calculation Summary
                  </CardTitle>
                  <CardDescription className="text-blue-700">
                    How this student's total billing is calculated
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-3 text-sm">
                    <div className="flex items-start gap-3 p-3 bg-white rounded-lg">
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center font-bold">
                        1
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-foreground">Student Enrolled</p>
                        <p className="text-muted-foreground mt-1">
                          Student ID: <span className="font-mono text-foreground">{selectedAccount.studentId}</span>
                          <br />
                          Program: <span className="font-medium text-foreground">{selectedAccount.program}</span>
                          <br />
                          Year Level: <span className="font-medium text-foreground">{selectedAccount.yearLevel}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 bg-white rounded-lg">
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center font-bold">
                        2
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-foreground">Program-Based Fees Applied</p>
                        <p className="text-muted-foreground mt-1">
                          Tuition: <span className="font-medium text-foreground">{formatCurrency(selectedAccount.tuitionFee)}</span>
                          <br />
                          Miscellaneous Fees: <span className="font-medium text-foreground">
                            {formatCurrency(
                              Object.entries(selectedAccount.otherFees)
                                .filter(([key]) => key !== 'Course Fees')
                                .reduce((sum, [, value]) => sum + (value as number), 0)
                            )}
                          </span>
                          {' '}({Object.entries(selectedAccount.otherFees).filter(([key]) => key !== 'Course Fees').length} fees)
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 bg-white rounded-lg">
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center font-bold">
                        3
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-foreground">Student Enrolled in Courses</p>
                        <p className="text-muted-foreground mt-1">
                          Total Courses: <span className="font-medium text-foreground">{enrolledCourses.length}</span>
                          <br />
                          Courses with Fees: <span className="font-medium text-foreground">
                            {enrolledCourses.filter(c => c.fee && c.fee > 0).length}
                          </span>
                          {enrolledCourses.filter(c => c.fee && c.fee > 0).length > 0 && (
                            <>
                              <br />
                              Total Course Fees: <span className="font-medium text-foreground">
                                {formatCurrency(
                                  enrolledCourses
                                    .filter(c => c.fee && c.fee > 0)
                                    .reduce((sum, c) => sum + (c.fee || 0), 0)
                                )}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 bg-green-100 border-2 border-green-300 rounded-lg">
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-green-600 text-white flex items-center justify-center font-bold">
                        ✓
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-green-900">Final Billing Amount</p>
                        <p className="text-green-800 mt-1">
                          Program Fees + Course Fees = <span className="font-bold text-lg">{formatCurrency(selectedAccount.totalAmount)}</span>
                        </p>
                        <p className="text-xs text-green-700 mt-2">
                          This amount is automatically updated when students enroll or drop courses.
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}