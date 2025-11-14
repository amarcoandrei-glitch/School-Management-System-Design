import React, { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LoginScreen } from './components/LoginScreen';
import { LandingPage } from './components/LandingPage';
import { SignupScreen } from './components/SignupScreen';
import { EnrollmentForm } from './components/EnrollmentForm';
import { ClassroomDashboard } from './components/ClassroomDashboard';
import { DashboardRouter } from './components/DashboardRouter';
import { Toaster } from './components/ui/sonner';
import { ErrorBoundary } from './components/ErrorBoundary';

// Export types for backward compatibility
export type { UserRole, User } from './lib/types';

type Screen = 'landing' | 'login' | 'signup' | 'enrollment' | 'classrooms';

function AppContent() {
  const { currentUser, logout, loading } = useAuth();
  const [currentScreen, setCurrentScreen] = useState<Screen>('landing');

  // Show loading screen while checking authentication
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="bg-primary/10 p-6 rounded-3xl inline-block">
            <svg 
              className="animate-spin h-12 w-12 text-primary" 
              xmlns="http://www.w3.org/2000/svg" 
              fill="none" 
              viewBox="0 0 24 24"
            >
              <circle 
                className="opacity-25" 
                cx="12" 
                cy="12" 
                r="10" 
                stroke="currentColor" 
                strokeWidth="4"
              />
              <path 
                className="opacity-75" 
                fill="currentColor" 
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
          </div>
          <p className="text-primary font-medium">Loading SchoolConnect...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    if (currentScreen === 'login') {
      return (
        <div className="min-h-screen bg-background">
          <LoginScreen 
            onBack={() => setCurrentScreen('landing')}
            onRegister={() => setCurrentScreen('signup')}
          />
        </div>
      );
    }
    
    if (currentScreen === 'signup') {
      return (
        <div className="min-h-screen bg-background">
          <SignupScreen onBack={() => setCurrentScreen('login')} />
        </div>
      );
    }
    
    if (currentScreen === 'enrollment') {
      return <EnrollmentForm onBack={() => setCurrentScreen('landing')} />;
    }
    
    if (currentScreen === 'classrooms') {
      return <ClassroomDashboard onBack={() => setCurrentScreen('landing')} />;
    }
    
    return <LandingPage 
      onLogin={() => setCurrentScreen('login')} 
      onEnroll={() => setCurrentScreen('enrollment')}
      onClassrooms={() => setCurrentScreen('classrooms')}
    />;
  }

  const handleLogout = async () => {
    await logout();
  };

  return <DashboardRouter user={currentUser} onLogout={handleLogout} />;
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppContent />
        <Toaster />
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;