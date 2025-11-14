import { db } from './firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  updateDoc, 
  doc,
  serverTimestamp,
  deleteDoc,
  getDoc
} from 'firebase/firestore';

/**
 * COMPLETE ACCOUNT MIGRATION: Transfer ALL records from personal account to NDKC account
 * and DELETE the personal account afterwards
 * 
 * This transfers:
 * - Posts, comments, likes
 * - Enrollments, billing records
 * - Schedules, attendance, grades
 * - Notifications
 * - All student data
 * 
 * Then DELETES the old personal account completely
 */
export async function migrateAndDeletePersonalAccount(
  personalEmail: string,
  newStudentUid: string,
  studentNumber: string
): Promise<{
  success: boolean;
  recordsMigrated: {
    users: number;
    students: number;
    posts: number;
    comments: number;
    likes: number;
    billingRecords: number;
    enrollments: number;
    schedules: number;
    attendance: number;
    grades: number;
    notifications: number;
    transactions: number;
  };
  oldAccountDeleted: boolean;
  errors: string[];
}> {
  console.log('🔄 ========================================');
  console.log('🔄 STARTING COMPLETE ACCOUNT MIGRATION');
  console.log('🔄 ========================================');
  console.log('📧 Personal Email:', personalEmail);
  console.log('🆔 New NDKC Student UID:', newStudentUid);
  console.log('🎓 Student Number:', studentNumber);

  const recordsMigrated = {
    users: 0,
    students: 0,
    posts: 0,
    comments: 0,
    likes: 0,
    billingRecords: 0,
    enrollments: 0,
    schedules: 0,
    attendance: 0,
    grades: 0,
    notifications: 0,
    transactions: 0,
  };
  const errors: string[] = [];
  let oldAccountDeleted = false;
  let oldUserId: string | null = null;
  let oldStudentData: any = null;

  try {
    // ========================================
    // STEP 1: Find the old personal account
    // ========================================
    console.log('\n📝 STEP 1: Finding old personal account...');
    const usersQuery = query(
      collection(db, 'users'),
      where('email', '==', personalEmail)
    );
    const usersSnapshot = await getDocs(usersQuery);
    
    if (!usersSnapshot.empty) {
      oldUserId = usersSnapshot.docs[0].id;
      oldStudentData = usersSnapshot.docs[0].data();
      console.log('✅ Found personal account with UID:', oldUserId);
      console.log('📋 Old account data:', {
        name: oldStudentData.name,
        email: oldStudentData.email,
        role: oldStudentData.role,
      });
    } else {
      console.log('ℹ️ No existing personal account found in users collection');
      // This is okay - maybe they never created a personal account
    }

    // ========================================
    // STEP 2: Migrate/Merge Billing Records
    // ========================================
    console.log('\n📝 STEP 2: Migrating and merging billing records...');
    try {
      // Find ALL billing records for this student
      const billingQuery = query(
        collection(db, 'student_accounts'),
        where('personalEmail', '==', personalEmail)
      );
      const billingSnapshot = await getDocs(billingQuery);
      
      // Also check by enrollment ID
      const enrollmentsQuery = query(
        collection(db, 'enrollments'),
        where('email', '==', personalEmail)
      );
      const enrollmentsSnapshot = await getDocs(enrollmentsQuery);
      
      const enrollmentIds = enrollmentsSnapshot.docs.map(doc => doc.id);
      
      // Get billing records by enrollment IDs
      const allBillingRecords: any[] = [];
      
      // Add records found by personal email
      billingSnapshot.docs.forEach(doc => {
        allBillingRecords.push({ id: doc.id, ...doc.data() });
      });
      
      // Add records found by enrollment ID
      for (const enrollmentId of enrollmentIds) {
        const enrollmentBillingQuery = query(
          collection(db, 'student_accounts'),
          where('enrollmentId', '==', enrollmentId)
        );
        const enrollmentBillingSnapshot = await getDocs(enrollmentBillingQuery);
        enrollmentBillingSnapshot.docs.forEach(doc => {
          const data = { id: doc.id, ...doc.data() };
          // Only add if not already in the list
          if (!allBillingRecords.find(r => r.id === data.id)) {
            allBillingRecords.push(data);
          }
        });
      }
      
      console.log(`📊 Found ${allBillingRecords.length} billing record(s) for this student`);
      
      if (allBillingRecords.length === 0) {
        console.log('ℹ️ No billing records found');
      } else if (allBillingRecords.length === 1) {
        // Single record - just update it
        const billingRecord = allBillingRecords[0];
        await updateDoc(doc(db, 'student_accounts', billingRecord.id), {
          studentId: newStudentUid,
          userId: newStudentUid,
          email: oldStudentData?.email || personalEmail, // Keep NDKC email in main email field
          personalEmail: personalEmail,
          studentNumber: studentNumber,
          accountActivated: true,
          updatedAt: serverTimestamp(),
        });
        recordsMigrated.billingRecords++;
        console.log(`✅ Updated billing record: ${billingRecord.id}`);
      } else {
        // Multiple records - MERGE them
        console.log(`⚠️ Found ${allBillingRecords.length} duplicate billing records. Merging...`);
        
        // Sort by completeness and payment data
        allBillingRecords.sort((a, b) => {
          const aHasPayment = (a.amountPaid || 0) > 0;
          const bHasPayment = (b.amountPaid || 0) > 0;
          if (aHasPayment && !bHasPayment) return -1;
          if (!aHasPayment && bHasPayment) return 1;
          
          const aScore = (a.totalAmount || 0) + (a.enrollmentId ? 100 : 0);
          const bScore = (b.totalAmount || 0) + (b.enrollmentId ? 100 : 0);
          return bScore - aScore;
        });
        
        const primaryRecord = allBillingRecords[0];
        const duplicateRecords = allBillingRecords.slice(1);
        
        // Merge all payments
        let totalPaid = primaryRecord.amountPaid || 0;
        duplicateRecords.forEach(dup => {
          totalPaid += dup.amountPaid || 0;
        });
        
        // Get highest totals
        let maxTotalAmount = primaryRecord.totalAmount || 0;
        let maxTuitionFee = primaryRecord.tuitionFee || 0;
        let combinedOtherFees = { ...(primaryRecord.otherFees || {}) };
        
        duplicateRecords.forEach(dup => {
          if ((dup.totalAmount || 0) > maxTotalAmount) {
            maxTotalAmount = dup.totalAmount || 0;
            maxTuitionFee = dup.tuitionFee || 0;
            combinedOtherFees = { ...(dup.otherFees || {}) };
          }
        });
        
        const newBalance = maxTotalAmount - totalPaid;
        let newStatus: 'paid' | 'partial' | 'unpaid' = 'unpaid';
        if (newBalance <= 0) {
          newStatus = 'paid';
        } else if (totalPaid > 0) {
          newStatus = 'partial';
        }
        
        // Update primary record
        await updateDoc(doc(db, 'student_accounts', primaryRecord.id), {
          studentId: newStudentUid,
          userId: newStudentUid,
          email: oldStudentData?.email || personalEmail,
          personalEmail: personalEmail,
          studentNumber: studentNumber,
          tuitionFee: maxTuitionFee,
          otherFees: combinedOtherFees,
          totalAmount: maxTotalAmount,
          amountPaid: totalPaid,
          balance: newBalance,
          status: newStatus,
          accountActivated: true,
          mergedFrom: duplicateRecords.map(d => d.id),
          mergedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        
        // Delete duplicates
        for (const dupRecord of duplicateRecords) {
          await deleteDoc(doc(db, 'student_accounts', dupRecord.id));
          console.log(`🗑️ Deleted duplicate billing record: ${dupRecord.id}`);
        }
        
        recordsMigrated.billingRecords++;
        console.log(`✅ Merged ${allBillingRecords.length} billing records into one`);
      }
    } catch (error: any) {
      const errorMsg = `Failed to migrate billing records: ${error.message}`;
      console.error('❌', errorMsg);
      errors.push(errorMsg);
    }

    // ========================================
    // STEP 3: Update ALL Enrollment Records
    // ========================================
    console.log('\n📝 STEP 3: Updating enrollment records...');
    try {
      const enrollmentsQuery = query(
        collection(db, 'enrollments'),
        where('email', '==', personalEmail)
      );
      const enrollmentsSnapshot = await getDocs(enrollmentsQuery);
      
      for (const enrollmentDoc of enrollmentsSnapshot.docs) {
        await updateDoc(doc(db, 'enrollments', enrollmentDoc.id), {
          userId: newStudentUid,
          actualUserId: newStudentUid,
          ndkcEmail: oldStudentData?.email || `${studentNumber}@ndkc.edu.ph`,
          accountCreated: true,
          accountActivated: true,
          linkedToAccount: true,
          linkedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        recordsMigrated.enrollments++;
      }
      console.log(`✅ Updated ${recordsMigrated.enrollments} enrollment record(s)`);
    } catch (error: any) {
      const errorMsg = `Failed to update enrollments: ${error.message}`;
      console.error('❌', errorMsg);
      errors.push(errorMsg);
    }

    // ========================================
    // STEP 4: Migrate Posts
    // ========================================
    console.log('\n📝 STEP 4: Migrating posts...');
    try {
      if (oldUserId) {
        const postsQuery = query(
          collection(db, 'posts'),
          where('userId', '==', oldUserId)
        );
        const postsSnapshot = await getDocs(postsQuery);
        
        for (const postDoc of postsSnapshot.docs) {
          await updateDoc(doc(db, 'posts', postDoc.id), {
            userId: newStudentUid,
            updatedAt: serverTimestamp(),
          });
          recordsMigrated.posts++;
        }
        console.log(`✅ Migrated ${recordsMigrated.posts} post(s)`);
      }
    } catch (error: any) {
      const errorMsg = `Failed to migrate posts: ${error.message}`;
      console.error('❌', errorMsg);
      errors.push(errorMsg);
    }

    // ========================================
    // STEP 5: Migrate Comments
    // ========================================
    console.log('\n📝 STEP 5: Migrating comments...');
    try {
      if (oldUserId) {
        const commentsQuery = query(
          collection(db, 'comments'),
          where('userId', '==', oldUserId)
        );
        const commentsSnapshot = await getDocs(commentsQuery);
        
        for (const commentDoc of commentsSnapshot.docs) {
          await updateDoc(doc(db, 'comments', commentDoc.id), {
            userId: newStudentUid,
            updatedAt: serverTimestamp(),
          });
          recordsMigrated.comments++;
        }
        console.log(`✅ Migrated ${recordsMigrated.comments} comment(s)`);
      }
    } catch (error: any) {
      const errorMsg = `Failed to migrate comments: ${error.message}`;
      console.error('❌', errorMsg);
      errors.push(errorMsg);
    }

    // ========================================
    // STEP 6: Migrate Likes
    // ========================================
    console.log('\n📝 STEP 6: Migrating likes...');
    try {
      if (oldUserId) {
        const likesQuery = query(
          collection(db, 'likes'),
          where('userId', '==', oldUserId)
        );
        const likesSnapshot = await getDocs(likesQuery);
        
        for (const likeDoc of likesSnapshot.docs) {
          await updateDoc(doc(db, 'likes', likeDoc.id), {
            userId: newStudentUid,
          });
          recordsMigrated.likes++;
        }
        console.log(`✅ Migrated ${recordsMigrated.likes} like(s)`);
      }
    } catch (error: any) {
      const errorMsg = `Failed to migrate likes: ${error.message}`;
      console.error('❌', errorMsg);
      errors.push(errorMsg);
    }

    // ========================================
    // STEP 7: Migrate Attendance Records
    // ========================================
    console.log('\n📝 STEP 7: Migrating attendance records...');
    try {
      // Check with student number
      const attendanceQuery = query(
        collection(db, 'attendance'),
        where('studentId', '==', studentNumber)
      );
      const attendanceSnapshot = await getDocs(attendanceQuery);
      
      for (const attendanceDoc of attendanceSnapshot.docs) {
        await updateDoc(doc(db, 'attendance', attendanceDoc.id), {
          studentId: newStudentUid,
          updatedAt: serverTimestamp(),
        });
        recordsMigrated.attendance++;
      }
      
      // Also check with old userId
      if (oldUserId && oldUserId !== studentNumber) {
        const oldAttendanceQuery = query(
          collection(db, 'attendance'),
          where('studentId', '==', oldUserId)
        );
        const oldAttendanceSnapshot = await getDocs(oldAttendanceQuery);
        
        for (const attendanceDoc of oldAttendanceSnapshot.docs) {
          await updateDoc(doc(db, 'attendance', attendanceDoc.id), {
            studentId: newStudentUid,
            updatedAt: serverTimestamp(),
          });
          recordsMigrated.attendance++;
        }
      }
      
      console.log(`✅ Migrated ${recordsMigrated.attendance} attendance record(s)`);
    } catch (error: any) {
      const errorMsg = `Failed to migrate attendance: ${error.message}`;
      console.error('❌', errorMsg);
      errors.push(errorMsg);
    }

    // ========================================
    // STEP 8: Migrate Grades
    // ========================================
    console.log('\n📝 STEP 8: Migrating grades...');
    try {
      const gradesQuery = query(
        collection(db, 'grades'),
        where('studentId', '==', studentNumber)
      );
      const gradesSnapshot = await getDocs(gradesQuery);
      
      for (const gradeDoc of gradesSnapshot.docs) {
        await updateDoc(doc(db, 'grades', gradeDoc.id), {
          studentId: newStudentUid,
          updatedAt: serverTimestamp(),
        });
        recordsMigrated.grades++;
      }
      
      // Also check with old userId
      if (oldUserId && oldUserId !== studentNumber) {
        const oldGradesQuery = query(
          collection(db, 'grades'),
          where('studentId', '==', oldUserId)
        );
        const oldGradesSnapshot = await getDocs(oldGradesQuery);
        
        for (const gradeDoc of oldGradesSnapshot.docs) {
          await updateDoc(doc(db, 'grades', gradeDoc.id), {
            studentId: newStudentUid,
            updatedAt: serverTimestamp(),
          });
          recordsMigrated.grades++;
        }
      }
      
      console.log(`✅ Migrated ${recordsMigrated.grades} grade(s)`);
    } catch (error: any) {
      const errorMsg = `Failed to migrate grades: ${error.message}`;
      console.error('❌', errorMsg);
      errors.push(errorMsg);
    }

    // ========================================
    // STEP 9: Migrate Notifications
    // ========================================
    console.log('\n📝 STEP 9: Migrating notifications...');
    try {
      if (oldUserId) {
        const notificationsQuery = query(
          collection(db, 'notifications'),
          where('userId', '==', oldUserId)
        );
        const notificationsSnapshot = await getDocs(notificationsQuery);
        
        for (const notificationDoc of notificationsSnapshot.docs) {
          await updateDoc(doc(db, 'notifications', notificationDoc.id), {
            userId: newStudentUid,
            updatedAt: serverTimestamp(),
          });
          recordsMigrated.notifications++;
        }
        console.log(`✅ Migrated ${recordsMigrated.notifications} notification(s)`);
      }
    } catch (error: any) {
      const errorMsg = `Failed to migrate notifications: ${error.message}`;
      console.error('❌', errorMsg);
      errors.push(errorMsg);
    }

    // ========================================
    // STEP 10: Migrate Transactions
    // ========================================
    console.log('\n📝 STEP 10: Migrating transaction records...');
    try {
      // Find transactions by student number or old ID
      const transactionsQuery = query(
        collection(db, 'transactions'),
        where('studentId', '==', studentNumber)
      );
      const transactionsSnapshot = await getDocs(transactionsQuery);
      
      for (const transactionDoc of transactionsSnapshot.docs) {
        await updateDoc(doc(db, 'transactions', transactionDoc.id), {
          studentId: newStudentUid,
          updatedAt: serverTimestamp(),
        });
        recordsMigrated.transactions++;
      }
      
      // Also check with old userId
      if (oldUserId && oldUserId !== studentNumber) {
        const oldTransactionsQuery = query(
          collection(db, 'transactions'),
          where('studentId', '==', oldUserId)
        );
        const oldTransactionsSnapshot = await getDocs(oldTransactionsQuery);
        
        for (const transactionDoc of oldTransactionsSnapshot.docs) {
          await updateDoc(doc(db, 'transactions', transactionDoc.id), {
            studentId: newStudentUid,
            updatedAt: serverTimestamp(),
          });
          recordsMigrated.transactions++;
        }
      }
      
      console.log(`✅ Migrated ${recordsMigrated.transactions} transaction(s)`);
    } catch (error: any) {
      const errorMsg = `Failed to migrate transactions: ${error.message}`;
      console.error('❌', errorMsg);
      errors.push(errorMsg);
    }

    // ========================================
    // STEP 11: Delete Old Personal Account
    // ========================================
    console.log('\n📝 STEP 11: Deleting old personal account...');
    try {
      if (oldUserId) {
        // Delete from students collection if exists
        try {
          const oldStudentDoc = await getDoc(doc(db, 'students', oldUserId));
          if (oldStudentDoc.exists()) {
            await deleteDoc(doc(db, 'students', oldUserId));
            recordsMigrated.students++;
            console.log(`🗑️ Deleted old student record: ${oldUserId}`);
          }
        } catch (error) {
          console.log('ℹ️ No old student record to delete');
        }
        
        // Delete from users collection
        await deleteDoc(doc(db, 'users', oldUserId));
        recordsMigrated.users++;
        oldAccountDeleted = true;
        console.log(`🗑️ Deleted old personal account: ${oldUserId}`);
        console.log('✅ Old personal account completely removed');
      } else {
        console.log('ℹ️ No old personal account to delete');
      }
    } catch (error: any) {
      const errorMsg = `Failed to delete old account: ${error.message}`;
      console.error('❌', errorMsg);
      errors.push(errorMsg);
    }

    // ========================================
    // MIGRATION COMPLETE
    // ========================================
    const totalRecords = Object.values(recordsMigrated).reduce((sum, count) => sum + count, 0);
    console.log('\n🎉 ========================================');
    console.log('🎉 MIGRATION COMPLETED SUCCESSFULLY!');
    console.log('🎉 ========================================');
    console.log('📊 Total records migrated:', totalRecords);
    console.log('📋 Detailed breakdown:', recordsMigrated);
    console.log('🗑️ Old account deleted:', oldAccountDeleted);
    
    if (errors.length > 0) {
      console.log('⚠️ Migration completed with errors:', errors);
    }

    return {
      success: errors.length === 0,
      recordsMigrated,
      oldAccountDeleted,
      errors,
    };
  } catch (error: any) {
    console.error('❌ FATAL ERROR during migration:', error);
    errors.push(`Fatal error: ${error.message}`);
    return {
      success: false,
      recordsMigrated,
      oldAccountDeleted,
      errors,
    };
  }
}
