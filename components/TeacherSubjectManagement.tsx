import React, { useState, useEffect } from 'react';
import { collection, getDocs, updateDoc, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { safeToDate } from '../lib/firestore';
import { Teacher, Course, Department } from '../lib/types';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { Checkbox } from './ui/checkbox';
import { BookOpen, Search, Users, GraduationCap } from 'lucide-react';
import { toast } from 'sonner@2.0.3';
import { ScrollArea } from './ui/scroll-area';

interface TeacherSubjectManagementProps {
  departmentId?: string; // Optional: if provided, filters by department (for Dean dashboard)
}

export function TeacherSubjectManagement({ departmentId }: TeacherSubjectManagementProps) {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDepartment, setFilterDepartment] = useState(departmentId || 'all');
  const [showTeachersWithoutDept, setShowTeachersWithoutDept] = useState(false);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);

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

      // Load teachers
      const teachersSnapshot = await getDocs(collection(db, 'teachers'));
      const teachersData = teachersSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: safeToDate(doc.data().createdAt) || new Date(),
        updatedAt: safeToDate(doc.data().updatedAt) || new Date(),
      })) as Teacher[];
      
      // Debug logging
      console.log('📚 Teacher Subject Management - Data Loaded:');
      console.log('Total teachers loaded:', teachersData.length);
      console.log('Teachers:', teachersData.map(t => ({
        name: `${t.firstName} ${t.lastName}`,
        email: t.email,
        departmentId: t.departmentId,
        employeeNumber: t.employeeNumber
      })));
      console.log('Departments:', deptData.map(d => ({ id: d.id, name: d.name })));
      console.log('Filter Department ID:', filterDepartment);
      
      // Check for teachers without department
      const teachersWithoutDept = teachersData.filter(t => !t.departmentId);
      if (teachersWithoutDept.length > 0) {
        console.warn('⚠️ Teachers without department:', teachersWithoutDept.map(t => ({
          name: `${t.firstName} ${t.lastName}`,
          email: t.email
        })));
      }
      
      setTeachers(teachersData);

      // Load courses
      const coursesSnapshot = await getDocs(collection(db, 'courses'));
      const coursesData = coursesSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: safeToDate(doc.data().createdAt) || new Date(),
        updatedAt: safeToDate(doc.data().updatedAt) || new Date(),
      })) as Course[];
      setCourses(coursesData);

      setLoading(false);
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Failed to load data');
      setLoading(false);
    }
  };

  const handleOpenAssignDialog = (teacher: Teacher) => {
    setSelectedTeacher(teacher);
    // Get course IDs from subjects array (assuming subjects contains course IDs)
    setSelectedCourseIds(teacher.subjects || []);
    setIsAssignDialogOpen(true);
  };

  const handleToggleCourse = (courseId: string) => {
    setSelectedCourseIds(prev =>
      prev.includes(courseId)
        ? prev.filter(id => id !== courseId)
        : [...prev, courseId]
    );
  };

  const handleSaveAssignment = async () => {
    if (!selectedTeacher) return;

    try {
      // Update teacher's subjects with selected course IDs
      await updateDoc(doc(db, 'teachers', selectedTeacher.id), {
        subjects: selectedCourseIds,
        updatedAt: new Date(),
      });

      toast.success('Teacher subjects updated successfully');
      setIsAssignDialogOpen(false);
      loadData();
    } catch (error) {
      console.error('Error updating teacher subjects:', error);
      toast.error('Failed to update teacher subjects');
    }
  };

  const filteredTeachers = teachers.filter(teacher => {
    const matchesSearch =
      teacher.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      teacher.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      teacher.employeeNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      teacher.email?.toLowerCase().includes(searchTerm.toLowerCase());
    
    // Department filtering logic
    let matchesDepartment = false;
    if (filterDepartment === 'all') {
      matchesDepartment = true;
    } else if (filterDepartment === 'no-department') {
      matchesDepartment = !teacher.departmentId;
    } else {
      matchesDepartment = teacher.departmentId === filterDepartment;
    }

    // Debug specific teacher
    if (teacher.email === 'marco.andrei@ndkc.edu.ph') {
      console.log('🔍 Filtering marco.andrei@ndkc.edu.ph:', {
        teacherDepartmentId: teacher.departmentId,
        filterDepartment: filterDepartment,
        matchesSearch,
        matchesDepartment,
        willShow: matchesSearch && matchesDepartment
      });
    }

    return matchesSearch && matchesDepartment;
  });

  // Count teachers without departments
  const teachersWithoutDeptCount = teachers.filter(t => !t.departmentId).length;

  // Get available courses for the selected teacher's department
  const availableCoursesForTeacher = selectedTeacher
    ? courses.filter(c => c.departmentId === selectedTeacher.departmentId)
    : [];

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <p className="text-center text-muted-foreground">Loading teachers and courses...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                Teacher Subject Assignment
              </CardTitle>
              <CardDescription>
                Assign courses/subjects to teachers based on their department
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Alert for teachers without department */}
          {teachersWithoutDeptCount > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <div className="bg-amber-100 rounded-full p-1">
                  <Users className="h-4 w-4 text-amber-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-amber-900">
                    {teachersWithoutDeptCount} teacher{teachersWithoutDeptCount !== 1 ? 's' : ''} without department
                  </p>
                  <p className="text-sm text-amber-700 mt-1">
                    These teachers need to be assigned to a department before they can be given subjects.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Search and Filter */}
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search teachers..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            {!departmentId && (
              <Select value={filterDepartment} onValueChange={setFilterDepartment}>
                <SelectTrigger className="w-[240px]">
                  <SelectValue placeholder="Filter by department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                  {teachersWithoutDeptCount > 0 && (
                    <SelectItem value="no-department">
                      ⚠️ No Department ({teachersWithoutDeptCount})
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Teachers Table */}
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Employee #</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Assigned Subjects</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTeachers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No teachers found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTeachers.map((teacher) => {
                    const teacherCourses = courses.filter(c => 
                      teacher.subjects?.includes(c.id)
                    );
                    const department = departments.find(d => d.id === teacher.departmentId);

                    return (
                      <TableRow key={teacher.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">
                              {teacher.firstName} {teacher.lastName}
                            </p>
                            <p className="text-sm text-muted-foreground">{teacher.email}</p>
                          </div>
                        </TableCell>
                        <TableCell>{teacher.employeeNumber}</TableCell>
                        <TableCell>
                          {department ? (
                            <Badge variant="secondary">{department.name}</Badge>
                          ) : (
                            <Badge variant="outline" className="border-amber-300 text-amber-700 bg-amber-50">
                              ⚠️ No department
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {teacherCourses.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {teacherCourses.map((course) => (
                                <Badge key={course.id} variant="outline" className="text-xs">
                                  {course.code}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-sm">No subjects assigned</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenAssignDialog(teacher)}
                          >
                            <GraduationCap className="h-4 w-4 mr-1" />
                            Assign Subjects
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Assign Subjects Dialog */}
      <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Assign Subjects to Teacher</DialogTitle>
            <DialogDescription>
              {selectedTeacher && (
                <>
                  Assign courses/subjects to {selectedTeacher.firstName} {selectedTeacher.lastName}
                  {selectedTeacher.departmentId && departments.find(d => d.id === selectedTeacher.departmentId) && (
                    <span className="block mt-1">
                      Department: <Badge variant="secondary" className="ml-1">
                        {departments.find(d => d.id === selectedTeacher.departmentId)?.name}
                      </Badge>
                    </span>
                  )}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {!selectedTeacher?.departmentId ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>This teacher is not assigned to a department.</p>
                <p className="text-sm mt-2">Please assign them to a department first.</p>
              </div>
            ) : availableCoursesForTeacher.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No courses available in this teacher's department.</p>
                <p className="text-sm mt-2">Please create courses for this department first.</p>
              </div>
            ) : (
              <ScrollArea className="h-[400px] pr-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between mb-4">
                    <Label>Available Courses ({selectedCourseIds.length} selected)</Label>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedCourseIds(availableCoursesForTeacher.map(c => c.id))}
                      >
                        Select All
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedCourseIds([])}
                      >
                        Clear All
                      </Button>
                    </div>
                  </div>
                  {availableCoursesForTeacher.map((course) => (
                    <div
                      key={course.id}
                      className="flex items-start space-x-3 p-3 rounded-lg hover:bg-muted cursor-pointer"
                      onClick={() => handleToggleCourse(course.id)}
                    >
                      <Checkbox
                        id={`course-${course.id}`}
                        checked={selectedCourseIds.includes(course.id)}
                        onCheckedChange={() => handleToggleCourse(course.id)}
                      />
                      <Label
                        htmlFor={`course-${course.id}`}
                        className="flex-1 cursor-pointer"
                      >
                        <div>
                          <p className="font-medium">
                            {course.code} - {course.name}
                          </p>
                          <div className="flex gap-2 mt-1">
                            <Badge variant="outline" className="text-xs">
                              {course.yearLevel}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {course.semester}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {course.credits} credits
                            </Badge>
                          </div>
                        </div>
                      </Label>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAssignDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSaveAssignment}
              disabled={!selectedTeacher?.departmentId || availableCoursesForTeacher.length === 0}
              className="bg-primary hover:bg-primary/90"
            >
              Save Assignment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
