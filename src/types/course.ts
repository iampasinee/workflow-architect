import type { Course, SectionCohort } from '../types';

export type CourseStatus = 'active' | 'inactive';
export type CourseSemester = 1 | 2 | 'summer';

export interface CourseTerm {
  academicYear: number;
  semester: CourseSemester;
}

export interface CourseInput {
  code: string;
  name: string;
  facultyId: string;
  departmentId?: string;
  status: CourseStatus;
}

export interface SectionInput {
  courseId: string;
  sectionNumber: number;
  semester: CourseSemester;
  academicYear: number;
  primaryTeacherId: string;
  coTeacherIds: string[];
  cohorts: SectionCohort[];
  rosterStatus?: 'pending' | 'configured';
  status: CourseStatus;
}

export interface SectionRosterInput {
  cohorts: SectionCohort[];
  includedStudentIds: string[];
  excludedStudentIds: string[];
}

export interface TeachingAssignmentInput extends CourseTerm {
  primaryTeacherId: string;
  courses: { courseId: string; sections: { sectionNumber: number; coTeacherIds: string[] }[] }[];
}

export interface CourseActionResult {
  success: boolean;
  error?: string;
  courseId?: string;
  sectionId?: string;
}

export interface LocatedSection {
  course: Course;
  section: Course['sections'][number];
}
