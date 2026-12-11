import { buildSectionRosterImport, reviewSectionRosterImport, reviewTeacherSectionImport } from './sectionRosterImport';
import { buildTeachingImport, reviewTeachingImport } from './teachingImport';
import { academicPeriodYears } from '../utils/academicPeriod';
import { createTeachingAssignment, nextSectionNumbers } from './teachingAssignment';
import { configureSectionRoster, sectionRosterStatus } from './courseState';
import { reviewCourseImport } from './courseImport';
import assert from 'node:assert/strict';
import test from 'node:test';
import { initialCourses, initialExamSessions, initialRooms, initialSeatAssignments, initialStudents, initialSubmissions, initialTeachers, initialViolations } from '../data/initialData';
import { addCs301DemoCoTeacher } from '../data/teacherCourseDemo';
import { Course } from '../types';
import { SectionInput } from '../types/course';
import { createInitialAcademicState, migrateAcademicStudents } from './academicState';
import {
  addStudentToSection,
  addStudentsToSection,
  changeCoursePlan,
  courseDeleteError,
  courseOfferingsForTerm,
  courseStudentCount,
  cohortsOverlap,
  coursesForStudent,
  coursesForTeacher,
  enrollmentExamReferenceError,
  findSection,
  findStudentEnrollmentInCourse,
  migrateCourses,
  moveStudentBetweenSections,
  removeStudentFromSection,
  normalizeSectionOverrides,
  saveCourse,
  saveSection,
  sectionReassignmentError,
  searchStudentsByIdentity,
  sectionDeleteError,
  sectionIdOf,
  sectionStudentCount,
  sectionStudents,
  snapshotAffectedExamRosters,
  studentMatchesExamSection,
  studentMatchesSectionBase,
  teacherCanManageSection,
  studentMatchesSection,
  validateCourseInput,
  validateSectionInput,
} from './courseState';

const academic = createInitialAcademicState();
const students = migrateAcademicStudents(initialStudents, academic);
const courses = migrateCourses(initialCourses, academic);
const primaryTeacher = initialTeachers.find((teacher) => teacher.accountStatus === 'active')!;
const baseCourse = courses.find((course) => course.status === 'active')!;
const baseMajor = academic.majors.find((major) => major.departmentId === baseCourse.departmentId)!;
const sectionInput = (values: Partial<SectionInput> = {}): SectionInput => ({
  courseId: baseCourse.id,
  sectionNumber: 99,
  semester: 1,
  academicYear: 2569,
  primaryTeacherId: primaryTeacher.id,
  coTeacherIds: [],
  cohorts: [{ majorId: baseMajor.id, admissionYear: 2567 }],
  status: 'active',
  ...values,
});

test('roster list and count use the same active membership and retain exclusions', () => {
  const active = students.find((student) => student.id === 'std_0001')!;
  const excluded = students.find((student) => student.id === 'std_0002')!;
  const inactive = students.find((student) => student.id === 'std_0003')!;
  const section = {
    ...baseCourse.sections[0], rosterStatus: 'configured' as const,
    cohorts: [{ majorId: excluded.majorId!, admissionYear: Number(excluded.admissionYear) }],
    includedStudentIds: [active.id, inactive.id], excludedStudentIds: [excluded.id],
  };
  assert.deepEqual(sectionStudents([active, inactive, excluded], section).map(({ id }) => id), [active.id]);
  assert.equal(sectionStudentCount([active, inactive, excluded], section), 1);
  assert.deepEqual(sectionStudents([active], { ...section, rosterStatus: 'pending' }), []);
});

test('CS301 demo exposes two authorized Sections with distinct effective rosters', () => {
  const teacherCourses = coursesForTeacher(courses, 'tch_0001');
  const cs301 = teacherCourses.find((course) => course.courseCode === 'CS301')!;
  assert.equal(teacherCourses.length, 3);
  assert.equal(teacherCourses.reduce((count, course) => count + course.sections.length, 0), 4);
  assert.deepEqual(cs301.sections.map((section) => section.sectionNo), ['1', '2']);
  assert.equal(cs301.sections[0].primaryTeacherId, 'tch_0001');
  assert.equal(cs301.sections[1].primaryTeacherId, 'tch_0002');
  assert.ok(cs301.sections[1].coTeacherIds?.includes('tch_0001'));
  const [firstRoster, secondRoster] = cs301.sections.map((section) => students.filter((student) => studentMatchesSection(student, section)));
  assert.ok(firstRoster.length > 0 && secondRoster.length > 0);
  assert.equal(firstRoster.some((student) => secondRoster.some((other) => other.id === student.id)), false);
  assert.equal(new Set([...firstRoster, ...secondRoster].map((student) => student.id)).size, firstRoster.length + secondRoster.length);
  assert.equal(coursesForTeacher(courses, 'unknown-teacher').length, 0);
});

test('CS301 demo forward update touches only an unchanged seed Section', () => {
  const oldSeed = migrateCourses([{ ...initialCourses[0], sections: initialCourses[0].sections.map((section) =>
    section.sectionNo === '2' ? { ...section, coTeacherIds: [], studentCount: 35 } : section) }], academic);
  const updated = addCs301DemoCoTeacher(oldSeed);
  assert.deepEqual(updated[0].sections[0], oldSeed[0].sections[0]);
  assert.deepEqual(updated[0].sections[1].coTeacherIds, ['tch_0001']);
  assert.deepEqual(updated[0].sections[1].cohorts, oldSeed[0].sections[1].cohorts);
  const customized = [{ ...oldSeed[0], sections: [oldSeed[0].sections[0], { ...oldSeed[0].sections[1], includedStudentIds: ['custom-student'] }] }];
  assert.deepEqual(addCs301DemoCoTeacher(customized), customized);
  assert.deepEqual(addCs301DemoCoTeacher(updated), updated);
});

test('CS301 demo move updates both Section rosters without changing Student Master', () => {
  const cs301 = courses.find((course) => course.courseCode === 'CS301')!;
  const [first, second] = cs301.sections;
  const student = students.find((item) => studentMatchesSection(item, first))!;
  const originalStudent = structuredClone(student);
  const originalFirstCount = students.filter((item) => studentMatchesSection(item, first)).length;
  const originalSecondCount = students.filter((item) => studentMatchesSection(item, second)).length;
  const moved = moveStudentBetweenSections(courses, students, student.id, sectionIdOf(cs301.id, first), sectionIdOf(cs301.id, second), 'tch_0001');
  assert.equal(moved.success, true);
  const [source, destination] = moved.courses!.find((course) => course.id === cs301.id)!.sections;
  assert.equal(students.filter((item) => studentMatchesSection(item, source)).length, originalFirstCount - 1);
  assert.equal(students.filter((item) => studentMatchesSection(item, destination)).length, originalSecondCount + 1);
  assert.deepEqual(student, originalStudent);
});

test('legacy course migration converts groupIds into stable Major/admission cohorts', () => {
  const legacyCourses: Course[] = [{
    ...initialCourses[0],
    sections: [{ ...initialCourses[0].sections[0], cohorts: undefined, groupIds: ['group_003'] }],
  }];
  const migrated = migrateCourses(legacyCourses, academic);
  const migratedSections = migrated.flatMap((course) => course.sections);
  assert.ok(migratedSections.length > 0);
  assert.ok(migratedSections.every((section) => Array.isArray(section.cohorts)));
  assert.ok(migratedSections.some((section) => section.cohorts?.some((cohort) => cohort.majorId === 'program_inet' && cohort.admissionYear === 2567)));
  assert.ok(migratedSections.some((section) => section.cohorts?.some((cohort) => cohort.classGroupIds?.includes('group_inet_de_ra'))));
  assert.ok(migratedSections.every((section) => section.groupIds === undefined));
});

test('course validation and CRUD preserve Faculty/Department stable relationships', () => {
  const input = { code: 'NEW101', name: 'รายวิชาทดสอบ', facultyId: baseCourse.facultyId!, departmentId: baseCourse.departmentId!, status: 'active' as const };
  assert.equal(validateCourseInput(courses, academic, input), undefined);
  const next = saveCourse(courses, academic, input);
  assert.equal(next[0].courseCode, 'NEW101');
  assert.equal(next[0].departmentId, baseCourse.departmentId);
  assert.ok(validateCourseInput(next, academic, input));
});

