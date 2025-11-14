import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Checkbox } from './ui/checkbox';
import { ScrollArea } from './ui/scroll-area';
import { Separator } from './ui/separator';
import { Plus, Edit2, Trash2, Calendar, AlertCircle, Megaphone } from 'lucide-react';
import { User, UserRole } from '../lib/types';
import { useAnnouncements } from '../hooks/useFirestoreData';
import { toast } from 'sonner@2.0.3';
import { collection, addDoc, updateDoc, deleteDoc, doc, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface AnnouncementManagementProps {
  user: User;
}

export function AnnouncementManagement({ user }: AnnouncementManagementProps) {
  const { announcements, loading, refetch } = useAnnouncements('admin');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<any | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [form, setForm] = useState({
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

  const handleOpenAdd = () => {
    setEditingAnnouncement(null);
    setForm({
      title: '',
      content: '',
      activityType: '',
      eventStartDate: '',
      eventStartTime: '',
      eventEndDate: '',
      eventEndTime: '',
      priority: 'medium',
      targetRoles: [],
      isPublished: true
    });
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (announcement: any) => {
    setEditingAnnouncement(announcement);
    
    // Format dates for input fields
    const eventStart = announcement.eventStartDate?.toDate ? announcement.eventStartDate.toDate() : null;
    const eventEnd = announcement.eventEndDate?.toDate ? announcement.eventEndDate.toDate() : null;
    
    setForm({
      title: announcement.title || '',
      content: announcement.content || '',
      activityType: announcement.activityType || '',
      eventStartDate: eventStart ? eventStart.toISOString().split('T')[0] : '',
      eventStartTime: eventStart ? eventStart.toTimeString().slice(0, 5) : '',
      eventEndDate: eventEnd ? eventEnd.toISOString().split('T')[0] : '',
      eventEndTime: eventEnd ? eventEnd.toTimeString().slice(0, 5) : '',
      priority: announcement.priority || 'medium',
      targetRoles: announcement.targetRoles || [],
      isPublished: announcement.isPublished ?? true
    });
    setIsDialogOpen(true);
  };

  const handleToggleTargetRole = (role: string) => {
    setForm(prev => ({
      ...prev,
      targetRoles: prev.targetRoles.includes(role)
        ? prev.targetRoles.filter(r => r !== role)
        : [...prev.targetRoles, role]
    }));
  };

  const handleSave = async () => {
    if (!form.title.trim()) {
      toast.error('Please enter a title');
      return;
    }
    if (!form.content.trim()) {
      toast.error('Please enter content');
      return;
    }
    if (form.targetRoles.length === 0) {
      toast.error('Please select at least one target role');
      return;
    }

    setIsSaving(true);

    try {
      // Parse event dates if provided
      let eventStartDate = null;
      let eventEndDate = null;

      if (form.eventStartDate && form.eventStartTime) {
        eventStartDate = Timestamp.fromDate(new Date(`${form.eventStartDate}T${form.eventStartTime}`));
      } else if (form.eventStartDate) {
        eventStartDate = Timestamp.fromDate(new Date(form.eventStartDate));
      }

      if (form.eventEndDate && form.eventEndTime) {
        eventEndDate = Timestamp.fromDate(new Date(`${form.eventEndDate}T${form.eventEndTime}`));
      } else if (form.eventEndDate) {
        eventEndDate = Timestamp.fromDate(new Date(form.eventEndDate));
      }

      const announcementData = {
        title: form.title,
        content: form.content,
        activityType: form.activityType || null,
        eventStartDate: eventStartDate,
        eventEndDate: eventEndDate,
        priority: form.priority,
        targetRoles: form.targetRoles as UserRole[],
        isPublished: form.isPublished,
        authorId: user.id,
        authorName: user.name,
        authorRole: user.role,
        updatedAt: Timestamp.now()
      };

      if (editingAnnouncement) {
        // Update existing announcement
        await updateDoc(doc(db, 'announcements', editingAnnouncement.id), announcementData);
        
        // Show detailed success message
        const roleLabels = form.targetRoles.map(r => {
          const roleOption = roleOptions.find(ro => ro.value === r);
          return roleOption?.label || r;
        }).join(', ');
        
        toast.success(
          `✅ Announcement updated successfully!`,
          {
            description: `Visible to: ${roleLabels}`,
            duration: 5000
          }
        );
      } else {
        // Create new announcement
        await addDoc(collection(db, 'announcements'), {
          ...announcementData,
          createdAt: Timestamp.now()
        });
        
        // Show detailed success message
        const roleLabels = form.targetRoles.map(r => {
          const roleOption = roleOptions.find(ro => ro.value === r);
          return roleOption?.label || r;
        }).join(', ');
        
        toast.success(
          `✅ Announcement created successfully!`,
          {
            description: `Now visible to: ${roleLabels}`,
            duration: 5000
          }
        );
      }

      setIsDialogOpen(false);
      
      // Refetch announcements to show the new/updated one
      setTimeout(() => {
        refetch();
      }, 300);
      
    } catch (error: any) {
      console.error('Error saving announcement:', error);
      
      // Detailed error messages based on error type
      let errorMessage = 'Failed to save announcement. Please try again.';
      
      if (error.code === 'permission-denied') {
        errorMessage = '❌ Permission denied. Please check your Firestore security rules.';
      } else if (error.code === 'unavailable') {
        errorMessage = '❌ Network error. Please check your internet connection.';
      } else if (error.code === 'unauthenticated') {
        errorMessage = '❌ You need to be logged in to create announcements.';
      } else if (error.message) {
        errorMessage = `❌ Error: ${error.message}`;
      }
      
      toast.error(errorMessage, { duration: 7000 });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (announcementId: string) => {
    if (!confirm('Are you sure you want to delete this announcement? This action cannot be undone.')) {
      return;
    }

    setIsDeleting(announcementId);

    try {
      await deleteDoc(doc(db, 'announcements', announcementId));
      toast.success('✅ Announcement deleted successfully!', { duration: 3000 });
      
      // Refetch to update the list
      setTimeout(() => {
        refetch();
      }, 300);
      
    } catch (error: any) {
      console.error('Error deleting announcement:', error);
      
      // Detailed error message
      let errorMessage = 'Failed to delete announcement. Please try again.';
      if (error.code === 'permission-denied') {
        errorMessage = '❌ Permission denied. You don\'t have access to delete this announcement.';
      } else if (error.message) {
        errorMessage = `❌ Error: ${error.message}`;
      }
      
      toast.error(errorMessage, { duration: 7000 });
    } finally {
      setIsDeleting(null);
    }
  };

  const roleOptions = [
    { value: 'student', label: 'Students' },
    { value: 'teacher', label: 'Teachers' },
    { value: 'parent', label: 'Parents' },
    { value: 'dean', label: 'Deans' },
    { value: 'registrar', label: 'Registrars' },
    { value: 'businessOffice', label: 'Business Office' },
    { value: 'admin', label: 'Administrators' }
  ];

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-600';
      case 'medium': return 'bg-yellow-600';
      case 'low': return 'bg-green-600';
      default: return 'bg-gray-600';
    }
  };

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Announcements</CardTitle>
            <CardDescription>
              Create and manage system-wide announcements for different user roles
            </CardDescription>
          </div>
          <Button onClick={handleOpenAdd} className="bg-primary hover:bg-primary/90">
            <Plus className="h-4 w-4 mr-2" />
            New Announcement
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-center text-muted-foreground py-8">Loading announcements...</p>
          ) : announcements.length === 0 ? (
            <div className="text-center py-12">
              <Megaphone className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-20" />
              <p className="text-muted-foreground mb-2">No announcements yet</p>
              <p className="text-sm text-muted-foreground mb-4">
                Create your first announcement to notify users about important events
              </p>
              <Button onClick={handleOpenAdd} variant="outline">
                <Plus className="h-4 w-4 mr-2" />
                Create Announcement
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {announcements.map((announcement) => {
                const eventStart = announcement.eventStartDate?.toDate ? announcement.eventStartDate.toDate() : null;
                const eventEnd = announcement.eventEndDate?.toDate ? announcement.eventEndDate.toDate() : null;

                return (
                  <Card key={announcement.id} className="border-2">
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-semibold text-lg">{announcement.title}</h3>
                            <Badge className={getPriorityColor(announcement.priority)}>
                              {announcement.priority}
                            </Badge>
                            {!announcement.isPublished && (
                              <Badge variant="outline">Draft</Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mb-3">{announcement.content}</p>
                          
                          {announcement.activityType && (
                            <div className="flex items-center gap-2 text-sm mb-2">
                              <span className="font-medium">Activity:</span>
                              <span className="text-muted-foreground">{announcement.activityType}</span>
                            </div>
                          )}
                          
                          {eventStart && (
                            <div className="flex items-center gap-2 text-sm mb-2">
                              <Calendar className="h-4 w-4 text-muted-foreground" />
                              <span className="font-medium">Start:</span>
                              <span className="text-muted-foreground">
                                {eventStart.toLocaleDateString('en-US', { 
                                  weekday: 'long', 
                                  year: 'numeric', 
                                  month: 'long', 
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </span>
                            </div>
                          )}
                          
                          {eventEnd && (
                            <div className="flex items-center gap-2 text-sm mb-2">
                              <Calendar className="h-4 w-4 text-muted-foreground" />
                              <span className="font-medium">End:</span>
                              <span className="text-muted-foreground">
                                {eventEnd.toLocaleDateString('en-US', { 
                                  weekday: 'long', 
                                  year: 'numeric', 
                                  month: 'long', 
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </span>
                            </div>
                          )}
                          
                          <div className="flex items-center gap-2 mt-3">
                            <span className="text-sm font-medium">Target:</span>
                            <div className="flex flex-wrap gap-1">
                              {announcement.targetRoles.map((role: string) => (
                                <Badge key={role} variant="secondary" className="capitalize text-xs">
                                  {role}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenEdit(announcement)}
                          >
                            <Edit2 className="h-4 w-4 mr-1" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDelete(announcement.id)}
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-4 w-4 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </div>
                      <Separator className="my-3" />
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>By {announcement.authorName}</span>
                        <span>
                          {announcement.createdAt?.toDate ? 
                            announcement.createdAt.toDate().toLocaleDateString() : 
                            'No date'}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Announcement Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>
              {editingAnnouncement ? 'Edit Announcement' : 'Create New Announcement'}
            </DialogTitle>
            <DialogDescription>
              Fill in the details below to create an announcement for the school community
            </DialogDescription>
          </DialogHeader>
          
          <ScrollArea className="max-h-[calc(90vh-200px)] pr-4">
            <div className="space-y-4 py-4">
              {/* Title */}
              <div className="space-y-2">
                <Label htmlFor="title">Title *</Label>
                <Input
                  id="title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., School Event Reminder"
                />
              </div>

              {/* Content */}
              <div className="space-y-2">
                <Label htmlFor="content">Content *</Label>
                <Textarea
                  id="content"
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  placeholder="Enter the announcement details..."
                  rows={5}
                  className="resize-none"
                />
              </div>

              {/* Activity Type */}
              <div className="space-y-2">
                <Label htmlFor="activityType">Activity Type (Optional)</Label>
                <Input
                  id="activityType"
                  value={form.activityType}
                  onChange={(e) => setForm({ ...form, activityType: e.target.value })}
                  placeholder="e.g., Sports Day, Parent Meeting, Exam Week"
                />
                <p className="text-xs text-muted-foreground">
                  Describe what kind of activity or event this is about
                </p>
              </div>

              <Separator className="my-4" />
              
              <h4 className="font-medium">Event Schedule</h4>

              {/* Event Start Date & Time */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="eventStartDate">Start Date</Label>
                  <Input
                    id="eventStartDate"
                    type="date"
                    value={form.eventStartDate}
                    onChange={(e) => setForm({ ...form, eventStartDate: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="eventStartTime">Start Time</Label>
                  <Input
                    id="eventStartTime"
                    type="time"
                    value={form.eventStartTime}
                    onChange={(e) => setForm({ ...form, eventStartTime: e.target.value })}
                  />
                </div>
              </div>

              {/* Event End Date & Time */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="eventEndDate">End Date (Optional)</Label>
                  <Input
                    id="eventEndDate"
                    type="date"
                    value={form.eventEndDate}
                    onChange={(e) => setForm({ ...form, eventEndDate: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="eventEndTime">End Time (Optional)</Label>
                  <Input
                    id="eventEndTime"
                    type="time"
                    value={form.eventEndTime}
                    onChange={(e) => setForm({ ...form, eventEndTime: e.target.value })}
                  />
                </div>
              </div>

              <Separator className="my-4" />

              {/* Priority */}
              <div className="space-y-2">
                <Label htmlFor="priority">Priority</Label>
                <Select
                  value={form.priority}
                  onValueChange={(value) => setForm({ ...form, priority: value as 'low' | 'medium' | 'high' })}
                >
                  <SelectTrigger id="priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-green-600"></span>
                        Low
                      </div>
                    </SelectItem>
                    <SelectItem value="medium">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-yellow-600"></span>
                        Medium
                      </div>
                    </SelectItem>
                    <SelectItem value="high">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-red-600"></span>
                        High
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Target Roles */}
              <div className="space-y-3">
                <Label>Target Audience *</Label>
                <p className="text-xs text-muted-foreground">
                  Select which user roles should see this announcement
                </p>
                <div className="grid grid-cols-2 gap-3 border rounded-lg p-4">
                  {roleOptions.map((role) => (
                    <div key={role.value} className="flex items-center space-x-2">
                      <Checkbox
                        id={`role-${role.value}`}
                        checked={form.targetRoles.includes(role.value)}
                        onCheckedChange={() => handleToggleTargetRole(role.value)}
                      />
                      <Label
                        htmlFor={`role-${role.value}`}
                        className="cursor-pointer text-sm font-normal"
                      >
                        {role.label}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>

              {/* Publish Status */}
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="isPublished"
                  checked={form.isPublished}
                  onCheckedChange={(checked) => setForm({ ...form, isPublished: checked as boolean })}
                />
                <Label htmlFor="isPublished" className="cursor-pointer">
                  Publish immediately
                </Label>
              </div>
            </div>
          </ScrollArea>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} className="bg-primary hover:bg-primary/90" disabled={isSaving}>
              {editingAnnouncement ? 'Update' : 'Create'} Announcement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}