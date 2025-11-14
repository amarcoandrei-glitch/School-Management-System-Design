import { 
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore';
import { db } from './firebase';

/**
 * Safely converts various date formats to Date object
 * Handles Firestore Timestamps, Date objects, and date strings
 */
export function safeToDate(field: any): Date | undefined {
  if (!field) return undefined;
  if (field instanceof Date) return field;
  if (typeof field?.toDate === 'function') {
    try {
      return field.toDate();
    } catch (error) {
      console.warn('Error converting Timestamp to Date:', error);
      return undefined;
    }
  }
  if (typeof field === 'string') {
    try {
      const date = new Date(field);
      return isNaN(date.getTime()) ? undefined : date;
    } catch (error) {
      console.warn('Error parsing date string:', error);
      return undefined;
    }
  }
  return undefined;
}
import { 
  Student, 
  Teacher, 
  Parent,
  Classroom, 
  Grade, 
  Attendance, 
  Announcement, 
  Payment, 
  Event,
  UserRole,
  User,
  Post,
  Comment,
  Like,
  Department,
  Dean,
  TeacherData,
  StudentData
} from './types';

// Helper function to convert Firestore timestamps to dates
const convertTimestamps = (data: any) => {
  const converted = { ...data };
  Object.keys(converted).forEach(key => {
    if (converted[key] instanceof Timestamp) {
      converted[key] = converted[key].toDate();
    }
    if (Array.isArray(converted[key])) {
      converted[key] = converted[key].map((item: any) => {
        if (typeof item === 'object' && item !== null) {
          return convertTimestamps(item);
        }
        return item;
      });
    }
  });
  return converted;
};

/**
 * Register a new user in both the main users collection and their role-specific collection
 * This implements the role-based Firestore sync system
 */
export async function registerUser(userData: {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  departmentId?: string;
}): Promise<void> {
  const { id, name, email, role, avatar, departmentId } = userData;
  const timestamp = new Date();

  // Prepare user document
  const userDoc = {
    id,
    name,
    email,
    role,
    createdAt: timestamp,
    updatedAt: timestamp,
    ...(avatar && { avatar }),
    ...(departmentId && { departmentId })
  };

  // Save user in the main 'users' collection
  await setDoc(doc(db, 'users', id), userDoc);

  // Save user in their respective role collection
  const roleCollectionMap: Record<UserRole, string> = {
    'teacher': 'teachers',
    'student': 'students',
    'parent': 'parents',
    'admin': 'staff',
    'dean': 'deans',
    'registrar': 'registrars',
  };

  const roleCollection = roleCollectionMap[role];
  
  if (roleCollection) {
    // Prepare role-specific document with extended fields
    let roleDoc: any = { ...userDoc };
    
    // Parse name into firstName and lastName
    const nameParts = name.trim().split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || nameParts[0] || '';
    
    // Add role-specific fields
    if (role === 'teacher') {
      roleDoc = {
        ...roleDoc,
        userId: id,
        firstName,
        lastName,
        employeeNumber: '', // Will be set by admin later
        department: '', // Legacy field
        subjects: [],
        classroomIds: [],
      };
    } else if (role === 'student') {
      roleDoc = {
        ...roleDoc,
        userId: id,
        firstName,
        lastName,
        studentNumber: '', // Will be set by registrar later
        parentIds: [],
        classroomIds: [],
        status: 'pending',
        enrollmentStatus: 'pending',
        academicYear: new Date().getFullYear().toString(),
        gradeLevel: '',
        dateOfBirth: timestamp, // Placeholder
        address: '',
      };
    } else if (role === 'parent') {
      roleDoc = {
        ...roleDoc,
        userId: id,
        firstName,
        lastName,
        childrenIds: [],
        relationship: '',
        address: '',
        status: 'pending', // Parents start as pending approval
      };
    } else if (role === 'dean') {
      roleDoc = {
        ...roleDoc,
        userId: id,
        firstName,
        lastName,
        employeeNumber: '', // Will be set by admin later
      };
    }
    
    await setDoc(doc(db, roleCollection, id), roleDoc);
    console.log(`✅ User registered in both /users and /${roleCollection} collections`);
  } else {
    console.warn(`Unknown role: ${role}. User only saved to /users collection.`);
  }
}

/**
 * Update user in both main collection and role-specific collection
 */
export async function updateUserData(
  userId: string, 
  updates: Partial<User>
): Promise<void> {
  const timestamp = new Date();
  const updateData = {
    ...updates,
    updatedAt: timestamp
  };

  // Update in users collection
  await updateDoc(doc(db, 'users', userId), updateData);

  // Get user's role to update the role-specific collection
  const userDoc = await getDoc(doc(db, 'users', userId));
  if (userDoc.exists()) {
    const userData = userDoc.data() as User;
    const role = userData.role;

    const roleCollectionMap: Record<UserRole, string> = {
      'teacher': 'teachers',
      'student': 'students',
      'parent': 'parents',
      'admin': 'staff',
      'dean': 'deans',
      'registrar': 'registrars',
    };

    const roleCollection = roleCollectionMap[role];
    if (roleCollection) {
      await updateDoc(doc(db, roleCollection, userId), updateData);
    }
  }
}

// Students
export const getStudents = async (): Promise<Student[]> => {
  const studentsRef = collection(db, 'students');
  const snapshot = await getDocs(studentsRef);
  return snapshot.docs.map(doc => {
    const data = convertTimestamps(doc.data());
    return {
      id: doc.id,
      ...data,
      parentIds: data.parentIds || [],
      classroomIds: data.classroomIds || []
    } as Student;
  });
};

export const getStudent = async (id: string): Promise<Student | null> => {
  const studentDoc = await getDoc(doc(db, 'students', id));
  if (studentDoc.exists()) {
    const data = convertTimestamps(studentDoc.data());
    return { 
      id: studentDoc.id, 
      ...data,
      parentIds: data.parentIds || [],
      classroomIds: data.classroomIds || []
    } as Student;
  }
  return null;
};

// Parents
export const getParents = async (): Promise<Parent[]> => {
  const parentsRef = collection(db, 'parents');
  const snapshot = await getDocs(parentsRef);
  return snapshot.docs.map(doc => {
    const data = convertTimestamps(doc.data());
    return {
      id: doc.id,
      ...data,
      childrenIds: data.childrenIds || []
    } as Parent;
  });
};

export const getParent = async (id: string): Promise<Parent | null> => {
  const parentDoc = await getDoc(doc(db, 'parents', id));
  if (parentDoc.exists()) {
    const data = convertTimestamps(parentDoc.data());
    return { 
      id: parentDoc.id, 
      ...data,
      childrenIds: data.childrenIds || []
    } as Parent;
  }
  return null;
};

export const addParent = async (parent: Omit<Parent, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'parents'), {
    ...parent,
    createdAt: new Date(),
    updatedAt: new Date()
  });
  return docRef.id;
};