test('section validation preserves composite uniqueness', () => {
  const existing = baseCourse.sections[0];
  const duplicate = sectionInput({
    sectionNumber: Number(existing.sectionNumber || existing.sectionNo),
    semester: existing.semester as SectionInput['semester'],
    academicYear: existing.academicYear,
  });
  assert.ok(validateSectionInput(courses, academic, initialTeachers, duplicate));
});

test('primary and co-teacher validation remains enforced', () => {
  assert.ok(validateSectionInput(courses, academic, initialTeachers, sectionInput({ primaryTeacherId: 'missing' })));
  assert.ok(validateSectionInput(courses, academic, initialTeachers, sectionInput({ coTeacherIds: [primaryTeacher.id] })));
});

test('cohort validation enforces active Major, admission year and course Department', () => {
  assert.equal(validateSectionInput(courses, academic, initialTeachers, sectionInput({ cohorts: [], rosterStatus: 'pending' })), undefined);
  assert.ok(validateSectionInput(courses, academic, initialTeachers, sectionInput({ cohorts: [{ majorId: 'missing', admissionYear: 2567 }] })));
  assert.ok(validateSectionInput(courses, academic, initialTeachers, sectionInput({ cohorts: [{ majorId: baseMajor.id, admissionYear: 2570 }] })));
  const mismatchedGroup = academic.classGroups.find((group) => group.majorId !== baseMajor.id);
  if (mismatchedGroup) assert.ok(validateSectionInput(courses, academic, initialTeachers, sectionInput({ cohorts: [{ majorId: baseMajor.id, admissionYear: 2567, classGroupIds: [mismatchedGroup.id] }] })));
});

test('same Major/admission cohort cannot join two sections of the same course and term', () => {
  const firstInput = sectionInput({ sectionNumber: 97 });
  const once = saveSection(courses, firstInput, undefined, []);
  const collision = validateSectionInput(once, academic, initialTeachers, sectionInput({ sectionNumber: 98 }));
  assert.match(collision || '', /รหัส/);
});

test('Section cohorts distinguish RA, RB and whole-cohort overlap', () => {
  const ra = academic.classGroups.find((group) => group.majorId === 'program_inet' && group.admissionYear === 2567 && group.code.endsWith('-RA'))!;
  const rb = academic.classGroups.find((group) => group.majorId === 'program_inet' && group.admissionYear === 2567 && group.code.endsWith('-RB'))!;
  const base = { majorId: 'program_inet', admissionYear: 2567 };
  assert.equal(cohortsOverlap({ ...base, classGroupIds: [ra.id] }, { ...base, classGroupIds: [rb.id] }), false);
  assert.equal(cohortsOverlap({ ...base, classGroupIds: [ra.id] }, { ...base, classGroupIds: [ra.id] }), true);
  assert.equal(cohortsOverlap(base, { ...base, classGroupIds: [ra.id] }), true);
});

test('separate Sections may target RA and RB while duplicate RA is rejected', () => {
  const ra = academic.classGroups.find((group) => group.majorId === baseMajor.id && group.admissionYear === 2567 && group.code.endsWith('-RA'));
  const rb = academic.classGroups.find((group) => group.majorId === baseMajor.id && group.admissionYear === 2567 && group.code.endsWith('-RB'));
  if (!ra || !rb) return;
  const isolated = courses.map((course) => course.id === baseCourse.id ? { ...course, sections: [] } : course);
  const raInput = sectionInput({ sectionNumber: 71, cohorts: [{ majorId: baseMajor.id, admissionYear: 2567, classGroupIds: [ra.id] }] });
  const withRa = saveSection(isolated, raInput, undefined, []);
  const rbInput = sectionInput({ sectionNumber: 72, cohorts: [{ majorId: baseMajor.id, admissionYear: 2567, classGroupIds: [rb.id] }] });
  assert.equal(validateSectionInput(withRa, academic, initialTeachers, rbInput), undefined);
  const withRaAndRb = saveSection(withRa, rbInput, undefined, []);
  assert.equal(withRaAndRb.find((course) => course.id === baseCourse.id)?.sections.length, 2);
  const duplicateRa = sectionInput({ sectionNumber: 73, cohorts: [{ majorId: baseMajor.id, admissionYear: 2567, classGroupIds: [ra.id] }] });
  assert.match(validateSectionInput(withRaAndRb, academic, initialTeachers, duplicateRa) || '', /รหัส/);
});

test('one Section may combine RA + RB and eligibility follows the student primary group', () => {
  const ra = academic.classGroups.find((group) => group.majorId === 'program_inet' && group.admissionYear === 2567 && group.code.endsWith('-RA'))!;
  const rb = academic.classGroups.find((group) => group.majorId === 'program_inet' && group.admissionYear === 2567 && group.code.endsWith('-RB'))!;
  const cohort = { majorId: 'program_inet', admissionYear: 2567, classGroupIds: [ra.id, rb.id] };
  const isolated = courses.map((course) => course.id === baseCourse.id ? { ...course, sections: [] } : course);
  assert.equal(validateSectionInput(isolated, academic, initialTeachers, sectionInput({ sectionNumber: 74, cohorts: [cohort] })), undefined);
  const expected = students.filter((student) => student.accountStatus === 'active' && student.majorId === cohort.majorId && student.admissionYear === cohort.admissionYear && Boolean(student.classGroupId && cohort.classGroupIds.includes(student.classGroupId))).length;
  assert.equal(courseStudentCount(students, [cohort]), expected);
  const section = { ...baseCourse.sections[0], cohorts: [cohort] };
  assert.ok(students.filter((student) => student.classGroupId === ra.id || student.classGroupId === rb.id).every((student) => studentMatchesSection(student, section)));
  const unassigned = { ...students.find((student) => student.majorId === cohort.majorId && student.admissionYear === cohort.admissionYear)!, classGroupId: undefined };
  assert.equal(studentMatchesSection(unassigned, section), false);
});

test('section edits retain identity and can move between courses', () => {
  const created = saveSection(courses, sectionInput({ sectionNumber: 96 }), undefined, []);
  const locatedCourse = created.find((course) => course.id === baseCourse.id)!;
  const createdSection = locatedCourse.sections.at(-1)!;
  const sectionId = sectionIdOf(locatedCourse.id, createdSection);
  const alternate = created.find((course) => course.id !== baseCourse.id && course.status === 'active' && course.departmentId === baseCourse.departmentId);
  if (!alternate) {
    assert.ok(findSection(created, sectionId));
    return;
  }
  const moved = saveSection(created, sectionInput({ courseId: alternate.id, sectionNumber: 95 }), sectionId, []);
  assert.equal(findSection(moved, sectionId)?.course.id, alternate.id);
});

test('referenced Section reassignment is rejected before mutating Course or Exam data', () => {
  const source = courses.find((course) => course.id === initialExamSessions[0].courseId)!;
  const section = source.sections.find((item) => item.sectionNo === initialExamSessions[0].sectionNo)!;
  const destination = { ...source, id: 'course-integrity-destination', sections: [] };
  const inventory = [source, destination];
  const sectionId = sectionIdOf(source.id, section);
  const input: SectionInput = {
    courseId: destination.id,
    sectionNumber: Number(section.sectionNumber || section.sectionNo),
    semester: section.semester as SectionInput['semester'],
    academicYear: section.academicYear,
    primaryTeacherId: section.primaryTeacherId || section.teacherId,
    coTeacherIds: section.coTeacherIds || [],
    cohorts: section.cohorts || [],
    status: section.status || 'active',
  };
  const exam = { ...initialExamSessions[0], sectionId };
  const before = JSON.stringify({ inventory, exam });
  assert.equal(validateSectionInput(inventory, academic, initialTeachers, input, sectionId), undefined);
  assert.throws(() => saveSection(inventory, input, sectionId, [exam]), /ไม่สามารถย้ายตอนเรียน/);
  assert.equal(JSON.stringify({ inventory, exam }), before);
});

