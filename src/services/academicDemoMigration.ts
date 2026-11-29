import legacyDemo from '../data/legacyAcademicDemo.json' with { type: 'json' };
import { academicStructure } from '../data/academicStructure';
import { initialStudents, initialTeachers } from '../data/initialData';
import type { Student, Teacher } from '../types';
import type { AcademicRecord, AcademicState } from '../types/academic';
import type { MockAuthUser } from '../types/auth';
import { withoutStudentYear } from '../utils/academicYear';
import { createInitialAcademicState, validateStudentClassGroup } from './academicState';
import { mockAuthStorageKey, normalizeAuthEmail, normalizeStudentCode } from './authState';
import { isRecord, readCollection, type openPersistence } from './browserPersistence';
import { examDraftStorageKey } from './examWizard';

const academicKey = 'securelab_academic_state';
const schemaKey = 'securelab_academic_schema_version';
const studentKey = 'securelab_students';
const teacherKey = 'securelab_teachers';
const originalsKey = 'securelab_migration_originals_v1';
const retiredDepartmentIds = ['dep_002', 'dep_003'];
const retiredMajorIds = ['prog_003', 'prog_004'];

// Compare full legacy records, independent of object key order.
const canonical = (value: unknown): string => {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (isRecord(value)) return '{' + Object.keys(value).filter((key) => value[key] !== undefined).sort()
    .map((key) => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  return JSON.stringify(value);
};
const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);

const previousMajorNames = new Map([
  ['program_iti', 'สาขาวิชาเทคโนโลยีสารสนเทศ (ต่อเนื่อง)'],
  ['program_inet', 'สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย (เทียบโอน)'],
  ['program_itt', 'สาขาวิชาเทคโนโลยีสารสนเทศ (เทียบโอน)'],
]);

export function upgradeDemoMajorNames(storage: Storage, persistence: ReturnType<typeof openPersistence>) {
  if (!/^[5-6]$/.test(storage.getItem(schemaKey) || '')) return;
  const academic = readCollection<AcademicState | null>(storage, academicKey, null);
  if (!academic || !Array.isArray(academic.majors)) return;
  const target = createInitialAcademicState();
  const majors = academic.majors.map((major) => {
    const previousName = previousMajorNames.get(major.id);
    const desired = target.majors.find((item) => item.id === major.id);
    return previousName && desired && same(major, { ...desired, name: previousName })
      ? { ...major, name: desired.name }
      : major;
  });
  if (majors.some((major, index) => major !== academic.majors[index])) {
    const originals = JSON.parse(storage.getItem(originalsKey) || '{}') as Record<string, string>;
    originals['fe012:' + academicKey] = storage.getItem(academicKey)!;
    persistence.commit({
      [originalsKey]: JSON.stringify(originals),
      [academicKey]: JSON.stringify({ ...academic, majors }),
      [schemaKey]: '7',
    });
  }
}

function references(value: unknown, ids: Set<string>): boolean {
  if (typeof value === 'string') return ids.has(value);
  if (Array.isArray(value)) return value.some((item) => references(item, ids));
  return isRecord(value) && Object.values(value).some((item) => references(item, ids));
}

export function remainingLegacyAcademicIds(state: AcademicState): string[] {
  return [...state.departments, ...state.majors]
    .filter((record) => [...retiredDepartmentIds, ...retiredMajorIds].includes(record.id))
    .map((record) => record.id);
}

