import { collection, query, where, getDocs, doc, updateDoc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { Course, StudentAccount, Schedule } from './types';

/**
 * Recalculate student fees based on their enrolled courses
 * This function is called when a student is added to or removed from a schedule
 */
export async function recalculateStudentFees(studentId: string): Promise<void> {
  try {
    console.log(`🔄 Recalculating fees for student: ${studentId}`);
    
    // 1. Get all schedules where this student is enrolled
    const schedulesQuery = query(
      collection(db, 'schedules'),
      where('studentIds', 'array-contains', studentId)
    );
    const schedulesSnapshot = await getDocs(schedulesQuery);
    
    if (schedulesSnapshot.empty) {
      console.log(`⚠️ No schedules found for student ${studentId}`);
      return;
    }

    const schedules = schedulesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Schedule[];

    console.log(`📚 Found ${schedules.length} schedules for student ${studentId}`);

    // 2. Get all unique course IDs from schedules
    const courseIds = [...new Set(schedules.map(s => s.courseId))];

    // 3. Fetch course details including fees
    const courseFees: { [courseId: string]: number } = {};
    const courseDetails: { [courseId: string]: Course } = {};
    
    for (const courseId of courseIds) {
      const courseDoc = await getDoc(doc(db, 'courses', courseId));
      if (courseDoc.exists()) {
        const courseData = courseDoc.data() as Course;
        courseFees[courseId] = courseData.fee || 0;
        courseDetails[courseId] = {
          id: courseDoc.id,
          ...courseData,
          createdAt: courseData.createdAt || new Date(),
          updatedAt: courseData.updatedAt || new Date(),
        } as Course;
      }
    }

    // 4. Calculate total course fees
    const totalCourseFees = Object.values(courseFees).reduce((sum, fee) => sum + fee, 0);
    
    console.log(`💰 Total course fees: ₱${totalCourseFees}`);

    // 5. Get the student's billing account
    const studentAccountsQuery = query(
      collection(db, 'student_accounts'),
      where('studentId', '==', studentId)
    );
    const accountSnapshot = await getDocs(studentAccountsQuery);

    if (accountSnapshot.empty) {
      console.log(`⚠️ No billing account found for student ${studentId}`);
      return;
    }

    // If multiple accounts exist (duplicates), use the first non-deleted one
    let accountDoc = accountSnapshot.docs[0];
    for (const doc of accountSnapshot.docs) {
      const data = doc.data();
      if (!data.deletedAt) {
        accountDoc = doc;
        break;
      }
    }
    
    const currentAccount = accountDoc.data() as StudentAccount;

    // 6. Update the student account with course fees
    // Keep the base tuition and other fees, add course fees
    const otherFeesWithCourses = {
      ...currentAccount.otherFees,
      'Course Fees': totalCourseFees,
    };

    const newTotalAmount = currentAccount.tuitionFee + 
      Object.values(otherFeesWithCourses).reduce((sum, fee) => sum + fee, 0);
    
    const newBalance = newTotalAmount - (currentAccount.amountPaid || 0);
    
    // Determine new status
    let newStatus: 'paid' | 'partial' | 'unpaid' = 'unpaid';
    if (newBalance <= 0) {
      newStatus = 'paid';
    } else if (currentAccount.amountPaid > 0) {
      newStatus = 'partial';
    }

    await updateDoc(doc(db, 'student_accounts', accountDoc.id), {
      otherFees: otherFeesWithCourses,
      totalAmount: newTotalAmount,
      balance: newBalance,
      status: newStatus,
      updatedAt: new Date(),
    });

    console.log(`✅ Updated billing for student ${studentId}:`, {
      courseFees: totalCourseFees,
      newTotalAmount,
      newBalance,
      newStatus,
    });

  } catch (error) {
    console.error(`❌ Error recalculating fees for student ${studentId}:`, error);
    throw error;
  }
}

/**
 * Batch recalculate fees for multiple students
 */
export async function recalculateMultipleStudentFees(studentIds: string[]): Promise<void> {
  console.log(`🔄 Recalculating fees for ${studentIds.length} students`);
  
  const results = await Promise.allSettled(
    studentIds.map(studentId => recalculateStudentFees(studentId))
  );

  const successful = results.filter(r => r.status === 'fulfilled').length;
  const failed = results.filter(r => r.status === 'rejected').length;

  console.log(`✅ Recalculation complete: ${successful} successful, ${failed} failed`);
}

/**
 * Get breakdown of fees for a student
 */
export async function getStudentFeeBreakdown(studentId: string): Promise<{
  baseFeesTotal: number;
  courseFeesTotal: number;
  courseFeesList: Array<{ courseCode: string; courseName: string; fee: number }>;
  grandTotal: number;
}> {
  try {
    // Get all schedules where this student is enrolled
    const schedulesQuery = query(
      collection(db, 'schedules'),
      where('studentIds', 'array-contains', studentId)
    );
    const schedulesSnapshot = await getDocs(schedulesQuery);
    
    const schedules = schedulesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Schedule[];

    // Get unique course IDs
    const courseIds = [...new Set(schedules.map(s => s.courseId))];

    // Fetch course details
    const courseFeesList: Array<{ courseCode: string; courseName: string; fee: number }> = [];
    let courseFeesTotal = 0;
    
    for (const courseId of courseIds) {
      const courseDoc = await getDoc(doc(db, 'courses', courseId));
      if (courseDoc.exists()) {
        const courseData = courseDoc.data() as Course;
        const fee = courseData.fee || 0;
        courseFeesList.push({
          courseCode: courseData.code,
          courseName: courseData.name,
          fee,
        });
        courseFeesTotal += fee;
      }
    }

    // Get student account for base fees
    const studentAccountsQuery = query(
      collection(db, 'student_accounts'),
      where('studentId', '==', studentId)
    );
    const accountSnapshot = await getDocs(studentAccountsQuery);

    let baseFeesTotal = 0;
    if (!accountSnapshot.empty) {
      const accountData = accountSnapshot.docs[0].data() as StudentAccount;
      baseFeesTotal = accountData.tuitionFee + 
        Object.entries(accountData.otherFees)
          .filter(([key]) => key !== 'Course Fees')
          .reduce((sum, [, value]) => sum + value, 0);
    }

    return {
      baseFeesTotal,
      courseFeesTotal,
      courseFeesList,
      grandTotal: baseFeesTotal + courseFeesTotal,
    };
  } catch (error) {
    console.error('Error getting student fee breakdown:', error);
    throw error;
  }
}

/**
 * Merge duplicate billing accounts for the same student
 * Keeps the first account and combines all fees, deletes duplicates
 */
export async function mergeDuplicateAccounts(): Promise<{
  studentsProcessed: number;
  accountsMerged: number;
  errors: Array<{ studentId: string; error: string }>;
}> {
  console.log('🔄 Checking for duplicate billing accounts...');
  
  try {
    const accountsSnapshot = await getDocs(collection(db, 'student_accounts'));
    const accountsByStudent = new Map<string, any[]>();
    
    // Group accounts by studentId
    accountsSnapshot.docs.forEach(doc => {
      const data = doc.data() as StudentAccount;
      if (data.studentId) {
        if (!accountsByStudent.has(data.studentId)) {
          accountsByStudent.set(data.studentId, []);
        }
        accountsByStudent.get(data.studentId)!.push({
          id: doc.id,
          ...data,
        });
      }
    });
    
    let studentsProcessed = 0;
    let accountsMerged = 0;
    const errors: Array<{ studentId: string; error: string }> = [];
    
    // Process students with multiple accounts
    for (const [studentId, accounts] of accountsByStudent.entries()) {
      if (accounts.length > 1) {
        studentsProcessed++;
        console.log(`🔗 Merging ${accounts.length} accounts for student ${studentId}`);
        
        try {
          // Sort by creation date, keep the oldest one as primary
          accounts.sort((a, b) => {
            const dateA = a.createdAt?.toDate?.() || a.createdAt || new Date(0);
            const dateB = b.createdAt?.toDate?.() || b.createdAt || new Date(0);
            return dateA.getTime() - dateB.getTime();
          });
          
          const primaryAccount = accounts[0];
          const duplicateAccounts = accounts.slice(1);
          
          // Combine all fees and payments
          let combinedTuitionFee = primaryAccount.tuitionFee || 0;
          let combinedOtherFees = { ...primaryAccount.otherFees };
          let combinedAmountPaid = primaryAccount.amountPaid || 0;
          
          // Merge data from duplicate accounts
          duplicateAccounts.forEach(dupAccount => {
            // If duplicate has higher tuition, use that (shouldn't happen but safety check)
            if (dupAccount.tuitionFee > combinedTuitionFee) {
              combinedTuitionFee = dupAccount.tuitionFee;
            }
            
            // Combine other fees (take max of each fee type)
            Object.entries(dupAccount.otherFees || {}).forEach(([feeName, amount]) => {
              if (!combinedOtherFees[feeName] || (amount as number) > combinedOtherFees[feeName]) {
                combinedOtherFees[feeName] = amount as number;
              }
            });
            
            // Sum up payments
            combinedAmountPaid += dupAccount.amountPaid || 0;
          });
          
          // Recalculate totals
          const newTotalAmount = combinedTuitionFee + 
            Object.values(combinedOtherFees).reduce((sum, fee) => sum + fee, 0);
          const newBalance = newTotalAmount - combinedAmountPaid;
          
          // Determine status
          let newStatus: 'paid' | 'partial' | 'unpaid' = 'unpaid';
          if (newBalance <= 0) {
            newStatus = 'paid';
          } else if (combinedAmountPaid > 0) {
            newStatus = 'partial';
          }
          
          // Update primary account with combined data
          await updateDoc(doc(db, 'student_accounts', primaryAccount.id), {
            tuitionFee: combinedTuitionFee,
            otherFees: combinedOtherFees,
            totalAmount: newTotalAmount,
            amountPaid: combinedAmountPaid,
            balance: newBalance,
            status: newStatus,
            updatedAt: new Date(),
          });
          
          // Delete duplicate accounts
          for (const dupAccount of duplicateAccounts) {
            await updateDoc(doc(db, 'student_accounts', dupAccount.id), {
              deletedAt: new Date(),
              mergedInto: primaryAccount.id,
            });
            // Mark for deletion
            console.log(`🗑️ Marked duplicate account ${dupAccount.id} for deletion`);
          }
          
          accountsMerged += duplicateAccounts.length;
          console.log(`✅ Merged ${duplicateAccounts.length} duplicate accounts for ${primaryAccount.studentName}`);
          
        } catch (error: any) {
          console.error(`❌ Error merging accounts for student ${studentId}:`, error);
          errors.push({
            studentId,
            error: error.message || 'Unknown error',
          });
        }
      }
    }
    
    console.log(`✅ Merge complete: ${studentsProcessed} students processed, ${accountsMerged} accounts merged`);
    
    return {
      studentsProcessed,
      accountsMerged,
      errors,
    };
  } catch (error) {
    console.error('❌ Fatal error during duplicate merge:', error);
    throw error;
  }
}

/**
 * Sync all student billing accounts with their enrolled courses
 * This function finds all students and recalculates their fees based on enrolled courses
 * Also creates billing accounts for enrolled students who don't have one
 */
export async function syncAllStudentBilling(): Promise<{
  total: number;
  successful: number;
  failed: number;
  accountsCreated: number;
  accountsMerged: number;
  errors: Array<{ studentId: string; error: string }>;
}> {
  console.log('🔄 Starting bulk sync of all student billing accounts...');
  
  try {
    // STEP 0: Merge any duplicate accounts first
    console.log('🔗 Step 0: Merging duplicate accounts...');
    const mergeResult = await mergeDuplicateAccounts();
    console.log(`✅ Merged ${mergeResult.accountsMerged} duplicate accounts`);
    
    // STEP 1: Create accounts for enrolled students without billing accounts
    console.log('📝 Step 1: Creating missing billing accounts...');
    const creationResult = await syncEnrolledStudentsWithoutAccounts();
    console.log(`✅ Created ${creationResult.created} new billing accounts`);

    // STEP 2: Get all student accounts (including newly created ones)
    const accountsSnapshot = await getDocs(collection(db, 'student_accounts'));
    const totalAccounts = accountsSnapshot.size;
    
    console.log(`📊 Step 2: Found ${totalAccounts} student accounts to sync`);
    
    // Extract all student IDs
    const studentIds = accountsSnapshot.docs.map(doc => {
      const data = doc.data() as StudentAccount;
      return data.studentId;
    }).filter(Boolean) as string[];

    console.log(`👥 Processing ${studentIds.length} student IDs`);

    // Recalculate fees for all students
    const results = await Promise.allSettled(
      studentIds.map(studentId => recalculateStudentFees(studentId))
    );

    // Analyze results
    const successful = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;
    const errors: Array<{ studentId: string; error: string }> = [];

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        errors.push({
          studentId: studentIds[index],
          error: result.reason?.message || 'Unknown error',
        });
      }
    });

    console.log(`✅ Sync complete: ${successful} successful, ${failed} failed`);
    console.log(`📊 Summary: ${mergeResult.accountsMerged} accounts merged, ${creationResult.created} accounts created, ${successful} accounts updated`);
    
    if (errors.length > 0) {
      console.error('❌ Errors encountered:', errors);
    }

    return {
      total: totalAccounts,
      successful,
      failed,
      accountsCreated: creationResult.created,
      accountsMerged: mergeResult.accountsMerged,
      errors,
    };
  } catch (error) {
    console.error('❌ Fatal error during bulk sync:', error);
    throw error;
  }
}

