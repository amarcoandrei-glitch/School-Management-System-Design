export type UserRole = 'admin' | 'dean' | 'registrar' | 'teacher' | 'student' | 'parent' | 'businessOffice';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  departmentId?: string; // For dean, teacher, student
  createdAt: Date;
  updatedAt: Date;
  // Role-specific fields
  department?: string; // For admin/teacher (legacy)
  studentId?: string; // For student
  parentOf?: string[]; // For parent (array of student IDs)
  classrooms?: string[]; // For teacher (array of classroom IDs)
}

// Department interface based on new Firebase structure
export interface Department {
  id: string;
  name: string;
  deanId?: string;
  registrarId?: string;
  teachers: string[]; // Array of teacher UIDs
  students: string[]; // Array of student UIDs
  createdAt: Date;
  updatedAt: Date;
}

// Dean interface
export interface Dean {
  id: string;
  userId: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  departmentId: string;
  createdAt: Date;
  updatedAt: Date;
}

// TeacherData type for Dean dashboard (extended Teacher info)
export interface TeacherData {
  id: string;
  userId: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  department?: string;
  departmentId?: string;
  subjects?: string[]; // Course/Subject IDs
  classroomIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

// StudentData type for Dean dashboard (extended Student info)
export interface StudentData {
  id: string;
  userId: string;
  studentNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  dateOfBirth?: Date;
  address?: string;
  parentId?: string;
  parentIds: string[];
  classroomIds: string[];
  departmentId?: string;
  program?: string; // e.g., "Bachelor of Science in Information Technology (BSIT)"
  yearLevel?: string;
  status: 'pending' | 'approved' | 'enrolled' | 'graduated' | 'dropped';
  enrollmentStatus: 'pending' | 'approved' | 'enrolled' | 'graduated' | 'dropped';
  enrollmentDate?: Date;
  academicYear: string;
  gradeLevel: string;
  createdAt: Date;
  updatedAt: Date;
  // Fallback fields for backward compatibility with old data
  studentId?: string; // Old field name
  name?: string; // Old field name (full name)
  fullName?: string; // Alternative field name
}

export interface Student {
  id: string;
  userId: string;
  studentNumber: string;
  rfidTag?: string; // RFID card number for attendance tracking
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  dateOfBirth: Date;
  address: string;
  parentId?: string;
  parentIds: string[];
  classroomIds: string[];
  departmentId?: string;
  program?: string; // e.g., "Bachelor of Science in Information Technology (BSIT)"
  status: 'pending' | 'approved' | 'enrolled' | 'graduated' | 'dropped';
  enrollmentStatus: 'pending' | 'approved' | 'enrolled' | 'graduated' | 'dropped';
  enrollmentDate?: Date;
  academicYear: string;
  gradeLevel: string;
  createdAt: Date;
  updatedAt: Date;
  // Fallback fields for backward compatibility with old data
  studentId?: string; // Old field name
  name?: string; // Old field name (full name)
  fullName?: string; // Alternative field name
}

export interface Teacher {
  id: string;
  userId: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  department: string;
  departmentId?: string;
  subjects?: string[]; // Course/Subject IDs
  classroomIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Parent {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  address: string;
  childrenIds: string[];
  relationship: string;
  status: 'pending' | 'approved' | 'rejected'; // Add approval status
  createdAt: Date;
  updatedAt: Date;
}

export interface Classroom {
  id: string;
  name: string;
  subject: string;
  teacherId: string;
  departmentId?: string; // Add departmentId for classroom management
  studentIds?: string[];
  schedule?: string | {
    day: string;
    time: string;
    subject: string;
    dayOfWeek?: number;
    startTime?: string;
    endTime?: string;
  }[];
  room?: string;
  academicYear: string;
  semester: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Grade {
  id: string;
  studentId: string;
  classroomId?: string;
  teacherId?: string;
  subject?: string;
  assignmentName?: string;
  score?: number;
  gradingPeriod?: string;
  assignments?: {
    name: string;
    score: number;
    maxScore: number;
    weight: number;
    date: Date;
  }[];
  finalGrade?: number;
  letterGrade?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Attendance {
  id: string;
  studentId: string;
  classroomId: string;
  date: Date;
  status: 'present' | 'absent' | 'late' | 'excused';
  timeIn?: Date;
  timeOut?: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  targetRoles: UserRole[];
  targetClassrooms?: string[];
  priority: 'low' | 'medium' | 'high';
  activityType?: string; // What activity (e.g., "Sports Day", "Parent Meeting", "Exam Week")
  eventStartDate?: Date; // When the activity/event will start
  eventEndDate?: Date; // When the activity/event will end (optional)
  attachments?: {
    name: string;
    url: string;
    type: string;
  }[];
  createdAt: Date;
  updatedAt: Date;
  isPublished: boolean;
}

export interface Payment {
  id: string;
  studentId: string;
  parentId?: string;
  amount: number;
  type: 'tuition' | 'registration' | 'books' | 'activities' | 'other';
  description: string;
  dueDate: Date;
  paidDate?: Date;
  status: 'pending' | 'paid' | 'overdue' | 'partial';
  paymentMethod?: string;
  receiptNumber?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Event {
  id: string;
  title: string;
  description: string;
  startDate: Date;
  endDate: Date;
  location?: string;
  organizer: string;
  targetRoles: UserRole[];
  targetClassrooms?: string[];
  isAllDay: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Post {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  userAvatar?: string;
  content: string;
  images?: string[];
  likeCount: number;
  commentCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Comment {
  id: string;
  postId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  userAvatar?: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Like {
  id: string;
  postId: string;
  userId: string;
  createdAt: Date;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  description: string;
  departmentId: string;
  departmentName?: string;
  program?: string; // e.g., "Bachelor of Science in Information Technology (BSIT)"
  credits: number;
  yearLevel: string; // '1st Year', '2nd Year', '3rd Year', '4th Year'
  semester: string; // '1st Semester', '2nd Semester', 'Summer'
  fee?: number; // Course fee (optional, for Business Office)
  createdAt: Date;
  updatedAt: Date;
}

export interface Schedule {
  id: string;
  courseId: string;
  courseName?: string;
  courseCode?: string;
  teacherId: string;
  teacherName?: string;
  studentIds: string[];
  dayOfWeek: string | string[]; // Single day (legacy) or array of days: ['Monday', 'Tuesday', etc.]
  startTime: string; // '08:00'
  endTime: string; // '09:30'
  room: string;
  semester: string; // '1st Semester', '2nd Semester', 'Summer'
  academicYear: string; // '2024-2025'
  startDate?: Date; // Course start date
  endDate?: Date; // Course end date
  departmentId?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Business Office Types
export interface StudentAccount {
  id: string;
  studentId: string;
  enrollmentId?: string; // Link to enrollment record
  studentName: string;
  studentNumber: string;
  program: string;
  yearLevel: string;
  semester: string;
  academicYear: string;
  tuitionFee: number;
  otherFees: { [feeName: string]: number };
  totalAmount: number;
  amountPaid: number;
  balance: number;
  status: 'paid' | 'partial' | 'unpaid';
  hasHold: boolean;
  paymentPlanId?: string;
  courseIds?: string[]; // IDs of enrolled courses
  courseFeeBreakdown?: Array<{
    courseId: string;
    courseCode: string;
    courseName: string;
    fee: number;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

export interface Transaction {
  id: string;
  transactionNumber: string; // OR-2025-00123
  studentId: string;
  studentName: string;
  studentNumber: string;
  amount: number;
  paymentMethod: 'cash' | 'check' | 'online' | 'bank_transfer' | 'gcash' | 'paymaya';
  referenceNumber?: string;
  purpose: string;
  processedBy: string; // userId
  processedByName: string;
  isRefund: boolean;
  createdAt: Date;
}

export interface PaymentPlan {
  id: string;
  studentId: string;
  studentAccountId: string;
  totalAmount: number;
  installments: {
    installmentNumber: number;
    amount: number;
    dueDate: Date;
    isPaid: boolean;
    paidDate?: Date;
    transactionId?: string;
  }[];
  status: 'active' | 'completed' | 'defaulted';
  createdAt: Date;
  createdBy: string;
}

export interface Budget {
  id: string;
  department: string;
  departmentId?: string;
  academicYear: string;
  semester: string;
  allocatedAmount: number;
  spentAmount: number;
  remainingAmount: number;
  categories: {
    [category: string]: {
      allocated: number;
      spent: number;
    };
  };
  createdAt: Date;
  updatedAt: Date;
}

// Attendance System Types
export interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentNumber: string;
  rfidTag: string;
  scheduleId: string;
  courseId: string;
  courseName: string;
  courseCode: string;
  teacherId: string;
  teacherName: string;
  classStartTime: string; // e.g., "08:00"
  scanTime: Date; // Actual time the RFID was scanned
  status: 'present' | 'late' | 'absent';
  minutesLate?: number;
  date: Date; // Date of the class session
  academicYear: string;
  semester: string;
  room: string;
  createdAt: Date;
}

export interface ClassSession {
  id: string;
  scheduleId: string;
  courseId: string;
  courseName: string;
  courseCode: string;
  teacherId: string;
  teacherName: string;
  date: Date;
  startTime: string;
  endTime: string;
  room: string;
  expectedStudents: string[]; // Array of student IDs enrolled in the class
  presentStudents: string[]; // Array of student IDs who attended
  lateStudents: string[]; // Array of student IDs who were late
  absentStudents: string[]; // Array of student IDs who were absent
  academicYear: string;
  semester: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AttendanceScanner {
  id: string;
  room: string;
  location: string;
  status: 'active' | 'inactive' | 'maintenance';
  lastScan?: Date;
  activeScheduleId?: string; // Currently active schedule for this scanner
  createdAt: Date;
  updatedAt: Date;
}

export interface Notification {
  id: string;
  userId: string; // Recipient user ID (student, parent, or teacher)
  type: 'attendance' | 'announcement' | 'grade' | 'payment' | 'general';
  title: string;
  message: string;
  // Common fields
  relatedStudentId?: string; // For parent notifications
  relatedStudentName?: string;
  relatedCourseId?: string;
  relatedCourseName?: string;
  // Attendance-specific fields
  attendanceStatus?: 'present' | 'late' | 'absent';
  scanTime?: Date;
  // Grade-specific fields
  grade?: number; // Final grade
  letterGrade?: string;
  gradingPeriod?: string;
  // Payment-specific fields
  paymentAmount?: number;
  balance?: number;
  transactionNumber?: string;
  // General fields
  read: boolean;
  createdAt: Date;
  updatedAt: Date;
}