test('all Exam statuses and canonical, legacy, missing and ambiguous references prevent Section reassignment', () => {
  const source = courses.find((course) => course.id === initialExamSessions[0].courseId)!;
  const section = source.sections.find((item) => item.sectionNo === initialExamSessions[0].sectionNo)!;
  const sectionId = sectionIdOf(source.id, section);
  const duplicate = { ...section, id: 'same-number-other-period', academicYear: section.academicYear - 1 };
  const inventory = [{ ...source, sections: [...source.sections, duplicate] }, { ...source, id: 'destination', sections: [] }];
  const input: SectionInput = {
    courseId: 'destination', sectionNumber: Number(section.sectionNo), semester: section.semester as SectionInput['semester'],
    academicYear: section.academicYear, primaryTeacherId: section.primaryTeacherId || section.teacherId,
    coTeacherIds: section.coTeacherIds || [], cohorts: section.cohorts || [], status: 'active',
  };
  const base = { ...initialExamSessions[0], courseId: source.id, sectionNo: section.sectionNo };
  const references = [
    { ...base, sectionId },
    { ...base, sectionId: undefined },
    { ...base, sectionId: undefined, sectionResolution: 'ambiguous' as const },
    { ...base, sectionId: undefined, sectionResolution: 'missing' as const },
    { ...base, sectionId: sectionId, sectionResolution: 'missing' as const },
  ];
  for (const status of ['upcoming', 'in_progress', 'completed'] as const) {
    for (const exam of references) {
      const protectedExam = { ...exam, status };
      assert.match(sectionReassignmentError(inventory, [protectedExam], input, sectionId) || '', /ไม่สามารถย้ายตอนเรียน/);
      assert.throws(() => saveSection(inventory, input, sectionId, [protectedExam]), /ไม่สามารถย้ายตอนเรียน/);
    }
  }
  assert.match(sectionReassignmentError(inventory, [{ ...base, sectionId: undefined, sectionResolution: 'ambiguous' }], input, duplicate.id) || '', /ไม่สามารถย้ายตอนเรียน/);
});

test('rejected move preserves resolved Exam, Teacher and Student projections, historical arrays and serialized relationships', () => {
  const source = courses.find((course) => course.id === initialExamSessions[0].courseId)!;
  const section = source.sections.find((item) => item.sectionNo === initialExamSessions[0].sectionNo)!;
  const id = sectionIdOf(source.id, section);
  const exam = { ...initialExamSessions[0], sectionId: id, eligibleStudentIds: ['second', 'first'], importedStudentIds: ['first', 'second'] };
  const destination = { ...source, id: 'destination', sections: [] };
  const inventory = [source, destination];
  const input: SectionInput = {
    courseId: destination.id, sectionNumber: Number(section.sectionNo), semester: section.semester as SectionInput['semester'],
    academicYear: section.academicYear, primaryTeacherId: section.primaryTeacherId || section.teacherId,
    coTeacherIds: section.coTeacherIds || [], cohorts: section.cohorts || [], status: 'active',
  };
  const historical = { inventory, exams: [exam], seats: initialSeatAssignments, submissions: initialSubmissions };
  const before = JSON.stringify(historical);
  const teacherBefore = coursesForTeacher(inventory, section.primaryTeacherId || section.teacherId);
  const eligibleStudent = students.find((student) => studentMatchesSection(student, section));
  assert.ok(eligibleStudent);
  const studentBefore = coursesForStudent(inventory, eligibleStudent);
  assert.throws(() => saveSection(inventory, input, id, [exam]), /ไม่สามารถย้ายตอนเรียน/);
  assert.equal(JSON.stringify(historical), before);
  assert.deepEqual(coursesForTeacher(inventory, section.primaryTeacherId || section.teacherId), teacherBefore);
  assert.deepEqual(coursesForStudent(inventory, eligibleStudent), studentBefore);
  assert.equal(resolveExamSection(exam, inventory).status, 'resolved');
  const reloaded = JSON.parse(before) as typeof historical;
  assert.equal(resolveExamSection(migrateExamSections(reloaded.exams, reloaded.inventory)[0], reloaded.inventory).status, 'resolved');
  assert.deepEqual(reloaded.seats, initialSeatAssignments);
  assert.deepEqual(reloaded.submissions, initialSubmissions);
});

test('unique legacy reference blocks a move while unreferenced Section moves and referenced same-Course edit remain valid', () => {
  const source = courses.find((course) => course.id === initialExamSessions[0].courseId)!;
  const section = source.sections.find((item) => item.sectionNo === initialExamSessions[0].sectionNo)!;
  const id = sectionIdOf(source.id, section);
  const sourceOnly = { ...source, sections: [section] };
  const destination = { ...source, id: 'destination', sections: [] };
  const inventory = [sourceOnly, destination];
  const input: SectionInput = {
    courseId: destination.id, sectionNumber: Number(section.sectionNo), semester: section.semester as SectionInput['semester'],
    academicYear: section.academicYear, primaryTeacherId: section.primaryTeacherId || section.teacherId,
    coTeacherIds: section.coTeacherIds || [], cohorts: section.cohorts || [], status: 'active',
  };
  const legacy = { ...initialExamSessions[0], sectionId: undefined };
  assert.equal(validateSectionInput(inventory, academic, initialTeachers, input, id), undefined);
  assert.match(sectionReassignmentError(inventory, [legacy], input, id) || '', /ไม่สามารถย้ายตอนเรียน/);
  assert.throws(() => saveSection(inventory, input, id, [legacy]), /ไม่สามารถย้ายตอนเรียน/);
  assert.equal(sectionReassignmentError(inventory, [], input, id), undefined);
  assert.equal(findSection(saveSection(inventory, input, id, []), id)?.course.id, destination.id);
  const sameCourse = { ...input, courseId: source.id, sectionNumber: Number(section.sectionNo) + 10 };
  assert.equal(validateSectionInput(inventory, academic, initialTeachers, sameCourse, id), undefined);
  assert.equal(sectionReassignmentError(inventory, [legacy], sameCourse, id), undefined);
  const edited = saveSection(inventory, sameCourse, id, [legacy]);
  assert.equal(findSection(edited, id)?.section.sectionNo, String(sameCourse.sectionNumber));
});

test('teacher and student portal projections follow section assignments', () => {
  const teacherCourses = coursesForTeacher(courses, primaryTeacher.id);
  assert.ok(teacherCourses.every((course) => course.sections.every((section) =>
    section.primaryTeacherId === primaryTeacher.id || section.coTeacherIds?.includes(primaryTeacher.id))));
  const eligible = students.find((student) => courses.some((course) => course.sections.some((section) => studentMatchesSection(student, section))));
  assert.ok(eligible);
  assert.ok(coursesForStudent(courses, eligible).length > 0);
});

test('student count resolves dynamically from majorId + admissionYear', () => {
  const cohort = { majorId: 'program_inet', admissionYear: 2567 };
  const expected = students.filter((student) => student.accountStatus === 'active' && student.majorId === cohort.majorId && student.admissionYear === cohort.admissionYear).length;
  assert.equal(courseStudentCount(students, [cohort]), expected);
});

test('course and section deletion guards preserve exam references', () => {
  const referenced = courses.find((course) => initialExamSessions.some((exam) => exam.courseId === course.id));
  assert.ok(referenced);
  assert.ok(courseDeleteError(referenced!, initialExamSessions));
  const section = referenced!.sections.find((item) => initialExamSessions.some((exam) => exam.courseId === referenced!.id && exam.sectionNo === item.sectionNo));
  if (section) assert.ok(sectionDeleteError(referenced!, section, initialExamSessions));
});

test('section ID remains stable for migrated records', () => {
  const course: Course = courses[0];
  const section = course.sections[0];
  assert.equal(findSection(courses, sectionIdOf(course.id, section))?.section.id, section.id);
});

const enrollmentStudent = students.find((student) => student.majorId && student.admissionYear)!;
const exceptionalStudent = students.find((student) => student.id !== enrollmentStudent.id &&
  (student.majorId !== enrollmentStudent.majorId || student.admissionYear !== enrollmentStudent.admissionYear))!;
const enrollmentTeacherId = primaryTeacher.id;
const enrollmentCourse: Course = {
  ...baseCourse,
  id: 'course-enrollment-test',
  sections: [
    {
      id: 'section-enrollment-1', courseId: 'course-enrollment-test', sectionNo: '1', semester: 1, academicYear: 2569,
      teacherId: enrollmentTeacherId, primaryTeacherId: enrollmentTeacherId, coTeacherIds: [],
      cohorts: [{ majorId: enrollmentStudent.majorId!, admissionYear: enrollmentStudent.admissionYear! }],
    },
    {
      id: 'section-enrollment-2', courseId: 'course-enrollment-test', sectionNo: '2', semester: 1, academicYear: 2569,
      teacherId: enrollmentTeacherId, primaryTeacherId: enrollmentTeacherId, coTeacherIds: [],
      cohorts: [{ majorId: 'other-major', admissionYear: 2568 }],
    },
  ],
};

