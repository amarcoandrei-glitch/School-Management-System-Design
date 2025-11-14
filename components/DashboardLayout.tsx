import React, { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from './ui/dropdown-menu';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Card, CardContent } from './ui/card';
import { ScrollArea } from './ui/scroll-area';
import { 
  GraduationCap, 
  Search, 
  Bell, 
  Settings, 
  LogOut, 
  Moon, 
  Sun,
  Menu,
  X,
  Wallet,
  TrendingDown,
  TrendingUp,
  CheckCircle,
  Clock,
  AlertCircle,
  DollarSign,
  Award,
  Megaphone,
  FileText
} from 'lucide-react';
import { User } from '../App';
import { toast } from 'sonner@2.0.3';
import { db } from '../lib/firebase';
import { collection, query, where, onSnapshot, limit, updateDoc, doc, writeBatch } from 'firebase/firestore';
import { StudentAccount, Notification } from '../lib/types';
import { Separator } from './ui/separator';

interface DashboardLayoutProps {
  user: User;
  onLogout: () => void;
  children: React.ReactNode;
  sidebarItems: Array<{
    label: string;
    icon: React.ReactNode;
    active?: boolean;
    onClick?: () => void;
  }>;
}

export function DashboardLayout({ user, onLogout, children, sidebarItems }: DashboardLayoutProps) {
  const [darkMode, setDarkMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [billing, setBilling] = useState<StudentAccount | null>(null);
  const [loadingBilling, setLoadingBilling] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
    document.documentElement.classList.toggle('dark');
  };

  // Fetch billing data for students and parents
  useEffect(() => {
    if (user.role !== 'student' && user.role !== 'parent') {
      setLoadingBilling(false);
      return;
    }

    const studentIdToUse = user.role === 'student' ? user.id : (user.parentOf?.[0] || '');

    if (!studentIdToUse) {
      setLoadingBilling(false);
      return;
    }

    const accountQuery = query(
      collection(db, 'student_accounts'),
      where('studentId', '==', studentIdToUse)
    );

    const unsubscribe = onSnapshot(accountQuery, (snapshot) => {
      if (!snapshot.empty) {
        const doc = snapshot.docs[0];
        const data = doc.data();
        setBilling({
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as StudentAccount);
      } else {
        setBilling(null);
      }
      setLoadingBilling(false);
    });

    return () => unsubscribe();
  }, [user.id, user.role, user.parentOf]);

  // Fetch notifications
  useEffect(() => {
    const notificationsQuery = query(
      collection(db, 'notifications'),
      where('userId', '==', user.id),
      limit(50) // Fetch more since we'll sort client-side
    );

    const unsubscribe = onSnapshot(notificationsQuery, (snapshot) => {
      const notificationsData: Notification[] = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate() || new Date(),
        updatedAt: doc.data().updatedAt?.toDate() || new Date(),
      }));
      
      // Sort by createdAt descending on client side (no index needed!)
      notificationsData.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      
      // Limit to 20 most recent
      setNotifications(notificationsData.slice(0, 20));
    });

    return () => unsubscribe();
  }, [user.id]);

  return (
    <div className="min-h-screen bg-background">
      {/* Top Navigation */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 shadow-clean">
        <div className="flex h-14 sm:h-16 items-center px-3 sm:px-4 lg:px-6">
          {/* Mobile Menu Button */}
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden mr-1 sm:mr-2 touch-target"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>

          {/* Logo */}
          <div className="flex items-center space-x-2 min-w-0 flex-shrink">
            <div className="bg-primary/10 p-1.5 sm:p-2 rounded-lg sm:rounded-xl">
              <GraduationCap className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
            </div>
            <div className="hidden sm:block min-w-0">
              <h1 className="text-sm sm:text-base lg:text-lg font-semibold text-primary truncate">JUSTBUN TURAN COLLEGE</h1>
              <p className="text-xs text-muted-foreground hidden md:block">JUSTin NABUNTURAN</p>
            </div>
          </div>

          {/* Search Bar */}
          <div className="flex-1 max-w-md mx-2 sm:mx-4 hidden md:block">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Search..." 
                className="pl-10 rounded-xl bg-muted/50 h-9"
              />
            </div>
          </div>

          {/* Right Side */}
          <div className="flex items-center space-x-1 sm:space-x-2 ml-auto">
            {/* Notifications */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="relative touch-target h-9 w-9 sm:h-10 sm:w-10"
                >
                  <Bell className="h-4 w-4 sm:h-5 sm:w-5" />
                  {notifications.filter(n => !n.read).length > 0 && (
                    <Badge className="absolute -top-1 -right-1 h-4 w-4 sm:h-5 sm:w-5 p-0 bg-destructive text-[10px] sm:text-xs flex items-center justify-center">
                      {notifications.filter(n => !n.read).length}
                    </Badge>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[calc(100vw-2rem)] sm:w-96 max-w-md">
                <DropdownMenuLabel className="flex items-center justify-between">
                  <span>Notifications</span>
                  {notifications.filter(n => !n.read).length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={async () => {
                        try {
                          const batch = writeBatch(db);
                          notifications.filter(n => !n.read).forEach(notification => {
                            batch.update(doc(db, 'notifications', notification.id), { read: true });
                          });
                          await batch.commit();
                          toast.success('All notifications marked as read');
                        } catch (error) {
                          console.error('Error marking notifications as read:', error);
                          toast.error('Failed to mark notifications as read');
                        }
                      }}
                    >
                      Mark all read
                    </Button>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <ScrollArea className="h-[400px]">
                  {notifications.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 px-4">
                      <Bell className="h-12 w-12 text-muted-foreground opacity-20 mb-3" />
                      <p className="text-sm text-muted-foreground text-center">
                        No notifications yet
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1 p-2">
                      {notifications.map((notification) => {
                        const getIcon = () => {
                          switch (notification.type) {
                            case 'payment':
                              return <DollarSign className="h-4 w-4 text-green-600" />;
                            case 'grade':
                              return <Award className="h-4 w-4 text-blue-600" />;
                            case 'attendance':
                              return notification.attendanceStatus === 'present' 
                                ? <CheckCircle className="h-4 w-4 text-green-600" />
                                : notification.attendanceStatus === 'late'
                                ? <Clock className="h-4 w-4 text-yellow-600" />
                                : <AlertCircle className="h-4 w-4 text-red-600" />;
                            case 'announcement':
                              return <Megaphone className="h-4 w-4 text-purple-600" />;
                            default:
                              return <FileText className="h-4 w-4 text-gray-600" />;
                          }
                        };

                        const getTimeAgo = (date: Date) => {
                          const now = new Date();
                          const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
                          
                          if (seconds < 60) return 'Just now';
                          if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
                          if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
                          if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
                          return date.toLocaleDateString();
                        };

                        return (
                          <div
                            key={notification.id}
                            className={`p-3 rounded-lg cursor-pointer transition-colors ${
                              !notification.read 
                                ? 'bg-primary/5 hover:bg-primary/10 border border-primary/20' 
                                : 'hover:bg-muted/50'
                            }`}
                            onClick={async () => {
                              if (!notification.read) {
                                try {
                                  await updateDoc(doc(db, 'notifications', notification.id), {
                                    read: true
                                  });
                                } catch (error) {
                                  console.error('Error marking notification as read:', error);
                                }
                              }
                            }}
                          >
                            <div className="flex items-start gap-3">
                              <div className="flex-shrink-0 mt-0.5">
                                {getIcon()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2 mb-1">
                                  <p className={`text-sm ${!notification.read ? 'font-semibold' : 'font-medium'}`}>
                                    {notification.title}
                                  </p>
                                  {!notification.read && (
                                    <span className="flex-shrink-0 h-2 w-2 bg-primary rounded-full mt-1.5"></span>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground line-clamp-2">
                                  {notification.message}
                                </p>
                                {notification.relatedCourseName && (
                                  <p className="text-xs text-muted-foreground mt-1">
                                    Course: {notification.relatedCourseName}
                                  </p>
                                )}
                                <p className="text-xs text-muted-foreground mt-1">
                                  {getTimeAgo(notification.createdAt)}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </ScrollArea>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Dark Mode Toggle */}
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={toggleDarkMode}
              className="touch-target h-9 w-9 sm:h-10 sm:w-10"
            >
              {darkMode ? <Sun className="h-4 w-4 sm:h-5 sm:w-5" /> : <Moon className="h-4 w-4 sm:h-5 sm:w-5" />}
            </Button>

            {/* User Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-8 w-8 sm:h-9 sm:w-9 rounded-full touch-target">
                  <Avatar className="h-8 w-8 sm:h-9 sm:w-9">
                    <AvatarImage src={user.avatar} alt={user.name} />
                    <AvatarFallback className="text-xs sm:text-sm">{user.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-48 sm:w-56" align="end">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{user.name}</p>
                    <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                    <Badge variant="secondary" className="w-fit text-xs capitalize">
                      {user.role}
                    </Badge>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => toast.info('Settings page coming soon!')}>
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Settings</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onLogout} className="text-destructive">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside className={`
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0 fixed lg:sticky top-14 sm:top-16 left-0 z-40 
          w-64 sm:w-72 lg:w-64 h-[calc(100vh-3.5rem)] sm:h-[calc(100vh-4rem)] 
          bg-background border-r transition-transform duration-300 ease-in-out shadow-clean-lg lg:shadow-none
        `}>
          <ScrollArea className="h-full">
            <div className="p-3 sm:p-4 space-y-2 flex flex-col min-h-full">
            <div className="space-y-1.5 sm:space-y-2 flex-1">
              {sidebarItems.map((item, index) => (
                <Button
                  key={index}
                  variant={item.active ? "default" : "ghost"}
                  className={`w-full justify-start rounded-xl h-10 sm:h-11 text-sm sm:text-base touch-target ${
                    item.active ? 'bg-primary text-primary-foreground shadow-clean' : ''
                  }`}
                  onClick={() => {
                    item.onClick?.();
                    setSidebarOpen(false);
                  }}
                >
                  <span className="flex items-center gap-2 sm:gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                </Button>
              ))}
            </div>

            {/* Balance Widget for Students and Parents */}
            {(user.role === 'student' || user.role === 'parent') && (
              <div className="mb-2 sm:mb-3">
                {loadingBilling ? (
                  <Card className="bg-muted/50 border-dashed">
                    <CardContent className="p-4">
                      <div className="text-sm text-muted-foreground text-center">
                        Loading balance...
                      </div>
                    </CardContent>
                  </Card>
                ) : billing ? (
                  <Card className={`border-2 ${
                    billing.balance > 0 
                      ? 'border-orange-500/20 bg-orange-50/50 dark:bg-orange-950/20' 
                      : 'border-green-500/20 bg-green-50/50 dark:bg-green-950/20'
                  }`}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Wallet className={`h-4 w-4 ${
                            billing.balance > 0 ? 'text-orange-600 dark:text-orange-400' : 'text-green-600 dark:text-green-400'
                          }`} />
                          <span className="text-xs font-medium text-muted-foreground">
                            {user.role === 'parent' ? "Child's Balance" : "My Balance"}
                          </span>
                        </div>
                        <Badge 
                          variant={billing.status === 'paid' ? 'default' : billing.status === 'partial' ? 'secondary' : 'destructive'}
                          className="text-xs"
                        >
                          {billing.status === 'paid' ? 'Paid' : billing.status === 'partial' ? 'Partial' : 'Unpaid'}
                        </Badge>
                      </div>
                      <div className="space-y-1">
                        <div className={`text-2xl font-bold ${
                          billing.balance > 0 ? 'text-orange-600 dark:text-orange-400' : 'text-green-600 dark:text-green-400'
                        }`}>
                          ₱{billing.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>Total: ₱{billing.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                          <span>•</span>
                          <span>Paid: ₱{billing.amountPaid.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                        </div>
                      </div>
                      {billing.balance > 0 && (
                        <div className="mt-3 flex items-center gap-1 text-xs text-orange-600 dark:text-orange-400">
                          <TrendingDown className="h-3 w-3" />
                          <span>Payment required</span>
                        </div>
                      )}
                      {billing.balance === 0 && (
                        <div className="mt-3 flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                          <TrendingUp className="h-3 w-3" />
                          <span>Fully paid</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ) : (
                  <Card className="bg-muted/50 border-dashed">
                    <CardContent className="p-4">
                      <div className="text-sm text-muted-foreground text-center">
                        No billing data
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
            
            {/* Logout Button */}
            <Button
              variant="ghost"
              className="w-full justify-start rounded-xl h-10 sm:h-11 text-sm sm:text-base touch-target text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={() => {
                onLogout();
                setSidebarOpen(false);
              }}
            >
              <span className="flex items-center gap-2 sm:gap-3">
                <LogOut className="h-4 w-4" />
                <span>Log Out</span>
              </span>
            </Button>
          </div>
          </ScrollArea>
        </aside>

        {/* Overlay for mobile */}
        {sidebarOpen && (
          <div 
            className="fixed inset-0 z-30 bg-background/80 backdrop-blur-sm lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Main Content */}
        <main className="flex-1 p-3 sm:p-4 md:p-5 lg:p-6 lg:ml-0 max-w-full overflow-x-hidden">
          <div className="container-responsive max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}