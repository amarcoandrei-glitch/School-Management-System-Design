import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Avatar, AvatarFallback } from './ui/avatar';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './ui/alert-dialog';
import { Alert, AlertDescription } from './ui/alert';
import { 
  UserPlus, 
  Mail,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Copy,
  Search
} from 'lucide-react';
import { db, auth } from '../lib/firebase';
import { collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp, setDoc, getDocs } from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { toast } from 'sonner@2.0.3';
import { migrateAndDeletePersonalAccount } from '../lib/accountMigration';

interface Enrollment {
  id: string;
  fullName: string;
  dateOfBirth: string;
  age: string;
  gender: string;
  address: string;
  contactNumber: string;
  email: string;
  level: string;
  studentType: string;
  yearLevel: string;
  department: string;
  program: string;
  academicYear: string;
  semester: string;
  requirementsNotes: string;
  status: string;
  submittedAt: any;
  approvedAt?: any;
  approvedBy?: string;
  accountCreated?: boolean;
  accountActivated?: boolean;
  studentId?: string;
  ndkcEmail?: string;
  ndkcPassword?: string;
  paymentStatus?: string;
  userId?: string;
  actualUserId?: string;
}

export function CreateStudentAccounts() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [billingInfo, setBillingInfo] = useState<Map<string, any>>(new Map());
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEnrollment, setSelectedEnrollment] = useState<Enrollment | null>(null);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [ndkcEmail, setNdkcEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Fetch approved enrollments that have paid minimum ₱5,000
  useEffect(() => {
    const q = query(
      collection(db, 'enrollments'),
      where('status', '==', 'approved')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      let enrollmentData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Enrollment[];
      
      // Get billing info for each enrollment to check payment status
      const billingQuery = query(collection(db, 'student_accounts'));
      const billingSnapshot = await getDocs(billingQuery);
      const billingMap = new Map();
      
      billingSnapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.enrollmentId) {
          billingMap.set(data.enrollmentId, { id: doc.id, ...data });
        }
      });
      
      // Store billing info in state
      setBillingInfo(billingMap);
      
      // Filter to only show enrollments where payment >= 5000
      enrollmentData = enrollmentData.filter(enrollment => {
        const billing = billingMap.get(enrollment.id);
        const hasPaidMinimum = billing && billing.amountPaid >= 5000;
        return hasPaidMinimum;
      });
      
      // Sort in-memory by approvedAt (newest first)
      enrollmentData = enrollmentData.sort((a, b) => {
        const timeA = a.approvedAt?.toMillis?.() || 0;
        const timeB = b.approvedAt?.toMillis?.() || 0;
        return timeB - timeA;
      });
      
      setEnrollments(enrollmentData);
      setLoading(false);
    }, (error) => {
      console.error('Error fetching approved enrollments:', error);
      toast.error('Failed to load approved enrollments');
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Filter enrollments
  const filteredEnrollments = enrollments.filter(e => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      e.fullName.toLowerCase().includes(search) ||
      e.email.toLowerCase().includes(search) ||
      e.studentId?.toLowerCase().includes(search)
    );
  });

  const handleCreateAccountClick = (enrollment: Enrollment) => {
    setSelectedEnrollment(enrollment);
    // Generate suggested email from name
    const nameParts = enrollment.fullName.toLowerCase().split(' ');
    const suggestedEmail = nameParts.join('.') + '@ndkc.edu.ph';
    setNdkcEmail(suggestedEmail);
    setPassword(generatePassword());
    setIsCreateDialogOpen(true);
  };

  const handleViewClick = (enrollment: Enrollment) => {
    setSelectedEnrollment(enrollment);
    setIsViewDialogOpen(true);
  };

  const generatePassword = () => {
    // Generate a random 8-character password
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let password = '';
    for (let i = 0; i < 8; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
  };

  const handleCreateAccount = async () => {
    if (!selectedEnrollment || !ndkcEmail.trim() || !password.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }

    // Validate NDKC email format
    if (!ndkcEmail.endsWith('@ndkc.edu.ph')) {
      toast.error('Email must be an @ndkc.edu.ph address');
      return;
    }

    setProcessingId(selectedEnrollment.id);
    try {
      // Create Firebase authentication account
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        ndkcEmail,
        password
      );

      const uid = userCredential.user.uid;

      // Split full name into first and last name
      const nameParts = selectedEnrollment.fullName.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      // Create user record in users collection
      await setDoc(doc(db, 'users', uid), {
        id: uid,
        uid,
        email: ndkcEmail,
        name: selectedEnrollment.fullName,
        displayName: selectedEnrollment.fullName,
        firstName,
        lastName,
        role: 'student',
        studentNumber: selectedEnrollment.studentId, // Use studentNumber (not studentId)
        studentId: selectedEnrollment.studentId, // Keep for backward compatibility
        personalEmail: selectedEnrollment.email,
        dateOfBirth: selectedEnrollment.dateOfBirth,
        gender: selectedEnrollment.gender,
        address: selectedEnrollment.address,
        contactNumber: selectedEnrollment.contactNumber,
        department: selectedEnrollment.department,
        departmentId: selectedEnrollment.department, // Add departmentId
        program: selectedEnrollment.program,
        yearLevel: selectedEnrollment.yearLevel || '1st',
        gradeLevel: selectedEnrollment.yearLevel || '1st', // Add gradeLevel for compatibility
        academicYear: selectedEnrollment.academicYear,
        semester: selectedEnrollment.semester,
        enrollmentStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: auth.currentUser?.uid || 'registrar'
      });

      // Create student-specific record
      await setDoc(doc(db, 'students', uid), {
        id: uid,
        userId: uid,
        uid,
        studentNumber: selectedEnrollment.studentId, // Use studentNumber (not studentId)
        studentId: selectedEnrollment.studentId, // Keep for backward compatibility
        email: ndkcEmail,
        personalEmail: selectedEnrollment.email,
        name: selectedEnrollment.fullName,
        fullName: selectedEnrollment.fullName,
        firstName,
        lastName,
        dateOfBirth: selectedEnrollment.dateOfBirth,
        age: selectedEnrollment.age,
        gender: selectedEnrollment.gender,
        address: selectedEnrollment.address,
        contactNumber: selectedEnrollment.contactNumber,
        department: selectedEnrollment.department,
        departmentId: selectedEnrollment.department, // Add departmentId
        program: selectedEnrollment.program,
        yearLevel: selectedEnrollment.yearLevel || '1st',
        gradeLevel: selectedEnrollment.yearLevel || '1st', // Add gradeLevel for compatibility
        studentType: selectedEnrollment.studentType,
        academicYear: selectedEnrollment.academicYear,
        semester: selectedEnrollment.semester,
        enrollmentStatus: 'active',
        status: 'enrolled', // Add status field
        parentIds: [], // Initialize empty parent IDs array
        classroomIds: [], // Initialize empty classroom IDs array
        gpa: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // Update existing billing account with the actual user UID
      try {
        // Find the billing record created during enrollment approval
        const billingQuery = query(
          collection(db, 'student_accounts'),
          where('enrollmentId', '==', selectedEnrollment.id)
        );
        const billingSnapshot = await getDocs(billingQuery);
        
        if (!billingSnapshot.empty) {
          // Update the existing billing record with the actual user UID
          const billingDoc = billingSnapshot.docs[0];
          await updateDoc(doc(db, 'student_accounts', billingDoc.id), {
            studentId: uid, // Update to use the actual Firebase UID
            userId: uid, // Add userId field for consistency
            ndkcEmail: ndkcEmail, // Link the NDKC email
            accountActivated: true, // Mark account as activated
            accountCreatedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          
          console.log('✅ Billing account updated with UID:', uid);
        } else {
          console.warn('⚠️ No billing account found for enrollment:', selectedEnrollment.id);
          toast.warning('Warning: No billing account found. The account was created but billing needs to be set up manually.');
        }
      } catch (billingError) {
        console.error('⚠️ Error updating billing account:', billingError);
        // Don't fail the whole account creation if billing update fails
        toast.warning('Warning: Billing account update failed. Please update manually.');
      }

      // Update enrollment record to link with created account
      await updateDoc(doc(db, 'enrollments', selectedEnrollment.id), {
        accountCreated: true,
        accountActivated: true, // Mark as activated since account is created
        ndkcEmail,
        userId: uid, // Link the Firebase user UID
        actualUserId: uid, // Store the actual UID for reference
        accountCreatedAt: serverTimestamp(),
        accountCreatedBy: auth.currentUser?.uid || 'registrar',
        paymentStatus: 'paid' // Update payment status since they've paid minimum
      });

      // IMPORTANT: Migrate all records from personal account to new NDKC account
      console.log('🔄 Starting record migration from personal account...');
      toast.loading('Transferring records from personal account...', { id: 'migration' });
      
      const migrationResult = await migrateAndDeletePersonalAccount(
        selectedEnrollment.email,
        uid,
        selectedEnrollment.studentId || ''
      );

      if (migrationResult.success) {
        const totalRecords = Object.values(migrationResult.recordsMigrated).reduce(
          (sum, count) => sum + count,
          0
        );
        console.log('✅ Migration completed successfully!', migrationResult.recordsMigrated);
        toast.success(
          `Successfully transferred ${totalRecords} record(s) from personal account`,
          { id: 'migration' }
        );
      } else {
        console.warn('⚠️ Migration completed with errors:', migrationResult.errors);
        toast.warning(
          `Migration completed with some issues. ${migrationResult.errors.length} error(s) occurred.`,
          { id: 'migration' }
        );
      }

      toast.success(
        <div>
          <p className="font-medium">Account Created Successfully!</p>
          <p className="text-sm mt-2">Student can now log in with:</p>
          <div className="text-xs mt-2 font-mono bg-primary/10 p-3 rounded space-y-1">
            <div><span className="text-muted-foreground">Email:</span> {ndkcEmail}</div>
            <div><span className="text-muted-foreground">Password:</span> {password}</div>
            <div><span className="text-muted-foreground">Student ID:</span> {selectedEnrollment.studentId}</div>
          </div>
          <p className="text-xs mt-2 text-muted-foreground">
            Please send these credentials to: {selectedEnrollment.email}
          </p>
        </div>,
        { duration: 12000 }
      );

      setIsCreateDialogOpen(false);
      setSelectedEnrollment(null);
      setNdkcEmail('');
      setPassword('');
    } catch (error: any) {
      console.error('Error creating account:', error);
      if (error.code === 'auth/email-already-in-use') {
        toast.error('This NDKC email is already registered in the system');
      } else {
        toast.error('Failed to create account. Please try again.');
      }
    } finally {
      setProcessingId(null);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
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

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
    }).format(amount);
  };

  const stats = {
    total: enrollments.length,
    pending: enrollments.filter(e => !e.accountCreated).length,
    completed: enrollments.filter(e => e.accountCreated).length
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto"></div>
          <p className="text-muted-foreground">Loading approved enrollments...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Paid & Ready</CardTitle>
            <CheckCircle2 className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.total}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Paid minimum ₱5,000
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Pending Accounts</CardTitle>
            <AlertCircle className="h-5 w-5 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.pending}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Awaiting NDKC email
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Accounts Created</CardTitle>
            <Mail className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.completed}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Fully activated
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Table */}
      <Card className="rounded-2xl border-border shadow-sm">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Create Student NDKC Email Accounts</CardTitle>
              <CardDescription>Approved enrollments that have paid minimum ₱5,000.00</CardDescription>
            </div>
            <UserPlus className="h-5 w-5 text-primary" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, or student ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 rounded-xl"
              />
            </div>

            {/* Table */}
            {filteredEnrollments.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                <p>No approved enrollments found</p>
                <p className="text-sm mt-1">
                  {searchTerm 
                    ? 'Try adjusting your search' 
                    : 'Approved enrollments will appear here'}
                </p>
              </div>
            ) : (
              <div className="border rounded-xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Student ID</TableHead>
                      <TableHead>Program</TableHead>
                      <TableHead>Payment Status</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEnrollments.map((enrollment) => {
                      const billing = billingInfo.get(enrollment.id);
                      return (
                        <TableRow key={enrollment.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar className="h-9 w-9">
                                <AvatarFallback className="bg-primary/10 text-primary">
                                  {enrollment.fullName.split(' ').map(n => n[0]).join('')}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-medium">{enrollment.fullName}</p>
                                <p className="text-xs text-muted-foreground">{enrollment.email}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="font-mono text-sm">{enrollment.studentId}</span>
                          </TableCell>
                          <TableCell>
                            <div className="max-w-[200px]">
                              <p className="text-sm truncate">{enrollment.program}</p>
                              <p className="text-xs text-muted-foreground">{enrollment.yearLevel}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            {billing ? (
                              <div className="space-y-1">
                                <Badge className="rounded-full bg-green-600 text-white">
                                  Paid {formatCurrency(billing.amountPaid)}
                                </Badge>
                                <p className="text-xs text-muted-foreground">
                                  of {formatCurrency(billing.totalAmount)}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">No billing info</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {enrollment.accountCreated ? (
                              <Badge className="rounded-full bg-primary text-white">
                                Account Created
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="rounded-full bg-blue-50 text-blue-700 border-blue-200">
                                Ready for Account
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              {!enrollment.accountCreated ? (
                                <Button 
                                  size="sm" 
                                  onClick={() => handleCreateAccountClick(enrollment)}
                                  disabled={processingId === enrollment.id}
                                  className="rounded-lg bg-primary hover:bg-primary/90"
                                >
                                  <Mail className="h-4 w-4 mr-1" />
                                  Create NDKC Email
                                </Button>
                              ) : (
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  onClick={() => handleViewClick(enrollment)}
                                  className="rounded-lg"
                                >
                                  View Details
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

      {/* Create Account Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create NDKC Email Account</DialogTitle>
            <DialogDescription>
              Create an institutional email account for {selectedEnrollment?.fullName}
            </DialogDescription>
          </DialogHeader>
          
          {selectedEnrollment && (
            <div className="space-y-4">
              {/* Student Info */}
              <div className="bg-muted/50 p-4 rounded-xl space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Student Name:</span>
                  <span className="font-medium">{selectedEnrollment.fullName}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Student ID:</span>
                  <span className="font-mono">{selectedEnrollment.studentId}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Program:</span>
                  <span className="text-sm">{selectedEnrollment.program}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Personal Email:</span>
                  <span className="text-sm">{selectedEnrollment.email}</span>
                </div>
              </div>

              {/* Payment Status */}
              {billingInfo.get(selectedEnrollment.id) && (
                <div className="bg-green-50 border border-green-200 p-4 rounded-xl space-y-2">
                  <div className="flex items-center gap-2 text-green-900">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="font-medium">Payment Confirmed</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-green-700">Amount Paid:</span>
                    <span className="font-medium text-green-900">
                      {formatCurrency(billingInfo.get(selectedEnrollment.id).amountPaid)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-green-700">Total Fees:</span>
                    <span className="text-green-900">
                      {formatCurrency(billingInfo.get(selectedEnrollment.id).totalAmount)}
                    </span>
                  </div>
                </div>
              )}

              {/* NDKC Email Input */}
              <div>
                <Label htmlFor="ndkcEmail">NDKC Email Address *</Label>
                <Input
                  id="ndkcEmail"
                  type="email"
                  value={ndkcEmail}
                  onChange={(e) => setNdkcEmail(e.target.value)}
                  placeholder="firstname.lastname@ndkc.edu.ph"
                  className="rounded-xl mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Must end with @ndkc.edu.ph
                </p>
              </div>

              {/* Password Input */}
              <div>
                <Label htmlFor="password">Temporary Password *</Label>
                <div className="relative mt-1">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="rounded-xl pr-20"
                  />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setShowPassword(!showPassword)}
                      className="h-7 w-7 p-0"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setPassword(generatePassword())}
                      className="h-7 px-2 text-xs"
                    >
                      Generate
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Student will use this to log in for the first time
                </p>
              </div>

              <Alert className="border-blue-200 bg-blue-50">
                <AlertCircle className="h-4 w-4 text-blue-900" />
                <AlertDescription className="text-blue-900">
                  <div>
                    <strong>⚠️ IMPORTANT - Complete Account Migration:</strong>
                    <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
                      <li><strong>Creates official NDKC email account</strong> with full system access</li>
                      <li><strong>Transfers ALL records</strong> from personal account ({selectedEnrollment.email})</li>
                      <li><strong>Migrates:</strong> Posts, comments, grades, attendance, billing, enrollment data</li>
                      <li><strong>Merges duplicate billing records</strong> into single account</li>
                      <li><strong>Deletes old personal account</strong> after successful transfer</li>
                    </ul>
                    <div className="mt-3 p-2 bg-blue-100 rounded border border-blue-300">
                      <p className="text-xs font-semibold">✉️ Send credentials to: {selectedEnrollment.email}</p>
                      <p className="text-xs mt-1">Student will have ONE unified account with all their records</p>
                    </div>
                  </div>
                </AlertDescription>
              </Alert>
            </div>
          )}

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsCreateDialogOpen(false)}
              disabled={processingId !== null}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleCreateAccount}
              disabled={processingId !== null || !ndkcEmail || !password}
              className="rounded-xl bg-primary hover:bg-primary/90"
            >
              {processingId ? 'Creating...' : 'Create Account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Details Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Account Details</DialogTitle>
            <DialogDescription>
              NDKC email account information
            </DialogDescription>
          </DialogHeader>
          
          {selectedEnrollment && (
            <div className="space-y-4">
              <div className="space-y-3">
                <div>
                  <Label className="text-muted-foreground">Student Name</Label>
                  <p className="font-medium">{selectedEnrollment.fullName}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Student ID</Label>
                  <div className="flex items-center gap-2">
                    <p className="font-mono">{selectedEnrollment.studentId}</p>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => copyToClipboard(selectedEnrollment.studentId || '', 'Student ID')}
                      className="h-7 w-7 p-0"
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                <div>
                  <Label className="text-muted-foreground">NDKC Email</Label>
                  <div className="flex items-center gap-2">
                    <p className="text-sm">{selectedEnrollment.ndkcEmail || 'N/A'}</p>
                    {selectedEnrollment.ndkcEmail && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => copyToClipboard(selectedEnrollment.ndkcEmail || '', 'Email')}
                        className="h-7 w-7 p-0"
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
                <div>
                  <Label className="text-muted-foreground">Personal Email</Label>
                  <p className="text-sm">{selectedEnrollment.email}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Program</Label>
                  <p className="text-sm">{selectedEnrollment.program}</p>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsViewDialogOpen(false)}
              className="rounded-xl"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}