export const updateParent = async (id: string, updates: Partial<Parent>): Promise<void> => {
  await updateDoc(doc(db, 'parents', id), {
    ...updates,
    updatedAt: new Date()
  });
};

export const deleteParent = async (id: string): Promise<void> => {
  // First, unlink all students
  const parent = await getParent(id);
  if (parent && parent.childrenIds.length > 0) {
    for (const studentId of parent.childrenIds) {
      await unlinkStudentFromParent(studentId, id);
    }
  }
  
  // Delete from parents collection
  await deleteDoc(doc(db, 'parents', id));
  
  // Delete from users collection if exists
  const userDoc = await getDoc(doc(db, 'users', parent?.userId || id));
  if (userDoc.exists()) {
    await deleteDoc(doc(db, 'users', parent?.userId || id));
  }
};

/**
 * Link a student to a parent
 * Updates both the parent's childrenIds array and the student's parentIds array
 * Also updates the parent user's parentOf array
 */
export const linkStudentToParent = async (studentId: string, parentId: string): Promise<void> => {
  const student = await getStudent(studentId);
  const parent = await getParent(parentId);
  
  if (!student || !parent) {
    throw new Error('Student or Parent not found');
  }
  
  // Update parent's childrenIds if not already linked
  if (!parent.childrenIds.includes(studentId)) {
    await updateDoc(doc(db, 'parents', parentId), {
      childrenIds: arrayUnion(studentId),
      updatedAt: new Date()
    });
  }
  
  // Update student's parentIds if not already linked
  if (!student.parentIds.includes(parentId)) {
    await updateDoc(doc(db, 'students', studentId), {
      parentIds: arrayUnion(parentId),
      updatedAt: new Date()
    });
  }
  
  // IMPORTANT: Update the parent user's parentOf array with student's userId
  if (parent.userId) {
    const userDocRef = doc(db, 'users', parent.userId);
    const userDoc = await getDoc(userDocRef);
    if (userDoc.exists()) {
      await updateDoc(userDocRef, {
        parentOf: arrayUnion(student.userId),
        updatedAt: new Date()
      });
    }
  }
};

