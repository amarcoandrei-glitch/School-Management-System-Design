import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Badge } from './ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { 
  Users, 
  Search,
  GraduationCap,
  BookOpen,
  UserCheck,
  Shield,
  UserCog,
  Building2,
  Mail,
  MessageCircle,
  TrendingUp,
  Award,
  Calendar
} from 'lucide-react';
import { User as UserType } from '../lib/types';
import { ScrollArea } from './ui/scroll-area';
import { Separator } from './ui/separator';

interface CommunityProps {
  user: UserType;
}

// Mock community data - in real app, this would come from Firestore
const communityMembers = [
  { id: '1', name: 'Dr. Sarah Johnson', role: 'teacher', department: 'Computer Science', avatar: '', subjects: 5 },
  { id: '2', name: 'John Smith', role: 'student', department: 'Engineering', avatar: '', yearLevel: '3rd Year' },
  { id: '3', name: 'Maria Garcia', role: 'teacher', department: 'Mathematics', avatar: '', subjects: 4 },
  { id: '4', name: 'Robert Chen', role: 'dean', department: 'Engineering', avatar: '', programs: 3 },
  { id: '5', name: 'Lisa Anderson', role: 'student', department: 'Business', avatar: '', yearLevel: '2nd Year' },
  { id: '6', name: 'Michael Brown', role: 'teacher', department: 'Physics', avatar: '', subjects: 3 },
  { id: '7', name: 'Emily Davis', role: 'parent', department: '', avatar: '', children: 2 },
  { id: '8', name: 'Admin User', role: 'admin', department: 'Administration', avatar: '', },
];

const communityStats = [
  { label: 'Total Students', value: '1,234', icon: <GraduationCap className="h-5 w-5" />, color: 'text-green-600' },
  { label: 'Faculty Members', value: '87', icon: <BookOpen className="h-5 w-5" />, color: 'text-blue-600' },
  { label: 'Active Parents', value: '456', icon: <UserCheck className="h-5 w-5" />, color: 'text-purple-600' },
  { label: 'Departments', value: '12', icon: <Building2 className="h-5 w-5" />, color: 'text-orange-600' },
];

const recentActivity = [
  { id: '1', user: 'Dr. Sarah Johnson', action: 'posted a new announcement', time: '5 minutes ago', icon: <MessageCircle className="h-4 w-4" /> },
  { id: '2', user: 'John Smith', action: 'joined Computer Science program', time: '1 hour ago', icon: <Users className="h-4 w-4" /> },
  { id: '3', user: 'Maria Garcia', action: 'uploaded new learning materials', time: '2 hours ago', icon: <BookOpen className="h-4 w-4" /> },
  { id: '4', user: 'Robert Chen', action: 'approved new course schedule', time: '3 hours ago', icon: <Calendar className="h-4 w-4" /> },
];

