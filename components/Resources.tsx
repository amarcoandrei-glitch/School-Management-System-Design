import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { 
  BookOpen, 
  FileText, 
  Video, 
  Download,
  Search,
  ExternalLink,
  Calendar,
  GraduationCap,
  UserCheck,
  ClipboardList,
  HelpCircle,
  Shield,
  Building2,
  Users,
  Megaphone,
  Award,
  BarChart3,
  Settings,
  FileQuestion,
  Globe,
  Mail,
  Phone,
  MapPin,
  Clock
} from 'lucide-react';
import { User as UserType } from '../lib/types';
import { ScrollArea } from './ui/scroll-area';
import { Separator } from './ui/separator';

interface ResourcesProps {
  user: UserType;
}

interface Resource {
  id: string;
  title: string;
  description: string;
  type: 'document' | 'video' | 'link' | 'guide';
  category: string;
  icon: React.ReactNode;
  fileSize?: string;
  duration?: string;
  url?: string;
}

export function Resources({ user }: ResourcesProps) {
  const [searchQuery, setSearchQuery] = useState('');

  // Role-specific resources
  const getResourcesByRole = (): Resource[] => {
    const commonResources: Resource[] = [
      {
        id: 'handbook',
        title: 'Student Handbook 2024-2025',
        description: 'Official student handbook with policies and guidelines',
        type: 'document',
        category: 'Policies',
        icon: <BookOpen className="h-5 w-5" />,
        fileSize: '2.4 MB'
      },
      {
        id: 'calendar',
        title: 'Academic Calendar',
        description: 'Important dates and events for the academic year',
        type: 'document',
        category: 'Planning',
        icon: <Calendar className="h-5 w-5" />,
        fileSize: '856 KB'
      },
      {
        id: 'contact',
        title: 'School Directory',
        description: 'Contact information for faculty and staff',
        type: 'document',
        category: 'Contact',
        icon: <Phone className="h-5 w-5" />,
        fileSize: '1.2 MB'
      }
    ];

    switch (user.role) {
      case 'admin':
        return [
          ...commonResources,
          {
            id: 'admin-guide',
            title: 'Administrator Guide',
            description: 'Complete guide to system administration',
            type: 'guide',
            category: 'Administration',
            icon: <Settings className="h-5 w-5" />,
            fileSize: '5.6 MB'
          },
          {
            id: 'user-management',
            title: 'User Management Tutorial',
            description: 'How to manage users, roles, and permissions',
            type: 'video',
            category: 'Training',
            icon: <Video className="h-5 w-5" />,
            duration: '15 min'
          },
          {
            id: 'system-config',
            title: 'System Configuration',
            description: 'Configure system settings and preferences',
            type: 'document',
            category: 'Technical',
            icon: <Settings className="h-5 w-5" />,
            fileSize: '3.2 MB'
          },
          {
            id: 'data-privacy',
            title: 'Data Privacy & Security Policy',
            description: 'Guidelines for handling sensitive information',
            type: 'document',
            category: 'Policies',
            icon: <Shield className="h-5 w-5" />,
            fileSize: '1.8 MB'
          },
          {
            id: 'reports',
            title: 'Report Generation Guide',
            description: 'How to generate and export system reports',
            type: 'guide',
            category: 'Analytics',
            icon: <BarChart3 className="h-5 w-5" />,
            fileSize: '2.1 MB'
          }
        ];

      case 'teacher':
        return [
          ...commonResources,
          {
            id: 'teaching-guide',
            title: 'Teaching Resources & Guidelines',
            description: 'Best practices and resources for effective teaching',
            type: 'guide',
            category: 'Teaching',
            icon: <GraduationCap className="h-5 w-5" />,
            fileSize: '4.2 MB'
          },
          {
            id: 'grading',
            title: 'Grading System Tutorial',
            description: 'How to use the grading system effectively',
            type: 'video',
            category: 'Grading',
            icon: <Video className="h-5 w-5" />,
            duration: '12 min'
          },
          {
            id: 'curriculum',
            title: 'Curriculum Guidelines',
            description: 'Official curriculum standards and requirements',
            type: 'document',
            category: 'Curriculum',
            icon: <ClipboardList className="h-5 w-5" />,
            fileSize: '3.5 MB'
          },
          {
            id: 'attendance',
            title: 'Attendance Management Guide',
            description: 'How to track and manage student attendance',
            type: 'guide',
            category: 'Management',
            icon: <UserCheck className="h-5 w-5" />,
            fileSize: '1.9 MB'
          },
          {
            id: 'lesson-plans',
            title: 'Lesson Plan Templates',
            description: 'Ready-to-use templates for lesson planning',
            type: 'document',
            category: 'Planning',
            icon: <FileText className="h-5 w-5" />,
            fileSize: '2.8 MB'
          },
          {
            id: 'assessment',
            title: 'Assessment Best Practices',
            description: 'Guidelines for creating effective assessments',
            type: 'document',
            category: 'Assessment',
            icon: <Award className="h-5 w-5" />,
            fileSize: '2.3 MB'
          }
        ];

      case 'student':
        return [
          ...commonResources,
          {
            id: 'study-guide',
            title: 'Effective Study Techniques',
            description: 'Tips and strategies for academic success',
            type: 'guide',
            category: 'Learning',
            icon: <BookOpen className="h-5 w-5" />,
            fileSize: '1.5 MB'
          },
          {
            id: 'enrollment',
            title: 'Enrollment Guide',
            description: 'Step-by-step guide to course enrollment',
            type: 'video',
            category: 'Enrollment',
            icon: <Video className="h-5 w-5" />,
            duration: '8 min'
          },
          {
            id: 'library',
            title: 'Library Resources',
            description: 'How to access digital library and research materials',
            type: 'guide',
            category: 'Resources',
            icon: <BookOpen className="h-5 w-5" />,
            fileSize: '2.1 MB'
          },
          {
            id: 'scholarships',
            title: 'Scholarship Opportunities',
            description: 'Available scholarships and financial aid',
            type: 'document',
            category: 'Financial',
            icon: <Award className="h-5 w-5" />,
            fileSize: '1.7 MB'
          },
          {
            id: 'time-management',
            title: 'Time Management for Students',
            description: 'Balance academics, activities, and personal life',
            type: 'video',
            category: 'Skills',
            icon: <Video className="h-5 w-5" />,
            duration: '10 min'
          },
          {
            id: 'career',
            title: 'Career Development Resources',
            description: 'Prepare for your future career',
            type: 'guide',
            category: 'Career',
            icon: <GraduationCap className="h-5 w-5" />,
            fileSize: '3.1 MB'
          }
        ];

      case 'parent':
        return [
          ...commonResources,
          {
            id: 'parent-handbook',
            title: 'Parent Handbook',
            description: 'Essential information for parents and guardians',
            type: 'document',
            category: 'Policies',
            icon: <BookOpen className="h-5 w-5" />,
            fileSize: '2.8 MB'
          },
          {
            id: 'portal-guide',
            title: 'Parent Portal Guide',
            description: 'How to use the parent portal effectively',
            type: 'video',
            category: 'Tutorial',
            icon: <Video className="h-5 w-5" />,
            duration: '7 min'
          },
          {
            id: 'support',
            title: 'Supporting Your Child\'s Education',
            description: 'Tips for parental involvement in education',
            type: 'guide',
            category: 'Parenting',
            icon: <Users className="h-5 w-5" />,
            fileSize: '2.2 MB'
          },
          {
            id: 'communication',
            title: 'School Communication Guidelines',
            description: 'How to communicate with teachers and staff',
            type: 'document',
            category: 'Communication',
            icon: <Mail className="h-5 w-5" />,
            fileSize: '1.4 MB'
          },
          {
            id: 'events',
            title: 'Parent Involvement Opportunities',
            description: 'Ways to participate in school activities',
            type: 'document',
            category: 'Engagement',
            icon: <Calendar className="h-5 w-5" />,
            fileSize: '1.6 MB'
          }
        ];

      case 'dean':
        return [
          ...commonResources,
          {
            id: 'dean-handbook',
            title: 'Dean\'s Administrative Handbook',
            description: 'Complete guide for department administration',
            type: 'guide',
            category: 'Administration',
            icon: <Building2 className="h-5 w-5" />,
            fileSize: '4.8 MB'
          },
          {
            id: 'program-management',
            title: 'Program Management Guide',
            description: 'Managing academic programs and curriculum',
            type: 'document',
            category: 'Programs',
            icon: <ClipboardList className="h-5 w-5" />,
            fileSize: '3.9 MB'
          },
          {
            id: 'faculty-dev',
            title: 'Faculty Development Resources',
            description: 'Resources for teacher training and development',
            type: 'guide',
            category: 'Faculty',
            icon: <Users className="h-5 w-5" />,
            fileSize: '3.3 MB'
          },
          {
            id: 'accreditation',
            title: 'Accreditation Standards',
            description: 'Academic standards and accreditation requirements',
            type: 'document',
            category: 'Standards',
            icon: <Award className="h-5 w-5" />,
            fileSize: '5.2 MB'
          },
          {
            id: 'budget',
            title: 'Department Budget Planning',
            description: 'Financial planning and budget management',
            type: 'guide',
            category: 'Finance',
            icon: <BarChart3 className="h-5 w-5" />,
            fileSize: '2.7 MB'
          }
        ];

      case 'registrar':
        return [
          ...commonResources,
          {
            id: 'registrar-manual',
            title: 'Registrar\'s Operations Manual',
            description: 'Complete guide to registrar operations',
            type: 'guide',
            category: 'Operations',
            icon: <FileText className="h-5 w-5" />,
            fileSize: '5.1 MB'
          },
          {
            id: 'enrollment-procedures',
            title: 'Enrollment Procedures',
            description: 'Step-by-step enrollment and registration procedures',
            type: 'document',
            category: 'Enrollment',
            icon: <ClipboardList className="h-5 w-5" />,
            fileSize: '3.6 MB'
          },
          {
            id: 'records-management',
            title: 'Records Management System',
            description: 'How to manage student records and transcripts',
            type: 'guide',
            category: 'Records',
            icon: <FileText className="h-5 w-5" />,
            fileSize: '4.2 MB'
          },
          {
            id: 'compliance',
            title: 'Compliance & Regulations',
            description: 'Educational regulations and compliance requirements',
            type: 'document',
            category: 'Legal',
            icon: <Shield className="h-5 w-5" />,
            fileSize: '3.8 MB'
          },
          {
            id: 'graduation',
            title: 'Graduation Processing Guide',
            description: 'Managing graduation requirements and ceremonies',
            type: 'guide',
            category: 'Graduation',
            icon: <Award className="h-5 w-5" />,
            fileSize: '2.9 MB'
          }
        ];

      default:
        return commonResources;
    }
  };

  const resources = getResourcesByRole();

  const filteredResources = resources.filter((resource) =>
    resource.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    resource.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    resource.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const categories = Array.from(new Set(resources.map((r) => r.category)));

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'document':
        return <FileText className="h-4 w-4" />;
      case 'video':
        return <Video className="h-4 w-4" />;
      case 'link':
        return <ExternalLink className="h-4 w-4" />;
      case 'guide':
        return <BookOpen className="h-4 w-4" />;
      default:
        return <FileText className="h-4 w-4" />;
    }
  };

  const getTypeBadgeColor = (type: string) => {
    switch (type) {
      case 'document':
        return 'bg-blue-100 text-blue-700';
      case 'video':
        return 'bg-purple-100 text-purple-700';
      case 'link':
        return 'bg-green-100 text-green-700';
      case 'guide':
        return 'bg-orange-100 text-orange-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-primary to-accent rounded-2xl p-8 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl mb-2">Resources</h1>
            <p className="text-green-100">Access guides, documents, and helpful materials</p>
          </div>
          <div className="bg-white/20 p-4 rounded-xl backdrop-blur-sm">
            <BookOpen className="h-10 w-10" />
          </div>
        </div>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              placeholder="Search resources..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Quick Links */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Access</CardTitle>
          <CardDescription>Frequently accessed resources</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Button variant="outline" className="h-auto flex-col py-4 gap-2">
              <HelpCircle className="h-6 w-6 text-primary" />
              <span>Help Center</span>
            </Button>
            <Button variant="outline" className="h-auto flex-col py-4 gap-2">
              <FileQuestion className="h-6 w-6 text-primary" />
              <span>FAQs</span>
            </Button>
            <Button variant="outline" className="h-auto flex-col py-4 gap-2">
              <Globe className="h-6 w-6 text-primary" />
              <span>School Website</span>
            </Button>
            <Button variant="outline" className="h-auto flex-col py-4 gap-2">
              <Mail className="h-6 w-6 text-primary" />
              <span>Contact Support</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Resources by Category */}
      <Tabs defaultValue="all" className="space-y-4">
        <TabsList className="w-full justify-start overflow-x-auto flex-wrap h-auto">
          <TabsTrigger value="all">All Resources</TabsTrigger>
          {categories.map((category) => (
            <TabsTrigger key={category} value={category}>
              {category}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="all" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredResources.map((resource) => (
              <Card key={resource.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="bg-primary/10 p-2 rounded-lg text-primary">
                        {resource.icon}
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-base">{resource.title}</CardTitle>
                        <CardDescription className="text-sm mt-1">
                          {resource.description}
                        </CardDescription>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className={getTypeBadgeColor(resource.type)}>
                        {getTypeIcon(resource.type)}
                        <span className="ml-1 capitalize">{resource.type}</span>
                      </Badge>
                      {resource.fileSize && (
                        <span className="text-sm text-muted-foreground">{resource.fileSize}</span>
                      )}
                      {resource.duration && (
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {resource.duration}
                        </div>
                      )}
                    </div>
                    <Button size="sm" className="bg-primary hover:bg-primary/90">
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {categories.map((category) => (
          <TabsContent key={category} value={category} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredResources
                .filter((r) => r.category === category)
                .map((resource) => (
                  <Card key={resource.id} className="hover:shadow-lg transition-shadow">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="bg-primary/10 p-2 rounded-lg text-primary">
                            {resource.icon}
                          </div>
                          <div className="flex-1">
                            <CardTitle className="text-base">{resource.title}</CardTitle>
                            <CardDescription className="text-sm mt-1">
                              {resource.description}
                            </CardDescription>
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className={getTypeBadgeColor(resource.type)}>
                            {getTypeIcon(resource.type)}
                            <span className="ml-1 capitalize">{resource.type}</span>
                          </Badge>
                          {resource.fileSize && (
                            <span className="text-sm text-muted-foreground">{resource.fileSize}</span>
                          )}
                          {resource.duration && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              {resource.duration}
                            </div>
                          )}
                        </div>
                        <Button size="sm" className="bg-primary hover:bg-primary/90">
                          <Download className="h-4 w-4 mr-2" />
                          Download
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
            </div>
          </TabsContent>
        ))}
      </Tabs>

      {/* Contact Information */}
      <Card>
        <CardHeader>
          <CardTitle>Need Help?</CardTitle>
          <CardDescription>Contact information for support</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 p-2 rounded-lg text-primary">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <p className="font-medium">Email Support</p>
                <p className="text-sm text-muted-foreground">support@justinnabu.edu</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 p-2 rounded-lg text-primary">
                <Phone className="h-5 w-5" />
              </div>
              <div>
                <p className="font-medium">Phone</p>
                <p className="text-sm text-muted-foreground">+63 (2) 8123-4567</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 p-2 rounded-lg text-primary">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <p className="font-medium">Office</p>
                <p className="text-sm text-muted-foreground">Admin Building, Room 101</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
