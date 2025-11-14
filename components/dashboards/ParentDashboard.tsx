import React, { useState } from 'react';
import { DashboardLayout } from '../DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Alert, AlertDescription } from '../ui/alert';
import { 
  Users, 
  GraduationCap, 
  ClipboardCheck, 
  DollarSign, 
  Megaphone,
  Award,
  Calendar,
  UserCheck,
  AlertCircle,
  TrendingUp,
  BookOpen,
  LayoutDashboard,
  Settings,
  FileText,
  CheckCircle,
  Clock
} from 'lucide-react';
import { User, StudentData, Grade } from '../../lib/types';
import { motion } from 'motion/react';
import { collection, query, where, onSnapshot, getDoc, doc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { StudentBillingView } from '../StudentBillingView';
import { Settings as SettingsPage } from '../Settings';
import { Resources as ResourcesPage } from '../Resources';

interface ParentDashboardProps {
  user: User;
  onLogout?: () => void;
}

export function ParentDashboard({ user, onLogout }: ParentDashboardProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [children, setChildren] = useState<StudentData[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [loadingGrades, setLoadingGrades] = useState(false);
  const [parentData, setParentData] = useState<any>(null);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(true);

  // Fetch parent data to check approval status
  React.useEffect(() => {
    const fetchParentData = async () => {
      const parentDoc = await getDoc(doc(db, 'parents', user.id));
      if (parentDoc.exists()) {
        setParentData({ id: parentDoc.id, ...parentDoc.data() });
      }
      setLoading(false);
    };
    fetchParentData();
  }, [user.id]);

  // Show pending approval message if parent is not approved
  if (!loading && parentData && parentData.status !== 'approved') {
    return (
      <DashboardLayout user={user} onLogout={onLogout}>
        <div className="max-w-4xl mx-auto p-8">
          <Card className="rounded-2xl border-2">
            <CardContent className="p-12">
              <div className="text-center">
                <div className="bg-yellow-100 p-6 rounded-full w-24 h-24 mx-auto mb-6 flex items-center justify-center">
                  <AlertCircle className="h-12 w-12 text-yellow-600" />
                </div>
                <h2 className="text-2xl font-bold mb-4">Account Pending Approval</h2>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Your parent account is currently pending approval by the Registrar. 
                  You will be able to access your children's information once your account is approved.
                </p>
                {parentData.status === 'rejected' && (
                  <Alert variant="destructive" className="max-w-md mx-auto">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      Your account has been rejected. Please contact the registrar for more information.
                    </AlertDescription>
                  </Alert>
                )}
                <div className="mt-8 text-sm text-muted-foreground">
                  <p>For inquiries, please contact the Registrar's Office</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  // Fetch children linked to this parent
  React.useEffect(() => {
    if (!user.parentOf || user.parentOf.length === 0) {
      setLoading(false);
      return;
    }

    const studentsQuery = query(
      collection(db, 'students'),
      where('__name__', 'in', user.parentOf)
    );

    const unsubscribe = onSnapshot(studentsQuery, (snapshot) => {
      const studentsData = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : (data.createdAt || new Date()),
          updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : (data.updatedAt || new Date()),
          dateOfBirth: data.dateOfBirth?.toDate ? data.dateOfBirth.toDate() : data.dateOfBirth,
          enrollmentDate: data.enrollmentDate?.toDate ? data.enrollmentDate.toDate() : data.enrollmentDate,
        } as StudentData;
      });
      setChildren(studentsData);
      if (studentsData.length > 0 && !selectedChildId) {
        setSelectedChildId(studentsData[0].userId);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user.parentOf, selectedChildId]);

  // Fetch grades for selected child
  React.useEffect(() => {
    if (!selectedChildId) {
      setGrades([]);
      return;
    }

    setLoadingGrades(true);
    const gradesQuery = query(
      collection(db, 'grades'),
      where('studentId', '==', selectedChildId)
    );

    const unsubscribe = onSnapshot(gradesQuery, (snapshot) => {
      const gradesData = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
          assessments: data.assessments?.map((a: any) => ({
            ...a,
            date: a.date?.toDate() || new Date()
          })) || []
        } as Grade;
      });
      setGrades(gradesData);
      setLoadingGrades(false);
    });

    return () => unsubscribe();
  }, [selectedChildId]);

  // Fetch attendance for selected child
  React.useEffect(() => {
    if (!selectedChildId) {
      setAttendance([]);
      return;
    }

    setLoadingAttendance(true);
    const attendanceQuery = query(
      collection(db, 'attendance'),
      where('studentId', '==', selectedChildId)
    );

    const unsubscribe = onSnapshot(attendanceQuery, async (snapshot) => {
      const attendanceData = await Promise.all(
        snapshot.docs.map(async (attendanceDoc) => {
          const data = attendanceDoc.data();
          
          // Fetch schedule details to get course info
          let courseInfo = { courseName: 'Unknown Course', courseCode: 'N/A' };
          if (data.scheduleId) {
            try {
              const scheduleDoc = await getDoc(doc(db, 'schedules', data.scheduleId));
              if (scheduleDoc.exists()) {
                const scheduleData = scheduleDoc.data();
                courseInfo = {
                  courseName: scheduleData.courseName || 'Unknown Course',
                  courseCode: scheduleData.courseCode || 'N/A'
                };
              }
            } catch (error) {
              console.error('Error fetching schedule:', error);
            }
          }
          
          return {
            id: attendanceDoc.id,
            ...data,
            ...courseInfo,
            date: data.date?.toDate ? data.date.toDate() : new Date(data.date),
            scanTime: data.scanTime?.toDate ? data.scanTime.toDate() : (data.scanTime ? new Date(data.scanTime) : null)
          };
        })
      );
      
      // Sort by date descending (most recent first)
      attendanceData.sort((a, b) => b.date.getTime() - a.date.getTime());
      
      setAttendance(attendanceData);
      setLoadingAttendance(false);
    });

    return () => unsubscribe();
  }, [selectedChildId]);

  // Fetch announcements
  React.useEffect(() => {
    const announcementsQuery = query(
      collection(db, 'announcements'),
      where('audience', 'array-contains', 'parents')
    );

    const unsubscribe = onSnapshot(announcementsQuery, (snapshot) => {
      const announcementsData = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate() || new Date(),
          eventStartDate: data.eventStartDate?.toDate() || null,
          eventEndDate: data.eventEndDate?.toDate() || null
        };
      });
      setAnnouncements(announcementsData);
      setAnnouncementsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const sidebarItems = [
    { label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, active: activeTab === 'dashboard', onClick: () => setActiveTab('dashboard') },
    { label: 'Children', icon: <Users className="h-4 w-4" />, active: activeTab === 'children', onClick: () => setActiveTab('children') },
    { label: 'Billing', icon: <DollarSign className="h-4 w-4" />, active: activeTab === 'billing', onClick: () => setActiveTab('billing') },
    { label: 'Resources', icon: <FileText className="h-4 w-4" />, active: activeTab === 'resources', onClick: () => setActiveTab('resources') },
    { label: 'Settings', icon: <Settings className="h-4 w-4" />, active: activeTab === 'settings', onClick: () => setActiveTab('settings') },
  ];



  const statsCards = React.useMemo(() => [
    {
      title: 'Children Enrolled',
      value: children.length.toString(),
      description: 'Active students',
      icon: Users,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50'
    },
    {
      title: 'Programs',
      value: [...new Set(children.map(c => c.program))].length.toString(),
      description: 'Different programs',
      icon: BookOpen,
      color: 'text-green-600',
      bgColor: 'bg-green-50'
    },
    {
      title: 'Active Students',
      value: children.filter(c => c.status === 'enrolled' || c.status === 'approved').length.toString(),
      description: 'Currently enrolled',
      icon: UserCheck,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50'
    },
    {
      title: 'Year Levels',
      value: [...new Set(children.map(c => c.yearLevel))].length.toString(),
      description: 'Different levels',
      icon: GraduationCap,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50'
    }
  ], [children]);

  const content = (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-primary to-accent rounded-2xl p-8 text-white"
      >
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl mb-2">Parent Dashboard</h1>
            <p className="text-green-100">Welcome back, {user.name}</p>
          </div>
          <div className="bg-white/20 p-4 rounded-xl backdrop-blur-sm">
            <Users className="h-10 w-10" />
          </div>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statsCards.map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="hover:shadow-lg transition-shadow">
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
          </motion.div>
        ))}
      </div>

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-5 lg:w-auto">
          <TabsTrigger value="dashboard">Overview</TabsTrigger>
          <TabsTrigger value="children">Children</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="grades">Grades</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
        </TabsList>

        {/* Dashboard Tab */}
        <TabsContent value="dashboard" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Recent Grades</CardTitle>
                <CardDescription>Latest academic performance</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingGrades ? (
                  <div className="text-center py-8 text-muted-foreground">Loading grades...</div>
                ) : grades.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">No grades available yet</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Subject</TableHead>
                        <TableHead>Final Grade</TableHead>
                        <TableHead>Letter Grade</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {grades.slice(0, 5).map((grade) => (
                        <TableRow key={grade.id}>
                          <TableCell className="font-medium">{grade.subject || 'N/A'}</TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {grade.finalGrade ? grade.finalGrade.toFixed(2) : 'N/A'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={
                              grade.letterGrade === 'A' ? 'default' :
                              grade.letterGrade === 'B' ? 'secondary' :
                              'outline'
                            }>
                              {grade.letterGrade || 'N/A'}
                            </Badge>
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
                  Announcements
                </CardTitle>
                <CardDescription>School updates, events, and important notices</CardDescription>
              </CardHeader>
              <CardContent>
                {announcementsLoading ? (
                  <p className="text-center text-muted-foreground py-8">Loading announcements...</p>
                ) : announcements.length === 0 ? (
                  <div className="text-center py-8">
                    <Megaphone className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-20" />
                    <p className="text-muted-foreground">No announcements yet</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Check back later for updates
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {announcements.map((announcement) => {
                      const eventStart = announcement.eventStartDate?.toDate ? announcement.eventStartDate.toDate() : null;
                      const eventEnd = announcement.eventEndDate?.toDate ? announcement.eventEndDate.toDate() : null;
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
                        <motion.div
                          key={announcement.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="border-l-4 border-primary bg-muted/30 rounded-r-lg p-4 hover:bg-muted/50 transition-colors"
                        >
                          <div className="flex items-start justify-between mb-2">
                            <h4 className="font-semibold text-lg">{announcement.title}</h4>
                            <Badge className={getPriorityColor(announcement.priority)}>
                              {announcement.priority}
                            </Badge>
                          </div>
                          
                          <p className="text-sm text-muted-foreground mb-3">
                            {announcement.content}
                          </p>
                          
                          {announcement.activityType && (
                            <div className="flex items-center gap-2 text-sm mb-2">
                              <Award className="h-4 w-4 text-primary" />
                              <span className="font-medium">Activity:</span>
                              <span className="text-muted-foreground">{announcement.activityType}</span>
                            </div>
                          )}
                          
                          {eventStart && (
                            <div className="flex items-center gap-2 text-sm mb-2">
                              <Calendar className="h-4 w-4 text-primary" />
                              <span className="font-medium">Starts:</span>
                              <span className="text-muted-foreground">
                                {eventStart.toLocaleDateString('en-US', { 
                                  weekday: 'short',
                                  year: 'numeric', 
                                  month: 'short', 
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </span>
                            </div>
                          )}
                          
                          {eventEnd && (
                            <div className="flex items-center gap-2 text-sm mb-2">
                              <Clock className="h-4 w-4 text-primary" />
                              <span className="font-medium">Ends:</span>
                              <span className="text-muted-foreground">
                                {eventEnd.toLocaleDateString('en-US', { 
                                  weekday: 'short',
                                  year: 'numeric', 
                                  month: 'short', 
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </span>
                            </div>
                          )}
                          
                          <div className="flex items-center justify-between mt-3 pt-3 border-t">
                            <p className="text-xs text-muted-foreground">
                              Posted by {announcement.authorName}
                            </p>
                            {createdAt && (
                              <p className="text-xs text-muted-foreground">
                                {createdAt.toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric'
                                })}
                              </p>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Children Tab */}
        <TabsContent value="children" className="space-y-4">
          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle>My Children</CardTitle>
              <CardDescription>Overview of enrolled children and their academic details</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">Loading children...</div>
              ) : children.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-20" />
                  <p className="text-muted-foreground">No children linked to this account</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {children.map((child) => (
                    <Card key={child.id} className="border-2">
                      <CardContent className="pt-6">
                        <div className="flex items-start justify-between mb-4">
                          <div>
                            <h3 className="font-semibold text-lg">{child.firstName} {child.lastName}</h3>
                            <p className="text-sm text-muted-foreground">{child.studentNumber}</p>
                          </div>
                          <Badge variant={
                            child.status === 'enrolled' ? 'default' : 
                            child.status === 'approved' ? 'secondary' : 
                            'outline'
                          } className="capitalize">
                            {child.status}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                          <div>
                            <p className="text-xs text-muted-foreground">Program</p>
                            <p className="text-sm font-medium">{child.program}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Year Level</p>
                            <p className="text-sm font-medium">{child.yearLevel}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Academic Year</p>
                            <p className="text-sm font-medium">{child.academicYear}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Grade Level</p>
                            <p className="text-sm font-medium">{child.gradeLevel}</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => {
                              setSelectedChildId(child.userId);
                              setActiveTab('billing');
                            }}
                          >
                            View Billing
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => {
                              setSelectedChildId(child.userId);
                              setActiveTab('grades');
                            }}
                          >
                            <Award className="h-4 w-4 mr-1" />
                            View Grades
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Attendance Tab */}
        <TabsContent value="attendance" className="space-y-4">
          {children.length === 0 ? (
            <Card className="rounded-2xl">
              <CardContent className="p-8">
                <div className="text-center">
                  <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No children linked to view attendance</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Child Selector */}
              {children.length > 1 && (
                <Card className="rounded-2xl">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <span className="text-sm font-medium">Select Child:</span>
                      <div className="flex gap-2 flex-wrap">
                        {children.map((child) => (
                          <Button
                            key={child.id}
                            size="sm"
                            variant={selectedChildId === child.userId ? 'default' : 'outline'}
                            onClick={() => setSelectedChildId(child.userId)}
                            className="rounded-xl"
                          >
                            {child.firstName} {child.lastName}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Attendance Records */}
              <Card className="rounded-2xl">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Attendance Records</CardTitle>
                      <CardDescription>
                        RFID scan history for {children.find(c => c.userId === selectedChildId)?.firstName} {children.find(c => c.userId === selectedChildId)?.lastName}
                      </CardDescription>
                    </div>
                    <ClipboardCheck className="h-8 w-8 text-primary" />
                  </div>
                </CardHeader>
                <CardContent>
                  {loadingAttendance ? (
                    <div className="text-center py-12">
                      <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                      <p className="text-muted-foreground">Loading attendance...</p>
                    </div>
                  ) : attendance.length === 0 ? (
                    <div className="text-center py-12">
                      <ClipboardCheck className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-20" />
                      <p className="text-muted-foreground">No attendance records yet</p>
                      <p className="text-sm text-muted-foreground mt-2">Records will appear when your child scans their RFID</p>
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
                        {attendance.slice(0, 20).map((record) => (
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
                                <p className="font-medium">{record.courseName}</p>
                                <Badge variant="outline" className="text-xs">
                                  {record.courseCode}
                                </Badge>
                              </div>
                              <p className="text-sm text-muted-foreground">
                                {record.date.toLocaleDateString('en-US', { 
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
                                  Scanned: {record.scanTime.toLocaleTimeString()}
                                </p>
                              )}
                              {record.minutesLate !== undefined && record.minutesLate > 0 && (
                                <p className="text-xs text-muted-foreground">
                                  +{record.minutesLate} min late
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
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
            </>
          )}
        </TabsContent>

        {/* Grades Tab */}
        <TabsContent value="grades" className="space-y-4">
          {children.length === 0 ? (
            <Card className="rounded-2xl">
              <CardContent className="p-8">
                <div className="text-center">
                  <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No children linked to view grades</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Child Selector */}
              {children.length > 1 && (
                <Card className="rounded-2xl">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <span className="text-sm font-medium">Select Child:</span>
                      <div className="flex gap-2 flex-wrap">
                        {children.map((child) => (
                          <Button
                            key={child.id}
                            size="sm"
                            variant={selectedChildId === child.userId ? 'default' : 'outline'}
                            onClick={() => setSelectedChildId(child.userId)}
                            className="rounded-xl"
                          >
                            {child.firstName} {child.lastName}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Grades Display */}
              <Card className="rounded-2xl">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Academic Performance</CardTitle>
                      <CardDescription>
                        Grades for {children.find(c => c.userId === selectedChildId)?.firstName} {children.find(c => c.userId === selectedChildId)?.lastName}
                      </CardDescription>
                    </div>
                    <Award className="h-8 w-8 text-primary" />
                  </div>
                </CardHeader>
                <CardContent>
                  {loadingGrades ? (
                    <div className="text-center py-12">
                      <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                      <p className="text-muted-foreground">Loading grades...</p>
                    </div>
                  ) : grades.length === 0 ? (
                    <div className="text-center py-12">
                      <BookOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-20" />
                      <p className="text-muted-foreground">No grades available yet</p>
                      <p className="text-sm text-muted-foreground mt-2">Grades will appear here once teachers have entered them</p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {/* Summary Stats */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-muted/30 rounded-xl">
                        <div className="text-center">
                          <p className="text-sm text-muted-foreground">Total Subjects</p>
                          <p className="text-2xl font-bold text-primary">{grades.length}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-sm text-muted-foreground">Average Grade</p>
                          <p className="text-2xl font-bold text-green-600">
                            {grades.filter(g => g.finalGrade).length > 0
                              ? (grades.reduce((sum, g) => sum + (g.finalGrade || 0), 0) / grades.filter(g => g.finalGrade).length).toFixed(2)
                              : 'N/A'}
                          </p>
                        </div>
                        <div className="text-center">
                          <p className="text-sm text-muted-foreground">Graded Subjects</p>
                          <p className="text-2xl font-bold text-blue-600">
                            {grades.filter(g => g.finalGrade).length}/{grades.length}
                          </p>
                        </div>
                      </div>

                      {/* Detailed Grades Table */}
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Subject</TableHead>
                            <TableHead>Grading Period</TableHead>
                            <TableHead className="text-center">Assignments</TableHead>
                            <TableHead className="text-center">Final Grade</TableHead>
                            <TableHead className="text-center">Letter Grade</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {grades.map((grade) => (
                            <TableRow key={grade.id}>
                              <TableCell className="font-medium">
                                {grade.subject || grade.assignmentName || 'N/A'}
                              </TableCell>
                              <TableCell>
                                <Badge variant="outline" className="capitalize">
                                  {grade.gradingPeriod || 'N/A'}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-center">
                                {grade.assignments && grade.assignments.length > 0 ? (
                                  <div className="flex flex-col gap-1">
                                    {grade.assignments.slice(0, 3).map((assignment, idx) => (
                                      <div key={idx} className="text-xs">
                                        {assignment.name}: {assignment.score}/{assignment.maxScore}
                                      </div>
                                    ))}
                                    {grade.assignments.length > 3 && (
                                      <span className="text-xs text-muted-foreground">
                                        +{grade.assignments.length - 3} more
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-sm text-muted-foreground">-</span>
                                )}
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge 
                                  variant="outline"
                                  className={
                                    grade.finalGrade && grade.finalGrade >= 90 ? 'bg-green-100 border-green-300 text-green-800' :
                                    grade.finalGrade && grade.finalGrade >= 80 ? 'bg-blue-100 border-blue-300 text-blue-800' :
                                    grade.finalGrade && grade.finalGrade >= 70 ? 'bg-yellow-100 border-yellow-300 text-yellow-800' :
                                    'bg-red-100 border-red-300 text-red-800'
                                  }
                                >
                                  {grade.finalGrade ? grade.finalGrade.toFixed(2) : 'Pending'}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge 
                                  variant={
                                    grade.letterGrade === 'A' ? 'default' :
                                    grade.letterGrade === 'B' ? 'secondary' :
                                    'outline'
                                  }
                                >
                                  {grade.letterGrade || 'N/A'}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* Billing Tab */}
        <TabsContent value="billing" className="space-y-4">
          {children.length === 0 ? (
            <Card className="rounded-2xl">
              <CardContent className="p-8">
                <div className="text-center">
                  <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No children linked to view billing information</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Child Selector */}
              {children.length > 1 && (
                <Card className="rounded-2xl">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <span className="text-sm font-medium">Select Child:</span>
                      <div className="flex gap-2 flex-wrap">
                        {children.map((child) => (
                          <Button
                            key={child.id}
                            size="sm"
                            variant={selectedChildId === child.userId ? 'default' : 'outline'}
                            onClick={() => setSelectedChildId(child.userId)}
                            className="rounded-xl"
                          >
                            {child.firstName} {child.lastName}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Payment Requirement Notice */}
              <Alert className="rounded-2xl border-2 border-blue-200 bg-blue-50">
                <AlertCircle className="h-5 w-5 text-blue-600" />
                <AlertDescription className="text-blue-900">
                  <strong>Important:</strong> Students must make at least a partial payment to access their class schedules. 
                  Please ensure payment is processed at the Business Office to unlock schedule access for your child.
                </AlertDescription>
              </Alert>

              {/* Billing Details */}
              {selectedChildId && <StudentBillingView studentId={selectedChildId} isParentView={true} />}
            </>
          )}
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