/**
 * Unlink a student from a parent
 * Updates both the parent's childrenIds array and the student's parentIds array
 * Also updates the parent user's parentOf array
 */
export const unlinkStudentFromParent = async (studentId: string, parentId: string): Promise<void> => {
  const student = await getStudent(studentId);
  const parent = await getParent(parentId);
  
  if (!student || !parent) {
    return; // Silently return if not found
  }
  
  // Remove student from parent's childrenIds
  await updateDoc(doc(db, 'parents', parentId), {
    childrenIds: arrayRemove(studentId),
    updatedAt: new Date()
  });
  
  // Remove parent from student's parentIds
  await updateDoc(doc(db, 'students', studentId), {
    parentIds: arrayRemove(parentId),
    updatedAt: new Date()
  });
  
  // IMPORTANT: Remove student's userId from parent user's parentOf array
  if (parent.userId) {
    const userDocRef = doc(db, 'users', parent.userId);
    const userDoc = await getDoc(userDocRef);
    if (userDoc.exists()) {
      await updateDoc(userDocRef, {
        parentOf: arrayRemove(student.userId),
        updatedAt: new Date()
      });
    }
  }
};

export const addStudent = async (student: Omit<Student, 'id'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'students'), student);
  return docRef.id;
};

export const updateStudent = async (id: string, updates: Partial<Student>): Promise<void> => {
  await updateDoc(doc(db, 'students', id), updates);
};

// Teachers
export const getTeachers = async (): Promise<Teacher[]> => {
  const teachersRef = collection(db, 'teachers');
  const snapshot = await getDocs(teachersRef);
  return snapshot.docs.map(doc => {
    const data = convertTimestamps(doc.data());
    return {
      id: doc.id,
      ...data,
      subjects: data.subjects || [],
      classroomIds: data.classroomIds || []
    } as Teacher;
  });
};

export const getTeacher = async (id: string): Promise<Teacher | null> => {
  const teacherDoc = await getDoc(doc(db, 'teachers', id));
  if (teacherDoc.exists()) {
    const data = convertTimestamps(teacherDoc.data());
    return { 
      id: teacherDoc.id, 
      ...data,
      subjects: data.subjects || [],
      classroomIds: data.classroomIds || []
    } as Teacher;
  }
  return null;
};

// Departments
export const getDepartments = async (): Promise<Department[]> => {
  const departmentsRef = collection(db, 'departments');
  const snapshot = await getDocs(departmentsRef);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as Department));
};

export const getDepartment = async (id: string): Promise<Department | null> => {
  const departmentDoc = await getDoc(doc(db, 'departments', id));
  if (departmentDoc.exists()) {
    return { id: departmentDoc.id, ...convertTimestamps(departmentDoc.data()) } as Department;
  }
  return null;
};

export const addDepartment = async (department: Omit<Department, 'id'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'departments'), department);
  return docRef.id;
};

export const updateDepartment = async (id: string, updates: Partial<Department>): Promise<void> => {
  await updateDoc(doc(db, 'departments', id), updates);
};

/**
 * Delete a department from Firestore
 * Also removes department assignments from all associated users
 */
export const deleteDepartment = async (id: string): Promise<void> => {
  const timestamp = new Date();
  
  // Get all users assigned to this department
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('departmentId', '==', id));
  const snapshot = await getDocs(q);
  
  // Remove department assignment from all users
  const updatePromises = snapshot.docs.map(async (userDoc) => {
    await updateDoc(doc(db, 'users', userDoc.id), {
      departmentId: null,
      updatedAt: timestamp
    });
    
    // Also update in role-specific collections
    const userData = userDoc.data();
    const roleCollectionMap: Record<string, string> = {
      'student': 'students',
      'teacher': 'teachers',
      'dean': 'deans'
    };
    
    const roleCollection = roleCollectionMap[userData.role];
    if (roleCollection) {
      try {
        await updateDoc(doc(db, roleCollection, userDoc.id), {
          departmentId: null,
          updatedAt: timestamp
        });
      } catch (err) {
        console.warn(`User not found in ${roleCollection} collection`);
      }
    }
  });
  
  await Promise.all(updatePromises);
  
  // Delete the department document
  await deleteDoc(doc(db, 'departments', id));
  console.log(`✅ Deleted department ${id} and unassigned all users`);
};

