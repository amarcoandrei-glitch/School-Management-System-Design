import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Alert, AlertDescription } from './ui/alert';
import { Plus, Users, GraduationCap, User as UserIcon, Building2, Trash2, Link as LinkIcon, CheckCircle } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { User, Department } from '../lib/types';
import { toast } from 'sonner@2.0.3';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Input } from './ui/input';
import { assignUserToDepartment, createDepartment, syncUniversityDepartments, deleteDepartment } from '../lib/firestore';
import { getAllDepartments } from '../lib/departments';

export function DepartmentManagement() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [deans, setDeans] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Department creation
  const [isDepartmentDialogOpen, setIsDepartmentDialogOpen] = useState(false);
  const [newDepartmentName, setNewDepartmentName] = useState('');
  const [creatingDepartment, setCreatingDepartment] = useState(false);
  
  // Department deletion
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [departmentToDelete, setDepartmentToDelete] = useState<Department | null>(null);
  const [deleting, setDeleting] = useState(false);
  
  // Assignment states
  const [selectedDepartment, setSelectedDepartment] = useState<string>('');
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      // Auto-sync university departments from enrollment config
      await syncUniversityDepartments();

      // Load departments
      const deptSnapshot = await getDocs(collection(db, 'departments'));
      const deptData = deptSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Department[];
      setDepartments(deptData);

      // Load all users
      const usersSnapshot = await getDocs(collection(db, 'users'));
      const allUsers = usersSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as User[];

      // Filter by role
      setStudents(allUsers.filter(u => u.role === 'student'));
      setTeachers(allUsers.filter(u => u.role === 'teacher'));
      setDeans(allUsers.filter(u => u.role === 'dean'));

      console.log('📊 Loaded:', {
        departments: deptData.length,
        students: allUsers.filter(u => u.role === 'student').length,
        teachers: allUsers.filter(u => u.role === 'teacher').length,
        deans: allUsers.filter(u => u.role === 'dean').length
      });
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDepartment = async () => {
    if (!newDepartmentName.trim()) {
      toast.error('Please enter a department name');
      return;
    }

    setCreatingDepartment(true);
    try {
      await createDepartment(newDepartmentName.trim());
      toast.success(`Department "${newDepartmentName}" created successfully!`);
      setIsDepartmentDialogOpen(false);
      setNewDepartmentName('');
      await loadData();
    } catch (error) {
      console.error('Error creating department:', error);
      toast.error('Failed to create department');
    } finally {
      setCreatingDepartment(false);
    }
  };

  const handleAssignUser = async (userRole: 'student' | 'teacher' | 'dean') => {
    if (!selectedUser || !selectedDepartment) {
      toast.error('Please select both a user and a department');
      return;
    }

    setAssigning(true);
    try {
      await assignUserToDepartment(selectedUser, selectedDepartment, userRole);
      toast.success(`${userRole.charAt(0).toUpperCase() + userRole.slice(1)} assigned successfully!`);
      await loadData();
      setSelectedUser('');
      setSelectedDepartment('');
    } catch (error) {
      console.error('Error assigning user:', error);
      toast.error('Failed to assign user');
    } finally {
      setAssigning(false);
    }
  };

  const handleDeleteDepartment = async () => {
    if (!departmentToDelete) return;

    setDeleting(true);
    try {
      await deleteDepartment(departmentToDelete.id);
      toast.success(`Department "${departmentToDelete.name}" deleted successfully!`);
      setIsDeleteDialogOpen(false);
      setDepartmentToDelete(null);
      await loadData();
    } catch (error) {
      console.error('Error deleting department:', error);
      toast.error('Failed to delete department');
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteDepartment = (dept: Department) => {
    setDepartmentToDelete(dept);
    setIsDeleteDialogOpen(true);
  };

  const getDepartmentName = (deptId?: string) => {
    if (!deptId) return 'Not Assigned';
    const dept = departments.find(d => d.id === deptId);
    return dept?.name || 'Unknown';
  };

  const getUsersInDepartment = (deptId: string, role: 'student' | 'teacher' | 'dean') => {
    const users = role === 'student' ? students : role === 'teacher' ? teachers : deans;
    return users.filter(u => u.departmentId === deptId);
  };

  const getUnassignedUsers = (role: 'student' | 'teacher' | 'dean') => {
    const users = role === 'student' ? students : role === 'teacher' ? teachers : deans;
    return users.filter(u => !u.departmentId);
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <p className="text-center text-muted-foreground">Loading departments...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Department Management
              </CardTitle>
              <CardDescription>
                Manage departments and assign students, teachers, and deans
              </CardDescription>
            </div>
            <Button onClick={() => setIsDepartmentDialogOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Create Department
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* Departments Overview */}
      <Card>
        <CardHeader>
          <CardTitle>All Departments ({departments.length})</CardTitle>
          <CardDescription>Overview of all departments and their members</CardDescription>
        </CardHeader>
        <CardContent>
          {departments.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Building2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No departments yet</p>
              <p className="text-sm mt-2">Create your first department to get started</p>
            </div>
          ) : (
<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {departments.map((dept) => {
                const deptStudents = getUsersInDepartment(dept.id, 'student');
                const deptTeachers = getUsersInDepartment(dept.id, 'teacher');
                const deptDeans = getUsersInDepartment(dept.id, 'dean');
                const totalMembers = deptStudents.length + deptTeachers.length + deptDeans.length;
                
                return (
                  <Card key={dept.id} className="border-2">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <CardTitle className="text-lg">{dept.name}</CardTitle>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => confirmDeleteDepartment(dept)}
                          className="h-8 w-8 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <UserIcon className="h-3 w-3" />
                          Dean
                        </span>
                        <Badge variant={deptDeans.length > 0 ? "default" : "secondary"}>
                          {deptDeans.length}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <GraduationCap className="h-3 w-3" />
                          Teachers
                        </span>
                        <Badge variant="secondary">{deptTeachers.length}</Badge>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          Students
                        </span>
                        <Badge variant="secondary">{deptStudents.length}</Badge>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Assignment Tabs */}
      <Tabs defaultValue="deans" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="deans">Assign Deans</TabsTrigger>
          <TabsTrigger value="teachers">Assign Teachers</TabsTrigger>
          <TabsTrigger value="students">Assign Students</TabsTrigger>
        </TabsList>

        {/* Deans Tab */}
        <TabsContent value="deans" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Assign Dean to Department</CardTitle>
              <CardDescription>
                {getUnassignedUsers('dean').length} unassigned dean(s)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Select Dean</Label>
                  <Select value={selectedUser} onValueChange={setSelectedUser}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a dean..." />
                    </SelectTrigger>
                    <SelectContent>
                      {getUnassignedUsers('dean').map((dean) => (
                        <SelectItem key={dean.id} value={dean.id}>
                          {dean.name || dean.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Select Department</Label>
                  <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a department..." />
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
              </div>
              <Button
                onClick={() => handleAssignUser('dean')}
                disabled={!selectedUser || !selectedDepartment || assigning}
                className="w-full gap-2"
              >
                <LinkIcon className="h-4 w-4" />
                {assigning ? 'Assigning...' : 'Assign Dean'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Teachers Tab */}
        <TabsContent value="teachers" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Assign Teacher to Department</CardTitle>
              <CardDescription>
                {getUnassignedUsers('teacher').length} unassigned teacher(s)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Select Teacher</Label>
                  <Select value={selectedUser} onValueChange={setSelectedUser}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a teacher..." />
                    </SelectTrigger>
                    <SelectContent>
                      {getUnassignedUsers('teacher').map((teacher) => (
                        <SelectItem key={teacher.id} value={teacher.id}>
                          {teacher.name || teacher.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Select Department</Label>
                  <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a department..." />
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
              </div>
              <Button
                onClick={() => handleAssignUser('teacher')}
                disabled={!selectedUser || !selectedDepartment || assigning}
                className="w-full gap-2"
              >
                <LinkIcon className="h-4 w-4" />
                {assigning ? 'Assigning...' : 'Assign Teacher'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Students Tab */}
        <TabsContent value="students" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Assign Student to Department</CardTitle>
              <CardDescription>
                {getUnassignedUsers('student').length} unassigned student(s)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Select Student</Label>
                  <Select value={selectedUser} onValueChange={setSelectedUser}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a student..." />
                    </SelectTrigger>
                    <SelectContent>
                      {getUnassignedUsers('student').map((student) => (
                        <SelectItem key={student.id} value={student.id}>
                          {student.name || student.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Select Department</Label>
                  <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a department..." />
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
              </div>
              <Button
                onClick={() => handleAssignUser('student')}
                disabled={!selectedUser || !selectedDepartment || assigning}
                className="w-full gap-2"
              >
                <LinkIcon className="h-4 w-4" />
                {assigning ? 'Assigning...' : 'Assign Student'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Department Creation Dialog */}
      <Dialog open={isDepartmentDialogOpen} onOpenChange={setIsDepartmentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Department</DialogTitle>
            <DialogDescription>
              Add a new department to your school system
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="dept-name">Department Name</Label>
              <Input
                id="dept-name"
                value={newDepartmentName}
                onChange={(e) => setNewDepartmentName(e.target.value)}
                placeholder="e.g., Computer Science, Engineering, Business"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleCreateDepartment();
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDepartmentDialogOpen(false);
                setNewDepartmentName('');
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateDepartment}
              disabled={creatingDepartment || !newDepartmentName.trim()}
            >
              {creatingDepartment ? 'Creating...' : 'Create Department'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Department</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this department?
            </DialogDescription>
          </DialogHeader>
          {departmentToDelete && (
            <div className="space-y-4 py-4">
              <Alert>
                <AlertDescription>
                  <div className="space-y-2">
                    <p>
                      <strong>Department:</strong> {departmentToDelete.name}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      All users assigned to this department will be unassigned. This action cannot be undone.
                    </p>
                  </div>
                </AlertDescription>
              </Alert>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDeleteDialogOpen(false);
                setDepartmentToDelete(null);
              }}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteDepartment}
              disabled={deleting}
              className="gap-2"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? 'Deleting...' : 'Delete Department'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