export function Community({ user }: CommunityProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('all');

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-red-500';
      case 'teacher': return 'bg-blue-500';
      case 'student': return 'bg-green-500';
      case 'parent': return 'bg-purple-500';
      case 'dean': return 'bg-orange-500';
      case 'registrar': return 'bg-teal-500';
      default: return 'bg-gray-500';
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin': return <Shield className="h-4 w-4" />;
      case 'teacher': return <BookOpen className="h-4 w-4" />;
      case 'student': return <GraduationCap className="h-4 w-4" />;
      case 'parent': return <UserCheck className="h-4 w-4" />;
      case 'dean': return <Building2 className="h-4 w-4" />;
      case 'registrar': return <UserCog className="h-4 w-4" />;
      default: return <Users className="h-4 w-4" />;
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const filteredMembers = communityMembers.filter(member => {
    const matchesSearch = member.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         member.department?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = selectedRole === 'all' || member.role === selectedRole;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-primary">👥 Community</h1>
        <p className="text-muted-foreground">Connect with students, teachers, and staff at JUSTIN NABUNTURAN UNIVERSITY</p>
      </div>

      {/* Community Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {communityStats.map((stat, index) => (
          <Card key={index} className="rounded-2xl shadow-md">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  <p className="text-2xl mt-1">{stat.value}</p>
                </div>
                <div className={stat.color}>
                  {stat.icon}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Community Directory */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="rounded-2xl shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                Community Directory
              </CardTitle>
              <CardDescription>Browse and connect with community members</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Search and Filter */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by name or department..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 rounded-xl"
                  />
                </div>
              </div>

              {/* Role Tabs */}
              <Tabs defaultValue="all" className="w-full" onValueChange={setSelectedRole}>
                <TabsList className="grid w-full grid-cols-7 rounded-xl">
                  <TabsTrigger value="all" className="rounded-lg text-xs">All</TabsTrigger>
                  <TabsTrigger value="student" className="rounded-lg text-xs">Students</TabsTrigger>
                  <TabsTrigger value="teacher" className="rounded-lg text-xs">Teachers</TabsTrigger>
                  <TabsTrigger value="parent" className="rounded-lg text-xs">Parents</TabsTrigger>
                  <TabsTrigger value="dean" className="rounded-lg text-xs">Deans</TabsTrigger>
                  <TabsTrigger value="registrar" className="rounded-lg text-xs">Registrar</TabsTrigger>
                  <TabsTrigger value="admin" className="rounded-lg text-xs">Admin</TabsTrigger>
                </TabsList>
              </Tabs>

              {/* Members List */}
              <ScrollArea className="h-[500px] pr-4">
                <div className="space-y-3">
                  {filteredMembers.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No members found matching your search.
                    </div>
                  ) : (
                    filteredMembers.map((member) => (
                      <Card key={member.id} className="rounded-xl hover:shadow-md transition-shadow">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              <Avatar className="h-12 w-12">
                                <AvatarImage src={member.avatar} />
                                <AvatarFallback className="bg-primary text-primary-foreground">
                                  {getInitials(member.name)}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-medium">{member.name}</p>
                                  <Badge 
                                    variant="secondary" 
                                    className={`${getRoleBadgeColor(member.role)} text-white text-xs`}
                                  >
                                    {getRoleIcon(member.role)}
                                    <span className="ml-1">{member.role}</span>
                                  </Badge>
                                </div>
                                <p className="text-sm text-muted-foreground">
                                  {member.department && `${member.department}`}
                                  {member.yearLevel && ` • ${member.yearLevel}`}
                                  {member.subjects && ` • ${member.subjects} subjects`}
                                  {member.programs && ` • ${member.programs} programs`}
                                  {member.children && ` • ${member.children} children`}
                                </p>
                              </div>
                            </div>
                            <Button variant="outline" size="sm" className="rounded-xl">
                              <Mail className="h-4 w-4 mr-1" />
                              Contact
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Recent Activity */}
          <Card className="rounded-2xl shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary" />
                Recent Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[300px]">
                <div className="space-y-4">
                  {recentActivity.map((activity) => (
                    <div key={activity.id}>
                      <div className="flex items-start gap-3">
                        <div className="mt-1 text-primary">
                          {activity.icon}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm">
                            <span className="font-medium">{activity.user}</span>{' '}
                            <span className="text-muted-foreground">{activity.action}</span>
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">{activity.time}</p>
                        </div>
                      </div>
                      {activity.id !== recentActivity[recentActivity.length - 1].id && (
                        <Separator className="my-3" />
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Quick Links */}
          <Card className="rounded-2xl shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-primary" />
                Quick Links
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="outline" className="w-full justify-start rounded-xl">
                <Building2 className="h-4 w-4 mr-2" />
                Departments
              </Button>
              <Button variant="outline" className="w-full justify-start rounded-xl">
                <Calendar className="h-4 w-4 mr-2" />
                Events Calendar
              </Button>
              <Button variant="outline" className="w-full justify-start rounded-xl">
                <Users className="h-4 w-4 mr-2" />
                Student Organizations
              </Button>
              <Button variant="outline" className="w-full justify-start rounded-xl">
                <MessageCircle className="h-4 w-4 mr-2" />
                Discussion Forums
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
