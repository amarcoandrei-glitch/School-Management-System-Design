import React, { useState } from 'react';
import { User } from '../lib/types';
import { MainFeed } from './MainFeed';
import { AdminDashboard } from './dashboards/AdminDashboard';
import { DeanDashboard } from './dashboards/DeanDashboard';
import { RegistrarDashboard } from './dashboards/RegistrarDashboard';
import { TeacherDashboard } from './dashboards/TeacherDashboard';
import { StudentDashboard } from './dashboards/StudentDashboard';
import { ParentDashboard } from './dashboards/ParentDashboard';
import { BusinessOfficeDashboard } from './dashboards/BusinessOfficeDashboard';
import { Button } from './ui/button';
import { Home, LayoutDashboard } from 'lucide-react';

interface DashboardRouterProps {
  user: User;
  onLogout: () => void;
}

export function DashboardRouter({ user, onLogout }: DashboardRouterProps) {
  const [view, setView] = useState<'feed' | 'dashboard'>('dashboard');

  // Add logging to help debug routing issues
  React.useEffect(() => {
    console.log('📍 DashboardRouter - User:', { 
      id: user.id, 
      role: user.role, 
      email: user.email,
      departmentId: user.departmentId || 'none'
    });
  }, [user]);

  // Role-based dashboard routing
  const getDashboardByRole = () => {
    console.log('🎯 Routing to dashboard for role:', user.role);
    switch (user.role) {
      case 'admin':
        return <AdminDashboard user={user} onLogout={onLogout} />;
      case 'dean':
        console.log('📚 Loading Dean Dashboard...');
        return <DeanDashboard user={user} onLogout={onLogout} />;
      case 'registrar':
        return <RegistrarDashboard user={user} onLogout={onLogout} />;
      case 'teacher':
        return <TeacherDashboard user={user} onLogout={onLogout} />;
      case 'student':
        return <StudentDashboard user={user} onLogout={onLogout} />;
      case 'parent':
        return <ParentDashboard user={user} onLogout={onLogout} />;
      case 'businessOffice':
        console.log('💼 Loading Business Office Dashboard...');
        return <BusinessOfficeDashboard user={user} onLogout={onLogout} />;
      default:
        console.warn('⚠️ Unknown role, falling back to feed:', user.role);
        // Fallback to feed if role is unknown
        return <MainFeed user={user} onLogout={onLogout} />;
    }
  };

  if (view === 'feed') {
    return (
      <div className="relative">
        <MainFeed user={user} onLogout={onLogout} />
        {/* Floating action button to switch to role dashboard */}
        <Button
          onClick={() => setView('dashboard')}
          className="fixed bottom-6 right-6 rounded-full h-14 w-14 shadow-lg z-50 hover:scale-110 transition-transform"
          size="icon"
          title="Go to My Dashboard"
        >
          <LayoutDashboard className="h-5 w-5" />
        </Button>
      </div>
    );
  }

  // Dashboard view with back button to feed
  return (
    <div className="relative">
      {getDashboardByRole()}
      {/* Floating action button to go back to feed */}
      <Button
        onClick={() => setView('feed')}
        className="fixed bottom-6 right-6 rounded-full h-14 w-14 shadow-lg z-50 hover:scale-110 transition-transform"
        size="icon"
        title="Go to Community Feed"
      >
        <Home className="h-5 w-5" />
      </Button>
    </div>
  );
}