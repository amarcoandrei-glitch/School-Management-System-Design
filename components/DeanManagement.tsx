import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { AlertCircle, CheckCircle, Settings, Plus } from 'lucide-react';
import { collection, getDocs, query, where, updateDoc, doc, addDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { User, Department } from '../lib/types';
import { toast } from 'sonner@2.0.3';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Input } from './ui/input';
import { assignUserToDepartment } from '../lib/firestore';

export function DeanManagement() {
  const [deans, setDeans] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDean, setSelectedDean] = useState<string>('');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('');
  const [assigning, setAssigning] = useState(false);
  const [isDepartmentDialogOpen, setIsDepartmentDialogOpen] = useState(false);
  const [newDepartmentName, setNewDepartmentName] = useState('');
  const [creatingDepartment, setCreatingDepartment] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      // Load all users with dean role
      const usersQuery = query(collection(db, 'users'), where('role', '==', 'dean'));
      const usersSnapshot = await getDocs(usersQuery);
      const deansData = usersSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as User[];
      setDeans(deansData);

      // Load all departments
      const deptSnapshot = await getDocs(collection(db, 'departments'));
      const deptData = deptSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Department[];
      setDepartments(deptData);

      console.log('📊 Loaded deans:', deansData.length);
      console.log('📊 Loaded departments:', deptData.length);
    } catch (error) {
      console.error('Error loading dean management data:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const assignDepartment = async () => {
    if (!selectedDean || !selectedDepartment) {
      toast.error('Please select both a dean and a department');
      return;
    }

    setAssigning(true);
    try {
      // Use the new centralized function
      await assignUserToDepartment(selectedDean, selectedDepartment, 'dean');

      toast.success('Department assigned successfully!');
      await loadData();
      setSelectedDean('');
      setSelectedDepartment('');
    } catch (error) {
      console.error('Error assigning department:', error);
      toast.error('Failed to assign department');
    } finally {
      setAssigning(false);
    }
  };

  const getDepartmentName = (deptId?: string) => {
    if (!deptId) return 'Not Assigned';
    const dept = departments.find(d => d.id === deptId);
    return dept?.name || 'Unknown Department';
  };

  const createDepartment = async () => {
    if (!newDepartmentName.trim()) {
      toast.error('Please enter a department name');
      return;
    }

    setCreatingDepartment(true);
    try {
      const newDept = {
        name: newDepartmentName.trim(),
        teachers: [],
        students: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const docRef = await addDoc(collection(db, 'departments'), newDept);
      console.log('✅ Department created with ID:', docRef.id);
      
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

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <p className="text-center text-muted-foreground">Loading dean management...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Assignment Form */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Assign Dean to Department
              </CardTitle>
              <CardDescription>
                Assign a dean user to manage a specific department
              </CardDescription>
            </div>
            <Button onClick={() => setIsDepartmentDialogOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Create Department
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="dean-select">Select Dean</Label>
              <Select value={selectedDean} onValueChange={setSelectedDean}>
                <SelectTrigger id="dean-select">
                  <SelectValue placeholder="Choose a dean..." />
                </SelectTrigger>
                <SelectContent>
                  {deans.map((dean) => (
                    <SelectItem key={dean.id} value={dean.id}>
                      {dean.name || dean.email} ({dean.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="dept-select">Select Department</Label>
              <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                <SelectTrigger id="dept-select">
                  <SelectValue placeholder={loading ? "Loading departments..." : departments.length === 0 ? "No departments available" : "Choose a department..."} />
                </SelectTrigger>
                <SelectContent>
                  {loading ? (
                    <SelectItem value="loading" disabled>
                      Loading departments...
                    </SelectItem>
                  ) : departments.length === 0 ? (
                    <SelectItem value="empty" disabled>
                      No departments found - create one first
                    </SelectItem>
                  ) : (
                    departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id}>
                        {dept.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              {!loading && departments.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Create departments in Firestore first (departments collection)
                </p>
              )}
            </div>
          </div>

          <Button 
            onClick={assignDepartment} 
            disabled={!selectedDean || !selectedDepartment || assigning}
            className="w-full md:w-auto"
          >
            {assigning ? 'Assigning...' : 'Assign Department'}
          </Button>
        </CardContent>
      </Card>

      {/* Dean List */}
      <Card>
        <CardHeader>
          <CardTitle>Dean Accounts</CardTitle>
          <CardDescription>
            {deans.length} dean account(s) in the system
          </CardDescription>
        </CardHeader>
        <CardContent>
          {deans.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No dean accounts found</p>
              <p className="text-sm mt-2">Create a user with the "dean" role first</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deans.map((dean) => {
                  const hasDepartment = !!dean.departmentId;
                  return (
                    <TableRow key={dean.id}>
                      <TableCell className="font-medium">{dean.name || 'N/A'}</TableCell>
                      <TableCell>{dean.email}</TableCell>
                      <TableCell>{getDepartmentName(dean.departmentId)}</TableCell>
                      <TableCell>
                        {hasDepartment ? (
                          <Badge variant="default" className="gap-1">
                            <CheckCircle className="h-3 w-3" />
                            Configured
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="gap-1">
                            <AlertCircle className="h-3 w-3" />
                            Needs Setup
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Instructions */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader>
          <CardTitle className="text-primary">Setup Instructions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>
            <strong>1. Create Dean Account</strong>
            <p className="text-muted-foreground">First, create a user account with the role set to "dean"</p>
          </div>
          <div>
            <strong>2. Create Department</strong>
            <p className="text-muted-foreground">Ensure you have departments created in the system</p>
          </div>
          <div>
            <strong>3. Assign Department</strong>
            <p className="text-muted-foreground">Use the form above to assign the dean to their department</p>
          </div>
          <div>
            <strong>4. Dean Login</strong>
            <p className="text-muted-foreground">The dean can now log in and access their department dashboard</p>
          </div>
        </CardContent>
      </Card>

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
                    createDepartment();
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
              onClick={createDepartment}
              disabled={creatingDepartment || !newDepartmentName.trim()}
            >
              {creatingDepartment ? 'Creating...' : 'Create Department'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}