/**
 * Sync university departments from enrollment config to Firestore
 * This ensures enrollment departments are available in the admin system
 */
export async function syncUniversityDepartments(): Promise<void> {
  const { UNIVERSITY_DEPARTMENTS } = await import('./departments');
  const timestamp = new Date();
  
  console.log('🔄 Syncing university departments to Firestore...');
  
  for (const [id, config] of Object.entries(UNIVERSITY_DEPARTMENTS)) {
    const deptRef = doc(db, 'departments', id);
    const deptDoc = await getDoc(deptRef);
    
    if (!deptDoc.exists()) {
      // Create new department
      await setDoc(deptRef, {
        name: config.fullName,
        code: config.code,
        shortName: config.name,
        programs: config.programs,
        teachers: [],
        students: [],
        createdAt: timestamp,
        updatedAt: timestamp
      });
      console.log(`✅ Created department: ${config.name}`);
    } else {
      // Update existing department with latest programs
      await updateDoc(deptRef, {
        name: config.fullName,
        code: config.code,
        shortName: config.name,
        programs: config.programs,
        updatedAt: timestamp
      });
      console.log(`✅ Updated department: ${config.name}`);
    }
  }
  
  console.log('✅ University departments synced successfully!');
}

/**
 * Create a custom department (for backwards compatibility)
 */
export async function createDepartment(name: string): Promise<string> {
  const timestamp = new Date();
  const docRef = await addDoc(collection(db, 'departments'), {
    name,
    teachers: [],
    students: [],
    createdAt: timestamp,
    updatedAt: timestamp
  });
  return docRef.id;
}

/**
 * Assign a user (student, teacher, or dean) to a department
 * Updates both the user's departmentId and the department's respective array
 */
export async function assignUserToDepartment(
  userId: string,
  departmentId: string,
  userRole: 'student' | 'teacher' | 'dean'
): Promise<void> {
  const timestamp = new Date();

  // Update user's departmentId in users collection
  await updateDoc(doc(db, 'users', userId), {
    departmentId: departmentId,
    updatedAt: timestamp
  });

  // Update in role-specific collection
  const roleCollectionMap = {
    'student': 'students',
    'teacher': 'teachers',
    'dean': 'deans'
  };
  const roleCollection = roleCollectionMap[userRole];
  
  try {
    await updateDoc(doc(db, roleCollection, userId), {
      departmentId: departmentId,
      updatedAt: timestamp
    });
  } catch (err) {
    console.warn(`User not found in ${roleCollection} collection (optional)`);
  }

  // Update department's array
  if (userRole === 'dean') {
    // Deans are stored as deanId (single value)
    await updateDoc(doc(db, 'departments', departmentId), {
      deanId: userId,
      updatedAt: timestamp
    });
  } else {
    // Students and teachers are stored in arrays
    const arrayField = userRole === 'student' ? 'students' : 'teachers';
    await updateDoc(doc(db, 'departments', departmentId), {
      [arrayField]: arrayUnion(userId),
      updatedAt: timestamp
    });
  }

  console.log(`✅ Assigned ${userRole} ${userId} to department ${departmentId}`);
}

/**
 * Remove a user from a department
 */
export async function removeUserFromDepartment(
  userId: string,
  departmentId: string,
  userRole: 'student' | 'teacher' | 'dean'
): Promise<void> {
  const timestamp = new Date();

  // Clear user's departmentId in users collection
  await updateDoc(doc(db, 'users', userId), {
    departmentId: null,
    updatedAt: timestamp
  });

  // Update in role-specific collection
  const roleCollectionMap = {
    'student': 'students',
    'teacher': 'teachers',
    'dean': 'deans'
  };
  const roleCollection = roleCollectionMap[userRole];
  
  try {
    await updateDoc(doc(db, roleCollection, userId), {
      departmentId: null,
      updatedAt: timestamp
    });
  } catch (err) {
    console.warn(`User not found in ${roleCollection} collection (optional)`);
  }

  // Update department's array
  if (userRole === 'dean') {
    const dept = await getDepartment(departmentId);
    if (dept && dept.deanId === userId) {
      await updateDoc(doc(db, 'departments', departmentId), {
        deanId: null,
        updatedAt: timestamp
      });
    }
  } else {
    const arrayField = userRole === 'student' ? 'students' : 'teachers';
    await updateDoc(doc(db, 'departments', departmentId), {
      [arrayField]: arrayRemove(userId),
      updatedAt: timestamp
    });
  }

  console.log(`✅ Removed ${userRole} ${userId} from department ${departmentId}`);
}

