import React, { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { GraduationCap, Mail, Lock, User, AlertCircle, ArrowLeft } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Alert, AlertDescription } from './ui/alert';
import { UserRole } from '../lib/types';
import { toast } from 'sonner';

interface SignupScreenProps {
  onBack: () => void;
}

export function SignupScreen({ onBack }: SignupScreenProps) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'student' as UserRole
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const { signup } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      setIsLoading(false);
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      setIsLoading(false);
      return;
    }
    
    try {
      await signup(formData.email, formData.password, {
        name: formData.name,
        role: formData.role
      });
      
      // If parent account, show special message and redirect
      if (formData.role === 'parent') {
        toast.success(
          'Parent Account Created Successfully!',
          {
            description: 'Your account has been submitted to the Registrar for approval and student linking. You will be notified once approved.',
            duration: 6000,
          }
        );
        
        // Redirect to landing page after 2 seconds
        setTimeout(() => {
          onBack();
        }, 2000);
      } else {
        toast.success('Account created successfully!');
      }
    } catch (error: any) {
      setError(error.message || 'Failed to create account');
      toast.error(error.message || 'Failed to create account');
    }
    
    setIsLoading(false);
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-emerald-100 p-4 relative overflow-hidden">
      {/* Background Image */}
      <div className="absolute inset-0 z-0">
        <ImageWithFallback
          src="https://www.google.com/url?sa=i&url=https%3A%2F%2Fwww.facebook.com%2Fmgalarawanatbidyo%2Fposts%2Fjust-in-nabunturan%2F1174688098032458%2F&psig=AOvVaw1F4ZX-j6DM7j3XxKShHKgc&ust=1760234741249000&source=images&cd=vfe&opi=89978449&ved=0CBIQjRxqFwoTCJipqMaHm5ADFQAAAAAdAAAAABAE"
          alt="School Campus"
          className="w-full h-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-600/20 to-green-800/30"></div>
      </div>

      <Card className="w-full max-w-md z-10 shadow-2xl border-0 bg-white/95 backdrop-blur-sm">
        <CardHeader className="text-center space-y-4">
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="sm"
              onClick={onBack}
              className="rounded-xl"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <div className="bg-primary/10 p-3 rounded-2xl">
              <GraduationCap className="h-8 w-8 text-primary" />
            </div>
            <div className="w-16"></div>
          </div>
          <div>
            <CardTitle className="text-2xl">Create Account</CardTitle>
            <CardDescription className="text-sm text-muted-foreground mt-1">
              Join SchoolConnect - Smart School Management
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="name" className="flex items-center space-x-2">
                <User className="h-4 w-4" />
                <span>Full Name</span>
              </Label>
              <Input
                id="name"
                type="text"
                placeholder="Enter your full name"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                required
                className="rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="flex items-center space-x-2">
                <Mail className="h-4 w-4" />
                <span>Email Address</span>
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value)}
                required
                className="rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="role" className="flex items-center space-x-2">
                <User className="h-4 w-4" />
                <span>Account Type</span>
              </Label>
              <Select 
                value={formData.role} 
                onValueChange={(value: UserRole) => handleChange('role', value)}
              >
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">Student</SelectItem>
                  <SelectItem value="teacher">Teacher</SelectItem>
                  <SelectItem value="parent">Parent</SelectItem>
                  <SelectItem value="dean">Dean</SelectItem>
                  <SelectItem value="registrar">Registrar</SelectItem>
                  <SelectItem value="businessOffice">Business Office</SelectItem>
                  <SelectItem value="admin">Administrator</SelectItem>
                </SelectContent>
              </Select>
              
              {formData.role === 'parent' && (
                <Alert className="bg-blue-50 border-blue-200 mt-2">
                  <AlertDescription className="text-sm text-blue-900">
                    <strong>Note:</strong> Parent accounts require approval by the Registrar before access is granted. 
                    You will be notified once your account is approved and students are linked.
                  </AlertDescription>
                </Alert>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="flex items-center space-x-2">
                <Lock className="h-4 w-4" />
                <span>Password</span>
              </Label>
              <Input
                id="password"
                type="password"
                placeholder="Create a password"
                value={formData.password}
                onChange={(e) => handleChange('password', e.target.value)}
                required
                className="rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="flex items-center space-x-2">
                <Lock className="h-4 w-4" />
                <span>Confirm Password</span>
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="Confirm your password"
                value={formData.confirmPassword}
                onChange={(e) => handleChange('confirmPassword', e.target.value)}
                required
                className="rounded-xl"
              />
            </div>

            <Button 
              type="submit" 
              className="w-full rounded-xl bg-primary hover:bg-primary/90 transition-all duration-300 transform hover:scale-105"
              disabled={isLoading}
            >
              {isLoading ? "Creating Account..." : "Create Account"}
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-border/50">
            <p className="text-xs text-center text-muted-foreground">
              © 2024 JUSTin NABUNTURAN UNIVERSITY
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}