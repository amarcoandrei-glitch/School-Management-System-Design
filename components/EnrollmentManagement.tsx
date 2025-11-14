import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Avatar, AvatarFallback } from './ui/avatar';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './ui/alert-dialog';
import { 
  CheckCircle2, 
  XCircle, 
  Eye, 
  Search, 
  UserPlus,
  Clock,
  FileCheck,
  AlertCircle,
  BookOpen
} from 'lucide-react';
import { db, auth } from '../lib/firebase';
import { collection, query, onSnapshot, doc, updateDoc, serverTimestamp, getDocs, addDoc, getDoc, where } from 'firebase/firestore';
import { toast } from 'sonner@2.0.3';
import { safeToDate } from '../lib/firestore';

interface Enrollment {
  id: string;
  fullName: string;
  dateOfBirth: string;
  age: string;
  gender: string;
  address: string;
  contactNumber: string;
  email: string;
  studentType: string;
  yearLevel: string;
  department: string;
  program: string;
  selectedCourses: string[]; // Course IDs
  academicYear: string;
  semester: string;
  requirementsNotes: string;
  status: 'pending' | 'approved' | 'rejected' | 'awaiting_approval';
  paymentStatus?: 'unpaid' | 'partial' | 'paid';
  accountActivated?: boolean;
  submittedAt: any;
  approvedAt?: any;
  approvedBy?: string;
  rejectedAt?: any;
  rejectedBy?: string;
  rejectionReason?: string;
  accountCreated?: boolean;
  studentId?: string;
  totalAmount?: number;
  totalFees?: number;
}

interface Course {
  id: string;
  code: string;
  name: string;
  credits: number;
  fee?: number; // Add fee property to Course interface
}

