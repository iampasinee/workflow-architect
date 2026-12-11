import { AcademicState } from '../types/academic';
import { Course, ExamSession, Section, SectionCohort, Student, Teacher } from '../types';
import { CourseInput, CourseTerm, LocatedSection, SectionInput, SectionRosterInput } from '../types/course';
import { academicSettings } from '../utils/academicYear';
import { academicPeriodYears, isCourseSemester, isFullAcademicYear, normalizeAcademicYear as normalizeYear } from '../utils/academicPeriod';
import { isAcademicPathActive, legacyGroupToCohort } from './academicState';
import { resolveAcademicGroupId } from '../data/academicStructure';
import { getEffectiveExamStatus } from './examStatus';

import { examSection, examReferencesSection, resolveExamSection, sectionIdOf } from './sectionIdentity';
export { sectionIdOf } from './sectionIdentity';

const stamp = '2026-09-17T00:00:00.000Z';
export const courseOfferingSettings = { currentSemester: 1 as const };
export const sectionRosterStatus = (section: Course['sections'][number]) =>
  section.rosterStatus || (section.cohorts?.length || section.includedStudentIds?.length || section.excludedStudentIds?.length ? 'configured' : 'pending');

export const sectionRosterLabel = (section: Course['sections'][number]) =>
  sectionRosterStatus(section) === 'configured' ? 'จัดรายชื่อแล้ว' : 'ยังไม่ได้จัดรายชื่อ';

export const isInCourseTerm = (section: Pick<Course['sections'][number], 'academicYear' | 'semester'>, term: CourseTerm) =>
  normalizeYear(section.academicYear) === term.academicYear && String(section.semester) === String(term.semester);

export function courseOfferingsForTerm(courses: Course[], term: CourseTerm) {
  return courses.flatMap((course) => {
    const sections = course.sections.filter((section) => isInCourseTerm(section, term));
    const planned = Boolean(course.plannedTerms?.some((item) => isInCourseTerm(item, term)));
    if (!planned && !sections.length) return [];
    const activeSections = sections.filter((section) => section.status !== 'inactive');
    const teacherIds = [...new Set(activeSections.flatMap((section) =>
      [section.primaryTeacherId || section.teacherId, ...(section.coTeacherIds || [])]).filter(Boolean))];
    const assignedTeacherIds = [...new Set(sections.flatMap((section) =>
      [section.primaryTeacherId || section.teacherId, ...(section.coTeacherIds || [])]).filter(Boolean))];
    const configuredRosters = sections.filter((section) => sectionRosterStatus(section) === 'configured').length;
    return [{ course, sections, activeSections, teacherIds, assignedTeacherIds, planned, configuredRosters }];
  });
}

export function changeCoursePlan(courses: Course[], courseId: string, term: CourseTerm, action: 'add' | 'remove'): Course[] {
  const course = courses.find((item) => item.id === courseId);
  if (!course) throw new Error('ไม่พบรายวิชา');
  if (!isFullAcademicYear(term.academicYear) || !isCourseSemester(term.semester)) throw new Error('ปีหรือภาคการศึกษาไม่ถูกต้อง');
  if (action === 'add' && term.academicYear > academicSettings.currentAcademicYear) throw new Error('ปีการศึกษานี้ยังไม่เริ่ม');
  const offering = courseOfferingsForTerm([course], term)[0];
  if (action === 'add' && (offering || course.status !== 'active')) throw new Error('มีการเปิดสอนในภาคนี้แล้ว หรือรายวิชาปิดใช้งาน');
  if (action === 'remove' && (!offering?.planned || offering.sections.length)) throw new Error('ลบแผนได้เฉพาะภาคที่ยังไม่มีตอนเรียน');
  const plannedTerms = (course.plannedTerms || []).filter((item) => !isInCourseTerm(item, term));
  if (action === 'add') plannedTerms.push(term);
  return courses.map((item) => item.id === courseId ? { ...item, plannedTerms } : item);
}

export const cohortKey = (cohort: SectionCohort) => `${cohort.majorId}:${cohort.admissionYear}`;
const normalizeGroupIds = (ids?: string[]) => [...new Set(ids || [])].sort();
const uniqueCohorts = (cohorts: SectionCohort[]) => {
  const merged = new Map<string, SectionCohort>();
  cohorts.forEach((cohort) => {
    const key = cohortKey(cohort);
    const existing = merged.get(key);
    const groupIds = normalizeGroupIds(cohort.classGroupIds);
    if (!existing || (!existing.classGroupIds?.length && groupIds.length)) {
      if (!existing) merged.set(key, { ...cohort, ...(groupIds.length ? { classGroupIds: groupIds } : {}) });
      return;
    }
    if (!groupIds.length) {
      merged.set(key, { majorId: cohort.majorId, admissionYear: cohort.admissionYear });
      return;
    }
    merged.set(key, { ...existing, classGroupIds: normalizeGroupIds([...(existing.classGroupIds || []), ...groupIds]) });
  });
  return [...merged.values()];
};

