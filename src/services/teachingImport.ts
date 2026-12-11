import type { Course, Teacher } from '../types';
import type { AcademicState } from '../types/academic';
import type { CourseInput, CourseTerm, SectionInput } from '../types/course';
import { normalizeAuthEmail } from './authState';
import { buildCourseRecord, isInCourseTerm, normalizeCourseCode, validateCourseInput, validateSectionInput } from './courseState';
import { readCsvFile } from './csvImport';
import { allocateEntityId } from './entityIdentity';
import { readImportWorksheet } from './rosterImport';
import { appendTeachingSections, maxTeachingBatchSections } from './teachingAssignment';

export const teachingImportHeaders = ['courseCode', 'courseName', 'sectionNumber', 'primaryTeacherEmail', 'coTeacherEmails'] as const;
export type TeachingImportTable = unknown[][];
export interface TeachingImportScope extends CourseTerm {
  createMissing: boolean;
  facultyId: string;
}
type CourseResult = 'EXISTING_COURSE_MATCH' | 'COURSE_IDENTITY_CONFLICT' | 'UNKNOWN_COURSE';
type SectionResult = 'NEW_SECTION' | 'EXISTING_SECTION_MATCH' | 'DUPLICATE_IN_FILE' | 'SECTION_CONFLICT' | 'INVALID';

export async function readTeachingImport(file: File): Promise<TeachingImportTable> {
  if (/\.csv$/i.test(file.name)) return readCsvFile(file);
  if (/\.xlsx$/i.test(file.name)) return readImportWorksheet(file);
  throw new Error('รองรับเฉพาะไฟล์ CSV และ Excel (.xlsx)');
}

const text = (cell: unknown) => typeof cell === 'string' ? cell.trim() : '';
const normalizedTeacherList = (ids: string[] = []) => [...ids].sort().join(';');

