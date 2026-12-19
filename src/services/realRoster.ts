import type { Course, Section, Student } from '../types';
import { api } from './realApi';

export type SectionRow = Pick<Section, 'academicYear' | 'status' | 'rosterStatus' | 'cohorts' |
  'includedStudentIds' | 'excludedStudentIds' | 'studentCount'> & {
  id: string;
  courseId: string;
  sectionNumber: number;
  semester: '1' | '2' | 'summer';
  primaryTeacherId: string | null;
  coTeacherIds: string[];
  version: number;
};

export type AssignedSection = SectionRow & {
  courseCode: string;
  courseName: string;
  courseStatus: Course['status'];
};

export type RosterMember = {
  id: string;
  code: string;
  fullName: string;
  status: Student['accountStatus'];
  majorCode?: string;
  classGroupCode?: string;
  admissionYear: number;
  registration?: 'activated' | 'not_activated';
  eligibility?: 'eligible' | 'existing' | 'conflict' | 'excluded';
};

export type Roster = {
  section: SectionRow;
  items: RosterMember[];
  exceptions: (Pick<RosterMember, 'id' | 'code' | 'fullName'> & { effect: 'include' | 'exclude' })[];
};

export function projectSection(row: SectionRow): Section {
  return {
    ...row,
    sectionNo: String(row.sectionNumber),
    teacherId: row.primaryTeacherId ?? '',
    primaryTeacherId: row.primaryTeacherId ?? undefined,
  };
}

export const sectionPath = (id: string) => '/sections/' + id;
export const rosterPath = (id: string) => sectionPath(id) + '/roster';
export const loadRoster = (id: string, signal?: AbortSignal) => api<Roster>(rosterPath(id), undefined, signal);
