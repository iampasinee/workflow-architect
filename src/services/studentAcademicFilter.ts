import type { Student } from '../types';
import type { AcademicState } from '../types/academic';
import { academicPath, matchesAcademicHierarchy } from './academicState';
import { calculateYearLevelFromAdmissionYear, getAdmissionCode } from '../utils/academicYear';

export const unassignedClassGroup = '__unassigned__';

export interface StudentAcademicFilters {
  facultyId: string;
  departmentId: string;
  majorId: string;
  admissionYear: string;
  yearLevel: string;
  classGroupId: string;
}

export const emptyStudentAcademicFilters: StudentAcademicFilters = {
  facultyId: '', departmentId: '', majorId: '', admissionYear: '', yearLevel: '', classGroupId: '',
};

export function matchesStudentAcademicFilters(
  student: Student, path: ReturnType<typeof academicPath> | undefined, yearLevel: number | undefined, filters: StudentAcademicFilters,
) {
  return matchesAcademicHierarchy(path, filters)
    && (!filters.admissionYear || student.admissionYear === Number(filters.admissionYear))
    && (!filters.yearLevel || yearLevel === Number(filters.yearLevel))
    && (!filters.classGroupId || (filters.classGroupId === unassignedClassGroup
      ? !student.classGroupId : student.classGroupId === filters.classGroupId));
}

export function studentClassGroupOptions(state: AcademicState, filters: StudentAcademicFilters, academicYear: number) {
  const codes = new Map<string, number>();
  for (const group of state.classGroups) codes.set(group.code, (codes.get(group.code) || 0) + 1);
  return state.classGroups.flatMap((group) => {
    const path = academicPath(state, 'majors', group.majorId);
    if (!matchesAcademicHierarchy(path, filters) || (filters.admissionYear && group.admissionYear !== Number(filters.admissionYear))) return [];
    const year = calculateYearLevelFromAdmissionYear(group.admissionYear, academicYear);
    if (filters.yearLevel && (!year.isValid || year.yearLevel !== Number(filters.yearLevel))) return [];
    const context = (codes.get(group.code) || 0) > 1
      ? ` · ปีที่เข้าศึกษา ${getAdmissionCode(group.admissionYear)} · ${path?.major?.code || '—'}` : '';
    return [{ id: group.id, label: group.code + (group.name ? ` · ${group.name}` : '') + context }];
  });
}

export function reconcileStudentAcademicFilters(
  state: AcademicState, filters: StudentAcademicFilters, academicYear: number, preferYearLevel = false,
): StudentAcademicFilters {
  let next = filters;
  if (filters.admissionYear && filters.yearLevel) {
    const derived = calculateYearLevelFromAdmissionYear(Number(filters.admissionYear), academicYear);
    if (!derived.isValid || derived.yearLevel !== Number(filters.yearLevel)) {
      next = preferYearLevel ? { ...filters, admissionYear: '' } : { ...filters, yearLevel: '' };
    }
  }
  if (next.classGroupId && next.classGroupId !== unassignedClassGroup
    && !studentClassGroupOptions(state, next, academicYear).some(({ id }) => id === next.classGroupId)) {
    return { ...next, classGroupId: '' };
  }
  return next;
}
