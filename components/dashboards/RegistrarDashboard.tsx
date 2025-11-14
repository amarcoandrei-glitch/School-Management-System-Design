import React, { useState } from 'react';
import { DashboardLayout } from '../DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Progress } from '../ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Checkbox } from '../ui/checkbox';
import { ScrollArea } from '../ui/scroll-area';
import { Separator } from '../ui/separator';
import { EnrollmentManagement } from '../EnrollmentManagement';
import { CreateStudentAccounts } from '../CreateStudentAccounts';
import { ParentManagement } from '../ParentManagement';
import { 
  UserPlus, 
  FileText, 
  Calendar, 
  GraduationCap, 
  Users, 
  ClipboardList,
  Search,
  Download,
  Upload,
  FileCheck,
  Shield,
  TrendingUp,
  BookOpen,
  Award,
  CheckCircle2,
  Clock,
  AlertCircle,
  UserCog,
  Link,
  Unlink,
  Edit2,
  Trash2,
  Check,
  X
} from 'lucide-react';
import { User, Parent, Student } from '../../lib/types';
import { motion } from 'motion/react';
import { useParents, useStudents } from '../../hooks/useFirestoreData';
import { updateParent, linkStudentToParent, unlinkStudentFromParent, deleteParent } from '../../lib/firestore';
import { toast } from 'sonner';

interface RegistrarDashboardProps {
  user: User;
  onLogout?: () => void;
}