export const cohortsOverlap = (left: SectionCohort, right: SectionCohort) => {
  if (cohortKey(left) !== cohortKey(right)) return false;
  const leftGroups = normalizeGroupIds(left.classGroupIds);
  const rightGroups = normalizeGroupIds(right.classGroupIds);
  return !leftGroups.length || !rightGroups.length || leftGroups.some((id) => rightGroups.includes(id));
};

/** Migrates legacy groupIds before discarding legacy academic group records. */
export const migrateCourses = (courses: Course[], academic: AcademicState, legacyAcademic?: unknown): Course[] => {
  return courses.map((course) => {
    const namedFaculty = academic.faculties.filter((item) => item.name === course.faculty);
    const knownFaculty = academic.faculties.find((item) => item.id === course.facultyId) ||
      (namedFaculty.length === 1 ? namedFaculty[0] : undefined);
    const matchingDepartments = academic.departments.filter((item) =>
      (!knownFaculty || item.facultyId === knownFaculty.id) && item.name === course.department);
    const linkedDepartment = academic.departments.find((department) => department.id === course.departmentId);
    const faculty = knownFaculty || academic.faculties.find((item) =>
      item.id === (linkedDepartment || (matchingDepartments.length === 1 ? matchingDepartments[0] : undefined))?.facultyId);
    const department = linkedDepartment?.facultyId === faculty?.id ? linkedDepartment
      : matchingDepartments.length === 1 ? matchingDepartments[0] : undefined;
    const createdAt = course.createdAt || stamp;
    return {
      ...course,
      code: course.courseCode,
      name: course.courseName,
      facultyId: faculty?.id,
      faculty: faculty?.name || course.faculty,
      departmentId: department?.id,
      department: department?.name || course.department,
      createdAt,
      updatedAt: course.updatedAt || createdAt,
      sections: course.sections.map((section) => {
        const academicYear = normalizeYear(section.academicYear);
        const primaryTeacherId = section.primaryTeacherId || section.teacherId;
        const migratedCohorts = section.cohorts?.length
          ? section.cohorts
          : (section.groupIds || []).map((groupId) => {
            const cohort = legacyGroupToCohort(groupId, academic, legacyAcademic);
            if (!cohort) return undefined;
            const canonicalGroupId = resolveAcademicGroupId(groupId);
            const group = academic.classGroups.find((item) => item.id === canonicalGroupId && item.majorId === cohort.majorId && item.admissionYear === cohort.admissionYear);
            return { ...cohort, ...(group ? { classGroupIds: [group.id] } : {}) };
          }).filter((item): item is SectionCohort => Boolean(item));
        const cohorts = uniqueCohorts(migratedCohorts);
        const overrides = normalizeSectionOverrides(section);
        const inferredStatus = sectionRosterStatus({ ...section, ...overrides, cohorts });
        return {
          ...section,
          id: sectionIdOf(course.id, { ...section, academicYear }),
          courseId: course.id,
          sectionNo: String(section.sectionNumber || section.sectionNo),
          sectionNumber: Number(section.sectionNumber || section.sectionNo),
          academicYear,
          primaryTeacherId,
          teacherId: primaryTeacherId,
          coTeacherIds: section.coTeacherIds || [],
          cohorts,
          ...overrides,
          rosterStatus: section.rosterStatus || (inferredStatus === 'configured' ? 'configured' : undefined),
          groupIds: section.groupIds?.some((groupId) => !legacyGroupToCohort(groupId, academic, legacyAcademic)) ? section.groupIds : undefined,
          status: section.status || 'active',
          createdAt: section.createdAt || createdAt,
          updatedAt: section.updatedAt || course.updatedAt || createdAt,
        };
      }),
    };
  });
};

export const findSection = (courses: Course[], sectionId: string): LocatedSection | undefined => {
  for (const course of courses) {
    const section = course.sections.find((item) => sectionIdOf(course.id, item) === sectionId);
    if (section) return { course, section };
  }
};

export const normalizeCourseCode = (code: string) => code.trim().toUpperCase();