test('enrollment overrides preserve base cohort and normalize duplicate/conflicting IDs', () => {
  const section = enrollmentCourse.sections[0];
  assert.equal(studentMatchesSectionBase(enrollmentStudent, section), true);
  assert.equal(studentMatchesSection(enrollmentStudent, section), true);
  assert.deepEqual(normalizeSectionOverrides({ includedStudentIds: ['a', 'a'], excludedStudentIds: ['a', 'b', 'b'] }),
    { includedStudentIds: ['a'], excludedStudentIds: ['b'] });
});

test('Student roster and candidate search match ID, name and email without changing Student master', () => {
  assert.ok(searchStudentsByIdentity(students, enrollmentStudent.studentCode).some((student) => student.id === enrollmentStudent.id));
  assert.ok(searchStudentsByIdentity(students, enrollmentStudent.fullName.toUpperCase()).some((student) => student.id === enrollmentStudent.id));
  assert.ok(searchStudentsByIdentity(students, enrollmentStudent.email.toUpperCase()).some((student) => student.id === enrollmentStudent.id));
  assert.deepEqual(searchStudentsByIdentity(students, ''), students);
});

test('adding an existing Student master record creates only an individual Section inclusion', () => {
  const before = structuredClone(students);
  const result = addStudentToSection([enrollmentCourse], students, exceptionalStudent.id, 'section-enrollment-1', enrollmentTeacherId);
  assert.equal(result.success, true);
  const section = result.courses![0].sections[0];
  assert.deepEqual(section.includedStudentIds, [exceptionalStudent.id]);
  assert.equal(studentMatchesSection(exceptionalStudent, section), true);
  assert.deepEqual(students, before);
  assert.equal(section.id, 'section-enrollment-1');
  assert.equal(result.courses![0].id, enrollmentCourse.id);
  assert.ok(coursesForStudent(result.courses!, exceptionalStudent).some((course) => course.sections.some((item) => item.id === section.id)));
});

test('individual inclusion remains eligible when legacy Student academic fields are incomplete', () => {
  const incomplete = { ...exceptionalStudent, id: 'student-incomplete', majorId: undefined, admissionYear: undefined };
  const result = addStudentToSection([enrollmentCourse], [...students, incomplete], incomplete.id, 'section-enrollment-1', enrollmentTeacherId);
  assert.equal(result.success, true);
  assert.ok(coursesForStudent(result.courses!, incomplete).length);
});

test('add rejects missing Student, duplicate membership and unauthorized Teacher', () => {
  assert.match(addStudentToSection([enrollmentCourse], students, 'missing', 'section-enrollment-1', enrollmentTeacherId).error || '', /ไม่พบ/);
  assert.match(addStudentToSection([enrollmentCourse], students, enrollmentStudent.id, 'section-enrollment-1', enrollmentTeacherId).error || '', /อยู่ใน Section นี้แล้ว/);
  assert.match(addStudentToSection([enrollmentCourse], students, exceptionalStudent.id, 'section-enrollment-1', 'other-teacher').error || '', /ไม่มีสิทธิ์/);
  assert.equal(addStudentToSection([enrollmentCourse], students, exceptionalStudent.id, 'section-enrollment-1', enrollmentTeacherId).success, true);
});

test('add requires Move when Student already belongs to another Section of the offering', () => {
  const result = addStudentToSection([enrollmentCourse], students, enrollmentStudent.id, 'section-enrollment-2', enrollmentTeacherId);
  assert.match(result.error || '', /ย้าย/);
  assert.deepEqual(findStudentEnrollmentInCourse([enrollmentCourse], enrollmentStudent, enrollmentCourse.id, 'section-enrollment-2', enrollmentTeacherId),
    { sectionId: 'section-enrollment-1', sectionNo: '1', manageable: true });
});

test('Teacher batch applies a single canonical update and rejects the entire batch for membership and status conflicts', () => {
  const eligible = { ...exceptionalStudent, accountStatus: 'active' as const };
  const additional = { ...eligible, id: 'batch-other', studentCode: '001011500167' };
  const sectionId = enrollmentCourse.sections[0].id!;
  const catalog = [enrollmentCourse];
  const directory = [...students.filter(({ id }) => id !== eligible.id), eligible, additional];
  const before = structuredClone(catalog);
  const ids = [exceptionalStudent.id, additional.id, additional.id];
  const added = addStudentsToSection(catalog, directory, ids, sectionId, enrollmentTeacherId);
  assert.equal(added.success, true);
  assert.deepEqual(added.courses![0].sections[0].includedStudentIds, [exceptionalStudent.id, additional.id]);
  assert.deepEqual(catalog, before);
  for (const rejected of [enrollmentStudent.id, 'missing']) {
    assert.equal(addStudentsToSection(catalog, directory, [...ids, rejected], sectionId, enrollmentTeacherId).courses, undefined);
  }
  const suspended = directory.map((student) => student.id === additional.id ? { ...student, accountStatus: 'suspended' as const } : student);
  assert.match(addStudentsToSection(catalog, suspended, ids, sectionId, enrollmentTeacherId).error!, /ไม่ได้อยู่ในสถานะเปิดใช้งาน/);
});

test('Teacher CSV review resolves code-only records, distinguishes row outcomes and protects canonical IDs', () => {
  const target = enrollmentCourse.sections[0];
  const leadingZero = { ...exceptionalStudent, id: 'leading-zero', studentCode: '001011500167',
    email: 's001011500167@email.kmutnb.ac.th', accountStatus: 'active' as const };
  const inactive = { ...leadingZero, id: 'inactive', studentCode: '001011500168', accountStatus: 'suspended' as const };
  const other = { ...leadingZero, id: 'sibling-only', studentCode: '001011500169' };
  const saved = { ...enrollmentCourse, sections: [
    target,
    { ...enrollmentCourse.sections[1], primaryTeacherId: 'another-teacher', includedStudentIds: [other.id] },
  ] };
  const directory = [enrollmentStudent, leadingZero, inactive, other];
  const review = (table: string[][]) => reviewTeacherSectionImport(table, [saved], directory, target.id!, enrollmentTeacherId);
  assert.deepEqual(review([['student_id'], [leadingZero.studentCode], [enrollmentStudent.studentCode], [leadingZero.studentCode],
    [inactive.studentCode], [other.studentCode], ['0000000000000'], ['invalid']]).map(({ status }) => status),
  ['ELIGIBLE', 'EXISTING_MEMBERSHIP', 'DUPLICATE_IN_FILE', 'INELIGIBLE', 'SECTION_CONFLICT', 'NOT_FOUND', 'INVALID']);
  assert.equal(review([['รหัสนักศึกษา', 'ชื่อ - สกุล'], [leadingZero.studentCode, 'ชื่อคนอื่น']])[0].status, 'IDENTITY_CONFLICT');
  assert.equal(review([['student_code'], [leadingZero.studentCode]])[0].student?.id, leadingZero.id);
  assert.throws(() => reviewTeacherSectionImport([['student_id'], [leadingZero.studentCode]], [saved], directory, target.id!, 'unassigned'), /ไม่มีสิทธิ์/);
});

test('move excludes cohort Student from source and includes them in destination without changing Student master', () => {
  const before = structuredClone(enrollmentStudent);
  const result = moveStudentBetweenSections([enrollmentCourse], students, enrollmentStudent.id, 'section-enrollment-1', 'section-enrollment-2', enrollmentTeacherId);
  assert.equal(result.success, true);
  const [source, destination] = result.courses![0].sections;
  assert.deepEqual(source.excludedStudentIds, [enrollmentStudent.id]);
  assert.deepEqual(destination.includedStudentIds, [enrollmentStudent.id]);
  assert.equal(studentMatchesSection(enrollmentStudent, source), false);
  assert.equal(studentMatchesSection(enrollmentStudent, destination), true);
  assert.deepEqual(enrollmentStudent, before);
});

test('Teacher removal reuses source overrides for cohort and explicit membership, preserves other Sections and denies unauthorized removal', () => {
  const [target, other] = enrollmentCourse.sections;
  const catalog = [{ ...enrollmentCourse, sections: [{ ...target, includedStudentIds: [exceptionalStudent.id] }, other] }];
  const before = structuredClone(catalog);
  const masters = structuredClone(students);
  const remove = (studentId: string, teacherId = enrollmentTeacherId, courses = catalog) =>
    removeStudentFromSection(courses, students, studentId, target.id!, teacherId);
  assert.match(remove(enrollmentStudent.id, 'unrelated-teacher').error!, /ไม่มีสิทธิ์/);
  assert.match(remove('missing').error!, /ไม่ได้อยู่ในตอนเรียนนี้/);
  const cohort = remove(enrollmentStudent.id).courses!;
  assert.deepEqual(cohort[0].sections[0].excludedStudentIds, [enrollmentStudent.id]);
  assert.deepEqual(cohort[0].sections[0].includedStudentIds, [exceptionalStudent.id]);
  assert.equal(remove(enrollmentStudent.id, enrollmentTeacherId, cohort).success, false);
  const explicit = remove(exceptionalStudent.id, enrollmentTeacherId, cohort).courses!;
  assert.deepEqual(explicit[0].sections[0].includedStudentIds, []);
  assert.deepEqual(explicit[0].sections[0].excludedStudentIds, [enrollmentStudent.id]);
  assert.deepEqual(explicit[0].sections[1], other);
  assert.deepEqual(catalog, before);
  assert.deepEqual(students, masters);
});

