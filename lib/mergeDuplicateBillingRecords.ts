import { db } from './firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  updateDoc, 
  deleteDoc,
  doc,
  serverTimestamp 
} from 'firebase/firestore';

interface BillingRecord {
  id: string;
  studentId?: string;
  studentNumber?: string;
  enrollmentId?: string;
  name?: string;
  email?: string;
  personalEmail?: string;
  program?: string;
  tuitionFee?: number;
  otherFees?: { [key: string]: number };
  totalAmount?: number;
  amountPaid?: number;
  balance?: number;
  status?: string;
  createdAt?: any;
  updatedAt?: any;
  [key: string]: any;
}

/**
 * Find and merge duplicate billing records for the same student
 * Duplicates are identified by:
 * 1. Same enrollmentId
 * 2. Same studentNumber (STU-YYYY-XXXX)
 * 3. Same personal email
 */
export async function findAndMergeDuplicateBillingRecords(
  studentNumber?: string,
  enrollmentId?: string,
  personalEmail?: string
): Promise<{
  success: boolean;
  message: string;
  mergedCount: number;
  errors: string[];
}> {
  console.log('🔍 Searching for duplicate billing records...');
  console.log('Student Number:', studentNumber);
  console.log('Enrollment ID:', enrollmentId);
  console.log('Personal Email:', personalEmail);

  const errors: string[] = [];
  let mergedCount = 0;

  try {
    // Get all billing records
    const accountsSnapshot = await getDocs(collection(db, 'student_accounts'));
    const allRecords = accountsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    })) as BillingRecord[];

    console.log(`📊 Found ${allRecords.length} total billing records`);

    // Find potential duplicates by different criteria
    let duplicates: BillingRecord[] = [];

    if (enrollmentId) {
      // Most reliable - find by enrollmentId
      duplicates = allRecords.filter(
        record => record.enrollmentId === enrollmentId
      );
      console.log(`🔎 Found ${duplicates.length} records with enrollmentId: ${enrollmentId}`);
    } else if (studentNumber) {
      // Find by student number
      duplicates = allRecords.filter(
        record => record.studentNumber === studentNumber || record.studentId === studentNumber
      );
      console.log(`🔎 Found ${duplicates.length} records with studentNumber: ${studentNumber}`);
    } else if (personalEmail) {
      // Find by personal email
      duplicates = allRecords.filter(
        record => record.personalEmail === personalEmail || record.email === personalEmail
      );
      console.log(`🔎 Found ${duplicates.length} records with email: ${personalEmail}`);
    } else {
      return {
        success: false,
        message: 'No search criteria provided',
        mergedCount: 0,
        errors: ['At least one search criterion is required'],
      };
    }

    if (duplicates.length <= 1) {
      console.log('✅ No duplicates found');
      return {
        success: true,
        message: 'No duplicates found',
        mergedCount: 0,
        errors: [],
      };
    }

    console.log(`⚠️ Found ${duplicates.length} duplicate records. Merging...`);

    // Sort by creation date, keep the most complete one as primary
    duplicates.sort((a, b) => {
      // Prioritize records with payment data
      const aHasPayment = (a.amountPaid || 0) > 0;
      const bHasPayment = (b.amountPaid || 0) > 0;
      
      if (aHasPayment && !bHasPayment) return -1;
      if (!aHasPayment && bHasPayment) return 1;
      
      // Then prioritize records with more complete data
      const aScore = (a.totalAmount || 0) + (a.enrollmentId ? 100 : 0) + (a.studentId ? 50 : 0);
      const bScore = (b.totalAmount || 0) + (b.enrollmentId ? 100 : 0) + (b.studentId ? 50 : 0);
      
      if (aScore !== bScore) return bScore - aScore;
      
      // Finally, sort by creation date (oldest first)
      const dateA = a.createdAt?.toDate?.() || a.createdAt || new Date(0);
      const dateB = b.createdAt?.toDate?.() || b.createdAt || new Date(0);
      return dateA.getTime() - dateB.getTime();
    });

    const primaryRecord = duplicates[0];
    const duplicateRecords = duplicates.slice(1);

    console.log('📋 Primary record:', primaryRecord.id);
    console.log('🗑️ Duplicate records to merge:', duplicateRecords.map(d => d.id));

    // Merge all data into primary record
    let mergedData: any = { ...primaryRecord };
    
    // Combine payments from all records
    let totalPaid = primaryRecord.amountPaid || 0;
    duplicateRecords.forEach(dup => {
      totalPaid += dup.amountPaid || 0;
    });

    // Get the highest total amount (most accurate)
    let maxTotalAmount = primaryRecord.totalAmount || 0;
    let maxTuitionFee = primaryRecord.tuitionFee || 0;
    let combinedOtherFees = { ...(primaryRecord.otherFees || {}) };

    duplicateRecords.forEach(dup => {
      if ((dup.totalAmount || 0) > maxTotalAmount) {
        maxTotalAmount = dup.totalAmount || 0;
      }
      if ((dup.tuitionFee || 0) > maxTuitionFee) {
        maxTuitionFee = dup.tuitionFee || 0;
      }
      // Merge other fees (take max of each type)
      Object.entries(dup.otherFees || {}).forEach(([feeName, amount]) => {
        if (!combinedOtherFees[feeName] || (amount as number) > combinedOtherFees[feeName]) {
          combinedOtherFees[feeName] = amount as number;
        }
      });
    });

    // Recalculate totals
    const newBalance = maxTotalAmount - totalPaid;
    let newStatus: 'paid' | 'partial' | 'unpaid' = 'unpaid';
    if (newBalance <= 0) {
      newStatus = 'paid';
    } else if (totalPaid > 0) {
      newStatus = 'partial';
    }

    // Preserve the most recent/complete data
    if (!mergedData.enrollmentId && duplicateRecords.find(d => d.enrollmentId)) {
      mergedData.enrollmentId = duplicateRecords.find(d => d.enrollmentId)?.enrollmentId;
    }
    if (!mergedData.studentId && duplicateRecords.find(d => d.studentId)) {
      mergedData.studentId = duplicateRecords.find(d => d.studentId)?.studentId;
    }
    if (!mergedData.userId && duplicateRecords.find(d => d.userId)) {
      mergedData.userId = duplicateRecords.find(d => d.userId)?.userId;
    }
    if (!mergedData.ndkcEmail && duplicateRecords.find(d => d.ndkcEmail)) {
      mergedData.ndkcEmail = duplicateRecords.find(d => d.ndkcEmail)?.ndkcEmail;
    }

    // Update primary record with merged data
    await updateDoc(doc(db, 'student_accounts', primaryRecord.id), {
      ...mergedData,
      tuitionFee: maxTuitionFee,
      otherFees: combinedOtherFees,
      totalAmount: maxTotalAmount,
      amountPaid: totalPaid,
      balance: newBalance,
      status: newStatus,
      mergedFrom: duplicateRecords.map(d => d.id),
      mergedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    console.log('✅ Updated primary record with merged data');

    // Delete duplicate records
    for (const dupRecord of duplicateRecords) {
      try {
        await deleteDoc(doc(db, 'student_accounts', dupRecord.id));
        mergedCount++;
        console.log(`🗑️ Deleted duplicate record: ${dupRecord.id}`);
      } catch (error: any) {
        const errorMsg = `Failed to delete record ${dupRecord.id}: ${error.message}`;
        console.error('❌', errorMsg);
        errors.push(errorMsg);
      }
    }

    console.log(`🎉 Successfully merged ${mergedCount} duplicate record(s)`);

    return {
      success: true,
      message: `Successfully merged ${mergedCount} duplicate record(s) into one`,
      mergedCount,
      errors,
    };
  } catch (error: any) {
    console.error('❌ Error merging duplicate records:', error);
    return {
      success: false,
      message: `Error: ${error.message}`,
      mergedCount,
      errors: [error.message],
    };
  }
}

