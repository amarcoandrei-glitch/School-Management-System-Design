import React, { useState } from 'react';
import { DashboardLayout } from '../DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Label } from '../ui/label';
import { 
  LayoutDashboard, 
  BookOpen, 
  ClipboardCheck, 
  GraduationCap, 
  Megaphone, 
  BarChart3,
  Users,
  CheckCircle,
  Clock,
  UserCheck,
  Award,
  Calendar,
  User as UserIcon,
  Settings,
  FileText,
  Plus,
  Trash2,
  Save,
  AlertCircle
} from 'lucide-react';
import { User, Schedule, StudentData, Attendance, Grade } from '../../lib/types';
import { toast } from 'sonner@2.0.3';
import { useClassrooms, useAnnouncements } from '../../hooks/useFirestoreData';
import { collection, getDocs, query, where, addDoc, updateDoc, doc, Timestamp, deleteDoc, onSnapshot, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { safeToDate } from '../../lib/firestore';
import { createGradeNotification } from '../../lib/createNotification';
import { Settings as SettingsPage } from '../Settings';
import { Resources as ResourcesPage } from '../Resources';
import { Alert, AlertDescription } from '../ui/alert';

interface TeacherDashboardProps {
  user: User;
  onLogout?: () => void;
}

export function TeacherDashboard({ user, onLogout }: TeacherDashboardProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [schedulesLoading, setSchedulesLoading] = useState(true);
  const [selectedSchedule, setSelectedSchedule] = useState<Schedule | null>(null);
  
  // Attendance state
  const [attendanceDate, setAttendanceDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [attendanceRecords, setAttendanceRecords] = useState<Attendance[]>([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [students, setStudents] = useState<StudentData[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  
  // Grades state
  const [grades, setGrades] = useState<Grade[]>([]);
  const [gradesLoading, setGradesLoading] = useState(false);
  const [selectedGradingPeriod, setSelectedGradingPeriod] = useState('Midterm');
  const [editingGrade, setEditingGrade] = useState<string | null>(null);
  const [gradeInput, setGradeInput] = useState<{ [key: string]: string }>({});
  
  // Fetch real-time data from Firebase
  const { classrooms, loading: classroomsLoading } = useClassrooms(user.id);
  const { announcements, loading: announcementsLoading } = useAnnouncements('teacher');

  // Fetch teacher schedules
  React.useEffect(() => {
    const fetchSchedules = async () => {
      try {
        setSchedulesLoading(true);
        const schedulesSnapshot = await getDocs(
          query(collection(db, 'schedules'), where('teacherId', '==', user.id))
        );
        const teacherSchedules = schedulesSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          createdAt: safeToDate(doc.data().createdAt) || new Date(),
          updatedAt: safeToDate(doc.data().updatedAt) || new Date(),
        })) as Schedule[];
        
        // Sort by day of week
        const dayOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        teacherSchedules.sort((a, b) => {
          const aDayOfWeek = Array.isArray(a.dayOfWeek) ? a.dayOfWeek[0] : a.dayOfWeek;
          const bDayOfWeek = Array.isArray(b.dayOfWeek) ? b.dayOfWeek[0] : b.dayOfWeek;
          const dayComparison = dayOrder.indexOf(aDayOfWeek) - dayOrder.indexOf(bDayOfWeek);
          if (dayComparison !== 0) return dayComparison;
          return a.startTime.localeCompare(b.startTime);
        });
        
        setSchedules(teacherSchedules);
      } catch (error) {
        console.error('Error fetching schedules:', error);
        toast.error('Failed to load schedules');
      } finally {
        setSchedulesLoading(false);
      }
    };

    fetchSchedules();
  }, [user.id]);

  // Fetch students when a schedule is selected
  React.useEffect(() => {
    const fetchStudents = async () => {
      if (!selectedSchedule || selectedSchedule.studentIds.length === 0) {
        setStudents([]);
        return;
      }

      try {
        setStudentsLoading(true);
        const studentsSnapshot = await getDocs(collection(db, 'students'));
        const allStudents = studentsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          createdAt: safeToDate(doc.data().createdAt) || new Date(),
          updatedAt: safeToDate(doc.data().updatedAt) || new Date(),
          enrollmentDate: safeToDate(doc.data().enrollmentDate),
          dateOfBirth: safeToDate(doc.data().dateOfBirth),
        })) as StudentData[];

        // Filter students enrolled in this schedule
        const enrolledStudents = allStudents.filter(s => 
          selectedSchedule.studentIds.includes(s.id)
        );

        setStudents(enrolledStudents);
      } catch (error) {
        console.error('Error fetching students:', error);
        toast.error('Failed to load students');
      } finally {
        setStudentsLoading(false);
      }
    };

    fetchStudents();
  }, [selectedSchedule]);

  // Fetch attendance for selected schedule with real-time listener
  React.useEffect(() => {
    if (!selectedSchedule) {
      setAttendanceRecords([]);
      return;
    }

    setAttendanceLoading(true);
    const attendanceQuery = query(
      collection(db, 'attendance'),
      where('scheduleId', '==', selectedSchedule.id)
    );

    const unsubscribe = onSnapshot(attendanceQuery, async (snapshot) => {
      const attendanceData = snapshot.docs.map((attendanceDoc) => {
        const data = attendanceDoc.data();
        
        return {
          id: attendanceDoc.id,
          ...data,
          date: data.date?.toDate ? data.date.toDate() : new Date(data.date),
          scanTime: data.scanTime?.toDate ? data.scanTime.toDate() : (data.scanTime ? new Date(data.scanTime) : null)
        };
      });
      
      // Sort by date descending (most recent first)
      attendanceData.sort((a, b) => b.date.getTime() - a.date.getTime());
      
      setAttendanceRecords(attendanceData);
      setAttendanceLoading(false);
    });

    return () => unsubscribe();
  }, [selectedSchedule]);

  // Fetch grades for selected schedule
  const fetchGrades = async () => {
    if (!selectedSchedule) {
      toast.error('Please select a class first');
      return;
    }

    try {
      setGradesLoading(true);
      const gradesSnapshot = await getDocs(
        query(
          collection(db, 'grades'),
          where('classroomId', '==', selectedSchedule.id),
          where('gradingPeriod', '==', selectedGradingPeriod)
        )
      );

      const records = gradesSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: safeToDate(doc.data().createdAt) || new Date(),
        updatedAt: safeToDate(doc.data().updatedAt) || new Date(),
      })) as Grade[];

      setGrades(records);
    } catch (error) {
      console.error('Error fetching grades:', error);
      toast.error('Failed to load grades');
    } finally {
      setGradesLoading(false);
    }
  };

  // Save or update grade
  const saveGrade = async (studentId: string, finalGrade: number, letterGrade: string) => {
    if (!selectedSchedule) return;

    try {
      const existingGrade = grades.find(g => g.studentId === studentId);

      if (existingGrade) {
        // Update existing grade
        await updateDoc(doc(db, 'grades', existingGrade.id), {
          finalGrade,
          letterGrade,
          updatedAt: new Date(),
        });
        toast.success('Grade updated');
      } else {
        // Create new grade
        await addDoc(collection(db, 'grades'), {
          studentId,
          classroomId: selectedSchedule.id,
          teacherId: user.id,
          subject: selectedSchedule.courseName,
          finalGrade,
          letterGrade,
          gradingPeriod: selectedGradingPeriod,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        toast.success('Grade saved');
      }

      // Send grade notification to student
      try {
        // Get student's userId from the students collection
        const studentsQuery = query(collection(db, 'students'), where('id', '==', studentId));
        const studentsSnapshot = await getDocs(studentsQuery);
        
        if (!studentsSnapshot.empty) {
          const studentData = studentsSnapshot.docs[0].data();
          const studentUserId = studentData.userId;
          
          if (studentUserId) {
            await createGradeNotification(
              studentUserId,
              selectedSchedule.courseName || 'Course',
              selectedSchedule.id,
              letterGrade,
              finalGrade,
              selectedGradingPeriod
            );
            console.log(`✅ Grade notification sent to student ${studentUserId}`);
          }
        }
      } catch (notifError) {
        console.error('Error sending grade notification:', notifError);
        // Don't fail the grade saving if notification fails
      }

      // Refresh grades
      fetchGrades();
      setEditingGrade(null);
    } catch (error) {
      console.error('Error saving grade:', error);
      toast.error('Failed to save grade');
    }
  };

  // Calculate letter grade from numeric grade
  const calculateLetterGrade = (numericGrade: number): string => {
    if (numericGrade >= 90) return 'A';
    if (numericGrade >= 85) return 'B+';
    if (numericGrade >= 80) return 'B';
    if (numericGrade >= 75) return 'C';
    if (numericGrade >= 70) return 'D';
    return 'F';
  };

  // Load grades when schedule or grading period changes
  React.useEffect(() => {
    if (selectedSchedule && activeTab === 'grades') {
      fetchGrades();
    }
  }, [selectedSchedule, selectedGradingPeriod, activeTab]);

  // Map real Firebase classrooms to UI format
  const myClasses = React.useMemo(() => {
    return classrooms.map(c => ({
      id: c.id,
      name: c.name || 'Unnamed Class',
      subject: c.subject || 'N/A',
      students: c.studentIds?.length || 0,
      schedule: typeof c.schedule === 'string' ? c.schedule : 'See details'
    }));
  }, [classrooms]);

  const totalStudents = React.useMemo(() => {
    return classrooms.reduce((sum, c) => sum + (c.studentIds?.length || 0), 0);
  }, [classrooms]);

  const sidebarItems = [
    { label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, active: activeTab === 'dashboard', onClick: () => setActiveTab('dashboard') },
    { label: 'My Schedule', icon: <Calendar className="h-4 w-4" />, active: activeTab === 'schedule', onClick: () => setActiveTab('schedule') },
    { label: 'My Classes', icon: <GraduationCap className="h-4 w-4" />, active: activeTab === 'classes', onClick: () => setActiveTab('classes') },
    { label: 'Grades', icon: <ClipboardCheck className="h-4 w-4" />, active: activeTab === 'grades', onClick: () => setActiveTab('grades') },
    { label: 'Attendance', icon: <UserIcon className="h-4 w-4" />, active: activeTab === 'attendance', onClick: () => setActiveTab('attendance') },
    { label: 'Resources', icon: <FileText className="h-4 w-4" />, active: activeTab === 'resources', onClick: () => setActiveTab('resources') },
    { label: 'Settings', icon: <Settings className="h-4 w-4" />, active: activeTab === 'settings', onClick: () => setActiveTab('settings') },
  ];

  const statsCards = [
    {
      title: 'My Classes',
      value: classrooms.length.toString(),
      description: 'Active classes this semester',
      icon: Users,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50'
    },
    {
      title: 'Total Students',
      value: totalStudents.toString(),
      description: 'Students across all classes',
      icon: BookOpen,
      color: 'text-green-600',
      bgColor: 'bg-green-50'
    },
    {
      title: 'Pending Grades',
      value: '0',
      description: 'Assignments to grade',
      icon: Award,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50'
    },
    {
      title: 'Attendance Rate',
      value: '94%',
      description: 'Overall class attendance',
      icon: UserCheck,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50'
    }
  ];

  const content = (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-primary to-accent rounded-2xl p-8 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl mb-2">Teacher Dashboard</h1>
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
          <TabsTrigger value="schedule">My Schedule</TabsTrigger>
          <TabsTrigger value="classes">My Classes</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="grades">Grades</TabsTrigger>
        </TabsList>

        {/* Dashboard Tab */}
        <TabsContent value="dashboard" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>My Classes</CardTitle>
                <CardDescription>Your teaching schedule</CardDescription>
              </CardHeader>
              <CardContent>
                {classroomsLoading ? (
                  <p className="text-center text-muted-foreground py-8">Loading classes...</p>
                ) : myClasses.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No classes assigned yet</p>
                ) : (
                  <div className="space-y-3">
                    {myClasses.slice(0, 5).map((classroom) => (
                      <div key={classroom.id} className="border rounded-lg p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="font-semibold">{classroom.name}</h4>
                            <p className="text-sm text-muted-foreground">{classroom.subject}</p>
                          </div>
                          <Badge variant="outline">{classroom.students} students</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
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
                  <p className="text-center text-muted-foreground py-8">Loading...</p>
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
          <Card>
            <CardHeader>
              <CardTitle>My Teaching Schedule</CardTitle>
              <CardDescription>Your weekly class schedule with assigned students and rooms</CardDescription>
            </CardHeader>
            <CardContent>
              {schedulesLoading ? (
                <p className="text-center text-muted-foreground py-8">Loading schedule...</p>
              ) : schedules.length === 0 ? (
                <div className="text-center py-12">
                  <Calendar className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground mb-2">No teaching schedule available</p>
                  <p className="text-sm text-muted-foreground">Your schedule will appear here once classes are assigned</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Group schedules by day */}
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(day => {
                    const daySchedules = schedules.filter(s => {
                      const days = Array.isArray(s.dayOfWeek) ? s.dayOfWeek : [s.dayOfWeek];
                      return days.includes(day);
                    });
                    if (daySchedules.length === 0) return null;
                    
                    return (
                      <div key={day} className="space-y-3">
                        <h3 className="font-semibold text-lg text-primary">{day}</h3>
                        <div className="grid gap-3">
                          {daySchedules.map((schedule) => {
                            const isSelected = selectedSchedule?.id === schedule.id;
                            const days = Array.isArray(schedule.dayOfWeek) ? schedule.dayOfWeek : [schedule.dayOfWeek];
                            
                            return (
                              <div 
                                key={schedule.id} 
                                className={`flex items-start gap-4 p-4 border rounded-lg cursor-pointer transition-all ${
                                  isSelected ? 'bg-primary/5 border-primary' : 'hover:bg-gray-50'
                                }`}
                                onClick={() => setSelectedSchedule(schedule)}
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
                                  {days.length > 1 && (
                                    <div className="mt-1 flex flex-wrap gap-1">
                                      {days.map(d => (
                                        <Badge key={d} variant="secondary" className="text-xs">
                                          {d.substring(0, 3)}
                                        </Badge>
                                      ))}
                                    </div>
                                  )}
                                  <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                                    <Users className="h-4 w-4" />
                                    <span>{schedule.studentIds.length} students enrolled</span>
                                  </div>
                                  <div className="mt-1 text-xs text-muted-foreground">
                                    {schedule.semester} • {schedule.academicYear}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Classes Tab */}
        <TabsContent value="classes" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>My Classes</CardTitle>
              <CardDescription>All your teaching assignments for this semester</CardDescription>
            </CardHeader>
            <CardContent>
              {schedulesLoading ? (
                <p className="text-center text-muted-foreground py-8">Loading...</p>
              ) : schedules.length === 0 ? (
                <div className="text-center py-12">
                  <GraduationCap className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground mb-2">No classes assigned yet</p>
                  <p className="text-sm text-muted-foreground">Your teaching assignments will appear here</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Group by unique course */}
                  {Array.from(new Set(schedules.map(s => s.courseId))).map(courseId => {
                    const courseSchedules = schedules.filter(s => s.courseId === courseId);
                    const firstSchedule = courseSchedules[0];
                    const totalStudents = new Set(courseSchedules.flatMap(s => s.studentIds)).size;
                    
                    // Collect all unique days
                    const allDays = Array.from(new Set(
                      courseSchedules.flatMap(s => 
                        Array.isArray(s.dayOfWeek) ? s.dayOfWeek : [s.dayOfWeek]
                      )
                    ));
                    
                    const isSelected = selectedSchedule?.courseId === courseId;
                    
                    return (
                      <Card 
                        key={courseId} 
                        className={`cursor-pointer transition-all ${
                          isSelected ? 'border-primary shadow-md' : 'hover:shadow-md'
                        }`}
                        onClick={() => setSelectedSchedule(firstSchedule)}
                      >
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-start gap-3">
                                <div className="bg-primary/10 p-3 rounded-lg">
                                  <BookOpen className="h-6 w-6 text-primary" />
                                </div>
                                <div className="flex-1">
                                  <h3 className="font-semibold text-lg">{firstSchedule.courseName}</h3>
                                  <p className="text-sm text-muted-foreground font-mono">{firstSchedule.courseCode}</p>
                                  
                                  <div className="mt-3 space-y-2">
                                    <div className="flex items-center gap-2 text-sm">
                                      <Calendar className="h-4 w-4 text-muted-foreground" />
                                      <span className="text-muted-foreground">
                                        {allDays.join(', ')}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 text-sm">
                                      <Clock className="h-4 w-4 text-muted-foreground" />
                                      <span className="text-muted-foreground">
                                        {firstSchedule.startTime} - {firstSchedule.endTime}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 text-sm">
                                      <Users className="h-4 w-4 text-muted-foreground" />
                                      <span className="text-muted-foreground">
                                        {totalStudents} students enrolled
                                      </span>
                                    </div>
                                  </div>
                                  
                                  <div className="mt-3 flex items-center gap-2">
                                    <Badge variant="outline">{firstSchedule.room}</Badge>
                                    <Badge variant="secondary">{firstSchedule.semester}</Badge>
                                  </div>
                                </div>
                              </div>
                            </div>
                            
                            <div className="flex flex-col gap-2">
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedSchedule(firstSchedule);
                                  setActiveTab('attendance');
                                }}
                              >
                                <UserCheck className="h-4 w-4 mr-1" />
                                Attendance
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedSchedule(firstSchedule);
                                  setActiveTab('grades');
                                }}
                              >
                                <ClipboardCheck className="h-4 w-4 mr-1" />
                                Grades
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
        </TabsContent>

        {/* Attendance Tab */}
        <TabsContent value="attendance" className="space-y-4">
          {!selectedSchedule ? (
            <Card>
              <CardContent className="py-12">
                <div className="text-center">
                  <UserCheck className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="font-semibold text-lg mb-2">No Class Selected</h3>
                  <p className="text-muted-foreground mb-4">
                    Please select a class from the Schedule or My Classes tab to manage attendance
                  </p>
                  <Button onClick={() => setActiveTab('classes')}>
                    View My Classes
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {/* Selected Class Info */}
              <Card className="border-primary">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="bg-primary/10 p-3 rounded-lg">
                        <BookOpen className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-semibold">{selectedSchedule.courseName}</h3>
                        <p className="text-sm text-muted-foreground">{selectedSchedule.courseCode}</p>
                      </div>
                    </div>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => setSelectedSchedule(null)}
                    >
                      Change Class
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Attendance Records */}
              <Card className="rounded-2xl">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Attendance Records</CardTitle>
                      <CardDescription>
                        RFID scan history for {selectedSchedule.courseName}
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
                  ) : attendanceRecords.length === 0 ? (
                    <div className="text-center py-12">
                      <ClipboardCheck className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-20" />
                      <p className="text-muted-foreground">No attendance records yet</p>
                      <p className="text-sm text-muted-foreground mt-2">Records will appear when students scan their RFID</p>
                    </div>
                  ) : (
                    <>
                      {/* Attendance Summary */}
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 p-4 bg-muted/30 rounded-xl">
                        <div className="text-center">
                          <p className="text-sm text-muted-foreground">Total Scans</p>
                          <p className="text-2xl font-bold text-primary">{attendanceRecords.length}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-sm text-muted-foreground">Present</p>
                          <p className="text-2xl font-bold text-green-600">
                            {attendanceRecords.filter(a => a.status === 'present').length}
                          </p>
                        </div>
                        <div className="text-center">
                          <p className="text-sm text-muted-foreground">Late</p>
                          <p className="text-2xl font-bold text-yellow-600">
                            {attendanceRecords.filter(a => a.status === 'late').length}
                          </p>
                        </div>
                        <div className="text-center">
                          <p className="text-sm text-muted-foreground">Absent</p>
                          <p className="text-2xl font-bold text-red-600">
                            {attendanceRecords.filter(a => a.status === 'absent').length}
                          </p>
                        </div>
                      </div>

                      {/* Recent Attendance List */}
                      <div className="space-y-3">
                        <h4 className="font-semibold mb-3">Recent Attendance</h4>
                        {attendanceRecords.slice(0, 20).map((record) => {
                          const student = students.find(s => s.id === record.studentId);
                          if (!student) return null;
                          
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
                                  <p className="font-medium">{student.firstName} {student.lastName}</p>
                                  <Badge variant="outline" className="text-xs">
                                    {student.studentNumber}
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
                          );
                        })}
                      </div>

                      {/* Grace Period Info */}
                      <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                        <div className="flex items-start gap-3">
                          <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                          <div>
                            <h4 className="font-semibold text-blue-900 mb-2">Grace Period Policy</h4>
                            <ul className="space-y-1 text-sm text-blue-900">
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
            </div>
          )}
        </TabsContent>

        {/* Grades Tab */}
        <TabsContent value="grades" className="space-y-4">
          {!selectedSchedule ? (
            <Card>
              <CardContent className="py-12">
                <div className="text-center">
                  <ClipboardCheck className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="font-semibold text-lg mb-2">No Class Selected</h3>
                  <p className="text-muted-foreground mb-4">
                    Please select a class from the Schedule or My Classes tab to manage grades
                  </p>
                  <Button onClick={() => setActiveTab('classes')}>
                    View My Classes
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {/* Selected Class Info */}
              <Card className="border-primary">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="bg-primary/10 p-3 rounded-lg">
                        <BookOpen className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-semibold">{selectedSchedule.courseName}</h3>
                        <p className="text-sm text-muted-foreground">{selectedSchedule.courseCode}</p>
                      </div>
                    </div>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => setSelectedSchedule(null)}
                    >
                      Change Class
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Grading Period Selector */}
              <Card>
                <CardHeader>
                  <CardTitle>Grading Period</CardTitle>
                  <CardDescription>Select the grading period to manage</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-4">
                    <Select value={selectedGradingPeriod} onValueChange={setSelectedGradingPeriod}>
                      <SelectTrigger className="w-[240px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Prelim">Prelim</SelectItem>
                        <SelectItem value="Midterm">Midterm</SelectItem>
                        <SelectItem value="Semi-Finals">Semi-Finals</SelectItem>
                        <SelectItem value="Finals">Finals</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button onClick={fetchGrades} disabled={gradesLoading}>
                      {gradesLoading ? 'Loading...' : 'Load Grades'}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Student Grades List */}
              <Card>
                <CardHeader>
                  <CardTitle>Student Grades</CardTitle>
                  <CardDescription>
                    Manage grades for {students.length} students in {selectedGradingPeriod}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {studentsLoading ? (
                    <p className="text-center text-muted-foreground py-8">Loading students...</p>
                  ) : students.length === 0 ? (
                    <Alert>
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        No students enrolled in this class yet.
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <div className="border rounded-lg">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Student</TableHead>
                            <TableHead>Student Number</TableHead>
                            <TableHead>Numeric Grade</TableHead>
                            <TableHead>Letter Grade</TableHead>
                            <TableHead>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {students.map((student) => {
                            const grade = grades.find(g => g.studentId === student.id);
                            const isEditing = editingGrade === student.id;
                            const inputValue = gradeInput[student.id] || grade?.finalGrade?.toString() || '';
                            
                            return (
                              <TableRow key={student.id}>
                                <TableCell>
                                  <div>
                                    <p className="font-medium">
                                      {student.firstName} {student.lastName}
                                    </p>
                                  </div>
                                </TableCell>
                                <TableCell className="text-muted-foreground">
                                  {student.studentNumber}
                                </TableCell>
                                <TableCell>
                                  {isEditing ? (
                                    <Input
                                      type="number"
                                      min="0"
                                      max="100"
                                      value={inputValue}
                                      onChange={(e) => setGradeInput({
                                        ...gradeInput,
                                        [student.id]: e.target.value
                                      })}
                                      className="w-24"
                                      placeholder="0-100"
                                    />
                                  ) : (
                                    <span className="font-medium">
                                      {grade?.finalGrade !== undefined ? grade.finalGrade.toFixed(1) : '-'}
                                    </span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  {isEditing ? (
                                    <Badge variant="outline">
                                      {inputValue ? calculateLetterGrade(parseFloat(inputValue)) : '-'}
                                    </Badge>
                                  ) : (
                                    <Badge 
                                      variant={grade?.letterGrade ? 'default' : 'outline'}
                                      className={
                                        grade?.letterGrade === 'A' ? 'bg-green-600' :
                                        grade?.letterGrade === 'B+' || grade?.letterGrade === 'B' ? 'bg-blue-600' :
                                        grade?.letterGrade === 'C' ? 'bg-yellow-600' :
                                        grade?.letterGrade === 'D' ? 'bg-orange-600' :
                                        grade?.letterGrade === 'F' ? 'bg-red-600' : ''
                                      }
                                    >
                                      {grade?.letterGrade || '-'}
                                    </Badge>
                                  )}
                                </TableCell>
                                <TableCell>
                                  {isEditing ? (
                                    <div className="flex gap-2">
                                      <Button
                                        size="sm"
                                        onClick={() => {
                                          const numericGrade = parseFloat(inputValue);
                                          if (numericGrade >= 0 && numericGrade <= 100) {
                                            const letterGrade = calculateLetterGrade(numericGrade);
                                            saveGrade(student.id, numericGrade, letterGrade);
                                          } else {
                                            toast.error('Grade must be between 0 and 100');
                                          }
                                        }}
                                        disabled={!inputValue || parseFloat(inputValue) < 0 || parseFloat(inputValue) > 100}
                                      >
                                        <Save className="h-4 w-4 mr-1" />
                                        Save
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                          setEditingGrade(null);
                                          setGradeInput({ ...gradeInput, [student.id]: '' });
                                        }}
                                      >
                                        Cancel
                                      </Button>
                                    </div>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setEditingGrade(student.id);
                                        setGradeInput({
                                          ...gradeInput,
                                          [student.id]: grade?.finalGrade?.toString() || ''
                                        });
                                      }}
                                    >
                                      {grade ? 'Edit' : 'Add Grade'}
                                    </Button>
                                  )}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Grades Summary */}
              {students.length > 0 && grades.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Class Performance Summary</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                      <div className="text-center">
                        <div className="text-2xl font-bold">
                          {grades.length}/{students.length}
                        </div>
                        <p className="text-sm text-muted-foreground">Graded</p>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-green-600">
                          {grades.filter(g => g.letterGrade === 'A').length}
                        </div>
                        <p className="text-sm text-muted-foreground">A</p>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-blue-600">
                          {grades.filter(g => g.letterGrade?.startsWith('B')).length}
                        </div>
                        <p className="text-sm text-muted-foreground">B</p>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-yellow-600">
                          {grades.filter(g => g.letterGrade === 'C').length}
                        </div>
                        <p className="text-sm text-muted-foreground">C</p>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold">
                          {(grades.reduce((sum, g) => sum + (g.finalGrade || 0), 0) / grades.length).toFixed(1)}
                        </div>
                        <p className="text-sm text-muted-foreground">Class Average</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );

  // Handle Resources and Settings tabs
  if (activeTab === 'resources') {
    return (
      <DashboardLayout user={user} onLogout={onLogout || (() => {})} sidebarItems={sidebarItems}>
        <ResourcesPage />
      </DashboardLayout>
    );
  }

  if (activeTab === 'settings') {
    return (
      <DashboardLayout user={user} onLogout={onLogout || (() => {})} sidebarItems={sidebarItems}>
        <SettingsPage />
      </DashboardLayout>
    );
  }

  return <DashboardLayout user={user} onLogout={onLogout || (() => {})} sidebarItems={sidebarItems}>{content}</DashboardLayout>;
}