/**
 * Get all students who are enrolled in courses (have schedules)
 */
export async function getEnrolledStudents(): Promise<string[]> {
  try {
    const schedulesSnapshot = await getDocs(collection(db, 'schedules'));
    const allStudentIds = new Set<string>();
    
    schedulesSnapshot.docs.forEach(doc => {
      const scheduleData = doc.data() as Schedule;
      if (scheduleData.studentIds && Array.isArray(scheduleData.studentIds)) {
        scheduleData.studentIds.forEach(id => allStudentIds.add(id));
      }
    });

    return Array.from(allStudentIds);
  } catch (error) {
    console.error('Error getting enrolled students:', error);
    throw error;
  }
}

/**
 * Create a billing account for a student who doesn't have one
 * This is useful when students are assigned to courses before billing accounts are created
 */
export async function createBillingAccountForStudent(studentId: string): Promise<void> {
  try {
    console.log(`💳 Creating billing account for student: ${studentId}`);
    
    // Check if account already exists (excluding deleted accounts)
    const existingAccountQuery = query(
      collection(db, 'student_accounts'),
      where('studentId', '==', studentId)
    );
    const existingAccountSnapshot = await getDocs(existingAccountQuery);
    
    // Check if any non-deleted account exists
    const hasActiveAccount = existingAccountSnapshot.docs.some(doc => !doc.data().deletedAt);
    
    if (hasActiveAccount) {
      console.log(`ℹ️ Active billing account already exists for student ${studentId}`);
      return;
    }

    // Get student details
    const studentDoc = await getDoc(doc(db, 'users', studentId));
    if (!studentDoc.exists()) {
      console.warn(`⚠️ Student ${studentId} not found in users collection - skipping billing account creation`);
      console.warn(`   This student ID exists in schedules but the user account may have been deleted.`);
      console.warn(`   To fix: Remove this student from schedules or restore the user account.`);
      return; // Skip instead of throwing error
    }

    const studentData = studentDoc.data();
    const studentName = studentData.name || studentData.fullName || 'Unknown Student';
    const studentNumber = studentData.studentNumber || studentData.studentId || `STU-${studentId.substring(0, 8)}`;
    const program = studentData.program || 'General';
    const yearLevel = studentData.yearLevel || studentData.gradeLevel || '1st Year';

    // Get program-based fees from fee_structures collection
    // Note: Fee structures are stored by program only, not by year level
    const feeStructureDoc = await getDoc(doc(db, 'fee_structures', program));

    let tuitionFee = 0;
    let otherFees: { [key: string]: number } = {};

    if (feeStructureDoc.exists()) {
      // Use configured fee structure from Business Office
      const feeStructure = feeStructureDoc.data();
      tuitionFee = feeStructure.tuitionFee || 0;
      
      // Convert miscellaneousFees array to otherFees object
      if (feeStructure.miscellaneousFees && Array.isArray(feeStructure.miscellaneousFees)) {
        feeStructure.miscellaneousFees.forEach((fee: { name: string; amount: number }) => {
          otherFees[fee.name] = fee.amount;
        });
      }
      
      console.log(`✅ Using configured fee structure for ${program}`);
      console.log(`   Tuition: ₱${tuitionFee.toLocaleString()}`);
      console.log(`   Misc Fees:`, otherFees);
    } else {
      // No fee structure found - this should not happen if Business Office set it up
      console.warn(`⚠️ No fee structure found in database for program: ${program}`);
      console.warn(`   Please configure fee structure in Business Office > Fee Structure Management`);
      
      // Use minimal default to allow account creation
      tuitionFee = 0;
      otherFees = {};
    }

    // Calculate course fees
    const schedulesQuery = query(
      collection(db, 'schedules'),
      where('studentIds', 'array-contains', studentId)
    );
    const schedulesSnapshot = await getDocs(schedulesQuery);
    
    let totalCourseFees = 0;
    if (!schedulesSnapshot.empty) {
      const schedules = schedulesSnapshot.docs.map(doc => doc.data() as Schedule);
      const courseIds = [...new Set(schedules.map(s => s.courseId))];
      
      for (const courseId of courseIds) {
        const courseDoc = await getDoc(doc(db, 'courses', courseId));
        if (courseDoc.exists()) {
          const courseData = courseDoc.data() as Course;
          totalCourseFees += courseData.fee || 0;
        }
      }
    }

    // Add course fees to other fees
    if (totalCourseFees > 0) {
      otherFees['Course Fees'] = totalCourseFees;
    }

    // Calculate total
    const totalAmount = tuitionFee + Object.values(otherFees).reduce((sum, fee) => sum + fee, 0);

    // Create the billing account
    const accountRef = doc(collection(db, 'student_accounts'));
    await setDoc(accountRef, {
      studentId,
      studentName,
      studentNumber,
      program,
      yearLevel,
      academicYear: studentData.academicYear || '2024-2025',
      semester: studentData.semester || '1st Semester',
      tuitionFee,
      otherFees,
      totalAmount,
      amountPaid: 0,
      balance: totalAmount,
      status: 'unpaid',
      hasHold: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    console.log(`✅ Created billing account for ${studentName} (${studentId}):`, {
      tuitionFee,
      courseFees: totalCourseFees,
      totalAmount,
    });

  } catch (error) {
    console.error(`❌ Error creating billing account for student ${studentId}:`, error);
    throw error;
  }
}

/**
 * Sync billing for students with courses but no billing accounts
 * This ensures all enrolled students have billing accounts and can make payments to unlock schedules
 */
export async function syncEnrolledStudentsWithoutAccounts(): Promise<{
  total: number;
  created: number;
  failed: number;
  errors: Array<{ studentId: string; error: string }>;
}> {
  console.log('🔄 Syncing enrolled students without billing accounts...');
  
  try {
    // Get all students with schedules
    const enrolledStudents = await getEnrolledStudents();
    console.log(`📚 Found ${enrolledStudents.length} enrolled students`);

    // Get all existing billing accounts
    const accountsSnapshot = await getDocs(collection(db, 'student_accounts'));
    const studentsWithAccounts = new Set(
      accountsSnapshot.docs.map(doc => {
        const data = doc.data() as StudentAccount;
        return data.studentId;
      }).filter(Boolean)
    );

    // Find students without billing accounts
    const studentsWithoutAccounts = enrolledStudents.filter(
      studentId => !studentsWithAccounts.has(studentId)
    );

    console.log(`💳 Found ${studentsWithoutAccounts.length} students without billing accounts`);

    if (studentsWithoutAccounts.length === 0) {
      return {
        total: 0,
        created: 0,
        failed: 0,
        errors: [],
      };
    }

    // Create billing accounts for students without them
    const results = await Promise.allSettled(
      studentsWithoutAccounts.map(studentId => createBillingAccountForStudent(studentId))
    );

    // Analyze results
    const created = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;
    const errors: Array<{ studentId: string; error: string }> = [];

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        errors.push({
          studentId: studentsWithoutAccounts[index],
          error: result.reason?.message || 'Unknown error',
        });
      }
    });

    console.log(`✅ Sync complete: ${created} accounts created, ${failed} failed`);
    
    if (errors.length > 0) {
      console.error('❌ Errors encountered:', errors);
    }

    return {
      total: studentsWithoutAccounts.length,
      created,
      failed,
      errors,
    };
  } catch (error) {
    console.error('❌ Fatal error during enrollment sync:', error);
    throw error;
  }
}

