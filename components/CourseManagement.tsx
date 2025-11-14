import React, { useState, useEffect } from 'react';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, where, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { safeToDate } from '../lib/firestore';
import { Course, Department } from '../lib/types';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Textarea } from './ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { BookOpen, Plus, Pencil, Trash2, Search } from 'lucide-react';
import { toast } from 'sonner@2.0.3';
import { getProgramsByDepartment } from '../lib/departments';

export function CourseManagement() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDepartment, setFilterDepartment] = useState('all');
  const [filterYearLevel, setFilterYearLevel] = useState('all');
  const [filterProgram, setFilterProgram] = useState('all');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    departmentId: '',
    program: '',
    credits: 3,
    yearLevel: '1st Year',
    semester: '1st Semester',
    fee: 0,
  });

  useEffect(() => {
    loadData();
  }, []);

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
      const coursesData = coursesSnapshot.docs.map(doc => {
        const data = doc.data();
        const dept = deptData.find(d => d.id === data.departmentId);
        return {
          id: doc.id,
          ...data,
          departmentName: dept?.name || 'Unknown',
          createdAt: safeToDate(data.createdAt) || new Date(),
          updatedAt: safeToDate(data.updatedAt) || new Date(),
        };
      }) as Course[];
      setCourses(coursesData);
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Failed to load courses');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.code || !formData.name || !formData.departmentId || !formData.program) {
      toast.error('Please fill in all required fields including program');
      return;
    }

    try {
      const dept = departments.find(d => d.id === formData.departmentId);
      
      if (editingCourse) {
        // Update existing course
        await updateDoc(doc(db, 'courses', editingCourse.id), {
          ...formData,
          departmentName: dept?.name || '',
          updatedAt: Timestamp.now(),
        });
        toast.success('Course updated successfully');
      } else {
        // Create new course
        await addDoc(collection(db, 'courses'), {
          ...formData,
          departmentName: dept?.name || '',
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        });
        toast.success('Course created successfully');
      }

      setIsCreateDialogOpen(false);
      setEditingCourse(null);
      resetForm();
      loadData();
    } catch (error) {
      console.error('Error saving course:', error);
      toast.error('Failed to save course');
    }
  };

  const handleEdit = (course: Course) => {
    setEditingCourse(course);
    setFormData({
      code: course.code,
      name: course.name,
      description: course.description,
      departmentId: course.departmentId,
      program: course.program || '',
      credits: course.credits,
      yearLevel: course.yearLevel,
      semester: course.semester,
      fee: course.fee || 0,
    });
    setIsCreateDialogOpen(true);
  };

  const handleDelete = async (courseId: string) => {
    if (!confirm('Are you sure you want to delete this course? This will also affect related schedules.')) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'courses', courseId));
      toast.success('Course deleted successfully');
      loadData();
    } catch (error) {
      console.error('Error deleting course:', error);
      toast.error('Failed to delete course');
    }
  };

  const resetForm = () => {
    setFormData({
      code: '',
      name: '',
      description: '',
      departmentId: '',
      program: '',
      credits: 3,
      yearLevel: '1st Year',
      semester: '1st Semester',
      fee: 0,
    });
  };

  const availablePrograms = formData.departmentId ? getProgramsByDepartment(formData.departmentId) : [];

  // Get unique programs from current filtered courses for filter dropdown
  const allPrograms = Array.from(new Set(
    courses
      .filter(c => filterDepartment === 'all' || c.departmentId === filterDepartment)
      .map(c => c.program)
      .filter(Boolean)
  ));

  const filteredCourses = courses.filter(course => {
    const matchesSearch =
      course.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      course.code.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDepartment = filterDepartment === 'all' || course.departmentId === filterDepartment;
    const matchesYearLevel = filterYearLevel === 'all' || course.yearLevel === filterYearLevel;
    const matchesProgram = filterProgram === 'all' || course.program === filterProgram;

    return matchesSearch && matchesDepartment && matchesYearLevel && matchesProgram;
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-6 w-6 text-[#1B5E20]" />
                Course Management
              </CardTitle>
              <CardDescription>
                Create and manage courses for all departments
              </CardDescription>
            </div>
            <Dialog open={isCreateDialogOpen} onOpenChange={(open) => {
              setIsCreateDialogOpen(open);
              if (!open) {
                setEditingCourse(null);
                resetForm();
              }
            }}>
              <DialogTrigger asChild>
                <Button className="bg-[#1B5E20] hover:bg-[#2E7D32]">
                  <Plus className="mr-2 h-4 w-4" />
                  Add Course
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>
                    {editingCourse ? 'Edit Course' : 'Create New Course'}
                  </DialogTitle>
                  <DialogDescription>
                    {editingCourse ? 'Update course details' : 'Add a new course to the system'}
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit}>
                  <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="code">Course Code *</Label>
                        <Input
                          id="code"
                          value={formData.code}
                          onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                          placeholder="e.g., CS101"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="credits">Credits *</Label>
                        <Input
                          id="credits"
                          type="number"
                          min="1"
                          max="6"
                          value={formData.credits}
                          onChange={(e) => setFormData({ ...formData, credits: parseInt(e.target.value) })}
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="name">Course Name *</Label>
                      <Input
                        id="name"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g., Introduction to Computer Science"
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        placeholder="Course description..."
                        rows={3}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="department">Department *</Label>
                      <Select
                        value={formData.departmentId}
                        onValueChange={(value) => setFormData({ ...formData, departmentId: value, program: '' })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select department" />
                        </SelectTrigger>
                        <SelectContent>
                          {departments.map((dept) => (
                            <SelectItem key={dept.id} value={dept.id}>
                              {dept.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="program">Program *</Label>
                      <Select
                        value={formData.program}
                        onValueChange={(value) => setFormData({ ...formData, program: value })}
                        disabled={!formData.departmentId}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={formData.departmentId ? "Select program" : "Select department first"} />
                        </SelectTrigger>
                        <SelectContent>
                          {availablePrograms.length === 0 ? (
                            <div className="px-2 py-1.5 text-sm text-muted-foreground">
                              No programs available
                            </div>
                          ) : (
                            availablePrograms.map((program) => (
                              <SelectItem key={program} value={program}>
                                {program}
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                      {formData.departmentId && availablePrograms.length > 0 && (
                        <p className="text-xs text-muted-foreground">
                          Course will be available only to {formData.program || 'selected program'} students
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="yearLevel">Year Level *</Label>
                        <Select
                          value={formData.yearLevel}
                          onValueChange={(value) => setFormData({ ...formData, yearLevel: value })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="1st Year">1st Year</SelectItem>
                            <SelectItem value="2nd Year">2nd Year</SelectItem>
                            <SelectItem value="3rd Year">3rd Year</SelectItem>
                            <SelectItem value="4th Year">4th Year</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="credits">Credits</Label>
                        <Input
                          id="credits"
                          type="number"
                          value={formData.credits}
                          onChange={(e) => setFormData({ ...formData, credits: parseInt(e.target.value) || 0 })}
                          min="1"
                          max="6"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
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
                        <Label htmlFor="fee">Course Fee (₱)</Label>
                        <Input
                          id="fee"
                          type="number"
                          value={formData.fee}
                          onChange={(e) => setFormData({ ...formData, fee: parseFloat(e.target.value) || 0 })}
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                        />
                        <p className="text-xs text-muted-foreground">
                          Optional. Fee will be added to student billing when enrolled.
                        </p>
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setIsCreateDialogOpen(false);
                        setEditingCourse(null);
                        resetForm();
                      }}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" className="bg-[#1B5E20] hover:bg-[#2E7D32]">
                      {editingCourse ? 'Update Course' : 'Create Course'}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="mb-6 grid gap-4 md:grid-cols-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="Search courses..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={filterDepartment} onValueChange={(value) => {
              setFilterDepartment(value);
              setFilterProgram('all'); // Reset program filter when department changes
            }}>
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
            <Select value={filterProgram} onValueChange={setFilterProgram}>
              <SelectTrigger>
                <SelectValue placeholder="All Programs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Programs</SelectItem>
                {allPrograms.map((program) => (
                  <SelectItem key={program} value={program!}>
                    {program}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterYearLevel} onValueChange={setFilterYearLevel}>
              <SelectTrigger>
                <SelectValue placeholder="All Year Levels" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Year Levels</SelectItem>
                <SelectItem value="1st Year">1st Year</SelectItem>
                <SelectItem value="2nd Year">2nd Year</SelectItem>
                <SelectItem value="3rd Year">3rd Year</SelectItem>
                <SelectItem value="4th Year">4th Year</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Courses Table */}
          {loading ? (
            <div className="py-8 text-center text-gray-500">Loading courses...</div>
          ) : filteredCourses.length === 0 ? (
            <div className="py-8 text-center text-gray-500">
              No courses found. Create your first course to get started.
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course Code</TableHead>
                    <TableHead>Course Name</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Program</TableHead>
                    <TableHead>Year Level</TableHead>
                    <TableHead>Semester</TableHead>
                    <TableHead>Credits</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCourses.map((course) => (
                    <TableRow key={course.id}>
                      <TableCell>
                        <span className="font-mono">{course.code}</span>
                      </TableCell>
                      <TableCell>
                        {course.name}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{course.departmentName}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm max-w-xs truncate" title={course.program}>
                          {course.program || 'Not specified'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <div>{course.name}</div>
                          {course.description && (
                            <div className="text-sm text-gray-500 line-clamp-1">
                              {course.description}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{course.departmentName}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm max-w-xs truncate" title={course.program}>
                          {course.program || <span className="text-muted-foreground">Not specified</span>}
                        </div>
                      </TableCell>
                      <TableCell>{course.yearLevel}</TableCell>
                      <TableCell>{course.semester}</TableCell>
                      <TableCell>{course.credits}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(course)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(course.id)}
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
