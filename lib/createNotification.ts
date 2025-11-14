import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { db } from './firebase';
import { Notification } from './types';

/**
 * ========================================
 * NOTIFICATION SYSTEM - HELPER FUNCTIONS
 * ========================================
 * 
 * This file provides easy-to-use functions to create notifications
 * throughout your SchoolConnect application.
 * 
 * USAGE EXAMPLE:
 * ```typescript
 * import { createPaymentNotification } from './lib/createNotification';
 * 
 * // After processing a payment
 * await createPaymentNotification(studentId, 5000, 15000);
 * ```
 * 
 * The notification bell in DashboardLayout will automatically show
 * the notification with a badge count. No index required!
 * ========================================
 */

/**
 * Helper function to create a notification
 * @param userId - The ID of the user who will receive the notification
 * @param type - Type of notification
 * @param title - Notification title
 * @param message - Notification message
 * @param options - Optional additional data
 */
export async function createNotification(
  userId: string,
  type: Notification['type'],
  title: string,
  message: string,
  options?: {
    relatedStudentId?: string;
    relatedStudentName?: string;
    relatedCourseId?: string;
    relatedCourseName?: string;
    attendanceStatus?: 'present' | 'late' | 'absent';
    scanTime?: Date;
    grade?: number;
    letterGrade?: string;
    gradingPeriod?: string;
    paymentAmount?: number;
    balance?: number;
    transactionNumber?: string;
  }
): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), {
      userId,
      type,
      title,
      message,
      relatedStudentId: options?.relatedStudentId || null,
      relatedStudentName: options?.relatedStudentName || null,
      relatedCourseId: options?.relatedCourseId || null,
      relatedCourseName: options?.relatedCourseName || null,
      attendanceStatus: options?.attendanceStatus || null,
      scanTime: options?.scanTime ? Timestamp.fromDate(options.scanTime) : null,
      grade: options?.grade || null,
      letterGrade: options?.letterGrade || null,
      gradingPeriod: options?.gradingPeriod || null,
      paymentAmount: options?.paymentAmount || null,
      balance: options?.balance || null,
      transactionNumber: options?.transactionNumber || null,
      read: false,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
}

/**
 * Create a payment notification
 * @param userId - The user ID (student or parent)
 * @param amount - Amount paid
 * @param balance - Remaining balance after payment
 * @param studentName - Student name (for parent notifications)
 * @param transactionNumber - Optional transaction/receipt number
 */
export async function createPaymentNotification(
  userId: string,
  amount: number,
  balance: number,
  studentName?: string,
  transactionNumber?: string
): Promise<void> {
  const isStudent = !studentName;
  
  const title = isStudent ? '💳 Payment Received' : '💳 New Payment';
  const message = isStudent 
    ? `Your payment of ₱${amount.toLocaleString()} has been received. ${balance === 0 ? 'Account fully paid! ✅' : `Remaining balance: ₱${balance.toLocaleString()}`}`
    : `${studentName} paid ₱${amount.toLocaleString()}. ${balance === 0 ? 'Account fully paid! ✅' : `New balance: ₱${balance.toLocaleString()}`}`;
  
  await createNotification(
    userId,
    'payment',
    title,
    message,
    {
      paymentAmount: amount,
      balance: balance,
      transactionNumber: transactionNumber,
      relatedStudentName: studentName,
    }
  );
}

/**
 * Create a grade notification
 * @param userId - The student's user ID (not student document ID)
 * @param courseName - Name of the course
 * @param courseId - ID of the course/classroom
 * @param letterGrade - Letter grade (A, B, C, etc.)
 * @param finalGrade - Numeric grade
 * @param gradingPeriod - Grading period (Midterm, Final, etc.)
 */
export async function createGradeNotification(
  userId: string,
  courseName: string,
  courseId: string,
  letterGrade: string,
  finalGrade: number,
  gradingPeriod: string
): Promise<void> {
  await createNotification(
    userId,
    'grade',
    '📊 New Grade Posted',
    `Your ${gradingPeriod} grade for ${courseName} is ${letterGrade} (${finalGrade.toFixed(2)})`,
    {
      relatedCourseId: courseId,
      relatedCourseName: courseName,
      grade: finalGrade,
      letterGrade: letterGrade,
      gradingPeriod: gradingPeriod,
    }
  );
}

/**
 * Create an attendance notification
 */
export async function createAttendanceNotification(
  studentId: string,
  courseName: string,
  courseId: string,
  status: 'present' | 'late' | 'absent',
  scanTime?: Date
): Promise<void> {
  const titles = {
    present: 'Attendance Marked',
    late: 'Late Arrival',
    absent: 'Absence Recorded'
  };
  
  const messages = {
    present: `Your attendance for ${courseName} has been marked as present.`,
    late: `You arrived late for ${courseName}. Please try to be on time.`,
    absent: `You were marked absent for ${courseName}.`
  };
  
  await createNotification(
    studentId,
    'attendance',
    titles[status],
    messages[status],
    {
      relatedCourseId: courseId,
      relatedCourseName: courseName,
      attendanceStatus: status,
      scanTime: scanTime,
    }
  );
}

/**
 * Create an announcement notification
 */
export async function createAnnouncementNotification(
  userId: string,
  title: string,
  content: string
): Promise<void> {
  await createNotification(
    userId,
    'announcement',
    title,
    content.length > 150 ? content.substring(0, 147) + '...' : content
  );
}

/**
 * Create a general notification
 */
export async function createGeneralNotification(
  userId: string,
  title: string,
  message: string
): Promise<void> {
  await createNotification(userId, 'general', title, message);
}

/**
 * Create an enrollment notification
 */
export async function createEnrollmentNotification(
  userId: string,
  status: 'pending' | 'approved' | 'rejected',
  programName: string
): Promise<void> {
  const titles = {
    pending: 'Enrollment Submitted',
    approved: 'Enrollment Approved',
    rejected: 'Enrollment Rejected'
  };
  
  const messages = {
    pending: `Your enrollment request for ${programName} has been submitted and is awaiting approval.`,
    approved: `Congratulations! Your enrollment for ${programName} has been approved.`,
    rejected: `Your enrollment request for ${programName} has been rejected. Please contact the registrar.`
  };
  
  await createNotification(
    userId,
    'general',
    titles[status],
    messages[status]
  );
}

/**
 * Create a parent link notification
 */
export async function createParentLinkNotification(
  parentId: string,
  studentName: string,
  approved: boolean
): Promise<void> {
  await createNotification(
    parentId,
    'general',
    approved ? 'Child Account Linked' : 'Link Request Submitted',
    approved 
      ? `You are now linked to ${studentName}'s account. You can view their grades, attendance, and payments.`
      : `Your request to link with ${studentName} has been submitted and is awaiting approval.`
  );
}

/**
 * Create account activation notification
 */
export async function createAccountActivationNotification(
  userId: string,
  studentNumber: string
): Promise<void> {
  await createNotification(
    userId,
    'general',
    'Account Activated',
    `Your student account has been activated! Your student number is ${studentNumber}. You can now access all features.`
  );
}