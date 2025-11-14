import React, { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Textarea } from './ui/textarea';
import { Checkbox } from './ui/checkbox';
import { ArrowLeft, FileText, User, GraduationCap, Calendar, Upload, CheckCircle, BookOpen } from 'lucide-react';
import { motion } from 'motion/react';
import { db } from '../lib/firebase';
import { collection, addDoc, serverTimestamp, getDocs, query, where, doc, getDoc } from 'firebase/firestore';
import { toast } from 'sonner@2.0.3';
import { departments, getProgramsByDepartment } from '../lib/departments';
import { Badge } from './ui/badge';
import { Alert, AlertDescription } from './ui/alert';
import { safeToDate } from '../lib/firestore';

interface EnrollmentFormProps {
  onBack: () => void;
}

type StudentType = 'new' | 'transferee' | 'returning';
type Semester = '1st Semester' | '2nd Semester' | 'Summer';

interface Course {
  id: string;
  code: string;
  name: string;
  credits: number;
  yearLevel: string;
  semester: string;
  program?: string;
  fee?: number;
}

interface FormData {
  // Personal Information
  fullName: string;
  dateOfBirth: string;
  age: string;
  gender: string;
  address: string;
  contactNumber: string;
  email: string;
  
  // Academic Information
  studentType: StudentType | '';
  yearLevel: string;
  
  // Department/Course Selection
  department: string;
  program: string;
  selectedCourses: string[]; // Course IDs
  
  // Enrollment Term
  academicYear: string;
  semester: Semester | '';
  
  // Requirements (would be file uploads in production)
  requirementsNotes: string;
}

interface FeeStructure {
  tuitionFee: number;
  miscellaneousFees: { name: string; amount: number }[];
  totalMiscFees: number;
  totalPerSemester: number;
}