export function reviewTeachingImport(
  table: TeachingImportTable, courses: Course[], teachers: Teacher[], academic: AcademicState, scope: TeachingImportScope,
) {
  const headers = (table[0] || []).map(text);
  const required = teachingImportHeaders.slice(0, 4);
  if (required.some((header) => !headers.includes(header)) ||
      headers.some((header) => !teachingImportHeaders.some((expected) => header === expected)) ||
      new Set(headers).size !== headers.length) throw new Error('หัวคอลัมน์ไม่ตรงกับไฟล์ตัวอย่าง');
  const rawRows = table.slice(1).filter((row) => row.some((cell) => cell != null && cell !== ''));
  if (!rawRows.length || rawRows.length > maxTeachingBatchSections) {
    throw new Error(`ไฟล์ต้องมีข้อมูล 1–${maxTeachingBatchSections} รายการ`);
  }
  const column = (row: unknown[], name: typeof teachingImportHeaders[number]) => row[headers.indexOf(name)];
  const rows = rawRows.map((row, index) => {
    const rawCode = column(row, 'courseCode');
    const number = column(row, 'sectionNumber');
    const primary = column(row, 'primaryTeacherEmail');
    const co = column(row, 'coTeacherEmails');
    const numberText = typeof number === 'number' ? String(number) : text(number);
    return {
      line: index + 2, code: normalizeCourseCode(text(rawCode)), name: text(column(row, 'courseName')),
      sectionNumber: /^\d+$/.test(numberText) ? Number(numberText) : 0,
      primary: normalizeAuthEmail(text(primary)),
      co: text(co) ? text(co).split(';').map(normalizeAuthEmail) : [],
      typeError: typeof rawCode !== 'string' || (co != null && typeof co !== 'string') || row.length > headers.length,
    };
  });
  const coursesByCode = new Map<string, Course[]>();
  for (const course of courses) {
    const code = normalizeCourseCode(course.courseCode);
    coursesByCode.set(code, [...(coursesByCode.get(code) || []), course]);
  }
  const teachersByEmail = new Map<string, Teacher[]>();
  for (const teacher of teachers) {
    const email = normalizeAuthEmail(teacher.email);
    teachersByEmail.set(email, [...(teachersByEmail.get(email) || []), teacher]);
  }
  const allNames = new Map<string, Set<string>>();
  const allAssignments = new Map<string, Set<string>>();
  for (const row of rows) {
    const names = allNames.get(row.code) || new Set<string>();
    names.add(row.name);
    allNames.set(row.code, names);
    const key = `${row.code}:${row.sectionNumber}`;
    const assignments = allAssignments.get(key) || new Set<string>();
    assignments.add(JSON.stringify([row.primary, normalizedTeacherList(row.co)]));
    allAssignments.set(key, assignments);
  }
  const seen = new Set<string>();
  const proposed = new Map<string, CourseInput>();
  const previews = rows.map((row) => {
    const matches = coursesByCode.get(row.code) || [];
    const course = matches[0];
    const courseResult: CourseResult = matches.length > 1 || (allNames.get(row.code)?.size || 0) > 1 ||
      (course && course.courseName.trim() !== row.name) ? 'COURSE_IDENTITY_CONFLICT' : course ? 'EXISTING_COURSE_MATCH' : 'UNKNOWN_COURSE';
    const result = (sectionResult: SectionResult, error = '', unknownTeacher = false, section?: SectionInput) =>
      ({ ...row, courseResult, sectionResult, error, unknownTeacher, section });
    if (row.typeError) return result('INVALID', 'รหัสวิชาต้องเป็นข้อความ และคอลัมน์ต้องตรงกับตัวอย่าง');
    if (courseResult === 'COURSE_IDENTITY_CONFLICT') return result('INVALID', 'รหัสหรือชื่อวิชาขัดแย้งกับข้อมูลเดิมหรือแถวอื่นในไฟล์');
    if (!Number.isSafeInteger(row.sectionNumber) || row.sectionNumber < 1) return result('INVALID', 'หมายเลขตอนเรียนต้องเป็นจำนวนเต็มบวก');
    if (course && course.status !== 'active') return result('INVALID', 'รายวิชานี้ปิดใช้งาน');
    const matchesPrimary = teachersByEmail.get(row.primary) || [];
    const matchesCo = row.co.map((email) => teachersByEmail.get(email) || []);
    if (!row.primary || [matchesPrimary, ...matchesCo].some((matches) => matches.length !== 1 || matches[0].accountStatus !== 'active')) {
      return result('INVALID', 'ไม่พบอาจารย์ที่เปิดใช้งานและระบุอีเมลได้เพียงหนึ่งบัญชี', true);
    }
    const primaryTeacherId = matchesPrimary[0].id;
    const coTeacherIds = matchesCo.map(([teacher]) => teacher.id);
    if (new Set(coTeacherIds).size !== coTeacherIds.length || coTeacherIds.includes(primaryTeacherId)) {
      return result('INVALID', 'อาจารย์ผู้สอนหลักและผู้สอนร่วมต้องเป็นคนละบัญชี ผู้สอนร่วมต้องไม่ซ้ำกัน');
    }
    const key = `${row.code}:${row.sectionNumber}`;
    if ((allAssignments.get(key)?.size || 0) > 1) return result('SECTION_CONFLICT', 'หมายเลขตอนเรียนซ้ำในไฟล์และผู้สอนไม่ตรงกัน');
    const existingSections = course?.sections.filter((item) => isInCourseTerm(item, scope) && Number(item.sectionNumber || item.sectionNo) === row.sectionNumber) || [];
    if (existingSections.length > 1) return result('SECTION_CONFLICT', 'พบตอนเรียนเดิมมากกว่าหนึ่งรายการ กรุณาตรวจสอบข้อมูลเดิม');
    const [existing] = existingSections;
    if (existing && ((existing.primaryTeacherId || existing.teacherId) !== primaryTeacherId ||
        normalizedTeacherList(existing.coTeacherIds) !== normalizedTeacherList(coTeacherIds))) {
      return result('SECTION_CONFLICT', 'ตอนเรียนนี้มีอยู่แล้วและผู้สอนไม่ตรงกับไฟล์');
    }
    if (seen.has(key)) return result('DUPLICATE_IN_FILE');
    seen.add(key);
    if (existing) return result('EXISTING_SECTION_MATCH');
    let target = course;
    let newCourse: CourseInput | undefined;
    if (!target) {
      if (!scope.createMissing) return result('INVALID', 'ไม่พบรายวิชา กรุณาอนุมัติสร้างรายวิชาใหม่และเลือกคณะ');
      const input: CourseInput = { code: row.code, name: row.name, facultyId: scope.facultyId, status: 'active' };
      const error = validateCourseInput(courses, academic, input);
      if (error) return result('INVALID', error);
      target = buildCourseRecord(academic, input, `preview:${row.code}`);
      newCourse = input;
    }
    const section: SectionInput = {
      courseId: target.id, academicYear: scope.academicYear, semester: scope.semester, sectionNumber: row.sectionNumber,
      primaryTeacherId, coTeacherIds, cohorts: [], rosterStatus: 'pending', status: 'active',
    };
    const error = validateSectionInput(course ? courses : [...courses, target], academic, teachers, section);
    if (error) return result('INVALID', error);
    if (newCourse) proposed.set(row.code, newCourse);
    return result('NEW_SECTION', '', false, section);
  });
  return { rows: previews, proposed };
}

export function buildTeachingImport(
  table: TeachingImportTable, courses: Course[], teachers: Teacher[], academic: AcademicState, scope: TeachingImportScope,
) {
  const { rows, proposed } = reviewTeachingImport(table, courses, teachers, academic, scope);
  const failure = rows.find((row) => row.error);
  if (failure) throw new Error(`แถว ${failure.line} · ${failure.error}`);
  const ids = new Set(courses.map((course) => course.id));
  const newIds = new Map<string, string>();
  const newCourses = [...proposed].map(([code, input]) => {
    const id = allocateEntityId('crs', ids);
    ids.add(id);
    newIds.set(code, id);
    return buildCourseRecord(academic, input, id);
  });
  const sections = rows.flatMap((row) => row.section ? [{ ...row.section, courseId: newIds.get(row.code) || row.section.courseId }] : []);
  return { courses: appendTeachingSections([...newCourses, ...courses], sections), createdCourses: newCourses.length, createdSections: sections.length, skipped: rows.length - sections.length };
}
