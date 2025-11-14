import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, addDoc, doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Scan, Clock, CheckCircle2, AlertCircle, XCircle, Users } from 'lucide-react';
import { toast } from 'sonner';
import { AttendanceRecord, Schedule, Student } from '../lib/types';
import { sendAttendanceNotification } from '../lib/notifications';
import { sendAttendanceNotification } from '../lib/notifications';

interface ClassroomScannerProps {
  room: string;
  teacherId?: string;
}

export function ClassroomScanner({ room, teacherId }: ClassroomScannerProps) {
  const [rfidInput, setRfidInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeSchedule, setActiveSchedule] = useState<Schedule | null>(null);
  const [scannedStudents, setScannedStudents] = useState<AttendanceRecord[]>([]);
  const [expectedStudentCount, setExpectedStudentCount] = useState(0);

  useEffect(() => {
    loadActiveSchedule();
    const interval = setInterval(loadActiveSchedule, 60000); // Refresh every minute
    return () => clearInterval(interval);
  }, [room, teacherId]);

  const loadActiveSchedule = async () => {
    try {
      const now = new Date();
      const currentDay = now.toLocaleDateString('en-US', { weekday: 'long' });
      const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

      // Find schedule for current day, room, and time
      const schedulesRef = collection(db, 'schedules');
      const q = query(
        schedulesRef,
        where('room', '==', room)
      );

      const snapshot = await getDocs(q);
      let matchingSchedule: Schedule | null = null;

      snapshot.docs.forEach(doc => {
        const data = doc.data() as Schedule;
        const days = Array.isArray(data.dayOfWeek) ? data.dayOfWeek : [data.dayOfWeek];
        
        if (days.includes(currentDay) && isTimeInRange(currentTime, data.startTime, data.endTime)) {
          matchingSchedule = { id: doc.id, ...data } as Schedule;
        }
      });

      setActiveSchedule(matchingSchedule);
      
      if (matchingSchedule) {
        setExpectedStudentCount(matchingSchedule.studentIds.length);
        await loadTodayAttendance(matchingSchedule.id);
      } else {
        setExpectedStudentCount(0);
        setScannedStudents([]);
      }
    } catch (error) {
      console.error('Error loading active schedule:', error);
    }
  };

  const loadTodayAttendance = async (scheduleId: string) => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const attendanceRef = collection(db, 'attendance');
      const q = query(
        attendanceRef,
        where('scheduleId', '==', scheduleId),
        where('date', '>=', today),
        where('date', '<', tomorrow)
      );

      const snapshot = await getDocs(q);
      const records = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as AttendanceRecord[];

      setScannedStudents(records);
    } catch (error) {
      console.error('Error loading attendance:', error);
    }
  };

  const isTimeInRange = (currentTime: string, startTime: string, endTime: string): boolean => {
    const current = timeToMinutes(currentTime);
    const start = timeToMinutes(startTime);
    const end = timeToMinutes(endTime);
    // Consider class active from 30 mins before start to end time
    return current >= (start - 30) && current <= end;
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

  const handleScan = async () => {
    if (!rfidInput.trim()) {
      toast.error('Please scan or enter an RFID tag');
      return;
    }

    if (!activeSchedule) {
      toast.error('No active class session in this room');
      setRfidInput('');
      return;
    }

    setLoading(true);

    try {
      // Find student by RFID tag
      const studentsRef = collection(db, 'students');
      const q = query(studentsRef, where('rfidTag', '==', rfidInput.trim()));
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        toast.error('RFID tag not found. Please register this card first.');
        setRfidInput('');
        setLoading(false);
        return;
      }

      const studentDoc = snapshot.docs[0];
      const student = { id: studentDoc.id, ...studentDoc.data() } as Student;

      // Check if student is enrolled in this class
      if (!activeSchedule.studentIds.includes(student.id)) {
        toast.error(`${student.firstName} ${student.lastName} is not enrolled in this class`);
        setRfidInput('');
        setLoading(false);
        return;
      }

      // Check if already scanned today
      const alreadyScanned = scannedStudents.find(r => r.studentId === student.id);
      if (alreadyScanned) {
        toast.info(`${student.firstName} ${student.lastName} already scanned - ${alreadyScanned.status.toUpperCase()}`);
        setRfidInput('');
        setLoading(false);
        return;
      }

      // Get teacher info
      const teacherDoc = await getDoc(doc(db, 'teachers', activeSchedule.teacherId));
      const teacherData = teacherDoc.data();
      const teacherName = teacherData ? `${teacherData.firstName} ${teacherData.lastName}` : 'Unknown';

      // Calculate attendance status
      const scanTime = new Date();
      const { status, minutesLate } = calculateStatus(scanTime, activeSchedule.startTime);

      // Create attendance record
      const attendanceRecord: Omit<AttendanceRecord, 'id'> = {
        studentId: student.id,
        studentName: `${student.firstName} ${student.lastName}`,
        studentNumber: student.studentNumber,
        rfidTag: student.rfidTag!,
        scheduleId: activeSchedule.id,
        courseId: activeSchedule.courseId,
        courseName: activeSchedule.courseName || '',
        courseCode: activeSchedule.courseCode || '',
        teacherId: activeSchedule.teacherId,
        teacherName,
        classStartTime: activeSchedule.startTime,
        scanTime,
        status,
        minutesLate: status === 'present' && minutesLate <= 0 ? 0 : minutesLate,
        date: new Date(),
        academicYear: activeSchedule.academicYear,
        semester: activeSchedule.semester,
        room: activeSchedule.room,
        createdAt: new Date(),
      };

      // Save to Firestore
      const docRef = await addDoc(collection(db, 'attendance'), attendanceRecord);
      const newRecord = { id: docRef.id, ...attendanceRecord };
      setScannedStudents(prev => [...prev, newRecord]);

      // Send notifications to parent and teacher
      try {
        await sendAttendanceNotification({
          studentId: student.id,
          studentName: `${student.firstName} ${student.lastName}`,
          teacherId: activeSchedule.teacherId,
          teacherName,
          courseName: activeSchedule.courseName || '',
          courseCode: activeSchedule.courseCode || '',
          status,
          scanTime,
          minutesLate: status === 'present' && minutesLate <= 0 ? 0 : minutesLate,
        });
      } catch (notificationError) {
        console.error('Error sending attendance notification:', notificationError);
        // Don't fail the attendance marking if notification fails
      }

      // Send notifications to parent and teacher
      try {
        await sendAttendanceNotification({
          studentId: student.id,
          studentName: `${student.firstName} ${student.lastName}`,
          teacherId: activeSchedule.teacherId,
          teacherName,
          courseName: activeSchedule.courseName || '',
          courseCode: activeSchedule.courseCode || '',
          status,
          scanTime,
          minutesLate: status === 'present' && minutesLate <= 0 ? 0 : minutesLate,
        });
      } catch (notificationError) {
        console.error('Error sending attendance notification:', notificationError);
        // Don't fail the attendance marking if notification fails
      }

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
    } catch (error) {
      console.error('Error processing scan:', error);
      toast.error('Failed to process scan');
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleScan();
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'present':
        return 'bg-green-100 text-green-800 border-green-300';
      case 'late':
        return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'absent':
        return 'bg-red-100 text-red-800 border-red-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'present':
        return <CheckCircle2 className="h-4 w-4" />;
      case 'late':
        return <AlertCircle className="h-4 w-4" />;
      case 'absent':
        return <XCircle className="h-4 w-4" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="border-2 border-primary">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Scan className="h-6 w-6 text-primary" />
                Classroom Scanner
              </CardTitle>
              <CardDescription className="mt-2">
                Room: <span className="font-semibold">{room}</span>
              </CardDescription>
            </div>
            <div className="text-right">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                {new Date().toLocaleTimeString()}
              </div>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Active Class Info */}
      {activeSchedule ? (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-green-900">
                    {activeSchedule.courseName} ({activeSchedule.courseCode})
                  </h3>
                  <p className="text-sm text-green-700">
                    {activeSchedule.startTime} - {activeSchedule.endTime}
                  </p>
                </div>
                <Badge className="bg-green-600">Active Class</Badge>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <div className="flex items-center gap-1">
                  <Users className="h-4 w-4 text-green-700" />
                  <span className="text-green-700">
                    {scannedStudents.length} / {expectedStudentCount} scanned
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600" />
              <div>
                <p className="font-medium text-amber-900">No Active Class</p>
                <p className="text-sm text-amber-700">
                  No scheduled class in this room at this time
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Scanner Input */}
      <Card>
        <CardHeader>
          <CardTitle>Scan RFID Card</CardTitle>
          <CardDescription>
            Scan student RFID card or manually enter tag number
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={rfidInput}
              onChange={(e) => setRfidInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Scan RFID card or enter tag..."
              className="font-mono flex-1"
              autoFocus
              disabled={!activeSchedule || loading}
            />
            <Button 
              onClick={handleScan} 
              disabled={!activeSchedule || loading || !rfidInput.trim()}
              className="bg-primary hover:bg-primary/90"
            >
              <Scan className="h-4 w-4 mr-2" />
              Scan
            </Button>
          </div>
          {!activeSchedule && (
            <p className="text-xs text-muted-foreground">
              Scanner is disabled - waiting for active class session
            </p>
          )}
        </CardContent>
      </Card>

      {/* Scanned Students */}
      {activeSchedule && (
        <Card>
          <CardHeader>
            <CardTitle>Today's Attendance</CardTitle>
            <CardDescription>
              {scannedStudents.length} of {expectedStudentCount} students scanned
            </CardDescription>
          </CardHeader>
          <CardContent>
            {scannedStudents.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No students scanned yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {scannedStudents
                  .sort((a, b) => b.scanTime.getTime() - a.scanTime.getTime())
                  .map((record) => (
                    <div
                      key={record.id}
                      className={`flex items-center justify-between p-3 rounded-lg border ${getStatusColor(record.status)}`}
                    >
                      <div className="flex items-center gap-3">
                        {getStatusIcon(record.status)}
                        <div>
                          <p className="font-medium">{record.studentName}</p>
                          <p className="text-xs opacity-75">{record.studentNumber}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge variant="outline" className="mb-1">
                          {record.status.toUpperCase()}
                        </Badge>
                        <p className="text-xs opacity-75">
                          {new Date(record.scanTime).toLocaleTimeString()}
                        </p>
                        {record.minutesLate && record.minutesLate > 0 && (
                          <p className="text-xs opacity-75">
                            +{record.minutesLate} min
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}