export const validateCourseInput = (courses: Course[], academic: AcademicState, raw: CourseInput, id?: string): string | undefined => {
  const code = normalizeCourseCode(raw.code);
  const name = raw.name.trim();
  if (!/^[A-Z0-9-]{1,20}$/.test(code)) return 'รหัสวิชาต้องเป็นอักษรอังกฤษ ตัวเลข หรือขีดกลาง ไม่เกิน 20 ตัวอักษร';
  if (!name || name.length > 200) return 'กรุณากรอกชื่อวิชาไม่เกิน 200 ตัวอักษร';
  if (raw.status !== 'active' && raw.status !== 'inactive') return 'สถานะรายวิชาไม่ถูกต้อง';
  if (courses.some((course) => course.id !== id && normalizeCourseCode(course.courseCode) === code)) return 'มีรหัสวิชานี้อยู่แล้ว';
  const existing = courses.find((course) => course.id === id);
  if (!academic.faculties.some((item) => item.id === raw.facultyId)) return 'กรุณาเลือกคณะ';
  if (existing?.facultyId !== raw.facultyId && !isAcademicPathActive(academic, 'faculties', raw.facultyId)) return 'กรุณาเลือกคณะที่เปิดใช้งาน';
  if (raw.departmentId && !academic.departments.some((item) => item.id === raw.departmentId && item.facultyId === raw.facultyId)) {
    return 'กรุณาเลือกภาควิชาที่สัมพันธ์กับคณะ';
  }
  if (raw.departmentId && existing?.departmentId !== raw.departmentId && !isAcademicPathActive(academic, 'departments', raw.departmentId)) {
    return 'กรุณาเลือกคณะและภาควิชาที่เปิดใช้งาน';
  }
  if (existing && (existing.facultyId !== raw.facultyId || (existing.departmentId || '') !== (raw.departmentId || '')) &&
      existing.sections.some((section) => section.cohorts?.some((cohort) => {
        const major = academic.majors.find((item) => item.id === cohort.majorId);
        const department = academic.departments.find((item) => item.id === major?.departmentId);
        return department && (department.facultyId !== raw.facultyId || (raw.departmentId && department.id !== raw.departmentId));
      }))) {
    return 'สังกัดใหม่ไม่ครอบคลุมสาขาวิชาที่จัดรายชื่อในตอนเรียนเดิม';
  }
};

export const courseAllowsMajor = (course: Course, academic: AcademicState, majorId: string) => {
  const major = academic.majors.find((item) => item.id === majorId);
  const department = academic.departments.find((item) => item.id === major?.departmentId);
  return Boolean(major && department && (course.departmentId ? department.id === course.departmentId : department.facultyId === course.facultyId) &&
    isAcademicPathActive(academic, 'majors', major.id));
};

export const validateSectionInput = (
  courses: Course[],
  academic: AcademicState,
  teachers: Teacher[],
  raw: SectionInput,
  id?: string,
): string | undefined => {
  const course = courses.find((item) => item.id === raw.courseId);
  if (!course) return 'กรุณาเลือกรายวิชา';
  if ((!id || findSection(courses, id)?.course.id !== course.id) && course.status !== 'active') return 'รายวิชาที่ปิดใช้งานไม่สามารถเปิดตอนเรียนใหม่ได้';
  if (!isCourseSemester(raw.semester)) return 'กรุณาเลือกภาคการศึกษา';
  const currentYear = academicSettings.currentAcademicYear;
  const oldSection = id ? findSection(courses, id) : undefined;
  const retainsPeriod = oldSection?.course.id === raw.courseId && isInCourseTerm(oldSection.section, raw);
  if (!academicPeriodYears(courses, currentYear).includes(raw.academicYear) || (raw.academicYear > currentYear && !retainsPeriod)) {
    return 'เปิดตอนเรียนได้เฉพาะปีการศึกษาที่เริ่มแล้ว';
  }
  if (!Number.isSafeInteger(raw.sectionNumber) || raw.sectionNumber < 1) return 'หมายเลขตอนเรียนต้องเป็นจำนวนเต็มบวก';
  if (raw.status !== 'active' && raw.status !== 'inactive') return 'สถานะตอนเรียนไม่ถูกต้อง';
  if (courses.flatMap((item) => item.sections.map((section) => ({ course: item, section }))).some(({ course: candidateCourse, section }) =>
    sectionIdOf(candidateCourse.id, section) !== id && candidateCourse.id === course.id && normalizeYear(section.academicYear) === raw.academicYear &&
    String(section.semester) === String(raw.semester) && Number(section.sectionNumber || section.sectionNo) === raw.sectionNumber)) {
    return 'รายวิชานี้มีตอนเรียนดังกล่าวในภาคการศึกษาและปีการศึกษาที่เลือกแล้ว';
  }
  const teacher = teachers.find((item) => item.id === raw.primaryTeacherId && item.accountStatus === 'active');
  if (!teacher) return 'กรุณาเลือกอาจารย์ผู้สอนหลักที่มีสถานะปกติ';
  if (new Set(raw.coTeacherIds).size !== raw.coTeacherIds.length || raw.coTeacherIds.includes(raw.primaryTeacherId) ||
    raw.coTeacherIds.some((teacherId) => !teachers.some((item) => item.id === teacherId && item.accountStatus === 'active'))) {
    return 'อาจารย์ผู้สอนหลักและอาจารย์ผู้สอนร่วมต้องเป็นคนละบัญชีที่มีสถานะปกติ';
  }
  if (raw.rosterStatus === 'pending' && raw.cohorts.length) return 'ตอนเรียนที่ยังไม่ได้จัดรายชื่อต้องไม่มีขอบเขตรายชื่อ';
  return validateSectionCohorts(courses, academic, course, raw, raw.cohorts, id);
};