export function EnrollmentForm({ onBack }: EnrollmentFormProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [feeStructure, setFeeStructure] = useState<FeeStructure | null>(null);
  const [loadingFees, setLoadingFees] = useState(false);
  
  const [formData, setFormData] = useState<FormData>({
    fullName: '',
    dateOfBirth: '',
    age: '',
    gender: '',
    address: '',
    contactNumber: '',
    email: '',
    studentType: '',
    yearLevel: '1st Year',
    department: '',
    program: '',
    selectedCourses: [],
    academicYear: '2025-2026',
    semester: '',
    requirementsNotes: ''
  });

  const updateFormData = (field: keyof FormData, value: string | string[]) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleDepartmentChange = (dept: string) => {
    setFormData(prev => ({ ...prev, department: dept, program: '', selectedCourses: [] }));
    setAvailableCourses([]);
    setFeeStructure(null);
  };

  const handleProgramChange = async (program: string) => {
    setFormData(prev => ({ ...prev, program, selectedCourses: [] }));
    loadCoursesForProgram(program);
    await loadFeeStructure(program);
  };

  // Load fee structure for selected program
  const loadFeeStructure = async (program: string) => {
    setLoadingFees(true);
    try {
      const feeDoc = await getDoc(doc(db, 'fee_structures', program));
      if (feeDoc.exists()) {
        const data = feeDoc.data();
        setFeeStructure({
          tuitionFee: data.tuitionFee || 0,
          miscellaneousFees: data.miscellaneousFees || [],
          totalMiscFees: data.totalMiscFees || 0,
          totalPerSemester: data.totalPerSemester || 0,
        });
      } else {
        // Default fee structure if not found
        setFeeStructure({
          tuitionFee: 15000,
          miscellaneousFees: [
            { name: 'Registration Fee', amount: 1500 },
            { name: 'Library Fee', amount: 800 },
            { name: 'Laboratory Fee', amount: 2000 },
            { name: 'Athletic Fee', amount: 500 },
            { name: 'Medical/Dental Fee', amount: 600 },
            { name: 'Student Activity Fee', amount: 400 },
            { name: 'Internet/Computer Fee', amount: 1200 },
            { name: 'ID Card Fee', amount: 150 },
          ],
          totalMiscFees: 7150,
          totalPerSemester: 22150,
        });
        toast.info('Using default fee structure. Please contact the Business Office for accurate fees.');
      }
    } catch (error) {
      console.error('Error loading fee structure:', error);
      toast.error('Failed to load fee structure');
    } finally {
      setLoadingFees(false);
    }
  };

  // Load courses based on selected program
  const loadCoursesForProgram = async (program: string) => {
    setLoadingCourses(true);
    try {
      const coursesSnapshot = await getDocs(collection(db, 'courses'));
      const allCourses = coursesSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as Course[];

      // Filter courses by program and year level
      const filtered = allCourses.filter(course => 
        course.program === program && 
        course.yearLevel === formData.yearLevel &&
        course.semester === formData.semester
      );

      setAvailableCourses(filtered);
    } catch (error) {
      console.error('Error loading courses:', error);
      toast.error('Failed to load courses');
    } finally {
      setLoadingCourses(false);
    }
  };

  // Reload courses when year level or semester changes
  useEffect(() => {
    if (formData.program && formData.semester) {
      loadCoursesForProgram(formData.program);
    }
  }, [formData.yearLevel, formData.semester]);

  const toggleCourse = (courseId: string) => {
    setFormData(prev => ({
      ...prev,
      selectedCourses: prev.selectedCourses.includes(courseId)
        ? prev.selectedCourses.filter(id => id !== courseId)
        : [...prev.selectedCourses, courseId]
    }));
  };

  const validateStep = (step: number): boolean => {
    switch (step) {
      case 1:
        return !!(formData.fullName && formData.dateOfBirth && formData.age && 
                  formData.gender && formData.address && formData.contactNumber && 
                  formData.email);
      case 2:
        return !!(formData.studentType);
      case 3:
        return !!(formData.department && formData.program);
      case 4:
        return !!(formData.academicYear && formData.semester);
      case 5:
        return formData.selectedCourses.length > 0;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (!validateStep(currentStep)) {
      toast.error('Please fill in all required fields');
      return;
    }
    setCurrentStep(prev => Math.min(prev + 1, 6));
  };

  const handleBack = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  // Calculate total fees
  const selectedCourseObjects = availableCourses.filter(c => formData.selectedCourses.includes(c.id));
  const totalCredits = selectedCourseObjects.reduce((sum, c) => sum + c.credits, 0);
  const totalCourseFees = selectedCourseObjects.reduce((sum, c) => sum + (c.fee || 0), 0);
  const grandTotal = (feeStructure?.totalPerSemester || 0) + totalCourseFees;

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      // Submit enrollment to Firestore WITHOUT payment
      await addDoc(collection(db, 'enrollments'), {
        ...formData,
        status: 'pending',
        paymentStatus: 'unpaid',
        accountActivated: false,
        totalAmount: grandTotal,
        amountPaid: 0,
        remainingBalance: grandTotal,
        submittedAt: serverTimestamp(),
        approvedAt: null,
        approvedBy: null,
        rejectedAt: null,
        rejectedBy: null,
        rejectionReason: null,
        accountCreated: false,
        studentId: null
      });

      setIsSubmitted(true);
      toast.success('Enrollment application submitted successfully!');
    } catch (error) {
      console.error('Error submitting enrollment:', error);
      toast.error('Failed to submit enrollment. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-2xl w-full"
        >
          <Card className="rounded-2xl shadow-xl border-0">
            <CardHeader className="text-center space-y-4 pb-8">
              <div className="bg-primary/10 p-6 rounded-full w-fit mx-auto">
                <CheckCircle className="h-16 w-16 text-primary" />
              </div>
              <CardTitle className="text-3xl text-primary">Enrollment Submitted!</CardTitle>
              <CardDescription className="text-lg">
                Application submitted for review
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-muted/50 p-6 rounded-xl space-y-3">
                <p className="text-center">
                  Your enrollment application has been successfully submitted to JUSTIN NABUNTURAN UNIVERSITY.
                </p>
                <p className="text-center">
                  You will receive an email at <span className="font-medium text-primary">{formData.email}</span> once 
                  your application has been processed.
                </p>
              </div>
              
              <div className="bg-primary/5 p-4 rounded-xl">
                <h4 className="font-medium mb-2">Enrollment Summary</h4>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span>Program:</span>
                    <span className="font-medium">{formData.program}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Courses:</span>
                    <span className="font-medium">{formData.selectedCourses.length} courses</span>
                  </div>
                  <div className="flex justify-between border-t pt-1 mt-2">
                    <span>Total Amount:</span>
                    <span className="font-medium text-primary">₱{grandTotal.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <Alert className="bg-amber-50 border-amber-200">
                <AlertDescription className="text-amber-900">
                  <strong>Important:</strong> Please proceed to the <strong>Business Office</strong> to complete your payment. 
                  A minimum downpayment of ₱5,000.00 is required to process your enrollment.
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <h4 className="font-medium text-center">Next Steps:</h4>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">1.</span>
                    <span>Visit the Business Office to make your payment (Minimum ₱5,000.00)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">2.</span>
                    <span>After payment, the Registrar will review your application</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">3.</span>
                    <span>Your Student ID will be generated upon approval</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">4.</span>
                    <span>Access your student portal once your account is activated</span>
                  </li>
                </ul>
              </div>

              <Button 
                onClick={onBack}
                className="w-full rounded-xl bg-primary hover:bg-primary/90"
              >
                Return to Home
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  const steps = [
    { number: 1, title: 'Personal Info', icon: User },
    { number: 2, title: 'Academic Info', icon: GraduationCap },
    { number: 3, title: 'Program Selection', icon: FileText },
    { number: 4, title: 'Enrollment Term', icon: Calendar },
    { number: 5, title: 'Course Selection', icon: BookOpen },
    { number: 6, title: 'Review & Submit', icon: Upload }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-border">
        <div className="max-w-5xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={onBack}
              className="rounded-xl"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <div>
              <h1 className="text-2xl text-primary">JUSTIN NABUNTURAN UNIVERSITY</h1>
              <p className="text-sm text-muted-foreground">College Enrollment Application Form</p>
            </div>
          </div>
        </div>
      </div>

      {/* Progress Steps */}
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8 overflow-x-auto">
          {steps.map((step, index) => {
            const Icon = step.icon;
            const isActive = currentStep === step.number;
            const isCompleted = currentStep > step.number;
            
            return (
              <React.Fragment key={step.number}>
                <div className="flex flex-col items-center gap-2 min-w-[60px]">
                  <div className={`
                    w-12 h-12 rounded-full flex items-center justify-center transition-all
                    ${isActive ? 'bg-primary text-white scale-110' : ''}
                    ${isCompleted ? 'bg-primary/20 text-primary' : ''}
                    ${!isActive && !isCompleted ? 'bg-gray-200 text-gray-400' : ''}
                  `}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className={`text-xs text-center hidden sm:block ${isActive ? 'text-primary font-medium' : 'text-muted-foreground'}`}>
                    {step.title}
                  </span>
                </div>
                {index < steps.length - 1 && (
                  <div className={`flex-1 h-1 mx-2 rounded transition-all min-w-[20px] ${
                    currentStep > step.number ? 'bg-primary' : 'bg-gray-200'
                  }`} />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Form Content */}
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
        >
          <Card className="rounded-2xl shadow-xl border-0">
            <CardHeader>
              <CardTitle className="text-2xl text-primary">
                {currentStep === 1 && '🧾 Personal Information'}
                {currentStep === 2 && '🎒 Academic Information'}
                {currentStep === 3 && '🏫 Program Selection'}
                {currentStep === 4 && '📅 Enrollment Term'}
                {currentStep === 5 && '📚 Course Selection'}
                {currentStep === 6 && '✅ Review & Submit'}
              </CardTitle>
              <CardDescription>
                {currentStep === 1 && 'Please provide your personal details'}
                {currentStep === 2 && 'Tell us about your academic background'}
                {currentStep === 3 && 'Choose your college program'}
                {currentStep === 4 && 'Select your enrollment period'}
                {currentStep === 5 && 'Select the courses you want to enroll in'}
                {currentStep === 6 && 'Review your application before submitting'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Step 1: Personal Information */}
              {currentStep === 1 && (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="fullName">Full Name *</Label>
                    <Input
                      id="fullName"
                      value={formData.fullName}
                      onChange={(e) => updateFormData('fullName', e.target.value)}
                      placeholder="Juan Dela Cruz"
                      className="rounded-xl"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="dateOfBirth">Date of Birth *</Label>
                      <Input
                        id="dateOfBirth"
                        type="date"
                        value={formData.dateOfBirth}
                        onChange={(e) => updateFormData('dateOfBirth', e.target.value)}
                        className="rounded-xl"
                      />
                    </div>
                    <div>
                      <Label htmlFor="age">Age *</Label>
                      <Input
                        id="age"
                        type="number"
                        value={formData.age}
                        onChange={(e) => updateFormData('age', e.target.value)}
                        placeholder="18"
                        className="rounded-xl"
                      />
                    </div>
                  </div>

                  <div>
                    <Label>Gender *</Label>
                    <RadioGroup value={formData.gender} onValueChange={(value) => updateFormData('gender', value)}>
                      <div className="flex gap-4 mt-2">
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="male" id="male" />
                          <Label htmlFor="male" className="cursor-pointer">Male</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="female" id="female" />
                          <Label htmlFor="female" className="cursor-pointer">Female</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="other" id="other" />
                          <Label htmlFor="other" className="cursor-pointer">Other</Label>
                        </div>
                      </div>
                    </RadioGroup>
                  </div>

                  <div>
                    <Label htmlFor="address">Address *</Label>
                    <Textarea
                      id="address"
                      value={formData.address}
                      onChange={(e) => updateFormData('address', e.target.value)}
                      placeholder="Street, Barangay, City, Province"
                      className="rounded-xl"
                      rows={3}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="contactNumber">Contact Number *</Label>
                      <Input
                        id="contactNumber"
                        type="tel"
                        value={formData.contactNumber}
                        onChange={(e) => updateFormData('contactNumber', e.target.value)}
                        placeholder="+63 912 345 6789"
                        className="rounded-xl"
                      />
                    </div>
                    <div>
                      <Label htmlFor="email">Email Address *</Label>
                      <Input
                        id="email"
                        type="email"
                        value={formData.email}
                        onChange={(e) => updateFormData('email', e.target.value)}
                        placeholder="juan.delacruz@email.com"
                        className="rounded-xl"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: Academic Information */}
              {currentStep === 2 && (
                <div className="space-y-6">
                  <Alert>
                    <AlertDescription>
                      This enrollment form is for <strong>College Programs Only</strong>. All students start as 1st Year.
                    </AlertDescription>
                  </Alert>

                  <div>
                    <Label>Student Type *</Label>
                    <RadioGroup value={formData.studentType} onValueChange={(value) => updateFormData('studentType', value as StudentType)}>
                      <div className="space-y-3 mt-2">
                        <div className="flex items-center space-x-2 p-3 rounded-xl border hover:bg-muted/50 cursor-pointer">
                          <RadioGroupItem value="new" id="new" />
                          <Label htmlFor="new" className="cursor-pointer flex-1">New Student</Label>
                        </div>
                        <div className="flex items-center space-x-2 p-3 rounded-xl border hover:bg-muted/50 cursor-pointer">
                          <RadioGroupItem value="transferee" id="transferee" />
                          <Label htmlFor="transferee" className="cursor-pointer flex-1">Transferee</Label>
                        </div>
                        <div className="flex items-center space-x-2 p-3 rounded-xl border hover:bg-muted/50 cursor-pointer">
                          <RadioGroupItem value="returning" id="returning" />
                          <Label htmlFor="returning" className="cursor-pointer flex-1">Returning Student</Label>
                        </div>
                      </div>
                    </RadioGroup>
                  </div>

                  <div>
                    <Label>Year Level</Label>
                    <div className="bg-muted/50 p-4 rounded-xl mt-2">
                      <p className="text-sm">All new college enrollees start at <strong>1st Year</strong></p>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 3: Program Selection */}
              {currentStep === 3 && (
                <div className="space-y-6">
                  <div>
                    <Label>Select Department *</Label>
                    <RadioGroup value={formData.department} onValueChange={handleDepartmentChange}>
                      <div className="space-y-4 mt-2">
                        <div className={`p-4 rounded-xl border transition-all ${formData.department === 'cba' ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'}`}>
                          <div className="flex items-start space-x-3">
                            <RadioGroupItem value="cba" id="cba" className="mt-1" />
                            <div className="flex-1">
                              <Label htmlFor="cba" className="cursor-pointer">
                                <span className="font-medium">💼 Business & Accountancy</span>
                              </Label>
                            </div>
                          </div>
                        </div>

                        <div className={`p-4 rounded-xl border transition-all ${formData.department === 'cece' ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'}`}>
                          <div className="flex items-start space-x-3">
                            <RadioGroupItem value="cece" id="cece" className="mt-1" />
                            <div className="flex-1">
                              <Label htmlFor="cece" className="cursor-pointer">
                                <span className="font-medium">💻 Engineering & Information Technology</span>
                              </Label>
                            </div>
                          </div>
                        </div>

                        <div className={`p-4 rounded-xl border transition-all ${formData.department === 'ctelan' ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'}`}>
                          <div className="flex items-start space-x-3">
                            <RadioGroupItem value="ctelan" id="ctelan" className="mt-1" />
                            <div className="flex-1">
                              <Label htmlFor="ctelan" className="cursor-pointer">
                                <span className="font-medium">🎓 Teacher Education, Liberal Arts, and Nursing</span>
                              </Label>
                            </div>
                          </div>
                        </div>
                      </div>
                    </RadioGroup>
                  </div>

                  {formData.department && (
                    <div>
                      <Label>Select Program *</Label>
                      <div className="mt-2 space-y-2">
                        {formData.department === 'cba' && departments.cba.programs.map((program) => (
                          <div 
                            key={program} 
                            onClick={() => handleProgramChange(program)}
                            className={`p-3 rounded-xl border cursor-pointer transition-all ${
                              formData.program === program 
                                ? 'border-primary bg-primary/10 shadow-sm' 
                                : 'hover:bg-muted/50 hover:border-primary/30'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                                formData.program === program ? 'border-primary' : 'border-muted-foreground/30'
                              }`}>
                                {formData.program === program && (
                                  <div className="w-2 h-2 rounded-full bg-primary"></div>
                                )}
                              </div>
                              <span className="text-sm flex-1">{program}</span>
                            </div>
                          </div>
                        ))}
                        {formData.department === 'cece' && departments.cece.programs.map((program) => (
                          <div 
                            key={program} 
                            onClick={() => handleProgramChange(program)}
                            className={`p-3 rounded-xl border cursor-pointer transition-all ${
                              formData.program === program 
                                ? 'border-primary bg-primary/10 shadow-sm' 
                                : 'hover:bg-muted/50 hover:border-primary/30'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                                formData.program === program ? 'border-primary' : 'border-muted-foreground/30'
                              }`}>
                                {formData.program === program && (
                                  <div className="w-2 h-2 rounded-full bg-primary"></div>
                                )}
                              </div>
                              <span className="text-sm flex-1">{program}</span>
                            </div>
                          </div>
                        ))}
                        {formData.department === 'ctelan' && departments.ctelan.programs.map((program) => (
                          <div 
                            key={program} 
                            onClick={() => handleProgramChange(program)}
                            className={`p-3 rounded-xl border cursor-pointer transition-all ${
                              formData.program === program 
                                ? 'border-primary bg-primary/10 shadow-sm' 
                                : 'hover:bg-muted/50 hover:border-primary/30'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                                formData.program === program ? 'border-primary' : 'border-muted-foreground/30'
                              }`}>
                                {formData.program === program && (
                                  <div className="w-2 h-2 rounded-full bg-primary"></div>
                                )}
                              </div>
                              <span className="text-sm flex-1">{program}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {formData.program && (
                    <div className="bg-primary/5 p-4 rounded-xl">
                      <p className="text-sm">
                        <span className="font-medium">Selected Program:</span>{' '}
                        <span className="text-primary">{formData.program}</span>
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Step 4: Enrollment Term */}
              {currentStep === 4 && (
                <div className="space-y-6">
                  <div>
                    <Label htmlFor="academicYear">Academic Year *</Label>
                    <Input
                      id="academicYear"
                      value={formData.academicYear}
                      onChange={(e) => updateFormData('academicYear', e.target.value)}
                      placeholder="2025-2026"
                      className="rounded-xl"
                    />
                  </div>

                  <div>
                    <Label>Semester *</Label>
                    <RadioGroup value={formData.semester} onValueChange={(value) => updateFormData('semester', value as Semester)}>
                      <div className="space-y-3 mt-2">
                        <div className="flex items-center space-x-2 p-3 rounded-xl border hover:bg-muted/50 cursor-pointer">
                          <RadioGroupItem value="1st Semester" id="1st" />
                          <Label htmlFor="1st" className="cursor-pointer flex-1">1st Semester</Label>
                        </div>
                        <div className="flex items-center space-x-2 p-3 rounded-xl border hover:bg-muted/50 cursor-pointer">
                          <RadioGroupItem value="2nd Semester" id="2nd" />
                          <Label htmlFor="2nd" className="cursor-pointer flex-1">2nd Semester</Label>
                        </div>
                        <div className="flex items-center space-x-2 p-3 rounded-xl border hover:bg-muted/50 cursor-pointer">
                          <RadioGroupItem value="Summer" id="summer" />
                          <Label htmlFor="summer" className="cursor-pointer flex-1">Summer</Label>
                        </div>
                      </div>
                    </RadioGroup>
                  </div>
                </div>
              )}

              {/* Step 5: Course Selection */}
              {currentStep === 5 && (
                <div className="space-y-6">
                  {loadingCourses ? (
                    <div className="text-center py-8">
                      <p className="text-muted-foreground">Loading courses...</p>
                    </div>
                  ) : availableCourses.length === 0 ? (
                    <Alert>
                      <AlertDescription>
                        No courses available for the selected program and semester. Please contact the registrar's office.
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <>
                      <div>
                        <Label>Select Courses *</Label>
                        <p className="text-sm text-muted-foreground mt-1">
                          Choose the courses you want to enroll in for {formData.semester}
                        </p>
                      </div>
                      <div className="space-y-2 max-h-96 overflow-y-auto">
                        {availableCourses.map(course => (
                          <div
                            key={course.id}
                            onClick={() => toggleCourse(course.id)}
                            className={`p-4 rounded-xl border cursor-pointer transition-all ${
                              formData.selectedCourses.includes(course.id) 
                                ? 'border-primary bg-primary/10 shadow-sm' 
                                : 'hover:bg-muted/50 hover:border-primary/30'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <Checkbox 
                                checked={formData.selectedCourses.includes(course.id)}
                                className="mt-1"
                              />
                              <div className="flex-1">
                                <div className="font-medium">{course.name}</div>
                                <div className="text-sm text-muted-foreground">
                                  {course.code} • {course.credits} {course.credits === 1 ? 'unit' : 'units'}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                      {formData.selectedCourses.length > 0 && (
                        <div className="bg-primary/5 p-4 rounded-xl">
                          <div className="flex justify-between items-center">
                            <span className="font-medium">Total Credits:</span>
                            <Badge variant="secondary" className="rounded-lg">
                              {totalCredits} {totalCredits === 1 ? 'unit' : 'units'}
                            </Badge>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Step 6: Review & Submit */}
              {currentStep === 6 && (
                <div className="space-y-6">
                  <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl">
                    <h4 className="font-medium text-amber-900 mb-2">📋 Required Documents</h4>
                    <p className="text-sm text-amber-800 mb-4">
                      Please prepare the following documents for submission:
                    </p>
                    <ul className="space-y-2 text-sm text-amber-900">
                      <li className="flex items-start gap-2">
                        <span className="text-amber-600 mt-1">•</span>
                        <span>PSA Birth Certificate</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-amber-600 mt-1">•</span>
                        <span>Form 137 / Transcript of Records</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-amber-600 mt-1">•</span>
                        <span>Certificate of Good Moral Character</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-amber-600 mt-1">•</span>
                        <span>2x2 ID Picture (2 copies)</span>
                      </li>
                    </ul>
                  </div>

                  <div>
                    <Label htmlFor="requirementsNotes">Additional Notes (Optional)</Label>
                    <Textarea
                      id="requirementsNotes"
                      value={formData.requirementsNotes}
                      onChange={(e) => updateFormData('requirementsNotes', e.target.value)}
                      placeholder="Any additional information you'd like to share..."
                      className="rounded-xl"
                      rows={4}
                    />
                  </div>

                  <div className="bg-primary/5 p-4 rounded-xl">
                    <h4 className="font-medium text-primary mb-3">📝 Application Summary</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Name:</span>
                        <span className="font-medium">{formData.fullName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Email:</span>
                        <span className="font-medium">{formData.email}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Program:</span>
                        <span className="font-medium">{formData.program}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Academic Year:</span>
                        <span className="font-medium">{formData.academicYear}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Semester:</span>
                        <span className="font-medium">{formData.semester}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Selected Courses:</span>
                        <span className="font-medium">{formData.selectedCourses.length} courses ({totalCredits} units)</span>
                      </div>
                      <div className="flex justify-between border-t pt-2 mt-2">
                        <span className="text-muted-foreground">Total Amount:</span>
                        <span className="font-medium text-primary">₱{grandTotal.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  <Alert className="bg-blue-50 border-blue-200">
                    <AlertDescription className="text-blue-900">
                      After submitting, please proceed to the <strong>Business Office</strong> to make your payment. 
                      A minimum downpayment of <strong>₱5,000.00</strong> is required.
                    </AlertDescription>
                  </Alert>
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="flex gap-4 pt-4">
                {currentStep > 1 && (
                  <Button
                    onClick={handleBack}
                    variant="outline"
                    className="flex-1 rounded-xl"
                  >
                    Back
                  </Button>
                )}
                
                {currentStep < 6 ? (
                  <Button
                    onClick={handleNext}
                    className="flex-1 rounded-xl bg-primary hover:bg-primary/90"
                  >
                    Next
                  </Button>
                ) : (
                  <Button
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    className="flex-1 rounded-xl bg-primary hover:bg-primary/90"
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit Enrollment'}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}