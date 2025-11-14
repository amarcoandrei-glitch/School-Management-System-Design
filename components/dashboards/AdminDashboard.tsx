import React, { useState } from 'react';
import { DashboardLayout } from '../DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';
import { 
  LayoutDashboard, 
  Megaphone, 
  UserPlus, 
  Users, 
  ClipboardCheck, 
  GraduationCap, 
  DollarSign, 
  BarChart3, 
  Settings,
  TrendingUp,
  Calendar,
  AlertCircle,
  CheckCircle,
  Clock,
  Building2,
  FileText,
  UserCog,
  Edit2,
  Trash2,
  Link,
  Unlink,
  X,
  Search,
  CreditCard
} from 'lucide-react';
import { User, Parent, Student } from '../../lib/types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { toast } from 'sonner@2.0.3';
import { useStudents, useTeachers, useAnnouncements, useAllUsers, useParents } from '../../hooks/useFirestoreData';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Checkbox } from '../ui/checkbox';
import { ScrollArea } from '../ui/scroll-area';
import { Separator } from '../ui/separator';
import { addParent, updateParent, deleteParent, linkStudentToParent, unlinkStudentFromParent, registerUser, deleteUser, updateUserData } from '../../lib/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '../../lib/firebase';
import { addDoc, collection, Timestamp, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { DeanManagement } from '../DeanManagement';
import { DepartmentManagement } from '../DepartmentManagement';
import { CourseManagement } from '../CourseManagement';
import { ScheduleManagement } from '../ScheduleManagement';
import { TeacherSubjectManagement } from '../TeacherSubjectManagement';
import { RFIDManagement } from '../RFIDManagement';
import { AnnouncementManagement } from '../AnnouncementManagement';
import { Settings as SettingsPage } from '../Settings';
import { Resources as ResourcesPage } from '../Resources';

interface AdminDashboardProps {
  user: User;
  onLogout?: () => void;
}

export function AdminDashboard({ user, onLogout }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Fetch real-time data from Firebase
  const { students, loading: studentsLoading, refetch: refetchStudents } = useStudents();
  const { teachers, loading: teachersLoading } = useTeachers();
  const { announcements, loading: announcementsLoading } = useAnnouncements('admin');
  const { users, loading: usersLoading, refetch: refetchUsers } = useAllUsers();
  const { parents, loading: parentsLoading, refetch: refetchParents } = useParents();
  
  // Parent management state
  const [isParentDialogOpen, setIsParentDialogOpen] = useState(false);
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [editingParent, setEditingParent] = useState<Parent | null>(null);
  const [selectedParentForLink, setSelectedParentForLink] = useState<Parent | null>(null);
  const [selectedStudentsForLink, setSelectedStudentsForLink] = useState<string[]>([]);
  const [selectedStudentsForCreate, setSelectedStudentsForCreate] = useState<string[]>([]);
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [parentForm, setParentForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    address: '',
    relationship: 'parent'
  });
  
  // Parent management functions
  const handleOpenAddParent = () => {
    setEditingParent(null);
    setParentForm({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      address: '',
      relationship: 'parent'
    });
    setSelectedStudentsForCreate([]);
    setStudentSearchQuery('');
    setIsParentDialogOpen(true);
  };
  
  const handleOpenEditParent = (parent: Parent) => {
    setEditingParent(parent);
    setParentForm({
      firstName: parent.firstName,
      lastName: parent.lastName,
      email: parent.email,
      phone: parent.phone || '',
      address: parent.address,
      relationship: parent.relationship
    });
    setIsParentDialogOpen(true);
  };
  
  const handleSaveParent = async () => {
    try {
      if (editingParent) {
        // Update existing parent
        await updateParent(editingParent.id, {
          ...parentForm,
          updatedAt: new Date()
        });
        toast.success('Parent updated successfully!');
      } else {
        // Create new parent record
        const newParentData = {
          userId: `parent_${Date.now()}`,
          ...parentForm,
          childrenIds: selectedStudentsForCreate
        };
        
        // Create Firebase authentication account with default password
        try {
          await createUserWithEmailAndPassword(
            auth,
            parentForm.email,
            'parent123' // Default password for all parents
          );
          toast.success('Parent authentication account created with password: parent123');
        } catch (authError: any) {
          if (authError.code === 'auth/email-already-in-use') {
            toast.warning('Email already has an account - continuing with Firestore setup');
          } else {
            throw authError;
          }
        }
        
        // Create user account in Firestore
        await registerUser({
          id: newParentData.userId,
          name: `${parentForm.firstName} ${parentForm.lastName}`,
          email: parentForm.email,
          role: 'parent'
        });
        
        // Create parent record
        const parentId = await addParent(newParentData);
        
        // Link selected students to parent
        if (selectedStudentsForCreate.length > 0) {
          for (const studentId of selectedStudentsForCreate) {
            await linkStudentToParent(studentId, parentId);
          }
        }
        
        toast.success(`Parent added successfully! Login credentials sent. Default password: parent123 ${selectedStudentsForCreate.length > 0 ? `Linked to ${selectedStudentsForCreate.length} student(s).` : ''}`);
      }
      
      setIsParentDialogOpen(false);
      refetchParents();
      refetchStudents();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save parent');
    }
  };
  
  const handleDeleteParent = async (parentId: string) => {
    if (!confirm('Are you sure you want to delete this parent? This will unlink all associated students.')) {
      return;
    }
    
    try {
      await deleteParent(parentId);
      toast.success('Parent deleted successfully!');
      refetchParents();
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete parent');
    }
  };
  
  const handleOpenLinkStudents = (parent: Parent) => {
    setSelectedParentForLink(parent);
    setSelectedStudentsForLink([...(parent.childrenIds || [])]);
    setIsLinkDialogOpen(true);
  };
  
  const handleToggleStudentLink = (studentId: string) => {
    setSelectedStudentsForLink(prev => 
      prev.includes(studentId) 
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };
  
  const handleToggleStudentForCreate = (studentId: string) => {
    setSelectedStudentsForCreate(prev => 
      prev.includes(studentId) 
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };
  
  const handleSaveStudentLinks = async () => {
    if (!selectedParentForLink) return;
    
    try {
      const currentLinks = selectedParentForLink.childrenIds || [];
      const newLinks = selectedStudentsForLink;
      
      // Find students to link (newly selected)
      const toLink = newLinks.filter(id => !currentLinks.includes(id));
      
      // Find students to unlink (deselected)
      const toUnlink = currentLinks.filter(id => !newLinks.includes(id));
      
      // Link new students
      for (const studentId of toLink) {
        await linkStudentToParent(studentId, selectedParentForLink.id);
      }
      
      // Unlink removed students
      for (const studentId of toUnlink) {
        await unlinkStudentFromParent(studentId, selectedParentForLink.id);
      }
      
      toast.success('Student links updated successfully!');
      setIsLinkDialogOpen(false);
      refetchParents();
      refetchStudents();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update student links');
    }
  };

  // User management state
  const [isUserEditDialogOpen, setIsUserEditDialogOpen] = useState(false);
  const [isUserDeleteDialogOpen, setIsUserDeleteDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    role: 'student' as User['role'],
    departmentId: ''
  });

  // Announcement management state
  const [isAnnouncementDialogOpen, setIsAnnouncementDialogOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<any | null>(null);
  const [announcementForm, setAnnouncementForm] = useState({
    title: '',
    content: '',
    activityType: '',
    eventStartDate: '',
    eventStartTime: '',
    eventEndDate: '',
    eventEndTime: '',
    priority: 'medium' as 'low' | 'medium' | 'high',
    targetRoles: [] as string[],
    isPublished: true
  });

  // User management functions
  const handleOpenEditUser = (userToEdit: User) => {
    setEditingUser(userToEdit);
    setUserForm({
      name: userToEdit.name,
      email: userToEdit.email,
      role: userToEdit.role,
      departmentId: userToEdit.departmentId || ''
    });
    setIsUserEditDialogOpen(true);
  };

  const handleSaveUser = async () => {
    if (!editingUser) return;

    try {
      await updateUserData(editingUser.id, {
        name: userForm.name,
        email: userForm.email,
        role: userForm.role,
        departmentId: userForm.departmentId || undefined
      });

      toast.success('User updated successfully!');
      setIsUserEditDialogOpen(false);
      refetchUsers();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update user');
    }
  };

  const handleOpenDeleteUser = (userToDelete: User) => {
    setDeletingUser(userToDelete);
    setIsUserDeleteDialogOpen(true);
  };

  const handleConfirmDeleteUser = async () => {
    if (!deletingUser) return;

    try {
      await deleteUser(deletingUser.id, deletingUser.role);
      toast.success('User deleted successfully!');
      setIsUserDeleteDialogOpen(false);
      setDeletingUser(null);
      refetchUsers();
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete user');
    }
  };

  const sidebarItems = [
    { label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, active: activeTab === 'dashboard', onClick: () => setActiveTab('dashboard') },
    { label: 'Users', icon: <Users className="h-4 w-4" />, active: activeTab === 'users', onClick: () => setActiveTab('users') },
    { label: 'Departments', icon: <Building2 className="h-4 w-4" />, active: activeTab === 'departments', onClick: () => setActiveTab('departments') },
    { label: 'Classrooms', icon: <GraduationCap className="h-4 w-4" />, active: activeTab === 'classrooms', onClick: () => setActiveTab('classrooms') },
    { label: 'RFID Management', icon: <CreditCard className="h-4 w-4" />, active: activeTab === 'rfid', onClick: () => setActiveTab('rfid') },
    { label: 'Announcements', icon: <Megaphone className="h-4 w-4" />, active: activeTab === 'announcements', onClick: () => setActiveTab('announcements') },
    { label: 'Reports', icon: <BarChart3 className="h-4 w-4" />, active: activeTab === 'reports', onClick: () => setActiveTab('reports') },
    { label: 'Resources', icon: <FileText className="h-4 w-4" />, active: activeTab === 'resources', onClick: () => setActiveTab('resources') },
    { label: 'Settings', icon: <Settings className="h-4 w-4" />, active: activeTab === 'settings', onClick: () => setActiveTab('settings') }
  ];

  // Stats data
  const statsCards = [
    {
      title: 'Total Students',
      value: students.length.toString(),
      change: '+12.5%',
      icon: Users,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50'
    },
    {
      title: 'Total Teachers',
      value: teachers.length.toString(),
      change: '+2.1%',
      icon: GraduationCap,
      color: 'text-green-600',
      bgColor: 'bg-green-50'
    },
    {
      title: 'Total Users',
      value: users.length.toString(),
      change: '+8.3%',
      icon: Users,
      color: 'text-purple-600',
      bgColor: 'bg-purple-50'
    },
    {
      title: 'Active Departments',
      value: '8',
      change: '+1',
      icon: Building2,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50'
    }
  ];

  // Sample chart data
  const enrollmentData = [
    { month: 'Jan', students: 400 },
    { month: 'Feb', students: 420 },
    { month: 'Mar', students: 450 },
    { month: 'Apr', students: 480 },
    { month: 'May', students: 510 },
    { month: 'Jun', students: 540 }
  ];

  const content = (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-primary to-accent rounded-2xl p-8 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl mb-2">Admin Dashboard</h1>
            <p className="text-green-100">Welcome back, {user.name}</p>
          </div>
          <div className="bg-white/20 p-4 rounded-xl backdrop-blur-sm">
            <Settings className="h-10 w-10" />
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statsCards.map((stat) => (
          <Card key={stat.title} className="hover:shadow-lg transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              <div className={`${stat.bgColor} p-2 rounded-lg`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <p className="text-xs text-muted-foreground mt-1">
                <span className="text-green-600">{stat.change}</span> from last month
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-9 lg:w-auto">
          <TabsTrigger value="dashboard">Overview</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="deans">Deans</TabsTrigger>
          <TabsTrigger value="departments">Departments</TabsTrigger>
          <TabsTrigger value="courses">Courses</TabsTrigger>
          <TabsTrigger value="schedules">Schedules</TabsTrigger>
          <TabsTrigger value="teachers">Teachers</TabsTrigger>
          <TabsTrigger value="rfid">RFID</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        {/* Dashboard Tab */}
        <TabsContent value="dashboard" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Student Enrollment Trend</CardTitle>
                <CardDescription>Monthly enrollment growth</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={enrollmentData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="students" stroke="#1B5E20" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>Common administrative tasks</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button className="w-full justify-start" variant="outline">
                  <UserPlus className="mr-2 h-4 w-4" />
                  Add New User
                </Button>
                <Button className="w-full justify-start" variant="outline">
                  <Building2 className="mr-2 h-4 w-4" />
                  Manage Departments
                </Button>
                <Button className="w-full justify-start" variant="outline">
                  <Megaphone className="mr-2 h-4 w-4" />
                  Create Announcement
                </Button>
                <Button className="w-full justify-start" variant="outline">
                  <FileText className="mr-2 h-4 w-4" />
                  Generate Report
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Users Tab */}
        <TabsContent value="users" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>All Users</CardTitle>
              <CardDescription>
                {usersLoading ? 'Loading...' : `${users.length} users in the system`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {usersLoading ? (
                <p className="text-center text-muted-foreground py-8">Loading users...</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.slice(0, 10).map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">
                          {u.name || u.email?.split('@')[0] || 'No Name'}
                        </TableCell>
                        <TableCell>{u.email}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {u.role}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button 
                              size="sm" 
                              variant="ghost"
                              onClick={() => handleOpenEditUser(u)}
                            >
                              <Edit2 className="h-4 w-4 mr-1" />
                              Edit
                            </Button>
                            <Button 
                              size="sm" 
                              variant="ghost"
                              onClick={() => handleOpenDeleteUser(u)}
                              className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            >
                              <Trash2 className="h-4 w-4 mr-1" />
                              Delete
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Deans Tab */}
        <TabsContent value="deans" className="space-y-4">
          <DeanManagement />
        </TabsContent>

        {/* Departments Tab */}
        <TabsContent value="departments" className="space-y-4">
          <DepartmentManagement />
        </TabsContent>

        {/* Courses Tab */}
        <TabsContent value="courses" className="space-y-4">
          <CourseManagement />
        </TabsContent>

        {/* Schedules Tab */}
        <TabsContent value="schedules" className="space-y-4">
          <ScheduleManagement />
        </TabsContent>

        {/* Teachers Tab */}
        <TabsContent value="teachers" className="space-y-4">
          <TeacherSubjectManagement />
        </TabsContent>

        {/* RFID Management Tab */}
        <TabsContent value="rfid" className="space-y-4">
          <RFIDManagement />
        </TabsContent>

        {/* Announcements Tab */}
        <TabsContent value="announcements" className="space-y-4">
          <AnnouncementManagement user={user} />
        </TabsContent>

        {/* Reports Tab */}
        <TabsContent value="reports" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Reports & Analytics</CardTitle>
              <CardDescription>Generate and view system reports</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-center text-muted-foreground py-8">
                Reporting features coming soon
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Resources Tab */}
        <TabsContent value="resources" className="space-y-4">
          <ResourcesPage user={user} />
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings" className="space-y-4">
          <SettingsPage user={user} />
        </TabsContent>
      </Tabs>

      {/* Parent Add/Edit Dialog */}
      <Dialog open={isParentDialogOpen} onOpenChange={setIsParentDialogOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>{editingParent ? 'Edit Parent' : 'Add New Parent'}</DialogTitle>
            <DialogDescription>
              {editingParent ? 'Update parent information' : 'Create a new parent account and link students'}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[calc(90vh-200px)] pr-4">
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First Name *</Label>
                  <Input
                    id="firstName"
                    value={parentForm.firstName}
                    onChange={(e) => setParentForm({ ...parentForm, firstName: e.target.value })}
                    placeholder="John"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Last Name *</Label>
                  <Input
                    id="lastName"
                    value={parentForm.lastName}
                    onChange={(e) => setParentForm({ ...parentForm, lastName: e.target.value })}
                    placeholder="Doe"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={parentForm.email}
                  onChange={(e) => setParentForm({ ...parentForm, email: e.target.value })}
                  placeholder="parent@example.com"
                  disabled={!!editingParent}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={parentForm.phone}
                  onChange={(e) => setParentForm({ ...parentForm, phone: e.target.value })}
                  placeholder="+1 234 567 8900"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Address *</Label>
                <Input
                  id="address"
                  value={parentForm.address}
                  onChange={(e) => setParentForm({ ...parentForm, address: e.target.value })}
                  placeholder="123 Main St, City, State"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="relationship">Relationship</Label>
                <Select 
                  value={parentForm.relationship} 
                  onValueChange={(value) => setParentForm({ ...parentForm, relationship: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select relationship" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="parent">Parent</SelectItem>
                    <SelectItem value="guardian">Guardian</SelectItem>
                    <SelectItem value="mother">Mother</SelectItem>
                    <SelectItem value="father">Father</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {!editingParent && (
                <>
                  <Separator className="my-4" />
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label>Link Students (Optional)</Label>
                      <Badge variant="secondary">
                        {selectedStudentsForCreate.length} selected
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Search and select students to link to this parent account
                    </p>
                    
                    <div className="relative">
                      <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search by name or email..."
                        value={studentSearchQuery}
                        onChange={(e) => setStudentSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>

                    <ScrollArea className="h-[200px] rounded-md border">
                      <div className="p-4 space-y-2">
                        {studentsLoading ? (
                          <p className="text-center text-muted-foreground py-4">Loading students...</p>
                        ) : students.length === 0 ? (
                          <p className="text-center text-muted-foreground py-4">No students available</p>
                        ) : (
                          students
                            .filter(student => {
                              const query = studentSearchQuery.toLowerCase();
                              return (
                                (student.firstName || '').toLowerCase().includes(query) ||
                                (student.lastName || '').toLowerCase().includes(query) ||
                                (student.email || '').toLowerCase().includes(query) ||
                                (student.studentNumber || '').toLowerCase().includes(query)
                              );
                            })
                            .map((student) => (
                              <div 
                                key={student.id} 
                                className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted cursor-pointer"
                                onClick={() => handleToggleStudentForCreate(student.id)}
                              >
                                <Checkbox
                                  id={`create-student-${student.id}`}
                                  checked={selectedStudentsForCreate.includes(student.id)}
                                  onCheckedChange={() => handleToggleStudentForCreate(student.id)}
                                />
                                <Label
                                  htmlFor={`create-student-${student.id}`}
                                  className="flex-1 cursor-pointer"
                                >
                                  <div>
                                    <p className="font-medium">
                                      {student.firstName || 'N/A'} {student.lastName || 'N/A'}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                      {student.email || 'No email'} • {student.studentNumber || 'No ID'}
                                    </p>
                                  </div>
                                </Label>
                              </div>
                            ))
                        )}
                      </div>
                    </ScrollArea>
                  </div>
                </>
              )}
            </div>
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsParentDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveParent} className="bg-primary hover:bg-primary/90">
              {editingParent ? 'Update Parent' : 'Create Parent'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Link Students Dialog */}
      <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Link Students to Parent</DialogTitle>
            <DialogDescription>
              Select students to link with {selectedParentForLink?.firstName} {selectedParentForLink?.lastName}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 max-h-[400px] overflow-y-auto">
            {studentsLoading ? (
              <p className="text-center text-muted-foreground py-8">Loading students...</p>
            ) : students.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No students available</p>
            ) : (
              <div className="space-y-2">
                {students.map((student) => (
                  <div key={student.id} className="flex items-center space-x-3 p-3 rounded-lg hover:bg-muted">
                    <Checkbox
                      id={`student-${student.id}`}
                      checked={selectedStudentsForLink.includes(student.id)}
                      onCheckedChange={() => handleToggleStudentLink(student.id)}
                    />
                    <Label
                      htmlFor={`student-${student.id}`}
                      className="flex-1 cursor-pointer"
                    >
                      <div>
                        <p className="font-medium">{student.firstName || 'N/A'} {student.lastName || 'N/A'}</p>
                        <p className="text-sm text-muted-foreground">{student.email || 'No email'} • {student.studentNumber || 'No ID'}</p>
                      </div>
                    </Label>
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsLinkDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveStudentLinks} className="bg-primary hover:bg-primary/90">
              Save Links
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* User Edit Dialog */}
      <Dialog open={isUserEditDialogOpen} onOpenChange={setIsUserEditDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              Update user information. Changes will be saved to the database.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-user-name">Full Name</Label>
              <Input
                id="edit-user-name"
                value={userForm.name}
                onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                placeholder="Enter full name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-user-email">Email Address</Label>
              <Input
                id="edit-user-email"
                type="email"
                value={userForm.email}
                onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                placeholder="Enter email address"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-user-role">Role</Label>
              <Select
                value={userForm.role}
                onValueChange={(value) => setUserForm({ ...userForm, role: value as User['role'] })}
              >
                <SelectTrigger id="edit-user-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">Student</SelectItem>
                  <SelectItem value="teacher">Teacher</SelectItem>
                  <SelectItem value="parent">Parent</SelectItem>
                  <SelectItem value="dean">Dean</SelectItem>
                  <SelectItem value="registrar">Registrar</SelectItem>
                  <SelectItem value="admin">Administrator</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-user-dept">Department ID (Optional)</Label>
              <Input
                id="edit-user-dept"
                value={userForm.departmentId}
                onChange={(e) => setUserForm({ ...userForm, departmentId: e.target.value })}
                placeholder="Enter department ID (optional)"
              />
              <p className="text-xs text-muted-foreground">
                Leave empty if not applicable to this role
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsUserEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveUser} className="bg-primary hover:bg-primary/90">
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* User Delete Confirmation Dialog */}
      <Dialog open={isUserDeleteDialogOpen} onOpenChange={setIsUserDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              Delete User
            </DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete the user account and all associated data.
            </DialogDescription>
          </DialogHeader>

          {deletingUser && (
            <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-destructive mt-0.5" />
                <div className="flex-1 space-y-1">
                  <p className="font-medium">You are about to delete:</p>
                  <p className="text-sm"><span className="font-medium">Name:</span> {deletingUser.name}</p>
                  <p className="text-sm"><span className="font-medium">Email:</span> {deletingUser.email}</p>
                  <p className="text-sm">
                    <span className="font-medium">Role:</span>{' '}
                    <Badge variant="outline" className="capitalize">{deletingUser.role}</Badge>
                  </p>
                </div>
              </div>
              
              <Separator />
              
              <div className="space-y-2">
                <p className="text-sm font-medium text-destructive">This will also delete:</p>
                <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                  <li className="flex items-center gap-2">
                    <span className="h-1 w-1 rounded-full bg-destructive" />
                    User account and profile
                  </li>
                  {deletingUser.role === 'student' && (
                    <>
                      <li className="flex items-center gap-2">
                        <span className="h-1 w-1 rounded-full bg-destructive" />
                        All billing accounts and payment history
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="h-1 w-1 rounded-full bg-destructive" />
                        Enrollment records
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="h-1 w-1 rounded-full bg-destructive" />
                        Removal from all class schedules
                      </li>
                    </>
                  )}
                  {deletingUser.role === 'teacher' && (
                    <li className="flex items-center gap-2">
                      <span className="h-1 w-1 rounded-full bg-destructive" />
                      Unassignment from all teaching schedules
                    </li>
                  )}
                  {deletingUser.role === 'parent' && (
                    <li className="flex items-center gap-2">
                      <span className="h-1 w-1 rounded-full bg-destructive" />
                      Parent-child links (children won't be deleted)
                    </li>
                  )}
                  <li className="flex items-center gap-2">
                    <span className="h-1 w-1 rounded-full bg-destructive" />
                    All community posts and comments
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1 w-1 rounded-full bg-destructive" />
                    Department associations
                  </li>
                </ul>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsUserDeleteDialogOpen(false);
                setDeletingUser(null);
              }}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={handleConfirmDeleteUser}
              className="bg-destructive hover:bg-destructive/90"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  return <DashboardLayout user={user} onLogout={onLogout || (() => {})} sidebarItems={sidebarItems}>{content}</DashboardLayout>;
}