export function upgradeLegacyAcademicDemo(storage: Storage, persistence: ReturnType<typeof openPersistence>) {
  if (storage.getItem(schemaKey) !== '5') return;
  const original = readCollection<AcademicState | null>(storage, academicKey, null);
  if (!original || !Array.isArray(original.majors) || !remainingLegacyAcademicIds(original).length) return;
  const legacy = createInitialAcademicState(academicStructure);
  const target = createInitialAcademicState();
  if (!original.faculties.some((record) => record.id === legacy.faculties[0].id) ||
      !original.departments.some((record) => record.id === 'department_it' && record.facultyId === target.faculties[0].id)) return;

  const students = readCollection<Student[]>(storage, studentKey, []);
  const teachers = readCollection<Teacher[]>(storage, teacherKey, []);
  const accounts = readCollection<MockAuthUser[]>(storage, mockAuthStorageKey, []);
  const protectedData = ['courses', 'exams', 'seat_assignments', 'submissions', 'demo_submission_attempts_v1', 'audit_log', 'violations']
    .map((key) => JSON.parse(storage.getItem('securelab_' + key) || 'null'));
  protectedData.push(JSON.parse(storage.getItem(examDraftStorageKey) || 'null'));

  const nextAccounts = [...accounts];
  const destination = original.classGroups.find((group) => group.id === 'group_005');
  const nextStudents = students.map((student) => {
    const before = legacyDemo.students.find((item) => item.id === student.id);
    const after = initialStudents.find((item) => item.id === student.id);
    if (!before || !after || !same(before, student)) return student;
    if (!original.majors.some((major) => major.id === after.majorId && major.departmentId === 'department_it') ||
        validateStudentClassGroup(original, after, false)) return student;
    const changesAcademicIdentity = before.majorId !== after.majorId || before.classGroupId !== after.classGroupId ||
      before.admissionYear !== after.admissionYear;
    if (changesAcademicIdentity && (!same(destination, target.classGroups.find((group) => group.id === after.classGroupId)) ||
        references(protectedData, new Set([before.majorId, before.classGroupId, after.majorId, after.classGroupId])))) return student;
    if (students.some((other) => other.id !== student.id &&
        (normalizeStudentCode(other.studentCode) === after.studentCode || normalizeAuthEmail(other.email) === after.email)) ||
        accounts.some((account) => account.subjectId !== student.id && normalizeAuthEmail(account.email) === after.email)) return student;

    const linked = accounts.filter((account) => account.subjectId === student.id);
    if (linked.length > 1) return student;
    const account = linked[0];
    if (account) {
      const demoAccountId = student.id === 'std_0001' ? 'auth_student_new'
        : student.id === 'std_0002' ? 'auth_student_registered' : 'auth_roster_' + student.id;
      const email = normalizeAuthEmail(account.email);
      const knownEmail = email === after.email || email === 's' + before.studentCode + '@email.kmutnb.ac.th' ||
        (student.id === 'std_0002' && email === before.studentCode + '@email.kmutnb.ac.th');
      if (account.role !== 'student' || account.id !== demoAccountId || !knownEmail) return student;
      nextAccounts[accounts.indexOf(account)] = { ...account, email: after.email };
    }
    return {
      ...student, studentCode: after.studentCode, email: after.email, majorId: after.majorId,
      admissionYear: after.admissionYear, classGroupId: after.classGroupId,
    };
  });
  const nextTeachers = teachers.map((teacher) => {
    if (teacher.id !== 'tch_0002' || !same(teacher, legacyDemo.teachers.find((item) => item.id === teacher.id))) return teacher;
    const after = initialTeachers.find((item) => item.id === teacher.id)!;
    return { ...teacher, departmentId: after.departmentId, department: after.department };
  });
  const canRetire = (record: AcademicRecord, seed: AcademicRecord[], consumers: unknown[]) =>
    seed.some((item) => same(record, item)) &&
    !references(consumers, new Set([record.id, record.name, record.code]));
  const consumers = [...protectedData, nextStudents, nextTeachers];
  const classGroups = original.classGroups.filter((group) => !retiredMajorIds.includes(group.majorId) ||
    !canRetire(group, legacy.classGroups, consumers));
  const majors = original.majors.filter((major) => !retiredMajorIds.includes(major.id) ||
    !canRetire(major, legacy.majors, [...consumers, classGroups]));
  for (const desired of target.majors) {
    const index = majors.findIndex((major) => major.id === desired.id);
    if (index < 0 && ['program_iti', 'program_itt'].includes(desired.id) &&
        !majors.some((major) => major.departmentId === 'department_it' && major.code.trim().toUpperCase() === desired.code)) {
      majors.push(desired);
    } else if (index >= 0 && legacy.majors.some((major) => same(major, majors[index]))) {
      majors[index] = desired;
    }
  }
  const departments = original.departments.filter((department) => !retiredDepartmentIds.includes(department.id) ||
    !canRetire(department, legacy.departments, [...consumers, majors]));
  const next: AcademicState = { ...original, departments, majors, classGroups };
  const writes: Record<string, string> = { [academicKey]: JSON.stringify(next) };
  const originals = JSON.parse(storage.getItem(originalsKey) || '{}') as Record<string, string>;
  originals['fe011:' + academicKey] = storage.getItem(academicKey)!;
  if (!same(students, nextStudents)) {
    writes[studentKey] = JSON.stringify(nextStudents.map(withoutStudentYear));
    originals['fe011:' + studentKey] = storage.getItem(studentKey)!;
  }
  if (!same(teachers, nextTeachers)) {
    writes[teacherKey] = JSON.stringify(nextTeachers);
    originals['fe011:' + teacherKey] = storage.getItem(teacherKey)!;
  }
  if (!same(accounts, nextAccounts)) {
    writes[mockAuthStorageKey] = JSON.stringify(nextAccounts);
    originals['fe011:' + mockAuthStorageKey] = JSON.stringify(accounts.map(({ id, email }) => ({ id, email })));
  }
  persistence.commit({ [originalsKey]: JSON.stringify(originals), ...writes, [schemaKey]: '6' });
}
