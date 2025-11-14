import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Badge } from './ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Search, CreditCard, Users, GraduationCap, Pencil, Save, X, UserCog, Scan, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

interface Student {
  id: string;
  studentNumber: string;
  rfidTag?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email: string;
  department?: string;
  departmentId?: string;
  yearLevel?: string;
  program?: string;
  enrollmentStatus?: string;
}

interface Teacher {
  id: string;
  employeeId?: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  department?: string;
  departmentId?: string;
  position?: string;
}

interface Dean {
  id: string;
  employeeId?: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  departmentId?: string;
  departmentName?: string;
}

export function RFIDManagement() {
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [deans, setDeans] = useState<Dean[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingItem, setEditingItem] = useState<{ type: 'student' | 'teacher' | 'dean'; id: string; currentTag: string } | null>(null);
  const [newRfidTag, setNewRfidTag] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      // Load students
      const studentsSnapshot = await getDocs(collection(db, 'students'));
      const studentsData = studentsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as Student[];
      setStudents(studentsData);

      // Load teachers
      const teachersSnapshot = await getDocs(collection(db, 'teachers'));
      const teachersData = teachersSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as Teacher[];
      setTeachers(teachersData);

      // Load deans
      const deansSnapshot = await getDocs(collection(db, 'deans'));
      const deansData = deansSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as Dean[];
      setDeans(deansData);
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleEditClick = (type: 'student' | 'teacher' | 'dean', id: string, currentTag: string) => {
    setEditingItem({ type, id, currentTag });
    setNewRfidTag(currentTag || '');
  };

  const handleSaveRfidTag = async () => {
    if (!editingItem) return;

    if (!newRfidTag.trim()) {
      toast.error('Please enter an RFID tag');
      return;
    }

    try {
      const collectionName = editingItem.type === 'student' ? 'students' : editingItem.type === 'teacher' ? 'teachers' : 'deans';
      const fieldName = 'rfidTag';

      // Update in Firestore
      await updateDoc(doc(db, collectionName, editingItem.id), {
        [fieldName]: newRfidTag.trim(),
        updatedAt: new Date(),
      });

      // Update local state
      if (editingItem.type === 'student') {
        setStudents(prev =>
          prev.map(s => (s.id === editingItem.id ? { ...s, rfidTag: newRfidTag.trim() } : s))
        );
      } else if (editingItem.type === 'teacher') {
        setTeachers(prev =>
          prev.map(t => (t.id === editingItem.id ? { ...t, rfidTag: newRfidTag.trim() } as any : t))
        );
      } else {
        setDeans(prev =>
          prev.map(d => (d.id === editingItem.id ? { ...d, rfidTag: newRfidTag.trim() } as any : d))
        );
      }

      const typeName = editingItem.type === 'student' ? 'Student' : editingItem.type === 'dean' ? 'Dean' : 'Teacher';
      toast.success(`${typeName} RFID tag updated successfully`);
      setEditingItem(null);
      setNewRfidTag('');
    } catch (error) {
      console.error('Error updating RFID tag:', error);
      toast.error('Failed to update RFID tag');
    }
  };

  const handleCancelEdit = () => {
    setEditingItem(null);
    setNewRfidTag('');
  };

  const getStudentName = (student: Student) => {
    if (student.fullName) return student.fullName;
    if (student.firstName && student.lastName) return `${student.firstName} ${student.lastName}`;
    if (student.name) return student.name;
    return 'Unknown';
  };

  // Filter students by search term
  const filteredStudents = students.filter(s => {
    const searchLower = searchTerm.toLowerCase();
    const name = getStudentName(s);
    return (
      name.toLowerCase().includes(searchLower) ||
      (s.studentNumber || '').toLowerCase().includes(searchLower) ||
      (s.rfidTag || '').toLowerCase().includes(searchLower) ||
      (s.email || '').toLowerCase().includes(searchLower) ||
      (s.program || '').toLowerCase().includes(searchLower)
    );
  });

  // Filter teachers by search term
  const filteredTeachers = teachers.filter(t => {
    const searchLower = searchTerm.toLowerCase();
    const name = `${t.firstName} ${t.lastName}`;
    const rfidTag = (t as any).rfidTag || '';
    return (
      name.toLowerCase().includes(searchLower) ||
      (t.employeeNumber || '').toLowerCase().includes(searchLower) ||
      rfidTag.toLowerCase().includes(searchLower) ||
      (t.email || '').toLowerCase().includes(searchLower) ||
      (t.department || '').toLowerCase().includes(searchLower)
    );
  });

  // Filter deans by search term
  const filteredDeans = deans.filter(d => {
    const searchLower = searchTerm.toLowerCase();
    const name = `${d.firstName} ${d.lastName}`;
    const rfidTag = (d as any).rfidTag || '';
    return (
      name.toLowerCase().includes(searchLower) ||
      (d.employeeNumber || '').toLowerCase().includes(searchLower) ||
      rfidTag.toLowerCase().includes(searchLower) ||
      (d.email || '').toLowerCase().includes(searchLower) ||
      (d.departmentName || '').toLowerCase().includes(searchLower)
    );
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading RFID data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Scan className="h-6 w-6 text-primary" />
          <h2 className="text-primary">RFID Tag Management</h2>
        </div>
        <p className="text-muted-foreground text-sm">
          Manage RFID tags for attendance tracking system. Each person gets a unique RFID card number.
        </p>
      </div>

      {/* Info Alert */}
      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="pt-6">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-blue-900">RFID Attendance System</p>
              <p className="text-xs text-blue-700">
                RFID tags are used for automatic attendance tracking. Students scan their cards at classroom
                scanners, and attendance is recorded based on their arrival time relative to class start time.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, student number, RFID tag, email, or department..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1"
            />
          </div>
        </CardContent>
      </Card>

      {/* Tabs for Students, Teachers, and Deans */}
      <Tabs defaultValue="students" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="students">
            <GraduationCap className="h-4 w-4 mr-2" />
            Students ({filteredStudents.length})
          </TabsTrigger>
          <TabsTrigger value="teachers">
            <Users className="h-4 w-4 mr-2" />
            Teachers ({filteredTeachers.length})
          </TabsTrigger>
          <TabsTrigger value="deans">
            <UserCog className="h-4 w-4 mr-2" />
            Deans ({filteredDeans.length})
          </TabsTrigger>
        </TabsList>

        {/* Students Table */}
        <TabsContent value="students">
          <Card>
            <CardHeader>
              <CardTitle>Student RFID Tags</CardTitle>
              <CardDescription>
                Assign RFID card numbers to students for attendance tracking
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student Number</TableHead>
                      <TableHead>RFID Tag</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Program</TableHead>
                      <TableHead>Year Level</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStudents.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground">
                          {searchTerm ? 'No students found matching your search' : 'No students found'}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredStudents.map((student) => (
                        <TableRow key={student.id}>
                          <TableCell className="font-mono">
                            {student.studentNumber || 'N/A'}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {student.rfidTag ? (
                                <>
                                  <CreditCard className="h-4 w-4 text-primary" />
                                  <span className="font-mono text-sm">{student.rfidTag}</span>
                                  <Badge variant="secondary" className="text-xs">Active</Badge>
                                </>
                              ) : (
                                <>
                                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                                  <span className="text-muted-foreground italic text-sm">Not assigned</span>
                                </>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{getStudentName(student)}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {student.email}
                          </TableCell>
                          <TableCell>
                            {student.program ? (
                              <Badge variant="outline" className="text-xs">
                                {student.program.match(/\(([^)]+)\)/)?.[1] || student.program}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground text-sm">-</span>
                            )}
                          </TableCell>
                          <TableCell>{student.yearLevel || '-'}</TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                handleEditClick('student', student.id, student.rfidTag || '')
                              }
                            >
                              <Pencil className="h-4 w-4 mr-1" />
                              {student.rfidTag ? 'Edit' : 'Assign'}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Teachers Table */}
        <TabsContent value="teachers">
          <Card>
            <CardHeader>
              <CardTitle>Teacher RFID Tags</CardTitle>
              <CardDescription>
                Assign RFID card numbers to teachers
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee Number</TableHead>
                      <TableHead>RFID Tag</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTeachers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground">
                          {searchTerm ? 'No teachers found matching your search' : 'No teachers found'}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredTeachers.map((teacher) => {
                        const rfidTag = (teacher as any).rfidTag;
                        return (
                          <TableRow key={teacher.id}>
                            <TableCell className="font-mono">
                              {teacher.employeeNumber || 'N/A'}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {rfidTag ? (
                                  <>
                                    <CreditCard className="h-4 w-4 text-primary" />
                                    <span className="font-mono text-sm">{rfidTag}</span>
                                    <Badge variant="secondary" className="text-xs">Active</Badge>
                                  </>
                                ) : (
                                  <>
                                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                                    <span className="text-muted-foreground italic text-sm">Not assigned</span>
                                  </>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              {teacher.firstName} {teacher.lastName}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {teacher.email}
                            </TableCell>
                            <TableCell>
                              {teacher.departmentId ? (
                                <Badge variant="secondary">
                                  {teacher.departmentId.toUpperCase()}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground text-sm">-</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  handleEditClick('teacher', teacher.id, rfidTag || '')
                                }
                              >
                                <Pencil className="h-4 w-4 mr-1" />
                                {rfidTag ? 'Edit' : 'Assign'}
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
        </TabsContent>

        {/* Deans Table */}
        <TabsContent value="deans">
          <Card>
            <CardHeader>
              <CardTitle>Dean RFID Tags</CardTitle>
              <CardDescription>
                Assign RFID card numbers to deans
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee Number</TableHead>
                      <TableHead>RFID Tag</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredDeans.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground">
                          {searchTerm ? 'No deans found matching your search' : 'No deans found'}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredDeans.map((dean) => {
                        const rfidTag = (dean as any).rfidTag;
                        return (
                          <TableRow key={dean.id}>
                            <TableCell className="font-mono">
                              {dean.employeeNumber || 'N/A'}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {rfidTag ? (
                                  <>
                                    <CreditCard className="h-4 w-4 text-primary" />
                                    <span className="font-mono text-sm">{rfidTag}</span>
                                    <Badge variant="secondary" className="text-xs">Active</Badge>
                                  </>
                                ) : (
                                  <>
                                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                                    <span className="text-muted-foreground italic text-sm">Not assigned</span>
                                  </>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              {dean.firstName} {dean.lastName}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {dean.email}
                            </TableCell>
                            <TableCell>
                              {dean.departmentName ? (
                                <Badge variant="secondary">
                                  {dean.departmentName}
                                </Badge>
                              ) : dean.departmentId ? (
                                <Badge variant="secondary">
                                  {dean.departmentId.toUpperCase()}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground text-sm">-</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  handleEditClick('dean', dean.id, rfidTag || '')
                                }
                              >
                                <Pencil className="h-4 w-4 mr-1" />
                                {rfidTag ? 'Edit' : 'Assign'}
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
        </TabsContent>
      </Tabs>

      {/* Edit Dialog */}
      <Dialog open={!!editingItem} onOpenChange={(open) => !open && handleCancelEdit()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingItem?.currentTag ? 'Edit' : 'Assign'} RFID Tag
            </DialogTitle>
            <DialogDescription>
              Enter the RFID card number to {editingItem?.currentTag ? 'update' : 'assign to'} this{' '}
              {editingItem?.type === 'student' ? 'student' : editingItem?.type === 'dean' ? 'dean' : 'teacher'}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="rfidTag">
                RFID Tag Number
              </Label>
              <Input
                id="rfidTag"
                value={newRfidTag}
                onChange={(e) => setNewRfidTag(e.target.value)}
                placeholder="e.g., RFID-2025-001234"
                className="font-mono"
                autoFocus
              />
              <p className="text-xs text-muted-foreground">
                This unique identifier is encoded in the RFID card
              </p>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-md p-3 space-y-1">
              <p className="text-xs font-semibold text-amber-900">⚡ Important:</p>
              <ul className="text-xs text-amber-800 list-disc list-inside space-y-1">
                <li>Each RFID tag must be unique across all users</li>
                <li>The tag is used for attendance tracking at classroom scanners</li>
                <li>Make sure the tag matches the physical RFID card</li>
                <li>You can update this tag if the card needs to be replaced</li>
              </ul>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={handleCancelEdit}>
              <X className="h-4 w-4 mr-2" />
              Cancel
            </Button>
            <Button onClick={handleSaveRfidTag} disabled={!newRfidTag.trim()}>
              <Save className="h-4 w-4 mr-2" />
              Save RFID Tag
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Students with RFID</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">
                {students.filter(s => s.rfidTag).length}
              </span>
              <span className="text-muted-foreground">/ {students.length} total</span>
            </div>
            <div className="mt-2 h-2 bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all"
                style={{
                  width: `${students.length > 0 ? (students.filter(s => s.rfidTag).length / students.length) * 100 : 0}%`,
                }}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Teachers with RFID</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">
                {teachers.filter(t => (t as any).rfidTag).length}
              </span>
              <span className="text-muted-foreground">/ {teachers.length} total</span>
            </div>
            <div className="mt-2 h-2 bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all"
                style={{
                  width: `${teachers.length > 0 ? (teachers.filter(t => (t as any).rfidTag).length / teachers.length) * 100 : 0}%`,
                }}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Deans with RFID</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">
                {deans.filter(d => (d as any).rfidTag).length}
              </span>
              <span className="text-muted-foreground">/ {deans.length} total</span>
            </div>
            <div className="mt-2 h-2 bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all"
                style={{
                  width: `${deans.length > 0 ? (deans.filter(d => (d as any).rfidTag).length / deans.length) * 100 : 0}%`,
                }}
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
