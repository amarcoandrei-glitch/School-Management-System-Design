import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, orderBy, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Calendar, Clock, CheckCircle2, AlertCircle, XCircle, Download, Filter, Users, TrendingUp } from 'lucide-react';
import { AttendanceRecord, Schedule } from '../lib/types';

interface AttendanceManagementProps {
  teacherId?: string;
  studentId?: string;
  courseId?: string;
}

export function AttendanceManagement({ teacherId, studentId, courseId }: AttendanceManagementProps) {
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'present' | 'late' | 'absent'>('all');
  const [dateRange, setDateRange] = useState<'today' | 'week' | 'month' | 'all'>('week');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [courses, setCourses] = useState<Array<{ id: string; name: string; code: string }>>([]);

  useEffect(() => {
    loadAttendanceData();
  }, [teacherId, studentId, courseId, dateRange, selectedCourse]);

  const loadAttendanceData = async () => {
    try {
      setLoading(true);
      const attendanceRef = collection(db, 'attendance');
      let constraints: any[] = [];

      // Add filters based on props
      if (teacherId) {
        constraints.push(where('teacherId', '==', teacherId));
      }
      if (studentId) {
        constraints.push(where('studentId', '==', studentId));
      }
      if (courseId) {
        constraints.push(where('courseId', '==', courseId));
      }
      if (selectedCourse && selectedCourse !== 'all') {
        constraints.push(where('courseId', '==', selectedCourse));
      }

      // Add date filter
      if (dateRange !== 'all') {
        const now = new Date();
        let startDate = new Date();

        switch (dateRange) {
          case 'today':
            startDate.setHours(0, 0, 0, 0);
            break;
          case 'week':
            startDate.setDate(now.getDate() - 7);
            break;
          case 'month':
            startDate.setMonth(now.getMonth() - 1);
            break;
        }

        constraints.push(where('date', '>=', startDate));
      }

      const q = query(attendanceRef, ...constraints, orderBy('date', 'desc'));
      const snapshot = await getDocs(q);

      const records = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          date: data.date?.toDate ? data.date.toDate() : new Date(data.date),
          scanTime: data.scanTime?.toDate ? data.scanTime.toDate() : new Date(data.scanTime),
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt),
        };
      }) as AttendanceRecord[];

      setAttendanceRecords(records);

      // Extract unique courses
      const uniqueCourses = Array.from(
        new Set(records.map(r => `${r.courseId}|${r.courseName}|${r.courseCode}`))
      ).map(c => {
        const [id, name, code] = c.split('|');
        return { id, name, code };
      });
      setCourses(uniqueCourses);
    } catch (error) {
      console.error('Error loading attendance:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredRecords = attendanceRecords.filter(record => {
    if (filter === 'all') return true;
    return record.status === filter;
  });

  const getStatusBadge = (status: string) => {
    const config = {
      present: { variant: 'default' as const, label: 'Present', className: 'bg-green-600', icon: CheckCircle2 },
      late: { variant: 'secondary' as const, label: 'Late', className: 'bg-yellow-600', icon: AlertCircle },
      absent: { variant: 'destructive' as const, label: 'Absent', className: '', icon: XCircle }
    };
    const { variant, label, className, icon: Icon } = config[status as keyof typeof config] || config.present;
    return (
      <Badge variant={variant} className={`${className} flex items-center gap-1 w-fit`}>
        <Icon className="h-3 w-3" />
        {label}
      </Badge>
    );
  };

  const calculateStats = () => {
    const total = attendanceRecords.length;
    const present = attendanceRecords.filter(r => r.status === 'present').length;
    const late = attendanceRecords.filter(r => r.status === 'late').length;
    const absent = attendanceRecords.filter(r => r.status === 'absent').length;
    const attendanceRate = total > 0 ? ((present + late) / total * 100).toFixed(1) : '0';

    return { total, present, late, absent, attendanceRate };
  };

  const stats = calculateStats();

  const exportToCSV = () => {
    const headers = ['Date', 'Time', 'Student', 'Student Number', 'Course', 'Status', 'Minutes Late', 'Room'];
    const rows = filteredRecords.map(r => [
      new Date(r.date).toLocaleDateString(),
      new Date(r.scanTime).toLocaleTimeString(),
      r.studentName,
      r.studentNumber,
      `${r.courseCode} - ${r.courseName}`,
      r.status.toUpperCase(),
      r.minutesLate || '0',
      r.room
    ]);

    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${dateRange}-${Date.now()}.csv`;
    a.click();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading attendance records...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-muted-foreground">Total Records</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">{stats.total}</span>
              <Users className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-muted-foreground">Present</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-green-600">{stats.present}</span>
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-muted-foreground">Late</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-yellow-600">{stats.late}</span>
              <AlertCircle className="h-4 w-4 text-yellow-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-muted-foreground">Absent</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-red-600">{stats.absent}</span>
              <XCircle className="h-4 w-4 text-red-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-muted-foreground">Attendance Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-primary">{stats.attendanceRate}%</span>
              <TrendingUp className="h-4 w-4 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={filter} onValueChange={(value: any) => setFilter(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="present">Present</SelectItem>
                  <SelectItem value="late">Late</SelectItem>
                  <SelectItem value="absent">Absent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Date Range</Label>
              <Select value={dateRange} onValueChange={(value: any) => setDateRange(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="week">Last 7 Days</SelectItem>
                  <SelectItem value="month">Last 30 Days</SelectItem>
                  <SelectItem value="all">All Time</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {courses.length > 1 && (
              <div className="space-y-2">
                <Label>Course</Label>
                <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Courses</SelectItem>
                    {courses.map(course => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex items-end">
              <Button onClick={exportToCSV} variant="outline" className="w-full">
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Attendance Table */}
      <Card>
        <CardHeader>
          <CardTitle>Attendance Records</CardTitle>
          <CardDescription>
            Showing {filteredRecords.length} of {attendanceRecords.length} records
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredRecords.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No attendance records found</p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Time</TableHead>
                    {!studentId && <TableHead>Student</TableHead>}
                    <TableHead>Course</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Class Time</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Minutes Late</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRecords.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          {new Date(record.date).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          {new Date(record.scanTime).toLocaleTimeString()}
                        </div>
                      </TableCell>
                      {!studentId && (
                        <TableCell>
                          <div>
                            <p className="font-medium">{record.studentName}</p>
                            <p className="text-xs text-muted-foreground">{record.studentNumber}</p>
                          </div>
                        </TableCell>
                      )}
                      <TableCell>
                        <div>
                          <p className="font-medium text-sm">{record.courseCode}</p>
                          <p className="text-xs text-muted-foreground">{record.courseName}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{record.room}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">{record.classStartTime}</TableCell>
                      <TableCell>{getStatusBadge(record.status)}</TableCell>
                      <TableCell>
                        {record.minutesLate && record.minutesLate > 0 ? (
                          <span className="text-sm text-red-600">+{record.minutesLate} min</span>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
