import type { Course, Student } from '../types';
import type { AcademicState } from '../types/academic';
import type { MockAuthUser } from '../types/auth';
import { configureSectionRoster, conflictingSectionMembership, findSection, requireTeacherRosterSection, reviewSectionMembership, studentMatchesSection } from './courseState';
import { reviewExistingRosterIdentities, reviewNewStudents } from './rosterImport';
import { createStudentMaster, type StudentImportContext } from './studentMaster';

export const sectionImportLabels = {
  NEW_MASTER_AND_MEMBERSHIP: 'สร้างข้อมูลนักศึกษาและเพิ่มเข้าตอนเรียน',
  EXISTING_MASTER_NEW_MEMBERSHIP: 'เพิ่มจากข้อมูลนักศึกษาเดิม',
  EXISTING_MEMBERSHIP: 'อยู่ในตอนเรียนแล้ว',
  DUPLICATE_IN_FILE: 'แถวซ้ำในไฟล์',
  SECTION_CONFLICT: 'รายชื่อขัดแย้งกับตอนเรียนอื่น',
  IDENTITY_CONFLICT: 'ข้อมูลตัวตนขัดแย้ง',
  INVALID: 'ข้อมูลไม่ถูกต้อง',
};

export function reviewSectionRosterImport(
  table: string[][], courses: Course[], students: Student[], accounts: MockAuthUser[], academic: AcademicState,
  sectionId: string, scope: StudentImportContext,
) {
  const located = findSection(courses, sectionId);
  if (!located || located.course.status !== 'active' || located.section.status === 'inactive') {
    throw new Error('กรุณาเลือกตอนเรียนที่เปิดใช้งาน');
  }
  const { course, section } = located;
  return reviewNewStudents(table, students, accounts, academic, scope, true).map((row) => {
    const classify = (status: keyof typeof sectionImportLabels, error = '') => ({ ...row, status, error });
    if (row.status === 'DUPLICATE_IN_FILE') return classify('DUPLICATE_IN_FILE');
    if (row.error) return classify(row.status === 'IDENTITY_CONFLICT' ? 'IDENTITY_CONFLICT' : 'INVALID', row.error);
    const identity = row.student || { ...scope, id: '' };
    if (section.excludedStudentIds?.includes(identity.id)) return classify('INVALID', 'เคยยกเว้นจากตอนเรียนนี้ กรุณาปรับข้อยกเว้นในหน้าจัดรายชื่อก่อน');
    const conflict = conflictingSectionMembership(course, section, identity);
    if (conflict) return classify('SECTION_CONFLICT', `นักศึกษาอยู่ในตอนเรียนที่ ${conflict.sectionNo} ของรายวิชาเดียวกัน กรุณาใช้การย้ายตอนเรียน`);
    if (row.student && studentMatchesSection(row.student, section)) return classify('EXISTING_MEMBERSHIP');
    if (row.student && row.student.accountStatus !== 'active') return classify('INVALID', 'นักศึกษาเดิมไม่ได้อยู่ในสถานะเปิดใช้งาน');
    return classify(row.student ? 'EXISTING_MASTER_NEW_MEMBERSHIP' : 'NEW_MASTER_AND_MEMBERSHIP');
  });
}

export const teacherSectionImportLabels = {
  ELIGIBLE: 'พร้อมเพิ่ม',
  EXISTING_MEMBERSHIP: 'อยู่ในตอนเรียนแล้ว',
  DUPLICATE_IN_FILE: 'แถวซ้ำในไฟล์',
  NOT_FOUND: 'ไม่พบนักศึกษา',
  INELIGIBLE: 'นักศึกษาไม่มีสิทธิ์',
  SECTION_CONFLICT: sectionImportLabels.SECTION_CONFLICT,
  IDENTITY_CONFLICT: sectionImportLabels.IDENTITY_CONFLICT,
  INVALID: sectionImportLabels.INVALID,
};

export function reviewTeacherSectionImport(table: string[][], courses: Course[], students: Student[], sectionId: string, teacherId: string) {
  const { course, section } = requireTeacherRosterSection(courses, sectionId, teacherId);
  return reviewExistingRosterIdentities(table, students).map((row) => {
    if (row.status !== 'MATCHED') return row;
    const membership = reviewSectionMembership(course, section, row.student);
    return {
      ...row,
      status: membership.status,
      error: membership.status === 'EXISTING_MEMBERSHIP' ? '' : membership.error,
    };
  });
}

export function buildSectionRosterImport(
  table: string[][], courses: Course[], students: Student[], accounts: MockAuthUser[], academic: AcademicState,
  sectionId: string, scope: StudentImportContext,
) {
  const rows = reviewSectionRosterImport(table, courses, students, accounts, academic, sectionId, scope);
  const invalid = rows.find((row) => row.error);
  if (invalid) throw new Error(`แถว ${invalid.line} · ${invalid.error}`);
  const section = findSection(courses, sectionId)!.section;
  const created: Student[] = [];
  const members: string[] = [];
  for (const row of rows) {
    if (row.status === 'NEW_MASTER_AND_MEMBERSHIP') {
      const student = createStudentMaster(row, scope, academic);
      created.push(student);
      // A whole cohort may already include the new Student when its Master appears.
      if (!studentMatchesSection(student, section)) members.push(student.id);
    }
    if (row.status === 'EXISTING_MASTER_NEW_MEMBERSHIP' && row.student) members.push(row.student.id);
  }
  const nextStudents = [...created, ...students];
  const nextCourses = members.length ? configureSectionRoster(courses, academic, nextStudents, sectionId, {
    cohorts: section.cohorts || [],
    includedStudentIds: [...(section.includedStudentIds || []), ...members],
    excludedStudentIds: section.excludedStudentIds || [],
  }) : courses;
  return { students: nextStudents, courses: nextCourses, created: created.length, enrolled: created.length + members.filter((id) => !created.some((student) => student.id === id)).length };
}
