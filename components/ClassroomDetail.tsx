import React, { useState, useEffect } from 'react';
import { collection, getDocs, addDoc, query, where, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { safeToDate } from '../lib/firestore';
import { Schedule, StudentData, AttendanceRecord } from '../lib/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Calendar } from './ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  Clock,
  Users,
  BookOpen,
  User,
  MapPin,
  CheckCircle,
  XCircle,
  AlertCircle,
  Scan,
  Bell,
} from 'lucide-react';
import { toast } from 'sonner@2.0.3';
import { format } from 'date-fns';
import { cn } from './ui/utils';
import { sendAttendanceNotification } from '../lib/notifications';

interface ClassroomDetailProps {
  classroom: Schedule & {
    courseName: string;
    courseCode: string;
    teacherName: string;
    studentCount: number;
  };
  onBack: () => void;
}

export function ClassroomDetail({ classroom, onBack }: ClassroomDetailProps) {
  const [students, setStudents] = useState<StudentData[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [rfidInput, setRfidInput] = useState('');
  const [scanning, setScanning] = useState(false);
  const [recentScans, setRecentScans] = useState<Array<{ studentName: string; status: string; time: Date; minutesLate?: number }>>([]);

  useEffect(() => {
    loadStudentsAndAttendance();
  }, [selectedDate]);

  const loadStudentsAndAttendance = async () => {
    try {
      setLoading(true);

      // Load students
      const studentsSnapshot = await getDocs(collection(db, 'students'));
      const allStudents = studentsSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        createdAt: safeToDate(doc.data().createdAt) || new Date(),
        updatedAt: safeToDate(doc.data().updatedAt) || new Date(),
        enrollmentDate: safeToDate(doc.data().enrollmentDate),
        dateOfBirth: safeToDate(doc.data().dateOfBirth),
      })) as StudentData[];

      // Filter students enrolled in this classroom
      const classroomStudents = allStudents.filter((student) =>
        classroom.studentIds.includes(student.id)
      );
      setStudents(classroomStudents);

      // Load attendance for selected date using scheduleId
      const startOfDay = new Date(selectedDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(selectedDate);
      endOfDay.setHours(23, 59, 59, 999);

      const attendanceSnapshot = await getDocs(
        query(
          collection(db, 'attendance'),
          where('scheduleId', '==', classroom.id)
        )
      );

      const attendanceData = attendanceSnapshot.docs
        .map((doc) => ({
          id: doc.id,
          ...doc.data(),
          date: safeToDate(doc.data().date) || new Date(),
          scanTime: safeToDate(doc.data().scanTime) || new Date(),
          createdAt: safeToDate(doc.data().createdAt) || new Date(),
        })) as AttendanceRecord[];

      // Filter attendance for selected date
      const filteredAttendance = attendanceData.filter((att) => {
        const attDate = att.date;
        return (
          attDate >= startOfDay &&
          attDate <= endOfDay
        );
      });

      setAttendance(filteredAttendance);
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Failed to load classroom data');
    } finally {
      setLoading(false);
    }
  };

  const getAttendanceStatus = (studentId: string) => {
    const record = attendance.find((att) => att.studentId === studentId);
    if (!record) return 'absent';
    
    // Distinguish between "on time" and "late" for present students
    if (record.status === 'present' && (!record.minutesLate || record.minutesLate === 0)) {
      return 'present-ontime';
    } else if (record.status === 'present' && record.minutesLate && record.minutesLate > 0) {
      return 'present-late';
    } else if (record.status === 'late') {
      return 'late';
    }
    return record.status;
  };

  const timeToMinutes = (time: string): number => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };

  const calculateStatus = (scanTime: Date, classStartTime: string): { status: 'present' | 'late' | 'absent'; minutesLate: number } => {
    const scanMinutes = scanTime.getHours() * 60 + scanTime.getMinutes();
    const classMinutes = timeToMinutes(classStartTime);
    const minutesLate = scanMinutes - classMinutes;

    // Grace period settings:
    // On-time: up to 15 minutes after class start
    // Late: 15-30 minutes after class start
    // Absent: more than 30 minutes after class start
    if (minutesLate > 30) {
      return { status: 'absent', minutesLate };
    } else if (minutesLate > 15) {
      return { status: 'late', minutesLate };
    } else {
      return { status: 'present', minutesLate: minutesLate > 0 ? minutesLate : 0 };
    }
  };

  const handleRFIDScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfidInput.trim() || scanning) return;

    try {
      setScanning(true);

      // Check if schedule is active (within date range)
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (classroom.startDate) {
        const startDate = new Date(classroom.startDate);
        startDate.setHours(0, 0, 0, 0);
        if (today < startDate) {
          toast.error('No schedule - Course has not started yet');
          setRfidInput('');
          return;
        }
      }

      if (classroom.endDate) {
        const endDate = new Date(classroom.endDate);
        endDate.setHours(0, 0, 0, 0);
        if (today > endDate) {
          toast.error('No schedule - Course has already ended');
          setRfidInput('');
          return;
        }
      }

      // Find student by RFID
      const student = students.find((s) => s.rfidTag === rfidInput.trim());

      if (!student) {
        toast.error('RFID card not found');
        setRfidInput('');
        return;
      }

      // Check if attendance already marked
      const existingAttendance = attendance.find((att) => att.studentId === student.id);
      if (existingAttendance) {
        toast.error(`${student.firstName} ${student.lastName} already marked as ${existingAttendance.status}`);
        setRfidInput('');
        return;
      }

      // Calculate attendance status based on time
      const scanTime = new Date();
      const { status, minutesLate } = calculateStatus(scanTime, classroom.startTime);

      // Create attendance record
      const attendanceRecord = {
        studentId: student.id,
        studentName: `${student.firstName} ${student.lastName}`,
        studentNumber: student.studentNumber,
        rfidTag: student.rfidTag!,
        scheduleId: classroom.id,
        courseId: classroom.courseId,
        courseName: classroom.courseName || '',
        courseCode: classroom.courseCode || '',
        teacherId: classroom.teacherId,
        teacherName: classroom.teacherName,
        classStartTime: classroom.startTime,
        scanTime: Timestamp.fromDate(scanTime),
        status,
        minutesLate: status === 'present' && minutesLate <= 0 ? 0 : minutesLate,
        date: Timestamp.fromDate(selectedDate),
        academicYear: classroom.academicYear,
        semester: classroom.semester,
        room: classroom.room,
        createdAt: Timestamp.now(),
      };

      // Save to Firestore
      await addDoc(collection(db, 'attendance'), attendanceRecord);

      // Send notifications to parent and teacher
      try {
        await sendAttendanceNotification({
          studentId: student.id,
          studentName: `${student.firstName} ${student.lastName}`,
          teacherId: classroom.teacherId,
          teacherName: classroom.teacherName,
          courseName: classroom.courseName || '',
          courseCode: classroom.courseCode || '',
          status,
          scanTime,
          minutesLate: status === 'present' && minutesLate <= 0 ? 0 : minutesLate,
        });
      } catch (notificationError) {
        console.error('Error sending attendance notification:', notificationError);
        // Don't fail the attendance marking if notification fails
      }

      // Add to recent scans
      setRecentScans((prev) => [
        {
          studentName: `${student.firstName} ${student.lastName}`,
          status,
          time: scanTime,
          minutesLate: status === 'present' && minutesLate <= 0 ? 0 : minutesLate,
        },
        ...prev.slice(0, 4), // Keep only last 5 scans
      ]);

      // Show success message with status
      const statusMessages = {
        present: '✓ Present - On Time',
        late: `⚠ Late (${minutesLate} minutes)`,
        absent: `✗ Absent (${minutesLate} minutes late)`
      };

      const statusColors = {
        present: 'success',
        late: 'warning',
        absent: 'error'
      };

      toast[statusColors[status] as 'success' | 'warning' | 'error'](
        `${student.firstName} ${student.lastName} - ${statusMessages[status]}`
      );

      setRfidInput('');
      await loadStudentsAndAttendance();
    } catch (error) {
      console.error('Error processing RFID scan:', error);
      toast.error('Failed to process RFID scan');
    } finally {
      setScanning(false);
    }
  };

  const formatDayOfWeek = (dayOfWeek: string | string[]) => {
    if (Array.isArray(dayOfWeek)) {
      return dayOfWeek.join(', ');
    }
    return dayOfWeek;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'present':
      case 'present-ontime':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'present-late':
      case 'late':
        return <AlertCircle className="h-5 w-5 text-yellow-600" />;
      case 'absent':
      default:
        return <XCircle className="h-5 w-5 text-red-600" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline', className: string, label: string }> = {
      'present-ontime': { variant: 'default', className: 'bg-green-100 text-green-800 border-green-300', label: 'Present (On Time)' },
      'present-late': { variant: 'default', className: 'bg-yellow-100 text-yellow-800 border-yellow-300', label: 'Present (Late)' },
      present: { variant: 'default', className: 'bg-green-100 text-green-800 border-green-300', label: 'Present' },
      late: { variant: 'default', className: 'bg-yellow-100 text-yellow-800 border-yellow-300', label: 'Late' },
      absent: { variant: 'destructive', className: 'bg-red-100 text-red-800 border-red-300', label: 'Absent' },
    };

    const config = variants[status] || variants.absent;

    return (
      <Badge variant={config.variant} className={cn('rounded-lg', config.className)}>
        {config.label}
      </Badge>
    );
  };

  const attendanceStats = {
    presentOnTime: attendance.filter((a) => a.status === 'present' && (!a.minutesLate || a.minutesLate === 0)).length,
    presentLate: attendance.filter((a) => (a.status === 'present' && a.minutesLate && a.minutesLate > 0) || a.status === 'late').length,
    absent: students.length - attendance.length,
  };

  // Group students by attendance status for better organization
  const studentsByStatus = {
    presentOnTime: students.filter(s => {
      const record = attendance.find(att => att.studentId === s.id);
      return record && record.status === 'present' && (!record.minutesLate || record.minutesLate === 0);
    }),
    presentLate: students.filter(s => {
      const record = attendance.find(att => att.studentId === s.id);
      return record && ((record.status === 'present' && record.minutesLate && record.minutesLate > 0) || record.status === 'late');
    }),
    absent: students.filter(s => !attendance.find(att => att.studentId === s.id)),
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5">
      {/* Header */}
      <div className="bg-white border-b border-border shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center gap-4 mb-4">
            <Button
              onClick={onBack}
              variant="outline"
              size="icon"
              className="rounded-xl"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-primary flex items-center gap-2">
                {classroom.courseCode} - {classroom.courseName}
              </h1>
              <p className="text-muted-foreground">
                Classroom Details & Attendance Management
              </p>
            </div>
          </div>

          {/* Classroom Info Cards */}
          <div className="grid md:grid-cols-4 gap-4 mt-6">
            <Card className="rounded-2xl shadow-md border-0 bg-gradient-to-br from-primary/10 to-primary/5">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="bg-primary/20 p-3 rounded-xl">
                    <MapPin className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Room</p>
                    <p className="text-lg font-bold text-primary">{classroom.room}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl shadow-md border-0 bg-gradient-to-br from-secondary/10 to-secondary/5">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="bg-secondary/20 p-3 rounded-xl">
                    <User className="h-6 w-6 text-secondary" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Teacher</p>
                    <p className="text-lg font-bold truncate">{classroom.teacherName}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl shadow-md border-0 bg-gradient-to-br from-accent/10 to-accent/5">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="bg-accent/20 p-3 rounded-xl">
                    <CalendarIcon className="h-6 w-6 text-accent" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Schedule</p>
                    <p className="text-sm font-bold truncate">{formatDayOfWeek(classroom.dayOfWeek)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl shadow-md border-0 bg-gradient-to-br from-purple-100 to-purple-50">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="bg-purple-200 p-3 rounded-xl">
                    <Clock className="h-6 w-6 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Time</p>
                    <p className="text-sm font-bold">
                      {classroom.startTime} - {classroom.endTime}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main Content - Student List & Attendance */}
          <div className="lg:col-span-2 space-y-6">
            {/* Date Selector */}
            <Card className="rounded-2xl shadow-md border-0 bg-white">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <CalendarIcon className="h-5 w-5" />
                    Attendance Date
                  </span>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="rounded-xl">
                        {format(selectedDate, 'PPP')}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                      <Calendar
                        mode="single"
                        selected={selectedDate}
                        onSelect={(date) => date && setSelectedDate(date)}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </CardTitle>
              </CardHeader>
            </Card>

            {/* Attendance Stats */}
            <div className="grid grid-cols-3 gap-4">
              <Card className="rounded-2xl shadow-md border-0 bg-green-50">
                <CardContent className="p-4 text-center">
                  <CheckCircle className="h-8 w-8 text-green-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-green-600">{attendanceStats.presentOnTime}</p>
                  <p className="text-sm text-muted-foreground">Present (On Time)</p>
                </CardContent>
              </Card>

              <Card className="rounded-2xl shadow-md border-0 bg-yellow-50">
                <CardContent className="p-4 text-center">
                  <AlertCircle className="h-8 w-8 text-yellow-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-yellow-600">{attendanceStats.presentLate}</p>
                  <p className="text-sm text-muted-foreground">Late</p>
                </CardContent>
              </Card>

              <Card className="rounded-2xl shadow-md border-0 bg-red-50">
                <CardContent className="p-4 text-center">
                  <XCircle className="h-8 w-8 text-red-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-red-600">{attendanceStats.absent}</p>
                  <p className="text-sm text-muted-foreground">Absent</p>
                </CardContent>
              </Card>
            </div>

            {/* Student List */}
            <Card className="rounded-2xl shadow-md border-0 bg-white">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Students ({students.length})
                </CardTitle>
                <CardDescription>
                  Attendance for {format(selectedDate, 'MMMM d, yyyy')} - Use RFID scanner to mark attendance
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                    <p className="mt-2 text-sm text-muted-foreground">Loading students...</p>
                  </div>
                ) : students.length === 0 ? (
                  <div className="text-center py-8">
                    <Users className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                    <p className="text-muted-foreground">No students enrolled in this classroom</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Student ID</TableHead>
                          <TableHead>Name</TableHead>
                          <TableHead>Program</TableHead>
                          <TableHead>RFID Tag</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {students.map((student) => {
                          const status = getAttendanceStatus(student.id);
                          const attendanceRecord = attendance.find((att) => att.studentId === student.id);

                          return (
                            <TableRow key={student.id}>
                              <TableCell>{student.studentNumber}</TableCell>
                              <TableCell>
                                {student.firstName} {student.lastName}
                              </TableCell>
                              <TableCell className="text-sm">{student.program || 'N/A'}</TableCell>
                              <TableCell className="text-sm">
                                {student.rfidTag ? (
                                  <Badge variant="outline" className="rounded-lg font-mono text-xs">
                                    {student.rfidTag}
                                  </Badge>
                                ) : (
                                  <span className="text-muted-foreground text-xs">No RFID</span>
                                )}
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-col gap-1">
                                  <div className="flex items-center gap-2">
                                    {getStatusIcon(status)}
                                    {getStatusBadge(status)}
                                  </div>
                                  {attendanceRecord && attendanceRecord.scanTime && (
                                    <span className="text-xs text-muted-foreground">
                                      {format(attendanceRecord.scanTime, 'HH:mm:ss')}
                                      {attendanceRecord.minutesLate && attendanceRecord.minutesLate > 0 && (
                                        <span className="ml-1">({attendanceRecord.minutesLate} min late)</span>
                                      )}
                                    </span>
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
              </CardContent>
            </Card>
          </div>

          {/* Sidebar - RFID Scanner & Schedule Info */}
          <div className="space-y-6">
            {/* RFID Scanner */}
            <Card className="rounded-2xl shadow-md border-0 bg-gradient-to-br from-blue-50 to-indigo-50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Scan className="h-5 w-5 text-blue-600" />
                  RFID Scanner
                </CardTitle>
                <CardDescription>
                  Ready to scan - Automatic attendance processing
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="relative">
                    <Input
                      type="text"
                      placeholder="Ready to scan RFID card..."
                      value={rfidInput}
                      onChange={(e) => setRfidInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && rfidInput.trim() && !scanning) {
                          e.preventDefault();
                          handleRFIDScan(e as any);
                        }
                      }}
                      disabled={scanning}
                      className="rounded-xl pr-10"
                      autoFocus
                    />
                    {scanning ? (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                      </div>
                    ) : (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <div className="flex items-center gap-1">
                          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                          <span className="text-xs text-green-600">Ready</span>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="bg-primary/10 rounded-xl p-2 flex items-center gap-2">
                    <Scan className="h-4 w-4 text-primary" />
                    <p className="text-xs text-primary">Automatic mode - No button press needed</p>
                  </div>
                </div>

                {/* Notification Info */}
                <div className="bg-blue-50 rounded-xl p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-blue-600" />
                    <p className="text-xs font-semibold text-blue-900">Auto Notifications</p>
                  </div>
                  <p className="text-xs text-blue-700">
                    Parents and teachers are automatically notified when students scan their RFID cards
                  </p>
                </div>

                {/* Grace Period Info */}
                <div className="bg-white/50 rounded-xl p-3 space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground">Grace Period:</p>
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-green-500"></div>
                      <span>On-time: Within 15 min</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-yellow-500"></div>
                      <span>Late: 15-30 min</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-red-500"></div>
                      <span>Absent: 30+ min</span>
                    </div>
                  </div>
                </div>

                {/* Recent Scans */}
                {recentScans.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground">Recent Scans:</p>
                    <div className="space-y-2">
                      {recentScans.map((scan, index) => (
                        <div key={index} className="bg-white/50 rounded-lg p-2 flex items-center justify-between">
                          <div className="flex-1">
                            <p className="text-xs font-medium">{scan.studentName}</p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span>{format(scan.time, 'HH:mm:ss')}</span>
                              {scan.minutesLate && scan.minutesLate > 0 && (
                                <span className="text-orange-600">+{scan.minutesLate} min</span>
                              )}
                            </div>
                          </div>
                          <Badge
                            variant="default"
                            className={cn(
                              'rounded-lg text-xs',
                              scan.status === 'present' && 'bg-green-100 text-green-800',
                              scan.status === 'late' && 'bg-yellow-100 text-yellow-800',
                              scan.status === 'absent' && 'bg-red-100 text-red-800'
                            )}
                          >
                            {scan.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Schedule Details */}
            <Card className="rounded-2xl shadow-md border-0 bg-white">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5" />
                    Schedule Details
                  </span>
                  {(() => {
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const isActive = (!classroom.startDate || new Date(classroom.startDate) <= today) &&
                                   (!classroom.endDate || new Date(classroom.endDate) >= today);
                    return (
                      <Badge variant={isActive ? 'default' : 'secondary'} className={cn('rounded-lg', isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600')}>
                        {isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    );
                  })()}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Course Code</p>
                  <p className="font-semibold">{classroom.courseCode}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Course Name</p>
                  <p className="font-semibold">{classroom.courseName}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Instructor</p>
                  <p className="font-semibold">{classroom.teacherName}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Room</p>
                  <p className="font-semibold">{classroom.room}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Day(s)</p>
                  <p className="font-semibold">{formatDayOfWeek(classroom.dayOfWeek)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Time</p>
                  <p className="font-semibold">
                    {classroom.startTime} - {classroom.endTime}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Semester</p>
                  <p className="font-semibold">{classroom.semester}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Academic Year</p>
                  <p className="font-semibold">{classroom.academicYear}</p>
                </div>
                {(classroom.startDate || classroom.endDate) && (
                  <>
                    {classroom.startDate && (
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">Start Date</p>
                        <p className="font-semibold">{format(classroom.startDate, 'MMM dd, yyyy')}</p>
                      </div>
                    )}
                    {classroom.endDate && (
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">End Date</p>
                        <p className="font-semibold">{format(classroom.endDate, 'MMM dd, yyyy')}</p>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="rounded-2xl shadow-md border-0 bg-gradient-to-br from-primary/10 to-primary/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Enrollment
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center">
                  <p className="text-4xl font-bold text-primary">{students.length}</p>
                  <p className="text-sm text-muted-foreground mt-1">Total Students</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}