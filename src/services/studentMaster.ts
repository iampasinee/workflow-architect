import type { Student } from '../types';
import type { AcademicState } from '../types/academic';
import type { MockAuthUser } from '../types/auth';
import { calculateYearLevelFromAdmissionYear } from '../utils/academicYear';
import { isAcademicPathActive, studentAcademicFields, validateStudentClassGroup } from './academicState';
import { normalizeAuthEmail, normalizeStudentCode, parseStudentUniversityEmail } from './authState';

export const normalizeStudentName = (name: string) => name.trim().replace(/\s+/g, ' ');

export interface StudentImportContext {
  majorId: string;
  admissionYear: number;
  classGroupId?: string;
}

type StudentIdentity = Pick<Student, 'studentCode' | 'fullName' | 'email'>;

export const studentIdentityMatches = (identity: StudentIdentity, student: Student) =>
  normalizeStudentCode(student.studentCode) === identity.studentCode || normalizeAuthEmail(student.email) === identity.email;

export function studentIdentityError(identity: StudentIdentity): string | undefined {
  if (!/^\d{10,15}$/.test(identity.studentCode)) return 'รหัสนักศึกษาต้องมี 10–15 หลัก';
  if (normalizeStudentName(identity.fullName).split(' ').length < 2) return 'กรุณาระบุทั้งชื่อและนามสกุล';
  if (parseStudentUniversityEmail(identity.email)?.studentId !== identity.studentCode) {
    return 'อีเมลมหาวิทยาลัยต้องขึ้นต้นด้วย s ตามด้วยรหัสนักศึกษาและลงท้าย @email.kmutnb.ac.th';
  }
}

export function studentAcademicError(academic: AcademicState, scope: StudentImportContext): string | undefined {
  if (!isAcademicPathActive(academic, 'majors', scope.majorId)) return 'กรุณาเลือกสาขาวิชาที่เปิดใช้งาน';
  const year = calculateYearLevelFromAdmissionYear(scope.admissionYear);
  return year.errorMessage || validateStudentClassGroup(academic, scope);
}

export function createStudentMaster(identity: StudentIdentity, scope: StudentImportContext, academic: AcademicState): Student {
  const fullName = normalizeStudentName(identity.fullName);
  const [firstName, ...surname] = fullName.split(' ');
  const student: Student = {
    id: crypto.randomUUID(), fullName, firstName, lastName: surname.join(' '),
    studentCode: normalizeStudentCode(identity.studentCode), email: normalizeAuthEmail(identity.email),
    ...scope, year: calculateYearLevelFromAdmissionYear(scope.admissionYear).yearLevel,
    faculty: '', department: '', faceReferenceUrl: '', faceReferenceStatus: 'missing',
    accountStatus: 'active', isFirstTime: true,
  };
  return { ...student, ...studentAcademicFields(academic, student) };
}

export function studentAccountStatus(student: Student, accounts: MockAuthUser[]) {
  const account = accounts.find((user) => user.role === 'student' && user.subjectId === student.id);
  const faceEnrolled = account?.faceEnrollmentStatus === 'verified_mock';
  return { registered: Boolean(account?.registered && faceEnrolled), faceEnrolled };
}

export function studentRegistrationError(account: MockAuthUser, students: Student[], academic: AcademicState): string | undefined {
  if (account.role !== 'student') return 'ประเภทบัญชีไม่ตรงกับนักศึกษา';
  const parsed = parseStudentUniversityEmail(account.email);
  const student = students.find((item) => item.id === account.subjectId);
  const matchingStudents = parsed && students.filter((item) =>
    normalizeStudentCode(item.studentCode) === parsed.studentId || normalizeAuthEmail(item.email) === normalizeAuthEmail(account.email));
  if (!parsed || !student || matchingStudents?.length !== 1 || student.accountStatus !== 'active' ||
      normalizeStudentCode(student.studentCode) !== parsed.studentId || normalizeAuthEmail(student.email) !== normalizeAuthEmail(account.email)) {
    return 'ไม่พบข้อมูลนักศึกษาที่มีสิทธิ์ลงทะเบียน กรุณาติดต่อผู้ดูแลระบบ';
  }
  if (studentAcademicError(academic, { ...student, majorId: student.majorId || '', admissionYear: student.admissionYear || 0 })) {
    return 'ข้อมูลวิชาการยังไม่พร้อมลงทะเบียน กรุณาติดต่อผู้ดูแลระบบ';
  }
}
