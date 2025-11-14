import React, { useState, useEffect } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { safeToDate } from '../lib/firestore';
import { Schedule, Course, StudentData, Teacher } from '../lib/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { 
  ArrowLeft, 
  Calendar, 
  Clock, 
  Users, 
  BookOpen, 
  Search,
  User,
  MapPin,
  GraduationCap
} from 'lucide-react';
import { toast } from 'sonner@2.0.3';
import { ClassroomDetail } from './ClassroomDetail';

interface ClassroomDashboardProps {
  onBack: () => void;
}

interface ClassroomData extends Schedule {
  courseName: string;
  courseCode: string;
  teacherName: string;
  studentCount: number;
}

export function ClassroomDashboard({ onBack }: ClassroomDashboardProps) {
  const [classrooms, setClassrooms] = useState<ClassroomData[]>([]);
  const [filteredClassrooms, setFilteredClassrooms] = useState<ClassroomData[]>([]);
  const [selectedClassroom, setSelectedClassroom] = useState<ClassroomData | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSemester, setFilterSemester] = useState<string>('all');
  const [filterAcademicYear, setFilterAcademicYear] = useState<string>('all');

  useEffect(() => {
    loadClassrooms();
  }, []);

  useEffect(() => {
    // Filter classrooms based on search and filters
    let filtered = classrooms;

    if (searchTerm) {
      filtered = filtered.filter(
        (c) =>
          c.courseName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          c.courseCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
          c.teacherName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          c.room.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (filterSemester !== 'all') {
      filtered = filtered.filter((c) => c.semester === filterSemester);
    }

    if (filterAcademicYear !== 'all') {
      filtered = filtered.filter((c) => c.academicYear === filterAcademicYear);
    }

    setFilteredClassrooms(filtered);
  }, [searchTerm, filterSemester, filterAcademicYear, classrooms]);

  const loadClassrooms = async () => {
    try {
      setLoading(true);

      // Load courses
      const coursesSnapshot = await getDocs(collection(db, 'courses'));
      const coursesData = coursesSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        createdAt: safeToDate(doc.data().createdAt) || new Date(),
        updatedAt: safeToDate(doc.data().updatedAt) || new Date(),
      })) as Course[];

      // Load teachers
      const teachersSnapshot = await getDocs(collection(db, 'teachers'));
      const teachersData = teachersSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        createdAt: safeToDate(doc.data().createdAt) || new Date(),
        updatedAt: safeToDate(doc.data().updatedAt) || new Date(),
      })) as Teacher[];

      // Load schedules
      const schedulesSnapshot = await getDocs(collection(db, 'schedules'));
      const schedulesData = schedulesSnapshot.docs.map((doc) => {
        const data = doc.data();
        const course = coursesData.find((c) => c.id === data.courseId);
        const teacher = teachersData.find((t) => t.id === data.teacherId);

        return {
          id: doc.id,
          ...data,
          courseName: course?.name || 'Unknown Course',
          courseCode: course?.code || '',
          teacherName: teacher ? `${teacher.firstName} ${teacher.lastName}` : 'Unassigned',
          studentCount: data.studentIds?.length || 0,
          createdAt: safeToDate(data.createdAt) || new Date(),
          updatedAt: safeToDate(data.updatedAt) || new Date(),
          startDate: safeToDate(data.startDate),
          endDate: safeToDate(data.endDate),
        } as ClassroomData;
      });

      setClassrooms(schedulesData);
      setFilteredClassrooms(schedulesData);
    } catch (error) {
      console.error('Error loading classrooms:', error);
      toast.error('Failed to load classrooms');
    } finally {
      setLoading(false);
    }
  };

  // Get unique semesters and academic years for filters
  const semesters = Array.from(new Set(classrooms.map((c) => c.semester)));
  const academicYears = Array.from(new Set(classrooms.map((c) => c.academicYear)));

  const formatDayOfWeek = (dayOfWeek: string | string[]) => {
    if (Array.isArray(dayOfWeek)) {
      return dayOfWeek.join(', ');
    }
    return dayOfWeek;
  };

  if (selectedClassroom) {
    return (
      <ClassroomDetail
        classroom={selectedClassroom}
        onBack={() => setSelectedClassroom(null)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5">
      {/* Header */}
      <div className="bg-white border-b border-border shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                onClick={onBack}
                variant="outline"
                size="icon"
                className="rounded-xl"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div>
                <h1 className="text-3xl font-bold text-primary flex items-center gap-2">
                  <GraduationCap className="h-8 w-8" />
                  Classroom Dashboard
                </h1>
                <p className="text-muted-foreground">
                  View all active classrooms and their schedules
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Total Classrooms</p>
              <p className="text-2xl font-bold text-primary">{filteredClassrooms.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Card className="rounded-2xl shadow-md border-0 bg-white mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-5 w-5" />
              Search & Filter
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <Input
                  placeholder="Search by course, teacher, or room..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <Select value={filterSemester} onValueChange={setFilterSemester}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Filter by Semester" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Semesters</SelectItem>
                  {semesters.map((semester) => (
                    <SelectItem key={semester} value={semester}>
                      {semester}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterAcademicYear} onValueChange={setFilterAcademicYear}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Filter by Academic Year" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Academic Years</SelectItem>
                  {academicYears.map((year) => (
                    <SelectItem key={year} value={year}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Classrooms Grid */}
        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            <p className="mt-4 text-muted-foreground">Loading classrooms...</p>
          </div>
        ) : filteredClassrooms.length === 0 ? (
          <Card className="rounded-2xl shadow-md border-0 bg-white">
            <CardContent className="py-12 text-center">
              <GraduationCap className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <p className="text-xl text-muted-foreground">No classrooms found</p>
              <p className="text-sm text-muted-foreground mt-2">
                Try adjusting your search or filters
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredClassrooms.map((classroom) => (
              <Card
                key={classroom.id}
                className="rounded-2xl shadow-md border-0 bg-white hover:shadow-xl transition-all cursor-pointer group"
                onClick={() => setSelectedClassroom(classroom)}
              >
                <CardHeader>
                  <div className="flex items-start justify-between mb-2">
                    <div className="bg-primary/10 p-3 rounded-xl group-hover:bg-primary/20 transition-colors">
                      <BookOpen className="h-6 w-6 text-primary" />
                    </div>
                    <Badge variant="secondary" className="rounded-lg">
                      {classroom.room}
                    </Badge>
                  </div>
                  <CardTitle className="text-xl group-hover:text-primary transition-colors">
                    {classroom.courseCode}
                  </CardTitle>
                  <CardDescription className="line-clamp-2">
                    {classroom.courseName}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <User className="h-4 w-4 text-primary" />
                      <span className="truncate">{classroom.teacherName}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Users className="h-4 w-4 text-primary" />
                      <span>{classroom.studentCount} Students</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Calendar className="h-4 w-4 text-primary" />
                      <span className="truncate">{formatDayOfWeek(classroom.dayOfWeek)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="h-4 w-4 text-primary" />
                      <span>
                        {classroom.startTime} - {classroom.endTime}
                      </span>
                    </div>
                    <div className="pt-3 border-t border-border flex items-center justify-between">
                      <Badge variant="outline" className="rounded-lg">
                        {classroom.semester}
                      </Badge>
                      <Badge variant="outline" className="rounded-lg">
                        {classroom.academicYear}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
