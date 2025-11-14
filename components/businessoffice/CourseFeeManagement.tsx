import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  Search,
  DollarSign,
  BookOpen,
  Edit,
  Save,
  X,
  Filter,
} from 'lucide-react';
import { collection, query, onSnapshot, doc, updateDoc, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Course, Department } from '../../lib/types';
import { toast } from 'sonner@2.0.3';

interface CourseFeeManagementProps {
  // No props needed
}

export function CourseFeeManagement({}: CourseFeeManagementProps) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [filteredCourses, setFilteredCourses] = useState<Course[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [editingFee, setEditingFee] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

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
        createdAt: doc.data().createdAt?.toDate() || new Date(),
        updatedAt: doc.data().updatedAt?.toDate() || new Date(),
      })) as Department[];
      setDepartments(deptData);

      // Listen to courses
      const coursesQuery = query(collection(db, 'courses'));
      const unsubscribe = onSnapshot(coursesQuery, (snapshot) => {
        const coursesData = snapshot.docs.map(doc => {
          const data = doc.data();
          const dept = deptData.find(d => d.id === data.departmentId);
          return {
            id: doc.id,
            ...data,
            departmentName: dept?.name || 'Unknown',
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
            fee: data.fee || 0,
          } as Course;
        });
        setCourses(coursesData);
        setFilteredCourses(coursesData);
        setLoading(false);
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error loading courses:', error);
      toast.error('Failed to load courses');
      setLoading(false);
    }
  };

  useEffect(() => {
    let filtered = courses;

    // Department filter
    if (departmentFilter !== 'all') {
      filtered = filtered.filter(c => c.departmentId === departmentFilter);
    }

    // Search filter
    if (searchTerm) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(c => {
        const code = c.code || '';
        const name = c.name || '';
        const program = c.program || '';
        
        return code.toLowerCase().includes(search) ||
               name.toLowerCase().includes(search) ||
               program.toLowerCase().includes(search);
      });
    }

    setFilteredCourses(filtered);
  }, [courses, searchTerm, departmentFilter]);

  const handleEditClick = (course: Course) => {
    setEditingCourseId(course.id);
    setEditingFee((course.fee || 0).toString());
  };

  const handleCancelEdit = () => {
    setEditingCourseId(null);
    setEditingFee('');
  };

  const handleSaveFee = async (courseId: string) => {
    const fee = parseFloat(editingFee);
    
    if (isNaN(fee) || fee < 0) {
      toast.error('Please enter a valid fee amount');
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'courses', courseId), {
        fee: fee,
        updatedAt: new Date(),
      });

      toast.success('Course fee updated successfully');
      setEditingCourseId(null);
      setEditingFee('');
    } catch (error) {
      console.error('Error updating course fee:', error);
      toast.error('Failed to update course fee');
    } finally {
      setSaving(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
    }).format(amount);
  };

  const stats = {
    totalCourses: courses.length,
    coursesWithFees: courses.filter(c => (c.fee || 0) > 0).length,
    coursesWithoutFees: courses.filter(c => !c.fee || c.fee === 0).length,
    totalFees: courses.reduce((sum, c) => sum + (c.fee || 0), 0),
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto"></div>
          <p className="text-muted-foreground">Loading courses...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Total Courses</CardTitle>
            <BookOpen className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.totalCourses}</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">With Fees</CardTitle>
            <DollarSign className="h-5 w-5 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.coursesWithFees}</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Without Fees</CardTitle>
            <X className="h-5 w-5 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">{stats.coursesWithoutFees}</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-muted-foreground">Average Fee</CardTitle>
            <DollarSign className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-primary">
              {formatCurrency(stats.totalCourses > 0 ? stats.totalFees / stats.totalCourses : 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Search */}
      <Card className="rounded-2xl border-border shadow-sm">
        <CardHeader>
          <CardTitle>Course Fee Management</CardTitle>
          <CardDescription>
            Set and manage fees for individual courses. These fees will be automatically added to student accounts when they enroll in courses.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by course code, name, or program..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 rounded-xl"
              />
            </div>
            <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
              <SelectTrigger className="w-full md:w-[250px] rounded-xl">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Filter by department" />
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

          {/* Courses Table */}
          <div className="border rounded-xl overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Course Code</TableHead>
                  <TableHead>Course Name</TableHead>
                  <TableHead>Program</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Year Level</TableHead>
                  <TableHead>Credits</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCourses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      No courses found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredCourses.map((course) => (
                    <TableRow key={course.id}>
                      <TableCell>
                        <span className="font-mono">{course.code}</span>
                      </TableCell>
                      <TableCell>{course.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {course.program || 'N/A'}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="rounded-full">
                          {course.departmentName}
                        </Badge>
                      </TableCell>
                      <TableCell>{course.yearLevel}</TableCell>
                      <TableCell>{course.credits}</TableCell>
                      <TableCell>
                        {editingCourseId === course.id ? (
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">₱</span>
                            <Input
                              type="number"
                              value={editingFee}
                              onChange={(e) => setEditingFee(e.target.value)}
                              className="w-32 h-8"
                              placeholder="0.00"
                              min="0"
                              step="0.01"
                            />
                          </div>
                        ) : (
                          <span className={course.fee ? '' : 'text-muted-foreground'}>
                            {course.fee ? formatCurrency(course.fee) : 'Not set'}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {editingCourseId === course.id ? (
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleSaveFee(course.id)}
                              disabled={saving}
                              className="rounded-full"
                            >
                              <Save className="h-4 w-4 mr-1" />
                              Save
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={handleCancelEdit}
                              disabled={saving}
                              className="rounded-full"
                            >
                              <X className="h-4 w-4 mr-1" />
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEditClick(course)}
                            className="rounded-full"
                          >
                            <Edit className="h-4 w-4 mr-1" />
                            Set Fee
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