test('move rejects another Course, unauthorized destination and invalid source', () => {
  const otherCourse = { ...enrollmentCourse, id: 'other-course', sections: [{ ...enrollmentCourse.sections[1], id: 'other-section', courseId: 'other-course' }] };
  assert.match(moveStudentBetweenSections([enrollmentCourse, otherCourse], students, enrollmentStudent.id, 'section-enrollment-1', 'other-section', enrollmentTeacherId).error || '', /เดียวกัน/);
  const blocked = { ...enrollmentCourse, sections: [enrollmentCourse.sections[0], { ...enrollmentCourse.sections[1], teacherId: 'other', primaryTeacherId: 'other' }] };
  assert.match(moveStudentBetweenSections([blocked], students, enrollmentStudent.id, 'section-enrollment-1', 'section-enrollment-2', enrollmentTeacherId).error || '', /ไม่มีสิทธิ์/);
  assert.match(moveStudentBetweenSections([enrollmentCourse], students, exceptionalStudent.id, 'section-enrollment-1', 'section-enrollment-2', enrollmentTeacherId).error || '', /ต้นทาง/);
});

test('co-Teacher can manage an assigned Section without seeing unrelated Sections', () => {
  const coTeacherId = 'co-teacher-test';
  const assigned = { ...enrollmentCourse.sections[0], coTeacherIds: [coTeacherId] };
  assert.equal(teacherCanManageSection(assigned, coTeacherId), true);
  assert.equal(teacherCanManageSection(enrollmentCourse.sections[1], coTeacherId), false);
  const projected = coursesForTeacher([{ ...enrollmentCourse, sections: [assigned, enrollmentCourse.sections[1]] }], coTeacherId);
  assert.deepEqual(projected[0].sections.map((section) => section.id), [assigned.id]);
});

test('restoring a cohort Student clears exclusion without redundant inclusion', () => {
  const excluded = { ...enrollmentCourse, sections: [{ ...enrollmentCourse.sections[0], excludedStudentIds: [enrollmentStudent.id] }, enrollmentCourse.sections[1]] };
  const result = addStudentToSection([excluded], students, enrollmentStudent.id, 'section-enrollment-1', enrollmentTeacherId);
  assert.equal(result.success, true);
  assert.deepEqual(result.courses![0].sections[0].includedStudentIds, []);
  assert.deepEqual(result.courses![0].sections[0].excludedStudentIds, []);
});

test('moving an individually included Student removes their source inclusion', () => {
  const included = { ...enrollmentCourse, sections: [{ ...enrollmentCourse.sections[0], includedStudentIds: [exceptionalStudent.id] }, enrollmentCourse.sections[1]] };
  const result = moveStudentBetweenSections([included], students, exceptionalStudent.id, 'section-enrollment-1', 'section-enrollment-2', enrollmentTeacherId);
  assert.equal(result.success, true);
  assert.deepEqual(result.courses![0].sections[0].includedStudentIds, []);
  assert.deepEqual(result.courses![0].sections[0].excludedStudentIds, []);
  assert.deepEqual(result.courses![0].sections[1].includedStudentIds, [exceptionalStudent.id]);
});

test('Section count reflects effective roster while cohort preview remains unchanged', () => {
  const result = moveStudentBetweenSections([enrollmentCourse], students, enrollmentStudent.id, 'section-enrollment-1', 'section-enrollment-2', enrollmentTeacherId);
  const [source, destination] = result.courses![0].sections;
  assert.equal(sectionStudentCount(students, source), students.filter((student) => student.accountStatus === 'active' && studentMatchesSection(student, source)).length);
  assert.equal(sectionStudentCount(students, destination), students.filter((student) => student.accountStatus === 'active' && studentMatchesSection(student, destination)).length);
  assert.equal(courseStudentCount(students, source.cohorts || []), courseStudentCount(students, enrollmentCourse.sections[0].cohorts || []));
});

test('saved Section edits and migration preserve normalized overrides and stable IDs', () => {
  const withOverride: Course = { ...enrollmentCourse, sections: [{ ...enrollmentCourse.sections[0], includedStudentIds: [exceptionalStudent.id, exceptionalStudent.id] }, enrollmentCourse.sections[1]] };
  const migrated = migrateCourses([withOverride], academic);
  assert.deepEqual(migrated[0].sections[0].includedStudentIds, [exceptionalStudent.id]);
  const input: SectionInput = { courseId: withOverride.id, sectionNumber: 1, semester: 1, academicYear: 2569, primaryTeacherId: enrollmentTeacherId, coTeacherIds: [], cohorts: withOverride.sections[0].cohorts!, status: 'active' };
  const saved = saveSection(migrated, input, 'section-enrollment-1', []);
  assert.deepEqual(saved[0].sections.find((section) => section.id === 'section-enrollment-1')?.includedStudentIds, [exceptionalStudent.id]);
});

test('historical exam roster is frozen before override while upcoming exam stays dynamic', () => {
  const now = new Date(2026, 8, 25, 8, 0);
  const baseExam = { ...initialExamSessions[0], courseId: enrollmentCourse.id, sectionNo: '1', examDate: '2026-09-25' };
  const historical = { ...baseExam, id: 'historical', status: 'completed' as const };
  const upcoming = { ...baseExam, id: 'future', status: 'upcoming' as const };
  const frozen = snapshotAffectedExamRosters([historical, upcoming], [enrollmentCourse], students, ['section-enrollment-1'], now);
  assert.ok(frozen[0].eligibleStudentIds?.includes(enrollmentStudent.id));
  assert.equal(frozen[1].eligibleStudentIds, undefined);
  const moved = moveStudentBetweenSections([enrollmentCourse], students, enrollmentStudent.id, 'section-enrollment-1', 'section-enrollment-2', enrollmentTeacherId).courses!;
  assert.equal(studentMatchesExamSection(enrollmentStudent, frozen[0], moved[0].sections[0], now), true);
  assert.equal(studentMatchesExamSection(enrollmentStudent, frozen[1], moved[0].sections[0], now), false);
  assert.ok(coursesForStudent(moved, enrollmentStudent, frozen, now).some((course) => course.sections.some((section) => section.id === 'section-enrollment-1')));
});

test('stale upcoming status cannot make an ended exam roster mutable', () => {
  const now = new Date(2026, 8, 26, 8, 0);
  const ended = { ...initialExamSessions[0], id: 'ended-stale', courseId: enrollmentCourse.id, sectionNo: '1', examDate: '2026-09-25', startTime: '09:00', endTime: '11:00', status: 'upcoming' as const };
  const [frozen] = snapshotAffectedExamRosters([ended], [enrollmentCourse], students, ['section-enrollment-1'], now);
  assert.ok(frozen.eligibleStudentIds?.includes(enrollmentStudent.id));
  const moved = moveStudentBetweenSections([enrollmentCourse], students, enrollmentStudent.id, 'section-enrollment-1', 'section-enrollment-2', enrollmentTeacherId).courses!;
  assert.equal(studentMatchesExamSection(enrollmentStudent, frozen, moved[0].sections[0], now), true);
});

test('ambiguous legacy exam Section number blocks unsafe individual roster changes', () => {
  const duplicate = { ...enrollmentCourse.sections[0], id: 'section-enrollment-next-year', academicYear: 2570 };
  const ambiguous = { ...enrollmentCourse, sections: [...enrollmentCourse.sections, duplicate] };
  const exam = { ...initialExamSessions[0], courseId: enrollmentCourse.id, sectionNo: '1' };
  assert.match(enrollmentExamReferenceError([exam], [ambiguous], ['section-enrollment-1']) || '', /Section ID/);
  assert.equal(enrollmentExamReferenceError([exam], [enrollmentCourse], ['section-enrollment-1']), undefined);
});

