import React from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { GraduationCap, Users, BookOpen, Bell, BarChart3, Shield, Clock, Smartphone } from 'lucide-react';
import { motion } from 'motion/react';

interface LandingPageProps {
  onLogin: () => void;
  onEnroll?: () => void;
  onClassrooms?: () => void;
}

export function LandingPage({ onLogin, onEnroll, onClassrooms }: LandingPageProps) {
  const features = [
    {
      icon: <Users className="h-8 w-8" />,
      title: 'User Management',
      description: 'Comprehensive role-based access for Admins, Teachers, Students, and Parents'
    },
    {
      icon: <BookOpen className="h-8 w-8" />,
      title: 'Academic Management',
      description: 'Grade tracking, attendance monitoring, and enrollment management in one place'
    },
    {
      icon: <Bell className="h-8 w-8" />,
      title: 'Real-Time Communication',
      description: 'Instant announcements and notifications to keep everyone connected'
    },
    {
      icon: <BarChart3 className="h-8 w-8" />,
      title: 'Advanced Analytics',
      description: 'Data-driven insights for better decision making and performance tracking'
    },
    {
      icon: <Shield className="h-8 w-8" />,
      title: 'Secure & Reliable',
      description: 'Enterprise-grade security with role-based permissions and data encryption'
    },
    {
      icon: <Smartphone className="h-8 w-8" />,
      title: 'Mobile Responsive',
      description: 'Access from any device - desktop, tablet, or smartphone'
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-border shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="bg-primary/10 p-2 rounded-xl">
                <GraduationCap className="h-8 w-8 text-primary" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-primary">SchoolConnect</h1>
                <p className="text-xs text-muted-foreground">JUSTin NABUNTURAN UNIVERSITY</p>
              </div>
            </div>
            <div className="hidden md:flex items-center space-x-8">
              <a href="#home" className="text-foreground hover:text-primary transition-colors">Home</a>
              <a href="#about" className="text-foreground hover:text-primary transition-colors">About</a>
              <a href="#features" className="text-foreground hover:text-primary transition-colors">Features</a>
              <a href="#contact" className="text-foreground hover:text-primary transition-colors">Contact</a>
              {onClassrooms && (
                <button onClick={onClassrooms} className="text-foreground hover:text-primary transition-colors">
                  Classrooms
                </button>
              )}
            </div>
            <div className="flex gap-3">
              {onClassrooms && (
                <Button onClick={onClassrooms} variant="outline" className="rounded-xl border-2 border-secondary text-secondary hover:bg-secondary hover:text-white">
                  <GraduationCap className="h-4 w-4 mr-2" />
                  Classrooms
                </Button>
              )}
              <Button onClick={onEnroll} className="rounded-xl bg-primary hover:bg-primary/90">
                Enroll Now
              </Button>
              <Button onClick={onLogin} variant="outline" className="rounded-xl border-2 border-primary text-primary hover:bg-primary hover:text-white">
                Login
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden bg-gradient-to-br from-primary/5 via-secondary/5 to-accent/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 md:py-32">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8 }}
              className="space-y-8"
            >
              <div className="space-y-4">
                <h1 className="text-4xl md:text-6xl font-bold leading-tight text-primary">
                  SchoolConnect: Smart School Management System
                </h1>
                <p className="text-xl text-muted-foreground">
                  Connecting Schools, Students, and Parents in Real-Time
                </p>
                <p className="text-lg text-foreground">
                  Streamline your educational institution with our comprehensive management platform designed for JUSTin NABUNTURAN UNIVERSITY.
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="relative hidden lg:block"
            >
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-secondary/20 rounded-3xl transform rotate-3"></div>
                <div className="relative bg-white rounded-3xl shadow-2xl p-8 transform -rotate-1">
                  <div className="aspect-square bg-gradient-to-br from-primary via-secondary to-accent rounded-2xl flex items-center justify-center">
                    <GraduationCap className="h-32 w-32 text-white" />
                  </div>
                  <div className="mt-6 space-y-3">
                    <div className="h-4 bg-primary/20 rounded w-3/4"></div>
                    <div className="h-4 bg-primary/10 rounded w-1/2"></div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Animated Background Elements */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-secondary/5 rounded-full blur-3xl bg-[rgba(10,38,11,0.05)]"></div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl font-bold text-primary mb-4">Powerful Features</h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Everything you need to manage your educational institution efficiently
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                viewport={{ once: true }}
              >
                <Card className="h-full rounded-2xl shadow-md hover:shadow-xl transition-all border-0 bg-card hover:bg-primary/5">
                  <CardHeader>
                    <div className="bg-primary/10 p-3 rounded-xl w-fit mb-4 text-primary">
                      {feature.icon}
                    </div>
                    <CardTitle className="text-xl">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-base">{feature.description}</CardDescription>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="py-24 bg-gradient-to-br from-primary/5 to-secondary/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -50 }}
              whileInView={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8 }}
              viewport={{ once: true }}
            >
              <h2 className="text-4xl font-bold text-primary mb-6">About JUSTin NABUNTURAN UNIVERSITY</h2>
              <div className="space-y-4 text-lg text-foreground">
                <p>
                  Welcome to SchoolConnect, the comprehensive school management system designed specifically for JUSTin NABUNTURAN UNIVERSITY.
                </p>
                <p>
                  Our platform connects administrators, teachers, students, and parents in a unified ecosystem, making educational management seamless and efficient.
                </p>
                <p>
                  With real-time updates, comprehensive analytics, and user-friendly interfaces, we're transforming the way education is managed.
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 50 }}
              whileInView={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8 }}
              viewport={{ once: true }}
              className="grid grid-cols-2 gap-4"
            >
              <Card className="rounded-2xl shadow-lg bg-white p-6 text-center">
                <div className="text-4xl font-bold text-primary mb-2">1000+</div>
                <p className="text-muted-foreground">Students</p>
              </Card>
              <Card className="rounded-2xl shadow-lg bg-white p-6 text-center">
                <div className="text-4xl font-bold text-primary mb-2">50+</div>
                <p className="text-muted-foreground">Teachers</p>
              </Card>
              <Card className="rounded-2xl shadow-lg bg-white p-6 text-center">
                <div className="text-4xl font-bold text-primary mb-2">20+</div>
                <p className="text-muted-foreground">Classrooms</p>
              </Card>
              <Card className="rounded-2xl shadow-lg bg-white p-6 text-center">
                <div className="text-4xl font-bold text-primary mb-2">100%</div>
                <p className="text-muted-foreground">Digital</p>
              </Card>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Contact/Footer */}
      <section id="contact" className="py-16 bg-primary text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-8 mb-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <GraduationCap className="h-8 w-8" />
                <h3 className="text-xl font-bold">SchoolConnect</h3>
              </div>
              <p className="text-green-100">
                JUSTin NABUNTURAN UNIVERSITY<br />
                Smart School Management System
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Quick Links</h4>
              <ul className="space-y-2 text-green-100">
                <li><a href="#home" className="hover:text-white transition-colors">Home</a></li>
                <li><a href="#about" className="hover:text-white transition-colors">About</a></li>
                <li><a href="#features" className="hover:text-white transition-colors">Features</a></li>
                <li><a href="#contact" className="hover:text-white transition-colors">Contact</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">Contact Us</h4>
              <ul className="space-y-2 text-green-100">
                <li>Email: info@justinnabunturan.edu.ph</li>
                <li>Phone: +63 XXX XXX XXXX</li>
                <li>Address: Nabunturan, Davao de Oro</li>
              </ul>
            </div>
          </div>
          <div className="border-t border-white/20 pt-8 text-center text-green-100">
            <p>© 2024 JUSTin NABUNTURAN UNIVERSITY. All rights reserved.</p>
          </div>
        </div>
      </section>
    </div>
  );
}