import type { Course } from '../types';
import type { AcademicState } from '../types/academic';
import type { CourseInput } from '../types/course';
import { normalizeCourseCode, validateCourseInput } from './courseState';

export const courseCsvHeaders = ['courseCode', 'courseName'] as const;
export type CourseImportScope = Pick<CourseInput, 'facultyId'>;
export type CourseImportStatus = 'NEW_VALID' | 'EXISTING_MATCH' | 'DUPLICATE_IN_FILE' | 'CONFLICT' | 'INVALID';

export interface CourseImportRow {
  rowNumber: number;
  input: CourseInput;
  status: CourseImportStatus;
  error?: string;
}

export function reviewCourseImport(table: string[][], courses: Course[], academic: AcademicState, scope: CourseImportScope): CourseImportRow[] {
  const headers = (table[0] || []).map((cell) => cell.trim());
  const codeIndex = headers.indexOf(courseCsvHeaders[0]);
  const nameIndex = headers.indexOf(courseCsvHeaders[1]);
  if (headers.length !== courseCsvHeaders.length || codeIndex < 0 || nameIndex < 0) {
    throw new Error('ไฟล์ต้องมีหัวคอลัมน์ courseCode และ courseName กรุณาตรวจสอบไฟล์ตัวอย่าง');
  }
  if (table.length < 2) throw new Error('ไฟล์ไม่มีข้อมูลรายวิชา');

  const existingByCode = new Map<string, Course[]>();
  for (const course of courses) {
    const code = normalizeCourseCode(course.courseCode);
    const records = existingByCode.get(code) || [];
    records.push(course);
    existingByCode.set(code, records);
  }

  const rows = table.slice(1).map((cells, index) => ({
    rowNumber: index + 2,
    input: {
      facultyId: scope.facultyId,
      code: normalizeCourseCode(cells[codeIndex] || ''),
      name: (cells[nameIndex] || '').trim(),
      status: 'active' as const,
    },
    shapeError: cells.length !== headers.length,
  }));

  const namesByCode = new Map<string, Set<string>>();
  for (const { input, shapeError } of rows) {
    if (!input.code || !input.name || shapeError) continue;
    const names = namesByCode.get(input.code) || new Set<string>();
    names.add(input.name);
    namesByCode.set(input.code, names);
  }

  const reviewedCodes = new Set<string>();
  return rows.map(({ rowNumber, input, shapeError }) => {
    const result = (status: CourseImportStatus, error?: string) => ({ rowNumber, input, status, error });
    if (shapeError) return result('INVALID', 'แต่ละรายการต้องมี 2 คอลัมน์');
    const validationError = validateCourseInput([], academic, input);
    if (validationError) return result('INVALID', validationError);
    if ((namesByCode.get(input.code)?.size || 0) > 1) return result('CONFLICT', 'รหัสวิชาซ้ำในไฟล์แต่ชื่อวิชาไม่ตรงกัน');

    const matches = existingByCode.get(input.code) || [];
    const [existing] = matches;
    if (matches.length > 1 || (existing && (
      existing.courseName.trim() !== input.name ||
      existing.facultyId !== input.facultyId
    ))) {
      return result('CONFLICT', 'รหัสวิชานี้มีอยู่แล้ว แต่ชื่อวิชาหรือคณะไม่ตรงกับข้อมูลเดิม');
    }
    if (reviewedCodes.has(input.code)) return result('DUPLICATE_IN_FILE');
    reviewedCodes.add(input.code);
    return result(existing ? 'EXISTING_MATCH' : 'NEW_VALID');
  });
}