import { examSection, formatSectionAcademicPeriod, formatSectionOption, migrateExamSections, resolveExamSection } from './sectionIdentity';
import { allocateEntityId } from './entityIdentity';
import { getAuthorizedMonitoringExams } from './teacherMonitoring';
import { examWizardStateFromSession, examWizardToSession, resolveEligibleExamStudents } from './examWizard';

const identityCourse: Course = {
  ...initialCourses[0], id: 'identity-course', sections: [
    { ...initialCourses[0].sections[0], id: 'section-a', sectionNo: '1', semester: 1, academicYear: 2568, teacherId: 'teacher-a', primaryTeacherId: 'teacher-a', coTeacherIds: [], cohorts: [], includedStudentIds: [initialStudents[0].id] },
    { ...initialCourses[0].sections[0], id: 'section-b', sectionNo: '1', semester: 1, academicYear: 2569, teacherId: 'teacher-b', primaryTeacherId: 'teacher-b', coTeacherIds: [], cohorts: [], includedStudentIds: [initialStudents[1].id] },
    { ...initialCourses[0].sections[0], id: 'section-c', sectionNo: '1', semester: 2, academicYear: 2569, teacherId: 'teacher-c', primaryTeacherId: 'teacher-c', coTeacherIds: [], cohorts: [] },
  ],
};
const identityExam = { ...initialExamSessions[0], courseId: identityCourse.id, sectionId: 'section-b', sectionNo: '1' };

test('canonical Section resolves across repeated numbers, years and semesters independently of array order', () => {
  for (const id of ['section-a', 'section-b', 'section-c']) {
    const exam = { ...identityExam, sectionId: id };
    assert.equal(examSection(exam, [identityCourse])?.id, id);
    assert.equal(examSection(exam, [{ ...identityCourse, sections: [...identityCourse.sections].reverse() }])?.id, id);
  }
});

test('canonical relationship survives renumbering and rejects missing or foreign IDs without fallback', () => {
  assert.equal(examSection(identityExam, [{ ...identityCourse, sections: identityCourse.sections.map(s => ({ ...s, sectionNo: '9' })) }])?.id, 'section-b');
  assert.equal(resolveExamSection({ ...identityExam, sectionId: 'foreign' }, [identityCourse]).status, 'missing');
  assert.equal(resolveExamSection({ ...identityExam, courseId: 'missing' }, [identityCourse]).status, 'missing');
});

test('Student period and Wizard option use the resolved Section period without a guessed fallback', () => {
  assert.equal(formatSectionAcademicPeriod(identityCourse.sections[0]), 'ภาคเรียนที่ 1 / ปีการศึกษา 2568');
  assert.equal(formatSectionAcademicPeriod(identityCourse.sections[2]), 'ภาคเรียนที่ 2 / ปีการศึกษา 2569');
  assert.equal(formatSectionAcademicPeriod({ ...identityCourse.sections[0], semester: 'summer' }), 'ภาคฤดูร้อน / ปีการศึกษา 2568');
  assert.equal(formatSectionAcademicPeriod(undefined), undefined);
  assert.equal(formatSectionAcademicPeriod(examSection({ ...identityExam, sectionId: 'missing' }, [identityCourse])), undefined);
  const labels = identityCourse.sections.map(formatSectionOption);
  assert.equal(new Set(labels).size, 3);
  assert.ok(labels[0].includes('ตอนเรียน 1 | ภาคเรียนที่ 1 / ปีการศึกษา 2568'));
  assert.ok(labels.every((label) => !label.includes(' ? ')));
});

test('teacher monitoring never grants another same-number Section and Student eligibility uses actual Section', () => {
  assert.equal(getAuthorizedMonitoringExams([identityExam], coursesForTeacher([identityCourse], 'teacher-a')).length, 0);
  assert.equal(getAuthorizedMonitoringExams([identityExam], coursesForTeacher([identityCourse], 'teacher-b')).length, 1);
  const roster = resolveEligibleExamStudents(identityExam, [identityCourse], initialStudents);
  assert.deepEqual(roster.map(s => s.id), [initialStudents[1].id]);
});

test('legacy migration preserves IDs, ordered rosters, snapshots and historical references idempotently', () => {
  const single = { ...identityCourse, sections: [identityCourse.sections[1]] };
  const legacy = { ...identityExam, sectionId: undefined, eligibleStudentIds: ['b', 'a'], importedStudentIds: ['b', 'a'] };
  const migrated = migrateExamSections([legacy], [single]);
  assert.equal(migrated[0].sectionId, 'section-b');
  assert.equal(migrated[0].id, legacy.id);
  assert.equal(migrated[0].eligibleStudentIds, legacy.eligibleStudentIds);
  assert.equal(migrated[0].importedStudentIds, legacy.importedStudentIds);
  assert.deepEqual(migrateExamSections(migrated, [single]), migrated);
  assert.equal(initialExamSessions[0].id, migrated[0].id);
});

test('ambiguous and missing legacy exams remain reviewable and fail closed even after role filtering', () => {
  const legacy = { ...identityExam, sectionId: undefined };
  const [ambiguous] = migrateExamSections([legacy], [identityCourse]);
  assert.equal(ambiguous.sectionResolution, 'ambiguous');
  assert.equal(ambiguous.sectionId, undefined);
  assert.equal(ambiguous.id, legacy.id);
  assert.equal(getAuthorizedMonitoringExams([ambiguous], coursesForTeacher([identityCourse], 'teacher-a')).length, 0);
  const [missing] = migrateExamSections([legacy], []);
  assert.equal(missing.sectionResolution, 'missing');
  assert.deepEqual(migrateExamSections([ambiguous], [identityCourse]), [ambiguous]);
});

test('wizard round trip preserves canonical Section and Exam identity on edit', () => {
  const state = examWizardStateFromSession(identityExam);
  const payload = examWizardToSession(state);
  assert.equal(payload.sectionId, 'section-b');
  const edited = { ...identityExam, ...payload };
  assert.equal(edited.id, identityExam.id);
  assert.equal(edited.sectionId, identityExam.sectionId);
  assert.equal(sectionDeleteError(identityCourse, identityCourse.sections[0], [identityExam]), undefined);
  assert.ok(sectionDeleteError(identityCourse, identityCourse.sections[1], [identityExam]));
});

test('UUID allocation does not reuse sparse or deleted-middle entity IDs across repeated creates', () => {
  for (const prefix of ['tch', 'adm', 'crs']) {
    const records = [{ id: prefix + '_0001' }, { id: prefix + '_0003' }];
    const issued = new Set(records.map(r => r.id));
    issued.add(prefix + '_0002');
    for (let i = 0; i < 100; i++) {
      const id = allocateEntityId(prefix, records);
      assert.ok(!issued.has(id));
      issued.add(id);
      records.push({ id });
    }
  }
});


test('unresolved Section cannot grant snapshot eligibility and canonical historical snapshots remain unchanged', () => {
  const student = initialStudents[0];
  const historical = { ...identityExam, status: 'completed' as const, examDate: '2020-01-01', eligibleStudentIds: [student.id] };
  assert.equal(studentMatchesExamSection(student, historical, undefined), false);
  assert.equal(studentMatchesExamSection(student, historical, examSection(historical, [identityCourse])), true);
  assert.deepEqual(snapshotAffectedExamRosters([historical], [identityCourse], initialStudents, ['section-b']), [historical]);
  const serialized = JSON.parse(JSON.stringify(migrateExamSections([{ ...identityExam, sectionId: undefined }], [identityCourse])));
  assert.equal(resolveExamSection(serialized[0], [identityCourse]).status, 'ambiguous');
  assert.deepEqual(migrateExamSections(serialized, [identityCourse]), serialized);
});

test('catalog master and explicit plans exist without Sections or assigned teachers', () => {
  const input = { code: 'FE01-CATALOG', name: 'รายวิชาทดสอบ', facultyId: baseCourse.facultyId!, departmentId: baseCourse.departmentId!, status: 'active' as const };
  assert.equal(validateCourseInput(courses, academic, input), undefined);
  const catalog = saveCourse(courses, academic, input);
  const course = catalog[0];
  assert.deepEqual(course.sections, []);
  assert.ok(validateCourseInput(catalog, academic, { ...input, code: 'fe01-catalog' }));
  const term = { academicYear: 2569, semester: 'summer' as const };
  assert.ok(!courseOfferingsForTerm(catalog, term).some((row) => row.course.id === course.id));
  const planned = changeCoursePlan(catalog, course.id, term, 'add');
  const [offering] = courseOfferingsForTerm(planned, term);
  assert.equal(offering.planned, true);
  assert.deepEqual(offering.sections, []);
  assert.deepEqual(offering.teacherIds, []);
  assert.ok(courseDeleteError(offering.course, []));
  assert.throws(() => changeCoursePlan(planned, course.id, term, 'add'));
  assert.ok(!courseOfferingsForTerm(planned, { ...term, semester: 1 }).some((row) => row.course.id === course.id));
  assert.deepEqual(saveCourse(planned, academic, { ...input, name: 'แก้ชื่อ' }, course.id)[0].plannedTerms, [term]);
  assert.deepEqual(migrateCourses(planned, academic)[0].plannedTerms, [term]);
  assert.equal(courseOfferingsForTerm(changeCoursePlan(planned, course.id, term, 'remove'), term).length, 0);
});

