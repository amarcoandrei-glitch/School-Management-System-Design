import React, { useState, useEffect } from 'react';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, where, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { safeToDate } from '../lib/firestore';
import { Schedule, Course, StudentData, Teacher, Department } from '../lib/types';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { Checkbox } from './ui/checkbox';
import { Calendar, Plus, Pencil, Trash2, Search, Clock, Users, AlertCircle } from 'lucide-react';
import { toast } from 'sonner@2.0.3';
import { format } from 'date-fns';
import { getProgramsByDepartment } from '../lib/departments';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { recalculateMultipleStudentFees, createBillingAccountForStudent } from '../lib/billingUtils';

interface ScheduleManagementProps {
  departmentId?: string; // Optional: if provided, filters by department (for Dean dashboard)
}

export function ScheduleManagement({ departmentId }: ScheduleManagementProps = {}) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<StudentData[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDepartment, setFilterDepartment] = useState(departmentId || 'all');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [studentProgramFilter, setStudentProgramFilter] = useState<string>('all');

  // Form state
  const [formData, setFormData] = useState({
    courseId: '',
    teacherId: '',
    dayOfWeek: [] as string[], // Changed to array for multiple days
    startTime: '08:00',
    endTime: '09:30',
    room: '',
    semester: '1st Semester',
    academicYear: new Date().getFullYear() + '-' + (new Date().getFullYear() + 1),
    startDate: '',
    endDate: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    // Update filter when departmentId prop changes
    if (departmentId) {
      setFilterDepartment(departmentId);
    }
  }, [departmentId]);

  const loadData = async () => {
    try {
      setLoading(true);

      // Load departments
      const deptSnapshot = await getDocs(collection(db, 'departments'));
      const deptData = deptSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: safeToDate(doc.data().createdAt) || new Date(),
        updatedAt: safeToDate(doc.data().updatedAt) || new Date(),
      })) as Department[];
      setDepartments(deptData);

      // Load courses
      const coursesSnapshot = await getDocs(collection(db, 'courses'));
      const coursesData = coursesSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: safeToDate(doc.data().createdAt) || new Date(),
        updatedAt: safeToDate(doc.data().updatedAt) || new Date(),
      })) as Course[];
      setCourses(coursesData);

      // Load approved students only (include 'active' status as well)
      const studentsSnapshot = await getDocs(collection(db, 'students'));
      const studentsData = studentsSnapshot.docs
        .map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            createdAt: safeToDate(data.createdAt) || new Date(),
            updatedAt: safeToDate(data.updatedAt) || new Date(),
            enrollmentDate: safeToDate(data.enrollmentDate),
            dateOfBirth: safeToDate(data.dateOfBirth),
          };
        })
        .filter(s => 
          s.enrollmentStatus === 'approved' || 
          s.enrollmentStatus === 'enrolled' || 
          s.enrollmentStatus === 'active'
        ) as StudentData[];
      setStudents(studentsData);

      // Load teachers
      const teachersSnapshot = await getDocs(collection(db, 'teachers'));
      const teachersData = teachersSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: safeToDate(doc.data().createdAt) || new Date(),
        updatedAt: safeToDate(doc.data().updatedAt) || new Date(),
      })) as Teacher[];
      setTeachers(teachersData);

      // Load schedules
      const schedulesSnapshot = await getDocs(collection(db, 'schedules'));
      const schedulesData = schedulesSnapshot.docs.map(doc => {
        const data = doc.data();
        const course = coursesData.find(c => c.id === data.courseId);
        const teacher = teachersData.find(t => t.id === data.teacherId);
        return {
          id: doc.id,
          ...data,
          courseName: course?.name || 'Unknown Course',
          courseCode: course?.code || '',
          teacherName: teacher ? `${teacher.firstName} ${teacher.lastName}` : 'Unassigned',
          createdAt: safeToDate(data.createdAt) || new Date(),
          updatedAt: safeToDate(data.updatedAt) || new Date(),
          startDate: safeToDate(data.startDate),
          endDate: safeToDate(data.endDate),
        };
      }) as Schedule[];
      setSchedules(schedulesData);
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Failed to load schedules');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.courseId || !formData.teacherId || selectedStudents.length === 0) {
      toast.error('Please select course, teacher, and at least one student');
      return;
    }

    if (formData.dayOfWeek.length === 0) {
      toast.error('Please select at least one day of the week');
      return;
    }

    try {
      const course = courses.find(c => c.id === formData.courseId);
      const teacher = teachers.find(t => t.id === formData.teacherId);

      // Track which students are affected for billing recalculation
      let affectedStudentIds = [...selectedStudents];
      
      if (editingSchedule) {
        // For updates, include students who were removed
        const removedStudents = editingSchedule.studentIds.filter(
          id => !selectedStudents.includes(id)
        );
        affectedStudentIds = [...new Set([...affectedStudentIds, ...removedStudents])];
        
        // Update existing schedule
        await updateDoc(doc(db, 'schedules', editingSchedule.id), {
          ...formData,
          studentIds: selectedStudents,
          courseName: course?.name || '',
          courseCode: course?.code || '',
          teacherName: teacher ? `${teacher.firstName} ${teacher.lastName}` : '',
          departmentId: course?.departmentId || '',
          startDate: formData.startDate ? Timestamp.fromDate(new Date(formData.startDate)) : null,
          endDate: formData.endDate ? Timestamp.fromDate(new Date(formData.endDate)) : null,
          updatedAt: Timestamp.now(),
        });
        toast.success('Schedule updated successfully');
      } else {
        // Create new schedule
        await addDoc(collection(db, 'schedules'), {
          ...formData,
          studentIds: selectedStudents,
          courseName: course?.name || '',
          courseCode: course?.code || '',
          teacherName: teacher ? `${teacher.firstName} ${teacher.lastName}` : '',
          departmentId: course?.departmentId || '',
          startDate: formData.startDate ? Timestamp.fromDate(new Date(formData.startDate)) : null,
          endDate: formData.endDate ? Timestamp.fromDate(new Date(formData.endDate)) : null,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        });
        toast.success('Schedule created successfully');
      }

      // Create billing accounts and recalculate fees for all affected students
      if (affectedStudentIds.length > 0) {
        toast.info('Setting up student billing...');
        try {
          // First, ensure all students have billing accounts
          for (const studentId of affectedStudentIds) {
            try {
              await createBillingAccountForStudent(studentId);
            } catch (error) {
              console.warn(`Could not create billing account for ${studentId}:`, error);
              // Continue with other students even if one fails
            }
          }
          
          // Then recalculate fees for all students
          await recalculateMultipleStudentFees(affectedStudentIds);
          toast.success('Student billing updated based on enrolled courses');
        } catch (billingError) {
          console.error('Error updating billing:', billingError);
          toast.warning('Schedule saved, but some billing updates failed. Use the Business Office sync feature.');
        }
      }

      setIsCreateDialogOpen(false);
      setEditingSchedule(null);
      resetForm();
      loadData();
    } catch (error) {
      console.error('Error saving schedule:', error);
      toast.error('Failed to save schedule');
    }
  };

  const handleEdit = (schedule: Schedule) => {
    setEditingSchedule(schedule);
    setFormData({
      courseId: schedule.courseId,
      teacherId: schedule.teacherId,
      dayOfWeek: Array.isArray(schedule.dayOfWeek) ? schedule.dayOfWeek : [schedule.dayOfWeek], // Handle both old (string) and new (array) format
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      room: schedule.room,
      semester: schedule.semester,
      academicYear: schedule.academicYear,
      startDate: schedule.startDate ? format(schedule.startDate, 'yyyy-MM-dd') : '',
      endDate: schedule.endDate ? format(schedule.endDate, 'yyyy-MM-dd') : '',
    });
    setSelectedStudents(schedule.studentIds);
    setIsCreateDialogOpen(true);
  };

  const handleDelete = async (scheduleId: string) => {
    if (!confirm('Are you sure you want to delete this schedule?')) {
      return;
    }

    try {
      // Get the schedule to find affected students
      const scheduleToDelete = schedules.find(s => s.id === scheduleId);
      const affectedStudentIds = scheduleToDelete?.studentIds || [];

      await deleteDoc(doc(db, 'schedules', scheduleId));
      toast.success('Schedule deleted successfully');

      // Recalculate billing for students who were in this schedule
      if (affectedStudentIds.length > 0) {
        try {
          await recalculateMultipleStudentFees(affectedStudentIds);
          toast.success('Student billing updated');
        } catch (billingError) {
          console.error('Error recalculating billing:', billingError);
          toast.error('Schedule deleted, but failed to update billing. Please contact Business Office.');
        }
      }

      loadData();
    } catch (error) {
      console.error('Error deleting schedule:', error);
      toast.error('Failed to delete schedule');
    }
  };

  const resetForm = () => {
    setFormData({
      courseId: '',
      teacherId: '',
      dayOfWeek: [], // Reset to empty array
      startTime: '08:00',
      endTime: '09:30',
      room: '',
      semester: '1st Semester',
      academicYear: new Date().getFullYear() + '-' + (new Date().getFullYear() + 1),
      startDate: '',
      endDate: '',
    });
    setSelectedStudents([]);
    setStudentProgramFilter('all');
  };

  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudents(prev =>
      prev.includes(studentId)
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const toggleDaySelection = (day: string) => {
    setFormData(prev => ({
      ...prev,
      dayOfWeek: prev.dayOfWeek.includes(day)
        ? prev.dayOfWeek.filter(d => d !== day)
        : [...prev.dayOfWeek, day]
    }));
  };

  const toggleAllStudents = () => {
    if (selectedStudents.length === filteredStudentsForSelection.length) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(filteredStudentsForSelection.map(s => s.id));
    }
  };

  const selectedCourse = courses.find(c => c.id === formData.courseId);
  
  // Filter teachers by the selected course's department
  const filteredTeachersForSelection = teachers.filter(t => 
    selectedCourse ? t.departmentId === selectedCourse.departmentId : true
  );
  
  // Helper function to extract program code from full program string
  const extractProgramCode = (program?: string) => {
    if (!program) return null;
    const match = program.match(/\(([^)]+)\)/);
    return match ? match[1] : program;
  };

  // Helper function to normalize year level for flexible matching
  const normalizeYearLevel = (yearLevel?: string) => {
    if (!yearLevel) return null;
    const yl = yearLevel.toString().toLowerCase();
    
    // Map all variations to standard format
    if (yl === '1st' || yl === '1' || yl === 'first' || yl === 'year 1') return '1st Year';
    if (yl === '2nd' || yl === '2' || yl === 'second' || yl === 'year 2') return '2nd Year';
    if (yl === '3rd' || yl === '3' || yl === 'third' || yl === 'year 3') return '3rd Year';
    if (yl === '4th' || yl === '4' || yl === 'fourth' || yl === 'year 4') return '4th Year';
    
    return yearLevel; // Return as-is if already in correct format or unknown
  };

  // Filter students by the selected course's year level, department, AND program
  const filteredStudentsForSelection = students.filter(s => {
    if (!selectedCourse) return false;
    
    // Normalize both student and course year levels for comparison
    const studentYearLevel = normalizeYearLevel(s.yearLevel || s.gradeLevel);
    const courseYearLevel = normalizeYearLevel(selectedCourse.yearLevel);
    
    const matchesYearLevel = studentYearLevel === courseYearLevel;
    const matchesDepartment = s.departmentId === selectedCourse.departmentId;
    
    // Also accept "active" as valid enrollment status (will be normalized in backend)
    const hasValidStatus = 
      s.enrollmentStatus === 'approved' || 
      s.enrollmentStatus === 'enrolled' ||
      s.enrollmentStatus === 'active';
    
    // Use manual program filter if set, otherwise use course's program
    let matchesProgram = true;
    
    if (studentProgramFilter === 'all') {
      // When "all" is selected, either show all or match course's program if set
      matchesProgram = !selectedCourse.program || s.program === selectedCourse.program;
    } else {
      // When specific program is selected, compare by program code for flexibility
      const studentProgramCode = extractProgramCode(s.program);
      const filterProgramCode = extractProgramCode(studentProgramFilter);
      
      // Try exact match first, then code match
      matchesProgram = s.program === studentProgramFilter || 
                      (studentProgramCode && filterProgramCode && studentProgramCode === filterProgramCode);
    }
    
    return matchesYearLevel && matchesDepartment && matchesProgram && hasValidStatus;
  });

  // Debug logging (can be removed after testing)
  if (selectedCourse && formData.courseId) {
    console.log('=== SCHEDULE STUDENT FILTERING DEBUG ===');
    console.log('Selected Course:', {
      name: selectedCourse.name,
      code: selectedCourse.code,
      yearLevel: selectedCourse.yearLevel,
      normalizedYearLevel: normalizeYearLevel(selectedCourse.yearLevel),
      departmentId: selectedCourse.departmentId,
      program: selectedCourse.program
    });
    console.log('Program Filter:', studentProgramFilter);
    console.log('Total Students:', students.length);
    console.log('Filtered Students:', filteredStudentsForSelection.length);
    
    // Show first few students for debugging
    console.log('Sample Students (first 3):', students.slice(0, 3).map(s => ({
      name: s.firstName + ' ' + s.lastName,
      yearLevel: s.yearLevel || s.gradeLevel,
      normalizedYearLevel: normalizeYearLevel(s.yearLevel || s.gradeLevel),
      departmentId: s.departmentId,
      enrollmentStatus: s.enrollmentStatus,
      program: s.program,
      programCode: extractProgramCode(s.program)
    })));
    
    // Show why students are filtered out (using normalized year levels)
    const matchingYearLevel = students.filter(s => {
      const studentYL = normalizeYearLevel(s.yearLevel || s.gradeLevel);
      const courseYL = normalizeYearLevel(selectedCourse.yearLevel);
      return studentYL === courseYL;
    });
    const matchingDepartment = matchingYearLevel.filter(s => 
      s.departmentId === selectedCourse.departmentId
    );
    const matchingStatus = matchingDepartment.filter(s =>
      s.enrollmentStatus === 'approved' || 
      s.enrollmentStatus === 'enrolled' ||
      s.enrollmentStatus === 'active'
    );
    
    console.log('Students matching year level (normalized):', matchingYearLevel.length);
    console.log('Students matching department:', matchingDepartment.length);
    console.log('Students with valid status:', matchingStatus.length);
    console.log('Students matching all criteria:', filteredStudentsForSelection.length);
  }

  const filteredSchedules = schedules.filter(schedule => {
    const matchesSearch =
      schedule.courseName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      schedule.courseCode?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      schedule.teacherName?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDepartment = filterDepartment === 'all' || schedule.departmentId === filterDepartment;

    return matchesSearch && matchesDepartment;
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-6 w-6 text-[#1B5E20]" />
                Schedule Management
              </CardTitle>
              <CardDescription>
                Create class schedules and assign teachers to students
              </CardDescription>
            </div>
            <Dialog
              open={isCreateDialogOpen}
              onOpenChange={(open) => {
                setIsCreateDialogOpen(open);
                if (!open) {
                  setEditingSchedule(null);
                  resetForm();
                }
              }}
            >
              <DialogTrigger asChild>
                <Button className="bg-[#1B5E20] hover:bg-[#2E7D32]">
                  <Plus className="mr-2 h-4 w-4" />
                  Create Schedule
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>
                    {editingSchedule ? 'Edit Schedule' : 'Create New Schedule'}
                  </DialogTitle>
                  <DialogDescription>
                    Assign a course, teacher, and students to a time slot
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit}>
                  <div className="grid gap-4 py-4">
                    {/* Alert for no students */}
                    {formData.courseId && filteredStudentsForSelection.length === 0 && (
                      <Alert variant="destructive">
                        <AlertCircle className="h-4 w-4" />
                        <AlertTitle>No Students Found</AlertTitle>
                        <AlertDescription className="text-xs space-y-1">
                          <p>No students match the selected criteria. Students must have:</p>
                          <ul className="list-disc list-inside ml-2 mt-1">
                            <li>Department: {selectedCourse?.departmentName || selectedCourse?.departmentId}</li>
                            <li>Year Level: {selectedCourse?.yearLevel}</li>
                            {studentProgramFilter !== 'all' && (
                              <li>Program: {extractProgramCode(studentProgramFilter)}</li>
                            )}
                            <li>Status: approved or enrolled</li>
                          </ul>
                          <p className="mt-2">
                            <strong>Fix:</strong> Check Firestore students collection and ensure students have
                            these fields set correctly. See SCHEDULE_STUDENT_TROUBLESHOOTING.md for detailed help.
                          </p>
                        </AlertDescription>
                      </Alert>
                    )}

                    {/* Course and Teacher Selection */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="course">Course *</Label>
                        <Select
                          value={formData.courseId}
                          onValueChange={(value) => {
                            // Reset teacher, students, and program filter when course changes
                            setFormData({ ...formData, courseId: value, teacherId: '' });
                            setSelectedStudents([]);
                            setStudentProgramFilter('all');
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select course" />
                          </SelectTrigger>
                          <SelectContent>
                            {courses.map((course) => (
                              <SelectItem key={course.id} value={course.id}>
                                {course.code} - {course.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="teacher">Teacher *</Label>
                        <Select
                          value={formData.teacherId}
                          onValueChange={(value) => setFormData({ ...formData, teacherId: value })}
                          disabled={!formData.courseId}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={formData.courseId ? "Select teacher" : "Select course first"} />
                          </SelectTrigger>
                          <SelectContent>
                            {filteredTeachersForSelection.length === 0 ? (
                              <div className="px-2 py-1.5 text-sm text-muted-foreground">
                                No teachers available in this department
                              </div>
                            ) : (
                              filteredTeachersForSelection.map((teacher) => (
                                <SelectItem key={teacher.id} value={teacher.id}>
                                  {teacher.firstName} {teacher.lastName}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                        {formData.courseId && selectedCourse && (
                          <p className="text-xs text-muted-foreground">
                            Showing teachers from {selectedCourse.departmentName || 'selected department'}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Schedule Details */}
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="dayOfWeek">Days of Week *</Label>
                        <div className="space-y-2 border rounded-md p-3">
                          {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day) => (
                            <div key={day} className="flex items-center space-x-2">
                              <Checkbox
                                id={`day-${day}`}
                                checked={formData.dayOfWeek.includes(day)}
                                onCheckedChange={() => toggleDaySelection(day)}
                              />
                              <label
                                htmlFor={`day-${day}`}
                                className="text-sm cursor-pointer"
                              >
                                {day}
                              </label>
                            </div>
                          ))}
                        </div>
                        {formData.dayOfWeek.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {formData.dayOfWeek.map((day) => (
                              <Badge key={day} variant="secondary" className="text-xs">
                                {day.substring(0, 3)}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="startTime">Start Time *</Label>
                        <Input
                          id="startTime"
                          type="time"
                          value={formData.startTime}
                          onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="endTime">End Time *</Label>
                        <Input
                          id="endTime"
                          type="time"
                          value={formData.endTime}
                          onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="room">Room *</Label>
                        <Input
                          id="room"
                          value={formData.room}
                          onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                          placeholder="e.g., Room 101"
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="semester">Semester *</Label>
                        <Select
                          value={formData.semester}
                          onValueChange={(value) => setFormData({ ...formData, semester: value })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="1st Semester">1st Semester</SelectItem>
                            <SelectItem value="2nd Semester">2nd Semester</SelectItem>
                            <SelectItem value="Summer">Summer</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="academicYear">Academic Year *</Label>
                        <Input
                          id="academicYear"
                          value={formData.academicYear}
                          onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                          placeholder="e.g., 2024-2025"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="startDate">Course Start Date</Label>
                        <Input
                          id="startDate"
                          type="date"
                          value={formData.startDate}
                          onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="endDate">Course End Date</Label>
                        <Input
                          id="endDate"
                          type="date"
                          value={formData.endDate}
                          onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                        />
                      </div>
                    </div>

                    {/* Student Selection */}
                    {formData.courseId && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label>
                            Select Students ({selectedStudents.length} selected)
                          </Label>
                          <div className="flex gap-2">
                            {filteredStudentsForSelection.length === 0 && selectedCourse && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const matchingYearLevel = students.filter(s => 
                                    s.gradeLevel === selectedCourse.yearLevel || s.yearLevel === selectedCourse.yearLevel
                                  );
                                  const matchingDepartment = matchingYearLevel.filter(s => 
                                    s.departmentId === selectedCourse.departmentId
                                  );
                                  
                                  let message = '🔍 STUDENT FILTER DEBUG:\n\n';
                                  message += `Total Students: ${students.length}\n`;
                                  message += `✓ Matching Year Level (${selectedCourse.yearLevel}): ${matchingYearLevel.length}\n`;
                                  message += `✓ Matching Department (${selectedCourse.departmentId}): ${matchingDepartment.length}\n`;
                                  message += `✓ Matching All Filters: ${filteredStudentsForSelection.length}\n\n`;
                                  
                                  if (matchingYearLevel.length === 0) {
                                    message += '❌ ISSUE: No students have yearLevel/gradeLevel = "' + selectedCourse.yearLevel + '"\n';
                                    message += 'FIX: Set student yearLevel to "' + selectedCourse.yearLevel + '" in Firestore\n';
                                  } else if (matchingDepartment.length === 0) {
                                    message += '❌ ISSUE: No students have departmentId = "' + selectedCourse.departmentId + '"\n';
                                    message += 'FIX: Set student departmentId to "' + selectedCourse.departmentId + '" (lowercase!) in Firestore\n';
                                  } else {
                                    message += '❌ ISSUE: Students filtered out by program filter\n';
                                    message += 'FIX: Check student program field matches filter, or select "All Programs"\n';
                                  }
                                  
                                  message += '\nSee QUICK_FIX_NO_STUDENTS_IN_SCHEDULE.md for detailed help';
                                  
                                  alert(message);
                                  console.log(message);
                                }}
                                className="text-xs"
                              >
                                <AlertCircle className="h-3 w-3 mr-1" />
                                Why No Students?
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={toggleAllStudents}
                              disabled={filteredStudentsForSelection.length === 0}
                            >
                              {selectedStudents.length === filteredStudentsForSelection.length
                                ? 'Deselect All'
                                : 'Select All'}
                            </Button>
                          </div>
                        </div>
                        
                        {/* Program Filter */}
                        {selectedCourse && selectedCourse.departmentId && (
                          <div className="space-y-2">
                            <Label htmlFor="programFilter" className="text-sm">Filter by Program</Label>
                            <Select value={studentProgramFilter} onValueChange={setStudentProgramFilter}>
                              <SelectTrigger id="programFilter" className="h-9">
                                <SelectValue placeholder="All Programs" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="all">All Programs</SelectItem>
                                {getProgramsByDepartment(selectedCourse.departmentId).map((program) => {
                                  const match = program.match(/\(([^)]+)\)/);
                                  const code = match ? match[1] : program;
                                  return (
                                    <SelectItem key={program} value={program}>
                                      {code} - {program.split('(')[0].trim()}
                                    </SelectItem>
                                  );
                                })}
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                        
                        {selectedCourse && (
                          <>
                            <p className="text-xs text-muted-foreground">
                              Showing {selectedCourse.yearLevel} students from {selectedCourse.departmentName || 'selected department'}
                              {studentProgramFilter !== 'all' && ` - ${studentProgramFilter.match(/\(([^)]+)\)/)?.[1] || studentProgramFilter}`}
                            </p>
                            
                            {/* Real-time Diagnostic Panel */}
                            <div className="bg-blue-50 border border-blue-200 rounded-md p-3 space-y-1 text-xs">
                              <p className="font-semibold text-blue-900">📊 Real-time Filter Status:</p>
                              <div className="grid grid-cols-2 gap-2 mt-2">
                                <div>
                                  <p className="text-blue-700">Total Students Loaded:</p>
                                  <p className="font-bold text-blue-900">{students.length}</p>
                                </div>
                                <div>
                                  <p className="text-blue-700">After All Filters:</p>
                                  <p className="font-bold text-blue-900">{filteredStudentsForSelection.length}</p>
                                </div>
                                <div className="col-span-2 mt-1 pt-2 border-t border-blue-200">
                                  <p className="text-blue-700 mb-1">Course Requirements:</p>
                                  <ul className="list-disc list-inside space-y-0.5 text-blue-800">
                                    <li>Department: <strong>{selectedCourse.departmentId}</strong></li>
                                    <li>Year Level: <strong>{selectedCourse.yearLevel}</strong></li>
                                    <li>Program Filter: <strong>{studentProgramFilter === 'all' ? 'All Programs' : extractProgramCode(studentProgramFilter)}</strong></li>
                                  </ul>
                                </div>
                                {students.length > 0 && filteredStudentsForSelection.length === 0 && (
                                  <div className="col-span-2 mt-2 pt-2 border-t border-blue-200 bg-yellow-50 -mx-3 -mb-3 p-2 rounded-b-md">
                                    <p className="text-yellow-800 font-semibold">⚠️ Students exist but don't match filters!</p>
                                    <p className="text-yellow-700 mt-1">Check console (F12) for details or click "Why No Students?" above</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </>
                        )}
                        <div className="max-h-60 overflow-y-auto rounded-md border p-4">
                          {filteredStudentsForSelection.length === 0 ? (
                            <div className="text-sm text-gray-500 space-y-3">
                              <p className="font-medium">
                                No students found matching the filter criteria.
                              </p>
                              <div className="bg-muted/50 rounded-md p-3 space-y-1.5 text-xs">
                                <p><strong>Required filters:</strong></p>
                                <ul className="list-disc list-inside space-y-1 ml-2">
                                  <li>Year Level: {selectedCourse?.yearLevel}</li>
                                  <li>Department: {selectedCourse?.departmentName || selectedCourse?.departmentId}</li>
                                  {studentProgramFilter !== 'all' && (
                                    <li>Program: {extractProgramCode(studentProgramFilter) || studentProgramFilter}</li>
                                  )}
                                </ul>
                                <p className="mt-2 text-muted-foreground">
                                  Check browser console for detailed debugging information.
                                  Make sure students are enrolled with matching department, year level, and program.
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {filteredStudentsForSelection.map((student) => {
                                // Handle both old and new field formats for student display
                                const studentNumber = student.studentNumber || student.studentId || 'N/A';
                                const firstName = student.firstName || student.name?.split(' ')[0] || '';
                                const lastName = student.lastName || student.name?.split(' ').slice(1).join(' ') || '';
                                const fullName = firstName && lastName ? `${firstName} ${lastName}` : student.name || student.fullName || 'N/A';
                                
                                // Extract program code
                                const extractProgramCode = (program?: string) => {
                                  if (!program) return null;
                                  const match = program.match(/\(([^)]+)\)/);
                                  return match ? match[1] : program;
                                };
                                const programCode = extractProgramCode(student.program);
                                
                                return (
                                  <div
                                    key={student.id}
                                    className="flex items-center space-x-2"
                                  >
                                    <Checkbox
                                      id={`student-${student.id}`}
                                      checked={selectedStudents.includes(student.id)}
                                      onCheckedChange={() => toggleStudentSelection(student.id)}
                                    />
                                    <label
                                      htmlFor={`student-${student.id}`}
                                      className="flex-1 cursor-pointer text-sm flex items-center gap-2"
                                    >
                                      <span>{fullName} - {studentNumber}</span>
                                      {programCode && (
                                        <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/20">
                                          {programCode}
                                        </Badge>
                                      )}
                                    </label>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setIsCreateDialogOpen(false);
                        setEditingSchedule(null);
                        resetForm();
                      }}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" className="bg-[#1B5E20] hover:bg-[#2E7D32]">
                      {editingSchedule ? 'Update Schedule' : 'Create Schedule'}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {/* Billing Integration Info */}
          <Alert className="mb-6 border-green-200 bg-green-50">
            <AlertCircle className="h-4 w-4 text-green-600" />
            <AlertTitle className="text-green-900">Automatic Billing Integration</AlertTitle>
            <AlertDescription className="text-green-800 text-sm">
              When you assign students to schedules, billing accounts are automatically created and course fees are calculated. 
              Students can then make payments at the Business Office to unlock their class schedules.
            </AlertDescription>
          </Alert>

          {/* Filters */}
          <div className="mb-6 grid gap-4 md:grid-cols-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="Search schedules..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={filterDepartment} onValueChange={setFilterDepartment}>
              <SelectTrigger>
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Schedules Table */}
          {loading ? (
            <div className="py-8 text-center text-gray-500">Loading schedules...</div>
          ) : filteredSchedules.length === 0 ? (
            <div className="py-8 text-center text-gray-500">
              No schedules found. Create your first schedule to get started.
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course</TableHead>
                    <TableHead>Teacher</TableHead>
                    <TableHead>Schedule</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Students</TableHead>
                    <TableHead>Semester</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSchedules.map((schedule) => (
                    <TableRow key={schedule.id}>
                      <TableCell>
                        <div>
                          <div className="font-mono text-sm">{schedule.courseCode}</div>
                          <div className="text-sm">{schedule.courseName}</div>
                        </div>
                      </TableCell>
                      <TableCell>{schedule.teacherName}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-gray-400" />
                          <div className="text-sm">
                            <div className="flex flex-wrap gap-1">
                              {Array.isArray(schedule.dayOfWeek) ? (
                                schedule.dayOfWeek.map((day) => (
                                  <Badge key={day} variant="outline" className="text-xs">
                                    {day.substring(0, 3)}
                                  </Badge>
                                ))
                              ) : (
                                <Badge variant="outline" className="text-xs">
                                  {schedule.dayOfWeek.substring(0, 3)}
                                </Badge>
                              )}
                            </div>
                            <div className="text-gray-500 mt-1">
                              {schedule.startTime} - {schedule.endTime}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{schedule.room}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Users className="h-4 w-4 text-gray-400" />
                          <span className="text-sm">{schedule.studentIds.length}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <div>{schedule.semester}</div>
                          <div className="text-gray-500">{schedule.academicYear}</div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(schedule)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(schedule.id)}
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </div>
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