export function RegistrarDashboard({ user, onLogout }: RegistrarDashboardProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTab, setSelectedTab] = useState('overview');

  const sidebarItems = [
    { label: 'Overview', icon: <ClipboardList className="h-4 w-4" />, active: selectedTab === 'overview', onClick: () => setSelectedTab('overview') },
    { label: 'Enrollments', icon: <UserPlus className="h-4 w-4" />, active: selectedTab === 'enrollments', onClick: () => setSelectedTab('enrollments') },
    { label: 'Transcripts', icon: <FileText className="h-4 w-4" />, active: selectedTab === 'transcripts', onClick: () => setSelectedTab('transcripts') },
    { label: 'Students', icon: <Users className="h-4 w-4" />, active: selectedTab === 'students', onClick: () => setSelectedTab('students') },
    { label: 'Reports', icon: <FileCheck className="h-4 w-4" />, active: selectedTab === 'reports', onClick: () => setSelectedTab('reports') },
  ];

  // Mock data - replace with real data from Firestore
  const stats = {
    totalStudents: 1247,
    pendingEnrollments: 23,
    activeClasses: 156,
    transcriptRequests: 8,
    graduatingStudents: 145,
    completionRate: 94
  };

  const pendingEnrollments = [
    { id: '1', name: 'Maria Santos', program: 'BS Computer Science', year: '1st Year', status: 'pending', submittedDate: '2024-10-08' },
    { id: '2', name: 'Juan Dela Cruz', program: 'BS Business Admin', year: '1st Year', status: 'pending', submittedDate: '2024-10-09' },
    { id: '3', name: 'Sofia Garcia', program: 'BS Education', year: '2nd Year', status: 'pending', submittedDate: '2024-10-10' },
  ];

  const transcriptRequests = [
    { id: '1', student: 'John Smith', studentId: 'STU-2021-001', purpose: 'Job Application', requestDate: '2024-10-10', status: 'processing' },
    { id: '2', student: 'Anna Cruz', studentId: 'STU-2020-045', purpose: 'Graduate School', requestDate: '2024-10-09', status: 'ready' },
  ];

  const upcomingDeadlines = [
    { title: 'Enrollment Period Ends', date: '2024-10-25', type: 'enrollment' },
    { title: 'Grade Submission Deadline', date: '2024-10-30', type: 'grades' },
    { title: 'Graduation Application Due', date: '2024-11-15', type: 'graduation' },
  ];

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: any; label: string }> = {
      pending: { variant: 'outline', label: 'Pending' },
      approved: { variant: 'default', label: 'Approved' },
      rejected: { variant: 'destructive', label: 'Rejected' },
      processing: { variant: 'secondary', label: 'Processing' },
      ready: { variant: 'default', label: 'Ready' },
      completed: { variant: 'default', label: 'Completed' },
    };
    const config = variants[status] || variants.pending;
    return <Badge variant={config.variant} className="rounded-full">{config.label}</Badge>;
  };

  // Fetch parents and students from Firestore
  const { parents, loading: parentsLoading, refetch: refetchParents } = useParents();
  const { students, loading: studentsLoading, refetch: refetchStudents } = useStudents();

  // Parent management state
  const [selectedParent, setSelectedParent] = useState<Parent | null>(null);
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [selectedStudentsForLink, setSelectedStudentsForLink] = useState<string[]>([]);
  const [studentSearchQuery, setStudentSearchQuery] = useState('');

  const handleLinkStudent = async () => {
    if (selectedParent && selectedStudentsForLink.length > 0) {
      for (const studentId of selectedStudentsForLink) {
        await linkStudentToParent(selectedParent.id, studentId);
      }
      toast.success('Students linked to parent successfully');
      setIsLinkDialogOpen(false);
    }
  };

  const handleUnlinkStudent = async () => {
    if (selectedParent && selectedStudentsForLink.length > 0) {
      for (const studentId of selectedStudentsForLink) {
        await unlinkStudentFromParent(selectedParent.id, studentId);
      }
      toast.success('Students unlinked from parent successfully');
      setIsLinkDialogOpen(false);
    }
  };

  const handleEditParent = async () => {
    if (selectedParent) {
      await updateParent(selectedParent.id, selectedParent);
      toast.success('Parent information updated successfully');
      setIsLinkDialogOpen(false);
    }
  };

  const handleDeleteParent = async () => {
    if (selectedParent) {
      await deleteParent(selectedParent.id);
      toast.success('Parent deleted successfully');
      setIsLinkDialogOpen(false);
    }
  };

  return (
    <DashboardLayout user={user} onLogout={onLogout || (() => {})} sidebarItems={sidebarItems}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-primary mb-2">Registrar Dashboard</h1>
            <p className="text-muted-foreground">
              Manage student records, enrollments, and academic administration
            </p>
          </div>
          <Button className="rounded-xl bg-primary hover:bg-primary/90">
            <FileText className="mr-2 h-5 w-5" />
            Generate Report
          </Button>
        </div>

        {/* Key Stats */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Card className="rounded-2xl border-border shadow-sm hover:shadow-md transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-muted-foreground">Total Students</CardTitle>
                <Users className="h-5 w-5 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-primary">{stats.totalStudents}</div>
                <p className="text-xs text-muted-foreground mt-1">Active enrollment</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.1 }}
          >
            <Card className="rounded-2xl border-border shadow-sm hover:shadow-md transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-muted-foreground">Pending</CardTitle>
                <Clock className="h-5 w-5 text-secondary" />
              </CardHeader>
              <CardContent>
                <div className="text-primary">{stats.pendingEnrollments}</div>
                <p className="text-xs text-muted-foreground mt-1">Enrollment requests</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.2 }}
          >
            <Card className="rounded-2xl border-border shadow-sm hover:shadow-md transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-muted-foreground">Active Classes</CardTitle>
                <BookOpen className="h-5 w-5 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-primary">{stats.activeClasses}</div>
                <p className="text-xs text-muted-foreground mt-1">This semester</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.3 }}
          >
            <Card className="rounded-2xl border-border shadow-sm hover:shadow-md transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-muted-foreground">Transcripts</CardTitle>
                <FileCheck className="h-5 w-5 text-secondary" />
              </CardHeader>
              <CardContent>
                <div className="text-primary">{stats.transcriptRequests}</div>
                <p className="text-xs text-muted-foreground mt-1">Pending requests</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.4 }}
          >
            <Card className="rounded-2xl border-border shadow-sm hover:shadow-md transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-muted-foreground">Graduating</CardTitle>
                <Award className="h-5 w-5 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-primary">{stats.graduatingStudents}</div>
                <p className="text-xs text-muted-foreground mt-1">This academic year</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.5 }}
          >
            <Card className="rounded-2xl border-border shadow-sm hover:shadow-md transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-muted-foreground">Completion</CardTitle>
                <TrendingUp className="h-5 w-5 text-secondary" />
              </CardHeader>
              <CardContent>
                <div className="text-primary">{stats.completionRate}%</div>
                <Progress value={stats.completionRate} className="mt-2 h-2" />
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Main Content Tabs */}
        <Tabs value={selectedTab} onValueChange={setSelectedTab} className="space-y-4">
          <TabsList className="rounded-xl bg-muted p-1">
            <TabsTrigger value="overview" className="rounded-lg">Overview</TabsTrigger>
            <TabsTrigger value="enrollments" className="rounded-lg">Enrollments</TabsTrigger>
            <TabsTrigger value="accounts" className="rounded-lg">Create Accounts</TabsTrigger>
            <TabsTrigger value="parents" className="rounded-lg">Parents</TabsTrigger>
            <TabsTrigger value="records" className="rounded-lg">Student Records</TabsTrigger>
            <TabsTrigger value="transcripts" className="rounded-lg">Transcripts</TabsTrigger>
            <TabsTrigger value="calendar" className="rounded-lg">Academic Calendar</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {/* Pending Enrollments */}
              <Card className="rounded-2xl border-border shadow-sm">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Pending Enrollments</CardTitle>
                      <CardDescription>Review and approve student enrollments</CardDescription>
                    </div>
                    <UserPlus className="h-5 w-5 text-primary" />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {pendingEnrollments.slice(0, 3).map((enrollment) => (
                    <div key={enrollment.id} className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarFallback className="bg-primary/10 text-primary">
                            {enrollment.name.split(' ').map(n => n[0]).join('')}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">{enrollment.name}</p>
                          <p className="text-sm text-muted-foreground">{enrollment.program}</p>
                        </div>
                      </div>
                      {getStatusBadge(enrollment.status)}
                    </div>
                  ))}
                  <Button variant="outline" className="w-full rounded-xl mt-2">
                    View All Enrollments
                  </Button>
                </CardContent>
              </Card>

              {/* Upcoming Deadlines */}
              <Card className="rounded-2xl border-border shadow-sm">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Upcoming Deadlines</CardTitle>
                      <CardDescription>Important dates and deadlines</CardDescription>
                    </div>
                    <AlertCircle className="h-5 w-5 text-secondary" />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {upcomingDeadlines.map((deadline, index) => (
                    <div key={index} className="flex items-start gap-3 p-3 rounded-xl bg-muted/50">
                      <Calendar className="h-5 w-5 text-primary mt-0.5" />
                      <div className="flex-1">
                        <p className="font-medium">{deadline.title}</p>
                        <p className="text-sm text-muted-foreground">{deadline.date}</p>
                      </div>
                      <Badge variant="outline" className="rounded-full text-xs">
                        {deadline.type}
                      </Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Quick Actions */}
            <Card className="rounded-2xl border-border shadow-sm">
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>Common registrar tasks</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                  <Button className="rounded-xl h-auto py-4 flex-col gap-2 bg-primary hover:bg-primary/90">
                    <UserPlus className="h-6 w-6" />
                    <span>Enroll Student</span>
                  </Button>
                  <Button variant="outline" className="rounded-xl h-auto py-4 flex-col gap-2 border-primary text-primary hover:bg-primary/10">
                    <FileCheck className="h-6 w-6" />
                    <span>Issue Transcript</span>
                  </Button>
                  <Button variant="outline" className="rounded-xl h-auto py-4 flex-col gap-2 border-primary text-primary hover:bg-primary/10">
                    <Calendar className="h-6 w-6" />
                    <span>Manage Schedule</span>
                  </Button>
                  <Button variant="outline" className="rounded-xl h-auto py-4 flex-col gap-2 border-primary text-primary hover:bg-primary/10">
                    <Download className="h-6 w-6" />
                    <span>Export Data</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Enrollments Tab */}
          <TabsContent value="enrollments" className="space-y-4">
            <EnrollmentManagement />
          </TabsContent>

          {/* Create Accounts Tab */}
          <TabsContent value="accounts" className="space-y-4">
            <CreateStudentAccounts />
          </TabsContent>

          {/* Parents Tab */}
          <TabsContent value="parents" className="space-y-4">
            <ParentManagement />
          </TabsContent>

          {/* Student Records Tab */}
          <TabsContent value="records" className="space-y-4">
            <Card className="rounded-2xl border-border shadow-sm">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Student Records Management</CardTitle>
                    <CardDescription>Maintain and update student academic records</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" className="rounded-xl">
                      <Upload className="mr-2 h-5 w-5" />
                      Import
                    </Button>
                    <Button variant="outline" className="rounded-xl">
                      <Download className="mr-2 h-5 w-5" />
                      Export
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-center py-12 text-muted-foreground">
                  <ClipboardList className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                  <p>Student records management interface</p>
                  <p className="text-sm mt-1">Search and manage student academic records</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Transcripts Tab */}
          <TabsContent value="transcripts" className="space-y-4">
            <Card className="rounded-2xl border-border shadow-sm">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Transcript Requests</CardTitle>
                    <CardDescription>Process official transcript requests</CardDescription>
                  </div>
                  <Badge className="rounded-full bg-secondary">{stats.transcriptRequests} Pending</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="border rounded-xl overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Student</TableHead>
                          <TableHead>Student ID</TableHead>
                          <TableHead>Purpose</TableHead>
                          <TableHead>Request Date</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {transcriptRequests.map((request) => (
                          <TableRow key={request.id}>
                            <TableCell className="font-medium">{request.student}</TableCell>
                            <TableCell>{request.studentId}</TableCell>
                            <TableCell>{request.purpose}</TableCell>
                            <TableCell>{request.requestDate}</TableCell>
                            <TableCell>{getStatusBadge(request.status)}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-2">
                                <Button size="sm" className="rounded-lg">
                                  <Download className="h-4 w-4 mr-1" />
                                  Generate
                                </Button>
                                <Button size="sm" variant="outline" className="rounded-lg">
                                  View
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Academic Calendar Tab */}
          <TabsContent value="calendar" className="space-y-4">
            <Card className="rounded-2xl border-border shadow-sm">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Academic Calendar Management</CardTitle>
                    <CardDescription>Manage academic year, semesters, and important dates</CardDescription>
                  </div>
                  <Button className="rounded-xl bg-primary hover:bg-primary/90">
                    <Calendar className="mr-2 h-5 w-5" />
                    Add Event
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-center py-12 text-muted-foreground">
                  <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                  <p>Academic calendar interface</p>
                  <p className="text-sm mt-1">Manage academic year schedule and important dates</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Compliance & Reporting */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="rounded-2xl border-border shadow-sm">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-primary" />
                <CardTitle>Compliance & Policy</CardTitle>
              </div>
              <CardDescription>Academic policies and data compliance</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
                  <span>FERPA Compliance</span>
                  <Badge variant="default" className="rounded-full bg-primary">Active</Badge>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
                  <span>Data Privacy Policy</span>
                  <Badge variant="default" className="rounded-full bg-primary">Updated</Badge>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
                  <span>Academic Regulations</span>
                  <Badge variant="default" className="rounded-full bg-primary">Current</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-border shadow-sm">
            <CardHeader>
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                <CardTitle>Reports & Analytics</CardTitle>
              </div>
              <CardDescription>Generate institutional reports</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Button variant="outline" className="w-full justify-start rounded-xl">
                  <Download className="mr-2 h-4 w-4" />
                  Enrollment Report
                </Button>
                <Button variant="outline" className="w-full justify-start rounded-xl">
                  <Download className="mr-2 h-4 w-4" />
                  Graduation Analytics
                </Button>
                <Button variant="outline" className="w-full justify-start rounded-xl">
                  <Download className="mr-2 h-4 w-4" />
                  Student Demographics
                </Button>
                <Button variant="outline" className="w-full justify-start rounded-xl">
                  <Download className="mr-2 h-4 w-4" />
                  Academic Performance
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Link Student to Parent Dialog */}
      <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Link Student to Parent</DialogTitle>
            <DialogDescription>
              Link a student to a parent in the system.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Label htmlFor="parent">Select Parent</Label>
            <Select
              value={selectedParent?.id}
              onValueChange={(value) => setSelectedParent(parents.find(p => p.id === value) || null)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a parent" />
              </SelectTrigger>
              <SelectContent>
                {parents.map(parent => (
                  <SelectItem key={parent.id} value={parent.id}>
                    {parent.firstName} {parent.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Label htmlFor="student">Select Student</Label>
            <Select
              value={selectedStudentsForLink[0]}
              onValueChange={(value) => setSelectedStudentsForLink([value])}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a student" />
              </SelectTrigger>
              <SelectContent>
                {students.map(student => (
                  <SelectItem key={student.id} value={student.id}>
                    {student.firstName} {student.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsLinkDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleLinkStudent}>
              Link
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unlink Student from Parent Dialog */}
      <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Unlink Student from Parent</DialogTitle>
            <DialogDescription>
              Unlink a student from a parent in the system.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Label htmlFor="parent">Select Parent</Label>
            <Select
              value={selectedParent?.id}
              onValueChange={(value) => setSelectedParent(parents.find(p => p.id === value) || null)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a parent" />
              </SelectTrigger>
              <SelectContent>
                {parents.map(parent => (
                  <SelectItem key={parent.id} value={parent.id}>
                    {parent.firstName} {parent.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Label htmlFor="student">Select Student</Label>
            <Select
              value={selectedStudentsForLink[0]}
              onValueChange={(value) => setSelectedStudentsForLink([value])}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a student" />
              </SelectTrigger>
              <SelectContent>
                {students.map(student => (
                  <SelectItem key={student.id} value={student.id}>
                    {student.firstName} {student.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsLinkDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleUnlinkStudent}>
              Unlink
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Parent Dialog */}
      <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Parent Information</DialogTitle>
            <DialogDescription>
              Update the information of a parent in the system.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Label htmlFor="parent">Select Parent</Label>
            <Select
              value={selectedParent?.id}
              onValueChange={(value) => setSelectedParent(parents.find(p => p.id === value) || null)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a parent" />
              </SelectTrigger>
              <SelectContent>
                {parents.map(parent => (
                  <SelectItem key={parent.id} value={parent.id}>
                    {parent.firstName} {parent.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Label htmlFor="firstName">First Name</Label>
            <Input
              id="firstName"
              value={selectedParent?.firstName || ''}
              onChange={(e) => setSelectedParent(prev => prev ? { ...prev, firstName: e.target.value } : null)}
            />
            <Label htmlFor="lastName">Last Name</Label>
            <Input
              id="lastName"
              value={selectedParent?.lastName || ''}
              onChange={(e) => setSelectedParent(prev => prev ? { ...prev, lastName: e.target.value } : null)}
            />
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              value={selectedParent?.email || ''}
              onChange={(e) => setSelectedParent(prev => prev ? { ...prev, email: e.target.value } : null)}
            />
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              value={selectedParent?.phone || ''}
              onChange={(e) => setSelectedParent(prev => prev ? { ...prev, phone: e.target.value } : null)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsLinkDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleEditParent}>
              Update
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Parent Dialog */}
      <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Delete Parent</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this parent from the system?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Label htmlFor="parent">Select Parent</Label>
            <Select
              value={selectedParent?.id}
              onValueChange={(value) => setSelectedParent(parents.find(p => p.id === value) || null)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a parent" />
              </SelectTrigger>
              <SelectContent>
                {parents.map(parent => (
                  <SelectItem key={parent.id} value={parent.id}>
                    {parent.firstName} {parent.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsLinkDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleDeleteParent}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}