function validateSectionCohorts(
  courses: Course[], academic: AcademicState, course: Course, term: CourseTerm, cohorts: SectionCohort[], id?: string,
): string | undefined {
  if (uniqueCohorts(cohorts).length !== cohorts.length) return 'มีข้อมูลสาขาวิชาและรหัสซ้ำกัน';
  if (cohorts.some((cohort) => !Number.isSafeInteger(cohort.admissionYear) || cohort.admissionYear < 2500 || cohort.admissionYear > academicSettings.currentAcademicYear)) {
    return 'รหัสปีการศึกษาไม่ถูกต้อง';
  }
  if (cohorts.some((cohort) => !courseAllowsMajor(course, academic, cohort.majorId))) {
    return 'สาขาวิชาที่เลือกต้องเปิดใช้งานและอยู่ภายใต้สังกัดของรายวิชา';
  }
  const existingSection = id ? findSection(courses, id)?.section : undefined;
  const retainedGroupIds = new Set(existingSection?.cohorts?.flatMap((cohort) => cohort.classGroupIds || []) || []);
  if (cohorts.some((cohort) => (cohort.classGroupIds || []).some((groupId) => {
    const group = academic.classGroups.find((item) => item.id === groupId);
    return !group || group.majorId !== cohort.majorId || group.admissionYear !== cohort.admissionYear ||
      (!retainedGroupIds.has(groupId) && !isAcademicPathActive(academic, 'classGroups', groupId));
  }))) return 'กลุ่มเรียนต้องเปิดใช้งานและตรงกับสาขาวิชาและปีที่เข้าศึกษา';
  for (const cohort of cohorts) {
    const collision = course.sections.find((section) =>
      sectionIdOf(course.id, section) !== id && isInCourseTerm(section, term) &&
      (section.cohorts || []).some((existing) => cohortsOverlap(existing, cohort)));
    if (collision) {
      const major = academic.majors.find((item) => item.id === cohort.majorId);
      return `${major?.code || 'สาขาวิชา'} รหัส ${String(cohort.admissionYear).slice(-2)} ถูกกำหนดไว้ในตอนเรียนที่ ${collision.sectionNo} ของรายวิชานี้แล้ว`;
    }
  }
};

export const buildCourseRecord = (academic: AcademicState, raw: CourseInput, id: string, existing?: Course): Course => {
  const faculty = academic.faculties.find((item) => item.id === raw.facultyId)!;
  const department = academic.departments.find((item) => item.id === raw.departmentId);
  const now = new Date().toISOString();
  const code = normalizeCourseCode(raw.code);
  const name = raw.name.trim();
  return {
    id,
    courseCode: code,
    courseName: name,
    code,
    name,
    facultyId: raw.facultyId,
    faculty: faculty.name,
    departmentId: department?.id,
    department: department?.name || '',
    status: raw.status,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    plannedTerms: existing?.plannedTerms,
    sections: existing?.sections || [],
  };
};

export const saveCourse = (courses: Course[], academic: AcademicState, raw: CourseInput, id?: string): Course[] => {
  const existing = courses.find((item) => item.id === id);
  const record = buildCourseRecord(academic, raw, id || crypto.randomUUID(), existing);
  return id ? courses.map((item) => item.id === id ? record : item) : [record, ...courses];
};

export const sectionReassignmentError = (courses: Course[], exams: ExamSession[], raw: SectionInput, id?: string): string | undefined => {
  if (!id) return undefined;
  const located = findSection(courses, id);
  if (!located || (located.course.id === raw.courseId && isInCourseTerm(located.section, raw))) return undefined;
  return exams.some((exam) => examReferencesSection(exam, located.course, located.section))
    ? located.course.id !== raw.courseId
      ? 'ไม่สามารถย้ายตอนเรียนไปยังรายวิชาอื่นได้ เนื่องจากมีข้อมูลการสอบอ้างอิงอยู่'
      : 'ไม่สามารถย้ายภาคหรือปีการศึกษาของตอนเรียนที่มีข้อมูลการสอบอ้างอิง'
    : undefined;
};

