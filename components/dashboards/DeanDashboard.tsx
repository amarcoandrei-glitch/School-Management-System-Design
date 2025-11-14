import React, { useState, useEffect } from 'react';
import { User, Department, TeacherData, StudentData, Classroom, Course } from '../../lib/types';
import { getDepartment, getTeachers, getStudents, getClassrooms } from '../../lib/firestore';
import { DashboardLayout } from '../DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { TeacherSubjectManagement } from '../TeacherSubjectManagement';
import { ScheduleManagement } from '../ScheduleManagement';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { 
  Users, 
  GraduationCap, 
  BookOpen, 
  Calendar,
  TrendingUp,
  FileText,
  UserCheck,
  ClipboardList,
  LayoutDashboard,
  User as UserIcon,
  Library
} from 'lucide-react';
import { motion } from 'motion/react';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { AlertCircle } from 'lucide-react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { safeToDate } from '../../lib/firestore';
import { getProgramsByDepartment } from '../../lib/departments';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

interface DeanDashboardProps {
  user: User;
  onLogout?: () => void;
}

export function DeanDashboard({ user, onLogout }: DeanDashboardProps) {
  const [department, setDepartment] = useState<Department | null>(null);
  const [teachers, setTeachers] = useState<TeacherData[]>([]);
  const [students, setStudents] = useState<StudentData[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProgram, setSelectedProgram] = useState<string>('all');

  useEffect(() => {
    console.log('👤 Dean Dashboard mounted for user:', {
      id: user.id,
      email: user.email,
      departmentId: user.departmentId || 'MISSING'
    });

    const loadDepartmentData = async () => {
      if (!user.departmentId) {
        console.error('❌ Dean user missing departmentId:', user.email);
        setLoading(false);
        return;
      }

      try {
        console.log('📊 Loading data for department:', user.departmentId);
        // Load department info
        const deptData = await getDepartment(user.departmentId);
        console.log('✅ Department loaded:', deptData?.name);
        setDepartment(deptData);

        // Load all teachers and students, then filter by department
        const allTeachers = await getTeachers();
        const deptTeachers = allTeachers.filter(t => t.departmentId === user.departmentId);
        console.log('✅ Teachers loaded:', deptTeachers.length);
        setTeachers(deptTeachers);

        const allStudents = await getStudents();
        const deptStudents = allStudents.filter(s => s.departmentId === user.departmentId);
        console.log('✅ Students loaded:', deptStudents.length);
        setStudents(deptStudents);

        // Load classrooms for this department
        const allClassrooms = await getClassrooms();
        const deptClassrooms = allClassrooms.filter(c => c.departmentId === user.departmentId);
        console.log('✅ Classrooms loaded:', deptClassrooms.length);
        setClassrooms(deptClassrooms);

        // Load courses for this department
        const coursesSnapshot = await getDocs(
          query(collection(db, 'courses'), where('departmentId', '==', user.departmentId))
        );
        const coursesData = coursesSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          createdAt: safeToDate(doc.data().createdAt) || new Date(),
          updatedAt: safeToDate(doc.data().updatedAt) || new Date(),
        })) as Course[];
        console.log('✅ Courses loaded:', coursesData.length);
        setCourses(coursesData);
      } catch (error) {
        console.error('❌ Error loading department data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDepartmentData();
  }, [user.departmentId, user.id, user.email]);

  const [activeTab, setActiveTab] = useState('dashboard');

  const sidebarItems = [
    { label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, active: activeTab === 'dashboard', onClick: () => setActiveTab('dashboard') },
    { label: 'Teachers', icon: <UserIcon className="h-4 w-4" />, active: activeTab === 'teachers', onClick: () => setActiveTab('teachers') },
    { label: 'Students', icon: <Users className="h-4 w-4" />, active: activeTab === 'students', onClick: () => setActiveTab('students') },
    { label: 'Classrooms', icon: <GraduationCap className="h-4 w-4" />, active: activeTab === 'classrooms', onClick: () => setActiveTab('classrooms') },
    { label: 'Teacher Subjects', icon: <BookOpen className="h-4 w-4" />, active: activeTab === 'subjects', onClick: () => setActiveTab('subjects') },
  ];

  // Calculate attendance percentage (mock data for now)
  const attendanceRate = 92;

  const statsCards = [
    {
      title: 'Teachers',
      value: teachers.length,
      icon: Users,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50'
    },
    {
      title: 'Students',
      value: students.length,
      icon: GraduationCap,
      color: 'text-green-600',
      bgColor: 'bg-green-50'
    },
    {
      title: 'Classrooms',
      value: classrooms.length,
      icon: BookOpen,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50'
    },
    {
      title: 'Attendance',
      value: `${attendanceRate}%`,
      icon: UserCheck,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50'
    }
  ];

  const content = (
    <div className="space-y-6">
      {/* Error message if no department assigned */}
      {!user.departmentId && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Alert variant="destructive" className="border-destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Department Not Assigned</AlertTitle>
            <AlertDescription>
              <div className="space-y-3 mt-2">
                <p>
                  Your dean account does not have a department assigned. An administrator needs to assign you to a department.
                </p>
                <div className="bg-destructive/10 rounded-lg p-3 space-y-2 text-sm font-mono">
                  <div>
                    <span className="text-muted-foreground">Your User ID:</span>
                    <br />
                    <code className="select-all">{user.id}</code>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Your Email:</span>
                    <br />
                    <code className="select-all">{user.email}</code>
                  </div>
                </div>
                <p className="text-sm">
                  <strong>For Administrators:</strong> Go to Admin Dashboard → Deans tab to assign this dean to a department.
                </p>
              </div>
            </AlertDescription>
          </Alert>
        </motion.div>
      )}

      {/* Header Section */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-primary to-accent rounded-2xl p-8 text-white"
      >
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2">Dean Dashboard</h1>
            <p className="text-green-100">
              {department?.name || 'Department Overview'}
            </p>
          </div>
          <div className="bg-white/20 p-4 rounded-xl backdrop-blur-sm">
            <BookOpen className="h-10 w-10" />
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
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-6 lg:w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="faculty">Faculty</TabsTrigger>
          <TabsTrigger value="students">Students</TabsTrigger>
          <TabsTrigger value="curriculum">Program Subjects</TabsTrigger>
          <TabsTrigger value="subjects">Teacher Subjects</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Department Information</CardTitle>
                <CardDescription>Overview of your department</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">Department Name</p>
                  <p className="font-medium">{department?.name || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Faculty</p>
                  <p className="font-medium">{teachers.length} Teachers</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Students</p>
                  <p className="font-medium">{students.length} Students</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Active Classrooms</p>
                  <p className="font-medium">{classrooms.length} Classes</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>Common department tasks</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button className="w-full justify-start" variant="outline">
                  <FileText className="mr-2 h-4 w-4" />
                  Generate Department Report
                </Button>
                <Button className="w-full justify-start" variant="outline">
                  <Calendar className="mr-2 h-4 w-4" />
                  View Weekly Schedule
                </Button>
                <Button className="w-full justify-start" variant="outline">
                  <TrendingUp className="mr-2 h-4 w-4" />
                  Performance Analytics
                </Button>
                <Button className="w-full justify-start" variant="outline">
                  <ClipboardList className="mr-2 h-4 w-4" />
                  Create Announcement
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Faculty Tab */}
        <TabsContent value="faculty" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Faculty Members</CardTitle>
              <CardDescription>
                {teachers.length} teachers in your department
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-center text-muted-foreground py-8">Loading...</p>
              ) : teachers.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No faculty members found</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Classes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {teachers.map((teacher) => (
                      <TableRow key={teacher.id}>
                        <TableCell className="font-medium">{teacher.employeeNumber}</TableCell>
                        <TableCell>{teacher.firstName} {teacher.lastName}</TableCell>
                        <TableCell>{teacher.email}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">
                            {teacher.classroomIds?.length || 0} Classes
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Students Tab */}
        <TabsContent value="students" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Student List</CardTitle>
              <CardDescription>
                {students.length} students enrolled in your department
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-center text-muted-foreground py-8">Loading...</p>
              ) : students.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No students found</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Program</TableHead>
                      <TableHead>Year Level</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((student) => {
                      // Handle both old and new field formats
                      const studentNumber = student.studentNumber || student.studentId || 'N/A';
                      const firstName = student.firstName || student.name?.split(' ')[0] || '';
                      const lastName = student.lastName || student.name?.split(' ').slice(1).join(' ') || '';
                      const fullName = firstName && lastName ? `${firstName} ${lastName}` : student.name || 'N/A';
                      const yearLevel = student.yearLevel || student.gradeLevel || 'N/A';
                      const status = student.enrollmentStatus || student.status || 'unknown';
                      
                      // Extract short program code from full program name
                      const extractProgramCode = (program?: string) => {
                        if (!program) return 'N/A';
                        const match = program.match(/\(([^)]+)\)/);
                        return match ? match[1] : program;
                      };
                      const programCode = extractProgramCode(student.program);
                      
                      return (
                        <TableRow key={student.id}>
                          <TableCell className="font-medium">{studentNumber}</TableCell>
                          <TableCell>{fullName}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                              {programCode}
                            </Badge>
                          </TableCell>
                          <TableCell>{yearLevel}</TableCell>
                          <TableCell>
                            <Badge 
                              variant={status === 'enrolled' || status === 'approved' ? 'default' : 'secondary'}
                            >
                              {status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Program Subjects Tab */}
        <TabsContent value="curriculum" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Library className="h-5 w-5" />
                Program Subjects & Curriculum
              </CardTitle>
              <CardDescription>
                View subjects organized by academic program
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Program Filter */}
              <div className="flex items-center gap-4">
                <div className="flex-1 max-w-xs">
                  <Select value={selectedProgram} onValueChange={setSelectedProgram}>
                    <SelectTrigger>
                      <SelectValue placeholder="Filter by program" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Programs</SelectItem>
                      {user.departmentId && getProgramsByDepartment(user.departmentId).map((program) => {
                        const match = program.match(/\(([^)]+)\)/);
                        const code = match ? match[1] : program;
                        return (
                          <SelectItem key={program} value={program}>
                            {code}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
                <div className="text-sm text-muted-foreground">
                  {courses.filter(c => selectedProgram === 'all' || c.program === selectedProgram).length} subjects
                </div>
              </div>

              {loading ? (
                <p className="text-center text-muted-foreground py-8">Loading...</p>
              ) : courses.length === 0 ? (
                <div className="text-center py-12">
                  <Library className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No subjects found</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Subjects must be added by the Admin through Course Management
                  </p>
                </div>
              ) : (
                <>
                  {/* Group courses by program */}
                  {(() => {
                    const programsToShow = selectedProgram === 'all' 
                      ? (user.departmentId ? getProgramsByDepartment(user.departmentId) : [])
                      : [selectedProgram];
                    
                    return programsToShow.map((program) => {
                      const programCourses = courses.filter(c => c.program === program);
                      
                      if (programCourses.length === 0) return null;
                      
                      // Extract program code
                      const match = program.match(/\(([^)]+)\)/);
                      const programCode = match ? match[1] : program;
                      
                      // Group by year level
                      const yearLevels = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
                      
                      return (
                        <div key={program} className="space-y-4">
                          <div className="flex items-center gap-3 pb-2 border-b">
                            <Badge className="text-sm px-3 py-1">
                              {programCode}
                            </Badge>
                            <span className="text-sm text-muted-foreground">{program}</span>
                          </div>

                          {yearLevels.map((yearLevel) => {
                            const yearCourses = programCourses.filter(c => c.yearLevel === yearLevel);
                            
                            if (yearCourses.length === 0) return null;
                            
                            return (
                              <div key={yearLevel} className="ml-4">
                                <h4 className="font-medium text-sm mb-3 text-primary">{yearLevel}</h4>
                                <Table>
                                  <TableHeader>
                                    <TableRow>
                                      <TableHead className="w-[120px]">Course Code</TableHead>
                                      <TableHead>Course Name</TableHead>
                                      <TableHead className="w-[100px]">Credits</TableHead>
                                      <TableHead className="w-[120px]">Semester</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {yearCourses.map((course) => (
                                      <TableRow key={course.id}>
                                        <TableCell className="font-medium font-mono text-sm">
                                          {course.code}
                                        </TableCell>
                                        <TableCell>{course.name}</TableCell>
                                        <TableCell>
                                          <Badge variant="outline" className="bg-accent/10">
                                            {course.credits} units
                                          </Badge>
                                        </TableCell>
                                        <TableCell>
                                          <Badge variant="secondary">
                                            {course.semester}
                                          </Badge>
                                        </TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              </div>
                            );
                          })}
                        </div>
                      );
                    });
                  })()}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Teacher Subjects Tab */}
        <TabsContent value="subjects" className="space-y-4">
          <TeacherSubjectManagement departmentId={user.departmentId} />
        </TabsContent>

        {/* Schedule Tab */}
        <TabsContent value="schedule" className="space-y-4">
          <ScheduleManagement departmentId={user.departmentId} />
        </TabsContent>
      </Tabs>
    </div>
  );

  return <DashboardLayout user={user} onLogout={onLogout || (() => {})} sidebarItems={sidebarItems}>{content}</DashboardLayout>;
}