/**
 * Scan all billing records and merge all duplicates
 */
export async function mergeAllDuplicateBillingRecords(): Promise<{
  success: boolean;
  totalDuplicatesFound: number;
  totalMerged: number;
  errors: string[];
}> {
  console.log('🔍 Scanning for all duplicate billing records...');

  const errors: string[] = [];
  let totalDuplicatesFound = 0;
  let totalMerged = 0;

  try {
    // Get all billing records
    const accountsSnapshot = await getDocs(collection(db, 'student_accounts'));
    const allRecords = accountsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    })) as BillingRecord[];

    console.log(`📊 Scanning ${allRecords.length} billing records...`);

    // Group by enrollmentId
    const byEnrollmentId = new Map<string, BillingRecord[]>();
    allRecords.forEach(record => {
      if (record.enrollmentId) {
        if (!byEnrollmentId.has(record.enrollmentId)) {
          byEnrollmentId.set(record.enrollmentId, []);
        }
        byEnrollmentId.get(record.enrollmentId)!.push(record);
      }
    });

    // Find duplicates
    for (const [enrollmentId, records] of byEnrollmentId.entries()) {
      if (records.length > 1) {
        totalDuplicatesFound += records.length - 1;
        console.log(`⚠️ Found ${records.length} records for enrollment: ${enrollmentId}`);
        
        const result = await findAndMergeDuplicateBillingRecords(
          undefined,
          enrollmentId,
          undefined
        );
        
        if (result.success) {
          totalMerged += result.mergedCount;
        } else {
          errors.push(...result.errors);
        }
      }
    }

    console.log('🎉 Merge complete!');
    console.log(`📊 Total duplicates found: ${totalDuplicatesFound}`);
    console.log(`✅ Total merged: ${totalMerged}`);

    return {
      success: errors.length === 0,
      totalDuplicatesFound,
      totalMerged,
      errors,
    };
  } catch (error: any) {
    console.error('❌ Error during duplicate scan:', error);
    return {
      success: false,
      totalDuplicatesFound,
      totalMerged,
      errors: [error.message],
    };
  }
}
