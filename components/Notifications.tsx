import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import {
  Bell,
  BellOff,
  DollarSign,
  GraduationCap,
  UserCheck,
  Megaphone,
  CheckCircle2,
  Circle,
  Trash2,
  Filter,
} from 'lucide-react';
import { collection, query, where, onSnapshot, updateDoc, doc, deleteDoc, orderBy, limit, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { User, Notification } from '../lib/types';
import { toast } from 'sonner@2.0.3';

interface NotificationsProps {
  user: User;
}

export function Notifications({ user }: NotificationsProps) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [typeFilter, setTypeFilter] = useState<Notification['type'] | 'all'>('all');
  const [loading, setLoading] = useState(true);

  // Fetch notifications
  useEffect(() => {
    const notificationsQuery = query(
      collection(db, 'notifications'),
      where('userId', '==', user.id),
      limit(100) // Fetch more for the full page
    );

    const unsubscribe = onSnapshot(notificationsQuery, (snapshot) => {
      const notificationsData: Notification[] = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate() || new Date(),
        updatedAt: doc.data().updatedAt?.toDate() || new Date(),
      }));
      
      // Sort by createdAt descending on client side
      notificationsData.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      
      setNotifications(notificationsData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user.id]);

  // Filter notifications
  const filteredNotifications = notifications.filter(notification => {
    if (filter === 'unread' && notification.read) return false;
    if (filter === 'read' && !notification.read) return false;
    if (typeFilter !== 'all' && notification.type !== typeFilter) return false;
    return true;
  });

  // Mark as read
  const markAsRead = async (notificationId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notificationId), {
        read: true
      });
    } catch (error) {
      console.error('Error marking notification as read:', error);
      toast.error('Failed to mark as read');
    }
  };

  // Mark all as read
  const markAllAsRead = async () => {
    try {
      const batch = writeBatch(db);
      const unreadNotifications = notifications.filter(n => !n.read);
      
      unreadNotifications.forEach(notification => {
        const notificationRef = doc(db, 'notifications', notification.id);
        batch.update(notificationRef, { read: true });
      });

      await batch.commit();
      toast.success('All notifications marked as read');
    } catch (error) {
      console.error('Error marking all as read:', error);
      toast.error('Failed to mark all as read');
    }
  };

  // Delete notification
  const deleteNotification = async (notificationId: string) => {
    try {
      await deleteDoc(doc(db, 'notifications', notificationId));
      toast.success('Notification deleted');
    } catch (error) {
      console.error('Error deleting notification:', error);
      toast.error('Failed to delete notification');
    }
  };

  // Delete all read notifications
  const deleteAllRead = async () => {
    try {
      const batch = writeBatch(db);
      const readNotifications = notifications.filter(n => n.read);
      
      readNotifications.forEach(notification => {
        const notificationRef = doc(db, 'notifications', notification.id);
        batch.delete(notificationRef);
      });

      await batch.commit();
      toast.success(`Deleted ${readNotifications.length} notifications`);
    } catch (error) {
      console.error('Error deleting notifications:', error);
      toast.error('Failed to delete notifications');
    }
  };

  // Get icon based on notification type
  const getIcon = (type: Notification['type']) => {
    const iconClass = 'h-5 w-5';
    switch (type) {
      case 'payment':
        return <DollarSign className={`${iconClass} text-green-600`} />;
      case 'grade':
        return <GraduationCap className={`${iconClass} text-blue-600`} />;
      case 'attendance':
        return <UserCheck className={`${iconClass} text-purple-600`} />;
      case 'announcement':
        return <Megaphone className={`${iconClass} text-orange-600`} />;
      default:
        return <Bell className={`${iconClass} text-gray-600`} />;
    }
  };

  // Format date
  const formatDate = (date: Date) => {
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
    });
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl shadow-lg border-2">
        <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-t-2xl">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl flex items-center gap-2">
                <Bell className="h-6 w-6" />
                Notifications
              </CardTitle>
              <CardDescription className="mt-2">
                Stay updated with all your activities
              </CardDescription>
            </div>
            {unreadCount > 0 && (
              <Badge variant="destructive" className="text-lg px-4 py-2">
                {unreadCount} unread
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {/* Actions */}
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
              className="rounded-lg"
            >
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Mark all read
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={deleteAllRead}
              disabled={notifications.filter(n => n.read).length === 0}
              className="rounded-lg"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete all read
            </Button>
          </div>

          {/* Filters */}
          <Tabs value={filter} onValueChange={(value) => setFilter(value as any)} className="w-full">
            <TabsList className="grid w-full grid-cols-3 rounded-xl">
              <TabsTrigger value="all" className="rounded-lg">
                All ({notifications.length})
              </TabsTrigger>
              <TabsTrigger value="unread" className="rounded-lg">
                Unread ({unreadCount})
              </TabsTrigger>
              <TabsTrigger value="read" className="rounded-lg">
                Read ({notifications.length - unreadCount})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Type Filter */}
          <div className="flex flex-wrap gap-2">
            <Button
              variant={typeFilter === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTypeFilter('all')}
              className="rounded-lg"
            >
              All Types
            </Button>
            <Button
              variant={typeFilter === 'payment' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTypeFilter('payment')}
              className="rounded-lg"
            >
              <DollarSign className="h-4 w-4 mr-1" />
              Payments
            </Button>
            <Button
              variant={typeFilter === 'grade' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTypeFilter('grade')}
              className="rounded-lg"
            >
              <GraduationCap className="h-4 w-4 mr-1" />
              Grades
            </Button>
            <Button
              variant={typeFilter === 'attendance' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTypeFilter('attendance')}
              className="rounded-lg"
            >
              <UserCheck className="h-4 w-4 mr-1" />
              Attendance
            </Button>
            <Button
              variant={typeFilter === 'announcement' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTypeFilter('announcement')}
              className="rounded-lg"
            >
              <Megaphone className="h-4 w-4 mr-1" />
              Announcements
            </Button>
          </div>

          {/* Notifications List */}
          <div className="space-y-3">
            {loading ? (
              <div className="text-center py-12 text-muted-foreground">
                <Bell className="h-12 w-12 mx-auto mb-4 opacity-20 animate-pulse" />
                <p>Loading notifications...</p>
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <BellOff className="h-12 w-12 mx-auto mb-4 opacity-20" />
                <p>
                  {filter === 'unread' 
                    ? 'No unread notifications' 
                    : typeFilter !== 'all'
                    ? `No ${typeFilter} notifications`
                    : 'No notifications yet'}
                </p>
              </div>
            ) : (
              filteredNotifications.map((notification) => (
                <Card
                  key={notification.id}
                  className={`rounded-xl transition-all hover:shadow-md ${
                    !notification.read 
                      ? 'bg-primary/5 border-primary/20 border-2' 
                      : 'border hover:border-primary/30'
                  }`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      {/* Icon */}
                      <div className="flex-shrink-0 mt-1">
                        {getIcon(notification.type)}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            <h4 className="font-semibold">{notification.title}</h4>
                            {!notification.read && (
                              <Circle className="h-2 w-2 fill-primary text-primary" />
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground whitespace-nowrap">
                            {formatDate(notification.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          {notification.message}
                        </p>
                        
                        {/* Actions */}
                        <div className="flex items-center gap-2">
                          {!notification.read && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => markAsRead(notification.id)}
                              className="h-8 rounded-lg"
                            >
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              Mark read
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteNotification(notification.id)}
                            className="h-8 rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