/**
 * Clean up orphaned student IDs from schedules
 * Removes student IDs that don't exist in the users collection
 */
export async function cleanupOrphanedStudentIds(): Promise<{
  schedulesChecked: number;
  studentsRemoved: number;
  schedulesUpdated: number;
}> {
  console.log('🧹 Cleaning up orphaned student IDs from schedules...');
  
  try {
    const schedulesSnapshot = await getDocs(collection(db, 'schedules'));
    let schedulesChecked = 0;
    let studentsRemoved = 0;
    let schedulesUpdated = 0;
    
    for (const scheduleDoc of schedulesSnapshot.docs) {
      schedulesChecked++;
      const scheduleData = scheduleDoc.data() as Schedule;
      
      if (!scheduleData.studentIds || scheduleData.studentIds.length === 0) {
        continue;
      }
      
      // Check which students actually exist
      const validStudentIds: string[] = [];
      const orphanedStudentIds: string[] = [];
      
      for (const studentId of scheduleData.studentIds) {
        const studentDoc = await getDoc(doc(db, 'users', studentId));
        if (studentDoc.exists()) {
          validStudentIds.push(studentId);
        } else {
          orphanedStudentIds.push(studentId);
          studentsRemoved++;
        }
      }
      
      // Update schedule if orphaned IDs were found
      if (orphanedStudentIds.length > 0) {
        console.log(`📝 Removing ${orphanedStudentIds.length} orphaned student(s) from schedule ${scheduleDoc.id}`);
        console.log(`   Orphaned IDs: ${orphanedStudentIds.join(', ')}`);
        
        await updateDoc(doc(db, 'schedules', scheduleDoc.id), {
          studentIds: validStudentIds,
          updatedAt: new Date(),
        });
        
        schedulesUpdated++;
      }
    }
    
    console.log(`✅ Cleanup complete:`);
    console.log(`   Schedules checked: ${schedulesChecked}`);
    console.log(`   Orphaned students removed: ${studentsRemoved}`);
    console.log(`   Schedules updated: ${schedulesUpdated}`);
    
    return {
      schedulesChecked,
      studentsRemoved,
      schedulesUpdated,
    };
  } catch (error) {
    console.error('❌ Error cleaning up orphaned student IDs:', error);
    throw error;
  }
}

