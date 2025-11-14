import { collection, addDoc, Timestamp, getDocs, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { Notification } from './types';

/**
 * Send attendance notification to parents and teacher
 */
export async function sendAttendanceNotification(params: {
  studentId: string;
  studentName: string;
  teacherId: string;
  teacherName: string;
  courseName: string;
  courseCode: string;
  status: 'present' | 'late' | 'absent';
  scanTime: Date;
  minutesLate?: number;
}) {
  const {
    studentId,
    studentName,
    teacherId,
    teacherName,
    courseName,
    courseCode,
    status,
    scanTime,
    minutesLate,
  } = params;

  const notifications: Array<Omit<Notification, 'id'>> = [];
  const statusEmojis = {
    present: '✅',
    late: '⚠️',
    absent: '❌',
  };

  const statusMessages = {
    present: 'has arrived on time',
    late: `is late by ${minutesLate || 0} minutes`,
    absent: `is marked absent (${minutesLate || 0}+ minutes late)`,
  };

  // 1. Get student's parent(s)
  try {
    const studentsRef = collection(db, 'students');
    const studentQuery = query(studentsRef, where('id', '==', studentId));
    const studentSnapshot = await getDocs(studentQuery);
    
    if (!studentSnapshot.empty) {
      const studentData = studentSnapshot.docs[0].data();
      const parentIds = studentData.parentIds || [];

      // Get parent user IDs
      for (const parentId of parentIds) {
        const parentsRef = collection(db, 'parents');
        const parentQuery = query(parentsRef, where('id', '==', parentId));
        const parentSnapshot = await getDocs(parentQuery);
        
        if (!parentSnapshot.empty) {
          const parentData = parentSnapshot.docs[0].data();
          
          notifications.push({
            userId: parentData.userId,
            type: 'attendance',
            title: `${statusEmojis[status]} Attendance Update`,
            message: `${studentName} ${statusMessages[status]} for ${courseCode} - ${courseName} at ${scanTime.toLocaleTimeString()}.`,
            relatedStudentId: studentId,
            relatedStudentName: studentName,
            relatedCourseName: `${courseCode} - ${courseName}`,
            attendanceStatus: status,
            scanTime,
            read: false,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
      }
    }
  } catch (error) {
    console.error('Error fetching parent info:', error);
  }

  // 2. Notify teacher
  try {
    const teachersRef = collection(db, 'teachers');
    const teacherQuery = query(teachersRef, where('id', '==', teacherId));
    const teacherSnapshot = await getDocs(teacherQuery);
    
    if (!teacherSnapshot.empty) {
      const teacherData = teacherSnapshot.docs[0].data();
      
      notifications.push({
        userId: teacherData.userId,
        type: 'attendance',
        title: `${statusEmojis[status]} Student Attendance`,
        message: `${studentName} ${statusMessages[status]} for your class ${courseCode} - ${courseName} at ${scanTime.toLocaleTimeString()}.`,
        relatedStudentId: studentId,
        relatedStudentName: studentName,
        relatedCourseName: `${courseCode} - ${courseName}`,
        attendanceStatus: status,
        scanTime,
        read: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  } catch (error) {
    console.error('Error fetching teacher info:', error);
  }

  // 3. Save all notifications to Firestore
  try {
    const notificationsRef = collection(db, 'notifications');
    
    for (const notification of notifications) {
      await addDoc(notificationsRef, {
        ...notification,
        createdAt: Timestamp.fromDate(notification.createdAt),
        updatedAt: Timestamp.fromDate(notification.updatedAt),
        scanTime: notification.scanTime ? Timestamp.fromDate(notification.scanTime) : null,
      });
    }
    
    console.log(`✅ Sent ${notifications.length} notification(s) for ${studentName}'s attendance`);
  } catch (error) {
    console.error('Error sending notifications:', error);
    throw error;
  }
}

/**
 * Send general notification to specific user
 */
export async function sendNotification(
  userId: string,
  title: string,
  message: string,
  type: Notification['type'] = 'general'
) {
  try {
    const notificationsRef = collection(db, 'notifications');
    const notification: Omit<Notification, 'id'> = {
      userId,
      type,
      title,
      message,
      read: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await addDoc(notificationsRef, {
      ...notification,
      createdAt: Timestamp.fromDate(notification.createdAt),
      updatedAt: Timestamp.fromDate(notification.updatedAt),
    });

    console.log(`✅ Sent notification to user ${userId}`);
  } catch (error) {
    console.error('Error sending notification:', error);
    throw error;
  }
}