test('offering counts are scoped to a term and distinct across Section teacher assignments', () => {
  const [first, second] = baseCourse.sections;
  const course = { ...baseCourse, sections: [first, { ...second, coTeacherIds: [first.teacherId] }, {
    ...second, academicYear: first.academicYear - 1, teacherId: 'other', primaryTeacherId: 'other',
  }] };
  const term = { academicYear: first.academicYear, semester: 1 as const };
  const [offering] = courseOfferingsForTerm([course], term);
  assert.equal(offering.sections.length, 2);
  assert.deepEqual(offering.teacherIds.sort(), [first.teacherId, second.teacherId].sort());
  assert.equal(sectionStudentCount(students, first), students.filter((student) => student.accountStatus === 'active' && studentMatchesSection(student, first)).length);
  assert.equal(courseOfferingsForTerm([course], { ...term, semester: 2 }).length, 0);
  assert.equal(courseOfferingsForTerm([course], { ...term, academicYear: term.academicYear - 1 })[0].sections.length, 1);
});

test('matching canonical Exam blocks term reparent while allowing same-term renumber', () => {
  const section = baseCourse.sections[0];
  const id = sectionIdOf(baseCourse.id, section);
  const exam = { ...initialExamSessions[0], courseId: baseCourse.id, sectionId: id };
  const local = sectionInput({ academicYear: section.academicYear, semester: section.semester as 1, sectionNumber: 33 });
  assert.equal(sectionReassignmentError(courses, [exam], local, id), undefined);
  assert.match(sectionReassignmentError(courses, [exam], { ...local, semester: 2 }, id) || '', /ข้อมูลการสอบ/);
});

test('fresh Course and resolved Exam seeds retain valid academic, roster and history references', () => {
  const exams = migrateExamSections(initialExamSessions, courses);
  assert.equal(new Set(initialCourses.map((course) => course.courseCode)).size, initialCourses.length);
  for (const course of initialCourses) {
    const department = academic.departments.find((record) => record.id === course.departmentId);
    assert.equal(department?.facultyId, course.facultyId);
    for (const section of course.sections) {
      for (const id of [section.teacherId, ...(section.coTeacherIds || [])]) {
        assert.ok(initialTeachers.some((teacher) => teacher.id === id));
      }
      for (const cohort of section.cohorts || []) {
        assert.ok(academic.majors.some((major) => major.id === cohort.majorId && major.departmentId === course.departmentId));
      }
    }
  }
  for (const exam of exams) {
    assert.equal(examSection(exam, courses)?.id, exam.sectionId);
    assert.ok(exam.sectionId);
    assert.ok(initialRooms.some((room) => room.id === exam.roomId));
  }
  for (const record of [...initialSeatAssignments, ...initialSubmissions, ...initialViolations]) {
    assert.ok(exams.some((exam) => exam.id === record.examId));
    assert.ok(students.some((student) => student.id === record.studentId));
  }
});

test('Course CSV shares catalog normalization and treats matching inactive records as existing', () => {
  const academic = createInitialAcademicState();
  const catalog = migrateCourses(initialCourses, academic);
  const existing = { ...catalog[0], status: 'inactive' as const };
  const scope = { facultyId: existing.facultyId!, departmentId: existing.departmentId! };
  const rows = reviewCourseImport([
    ['courseCode', 'courseName'],
    [existing.courseCode.toLowerCase(), existing.courseName],
    [' 00140 ', 'ชื่อรายวิชา'],
    ['00140', ' ชื่อรายวิชา '],
  ], [existing], academic, scope);
  assert.deepEqual(rows.map((row) => row.status), ['EXISTING_MATCH', 'NEW_VALID', 'DUPLICATE_IN_FILE']);
  assert.equal(rows[1].input.code, '00140');
  assert.equal(existing.status, 'inactive');
});

test('Course CSV rejects ambiguous, invalid, conflicting and unowned rows', () => {
  const academic = createInitialAcademicState();
  const existing = migrateCourses(initialCourses, academic)[0];
  const scope = { facultyId: existing.facultyId!, departmentId: existing.departmentId! };
  const headers = ['courseCode', 'courseName'];
  assert.throws(() => reviewCourseImport([['courseCode', 'courseCode'], ['A', 'B']], [], academic, scope), /หัวคอลัมน์/);
  assert.throws(() => reviewCourseImport([headers], [], academic, scope), /ไม่มีข้อมูล/);
  const ambiguous = { ...existing, id: 'ambiguous' };
  const rows = reviewCourseImport([
    headers, [existing.courseCode, existing.courseName], ['z', 'First'], [' Z ', 'Second'],
    ['**', 'Invalid'], ['A'], ['B', ''], ['C', 'valid'],
  ], [existing, ambiguous], academic, scope);
  assert.deepEqual(rows.map((row) => row.status), ['CONFLICT', 'CONFLICT', 'CONFLICT', 'INVALID', 'INVALID', 'INVALID', 'NEW_VALID']);
  const inactiveAcademic: typeof academic = {
    ...academic, faculties: academic.faculties.map((faculty) => ({ ...faculty, status: 'inactive' })),
  };
  const [inactive] = reviewCourseImport([headers, ['A', 'Valid']], [], inactiveAcademic, scope);
  assert.equal(inactive.status, 'INVALID');
  assert.match(inactive.error!, /เปิดใช้งาน/);
});

test('Faculty-only imports preserve a matching Department Course and reject codes globally', () => {
  const existing = { ...courses[0], status: 'inactive' as const };
  const newFaculty = { ...academic.faculties[0], id: 'second-faculty', code: 'OTH', name: 'คณะทดสอบ' };
  const state = { ...academic, faculties: [...academic.faculties, newFaculty] };
  const table = [['courseCode', 'courseName'], [existing.courseCode, existing.courseName]];
  assert.equal(reviewCourseImport(table, [existing], state, { facultyId: existing.facultyId! })[0].status, 'EXISTING_MATCH');
  assert.equal(reviewCourseImport(table, [existing], state, { facultyId: newFaculty.id })[0].status, 'CONFLICT');
  const input = { code: '00155', name: 'รายวิชาใหม่', facultyId: newFaculty.id, status: 'active' as const };
  assert.equal(validateCourseInput([existing], state, input), undefined);
  assert.match(validateCourseInput([existing], state, { ...input, departmentId: existing.departmentId })!, /สัมพันธ์กับคณะ/);
  const created = saveCourse([existing], state, input);
  assert.equal(created[0].departmentId, undefined);
  assert.deepEqual(migrateCourses(created, state)[0], created[0]);
  assert.equal(created[1].departmentId, existing.departmentId);
});

test('period options use canonical year and persisted terms, and both domain commands reject unsupported semesters', () => {
  const legacy = { ...courses[0], plannedTerms: [{ academicYear: 2555, semester: 2 as const }] };
  assert.deepEqual(academicPeriodYears([legacy], 2571).slice(0, 2), [2571, 2570]);
  assert.ok(academicPeriodYears([legacy], 2571).includes(2555));
  const raw = sectionInput({ academicYear: 2570, semester: 3 as 1, cohorts: [], rosterStatus: 'pending' });
  assert.match(validateSectionInput(courses, academic, initialTeachers, raw)!, /ภาคการศึกษา/);
  assert.throws(() => changeCoursePlan(courses, raw.courseId, raw, 'add'), /ภาคการศึกษา/);
  assert.match(validateSectionInput(courses, academic, initialTeachers, { ...raw, semester: 'summer' })!, /ยัง|เริ่มแล้ว/);
});