/**
 * Backfill missing studentNumber fields in existing billing accounts
 * This fixes accounts created before the studentNumber field was added
 */
export async function backfillMissingStudentNumbers(): Promise<{
  total: number;
  updated: number;
  failed: number;
  errors: Array<{ accountId: string; error: string }>;
}> {
  console.log('🔧 Backfilling missing studentNumber fields in billing accounts...');
  
  try {
    // Get all student accounts
    const accountsSnapshot = await getDocs(collection(db, 'student_accounts'));
    const accountsToUpdate: Array<{ id: string; studentId: string }> = [];
    
    // Find accounts with missing or empty studentNumber
    accountsSnapshot.docs.forEach(accountDoc => {
      const data = accountDoc.data() as StudentAccount;
      if (!data.studentNumber || data.studentNumber.trim() === '') {
        accountsToUpdate.push({
          id: accountDoc.id,
          studentId: data.studentId,
        });
      }
    });
    
    console.log(`📊 Found ${accountsToUpdate.length} accounts missing studentNumber out of ${accountsSnapshot.size} total`);
    
    if (accountsToUpdate.length === 0) {
      return {
        total: 0,
        updated: 0,
        failed: 0,
        errors: [],
      };
    }
    
    let updated = 0;
    let failed = 0;
    const errors: Array<{ accountId: string; error: string }> = [];
    
    for (const account of accountsToUpdate) {
      try {
        // Try to get studentNumber from user document
        const userDoc = await getDoc(doc(db, 'users', account.studentId));
        
        let studentNumber: string;
        if (userDoc.exists()) {
          const userData = userDoc.data();
          studentNumber = userData.studentNumber || userData.studentId || `STU-${account.studentId.substring(0, 8)}`;
        } else {
          // User doesn't exist, generate a fallback studentNumber
          studentNumber = `STU-${account.studentId.substring(0, 8)}`;
          console.warn(`⚠️ User ${account.studentId} not found, using fallback: ${studentNumber}`);
        }
        
        // Update the billing account
        await updateDoc(doc(db, 'student_accounts', account.id), {
          studentNumber,
          updatedAt: new Date(),
        });
        
        updated++;
        console.log(`✅ Updated account ${account.id} with studentNumber: ${studentNumber}`);
      } catch (error: any) {
        failed++;
        errors.push({
          accountId: account.id,
          error: error.message || 'Unknown error',
        });
        console.error(`❌ Failed to update account ${account.id}:`, error);
      }
    }
    
    console.log(`✅ Backfill complete: ${updated} updated, ${failed} failed`);
    
    if (errors.length > 0) {
      console.error('❌ Errors encountered:', errors);
    }
    
    return {
      total: accountsToUpdate.length,
      updated,
      failed,
      errors,
    };
  } catch (error) {
    console.error('❌ Fatal error during studentNumber backfill:', error);
    throw error;
  }
}