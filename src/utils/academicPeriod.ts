import type { Course, Section } from '../types';
import type { CourseSemester, CourseTerm } from '../types/course';

export interface AcademicPeriodFilter {
  academicYear: string;
  semester: CourseSemester | '';
}

export function matchesAcademicPeriod(section: Section, filter: AcademicPeriodFilter): boolean {
  return (!filter.academicYear || section.academicYear === Number(filter.academicYear))
    && (!filter.semester || String(section.semester) === String(filter.semester));
}

export const formatAcademicPeriod = (period: Pick<Section, 'academicYear' | 'semester'> | CourseTerm) =>
  `${formatSemester(period.semester)} / ${period.academicYear}`;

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

export function academicPeriodYears(courses: Course[], currentYear: number): number[] {
  return [...new Set([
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