// Deans
export const getDeans = async (): Promise<Dean[]> => {
  const deansRef = collection(db, 'deans');
  const snapshot = await getDocs(deansRef);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as Dean));
};

export const getDean = async (id: string): Promise<Dean | null> => {
  const deanDoc = await getDoc(doc(db, 'deans', id));
  if (deanDoc.exists()) {
    return { id: deanDoc.id, ...convertTimestamps(deanDoc.data()) } as Dean;
  }
  return null;
};

// Classrooms
export const getClassrooms = async (): Promise<Classroom[]> => {
  const classroomsRef = collection(db, 'classrooms');
  const snapshot = await getDocs(classroomsRef);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as Classroom));
};

export const getClassroomsByTeacher = async (teacherId: string): Promise<Classroom[]> => {
  const classroomsRef = collection(db, 'classrooms');
  const q = query(classroomsRef, where('teacherId', '==', teacherId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as Classroom));
};

// Grades
export const getGradesByStudent = async (studentId: string): Promise<Grade[]> => {
  const gradesRef = collection(db, 'grades');
  const q = query(gradesRef, where('studentId', '==', studentId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as Grade));
};

export const getGradesByClassroom = async (classroomId: string): Promise<Grade[]> => {
  const gradesRef = collection(db, 'grades');
  const q = query(gradesRef, where('classroomId', '==', classroomId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as Grade));
};

export const addGrade = async (grade: Omit<Grade, 'id'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'grades'), grade);
  return docRef.id;
};

export const updateGrade = async (id: string, updates: Partial<Grade>): Promise<void> => {
  await updateDoc(doc(db, 'grades', id), updates);
};

// Attendance
export const getAttendanceByStudent = async (studentId: string, limit_count = 50): Promise<Attendance[]> => {
  const attendanceRef = collection(db, 'attendance');
  const q = query(
    attendanceRef, 
    where('studentId', '==', studentId), 
    orderBy('date', 'desc'),
    limit(limit_count)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as Attendance));
};

export const getAttendanceByClassroom = async (classroomId: string, date: Date): Promise<Attendance[]> => {
  const attendanceRef = collection(db, 'attendance');
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);
  
  const q = query(
    attendanceRef,
    where('classroomId', '==', classroomId),
    where('date', '>=', startOfDay),
    where('date', '<=', endOfDay)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as Attendance));
};

export const addAttendance = async (attendance: Omit<Attendance, 'id'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'attendance'), attendance);
  return docRef.id;
};

// Announcements
export const getAnnouncements = async (role: UserRole, limit_count = 20): Promise<Announcement[]> => {
  const announcementsRef = collection(db, 'announcements');
  const q = query(
    announcementsRef,
    where('targetRoles', 'array-contains', role),
    where('isPublished', '==', true),
    orderBy('createdAt', 'desc'),
    limit(limit_count)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as Announcement));
};

export const addAnnouncement = async (announcement: Omit<Announcement, 'id'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'announcements'), announcement);
  return docRef.id;
};

// Payments
export const getPaymentsByStudent = async (studentId: string): Promise<Payment[]> => {
  const paymentsRef = collection(db, 'payments');
  const q = query(paymentsRef, where('studentId', '==', studentId), orderBy('dueDate', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as Payment));
};

export const updatePayment = async (id: string, updates: Partial<Payment>): Promise<void> => {
  await updateDoc(doc(db, 'payments', id), updates);
};

// Events
export const getEvents = async (role: UserRole): Promise<Event[]> => {
  const eventsRef = collection(db, 'events');
  const q = query(
    eventsRef,
    where('targetRoles', 'array-contains', role),
    orderBy('startDate', 'asc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as Event));
};

export const addEvent = async (event: Omit<Event, 'id'>): Promise<string> => {
  const docRef = await addDoc(collection(db, 'events'), event);
  return docRef.id;
};

// Users (for admin panel)
export const getAllUsers = async (): Promise<User[]> => {
  const usersRef = collection(db, 'users');
  const snapshot = await getDocs(usersRef);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as User));
};

