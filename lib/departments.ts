/**
 * Shared Departments Configuration
 * These departments are used across enrollment and admin management
 * Based on JUSTIN NABUNTURAN UNIVERSITY's academic structure
 * Programs from Notre Dame of Kidapawan College
 */

export interface DepartmentConfig {
  id: string;
  code: string;
  name: string;
  fullName: string;
  programs: string[];
}

export const UNIVERSITY_DEPARTMENTS: Record<string, DepartmentConfig> = {
  cba: {
    id: 'cba',
    code: 'CBA',
    name: 'Business & Accountancy',
    fullName: 'Business & Accountancy',
    programs: [
      'Bachelor of Science in Accountancy',
      'Bachelor of Science in Management Accounting',
      'Bachelor of Science in Business Administration major in Human Resource Development Management',
      'Bachelor of Science in Business Administration major in Financial Management',
      'Bachelor of Science in Business Administration major in Marketing Management'
    ]
  },
  cece: {
    id: 'cece',
    code: 'CECE',
    name: 'Engineering & Information Technology',
    fullName: 'Engineering & Information Technology',
    programs: [
      'Bachelor of Science in Civil Engineering',
      'Bachelor of Science in Computer Engineering',
      'Bachelor of Science in Electronics Engineering',
      'Bachelor of Science in Computer Science',
      'Bachelor of Science in Information Technology'
    ]
  },
  ctelan: {
    id: 'ctelan',
    code: 'CTELAN',
    name: 'Teacher Education, Liberal Arts, and Nursing',
    fullName: 'Teacher Education, Liberal Arts, and Nursing',
    programs: [
      'Bachelor of Elementary Education',
      'Bachelor of Early Childhood Education',
      'Bachelor of Secondary Education major in Science',
      'Bachelor of Secondary Education major in English',
      'Bachelor of Secondary Education major in Filipino',
      'Bachelor of Secondary Education major in Mathematics',
      'Bachelor of Secondary Education major in Social Studies',
      'Bachelor of Physical Education major in School PE',
      'Bachelor of Arts in Communication',
      'Bachelor of Arts in Philosophy',
      'Bachelor of Arts in Political Science',
      'Bachelor of Science in Nursing'
    ]
  }
};

/**
 * Get all departments as an array
 */
export function getAllDepartments(): DepartmentConfig[] {
  return Object.values(UNIVERSITY_DEPARTMENTS);
}

/**
 * Get department by ID
 */
export function getDepartmentById(id: string): DepartmentConfig | undefined {
  return UNIVERSITY_DEPARTMENTS[id];
}

/**
 * Get programs for a specific department
 */
export function getProgramsByDepartment(departmentId: string): string[] {
  const dept = UNIVERSITY_DEPARTMENTS[departmentId];
  return dept ? dept.programs : [];
}

/**
 * Legacy format for backward compatibility
 */
export const departments = {
  cba: {
    name: 'College of Business and Accountancy (CBA)',
    programs: UNIVERSITY_DEPARTMENTS.cba.programs
  },
  cece: {
    name: 'College of Engineering and Computer Education (CECE)',
    programs: UNIVERSITY_DEPARTMENTS.cece.programs
  },
  ctelan: {
    name: 'College of Teachers Education, Liberal Arts, and Nursing (CTELAN)',
    programs: UNIVERSITY_DEPARTMENTS.ctelan.programs
  }
};
