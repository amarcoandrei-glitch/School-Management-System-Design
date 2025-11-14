import React, { useState } from 'react';
import { DashboardLayout } from '../DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { 
  LayoutDashboard, 
  Megaphone, 
  UserPlus, 
  GraduationCap, 
  ClipboardCheck, 
  DollarSign, 
  User as UserIcon,
  CheckCircle,
  Clock,
  Calendar,
  AlertCircle,
  TrendingUp,
  BookOpen,
  Award,
  Settings,
  FileText,
  Lock,
  Bell
} from 'lucide-react';
import { User, Schedule, StudentAccount } from '../../lib/types';
import { toast } from 'sonner@2.0.3';
import { useStudentGrades, useStudentAttendance, useStudentPayments, useAnnouncements } from '../../hooks/useFirestoreData';
import { collection, getDocs, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { safeToDate } from '../../lib/firestore';
import { Settings as SettingsPage } from '../Settings';
import { Resources as ResourcesPage } from '../Resources';
import { StudentBillingView } from '../StudentBillingView';
import { Notifications as NotificationsPage } from '../Notifications';

interface StudentDashboardProps {
  user: User;
  onLogout?: () => void;
}

export function StudentDashboard({ user, onLogout }: StudentDashboardProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [schedulesLoading, setSchedulesLoading] = useState(true);
  const [billingAccount, setBillingAccount] = useState<StudentAccount | null>(null);
  const [billingLoading, setBillingLoading] = useState(true);
  const [classrooms, setClassrooms] = useState<any[]>([]);
  
  // Fetch real-time data from Firebase
  const { grades, loading: gradesLoading } = useStudentGrades(user.id);
  const { attendance, loading: attendanceLoading } = useStudentAttendance(user.id);
  const { payments, loading: paymentsLoading } = useStudentPayments(user.id);
  const { announcements, loading: announcementsLoading } = useAnnouncements('student');

  // Fetch student billing account
  React.useEffect(() => {
    const accountQuery = query(
      collection(db, 'student_accounts'),
      where('studentId', '==', user.id)
    );

    const unsubscribe = onSnapshot(accountQuery, (snapshot) => {
      if (!snapshot.empty) {
        const doc = snapshot.docs[0];
        const data = doc.data();
        setBillingAccount({
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as StudentAccount);
      } else {
        setBillingAccount(null);
      }
      setBillingLoading(false);
    });

    return () => unsubscribe();
  }, [user.id]);

  // Fetch student schedules
  React.useEffect(() => {
    const fetchSchedules = async () => {
      try {
        setSchedulesLoading(true);
        const schedulesSnapshot = await getDocs(collection(db, 'schedules'));
        const studentSchedules = schedulesSnapshot.docs
          .map(doc => ({
            id: doc.id,
            ...doc.data(),
            createdAt: safeToDate(doc.data().createdAt) || new Date(),
            updatedAt: safeToDate(doc.data().updatedAt) || new Date(),
          }))
          .filter((schedule: any) => schedule.studentIds?.includes(user.id)) as Schedule[];
        
        // Sort by day of week
        const dayOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        studentSchedules.sort((a, b) => {
          const dayComparison = dayOrder.indexOf(a.dayOfWeek) - dayOrder.indexOf(b.dayOfWeek);
          if (dayComparison !== 0) return dayComparison;
          return a.startTime.localeCompare(b.startTime);
        });
        
        setSchedules(studentSchedules);
      } catch (error) {
        console.error('Error fetching schedules:', error);
        toast.error('Failed to load schedules');
      } finally {
        setSchedulesLoading(false);
      }
    };

    fetchSchedules();
  }, [user.id]);

  // Calculate statistics
  const recentGrades = React.useMemo(() => {
    return grades.slice(0, 5).map(g => ({
      subject: g.subject || 'N/A',
      grade: g.finalGrade || g.score || 0,
      status: g.letterGrade || 'N/A'
    }));
  }, [grades]);

  const recentAttendance = React.useMemo(() => {
    return attendance.slice(0, 5).map(a => ({
      date: new Date(a.date).toLocaleDateString(),
      status: a.status,
      class: 'General'
    }));
  }, [attendance]);

  const pendingPayments = React.useMemo(() => {
    return payments.filter(p => p.status === 'pending' || p.status === 'overdue');
  }, [payments]);

  const totalPending = React.useMemo(() => {
    return pendingPayments.reduce((sum, p) => sum + p.amount, 0);
  }, [pendingPayments]);

  const attendanceRate = React.useMemo(() => {
    if (attendance.length === 0) return 0;
    const presentCount = attendance.filter(a => a.status === 'present').length;
    return Math.round((presentCount / attendance.length) * 100);
  }, [attendance]);

  const avgGrade = React.useMemo(() => {
    if (grades.length === 0) return 0;
    const sum = grades.reduce((acc, g) => acc + (g.finalGrade || g.score || 0), 0);
    return (sum / grades.length).toFixed(2);
  }, [grades]);

  // Check if student has made payment (partial or full)
  const hasPayment = React.useMemo(() => {
    if (!billingAccount) return false;
    const amountPaid = billingAccount.amountPaid || 0;
    return amountPaid > 0;
  }, [billingAccount]);

  const sidebarItems = [
    { label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, active: activeTab === 'dashboard', onClick: () => setActiveTab('dashboard') },
    { label: 'Schedule', icon: <Clock className="h-4 w-4" />, active: activeTab === 'schedule', onClick: () => setActiveTab('schedule') },
    { label: 'Grades', icon: <ClipboardCheck className="h-4 w-4" />, active: activeTab === 'grades', onClick: () => setActiveTab('grades') },
    { label: 'Attendance', icon: <CheckCircle className="h-4 w-4" />, active: activeTab === 'attendance', onClick: () => setActiveTab('attendance') },
    { label: 'Billing', icon: <DollarSign className="h-4 w-4" />, active: activeTab === 'billing', onClick: () => setActiveTab('billing') },
    { label: 'Notifications', icon: <Bell className="h-4 w-4" />, active: activeTab === 'notifications', onClick: () => setActiveTab('notifications') },
    { label: 'Resources', icon: <FileText className="h-4 w-4" />, active: activeTab === 'resources', onClick: () => setActiveTab('resources') },
    { label: 'Settings', icon: <Settings className="h-4 w-4" />, active: activeTab === 'settings', onClick: () => setActiveTab('settings') },
  ];

  const statsCards = [
    {
      title: 'Current GPA',
      value: avgGrade,
      description: 'Out of 100',
      icon: Award,
      color: 'text-green-600',
      bgColor: 'bg-green-50'
    },
    {
      title: 'Attendance Rate',
      value: `${attendanceRate}%`,
      description: 'This semester',
      icon: CheckCircle,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50'
    },
    {
      title: 'Enrolled Courses',
      value: schedules.length.toString(),
      description: 'Active courses',
      icon: BookOpen,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50'
    },
    {
      title: 'Account Balance',
      value: `₱${totalPending.toLocaleString()}`,
      description: 'Pending payments',
      icon: DollarSign,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50'
    }
  ];

  const content = (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-primary to-accent rounded-2xl p-8 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl mb-2">Student Dashboard</h1>
            <p className="text-green-100">Welcome back, {user.name}</p>
          </div>
          <div className="bg-white/20 p-4 rounded-xl backdrop-blur-sm">
            <GraduationCap className="h-10 w-10" />
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statsCards.map((stat) => (
          <Card key={stat.title} className="hover:shadow-lg transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              <div className={`${stat.bgColor} p-2 rounded-lg`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <p className="text-xs text-muted-foreground mt-1">{stat.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-5 lg:w-auto">
          <TabsTrigger value="dashboard">Overview</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="grades">Grades</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
        </TabsList>

        {/* Dashboard Tab */}
        <TabsContent value="dashboard" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Recent Grades</CardTitle>
                <CardDescription>Your latest academic performance</CardDescription>
              </CardHeader>
              <CardContent>
                {gradesLoading ? (
                  <p className="text-center text-muted-foreground py-8">Loading grades...</p>
                ) : recentGrades.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No grades available yet</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Subject</TableHead>
                        <TableHead>Score</TableHead>
                        <TableHead>Grade</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentGrades.map((grade, index) => (
                        <TableRow key={index}>
                          <TableCell className="font-medium">{grade.subject}</TableCell>
                          <TableCell>{grade.grade}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{grade.status}</Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Megaphone className="h-5 w-5 text-primary" />
                  Recent Announcements
                </CardTitle>
                <CardDescription>Latest updates, events, and important notices</CardDescription>
              </CardHeader>
              <CardContent>
                {announcementsLoading ? (
                  <p className="text-center text-muted-foreground py-8">Loading announcements...</p>
                ) : announcements.length === 0 ? (
                  <div className="text-center py-8">
                    <Megaphone className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-20" />
                    <p className="text-muted-foreground">No announcements yet</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {announcements.slice(0, 3).map((announcement) => {
                      const eventStart = announcement.eventStartDate?.toDate ? announcement.eventStartDate.toDate() : null;
                      const createdAt = announcement.createdAt?.toDate ? announcement.createdAt.toDate() : null;
                      
                      const getPriorityColor = (priority: string) => {
                        switch (priority) {
                          case 'high': return 'bg-red-600';
                          case 'medium': return 'bg-yellow-600';
                          case 'low': return 'bg-green-600';
                          default: return 'bg-gray-600';
                        }
                      };

                      return (
                        <div key={announcement.id} className="border-l-4 border-primary bg-muted/30 rounded-r-lg p-4">
                          <div className="flex items-start justify-between mb-2">
                            <h4 className="font-semibold">{announcement.title}</h4>
                            <Badge className={getPriorityColor(announcement.priority)}>
                              {announcement.priority}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mb-2">
                            {announcement.content.substring(0, 150)}{announcement.content.length > 150 ? '...' : ''}
                          </p>
                          {announcement.activityType && (
                            <div className="flex items-center gap-2 text-sm mb-1">
                              <Award className="h-3 w-3 text-primary" />
                              <span className="text-muted-foreground">{announcement.activityType}</span>
                            </div>
                          )}
                          {eventStart && (
                            <div className="flex items-center gap-2 text-sm mb-1">
                              <Calendar className="h-3 w-3 text-primary" />
                              <span className="text-muted-foreground">
                                {eventStart.toLocaleDateString('en-US', { 
                                  month: 'short', 
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </span>
                            </div>
                          )}
                          {createdAt && (
                            <p className="text-xs text-muted-foreground mt-2">
                              Posted {createdAt.toLocaleDateString()}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Schedule Tab */}
        <TabsContent value="schedule" className="space-y-4">
          {!hasPayment ? (
            <Card className="rounded-2xl border-2 border-orange-200">
              <CardHeader className="bg-gradient-to-r from-orange-50 to-yellow-50 rounded-t-2xl">
                <div className="flex items-center gap-3">
                  <div className="bg-orange-100 p-3 rounded-xl">
                    <Lock className="h-6 w-6 text-orange-600" />
                  </div>
                  <div>
                    <CardTitle className="text-2xl text-orange-900">Schedule Locked</CardTitle>
                    <CardDescription className="text-orange-700 mt-1">
                      Payment required to access your class schedule
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                <Alert className="border-orange-200 bg-orange-50 rounded-xl">
                  <AlertCircle className="h-5 w-5 text-orange-600" />
                  <AlertTitle className="text-orange-900">Payment Required</AlertTitle>
                  <AlertDescription className="text-orange-800 mt-2">
                    To access your class schedule, you need to make at least a partial payment for your tuition and fees. 
                    Please visit the <strong>Billing</strong> tab to view your billing details and complete your payment 
                    at the Business Office.
                  </AlertDescription>
                </Alert>

                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-xl border-2 border-blue-100">
                  <h3 className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
                    <BookOpen className="h-5 w-5" />
                    How to Access Your Schedule
                  </h3>
                  <ol className="space-y-3 text-blue-800">
                    <li className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-sm font-bold">1</span>
                      <span>Go to the <strong>Billing</strong> tab to view your total fees</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-sm font-bold">2</span>
                      <span>Visit the Business Office to make a payment (partial or full)</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-blue-200 rounded-full flex items-center justify-center text-sm font-bold">3</span>
                      <span>Once payment is processed, your schedule will be unlocked automatically</span>
                    </li>
                  </ol>
                </div>

                {billingAccount && (
                  <div className="flex items-center justify-between p-4 bg-muted rounded-xl">
                    <div>
                      <p className="text-sm text-muted-foreground">Current Balance</p>
                      <p className="text-2xl font-bold text-red-600">
                        ₱{billingAccount.balance.toLocaleString()}
                      </p>
                    </div>
                    <Button 
                      onClick={() => setActiveTab('billing')}
                      className="rounded-xl"
                    >
                      View Billing Details
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>My Class Schedule</CardTitle>
                    <CardDescription>Your weekly class schedule with teachers and rooms</CardDescription>
                  </div>
                  <Badge className="bg-green-100 text-green-800 border-green-200">
                    <CheckCircle className="h-3 w-3 mr-1" />
                    Access Granted
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                {schedulesLoading ? (
                  <p className="text-center text-muted-foreground py-8">Loading schedule...</p>
                ) : schedules.length === 0 ? (
                  <div className="text-center py-12">
                    <Clock className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                    <p className="text-muted-foreground mb-2">No schedule available</p>
                    <p className="text-sm text-muted-foreground">Your schedule will appear here once classes are assigned</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Group schedules by day */}
                    {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(day => {
                      // Handle both old format (string) and new format (array)
                      const daySchedules = schedules.filter(s => {
                        if (Array.isArray(s.dayOfWeek)) {
                          return s.dayOfWeek.includes(day);
                        }
                        return s.dayOfWeek === day;
                      });
                      
                      if (daySchedules.length === 0) return null;
                      
                      return (
                        <div key={day} className="space-y-3">
                          <h3 className="font-semibold text-lg text-primary">{day}</h3>
                          <div className="grid gap-3">
                            {daySchedules.map((schedule) => (
                              <div 
                                key={`${schedule.id}-${day}`} 
                                className="flex items-start gap-4 p-4 border rounded-lg hover:bg-gray-50 transition-colors"
                              >
                                <div className="flex-shrink-0 w-20 text-center">
                                  <div className="text-sm font-medium">{schedule.startTime}</div>
                                  <div className="text-xs text-muted-foreground">to</div>
                                  <div className="text-sm font-medium">{schedule.endTime}</div>
                                </div>
                                <div className="flex-1">
                                  <div className="flex items-start justify-between">
                                    <div>
                                      <h4 className="font-semibold">{schedule.courseName}</h4>
                                      <p className="text-sm text-muted-foreground font-mono">{schedule.courseCode}</p>
                                    </div>
                                    <Badge variant="outline">{schedule.room}</Badge>
                                  </div>
                                  <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                                    <GraduationCap className="h-4 w-4" />
                                    <span>{schedule.teacherName}</span>
                                  </div>
                                  <div className="mt-1 text-xs text-muted-foreground">
                                    {schedule.semester} • {schedule.academicYear}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Grades Tab */}
        <TabsContent value="grades" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>All Grades</CardTitle>
              <CardDescription>Complete grade history</CardDescription>
            </CardHeader>
            <CardContent>
              {gradesLoading ? (
                <p className="text-center text-muted-foreground py-8">Loading...</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Subject</TableHead>
                      <TableHead>Score</TableHead>
                      <TableHead>Letter Grade</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {grades.map((grade) => (
                      <TableRow key={grade.id}>
                        <TableCell className="font-medium">{grade.subject || 'N/A'}</TableCell>
                        <TableCell>{grade.finalGrade || grade.score || 'N/A'}</TableCell>
                        <TableCell>
                          <Badge>{grade.letterGrade || 'N/A'}</Badge>
                        </TableCell>
                        <TableCell>{new Date(grade.createdAt).toLocaleDateString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Attendance Tab */}
        <TabsContent value="attendance" className="space-y-4">
          {/* Attendance Statistics */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <CheckCircle className="h-8 w-8 text-green-600 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-green-600">
                    {attendance.filter(a => a.status === 'present').length}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">Present</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <Clock className="h-8 w-8 text-yellow-600 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-yellow-600">
                    {attendance.filter(a => a.status === 'late').length}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">Late</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <AlertCircle className="h-8 w-8 text-red-600 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-red-600">
                    {attendance.filter(a => a.status === 'absent').length}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">Absent</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <TrendingUp className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-blue-600">{attendanceRate}%</div>
                  <p className="text-sm text-muted-foreground mt-1">Attendance Rate</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="rounded-2xl">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Attendance Records</CardTitle>
                  <CardDescription>
                    RFID scan history
                  </CardDescription>
                </div>
                <ClipboardCheck className="h-8 w-8 text-primary" />
              </div>
            </CardHeader>
            <CardContent>
              {attendanceLoading ? (
                <div className="text-center py-12">
                  <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                  <p className="text-muted-foreground">Loading attendance...</p>
                </div>
              ) : attendance.length === 0 ? (
                <div className="text-center py-12">
                  <ClipboardCheck className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-20" />
                  <p className="text-muted-foreground">No attendance records yet</p>
                  <p className="text-sm text-muted-foreground mt-2">Records will appear when you scan your RFID</p>
                </div>
              ) : (
                <>
                  {/* Attendance Summary */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 p-4 bg-muted/30 rounded-xl">
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground">Total Scans</p>
                      <p className="text-2xl font-bold text-primary">{attendance.length}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground">Present</p>
                      <p className="text-2xl font-bold text-green-600">
                        {attendance.filter(a => a.status === 'present').length}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground">Late</p>
                      <p className="text-2xl font-bold text-yellow-600">
                        {attendance.filter(a => a.status === 'late').length}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground">Absent</p>
                      <p className="text-2xl font-bold text-red-600">
                        {attendance.filter(a => a.status === 'absent').length}
                      </p>
                    </div>
                  </div>

                  {/* Recent Attendance List */}
                  <div className="space-y-3">
                    <h4 className="font-semibold mb-3">Recent Attendance</h4>
                    {attendance.slice(0, 20).map((record) => {
                      const date = new Date(record.date);
                      return (
                        <div 
                          key={record.id}
                          className={`flex items-center justify-between p-4 border rounded-lg ${
                            record.status === 'present' 
                              ? 'bg-green-50 border-green-200' 
                              : record.status === 'late' 
                              ? 'bg-yellow-50 border-yellow-200' 
                              : 'bg-red-50 border-red-200'
                          }`}
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <p className="font-medium">{record.courseName || 'Course'}</p>
                              <Badge variant="outline" className="text-xs">
                                {record.courseCode || 'N/A'}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {date.toLocaleDateString('en-US', { 
                                weekday: 'long', 
                                year: 'numeric', 
                                month: 'long', 
                                day: 'numeric' 
                              })}
                            </p>
                          </div>
                          <div className="text-right">
                            <Badge 
                              className={
                                record.status === 'present' 
                                  ? 'bg-green-600' 
                                  : record.status === 'late' 
                                  ? 'bg-yellow-600' 
                                  : 'bg-red-600'
                              }
                            >
                              {record.status === 'present' && <CheckCircle className="h-3 w-3 mr-1" />}
                              {record.status === 'late' && <Clock className="h-3 w-3 mr-1" />}
                              {record.status === 'absent' && <AlertCircle className="h-3 w-3 mr-1" />}
                              {record.status.toUpperCase()}
                            </Badge>
                            {record.scanTime && (
                              <p className="text-xs text-muted-foreground mt-1">
                                Scanned: {new Date(record.scanTime).toLocaleTimeString()}
                              </p>
                            )}
                            {record.minutesLate !== undefined && record.minutesLate > 0 && (
                              <p className="text-xs text-muted-foreground">
                                +{record.minutesLate} min late
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Grace Period Info */}
                  <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5" />
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-2">Grace Period Policy</h4>
                        <ul className="text-sm text-blue-900 space-y-1">
                          <li>✓ <strong>On-time:</strong> Scanned within 15 minutes after class start</li>
                          <li>⚠ <strong>Late:</strong> Scanned 15-30 minutes after class start</li>
                          <li>✗ <strong>Absent:</strong> Scanned more than 30 minutes late or no scan</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Billing Tab */}
        <TabsContent value="billing" className="space-y-4">
          <StudentBillingView studentId={user.id} />
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="space-y-4">
          <NotificationsPage user={user} />
        </TabsContent>

        {/* Resources Tab */}
        <TabsContent value="resources" className="space-y-4">
          <ResourcesPage user={user} />
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings" className="space-y-4">
          <SettingsPage user={user} />
        </TabsContent>
      </Tabs>
    </div>
  );

  return <DashboardLayout user={user} onLogout={onLogout || (() => {})} sidebarItems={sidebarItems}>{content}</DashboardLayout>;
}