export const getUsersByRole = async (role: UserRole): Promise<User[]> => {
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('role', '==', role));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as User));
};

/**
 * Cascading delete: Delete a user and all their associated records
 * This includes billing accounts, enrollments, posts, comments, and removes them from schedules
 */
export const deleteUser = async (userId: string, userRole: UserRole): Promise<void> => {
  console.log(`🗑️ Starting cascading delete for user ${userId} (${userRole})`);
  
  const roleCollectionMap: Record<UserRole, string> = {
    'teacher': 'teachers',
    'student': 'students',
    'parent': 'parents',
    'admin': 'staff',
    'dean': 'deans',
    'registrar': 'registrars',
  };

  const roleCollection = roleCollectionMap[userRole];
  
  try {
    // 1. Delete student-specific data
    if (userRole === 'student') {
      console.log(`📚 Deleting student-specific data...`);
      
      // Delete billing accounts
      const billingAccountsQuery = query(
        collection(db, 'student_accounts'),
        where('studentId', '==', userId)
      );
      const billingAccountsSnapshot = await getDocs(billingAccountsQuery);
      const billingDeletePromises = billingAccountsSnapshot.docs.map(doc => 
        deleteDoc(doc.ref)
      );
      await Promise.all(billingDeletePromises);
      console.log(`✅ Deleted ${billingAccountsSnapshot.size} billing account(s)`);
      
      // Delete enrollment records
      const enrollmentsQuery = query(
        collection(db, 'enrollments'),
        where('userId', '==', userId)
      );
      const enrollmentsSnapshot = await getDocs(enrollmentsQuery);
      const enrollmentDeletePromises = enrollmentsSnapshot.docs.map(doc => 
        deleteDoc(doc.ref)
      );
      await Promise.all(enrollmentDeletePromises);
      console.log(`✅ Deleted ${enrollmentsSnapshot.size} enrollment record(s)`);
      
      // Remove student from all schedules
      const schedulesSnapshot = await getDocs(collection(db, 'schedules'));
      const scheduleUpdatePromises = schedulesSnapshot.docs
        .filter(scheduleDoc => {
          const studentIds = scheduleDoc.data().studentIds || [];
          return studentIds.includes(userId);
        })
        .map(scheduleDoc => 
          updateDoc(scheduleDoc.ref, {
            studentIds: arrayRemove(userId),
            updatedAt: Timestamp.now()
          })
        );
      await Promise.all(scheduleUpdatePromises);
      console.log(`✅ Removed student from ${scheduleUpdatePromises.length} schedule(s)`);
    }
    
    // 2. Delete teacher-specific data
    if (userRole === 'teacher') {
      console.log(`👨‍🏫 Deleting teacher-specific data...`);
      
      // Update schedules taught by this teacher (set to null or remove)
      const teacherSchedulesQuery = query(
        collection(db, 'schedules'),
        where('teacherId', '==', userId)
      );
      const teacherSchedulesSnapshot = await getDocs(teacherSchedulesQuery);
      const teacherScheduleUpdatePromises = teacherSchedulesSnapshot.docs.map(scheduleDoc => 
        updateDoc(scheduleDoc.ref, {
          teacherId: null,
          teacherName: 'Unassigned',
          updatedAt: Timestamp.now()
        })
      );
      await Promise.all(teacherScheduleUpdatePromises);
      console.log(`✅ Updated ${teacherSchedulesSnapshot.size} schedule(s) taught by teacher`);
    }
    
    // 3. Delete parent-specific data
    if (userRole === 'parent') {
      console.log(`👨‍👩‍👧‍👦 Deleting parent-specific data...`);
      
      // Note: We don't delete the children, just remove the parent link
      // You may want to update children's documents to remove parent reference
      const childrenQuery = query(
        collection(db, 'users'),
        where('parentId', '==', userId)
      );
      const childrenSnapshot = await getDocs(childrenQuery);
      const childUpdatePromises = childrenSnapshot.docs.map(childDoc => 
        updateDoc(childDoc.ref, {
          parentId: null,
          updatedAt: Timestamp.now()
        })
      );
      await Promise.all(childUpdatePromises);
      console.log(`✅ Removed parent link from ${childrenSnapshot.size} child(ren)`);
    }
    
    // 4. Delete all posts by this user
    const postsQuery = query(
      collection(db, 'posts'),
      where('userId', '==', userId)
    );
    const postsSnapshot = await getDocs(postsQuery);
    
    // For each post, delete all its comments first
    for (const postDoc of postsSnapshot.docs) {
      const commentsQuery = query(
        collection(db, 'comments'),
        where('postId', '==', postDoc.id)
      );
      const commentsSnapshot = await getDocs(commentsQuery);
      const commentDeletePromises = commentsSnapshot.docs.map(commentDoc => 
        deleteDoc(commentDoc.ref)
      );
      await Promise.all(commentDeletePromises);
    }
    
    // Delete the posts themselves
    const postDeletePromises = postsSnapshot.docs.map(postDoc => 
      deleteDoc(postDoc.ref)
    );
    await Promise.all(postDeletePromises);
    console.log(`✅ Deleted ${postsSnapshot.size} post(s) and their comments`);
    
    // 5. Delete all comments by this user (on other people's posts)
    const userCommentsQuery = query(
      collection(db, 'comments'),
      where('userId', '==', userId)
    );
    const userCommentsSnapshot = await getDocs(userCommentsQuery);
    const userCommentDeletePromises = userCommentsSnapshot.docs.map(commentDoc => 
      deleteDoc(commentDoc.ref)
    );
    await Promise.all(userCommentDeletePromises);
    console.log(`✅ Deleted ${userCommentsSnapshot.size} comment(s) by user`);
    
    // 6. Remove user from departments
    const departmentsSnapshot = await getDocs(collection(db, 'departments'));
    const departmentUpdatePromises = departmentsSnapshot.docs
      .filter(deptDoc => {
        const data = deptDoc.data();
        const students = data.students || [];
        const teachers = data.teachers || [];
        return students.includes(userId) || teachers.includes(userId);
      })
      .map(deptDoc => {
        const updates: any = { updatedAt: Timestamp.now() };
        if (userRole === 'student') {
          updates.students = arrayRemove(userId);
        } else if (userRole === 'teacher' || userRole === 'dean') {
          updates.teachers = arrayRemove(userId);
        }
        return updateDoc(deptDoc.ref, updates);
      });
    await Promise.all(departmentUpdatePromises);
    console.log(`✅ Removed user from ${departmentUpdatePromises.length} department(s)`);
    
    // 7. Delete from role-specific collection
    if (roleCollection) {
      try {
        await deleteDoc(doc(db, roleCollection, userId));
        console.log(`✅ Deleted user from /${roleCollection} collection`);
      } catch (error) {
        console.warn(`User not found in ${roleCollection} collection (might not exist)`, error);
      }
    }
    
    // 8. Delete from main users collection
    await deleteDoc(doc(db, 'users', userId));
    console.log(`✅ Deleted user from /users collection`);
    
    console.log(`🎉 Cascading delete completed successfully for user ${userId}`);
  } catch (error) {
    console.error(`❌ Error during cascading delete for user ${userId}:`, error);
    throw error;
  }
};

