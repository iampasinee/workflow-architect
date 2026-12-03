import type { Course, Section } from '../types';
import type { CourseSemester } from '../types/course';

export const semesterOptions: ReadonlyArray<{ value: CourseSemester; label: string }> = [
  { value: 1, label: 'ภาคเรียนที่ 1' },
  { value: 2, label: 'ภาคเรียนที่ 2' },
  { value: 'summer', label: 'ภาคฤดูร้อน' },
];

export const isCourseSemester = (value: unknown): value is CourseSemester =>
  semesterOptions.some((option) => option.value === value);

export const parseCourseSemester = (value: string) => semesterOptions.find((option) => String(option.value) === value)?.value;

export const formatSemester = (semester: Section['semester'] | undefined) =>
  semesterOptions.find((option) => String(option.value) === String(semester))?.label ||
  (semester === undefined || semester === '' ? '—' : `ภาคเรียนเดิม (${semester})`);

export const normalizeAcademicYear = (year: number) => year > 0 && year < 2500 ? year + 543 : year;

export const isFullAcademicYear = (year: unknown): year is number =>
  typeof year === 'number' && Number.isInteger(year) && year >= 2500 && year <= 9999;

export function academicPeriodYears(courses: Course[], currentYear: number, planningYear?: number | null): number[] {
  return [...new Set([
    planningYear && planningYear > currentYear ? planningYear : 0,
    currentYear + 1,
    currentYear,
    currentYear - 1,
    currentYear - 2,
    currentYear - 3,
    ...courses.flatMap((course) => [
      ...course.sections.map((section) => normalizeAcademicYear(section.academicYear)),
      ...(course.plannedTerms || []).map((term) => term.academicYear),
    ]),
  ])].filter(isFullAcademicYear).sort((a, b) => b - a);
}
