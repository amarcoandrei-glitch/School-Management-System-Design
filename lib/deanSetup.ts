/**
 * Dean Account Setup Utility
 * 
 * This file provides utilities to help set up and manage dean accounts.
 * Dean accounts require a departmentId to function properly.
 */

import { doc, updateDoc, getDoc, collection, getDocs } from 'firebase/firestore';
import { db } from './firebase';
import { User, Department } from './types';

/**
 * Assign a department to a dean user
 * 
 * @param userId - The user's UID
 * @param departmentId - The department ID to assign
 */
export async function assignDeanToDepartment(userId: string, departmentId: string): Promise<void> {
  try {
    console.log(`🔧 Assigning dean ${userId} to department ${departmentId}`);
    
    // Update in main users collection
    await updateDoc(doc(db, 'users', userId), {
      departmentId: departmentId,
      updatedAt: new Date()
    });
    
    // Update in deans collection if it exists
    const deanDoc = await getDoc(doc(db, 'deans', userId));
    if (deanDoc.exists()) {
      await updateDoc(doc(db, 'deans', userId), {
        departmentId: departmentId,
        updatedAt: new Date()
      });
    }
    
    console.log('✅ Dean successfully assigned to department');
  } catch (error) {
    console.error('❌ Error assigning dean to department:', error);
    throw error;
  }
}

/**
 * Get all departments for selection
 */
export async function getAllDepartments(): Promise<Department[]> {
  try {
    const querySnapshot = await getDocs(collection(db, 'departments'));
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Department[];
  } catch (error) {
    console.error('❌ Error fetching departments:', error);
    return [];
  }
}

/**
 * Check if a dean user has all required fields
 */
export async function validateDeanAccount(userId: string): Promise<{
  isValid: boolean;
  missingFields: string[];
  userData: User | null;
}> {
  try {
    const userDoc = await getDoc(doc(db, 'users', userId));
    
    if (!userDoc.exists()) {
      return {
        isValid: false,
        missingFields: ['User document not found'],
        userData: null
      };
    }
    
    const userData = userDoc.data() as User;
    const missingFields: string[] = [];
    
    if (userData.role !== 'dean') {
      missingFields.push('role (should be "dean")');
    }
    
    if (!userData.departmentId) {
      missingFields.push('departmentId');
    }
    
    return {
      isValid: missingFields.length === 0,
      missingFields,
      userData
    };
  } catch (error) {
    console.error('❌ Error validating dean account:', error);
    return {
      isValid: false,
      missingFields: ['Error checking account'],
      userData: null
    };
  }
}

/**
 * Console helper to set up a dean account
 * Run this in the browser console to quickly set up a dean
 */
export const setupDeanInConsole = `
// Copy and paste this in your browser console to set up a dean account:

import { assignDeanToDepartment, getAllDepartments, validateDeanAccount } from './lib/deanSetup';

// 1. First, get all departments to find the right ID
const departments = await getAllDepartments();
console.table(departments);

// 2. Replace with the actual user ID and department ID
const userId = 'DEAN_USER_ID_HERE';
const departmentId = 'DEPARTMENT_ID_HERE';

// 3. Assign the dean to the department
await assignDeanToDepartment(userId, departmentId);

// 4. Validate the setup
const validation = await validateDeanAccount(userId);
console.log('Validation result:', validation);
`;

// Log the helper when this module is imported
console.log('📘 Dean Setup Utility loaded. To set up a dean account, use:');
console.log('  - assignDeanToDepartment(userId, departmentId)');
console.log('  - getAllDepartments()');
console.log('  - validateDeanAccount(userId)');