export function buildSectionRecord(raw: SectionInput, id: string, existing?: Course['sections'][number]): Course['sections'][number] {
  const now = new Date().toISOString();
  return {
    ...existing,
    id,
    courseId: raw.courseId,
    sectionNo: String(raw.sectionNumber),
    sectionNumber: raw.sectionNumber,
    semester: raw.semester,
    academicYear: raw.academicYear,
    primaryTeacherId: raw.primaryTeacherId,
    teacherId: raw.primaryTeacherId,
    coTeacherIds: [...raw.coTeacherIds],
    cohorts: uniqueCohorts(raw.cohorts),
    ...normalizeSectionOverrides(existing),
    rosterStatus: raw.rosterStatus || (raw.cohorts.length ? 'configured' : existing ? existing.rosterStatus : 'pending'),
    status: raw.status,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}

export const saveSection = (courses: Course[], raw: SectionInput, id: string | undefined, exams: ExamSession[]): Course[] => {
  const reassignmentError = sectionReassignmentError(courses, exams, raw, id);
  if (reassignmentError) throw new Error(reassignmentError);
  const existing = id ? findSection(courses, id)?.section : undefined;
  const record = buildSectionRecord(raw, id || crypto.randomUUID(), existing);
  return courses.map((course) => {
    const without = course.sections.filter((section) => sectionIdOf(course.id, section) !== id);
    if (course.id !== raw.courseId) return id ? { ...course, sections: without } : course;
    return { ...course, updatedAt: record.updatedAt, sections: [...without, record] };
  });
};

type RosterIdentity = Pick<Student, 'id' | 'majorId' | 'admissionYear' | 'classGroupId'>;

export const studentMatchesCohort = (student: RosterIdentity, cohort: SectionCohort) =>
  student.majorId === cohort.majorId && student.admissionYear === cohort.admissionYear &&
  (!cohort.classGroupIds?.length || Boolean(student.classGroupId && cohort.classGroupIds.includes(student.classGroupId)));

export const normalizeSectionOverrides = (section?: Pick<Course['sections'][number], 'includedStudentIds' | 'excludedStudentIds'>) => {
  const includedStudentIds = [...new Set(section?.includedStudentIds || [])];
  const included = new Set(includedStudentIds);
  const excludedStudentIds = [...new Set(section?.excludedStudentIds || [])].filter((id) => !included.has(id));
  return { includedStudentIds, excludedStudentIds };
};

export const studentMatchesSectionBase = (student: RosterIdentity, section?: Course['sections'][number]) =>
  Boolean(section?.cohorts?.some((cohort) => studentMatchesCohort(student, cohort)));

export const studentMatchesSection = (student: RosterIdentity, section?: Course['sections'][number]) => {
  if (!section || sectionRosterStatus(section) === 'pending') return false;
  const { includedStudentIds, excludedStudentIds } = normalizeSectionOverrides(section);
  if (excludedStudentIds.includes(student.id)) return false;
  return includedStudentIds.includes(student.id) || studentMatchesSectionBase(student, section);
};

export const searchStudentsByIdentity = (students: Student[], query: string): Student[] => {
  const normalized = query.trim().toLocaleLowerCase();
  return normalized ? students.filter((student) =>
    `${student.studentCode} ${student.fullName} ${student.email}`.toLocaleLowerCase().includes(normalized)) : students;
};

export const studentMatchesExamSection = (student: Student, exam: ExamSession, section?: Course['sections'][number], now = new Date()) => {
  if (!section || section.rosterStatus === 'pending' || (exam.sectionResolution && !exam.sectionId)) return false;
  if (exam.sectionId && sectionIdOf(exam.courseId, section) !== exam.sectionId) return false;
  return getEffectiveExamStatus(exam, now) !== 'upcoming' && exam.eligibleStudentIds
    ? exam.eligibleStudentIds.includes(student.id)
    : studentMatchesSection(student, section) && (!exam.importedStudentIds || exam.importedStudentIds.includes(student.id));
};

export const snapshotAffectedExamRosters = (
  exams: ExamSession[], courses: Course[], students: Student[], affectedSectionIds: string[], now = new Date(),
): ExamSession[] => {
  const affected = new Set(affectedSectionIds);
  return exams.map((exam) => {
    if (getEffectiveExamStatus(exam, now) === 'upcoming' || exam.eligibleStudentIds) return exam;
    const course = courses.find((item) => item.id === exam.courseId);
    const section = examSection(exam, courses);
    if (!course || !section || !affected.has(sectionIdOf(course.id, section))) return exam;
    return { ...exam, eligibleStudentIds: students.filter((student) => studentMatchesExamSection(student, exam, section, now)).map((student) => student.id) };
  });
};

export const enrollmentExamReferenceError = (exams: ExamSession[], courses: Course[], affectedSectionIds: string[]): string | undefined => {
  for (const id of affectedSectionIds) {
    const located = findSection(courses, id);
    if (!located) continue;
    const duplicateSectionNumbers = located.course.sections.filter((section) => section.sectionNo === located.section.sectionNo);
    if (duplicateSectionNumbers.length > 1 && exams.some((exam) => exam.courseId === located.course.id && resolveExamSection(exam, courses).status === 'ambiguous')) {
      return 'รายวิชานี้มี Section หมายเลขเดียวกันหลายภาคการศึกษา และการสอบยังไม่ได้อ้างอิง Section ID จึงไม่สามารถปรับรายชื่อเฉพาะรายได้อย่างปลอดภัย';
    }
  }
};

export const teacherCanManageSection = (section: Course['sections'][number], teacherId: string) =>
  Boolean(teacherId && ((section.primaryTeacherId || section.teacherId) === teacherId || section.coTeacherIds?.includes(teacherId)));

export const conflictingSectionMembership = (course: Course, section: Section, student: RosterIdentity) =>
  sectionsInOffering(course, section).find((candidate) =>
    sectionIdOf(course.id, candidate) !== sectionIdOf(course.id, section) && studentMatchesSection(student, candidate));

export const findStudentEnrollmentInCourse = (
  courses: Course[], student: Student, courseId: string, targetSectionId: string, teacherId: string,
) => {
  const target = findSection(courses, targetSectionId);
  if (!target || target.course.id !== courseId || !teacherCanManageSection(target.section, teacherId)) return null;
  const section = conflictingSectionMembership(target.course, target.section, student);
  return section ? {
    sectionId: sectionIdOf(courseId, section), sectionNo: section.sectionNo,
    manageable: teacherCanManageSection(section, teacherId),
  } : null;
};

export interface SectionEnrollmentResult {
  success: boolean;
  error?: string;
  courses?: Course[];
  affectedSectionIds?: string[];
}

const updateSection = (courses: Course[], sectionId: string, update: (section: Course['sections'][number]) => Course['sections'][number]) =>
  courses.map((course) => ({ ...course, sections: course.sections.map((section) =>
    sectionIdOf(course.id, section) === sectionId ? update(section) : section) }));

const sectionsInOffering = (course: Course, section: Course['sections'][number]) =>
  course.sections.filter((candidate) => candidate.academicYear === section.academicYear && String(candidate.semester) === String(section.semester));

export function configureSectionRoster(
  courses: Course[], academic: AcademicState, students: Student[], sectionId: string, input: SectionRosterInput,
): Course[] {
  const located = findSection(courses, sectionId);
  if (!located) throw new Error('ไม่พบตอนเรียน');
  const { course, section } = located;
  if (course.status !== 'active' || section.status === 'inactive') throw new Error('รายวิชาหรือตอนเรียนปิดใช้งาน');
  if (!isCourseSemester(section.semester)) throw new Error('ภาคเรียนเดิมไม่รองรับการแก้ไขรายชื่อ');
  const term = { academicYear: section.academicYear, semester: section.semester };
  const validationError = validateSectionCohorts(courses, academic, course, term, input.cohorts, sectionId);
  if (validationError) throw new Error(validationError);
  const overrides = normalizeSectionOverrides(input);
  if (overrides.includedStudentIds.length !== input.includedStudentIds.length ||
      overrides.excludedStudentIds.length !== input.excludedStudentIds.length) throw new Error('รายชื่อนักศึกษาที่เพิ่มหรือยกเว้นซ้ำกัน');
  const previous = new Set([...(section.includedStudentIds || []), ...(section.excludedStudentIds || [])]);
  const activeStudents = new Set(students.filter((student) => student.accountStatus === 'active').map((student) => student.id));
  if ([...input.includedStudentIds, ...input.excludedStudentIds].some((id) => !previous.has(id) && !activeStudents.has(id))) {
    throw new Error('เลือกรายชื่อนักศึกษาที่เปิดใช้งานเท่านั้น');
  }
  const next = { ...section, cohorts: uniqueCohorts(input.cohorts), ...overrides, rosterStatus: 'configured' as const, updatedAt: new Date().toISOString() };
  const otherSections = sectionsInOffering(course, section).filter((candidate) => sectionIdOf(course.id, candidate) !== sectionId);
  const duplicate = students.find((student) => studentMatchesSection(student, next) && !studentMatchesSection(student, section) &&
    otherSections.some((candidate) => studentMatchesSection(student, candidate)));
  if (duplicate) throw new Error(`นักศึกษา ${duplicate.studentCode} อยู่ในตอนเรียนอื่นของรายวิชาและภาคเรียนนี้แล้ว`);
  return updateSection(courses, sectionId, () => next);
}

export function reviewSectionMembership(course: Course, section: Section, student: Student, requireActive = true) {
  if (studentMatchesSection(student, section)) {
    return { status: 'EXISTING_MEMBERSHIP', error: 'นักศึกษาอยู่ใน Section นี้แล้ว' } as const;
  }
  if (requireActive && student.accountStatus !== 'active') {
    return { status: 'INELIGIBLE', error: 'นักศึกษาไม่ได้อยู่ในสถานะเปิดใช้งาน' } as const;
  }
  const conflict = conflictingSectionMembership(course, section, student);
  if (conflict) {
    return { status: 'SECTION_CONFLICT', conflict, error: `นักศึกษาอยู่ใน Section ${conflict.sectionNo} แล้ว กรุณาใช้การย้ายแทน` } as const;
  }
  return { status: 'ELIGIBLE', error: '' } as const;
}

export function requireTeacherRosterSection(courses: Course[], sectionId: string, teacherId: string) {
  const located = findSection(courses, sectionId);
  if (!located) throw new Error('ไม่พบ Section ในระบบ');
  const { course, section } = located;
  if (!teacherCanManageSection(section, teacherId)) throw new Error('คุณไม่มีสิทธิ์จัดการ Section นี้');
  if (course.status !== 'active' || section.status === 'inactive') throw new Error('รายวิชาหรือ Section นี้ปิดใช้งาน');
  return located;
}

function applySectionMembershipAdditions(
  courses: Course[], students: Student[], studentIds: string[], sectionId: string, teacherId: string, requireActive: boolean,
): SectionEnrollmentResult {
  try {
    const { course, section } = requireTeacherRosterSection(courses, sectionId, teacherId);
    if (!studentIds.length) throw new Error('กรุณาเลือกนักศึกษาอย่างน้อยหนึ่งคน');
    const byId = new Map(students.map((student) => [student.id, student]));
    const selected = new Set(studentIds);
    const overrides = normalizeSectionOverrides(section);
    const included = new Set(overrides.includedStudentIds);
    for (const id of selected) {
      const student = byId.get(id);
      if (!student) throw new Error('ไม่พบนักศึกษาในระบบ');
      const review = reviewSectionMembership(course, section, student, requireActive);
      if (review.error) throw new Error(`${student.studentCode} · ${review.error}`);
      if (studentMatchesSectionBase(student, section)) included.delete(id);
      else included.add(id);
    }
    const next: Section = {
      ...section,
      rosterStatus: 'configured',
      includedStudentIds: [...included],
      excludedStudentIds: overrides.excludedStudentIds.filter((id) => !selected.has(id)),
      updatedAt: new Date().toISOString(),
    };
    if (sectionRosterStatus(section) === 'pending') {
      const conflict = students.find((student) => studentMatchesSection(student, next) && conflictingSectionMembership(course, section, student));
      if (conflict) throw new Error(`นักศึกษา ${conflict.studentCode} อยู่ในตอนเรียนอื่นของรายวิชาและภาคเรียนนี้แล้ว`);
    }
    return { success: true, courses: updateSection(courses, sectionId, () => next), affectedSectionIds: [sectionId] };
  } catch (cause) {
    return { success: false, error: cause instanceof Error ? cause.message : 'เพิ่มนักศึกษาไม่สำเร็จ' };
  }
}

export const addStudentsToSection = (
  courses: Course[], students: Student[], studentIds: string[], sectionId: string, teacherId: string,
) => applySectionMembershipAdditions(courses, students, studentIds, sectionId, teacherId, true);

// Preserve the legacy single-record service contract. Both Teacher UI paths use the active-only batch command.
export const addStudentToSection = (courses: Course[], students: Student[], studentId: string, sectionId: string, teacherId: string) =>
  applySectionMembershipAdditions(courses, students, [studentId], sectionId, teacherId, false);

function withoutSectionMember(section: Section, student: Student): Section {
  const overrides = normalizeSectionOverrides(section);
  return {
    ...section,
    includedStudentIds: overrides.includedStudentIds.filter((id) => id !== student.id),
    excludedStudentIds: studentMatchesSectionBase(student, section)
      ? [...overrides.excludedStudentIds, student.id] : overrides.excludedStudentIds,
    updatedAt: new Date().toISOString(),
  };
}

export function removeStudentFromSection(
  courses: Course[], students: Student[], studentId: string, sectionId: string, teacherId: string,
): SectionEnrollmentResult {
  try {
    const { section } = requireTeacherRosterSection(courses, sectionId, teacherId);
    const student = students.find((item) => item.id === studentId);
    if (!student || !studentMatchesSection(student, section)) {
      return { success: false, error: 'นักศึกษาไม่ได้อยู่ในตอนเรียนนี้' };
    }
    return {
      success: true,
      courses: updateSection(courses, sectionId, (current) => withoutSectionMember(current, student)),
      affectedSectionIds: [sectionId],
    };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'นำออกจากตอนเรียนไม่สำเร็จ' };
  }
}

