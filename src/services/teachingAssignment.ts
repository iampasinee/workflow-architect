import type { Course, Teacher } from '../types';
import type { AcademicState } from '../types/academic';
import type { CourseTerm, SectionInput, TeachingAssignmentInput } from '../types/course';
import { buildSectionRecord, isInCourseTerm, sectionIdOf, validateSectionInput } from './courseState';
import { allocateEntityId } from './entityIdentity';

// A draft renders one editable row and writes one stored record per Section.
export const maxTeachingBatchSections = 500;

export function nextSectionNumbers(course: Course, term: CourseTerm, count: number): number[] {
  const highest = course.sections.filter((section) => isInCourseTerm(section, term))
    .reduce((max, section) => Math.max(max, Number(section.sectionNumber || section.sectionNo) || 0), 0);
  return Array.from({ length: count }, (_, index) => highest + index + 1);
}

export function reviewTeachingAssignment(courses: Course[], academic: AcademicState, teachers: Teacher[], draft: TeachingAssignmentInput) {
  const problems: string[] = [];
  const rows: SectionInput[] = [];
  const total = draft.courses.reduce((count, course) => count + course.sections.length, 0);
  if (!total || draft.courses.some((course) => !course.sections.length)) problems.push('กรุณาเลือกอย่างน้อยหนึ่งตอนเรียนต่อรายวิชา');
  if (total > maxTeachingBatchSections) problems.push(`แบ่งการบันทึกเป็นชุดละไม่เกิน ${maxTeachingBatchSections} ตอนเรียน`);
  if (new Set(draft.courses.map((course) => course.courseId)).size !== draft.courses.length) problems.push('มีรายวิชาซ้ำในรายการ');
  if (problems.length) return { rows, problems };
  const { academicYear, semester, primaryTeacherId } = draft;
  for (const draftCourse of draft.courses) {
    const course = courses.find((item) => item.id === draftCourse.courseId);
    const nextNumbers = course ? nextSectionNumbers(course, draft, draftCourse.sections.length) : [];
    const usedNumbers = new Set<number>();
    for (const [index, item] of draftCourse.sections.entries()) {
      const input: SectionInput = {
        ...item, courseId: draftCourse.courseId, primaryTeacherId, academicYear, semester,
        status: 'active', cohorts: [], rosterStatus: 'pending',
      };
      rows.push(input);
      const error = usedNumbers.has(item.sectionNumber)
        ? 'หมายเลขตอนเรียนซ้ำในรายการ'
        : validateSectionInput(courses, academic, teachers, input) ||
          (item.sectionNumber !== nextNumbers[index] ? 'หมายเลขที่เสนอเปลี่ยนแล้ว กรุณาตรวจร่างอีกครั้ง' : undefined);
      if (error) problems.push(`${course?.courseCode || 'รายวิชา'} · ตอนเรียน ${item.sectionNumber || '—'} · ${error}`);
      usedNumbers.add(item.sectionNumber);
    }
  }
  return { rows, problems };
}

export function createTeachingAssignment(courses: Course[], academic: AcademicState, teachers: Teacher[], draft: TeachingAssignmentInput) {
  const { rows, problems } = reviewTeachingAssignment(courses, academic, teachers, draft);
  if (problems.length) throw new Error(problems[0]);
  return { courses: appendTeachingSections(courses, rows), created: rows.length };
}

export function appendTeachingSections(courses: Course[], rows: SectionInput[]): Course[] {
  const ids = new Set(courses.flatMap((course) => course.sections.map((section) => sectionIdOf(course.id, section))));
  const added = new Map<string, Course['sections']>();
  for (const row of rows) {
    const id = allocateEntityId('sec', ids);
    ids.add(id);
    const records = added.get(row.courseId) || [];
    records.push(buildSectionRecord(row, id));
    added.set(row.courseId, records);
  }
  return courses.map((course) => {
    const sections = added.get(course.id);
    return sections ? { ...course, sections: [...course.sections, ...sections], updatedAt: sections.at(-1)?.updatedAt } : course;
  });
}