// Posts
export const getPosts = async (limit_count = 50): Promise<Post[]> => {
  try {
    const postsRef = collection(db, 'posts');
    const q = query(postsRef, orderBy('createdAt', 'desc'), limit(limit_count));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...convertTimestamps(doc.data())
    } as Post));
  } catch (error: any) {
    // If index is missing, try without ordering
    if (error?.code === 'failed-precondition' || error?.message?.includes('index')) {
      console.warn('Firestore index missing for posts.createdAt. Fetching without ordering...');
      const postsRef = collection(db, 'posts');
      const snapshot = await getDocs(postsRef);
      const posts = snapshot.docs.map(doc => ({
        id: doc.id,
        ...convertTimestamps(doc.data())
      } as Post));
      // Sort in memory
      return posts.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      }).slice(0, limit_count);
    }
    throw error;
  }
};

export const addPost = async (post: Omit<Post, 'id' | 'likeCount' | 'commentCount' | 'createdAt' | 'updatedAt'>): Promise<string> => {
  // Remove undefined values (Firebase doesn't accept them)
  const cleanPost: any = {
    userId: post.userId,
    userName: post.userName,
    userRole: post.userRole,
    content: post.content,
    likeCount: 0,
    commentCount: 0,
    createdAt: new Date(),
    updatedAt: new Date()
  };
  
  // Only add optional fields if they have values
  if (post.userAvatar) {
    cleanPost.userAvatar = post.userAvatar;
  }
  if (post.images) {
    cleanPost.images = post.images;
  }
  
  const docRef = await addDoc(collection(db, 'posts'), cleanPost);
  return docRef.id;
};