export function EnrollmentManagement() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [filteredEnrollments, setFilteredEnrollments] = useState<Enrollment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedEnrollment, setSelectedEnrollment] = useState<Enrollment | null>(null);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isApproveDialogOpen, setIsApproveDialogOpen] = useState(false);
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Fetch courses
  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const coursesSnapshot = await getDocs(collection(db, 'courses'));
        const coursesData = coursesSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Course[];
        setCourses(coursesData);
      } catch (error) {
        console.error('Error fetching courses:', error);
      }
    };
    fetchCourses();
  }, []);

  // Fetch enrollments from Firestore
  useEffect(() => {
    // Show all enrollments that are awaiting approval, approved, or rejected
    const q = query(collection(db, 'enrollments'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      let enrollmentData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Enrollment[];
      
      // Sort in-memory by submittedAt (newest first)
      enrollmentData = enrollmentData.sort((a, b) => {
        const timeA = a.submittedAt?.toMillis?.() || 0;
        const timeB = b.submittedAt?.toMillis?.() || 0;
        return timeB - timeA;
      });
      
      setEnrollments(enrollmentData);
      setLoading(false);
    }, (error) => {
      console.error('Error fetching enrollments:', error);
      toast.error('Failed to load enrollments');
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Filter enrollments based on search and status
  useEffect(() => {
    let filtered = enrollments;

    // Filter by status
    if (statusFilter !== 'all') {
      filtered = filtered.filter(e => e.status === statusFilter);
    }

    // Filter by search term
    if (searchTerm) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(e =>
        e.fullName.toLowerCase().includes(search) ||
        e.email.toLowerCase().includes(search) ||
        e.program.toLowerCase().includes(search)
      );
    }

    setFilteredEnrollments(filtered);
  }, [enrollments, searchTerm, statusFilter]);

  const handleViewEnrollment = (enrollment: Enrollment) => {
    setSelectedEnrollment(enrollment);
    setIsViewDialogOpen(true);
  };

  const handleApproveClick = (enrollment: Enrollment) => {
    setSelectedEnrollment(enrollment);
    setIsApproveDialogOpen(true);
  };

  const handleRejectClick = (enrollment: Enrollment) => {
    setSelectedEnrollment(enrollment);
    setRejectionReason('');
    setIsRejectDialogOpen(true);
  };

  const generateStudentId = () => {
    const year = new Date().getFullYear();
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `STU-${year}-${random}`;
  };

  const handleApproveEnrollment = async () => {
    if (!selectedEnrollment) return;

    setProcessingId(selectedEnrollment.id);
    try {
      const studentId = generateStudentId();

      // Get all selected courses with their fees
      const enrolledCourses = getEnrolledCourses(selectedEnrollment.selectedCourses);
      const totalCourseFees = enrolledCourses.reduce((sum, course) => sum + (course.fee || 0), 0);

      // Fetch fee structure for this program from Firestore
      let baseTuitionFee = 15000; // Default fallback
      let miscellaneousFees: { [key: string]: number } = {
        'Registration Fee': 1500,
        'Library Fee': 800,
        'Laboratory Fee': 2000,
        'Athletic Fee': 500,
        'Medical/Dental Fee': 600,
        'Student Activity Fee': 400,
        'Internet/Computer Fee': 1200,
        'ID Card Fee': 150,
      };

      try {
        // Try to get fee structure from Firestore
        const feeStructureDoc = await getDoc(doc(db, 'fee_structures', selectedEnrollment.program));
        if (feeStructureDoc.exists()) {
          const feeData = feeStructureDoc.data();
          baseTuitionFee = feeData.tuitionFee || baseTuitionFee;
          
          // Convert miscellaneous fees array to object
          if (feeData.miscellaneousFees && Array.isArray(feeData.miscellaneousFees)) {
            miscellaneousFees = {};
            feeData.miscellaneousFees.forEach((fee: { name: string; amount: number }) => {
              miscellaneousFees[fee.name] = fee.amount;
            });
          }
        } else {
          console.warn(`No fee structure found for program: ${selectedEnrollment.program}. Using defaults.`);
          toast.warning(`Using default fees for ${selectedEnrollment.program}. Please configure fee structure in Business Office.`);
        }
      } catch (error) {
        console.error('Error fetching fee structure:', error);
        toast.warning('Using default fee structure. Please check Business Office settings.');
      }

      // Calculate total
      const totalMiscFees = Object.values(miscellaneousFees).reduce((sum, fee) => sum + fee, 0);
      const totalAmount = baseTuitionFee + totalMiscFees + totalCourseFees;

      // Create detailed fee breakdown for other fees
      const otherFees: { [key: string]: number } = {
        ...miscellaneousFees,
      };

      // Add course fees to breakdown
      if (totalCourseFees > 0) {
        otherFees['Course Fees'] = totalCourseFees;
      }

      // Create billing record in student_accounts
      await addDoc(collection(db, 'student_accounts'), {
        studentId: studentId, // This will be the user ID once account is created
        enrollmentId: selectedEnrollment.id,
        studentName: selectedEnrollment.fullName,
        studentNumber: studentId,
        program: selectedEnrollment.program,
        yearLevel: selectedEnrollment.yearLevel,
        semester: selectedEnrollment.semester,
        academicYear: selectedEnrollment.academicYear,
        tuitionFee: baseTuitionFee,
        otherFees: otherFees,
        totalAmount: totalAmount,
        amountPaid: 0,
        balance: totalAmount,
        status: 'unpaid',
        hasHold: true, // Financial hold until payment
        courseIds: selectedEnrollment.selectedCourses,
        courseFeeBreakdown: enrolledCourses.map(c => ({
          courseId: c.id,
          courseCode: c.code,
          courseName: c.name,
          fee: c.fee || 0
        })),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Update enrollment record to approved status
      await updateDoc(doc(db, 'enrollments', selectedEnrollment.id), {
        status: 'approved',
        paymentStatus: 'unpaid',
        accountActivated: false,
        approvedAt: serverTimestamp(),
        approvedBy: auth.currentUser?.uid || 'registrar',
        accountCreated: false,
        studentId, // Store the generated student number for later use
        billingCreated: true,
        totalFees: totalAmount,
      });

      toast.success(
        <div>
          <p className="font-medium">Enrollment Approved!</p>
          <p className="text-sm mt-1">
            Student Number <span className="font-mono">{studentId}</span> has been assigned to {selectedEnrollment.fullName}
          </p>
          <p className="text-xs mt-2 text-muted-foreground">
            Billing record created: {new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(totalAmount)}
          </p>
          <p className="text-xs mt-1 text-muted-foreground">
            Sent to Business Office for payment processing. Minimum payment: ₱5,000.00
          </p>
        </div>,
        { duration: 6000 }
      );

      setIsApproveDialogOpen(false);
      setSelectedEnrollment(null);
    } catch (error) {
      console.error('Error approving enrollment:', error);
      toast.error('Failed to approve enrollment. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectEnrollment = async () => {
    if (!selectedEnrollment || !rejectionReason.trim()) {
      toast.error('Please provide a reason for rejection');
      return;
    }

    setProcessingId(selectedEnrollment.id);
    try {
      await updateDoc(doc(db, 'enrollments', selectedEnrollment.id), {
        status: 'rejected',
        rejectedAt: serverTimestamp(),
        rejectedBy: auth.currentUser?.uid || 'registrar',
        rejectionReason
      });

      toast.success('Enrollment rejected');
      setIsRejectDialogOpen(false);
      setSelectedEnrollment(null);
      setRejectionReason('');
    } catch (error) {
      console.error('Error rejecting enrollment:', error);
      toast.error('Failed to reject enrollment. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  const getStatusBadge = (status: string, paymentStatus?: string, accountActivated?: boolean) => {
    if (status === 'approved') {
      if (accountActivated) {
        return <Badge className="rounded-full bg-green-600 text-white">Active</Badge>;
      } else if (paymentStatus === 'paid' || paymentStatus === 'partial') {
        return <Badge className="rounded-full bg-blue-600 text-white">Paid - Pending Activation</Badge>;
      } else {
        return <Badge className="rounded-full bg-amber-600 text-white">Approved - Awaiting Payment</Badge>;
      }
    }
    
    switch (status) {
      case 'awaiting_approval':
        return <Badge variant="outline" className="rounded-full bg-blue-50 text-blue-700 border-blue-200">Ready for Review</Badge>;
      case 'pending':
        return <Badge variant="outline" className="rounded-full bg-amber-50 text-amber-700 border-amber-200">Pending Review</Badge>;
      case 'rejected':
        return <Badge variant="destructive" className="rounded-full">Rejected</Badge>;
      default:
        return <Badge variant="outline" className="rounded-full">{status}</Badge>;
    }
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

  const getEnrolledCourses = (courseIds: string[]) => {
    return courses.filter(c => courseIds.includes(c.id));
  };

  const stats = {
    total: enrollments.length,
    pending: enrollments.filter(e => e.status === 'awaiting_approval').length, // Count awaiting_approval as pending
    approved: enrollments.filter(e => e.status === 'approved').length,
    rejected: enrollments.filter(e => e.status === 'rejected').length
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto"></div>
          <p className="text-muted-foreground">Loading enrollments...</p>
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
            <FileCheck className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.total}</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Pending Review</CardTitle>
            <Clock className="h-5 w-5 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.pending}</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Approved</CardTitle>
            <CheckCircle2 className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.approved}</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Rejected</CardTitle>
            <XCircle className="h-5 w-5 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.rejected}</div>
          </CardContent>
        </Card>
      </div>

      {/* Main Table */}
      <Card className="rounded-2xl border-border shadow-sm">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Enrollment Applications</CardTitle>
              <CardDescription>Review and process student enrollment requests</CardDescription>
            </div>
            <UserPlus className="h-5 w-5 text-primary" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Search and Filter */}
            <div className="flex gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name, email, or program..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 rounded-xl"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[180px] rounded-xl">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Table */}
            {filteredEnrollments.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                <p>No enrollment applications found</p>
                <p className="text-sm mt-1">
                  {searchTerm || statusFilter !== 'all' 
                    ? 'Try adjusting your search or filters' 
                    : 'New applications will appear here'}
                </p>
              </div>
            ) : (
              <div className="border rounded-xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Program</TableHead>
                      <TableHead>Courses</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEnrollments.map((enrollment) => (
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
                              <p className="text-sm text-muted-foreground">{enrollment.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="max-w-[200px]">
                            <p className="text-sm truncate">{enrollment.program}</p>
                            <p className="text-xs text-muted-foreground">{enrollment.yearLevel} • {enrollment.semester}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <BookOpen className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">{enrollment.selectedCourses?.length || 0}</span>
                          </div>
                        </TableCell>
                        <TableCell>{formatDate(enrollment.submittedAt)}</TableCell>
                        <TableCell>{getStatusBadge(enrollment.status, enrollment.paymentStatus, enrollment.accountActivated)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            {enrollment.status === 'awaiting_approval' && (
                              <>
                                <Button 
                                  size="sm" 
                                  onClick={() => handleApproveClick(enrollment)}
                                  disabled={processingId === enrollment.id}
                                  className="rounded-lg bg-primary hover:bg-primary/90"
                                >
                                  <CheckCircle2 className="h-4 w-4 mr-1" />
                                  Approve
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="destructive"
                                  onClick={() => handleRejectClick(enrollment)}
                                  disabled={processingId === enrollment.id}
                                  className="rounded-lg"
                                >
                                  <XCircle className="h-4 w-4 mr-1" />
                                  Reject
                                </Button>
                              </>
                            )}
                            <Button 
                              size="sm" 
                              variant="outline" 
                              onClick={() => handleViewEnrollment(enrollment)}
                              className="rounded-lg"
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              View
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* View Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Enrollment Application Details</DialogTitle>
            <DialogDescription>
              Review the complete enrollment application
            </DialogDescription>
          </DialogHeader>
          
          {selectedEnrollment && (
            <div className="space-y-6">
              {/* Status */}
              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl">
                <span>Application Status</span>
                {getStatusBadge(selectedEnrollment.status, selectedEnrollment.paymentStatus, selectedEnrollment.accountActivated)}
              </div>

              {/* Personal Information */}
              <div className="space-y-3">
                <h3 className="font-medium text-primary">Personal Information</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <Label className="text-muted-foreground">Full Name</Label>
                    <p>{selectedEnrollment.fullName}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Email</Label>
                    <p>{selectedEnrollment.email}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Date of Birth</Label>
                    <p>{selectedEnrollment.dateOfBirth}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Age</Label>
                    <p>{selectedEnrollment.age}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Gender</Label>
                    <p className="capitalize">{selectedEnrollment.gender}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Contact Number</Label>
                    <p>{selectedEnrollment.contactNumber}</p>
                  </div>
                  <div className="col-span-2">
                    <Label className="text-muted-foreground">Address</Label>
                    <p>{selectedEnrollment.address}</p>
                  </div>
                </div>
              </div>

              {/* Academic Information */}
              <div className="space-y-3">
                <h3 className="font-medium text-primary">Academic Information</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <Label className="text-muted-foreground">Student Type</Label>
                    <p className="capitalize">{selectedEnrollment.studentType}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Year Level</Label>
                    <p>{selectedEnrollment.yearLevel || '1st Year'}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Department</Label>
                    <p className="uppercase">{selectedEnrollment.department}</p>
                  </div>
                  <div className="col-span-2">
                    <Label className="text-muted-foreground">Program</Label>
                    <p>{selectedEnrollment.program}</p>
                  </div>
                </div>
              </div>

              {/* Enrolled Courses */}
              <div className="space-y-3">
                <h3 className="font-medium text-primary">Selected Courses</h3>
                {selectedEnrollment.selectedCourses && selectedEnrollment.selectedCourses.length > 0 ? (
                  <div className="space-y-2">
                    {getEnrolledCourses(selectedEnrollment.selectedCourses).map((course) => (
                      <div key={course.id} className="p-3 bg-muted/50 rounded-xl">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">{course.code}</p>
                            <p className="text-sm text-muted-foreground">{course.name}</p>
                          </div>
                          <Badge variant="outline">{course.credits} units</Badge>
                        </div>
                      </div>
                    ))}
                    <div className="pt-2 border-t">
                      <p className="text-sm">
                        <span className="text-muted-foreground">Total Units:</span>{' '}
                        <span className="font-medium">
                          {getEnrolledCourses(selectedEnrollment.selectedCourses).reduce((sum, c) => sum + c.credits, 0)}
                        </span>
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No courses selected</p>
                )}
              </div>

              {/* Enrollment Term */}
              <div className="space-y-3">
                <h3 className="font-medium text-primary">Enrollment Term</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <Label className="text-muted-foreground">Academic Year</Label>
                    <p>{selectedEnrollment.academicYear}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Semester</Label>
                    <p className="capitalize">{selectedEnrollment.semester}</p>
                  </div>
                </div>
              </div>

              {/* Additional Notes */}
              {selectedEnrollment.requirementsNotes && (
                <div className="space-y-2">
                  <Label className="text-muted-foreground">Additional Notes</Label>
                  <p className="text-sm bg-muted/50 p-3 rounded-xl">{selectedEnrollment.requirementsNotes}</p>
                </div>
              )}

              {/* Fee Summary - Only show for pending enrollments */}
              {(selectedEnrollment.status === 'pending' || selectedEnrollment.status === 'awaiting_approval') && (selectedEnrollment.totalFees || selectedEnrollment.totalAmount) && (
                <div className="space-y-2 p-4 bg-primary/5 border border-primary/20 rounded-xl">
                  <h3 className="font-medium text-primary">Estimated Total Fees</h3>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Total Amount</span>
                    <span className="text-lg font-medium text-primary">
                      {new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(selectedEnrollment.totalFees || selectedEnrollment.totalAmount || 0)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Student will need to pay a minimum of ₱5,000.00 at the Business Office after approval.
                  </p>
                </div>
              )}

              {/* Submission Details */}
              <div className="space-y-2 pt-4 border-t">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Submitted On</span>
                  <span>{formatDate(selectedEnrollment.submittedAt)}</span>
                </div>
                {selectedEnrollment.status === 'approved' && (
                  <>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Approved On</span>
                      <span>{formatDate(selectedEnrollment.approvedAt)}</span>
                    </div>
                    {selectedEnrollment.studentId && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Student ID</span>
                        <span className="font-mono">{selectedEnrollment.studentId}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Payment Status</span>
                      <Badge variant="outline" className="capitalize">
                        {selectedEnrollment.paymentStatus || 'unpaid'}
                      </Badge>
                    </div>
                  </>
                )}
                {selectedEnrollment.status === 'rejected' && (
                  <>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Rejected On</span>
                      <span>{formatDate(selectedEnrollment.rejectedAt)}</span>
                    </div>
                    {selectedEnrollment.rejectionReason && (
                      <div className="space-y-1">
                        <Label className="text-muted-foreground">Rejection Reason</Label>
                        <p className="text-sm bg-destructive/10 p-3 rounded-xl">{selectedEnrollment.rejectionReason}</p>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <div className="flex justify-between w-full">
              <Button variant="outline" onClick={() => setIsViewDialogOpen(false)} className="rounded-xl">
                Close
              </Button>
              {selectedEnrollment && (selectedEnrollment.status === 'pending' || selectedEnrollment.status === 'awaiting_approval') && (
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    onClick={() => {
                      setIsViewDialogOpen(false);
                      handleRejectClick(selectedEnrollment);
                    }}
                    disabled={processingId === selectedEnrollment.id}
                    className="rounded-xl"
                  >
                    <XCircle className="h-4 w-4 mr-2" />
                    Reject
                  </Button>
                  <Button
                    onClick={() => {
                      setIsViewDialogOpen(false);
                      handleApproveClick(selectedEnrollment);
                    }}
                    disabled={processingId === selectedEnrollment.id}
                    className="rounded-xl bg-primary hover:bg-primary/90"
                  >
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Approve Application
                  </Button>
                </div>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve Dialog */}
      <AlertDialog open={isApproveDialogOpen} onOpenChange={setIsApproveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Approve Enrollment Application</AlertDialogTitle>
            <AlertDialogDescription>
              This will approve <span className="font-medium">{selectedEnrollment?.fullName}</span>'s enrollment for{' '}
              <span className="font-medium">{selectedEnrollment?.program}</span>.
              <br /><br />
              <strong>Next Steps:</strong>
              <ul className="mt-2 space-y-1 text-sm list-disc list-inside">
                <li>Application will be sent to Business Office for payment</li>
                <li>Student must pay minimum ₱5,000.00</li>
                <li>After payment, you can create their student account</li>
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={processingId !== null}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleApproveEnrollment}
              disabled={processingId !== null}
              className="bg-primary hover:bg-primary/90"
            >
              {processingId ? 'Processing...' : 'Approve Application'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reject Dialog */}
      <AlertDialog open={isRejectDialogOpen} onOpenChange={setIsRejectDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject Enrollment Application</AlertDialogTitle>
            <AlertDialogDescription>
              Please provide a reason for rejecting this enrollment application.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Textarea
              placeholder="Enter rejection reason..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="rounded-xl"
              rows={4}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={processingId !== null}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleRejectEnrollment}
              disabled={processingId !== null || !rejectionReason.trim()}
              className="bg-destructive hover:bg-destructive/90"
            >
              {processingId ? 'Processing...' : 'Reject Application'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}