export const moveStudentBetweenSections = (
  courses: Course[], students: Student[], studentId: string, fromSectionId: string, toSectionId: string, teacherId: string,
): SectionEnrollmentResult => {
  const source = findSection(courses, fromSectionId);
  const target = findSection(courses, toSectionId);
  const student = students.find((item) => item.id === studentId);
  if (!source || !target || !student) return { success: false, error: 'ไม่พบนักศึกษาหรือ Section ในระบบ' };
  if (fromSectionId === toSectionId || source.course.id !== target.course.id ||
    source.section.academicYear !== target.section.academicYear || String(source.section.semester) !== String(target.section.semester)) {
    return { success: false, error: 'ย้ายได้เฉพาะ Section อื่นของรายวิชาและภาคการศึกษาเดียวกัน' };
  }
  if (!teacherCanManageSection(source.section, teacherId) || !teacherCanManageSection(target.section, teacherId)) {
    return { success: false, error: 'คุณไม่มีสิทธิ์จัดการ Section ต้นทางหรือปลายทาง' };
  }
  if (source.course.status !== 'active' || source.section.status === 'inactive' || target.section.status === 'inactive') {
    return { success: false, error: 'รายวิชาหรือ Section นี้ปิดใช้งาน' };
  }
  if (!studentMatchesSection(student, source.section)) return { success: false, error: 'นักศึกษาไม่ได้อยู่ใน Section ต้นทาง' };
  if (studentMatchesSection(student, target.section)) return { success: false, error: 'นักศึกษาอยู่ใน Section ปลายทางแล้ว' };
  const another = sectionsInOffering(source.course, source.section).find((candidate) => {
    const id = sectionIdOf(source.course.id, candidate);
    return id !== fromSectionId && id !== toSectionId && studentMatchesSection(student, candidate);
  });
  if (another) return { success: false, error: `นักศึกษาอยู่ใน Section ${another.sectionNo} อีกแห่ง กรุณาตรวจสอบก่อนย้าย` };
  let updated = updateSection(courses, fromSectionId, (current) => withoutSectionMember(current, student));
  updated = updateSection(updated, toSectionId, (current) => {
    const overrides = normalizeSectionOverrides(current);
    return {
      ...current,
      rosterStatus: 'configured',
      includedStudentIds: studentMatchesSectionBase(student, current)
        ? overrides.includedStudentIds.filter((id) => id !== studentId)
        : [...overrides.includedStudentIds, studentId],
      excludedStudentIds: overrides.excludedStudentIds.filter((id) => id !== studentId),
      updatedAt: new Date().toISOString(),
    };
  });
  return { success: true, courses: updated, affectedSectionIds: [fromSectionId, toSectionId] };
};