export const deletePost = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, 'posts', id));
};

// Comments
export const getCommentsByPost = async (postId: string): Promise<Comment[]> => {
  const commentsRef = collection(db, 'comments');
  
  try {
    // Try to fetch with ordering (requires composite index)
    const q = query(commentsRef, where('postId', '==', postId), orderBy('createdAt', 'asc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...convertTimestamps(doc.data())
    } as Comment));
  } catch (error: any) {
    // If index is missing, fall back to query without ordering
    if (error?.code === 'failed-precondition' || error?.message?.includes('index')) {
      console.warn('⚠️ Firestore index missing for comments. Fetching without ordering. Create the index for better performance.');
      const q = query(commentsRef, where('postId', '==', postId));
      const snapshot = await getDocs(q);
      const comments = snapshot.docs.map(doc => ({
        id: doc.id,
        ...convertTimestamps(doc.data())
      } as Comment));
      
      // Sort manually by createdAt in JavaScript
      return comments.sort((a, b) => {
        const dateA = a.createdAt instanceof Date ? a.createdAt.getTime() : 0;
        const dateB = b.createdAt instanceof Date ? b.createdAt.getTime() : 0;
        return dateA - dateB;
      });
    }
    // Re-throw if it's a different error
    throw error;
  }
};

export const addComment = async (comment: Omit<Comment, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
  // Remove undefined values (Firebase doesn't accept them)
  const cleanComment: any = {
    postId: comment.postId,
    userId: comment.userId,
    userName: comment.userName,
    userRole: comment.userRole,
    content: comment.content,
    createdAt: new Date(),
    updatedAt: new Date()
  };
  
  // Only add optional fields if they have values
  if (comment.userAvatar) {
    cleanComment.userAvatar = comment.userAvatar;
  }
  
  const docRef = await addDoc(collection(db, 'comments'), cleanComment);
  
  // Update comment count on post
  const postRef = doc(db, 'posts', comment.postId);
  const postDoc = await getDoc(postRef);
  if (postDoc.exists()) {
    const currentCount = postDoc.data().commentCount || 0;
    await updateDoc(postRef, { commentCount: currentCount + 1 });
  }
  
  return docRef.id;
};

export const deleteComment = async (id: string, postId: string): Promise<void> => {
  await deleteDoc(doc(db, 'comments', id));
  
  // Update comment count on post
  const postRef = doc(db, 'posts', postId);
  const postDoc = await getDoc(postRef);
  if (postDoc.exists()) {
    const currentCount = postDoc.data().commentCount || 0;
    await updateDoc(postRef, { commentCount: Math.max(0, currentCount - 1) });
  }
};

// Likes
export const getLikesByPost = async (postId: string): Promise<Like[]> => {
  const likesRef = collection(db, 'likes');
  const q = query(likesRef, where('postId', '==', postId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...convertTimestamps(doc.data())
  } as Like));
};

export const getUserLike = async (postId: string, userId: string): Promise<Like | null> => {
  const likesRef = collection(db, 'likes');
  const q = query(likesRef, where('postId', '==', postId), where('userId', '==', userId));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  const doc = snapshot.docs[0];
  return { id: doc.id, ...convertTimestamps(doc.data()) } as Like;
};

export const toggleLike = async (postId: string, userId: string): Promise<boolean> => {
  const existingLike = await getUserLike(postId, userId);
  
  if (existingLike) {
    // Unlike
    await deleteDoc(doc(db, 'likes', existingLike.id));
    
    // Decrease like count
    const postRef = doc(db, 'posts', postId);
    const postDoc = await getDoc(postRef);
    if (postDoc.exists()) {
      const currentCount = postDoc.data().likeCount || 0;
      await updateDoc(postRef, { likeCount: Math.max(0, currentCount - 1) });
    }
    
    return false; // unliked
  } else {
    // Like
    await addDoc(collection(db, 'likes'), {
      postId,
      userId,
      createdAt: new Date()
    });
    
    // Increase like count
    const postRef = doc(db, 'posts', postId);
    const postDoc = await getDoc(postRef);
    if (postDoc.exists()) {
      const currentCount = postDoc.data().likeCount || 0;
      await updateDoc(postRef, { likeCount: currentCount + 1 });
    }
    
    return true; // liked
  }
};