test('batch assignment rejects invalid Courses, Teachers and repeated numbers without mutating Catalog', () => {
  const before = JSON.stringify(courses);
  const term = { academicYear: 2569, semester: 1 as const };
  const numbers = nextSectionNumbers(courses[0], term, 2);
  assert.deepEqual(numbers, [3, 4]);
  const batch = { ...term, primaryTeacherId: 'tch_0001', courses: [{
    courseId: courses[0].id, sections: numbers.map((sectionNumber) => ({ sectionNumber, coTeacherIds: ['tch_0002'] })),
  }] };
  assert.throws(() => createTeachingAssignment(courses, academic, initialTeachers, {
    ...batch, courses: [{ ...batch.courses[0], sections: [...batch.courses[0].sections, batch.courses[0].sections[0]] }],
  }), /หมายเลขตอนเรียนซ้ำ/);
  assert.throws(() => createTeachingAssignment(courses, academic, initialTeachers, { ...batch, primaryTeacherId: 'tch_0002' }), /คนละบัญชี/);
  assert.throws(() => createTeachingAssignment(courses, academic, initialTeachers, { ...batch, primaryTeacherId: 'missing' }), /ผู้สอนหลัก/);
  const inactive = [{ ...courses[0], status: 'inactive' as const }, ...courses.slice(1)];
  assert.throws(() => createTeachingAssignment(inactive, academic, initialTeachers, batch), /ปิดใช้งาน/);
  const added = createTeachingAssignment(courses, academic, initialTeachers, batch);
  assert.equal(added.created, 2);
  assert.deepEqual(added.courses[0].sections.slice(0, courses[0].sections.length), courses[0].sections);
  assert.equal(JSON.stringify(courses), before);
});

test('explicit pending Section denies current and snapshot eligibility and can be configured empty then populated', () => {
  const course = { ...courses[0], id: 'roster-course', sections: [], departmentId: undefined, department: '' };
  const { courses: pending } = createTeachingAssignment([course], academic, initialTeachers, {
    academicYear: 2569, semester: 1, primaryTeacherId: 'tch_0001',
    courses: [{ courseId: course.id, sections: [{ sectionNumber: 1, coTeacherIds: [] }] }],
  });
  const section = pending[0].sections[0];
  const student = initialStudents[0];
  const exam = { ...initialExamSessions[0], courseId: course.id, sectionId: section.id, status: 'completed' as const, eligibleStudentIds: [student.id] };
  assert.equal(sectionRosterStatus(section), 'pending');
  assert.equal(studentMatchesExamSection(student, exam, section), false);
  assert.deepEqual(coursesForStudent(pending, student, [exam]), []);
  assert.equal(coursesForTeacher(pending, 'tch_0001').length, 1);
  const scoped = { cohorts: [], includedStudentIds: [], excludedStudentIds: [] };
  const empty = configureSectionRoster(pending, academic, initialStudents, section.id!, scoped);
  assert.equal(sectionRosterStatus(empty[0].sections[0]), 'configured');
  assert.equal(sectionStudentCount(initialStudents, empty[0].sections[0]), 0);
  const populated = configureSectionRoster(empty, academic, initialStudents, section.id!, { ...scoped, includedStudentIds: [student.id] });
  assert.equal(sectionStudentCount(initialStudents, populated[0].sections[0]), 1);
  assert.equal(coursesForStudent(populated, student).length, 1);
  const excluded = configureSectionRoster(populated, academic, initialStudents, section.id!, {
    ...scoped, cohorts: [{ majorId: student.majorId!, admissionYear: student.admissionYear! }], excludedStudentIds: [student.id],
  });
  assert.equal(studentMatchesSection(student, excluded[0].sections[0]), false);
});

test('roster compatibility infers evidence, retains unknown legacy terms and preserves frozen exam IDs and membership', () => {
  const original = courses[0].sections[0];
  const historical = { ...original, rosterStatus: undefined, semester: 'legacy-period', groupIds: ['unknown-group'], cohorts: [], includedStudentIds: [], excludedStudentIds: [] };
  const legacy = { ...courses[0], sections: [historical] };
  const migrated = migrateCourses([legacy], academic);
  assert.deepEqual(migrateCourses(migrated, academic), migrated);
  const section = migrated[0].sections[0];
  assert.equal(section.semester, 'legacy-period');
  assert.deepEqual(section.groupIds, ['unknown-group']);
  assert.equal(sectionRosterStatus(section), 'pending');
  assert.equal(sectionRosterStatus({ ...original, rosterStatus: undefined }), 'configured');
  const exam = { ...initialExamSessions[0], courseId: legacy.id, sectionId: section.id, status: 'completed' as const, eligibleStudentIds: [initialStudents[0].id] };
  assert.equal(studentMatchesExamSection(initialStudents[0], exam, section, new Date('2090-01-01')), true);
});

test('integrated Section import reuses canonical identities and refuses another Section or an exclusion', () => {
  const source = courses[0];
  const master = students.find((student) => student.id === 'std_0002')!;
  const base = { ...source.sections[0], courseId: source.id, id: 'source-a', cohorts: [], includedStudentIds: [], excludedStudentIds: [] };
  const target = { ...base, id: 'target-b', sectionNumber: 9, sectionNo: '9' };
  const scoped = { majorId: master.majorId!, admissionYear: master.admissionYear! };
  const freshCode = '6700000016606';
  const headers = ['studentCode', 'email', 'fullName'];
  const existing = [master.studentCode, master.email, master.fullName];
  const fresh = [freshCode, 's' + freshCode + '@email.kmutnb.ac.th', 'Synthetic New'];
  const available = [{ ...source, sections: [base, target] }];
  const result = buildSectionRosterImport([headers, existing, fresh, fresh], available, students, [], academic, target.id, scoped);
  assert.equal(result.created, 1);
  assert.equal(result.enrolled, 2);
  assert.equal(result.students.find((student) => student.id === master.id), master);
  const repeat = buildSectionRosterImport([headers, existing, fresh], result.courses, result.students, [], academic, target.id, scoped);
  assert.equal(repeat.enrolled, 0);
  assert.equal(repeat.created, 0);
  const conflict = [{ ...source, sections: [{ ...base, includedStudentIds: [master.id] }, target] }];
  assert.equal(reviewSectionRosterImport([headers, existing], conflict, students, [], academic, target.id, scoped)[0].status, 'SECTION_CONFLICT');
  const excluded = [{ ...source, sections: [base, { ...target, excludedStudentIds: [master.id] }] }];
  assert.equal(reviewSectionRosterImport([headers, existing], excluded, students, [], academic, target.id, scoped)[0].status, 'INVALID');
  assert.equal(reviewSectionRosterImport([headers, [master.studentCode, master.email, 'ชื่อ ผิด']], available, students, [], academic, target.id, scoped)[0].status, 'IDENTITY_CONFLICT');
});

test('bulk teaching import rejects numeric Course Codes and conflicts, keeps explicit Sections and is idempotent', () => {
  const headers = ['courseCode', 'courseName', 'sectionNumber', 'primaryTeacherEmail', 'coTeacherEmails'];
  const scope = { academicYear: 2569, semester: 2 as const, createMissing: true, facultyId: courses[0].facultyId! };
  const row = ['00160', 'Course 160', 8, initialTeachers[0].email, initialTeachers[1].email];
  assert.throws(() => buildTeachingImport([headers, row], courses, initialTeachers, academic, { ...scope, createMissing: false }), /ไม่พบรายวิชา/);
  assert.throws(() => buildTeachingImport([headers, [160, ...row.slice(1)]], courses, initialTeachers, academic, scope), /รหัสวิชาต้องเป็นข้อความ/);
  assert.throws(() => buildTeachingImport([headers, row, ['00160', 'Different', ...row.slice(2)]], courses, initialTeachers, academic, scope), /ขัดแย้ง/);
  const result = buildTeachingImport([headers, row, row], courses, initialTeachers, academic, scope);
  assert.equal(result.createdCourses, 1);
  assert.equal(result.createdSections, 1);
  assert.equal(result.courses[0].sections[0].sectionNumber, 8);
  assert.equal(result.courses[0].sections[0].rosterStatus, 'pending');
  assert.equal(result.courses[0].courseCode, '00160');
  const mismatch = reviewTeachingImport([headers, ['00160', 'Course 160', 8, initialTeachers[1].email]], result.courses, initialTeachers, academic, scope);
  assert.equal(mismatch.rows[0].sectionResult, 'SECTION_CONFLICT');
  const again = buildTeachingImport([headers, row], result.courses, initialTeachers, academic, scope);
  assert.equal(again.createdSections, 0);
  assert.deepEqual(again.courses, result.courses);
});