export const courseStudentCount = (students: Student[], cohorts: SectionCohort[]) =>
  students.filter((student) => student.accountStatus === 'active' && cohorts.some((cohort) => studentMatchesCohort(student, cohort))).length;

export const sectionStudents = (students: Student[], section: Course['sections'][number]) =>
  students.filter((student) => student.accountStatus === 'active' && studentMatchesSection(student, section));

export const sectionStudentCount = (students: Student[], section: Course['sections'][number]) =>
  sectionStudents(students, section).length;

export const courseDeleteError = (course: Course, exams: ExamSession[]) =>
  course.sections.length || exams.some((exam) => exam.courseId === course.id)
    ? 'ไม่สามารถลบรายวิชานี้ได้ เนื่องจากมีตอนเรียนหรือข้อมูลการสอบอ้างอิงอยู่ กรุณาปิดใช้งานแทน'
    : course.plannedTerms?.length ? 'กรุณาลบแผนเปิดสอนของรายวิชาก่อนลบ' : undefined;

export const sectionDeleteError = (course: Course, section: Course['sections'][number], exams: ExamSession[]) =>
  exams.some((exam) => examReferencesSection(exam, course, section))
    ? 'ไม่สามารถลบตอนเรียนนี้ได้ เนื่องจากมีข้อมูลการสอบอ้างอิงอยู่ กรุณาปิดใช้งานแทน' : undefined;

export const coursesForTeacher = (courses: Course[], teacherId?: string) => !teacherId ? [] : courses
  .map((course) => ({ ...course, sections: course.sections.filter((section) => (section.primaryTeacherId || section.teacherId) === teacherId || section.coTeacherIds?.includes(teacherId)) }))
  .filter((course) => course.sections.length);

export const coursesForStudent = (courses: Course[], student?: Student | null, exams: ExamSession[] = [], now = new Date()) =>
  !student ? [] : courses
    .map((course) => ({ ...course, sections: course.sections.filter((section) =>
      studentMatchesSection(student, section) || (section.rosterStatus !== 'pending' && exams.some((exam) => exam.courseId === course.id && examSection(exam, courses) === section &&
        getEffectiveExamStatus(exam, now) !== 'upcoming' && exam.eligibleStudentIds?.includes(student.id)))) }))
    .filter((course) => course.sections.length);
