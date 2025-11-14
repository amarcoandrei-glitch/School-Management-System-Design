import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { Checkbox } from './ui/checkbox';
import { ScrollArea } from './ui/scroll-area';
import { Separator } from './ui/separator';
import { Check, X, Link, UserCog, Search, AlertCircle } from 'lucide-react';
import { Parent, Student } from '../lib/types';
import { useParents, useStudents } from '../hooks/useFirestoreData';
import { updateParent, linkStudentToParent, unlinkStudentFromParent } from '../lib/firestore';
import { toast } from 'sonner';

export function ParentManagement() {
  const { parents, loading: parentsLoading, refetch: refetchParents } = useParents();
  const { students, loading: studentsLoading } = useStudents();
  
  const [selectedParent, setSelectedParent] = useState<Parent | null>(null);
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
  const [selectedStudentsForLink, setSelectedStudentsForLink] = useState<string[]>([]);
  const [studentSearchQuery, setStudentSearchQuery] = useState('');

  const handleApprove = async (parent: Parent) => {
    try {
      await updateParent(parent.id, { status: 'approved' });
      toast.success(`${parent.firstName} ${parent.lastName}'s account has been approved!`);
      refetchParents();
    } catch (error: any) {
      toast.error(error.message || 'Failed to approve parent');
    }
  };

  const handleReject = async (parent: Parent) => {
    try {
      await updateParent(parent.id, { status: 'rejected' });
      toast.success(`${parent.firstName} ${parent.lastName}'s account has been rejected.`);
      refetchParents();
    } catch (error: any) {
      toast.error(error.message || 'Failed to reject parent');
    }
  };

  const handleOpenLinkDialog = (parent: Parent) => {
    setSelectedParent(parent);
    setSelectedStudentsForLink(parent.childrenIds || []);
    setStudentSearchQuery('');
    setIsLinkDialogOpen(true);
  };

  const handleToggleStudentLink = (studentId: string) => {
    setSelectedStudentsForLink(prev =>
      prev.includes(studentId)
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleSaveStudentLinks = async () => {
    if (!selectedParent) return;

    try {
      const currentLinks = selectedParent.childrenIds || [];
      const newLinks = selectedStudentsForLink;

      // Find students to link (newly selected)
      const toLink = newLinks.filter(id => !currentLinks.includes(id));

      // Find students to unlink (deselected)
      const toUnlink = currentLinks.filter(id => !newLinks.includes(id));

      // Link new students
      for (const studentId of toLink) {
        await linkStudentToParent(studentId, selectedParent.id);
      }

      // Unlink removed students
      for (const studentId of toUnlink) {
        await unlinkStudentFromParent(studentId, selectedParent.id);
      }

      toast.success('Student links updated successfully!');
      setIsLinkDialogOpen(false);
      refetchParents();
    } catch (error: any) {
      toast.error(error.message || 'Failed to update student links');
    }
  };

  const getStatusBadge = (status: 'pending' | 'approved' | 'rejected') => {
    const config = {
      pending: { variant: 'outline' as const, label: 'Pending', className: 'border-yellow-500 text-yellow-700' },
      approved: { variant: 'default' as const, label: 'Approved', className: 'bg-green-600' },
      rejected: { variant: 'destructive' as const, label: 'Rejected', className: '' }
    };
    const { variant, label, className } = config[status];
    return <Badge variant={variant} className={`rounded-full ${className}`}>{label}</Badge>;
  };

  const pendingParents = parents.filter(p => p.status === 'pending');
  const approvedParents = parents.filter(p => p.status === 'approved');
  const rejectedParents = parents.filter(p => p.status === 'rejected');

  return (
    <>
      <div className="space-y-6">
        {/* Pending Parent Approvals */}
        {pendingParents.length > 0 && (
          <Card className="rounded-2xl border-2 border-yellow-200 bg-yellow-50/50">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <AlertCircle className="h-5 w-5 text-yellow-600" />
                    Pending Parent Approvals
                  </CardTitle>
                  <CardDescription>
                    {pendingParents.length} parent account{pendingParents.length !== 1 ? 's' : ''} waiting for approval
                  </CardDescription>
                </div>
                <Badge variant="outline" className="border-yellow-500 text-yellow-700">
                  {pendingParents.length} Pending
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="border rounded-xl overflow-hidden bg-white">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingParents.map((parent) => (
                      <TableRow key={parent.id}>
                        <TableCell className="font-medium">
                          {parent.firstName} {parent.lastName}
                        </TableCell>
                        <TableCell>{parent.email}</TableCell>
                        <TableCell>{parent.phone || 'N/A'}</TableCell>
                        <TableCell>{getStatusBadge(parent.status)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              className="rounded-lg bg-green-600 hover:bg-green-700"
                              onClick={() => handleApprove(parent)}
                            >
                              <Check className="h-4 w-4 mr-1" />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              className="rounded-lg"
                              onClick={() => handleReject(parent)}
                            >
                              <X className="h-4 w-4 mr-1" />
                              Reject
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Approved Parents */}
        <Card className="rounded-2xl">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Approved Parents</CardTitle>
                <CardDescription>
                  {parentsLoading ? 'Loading...' : `${approvedParents.length} approved parent accounts`}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {parentsLoading ? (
              <p className="text-center text-muted-foreground py-8">Loading parents...</p>
            ) : approvedParents.length === 0 ? (
              <div className="text-center py-12">
                <UserCog className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground mb-4">No approved parents found</p>
              </div>
            ) : (
              <div className="border rounded-xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Linked Children</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {approvedParents.map((parent) => (
                      <TableRow key={parent.id}>
                        <TableCell className="font-medium">
                          {parent.firstName} {parent.lastName}
                        </TableCell>
                        <TableCell>{parent.email}</TableCell>
                        <TableCell>{parent.phone || 'N/A'}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="rounded-full">
                            {parent.childrenIds?.length || 0} student{parent.childrenIds?.length !== 1 ? 's' : ''}
                          </Badge>
                        </TableCell>
                        <TableCell>{getStatusBadge(parent.status)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            className="rounded-lg"
                            onClick={() => handleOpenLinkDialog(parent)}
                          >
                            <Link className="h-4 w-4 mr-1" />
                            Manage Students
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Rejected Parents */}
        {rejectedParents.length > 0 && (
          <Card className="rounded-2xl border-destructive/20">
            <CardHeader>
              <div>
                <CardTitle>Rejected Parents</CardTitle>
                <CardDescription>
                  {rejectedParents.length} rejected parent account{rejectedParents.length !== 1 ? 's' : ''}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="border rounded-xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rejectedParents.map((parent) => (
                      <TableRow key={parent.id}>
                        <TableCell className="font-medium">
                          {parent.firstName} {parent.lastName}
                        </TableCell>
                        <TableCell>{parent.email}</TableCell>
                        <TableCell>{parent.phone || 'N/A'}</TableCell>
                        <TableCell>{getStatusBadge(parent.status)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            className="rounded-lg bg-green-600 hover:bg-green-700"
                            onClick={() => handleApprove(parent)}
                          >
                            <Check className="h-4 w-4 mr-1" />
                            Approve
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Link Students Dialog */}
      <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Manage Student Links</DialogTitle>
            <DialogDescription>
              Link or unlink students to {selectedParent?.firstName} {selectedParent?.lastName}'s account
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label>Selected Students</Label>
              <Badge variant="secondary" className="ml-2">
                {selectedStudentsForLink.length} selected
              </Badge>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or email..."
                value={studentSearchQuery}
                onChange={(e) => setStudentSearchQuery(e.target.value)}
                className="pl-10 rounded-xl"
              />
            </div>

            <ScrollArea className="h-[300px] rounded-md border">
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
                        className="flex items-center space-x-3 p-3 rounded-lg hover:bg-muted cursor-pointer"
                        onClick={() => handleToggleStudentLink(student.id)}
                      >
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
    </>
  );
}
