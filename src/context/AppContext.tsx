import { answerFileError, questionPolicyError, submissionCompliance, submissionPolicyChanged } from '../services/questionSubmission';
import { getStagedUploads, hasExamStagedFiles } from '../services/stagedUploadStorage';
import { clearConfiguredAttempt, getStudentAttemptStagingKey, resumeConfiguredAttempt } from '../services/studentDemoRetry';
import { normalizeAuditCollection } from '../services/auditState';
import { examWizardStateFromSession, validateExamWizard } from '../services/examWizard';
import { reopeningDeadline, scheduledDeadline, submissionDeadline } from '../services/examTiming';
import { teacherCanManageSection } from '../services/courseState';
import { examTimeCommandError, planExamTimeAdjustment } from '../services/examCommand';
import { allocateEntityId } from '../services/entityIdentity';
import { examSection, migrateExamSections, sectionIdOf } from '../services/sectionIdentity';
import { useAcademicYear, withCalculatedStudentYear, withoutStudentYear } from '../utils/academicYear';
import { reviewNewStudents } from '../services/rosterImport';
import { buildSectionRosterImport, reviewTeacherSectionImport } from '../services/sectionRosterImport';
import { reviewCourseImport, type CourseImportScope } from '../services/courseImport';
import { createStudentMaster, studentAcademicError, studentIdentityError, studentIdentityMatches, studentRegistrationError, type StudentImportContext } from '../services/studentMaster';
import { addCs301DemoCoTeacher } from '../data/teacherCourseDemo';
import { RoomState, RoomAction, RoomActionResult } from '../types/rooms';
import { FaceEnrollmentStatus, MockAuthUser } from '../types/auth';
import { applyRoomAction, migrateRoomState, projectRooms } from '../services/roomState';
import { initializeFixedRooms, managedFloorFour } from '../services/fixedRoomCatalog';
import {
  completeMockRegistration as completeMockRegistrationState,
  initialMockAuthUsers,
  migrateMockAuthUsers, studentAuthSeeds,
  mockAuthStorageKey, resolveTeacherAccount,
  normalizeAuthEmail, normalizeStudentCode,
} from '../services/authState';
import { CourseActionResult, CourseInput, CourseTerm, SectionInput, SectionRosterInput, TeachingAssignmentInput } from '../types/course';
import { createTeachingAssignment } from '../services/teachingAssignment';
import { buildTeachingImport, type TeachingImportScope, type TeachingImportTable } from '../services/teachingImport';
import {
  addStudentsToSection as addStudentEnrollments, buildCourseRecord, changeCoursePlan, configureSectionRoster, courseDeleteError, coursesForStudent, coursesForTeacher,
  enrollmentExamReferenceError,
  findSection, findStudentEnrollmentInCourse, migrateCourses,
  moveStudentBetweenSections as moveStudentEnrollment, removeStudentFromSection as removeStudentEnrollment,
  saveCourse, saveSection, sectionDeleteError, sectionReassignmentError,
  snapshotAffectedExamRosters, studentMatchesExamSection, studentMatchesSection, validateCourseInput, validateSectionInput,
} from '../services/courseState';
import { openPersistence, readCollection } from '../services/browserPersistence';
import { upgradeDemoMajorNames, upgradeLegacyAcademicDemo } from '../services/academicDemoMigration';
import React, { createContext, useCallback, useContext, useState, useLayoutEffect, useMemo, useRef, ReactNode } from 'react';
import {
  Role,
  AppLanguage,
  Student,
  Teacher,
  Admin,
  Room,
  Course,
  ExamSession,
  SeatAssignment,
  Submission,
  Violation,
  AuditLog,
  AccountStatus,
  MachineStatus,
  ViolationType,
  CheatDetectionRules
} from '../types';
import { getTranslation } from '../i18n/translations';
import { allocateExamSeats, availableExamSeats, fullLayout, validLayout } from '../services/examLayout';
import { canManageExamArea, examAreaCommandError, examSeatRosterIds, formatExamArea, planExamArea } from '../services/examArea';
import { resolveAcademicCalendar } from '../utils/academicCalendar';
import { persistExamDraft, sameExamReservation, wizardExamName, type ExamDraftRecord, type ExamRoomReservation } from '../services/examWizard';
import { parseCourseSemester } from '../utils/academicPeriod';
import { canEditExamSeats, canEditExamSetup, getEffectiveExamStatus } from '../services/examStatus';
import { getEffectiveNow, setDemoTimePreset } from '../services/demoTime';
import { canSubmitStudentAttempt, createFreshStudentExamAttemptId, demoSubmissionStorageKey, isDemoSubmissionRetry, recordStudentSubmission } from '../services/studentDemoRetry';
import { useExamClock } from '../utils/useExamClock';
import { getAdminRouteFromHash } from '../utils/adminRoutes';
import { AcademicInput, AcademicResult, AcademicState, AcademicTier } from '../types/academic';
import {
  AcademicStructureTransactionResult,
  AcademicStructureWizardDraft,
  buildAcademicStructureTransaction,
} from '../services/academicStructureWizard';
import {
  academicDeleteError, createInitialAcademicState, isAcademicPathActive, migrateAcademicState, migrateAcademicStudents,
  migrateAcademicTeachers, normalizeAcademicInput, saveAcademicState, studentAcademicFields, teacherAcademicFields,
  validateAcademicInput, validateStudentClassGroup, validateTeacherAffiliation,
} from '../services/academicState';
import {
  initialStudents,
  initialTeachers,
  initialAdmins,
  initialRooms,
  initialCourses,
  initialExamSessions,
  initialSeatAssignments,
  initialSubmissions,
  initialViolations
} from '../data/initialData';

type TeacherRosterAddition =
  | { source: 'manual'; studentIds: string[] }
  | { source: 'csv'; table: string[][]; studentIds: string[] };

export interface ToastMessage {
  id: string;
  title: string;
  message?: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

interface AppContextType {
  // Localization & Language
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
  t: (key: string, fallback?: string) => string;

  // Navigation & Role
  role: Role | null;
  setRole: (role: Role | null) => void;
  activeAdminRoute: string;
  setActiveAdminRoute: (route: string) => void;
  activeTeacherRoute: string;
  setActiveTeacherRoute: (route: string) => void;
  activeStudentStep: 'ST1' | 'ST2A' | 'ST2B' | 'ST2C' | 'ST3' | 'ST4' | 'ST5' | 'ST6' | 'ST7';
  setActiveStudentStep: (step: 'ST1' | 'ST2A' | 'ST2B' | 'ST2C' | 'ST3' | 'ST4' | 'ST5' | 'ST6' | 'ST7') => void;

  // Active Users
  currentStudent: Student | null;
  setCurrentStudent: (student: Student | null) => void;
  currentTeacher: Teacher | null;
  setCurrentTeacher: (teacher: Teacher | null) => void;
  authenticatedTeacherAccountId: string | null;
  startAuthenticatedTeacherSession: (accountId: string) => Teacher | null;
  currentAdmin: Admin | null;
  setCurrentAdmin: (admin: Admin | null) => void;
  currentExamId: string;
  setCurrentExamId: (id: string) => void;
  studentExamAttemptId: string;
  startStudentExamAttempt: (student: Student, examId: string) => void;
  enterStudentExam: (examId: string) => boolean;

  // Frontend-only authentication mock state
  mockAuthUsers: MockAuthUser[];
  completeMockRegistration: (userId: string, faceStatus: FaceEnrollmentStatus, password: string, confirmation: string) => { success: boolean; error?: string };

  // Active Violation for Student ST8 Overlay
  activeViolationAlert: Violation | null;
  setActiveViolationAlert: (violation: Violation | null) => void;
  acknowledgeViolation: (id: string) => void;

  // Security & Proctoring
  securityRules: CheatDetectionRules;
  updateSecurityRules: (rules: Partial<CheatDetectionRules>) => void;

  // Collections
  academicState: AcademicState;
  saveAcademicRecord: (tier: AcademicTier, input: AcademicInput, id?: string) => AcademicResult;
  saveAcademicStructure: (draft: AcademicStructureWizardDraft) => AcademicStructureTransactionResult & AcademicResult;
  deleteAcademicRecord: (tier: AcademicTier, id: string) => AcademicResult;
  setAcademicStatus: (tier: AcademicTier, id: string, status: 'active' | 'inactive') => AcademicResult;
  assignStudentsToClassGroup: (groupId: string, studentIds: string[], allowReassign?: boolean) => AcademicResult;
  students: Student[];
  roomReservations: ExamRoomReservation[];
  /** Existing Student master records available for teacher Section enrollment search. */
  studentDirectory: Student[];
  teachers: Teacher[];
  admins: Admin[];
  rooms: Room[];
  roomState: RoomState;
  manageRooms: (action: RoomAction) => RoomActionResult;
  courses: Course[];
  examSessions: ExamSession[];
  seatAssignments: SeatAssignment[];
  submissions: Submission[];
  violations: Violation[];
  auditLogs: AuditLog[];

  // Toasts
  toasts: ToastMessage[];
  showToast: (title: string, message?: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  // Student Actions
  addStudent: (student: Omit<Student, 'id'>) => boolean;
  importStudents: (table: string[][], scope: StudentImportContext) => AcademicResult & { created?: number; skipped?: number };
  importSectionRoster: (sectionId: string, table: string[][], scope: StudentImportContext) => AcademicResult & { created?: number; enrolled?: number };
  updateStudent: (id: string, updates: Partial<Student>) => boolean;
  deleteStudent: (id: string) => boolean;
  updateAccountStatus: (id: string, status: AccountStatus, reason?: string) => boolean;
  updateFaceReference: (id: string, url: string) => void;

  // Teacher Actions
  addTeacher: (teacher: Omit<Teacher, 'id'>) => boolean;
  updateTeacher: (id: string, updates: Partial<Teacher>) => boolean;
  deleteTeacher: (id: string) => boolean;

  // Admin Actions
  addAdmin: (admin: Omit<Admin, 'id'>) => void;
  updateAdmin: (id: string, updates: Partial<Admin>) => void;
  deleteAdmin: (id: string) => boolean;

  // Room Actions

  // Course Actions
  addCourse: (course: Omit<Course, 'id'>) => void;
  updateCourse: (id: string, updates: Partial<Course>) => void;
  deleteCourse: (id: string) => boolean;
  saveCourseRecord: (input: CourseInput, id?: string) => CourseActionResult;
  importCourses: (table: string[][], scope: CourseImportScope) => CourseActionResult & { created?: number; skipped?: number };
  saveCoursePlan: (courseId: string, term: CourseTerm, action: 'add' | 'remove') => CourseActionResult;
  saveSectionRecord: (input: SectionInput, id?: string) => CourseActionResult;
  saveTeachingAssignment: (input: TeachingAssignmentInput) => CourseActionResult & { created?: number };
  importTeachingAssignments: (table: TeachingImportTable, scope: TeachingImportScope) => CourseActionResult & {
    createdCourses?: number; createdSections?: number; skipped?: number;
  };
  saveSectionRoster: (id: string, input: SectionRosterInput) => CourseActionResult;
  deleteSectionRecord: (sectionId: string) => CourseActionResult;
  setSectionStatus: (sectionId: string, status: 'active' | 'inactive') => CourseActionResult;
  addStudentsToSection: (sectionId: string, input: TeacherRosterAddition) => CourseActionResult;
  previewTeacherRosterImport: (sectionId: string, table: string[][]) => ReturnType<typeof reviewTeacherSectionImport>;
  moveStudentBetweenSections: (studentId: string, fromSectionId: string, toSectionId: string) => CourseActionResult;
  removeStudentFromSection: (studentId: string, sectionId: string) => CourseActionResult;
  findStudentSectionInCourse: (studentId: string, courseId: string, targetSectionId: string) => { sectionId: string; sectionNo: string; manageable: boolean } | null;

  // Exam Actions
  createExamSession: (exam: Omit<ExamSession, 'id'>) => boolean;
  saveTeacherExamDraft: (draft: ExamDraftRecord) => boolean;
  updateExamSession: (id: string, updates: Partial<ExamSession>) => Promise<boolean | undefined>;
  updateExamArea: (id: string, layout: NonNullable<ExamSession['layout']>, reviewed: SeatAssignment[], reason: string) => Promise<boolean>;
  adjustExamTime: (examId: string, deltaMinutes: number, scope: 'room' | 'student', targetStudentId?: string, reason?: string) => boolean;
  reopenSubmission: (examId: string, extraMinutes: number, scope: 'room' | 'student', targetStudentId?: string, reason?: string) => boolean;

  // Seat Assignment Actions
  assignSeat: (examId: string, seatNo: string, studentId: string, reason?: string) => boolean;
  unassignSeat: (examId: string, seatNo: string) => boolean;
  autoAssignSeats: (examId: string, roomId: string) => void;

  // Submission Actions
  submitStudentFiles: (examId: string, studentId: string, ids: string[], mode: 'voluntary' | 'timeout') => Promise<boolean>;

  // Simulation helpers
  triggerViolation: (examId: string, studentId: string, seatNo: string, type: ViolationType, detail: string) => void;
  toggleMachineStatus: (roomId: string, seatNo: string, status: MachineStatus) => void;
  resetToMockDefaults: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const defaultSecurityRules: CheatDetectionRules = {
  multipleFaceDetection: true,
  lookingAwayDetection: true,
  lookingAwayThresholdSeconds: 4,
  windowSwitchDetection: true,
  allowedWindowSwitches: 1,
  urlWhitelistEnforcement: true,
  whitelistedUrls: ['*.icit.university.ac.th', 'python.org/docs'],
};

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const examNow = useExamClock();
  // Website language state (default: 'th')
  const [language, setLanguageState] = useState<AppLanguage>('th');

  const setLanguage = (_lang: AppLanguage) => {
    setLanguageState('th');
  };

  const toggleLanguage = () => {
    setLanguage('th');
  };

  const t = (key: string, fallback?: string) => {
    return getTranslation(key, language, fallback);
  };

  const [persistence] = useState(() => {
    const store = openPersistence(localStorage);
    upgradeLegacyAcademicDemo(localStorage, store);
    upgradeDemoMajorNames(localStorage, store);
    return store;
  });
  const safeParse = <T,>(key: string, fallback: T) => readCollection(localStorage, key, fallback);

  // Load initial from localStorage if available
  // Authentication is session-only. Always begin at the login landing page
  // instead of restoring a previously selected simulation role.
  const [role, setSessionRole] = useState<Role | null>(null);
  const [authenticatedTeacherAccountId, setAuthenticatedTeacherAccountId] = useState<string | null>(null);
  const setRole = (nextRole: Role | null) => {
    setAuthenticatedTeacherAccountId(null);
    setSessionRole(nextRole);
  };

  const [activeAdminRoute, setActiveAdminRoute] = useState<string>(() => getAdminRouteFromHash());
  const [activeTeacherRoute, setActiveTeacherRoute] = useState<string>('T1');
  const [activeStudentStep, setActiveStudentStep] = useState<'ST1' | 'ST2A' | 'ST2B' | 'ST2C' | 'ST3' | 'ST4' | 'ST5' | 'ST6' | 'ST7'>('ST1');

  const [legacyAcademicSnapshot] = useState<unknown>(() =>
    safeParse('securelab_academic_state', createInitialAcademicState()));
  const [storedAcademicState, setAcademicState] = useState<AcademicState>(() =>
    migrateAcademicState(legacyAcademicSnapshot));

  const [storedStudentsState, setStudents] = useState<Student[]>(() => {
    const storedStudents = safeParse('securelab_students', initialStudents);
    const seedMigrationKey = 'securelab_academic_mock_students_v1';
    let mergedStudents = storedStudents;

    if (localStorage.getItem(seedMigrationKey) !== 'complete') {
      const existingIds = new Set(storedStudents.map((student) => student.id));
      const academicSamples = initialStudents.filter((student) =>
        (student.id.startsWith('std_inet_') || student.id.startsWith('std_ine_')) &&
        storedAcademicState.majors.some((major) => major.id === student.majorId) &&
        !storedStudents.some((item) => studentIdentityMatches(student, item)));
      mergedStudents = [
        ...storedStudents,
        ...academicSamples.filter((student) => !existingIds.has(student.id)),
      ];
    }

    return migrateAcademicStudents(mergedStudents, storedAcademicState, legacyAcademicSnapshot);
  });

  const currentAcademicYear = useAcademicYear();
  const academicState = storedAcademicState;
  const students = useMemo(() => storedStudentsState.map((student) => ({
    ...withCalculatedStudentYear(student, currentAcademicYear), ...studentAcademicFields(academicState, student),
  })), [storedStudentsState, academicState, currentAcademicYear]);

  const [teachers, setTeachers] = useState<Teacher[]>(() => {
    return migrateAcademicTeachers(safeParse('securelab_teachers', initialTeachers), academicState);
  });

  const [admins, setAdmins] = useState<Admin[]>(() => {
    return safeParse('securelab_admins', initialAdmins);
  });

  const [storedAuthUsers, setMockAuthUsers] = useState<MockAuthUser[]>(() =>
    migrateMockAuthUsers(safeParse<unknown>(mockAuthStorageKey, initialMockAuthUsers), studentAuthSeeds(students)));
  const mockAuthUsers = useMemo(() => migrateMockAuthUsers(storedAuthUsers, studentAuthSeeds(students)), [storedAuthUsers, students]);

  const [roomState, setRoomState] = useState<RoomState>(() =>
    initializeFixedRooms(migrateRoomState(safeParse<unknown>('securelab_room_state', null), safeParse('securelab_rooms', initialRooms))));
  const managedRoomState = useMemo(() => managedFloorFour(roomState), [roomState]);
  const rooms = useMemo(() => projectRooms(roomState), [roomState]);

  const [storedCourses, setCourses] = useState<Course[]>(() => {
    const migrated = migrateCourses(safeParse('securelab_courses', initialCourses), academicState, legacyAcademicSnapshot);
    const demoMigrationKey = 'securelab_cs301_teacher_demo_v1';
    if (localStorage.getItem(demoMigrationKey) === 'complete') return migrated;
    return addCs301DemoCoTeacher(migrated);
  });

  const [storedExamSessions, setExamSessions] = useState<ExamSession[]>(() => {
    return migrateExamSections(safeParse('securelab_exams', initialExamSessions), storedCourses).map((exam) =>
      exam.examType ? { ...exam, examName: wizardExamName({ examType: exam.examType, examName: exam.examName || '' }) } : exam);
  });

  const [seatAssignments, setSeatAssignments] = useState<SeatAssignment[]>(() => {
    return safeParse('securelab_seat_assignments', initialSeatAssignments);
  });

  const [submissions, setSubmissions] = useState<Submission[]>(() => {
    return safeParse('securelab_submissions', initialSubmissions);
  });
  const [demoSubmissionAttempts, setDemoSubmissionAttempts] = useState<Submission[]>(() =>
    safeParse(demoSubmissionStorageKey, []));

  const [violations, setViolations] = useState<Violation[]>(() => {
    return safeParse('securelab_violations', initialViolations);
  });

  const [securityRules, setSecurityRules] = useState<CheatDetectionRules>(() => {
    return safeParse('securelab_security_rules', defaultSecurityRules);
  });

  const updateSecurityRules = (rules: Partial<CheatDetectionRules>) => {
    setSecurityRules((prev) => {
      const updated = { ...prev, ...rules };
      return updated;
    });
  };

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => normalizeAuditCollection(safeParse<unknown>('securelab_audit_log', [])));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [activeViolationAlert, setActiveViolationAlert] = useState<Violation | null>(null);

  // Active selected personas
  const [currentStudent, setCurrentStudent] = useState<Student | null>(storedStudentsState[1] || null);
  const derivedCurrentStudent = useMemo(() => currentStudent ? {
    ...withCalculatedStudentYear(currentStudent, currentAcademicYear),
    ...studentAcademicFields(academicState, currentStudent),
  } : null, [currentStudent, currentAcademicYear, academicState]);
  const [currentTeacher, setCurrentTeacher] = useState<Teacher | null>(teachers[0] || null);
  const startAuthenticatedTeacherSession = (accountId: string) => {
    const identity = resolveTeacherAccount(accountId, mockAuthUsers, teachers);
    if (!identity?.account.registered) return null;
    setCurrentTeacher(identity.teacher);
    setAuthenticatedTeacherAccountId(identity.account.id);
    setActiveTeacherRoute('T1');
    setSessionRole('teacher');
    return identity.teacher;
  };
  const [currentAdmin, setCurrentAdmin] = useState<Admin | null>(initialAdmins[0]);
  const [currentExamId, setCurrentExamId] = useState<string>('exam_0001');
  const [studentExamAttemptId, setStudentExamAttemptId] = useState(createFreshStudentExamAttemptId);
  const activeSubmissionIdentity = useRef({ role, studentId: currentStudent?.id, currentExamId, studentExamAttemptId });
  activeSubmissionIdentity.current = { role, studentId: currentStudent?.id, currentExamId, studentExamAttemptId };
  const startStudentExamAttempt = (student: Student, examId: string) => {
    if (!students.some((item) => item.id === student.id && item.accountStatus === 'active')) return;
    setStudentExamAttemptId(createFreshStudentExamAttemptId());
    setCurrentStudent(student);
    setCurrentExamId(examId);
    setActiveStudentStep('ST1');
    setRole('student');
  };
  const enterStudentExam = (examId: string) => {
    const exam = storedExamSessions.find((entry) => entry.id === examId);
    if (!exam || role !== 'student' || !currentStudent ||
      !studentMatchesExamSection(currentStudent, exam, examSection(exam, storedCourses), getEffectiveNow())) return false;
    const error = questionPolicyError(exam);
    if (error) { showToast('เงื่อนไขการส่งไฟล์ไม่ถูกต้อง', error, 'error'); return false; }
    try {
      persistence.assertCurrent();
      if (!exam.submissionPolicyLocked) {
        const next = storedExamSessions.map((entry) => entry.id === examId ? { ...entry, submissionPolicyLocked: true } : entry);
        persistence.commit({ securelab_exams: JSON.stringify(next) });
        setExamSessions(next);
      }
    } catch {
      showToast('เข้าสอบไม่สำเร็จ', 'โหลดหน้าใหม่เพื่อตรวจสอบข้อมูลการสอบก่อนลองอีกครั้ง', 'error');
      return false;
    }
    if (exam.fileRequirements.questionRequirements !== undefined) {
      setStudentExamAttemptId(resumeConfiguredAttempt(examId, currentStudent.id, studentExamAttemptId));
    }
    setCurrentExamId(examId);
    setActiveStudentStep('ST4');
    return true;
  };
  const courses = useMemo(() => role === 'teacher' ? coursesForTeacher(storedCourses, currentTeacher?.id)
    : role === 'student' ? coursesForStudent(storedCourses, derivedCurrentStudent, storedExamSessions, examNow) : storedCourses,
  [role, storedCourses, currentTeacher?.id, derivedCurrentStudent, storedExamSessions, examNow]);
  const examSessions = useMemo(() => role === 'admin' || !role ? storedExamSessions : storedExamSessions.filter((exam) => {
    const section = examSection(exam, storedCourses);
    if (!section) return false;
    const authorized = courses.some((course) => course.id === exam.courseId && course.sections.some((candidate) =>
      sectionIdOf(course.id, candidate) === sectionIdOf(course.id, section)));
    return authorized && (role !== 'student' || Boolean(derivedCurrentStudent && studentMatchesExamSection(derivedCurrentStudent, exam, section, examNow)));
  }), [role, storedExamSessions, storedCourses, courses, derivedCurrentStudent, examNow]);
  const visibleStudents = useMemo(() => {
    if (role === 'student') return students.filter((student) => student.id === currentStudent?.id);
    if (role !== 'teacher') return students;
    const sections = courses.flatMap((course) => course.sections);
    return students.filter((student) => sections.some((section) => studentMatchesSection(student, section)) ||
      storedExamSessions.some((exam) => getEffectiveExamStatus(exam, examNow) !== 'upcoming' && exam.eligibleStudentIds?.includes(student.id) &&
        courses.some((course) => course.id === exam.courseId && Boolean(examSection(exam, storedCourses) && course.sections.some((section) => sectionIdOf(course.id, section) === sectionIdOf(course.id, examSection(exam, storedCourses)!))))));
  }, [role, students, courses, currentStudent?.id, storedExamSessions, examNow]);
  const studentDirectory = role === 'teacher' ? students : visibleStudents;

  useLayoutEffect(() => {
    persistence.commit({
      securelab_academic_state: JSON.stringify(academicState),
      securelab_academic_schema_version: /^[1-4]$/.test(localStorage.getItem('securelab_academic_schema_version') || '') ? '5' : '7',
      securelab_academic_mock_students_v1: 'complete',
      securelab_cs301_teacher_demo_v1: 'complete',
      securelab_language: 'th',
      securelab_students: JSON.stringify(students.map(withoutStudentYear)),
      securelab_teachers: JSON.stringify(teachers),
      securelab_admins: JSON.stringify(admins),
      [mockAuthStorageKey]: JSON.stringify(storedAuthUsers),
      securelab_room_state: JSON.stringify(roomState),
      securelab_courses: JSON.stringify(storedCourses),
      securelab_exams: JSON.stringify(storedExamSessions),
      securelab_seat_assignments: JSON.stringify(seatAssignments),
      securelab_submissions: JSON.stringify(submissions),
      [demoSubmissionStorageKey]: JSON.stringify(demoSubmissionAttempts),
      securelab_violations: JSON.stringify(violations),
      securelab_security_rules: JSON.stringify(securityRules),
      securelab_audit_log: JSON.stringify(auditLogs),
    });
  }, [persistence, academicState, students, teachers, admins, storedAuthUsers, roomState, storedCourses,
    storedExamSessions, seatAssignments, submissions, demoSubmissionAttempts, violations, securityRules, auditLogs]);

  // Toast Helpers
  const showToast = (title: string, message?: string, type: ToastMessage['type'] = 'info') => {
    const id = 'toast_' + Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      dismissToast(id);
    }, 4500);
  };

  const dismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const completeMockRegistration = (userId: string, faceStatus: FaceEnrollmentStatus, password: string, confirmation: string) => {
    const account = mockAuthUsers.find((user) => user.id === userId);
    if (account?.role === 'student') {
      const error = studentRegistrationError(account, students, academicState);
      if (error) return { success: false, error };
    }
    const result = completeMockRegistrationState(mockAuthUsers, userId, faceStatus, password, confirmation);
    if (result.success) {
      const next = [...storedAuthUsers.filter((user) => user.id !== userId), result.users.find((user) => user.id === userId)!];
      try {
        persistence.commit({ [mockAuthStorageKey]: JSON.stringify(next) });
      } catch {
        return { success: false, error: 'ยังยืนยันการบันทึกบัญชีไม่ได้ กรุณาโหลดหน้าใหม่เพื่อตรวจสอบ' };
      }
      setMockAuthUsers(next);
    }
    return { success: result.success, error: result.error };
  };

  const academicFailure = (error: string): AcademicResult => {
    showToast('ไม่สามารถดำเนินการได้', error, 'error');
    return { success: false, error };
  };

  const commitAcademicState = (next: AcademicState) => {
    setAcademicState(next);
    setStudents((current) => current.map((student) => ({ ...student, ...studentAcademicFields(next, student) })));
    setCurrentStudent((current) => current ? { ...current, ...studentAcademicFields(next, current) } : null);
    setTeachers((current) => current.map((teacher) => ({ ...teacher, ...teacherAcademicFields(next, teacher) })));
    setCurrentTeacher((current) => current ? { ...current, ...teacherAcademicFields(next, current) } : null);
    setCourses((current) => migrateCourses(current, next));
  };

  const saveAcademicRecord = (tier: AcademicTier, rawInput: AcademicInput, id?: string): AcademicResult => {
    if (role !== 'admin') return academicFailure('เฉพาะผู้ดูแลระบบเท่านั้น');
    const input = normalizeAcademicInput(rawInput);
    const existingGroup = tier === 'classGroups' && id ? academicState.classGroups.find((group) => group.id === id) : undefined;
    if (existingGroup && (existingGroup.majorId !== input.majorId || existingGroup.admissionYear !== input.admissionYear) &&
      (students.some((student) => student.classGroupId === id) || storedCourses.some((course) =>
        course.sections.some((section) => section.cohorts?.some((cohort) => cohort.classGroupIds?.includes(id)))))) {
      return academicFailure('ไม่สามารถเปลี่ยนสาขาวิชาหรือปีที่เข้าศึกษาของกลุ่มที่มีนักศึกษาหรือตอนเรียนอ้างอิงอยู่');
    }
    const error = validateAcademicInput(academicState, tier, input, id);
    if (error) return academicFailure(error);
    commitAcademicState(saveAcademicState(academicState, tier, input, id));
    showToast('บันทึกข้อมูลสำเร็จ', 'อัปเดตโครงสร้างการศึกษาเรียบร้อยแล้ว', 'success');
    return { success: true };
  };

  const saveAcademicStructure = (
    draft: AcademicStructureWizardDraft,
  ): AcademicStructureTransactionResult & AcademicResult => {
    if (role !== 'admin') {
      const result = academicFailure('เฉพาะผู้ดูแลระบบเท่านั้น');
      return { ...result, groupCodes: [] };
    }
    const transaction = buildAcademicStructureTransaction(academicState, draft);
    if (!transaction.state || transaction.error) {
      const result = academicFailure(transaction.error || 'ไม่สามารถตรวจสอบโครงสร้างการศึกษาได้');
      return { ...transaction, ...result };
    }
    commitAcademicState(transaction.state);
    showToast(
      'เพิ่มโครงสร้างการศึกษาเรียบร้อยแล้ว',
      `สร้างกลุ่มเรียน ${transaction.groupCodes.length} กลุ่ม: ${transaction.groupCodes.join(', ')}`,
      'success',
    );
    return { ...transaction, success: true };
  };

  const deleteAcademicRecord = (tier: AcademicTier, id: string): AcademicResult => {
    if (role !== 'admin') return academicFailure('เฉพาะผู้ดูแลระบบเท่านั้น');
    if (!academicState[tier].some((r) => r.id === id)) return academicFailure('ไม่พบข้อมูลที่ต้องการลบ');
    if (tier === 'faculties' && storedCourses.some((course) => course.facultyId === id))
      return academicFailure('ไม่สามารถลบคณะนี้ได้ เนื่องจากมีรายวิชาอ้างอิงอยู่ กรุณาปิดใช้งานแทน');
    if (tier === 'departments' && storedCourses.some((course) => course.departmentId === id))
      return academicFailure('ไม่สามารถลบภาควิชานี้ได้ เนื่องจากมีรายวิชาอ้างอิงอยู่ กรุณาปิดใช้งานแทน');
    if (tier === 'faculties' && teachers.some((teacher) => teacher.facultyId === id))
      return academicFailure('ไม่สามารถลบคณะนี้ได้ เนื่องจากมีอาจารย์อ้างอิงอยู่ กรุณาปิดใช้งานแทน');
    if (tier === 'departments' && teachers.some((teacher) => teacher.departmentId === id))
      return academicFailure('ไม่สามารถลบภาควิชานี้ได้ เนื่องจากมีอาจารย์อ้างอิงอยู่ กรุณาปิดใช้งานแทน');
    if (tier === 'majors' && storedCourses.some((course) =>
      course.sections.some((section) => section.cohorts?.some((cohort) => cohort.majorId === id))))
      return academicFailure('ไม่สามารถลบสาขาวิชานี้ได้ เนื่องจากมีตอนเรียนอ้างอิงอยู่ กรุณาปิดใช้งานแทน');
    if (tier === 'classGroups' && storedCourses.some((course) =>
      course.sections.some((section) => section.cohorts?.some((cohort) => cohort.classGroupIds?.includes(id)))))
      return academicFailure('ไม่สามารถลบกลุ่มเรียนนี้ได้ เนื่องจากมีตอนเรียนอ้างอิงอยู่ กรุณาปิดใช้งานแทน');
    const error = academicDeleteError(academicState, students, tier, id);
    if (error) return academicFailure(error);
    setAcademicState({ ...academicState, [tier]: academicState[tier].filter((r) => r.id !== id) });
    showToast('ลบข้อมูลเรียบร้อยแล้ว', undefined, 'success');
    return { success: true };
  };

  const setAcademicStatus = (tier: AcademicTier, id: string, status: 'active' | 'inactive'): AcademicResult => {
    if (role !== 'admin') return academicFailure('เฉพาะผู้ดูแลระบบเท่านั้น');
    if (!academicState[tier].some((r) => r.id === id)) return academicFailure('ไม่พบข้อมูล');
    setAcademicState({ ...academicState, [tier]: academicState[tier].map((r) =>
      r.id === id ? { ...r, status, updatedAt: new Date().toISOString() } : r) });
    showToast(status === 'active' ? 'เปิดใช้งานแล้ว' : 'ปิดใช้งานแล้ว', 'ข้อมูลนักศึกษาเดิมยังคงอยู่', 'success');
    return { success: true };
  };

  const assignStudentsToClassGroup = (groupId: string, studentIds: string[], allowReassign = false): AcademicResult => {
    if (role !== 'admin') return academicFailure('เฉพาะผู้ดูแลระบบเท่านั้น');
    const group = academicState.classGroups.find((item) => item.id === groupId);
    if (!group || !isAcademicPathActive(academicState, 'classGroups', group.id)) return academicFailure('กลุ่มเรียนนี้ไม่พร้อมใช้งาน');
    const selected = students.filter((student) => studentIds.includes(student.id));
    if (!selected.length) return academicFailure('กรุณาเลือกนักศึกษาอย่างน้อย 1 คน');
    if (selected.some((student) => student.majorId !== group.majorId || student.admissionYear !== group.admissionYear)) {
      return academicFailure('นักศึกษาที่เลือกต้องมีสาขาวิชาและปีที่เข้าศึกษาตรงกับกลุ่มเรียน');
    }
    const reassignment = selected.filter((student) => student.classGroupId && student.classGroupId !== group.id);
    if (reassignment.length && !allowReassign) return academicFailure('พบนักศึกษาที่อยู่ในกลุ่มอื่น กรุณายืนยันการย้ายกลุ่ม');
    const selectedIds = new Set(studentIds);
    try {
      commitStudents(students.map((student) => selectedIds.has(student.id) ? { ...student, classGroupId: group.id, classGroup: group.code } : student));
    } catch {
      return academicFailure('ยังยืนยันการบันทึกกลุ่มเรียนไม่ได้ กรุณาโหลดหน้าใหม่');
    }
    setCurrentStudent((current) => current && selectedIds.has(current.id) ? { ...current, classGroupId: group.id, classGroup: group.code } : current);
    showToast(reassignment.length ? 'ย้ายกลุ่มนักศึกษาสำเร็จ' : 'เพิ่มนักศึกษาเข้ากลุ่มสำเร็จ', `ดำเนินการกับนักศึกษา ${selected.length} คน`, 'success');
    return { success: true };
  };

  // Student CRUD
  const commitStudents = (next: Student[], nextCourses = storedCourses, rosterChangedIds: string[] = []) => {
    const previous = new Map<string, Student>(students.map((student) => [student.id, student]));
    const changed = next.filter((student) => student !== previous.get(student.id));
    const affected = storedCourses.flatMap((course) => course.sections.filter((section) => changed.some((student) => {
      const before = previous.get(student.id);
      return Boolean(before && studentMatchesSection(before, section)) !== studentMatchesSection(student, section);
    })).map((section) => sectionIdOf(course.id, section)));
    const exams = snapshotAffectedExamRosters(storedExamSessions, storedCourses, students, [...affected, ...rosterChangedIds]);
    const examsChanged = exams.some((exam, index) => exam !== storedExamSessions[index]);
    persistence.commit({
      securelab_students: JSON.stringify(next.map(withoutStudentYear)),
      ...(nextCourses !== storedCourses ? { securelab_courses: JSON.stringify(nextCourses) } : {}),
      ...(examsChanged ? { securelab_exams: JSON.stringify(exams) } : {}),
    });
    if (examsChanged) setExamSessions(exams);
    if (nextCourses !== storedCourses) setCourses(nextCourses);
    setStudents(next);
  };

  const importSectionRoster = (sectionId: string, table: string[][], scope: StudentImportContext): ReturnType<AppContextType['importSectionRoster']> => {
    if (role !== 'admin' || currentAdmin?.accountStatus !== 'active') return { success: false, error: 'เฉพาะผู้ดูแลระบบที่เปิดใช้งาน' };
    try {
      persistence.assertCurrent();
      const result = buildSectionRosterImport(table, storedCourses, students, mockAuthUsers, academicState, sectionId, scope);
      if (result.enrolled) {
        const referenceError = enrollmentExamReferenceError(storedExamSessions, storedCourses, [sectionId]);
        if (referenceError) return { success: false, error: referenceError };
        commitStudents(result.students, result.courses, [sectionId]);
      }
      return { success: true, created: result.created, enrolled: result.enrolled };
    } catch (error) {
      return { success: false, error: error instanceof Error && error.name !== 'QuotaExceededError' ? error.message : 'ยังยืนยันการบันทึกรายชื่อไม่ได้ กรุณาโหลดหน้าใหม่เพื่อตรวจสอบ' };
    }
  };

  const importStudents = (table: string[][], scope: StudentImportContext): ReturnType<AppContextType['importStudents']> => {
    if (role !== 'admin' || currentAdmin?.accountStatus !== 'active') return { success: false, error: 'เฉพาะผู้ดูแลระบบที่เปิดใช้งาน' };
    const scopeError = studentAcademicError(academicState, scope);
    if (scopeError) return { success: false, error: scopeError };
    try {
      const rows = reviewNewStudents(table, students, mockAuthUsers, academicState, scope);
      const invalid = rows.find((row) => row.error);
      if (invalid) return { success: false, error: `แถว ${invalid.line} · ${invalid.error}` };
      const records = rows.filter((row) => row.status === 'NEW_VALID').map((row) => createStudentMaster(row, scope, academicState));
      if (records.length) {
        try {
          commitStudents([...records, ...students]);
        } catch {
          return { success: false, error: 'ยังยืนยันการบันทึกรายชื่อไม่ได้ กรุณาโหลดหน้าใหม่เพื่อตรวจสอบก่อนนำเข้าอีกครั้ง' };
        }
      }
      const skipped = rows.length - records.length;
      showToast('ตรวจรับรายชื่อนักศึกษาเรียบร้อย', `เพิ่ม ${records.length} คน · ข้าม ${skipped} แถว`, 'success');
      return { success: true, created: records.length, skipped };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'ตรวจสอบไฟล์ไม่สำเร็จ' };
    }
  };

  const addStudent = (newStd: Omit<Student, 'id'>) => {
    if (role !== 'admin' || currentAdmin?.accountStatus !== 'active') return false;
    const identity = { ...newStd, studentCode: normalizeStudentCode(newStd.studentCode), email: normalizeAuthEmail(newStd.email) };
    const scope = { majorId: newStd.majorId || '', admissionYear: newStd.admissionYear || 0, classGroupId: newStd.classGroupId };
    const error = studentIdentityError(identity) || studentAcademicError(academicState, scope) ||
      (students.some((student) => studentIdentityMatches(identity, student)) || mockAuthUsers.some((user) => normalizeAuthEmail(user.email) === identity.email)
        ? 'มีรหัสนักศึกษาหรืออีเมลนี้ในระบบแล้ว' : undefined);
    if (error) {
      showToast('ไม่สามารถเพิ่มนักศึกษาได้', error, 'error');
      return false;
    }
    const created = { ...createStudentMaster(identity, scope, academicState), accountStatus: newStd.accountStatus };
    try {
      commitStudents([created, ...students]);
    } catch {
      showToast('ยังยืนยันการบันทึกรายชื่อไม่ได้', 'กรุณาโหลดหน้าใหม่เพื่อตรวจสอบข้อมูล', 'error');
      return false;
    }
    showToast('เพิ่มนักศึกษาสำเร็จ', `บันทึกรายชื่อ ${created.fullName} (${created.studentCode}) เรียบร้อยแล้ว`, 'success');
    return true;
  };

  const updateStudent = (id: string, updates: Partial<Student>) => {
    const existing = students.find((student) => student.id === id);
    if (!existing) return false;
    const next = { ...existing, ...updates };
    if (next.studentCode !== existing.studentCode || next.email !== existing.email) {
      next.studentCode = normalizeStudentCode(next.studentCode);
      next.email = normalizeAuthEmail(next.email);
      const error = studentIdentityError(next) || (students.some((student) => student.id !== id && studentIdentityMatches(next, student)) ||
        mockAuthUsers.some((account) => normalizeAuthEmail(account.email) === next.email && account.subjectId !== id)
        ? 'มีรหัสนักศึกษาหรืออีเมลนี้ในระบบแล้ว' : undefined);
      const boundAccount = mockAuthUsers.find((account) => account.subjectId === id && account.role === 'student' && account.registered);
      if (error || (boundAccount && normalizeAuthEmail(boundAccount.email) !== next.email)) {
        showToast('ไม่สามารถบันทึกนักศึกษาได้', error || 'อีเมลผูกกับบัญชีที่ลงทะเบียนแล้ว', 'error');
        return false;
      }
      updates = { ...updates, studentCode: next.studentCode, email: next.email };
    }
    if (!next.majorId || (next.majorId !== existing.majorId && !isAcademicPathActive(academicState, 'majors', next.majorId))) {
      showToast('ไม่สามารถบันทึกนักศึกษาได้', 'กรุณาเลือกสาขาวิชาที่เปิดใช้งาน', 'error');
      return false;
    }
    if (!Number.isSafeInteger(next.admissionYear) || !next.admissionYear || next.admissionYear > currentAcademicYear) {
      showToast('ไม่สามารถบันทึกนักศึกษาได้', 'กรุณากรอกปีการศึกษาที่เข้าที่ถูกต้อง', 'error');
      return false;
    }
    const groupError = validateStudentClassGroup(academicState, next, next.classGroupId === existing.classGroupId);
    if (groupError) {
      showToast('ไม่สามารถบันทึกนักศึกษาได้', groupError, 'error');
      return false;
    }
    updates = { ...updates, ...studentAcademicFields(academicState, next) };
    try {
      commitStudents(students.map((student) => student.id === id ? { ...student, ...updates } : student));
    } catch {
      showToast('ยังยืนยันการบันทึกข้อมูลไม่ได้', 'กรุณาโหลดหน้าใหม่เพื่อตรวจสอบข้อมูล', 'error');
      return false;
    }
    if (currentStudent?.id === id) {
      setCurrentStudent(prev => prev ? { ...prev, ...updates } : null);
    }
    showToast('อัปเดตข้อมูลนักศึกษาแล้ว', 'บันทึกข้อมูลเรียบร้อยแล้ว', 'success');
    return true;
  };

  const deleteStudent = (id: string): boolean => {
    if (!students.some((student) => student.id === id)) return false;
    const referenced = seatAssignments.some((seat) => seat.studentId === id) ||
      [...submissions, ...demoSubmissionAttempts, ...violations].some((record) => record.studentId === id) ||
      storedExamSessions.some((exam) => exam.eligibleStudentIds?.includes(id) || exam.importedStudentIds?.includes(id) ||
        Object.hasOwn(exam.individualAdjustedMinutes || {}, id) || Object.hasOwn(exam.reopenedStudents || {}, id)) ||
      auditLogs.some((event) => event.studentId === id) ||
      storedCourses.some((course) => course.sections.some((section) => section.includedStudentIds?.includes(id) || section.excludedStudentIds?.includes(id))) ||
      mockAuthUsers.some((account) => account.subjectId === id && account.role === 'student' && account.registered);
    if (referenced) {
      showToast('ไม่สามารถลบนักศึกษาได้', 'นักศึกษามีบัญชีที่ลงทะเบียนแล้วหรือมีข้อมูลสอบอ้างอิง กรุณาระงับบัญชีแทน', 'error');
      return false;
    }
    try {
      commitStudents(students.filter((student) => student.id !== id));
    } catch {
      showToast('ยังยืนยันการลบนักศึกษาไม่ได้', 'กรุณาโหลดหน้าใหม่เพื่อตรวจสอบข้อมูล', 'error');
      return false;
    }
    showToast('ลบนักศึกษาแล้ว', 'นำข้อมูลออกจากระบบเรียบร้อยแล้ว', 'info');
    return true;
  };

  const updateAccountStatus = (id: string, status: AccountStatus, reason?: string) =>
    updateStudent(id, { accountStatus: status, statusReason: reason });

  const updateFaceReference = (id: string, url: string) => {
    updateStudent(id, {
      faceReferenceUrl: url,
      faceReferenceStatus: url ? 'available' : 'missing',
      isFirstTime: false,
    });
    showToast('อัปเดตข้อมูลใบหน้าแล้ว', 'บันทึกข้อมูลใบหน้าสำหรับยืนยันตัวตนเรียบร้อยแล้ว', 'success');
  };

  // Teacher CRUD
  const addTeacher = (newTch: Omit<Teacher, 'id'>) => {
    const affiliationError = validateTeacherAffiliation(academicState, newTch);
    if (affiliationError) {
      showToast('ไม่สามารถเพิ่มอาจารย์ได้', affiliationError, 'error');
      return false;
    }
    const id = allocateEntityId('tch', teachers);
    const created: Teacher = { ...newTch, ...teacherAcademicFields(academicState, newTch), id };
    setTeachers(prev => [created, ...prev]);
    showToast('เพิ่มอาจารย์สำเร็จ', `ลงทะเบียน ${created.fullName} เรียบร้อยแล้ว`, 'success');
    return true;
  };

  const updateTeacher = (id: string, updates: Partial<Teacher>) => {
    const existing = teachers.find((teacher) => teacher.id === id);
    if (!existing) {
      showToast('ไม่สามารถอัปเดตข้อมูลอาจารย์ได้', 'ไม่พบข้อมูลอาจารย์', 'error');
      return false;
    }
    const merged = { ...existing, ...updates };
    const affiliationChanged = updates.facultyId !== undefined || updates.departmentId !== undefined;
    if (affiliationChanged) {
      const affiliationError = validateTeacherAffiliation(academicState, merged, existing);
      if (affiliationError) {
        showToast('ไม่สามารถอัปเดตข้อมูลอาจารย์ได้', affiliationError, 'error');
        return false;
      }
    }
    const normalized = affiliationChanged
      ? { ...merged, ...teacherAcademicFields(academicState, merged) }
      : merged;
    setTeachers(prev => prev.map(t => t.id === id ? normalized : t));
    if (currentTeacher?.id === id) {
      setCurrentTeacher(normalized);
    }
    showToast('อัปเดตข้อมูลอาจารย์แล้ว', 'บันทึกข้อมูลเรียบร้อยแล้ว', 'success');
    return true;
  };

  const deleteTeacher = (id: string): boolean => {
    const hasAssignedSection = storedCourses.some(c => c.sections.some(s => s.teacherId === id || s.coTeacherIds?.includes(id)));
    if (hasAssignedSection) {
      showToast('ไม่สามารถลบอาจารย์ได้', 'อาจารย์ยังรับผิดชอบรายวิชาที่เปิดใช้งาน กรุณาเปลี่ยนอาจารย์ผู้รับผิดชอบก่อน', 'error');
      return false;
    }
    setTeachers(prev => prev.filter(t => t.id !== id));
    showToast('ลบอาจารย์แล้ว', 'นำข้อมูลออกจากระบบเรียบร้อยแล้ว', 'info');
    return true;
  };

  // Admin CRUD
  const addAdmin = (newAdm: Omit<Admin, 'id'>) => {
    const id = allocateEntityId('adm', admins);
    const created: Admin = { ...newAdm, id };
    setAdmins(prev => [created, ...prev]);
    showToast('เพิ่มผู้ดูแลระบบสำเร็จ', `เพิ่ม ${created.fullName} พร้อมสิทธิ์ผู้ดูแลระบบแล้ว`, 'success');
  };

  const updateAdmin = (id: string, updates: Partial<Admin>) => {
    setAdmins(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a));
    if (currentAdmin?.id === id) {
      setCurrentAdmin(prev => prev ? { ...prev, ...updates } : null);
    }
    showToast('อัปเดตผู้ดูแลระบบแล้ว', 'บันทึกข้อมูลเรียบร้อยแล้ว', 'success');
  };

  const deleteAdmin = (id: string): boolean => {
    if (admins.length <= 1) {
      showToast('ไม่อนุญาตให้ดำเนินการ', 'ระบบต้องมีผู้ดูแลที่ใช้งานได้อย่างน้อยหนึ่งบัญชี', 'error');
      return false;
    }
    setAdmins(prev => prev.filter(a => a.id !== id));
    showToast('ลบผู้ดูแลระบบแล้ว', 'นำข้อมูลออกจากระบบเรียบร้อยแล้ว', 'info');
    return true;
  };

  // Registered room/device metadata has one canonical store; portals read a projection.
  const manageRooms = (action: RoomAction): RoomActionResult => {
    if (role !== 'admin' || currentAdmin?.accountStatus !== 'active') {
      return { success: false, error: 'เฉพาะผู้ดูแลระบบที่เปิดใช้งาน' };
    }
    try {
      persistence.assertCurrent();
      const result = applyRoomAction(roomState, action, storedExamSessions, seatAssignments, auditLogs);
      if (result.success && result.state) {
        persistence.commit({ securelab_room_state: JSON.stringify(result.state) });
        setRoomState(result.state);
        showToast('บันทึกข้อมูลห้องสอบและเครื่องแล้ว', undefined, 'success');
      }
      return result;
    } catch (error) {
      return { success: false, error: error instanceof Error && error.name !== 'QuotaExceededError'
        ? error.message : 'ยังยืนยันการบันทึกผังห้องและเครื่องไม่ได้ กรุณาโหลดหน้าใหม่เพื่อตรวจสอบ' };
    }
  };

  // Course CRUD
  const addCourse = (newCourse: Omit<Course, 'id'>) => {
    const id = allocateEntityId('crs', storedCourses);
    const created: Course = { ...newCourse, id };
    setCourses(prev => [created, ...prev]);
    showToast('สร้างรายวิชาแล้ว', `เพิ่ม ${created.courseCode} ในรายการรายวิชาเรียบร้อยแล้ว`, 'success');
  };

  const updateCourse = (id: string, updates: Partial<Course>) => {
    setCourses(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
    showToast('อัปเดตรายวิชาแล้ว', 'บันทึกข้อมูลรายวิชาเรียบร้อยแล้ว', 'success');
  };

  const deleteCourse = (id: string): boolean => {
    const course = storedCourses.find((item) => item.id === id);
    const error = course && courseDeleteError(course, examSessions);
    if (!course || error) {
      showToast('ไม่สามารถลบรายวิชาได้', error || 'ไม่พบรายวิชา', 'error');
      return false;
    }
    setCourses(prev => prev.filter(c => c.id !== id));
    showToast('ลบรายวิชาแล้ว', 'นำรายวิชาออกจากรายการเรียบร้อยแล้ว', 'info');
    return true;
  };

  const saveCourseRecord = (input: CourseInput, id?: string): CourseActionResult => {
    if (role !== 'admin') return { success: false, error: 'เฉพาะผู้ดูแลระบบเท่านั้น' };
    const error = validateCourseInput(storedCourses, academicState, input, id);
    if (error) return { success: false, error };
    const next = saveCourse(storedCourses, academicState, input, id);
    const courseId = id || next[0].id;
    setCourses(next);
    showToast(id ? 'อัปเดตรายวิชาแล้ว' : 'เพิ่มรายวิชาแล้ว', 'บันทึกข้อมูลรายวิชาเรียบร้อยแล้ว', 'success');
    return { success: true, courseId };
  };

  const importCourses = (table: string[][], scope: CourseImportScope): ReturnType<AppContextType['importCourses']> => {
    if (role !== 'admin' || currentAdmin?.accountStatus !== 'active') return { success: false, error: 'เฉพาะผู้ดูแลระบบที่เปิดใช้งาน' };
    try {
      persistence.assertCurrent();
      const rows = reviewCourseImport(table, storedCourses, academicState, scope);
      const invalid = rows.find((row) => row.error);
      if (invalid) return { success: false, error: `รายการ ${invalid.rowNumber} · ${invalid.error}` };
      const ids = new Set<string>(storedCourses.map((course: Course) => course.id));
      const created = rows.filter((row) => row.status === 'NEW_VALID').map(({ input }) => {
        const id = allocateEntityId('crs', ids);
        ids.add(id);
        return buildCourseRecord(academicState, input, id);
      });
      if (created.length) {
        const next = [...created, ...storedCourses];
        try {
          persistence.commit({ securelab_courses: JSON.stringify(next) });
        } catch {
          return { success: false, error: 'ยังยืนยันการบันทึกรายวิชาไม่ได้ กรุณาโหลดหน้าใหม่เพื่อตรวจสอบก่อนนำเข้าอีกครั้ง' };
        }
        setCourses(next);
      }
      return { success: true, created: created.length, skipped: rows.length - created.length };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'ตรวจสอบไฟล์รายวิชาไม่สำเร็จ' };
    }
  };

  const saveCoursePlan = (courseId: string, term: CourseTerm, action: 'add' | 'remove'): CourseActionResult => {
    if (role !== 'admin' || currentAdmin?.accountStatus !== 'active') return { success: false, error: 'เฉพาะผู้ดูแลระบบที่เปิดใช้งาน' };
    try {
      const next = changeCoursePlan(storedCourses, courseId, term, action);
      persistence.commit({ securelab_courses: JSON.stringify(next) });
      setCourses(next);
      return { success: true, courseId };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'ไม่สามารถบันทึกแผนเปิดสอนได้' };
    }
  };

  const saveTeachingAssignment = (input: TeachingAssignmentInput): ReturnType<AppContextType['saveTeachingAssignment']> => {
    if (role !== 'admin' || currentAdmin?.accountStatus !== 'active') return { success: false, error: 'เฉพาะผู้ดูแลระบบที่เปิดใช้งาน' };
    try {
      persistence.assertCurrent();
      const result = createTeachingAssignment(storedCourses, academicState, teachers, input);
      persistence.commit({ securelab_courses: JSON.stringify(result.courses) });
      setCourses(result.courses);
      showToast('เปิดตอนเรียนใหม่แล้ว', `บันทึก ${result.created} ตอนเรียน`, 'success');
      return { success: true, created: result.created };
    } catch (error) {
      return { success: false, error: error instanceof Error && error.name !== 'QuotaExceededError' ? error.message : 'ยังยืนยันการบันทึกไม่ได้ กรุณาโหลดหน้าใหม่เพื่อตรวจสอบ' };
    }
  };

  const importTeachingAssignments = (table: TeachingImportTable, scope: TeachingImportScope): ReturnType<AppContextType['importTeachingAssignments']> => {
    if (role !== 'admin' || currentAdmin?.accountStatus !== 'active') return { success: false, error: 'เฉพาะผู้ดูแลระบบที่เปิดใช้งาน' };
    try {
      persistence.assertCurrent();
      const { courses, ...result } = buildTeachingImport(table, storedCourses, teachers, academicState, scope);
      if (result.createdSections) {
        persistence.commit({ securelab_courses: JSON.stringify(courses) });
        setCourses(courses);
      }
      return { success: true, ...result };
    } catch (error) {
      return { success: false, error: error instanceof Error && error.name !== 'QuotaExceededError' ? error.message : 'ยังยืนยันการบันทึกไม่ได้ กรุณาโหลดหน้าใหม่เพื่อตรวจสอบ' };
    }
  };

  const commitSectionChanges = (courses: Course[], affectedIds: string[], audit?: AuditLog) => {
    const exams = snapshotAffectedExamRosters(storedExamSessions, storedCourses, students, affectedIds);
    const nextAudit = audit ? [audit, ...auditLogs] : auditLogs;
    persistence.commit({
      securelab_courses: JSON.stringify(courses),
      securelab_exams: JSON.stringify(exams),
      ...(audit ? { securelab_audit_log: JSON.stringify(nextAudit) } : {}),
    });
    setCourses(courses);
    setExamSessions(exams);
    if (audit) setAuditLogs(nextAudit);
  };

  const saveSectionRoster = (id: string, input: SectionRosterInput): CourseActionResult => {
    if (role !== 'admin' || currentAdmin?.accountStatus !== 'active') return { success: false, error: 'เฉพาะผู้ดูแลระบบที่เปิดใช้งาน' };
    try {
      persistence.assertCurrent();
      const referenceError = enrollmentExamReferenceError(storedExamSessions, storedCourses, [id]);
      if (referenceError) return { success: false, error: referenceError };
      const next = configureSectionRoster(storedCourses, academicState, students, id, input);
      commitSectionChanges(next, [id]);
      return { success: true, sectionId: id };
    } catch (error) {
      return { success: false, error: error instanceof Error && error.name !== 'QuotaExceededError' ? error.message : 'ยังยืนยันการบันทึกรายชื่อไม่ได้ กรุณาโหลดหน้าใหม่เพื่อตรวจสอบ' };
    }
  };

  const saveSectionRecord = (input: SectionInput, id?: string): CourseActionResult => {
    if (role !== 'admin') return { success: false, error: 'เฉพาะผู้ดูแลระบบเท่านั้น' };
    const reassignmentError = sectionReassignmentError(storedCourses, storedExamSessions, input, id);
    if (reassignmentError) {
      showToast('ไม่สามารถย้ายตอนเรียนได้', reassignmentError, 'error');
      return { success: false, error: reassignmentError };
    }
    const error = validateSectionInput(storedCourses, academicState, teachers, input, id);
    if (error) return { success: false, error };
    let next: Course[];
    try {
      next = saveSection(storedCourses, input, id, storedExamSessions);
      commitSectionChanges(next, id ? [id] : []);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'ไม่สามารถบันทึกตอนเรียนได้';
      showToast('ไม่สามารถย้ายตอนเรียนได้', message, 'error');
      return { success: false, error: message };
    }
    const sectionId = id || next.find((course) => course.id === input.courseId)!.sections.at(-1)!.id;
    showToast(id ? 'อัปเดตตอนเรียนแล้ว' : 'เปิดตอนเรียนใหม่แล้ว', 'บันทึกข้อมูลตอนเรียนเรียบร้อยแล้ว', 'success');
    return { success: true, sectionId };
  };

  const deleteSectionRecord = (sectionId: string): CourseActionResult => {
    if (role !== 'admin') return { success: false, error: 'เฉพาะผู้ดูแลระบบเท่านั้น' };
    const located = findSection(storedCourses, sectionId);
    const error = located && sectionDeleteError(located.course, located.section, examSessions);
    if (!located || error) return { success: false, error: error || 'ไม่พบตอนเรียน' };
    setCourses((current) => current.map((course) => ({ ...course, sections: course.sections.filter((section) => section.id !== sectionId) })));
    showToast('ลบตอนเรียนแล้ว', undefined, 'info');
    return { success: true };
  };

  const setSectionStatus = (sectionId: string, status: 'active' | 'inactive'): CourseActionResult => {
    if (role !== 'admin') return { success: false, error: 'เฉพาะผู้ดูแลระบบเท่านั้น' };
    const located = findSection(storedCourses, sectionId);
    if (!located) return { success: false, error: 'ไม่พบตอนเรียน' };
    if (status === 'active' && located.course.status !== 'active') {
      const error = 'ไม่สามารถเปิดใช้งานตอนเรียนภายใต้รายวิชาที่ปิดใช้งานได้';
      showToast('ไม่สามารถเปลี่ยนสถานะได้', error, 'error');
      return { success: false, error };
    }
    setCourses((current) => current.map((course) => ({ ...course, sections: course.sections.map((section) =>
      section.id === sectionId ? { ...section, status, updatedAt: new Date().toISOString() } : section) })));
    showToast(status === 'active' ? 'เปิดใช้งานตอนเรียนแล้ว' : 'ปิดใช้งานตอนเรียนแล้ว', undefined, 'success');
    return { success: true };
  };

  const previewTeacherRosterImport = useCallback((sectionId: string, table: string[][]) => {
    if (role !== 'teacher' || !currentTeacher || currentTeacher.accountStatus !== 'active') {
      throw new Error('เฉพาะอาจารย์ที่มีสถานะปกติเท่านั้น');
    }
    return reviewTeacherSectionImport(table, storedCourses, students, sectionId, currentTeacher.id);
  }, [role, currentTeacher, storedCourses, students]);

  const rosterWriteError = (cause: unknown) => ({
    success: false,
    error: cause instanceof Error && cause.name !== 'QuotaExceededError'
      ? cause.message : 'ยังยืนยันการบันทึกรายชื่อไม่ได้ กรุณาโหลดหน้าใหม่เพื่อตรวจสอบ',
  });

  const addStudentsToSection = (sectionId: string, input: TeacherRosterAddition): CourseActionResult => {
    if (role !== 'teacher' || !currentTeacher || currentTeacher.accountStatus !== 'active') {
      return { success: false, error: 'เฉพาะอาจารย์ที่มีสถานะปกติเท่านั้น' };
    }
    try {
      persistence.assertCurrent();
      const ids = [...new Set(input.studentIds)];
      if (input.source === 'csv') {
        const rows = previewTeacherRosterImport(sectionId, input.table);
        const invalid = rows.find((row) => row.error);
        if (invalid) return { success: false, error: `แถว ${invalid.line} · ${invalid.error}` };
        const reviewed = rows.flatMap((row) => row.status === 'ELIGIBLE' && row.student ? [row.student.id] : []);
        const confirmed = new Set(ids);
        if (reviewed.length !== ids.length || reviewed.some((id) => !confirmed.has(id))) {
          return { success: false, error: 'ผลตรวจรายชื่อเปลี่ยนไป กรุณาตรวจสอบอีกครั้ง' };
        }
      }
      const result = addStudentEnrollments(storedCourses, students, ids, sectionId, currentTeacher.id);
      if (!result.success || !result.courses) return { success: false, error: result.error };
      const examError = enrollmentExamReferenceError(storedExamSessions, storedCourses, [sectionId]);
      if (examError) return { success: false, error: examError };
      const target = findSection(storedCourses, sectionId)!;
      commitSectionChanges(result.courses, [sectionId], {
        id: crypto.randomUUID(), actorId: currentTeacher.id, actorRole: 'teacher', teacherId: currentTeacher.id,
        actor: currentTeacher.fullName, timestamp: new Date().toISOString(), eventType: 'section_students_added',
        sectionId, studentIds: ids, rosterSource: input.source, result: 'success', provenance: 'frontend',
        action: 'เพิ่มนักศึกษาเข้าตอนเรียน',
        details: `${target.course.courseCode} · ตอนเรียน ${target.section.sectionNo} · ${ids.length} คน · ${input.source === 'csv' ? 'CSV' : 'เลือกรายชื่อ'}`,
      });
      showToast('เพิ่มนักศึกษาเข้า Section แล้ว', `บันทึกรายชื่อ ${ids.length} คน`, 'success');
      return { success: true, sectionId };
    } catch (cause) {
      return rosterWriteError(cause);
    }
  };

  const moveStudentBetweenSections = (studentId: string, fromSectionId: string, toSectionId: string): CourseActionResult => {
    if (role !== 'teacher' || !currentTeacher || currentTeacher.accountStatus !== 'active') {
      return { success: false, error: 'เฉพาะอาจารย์ที่มีสถานะปกติเท่านั้น' };
    }
    const result = moveStudentEnrollment(storedCourses, students, studentId, fromSectionId, toSectionId, currentTeacher.id);
    if (!result.success || !result.courses) return { success: false, error: result.error };
    const examError = enrollmentExamReferenceError(storedExamSessions, storedCourses, result.affectedSectionIds || []);
    if (examError) return { success: false, error: examError };
    try {
      commitSectionChanges(result.courses, result.affectedSectionIds || []);
    } catch (cause) {
      return rosterWriteError(cause);
    }
    showToast('ย้ายนักศึกษาแล้ว', 'อัปเดตรายชื่อของทั้งสอง Section เรียบร้อยแล้ว', 'success');
    return { success: true, sectionId: toSectionId };
  };

  const removeStudentFromSection = (studentId: string, sectionId: string): CourseActionResult => {
    if (role !== 'teacher' || !currentTeacher || currentTeacher.accountStatus !== 'active') {
      return { success: false, error: 'เฉพาะอาจารย์ที่มีสถานะปกติเท่านั้น' };
    }
    try {
      persistence.assertCurrent();
      const result = removeStudentEnrollment(storedCourses, students, studentId, sectionId, currentTeacher.id);
      if (!result.success || !result.courses) return { success: false, error: result.error };
      const referenceError = enrollmentExamReferenceError(storedExamSessions, storedCourses, [sectionId]);
      if (referenceError) return { success: false, error: referenceError };
      const target = findSection(storedCourses, sectionId)!;
      commitSectionChanges(result.courses, [sectionId], {
        id: crypto.randomUUID(), timestamp: new Date().toISOString(), actor: currentTeacher.fullName,
        actorId: currentTeacher.id, actorRole: 'teacher', teacherId: currentTeacher.id,
        sectionId, studentId, eventType: 'section_student_removed', result: 'success', provenance: 'frontend',
        action: 'นำออกจากตอนเรียน', details: `${target.course.courseCode} · ตอนเรียนที่ ${target.section.sectionNo}`,
      });
      showToast('นำออกจากตอนเรียนแล้ว', undefined, 'success');
      return { success: true, sectionId };
    } catch (cause) {
      return rosterWriteError(cause);
    }
  };

  const findStudentSectionInCourse = (studentId: string, courseId: string, targetSectionId: string) => {
    if (role !== 'teacher' || !currentTeacher) return null;
    const student = students.find((item) => item.id === studentId);
    return student ? findStudentEnrollmentInCourse(storedCourses, student, courseId, targetSectionId, currentTeacher.id) : null;
  };

  // Exam Sessions
  const seatChangeEvents = (exam: ExamSession, previous: SeatAssignment[], next: SeatAssignment[], reason: string, oldRoomId = exam.roomId) => {
    const room = rooms.find((item) => item.id === exam.roomId);
    const oldRoom = rooms.find((item) => item.id === oldRoomId);
    const describe = (source: Room | undefined, seat?: SeatAssignment) => {
      if (!seat) return 'ยังไม่จัดที่นั่ง';
      const machine = source?.seats.find((item) => item.seatNo === seat.seatNo);
      return [source?.labName, seat.seatNo, machine?.machineNo].filter(Boolean).join(' / ');
    };
    const ids = new Set([...previous, ...next].map((seat) => seat.studentId));
    const logs: AuditLog[] = [];
    for (const studentId of ids) {
      const from = previous.find((seat) => seat.studentId === studentId);
      const to = next.find((seat) => seat.studentId === studentId);
      if (from?.seatNo === to?.seatNo && oldRoomId === exam.roomId) continue;
      const fromSeat = from && roomState.seats.find((item) => item.roomId === oldRoomId && item.examSeatNo === from.seatNo);
      const toSeat = to && roomState.seats.find((item) => item.roomId === exam.roomId && item.examSeatNo === to.seatNo);
      logs.push({
        reason, fromSeatId: fromSeat?.id, toSeatId: toSeat?.id,
        fromDeviceId: fromSeat && roomState.computers.find((item) => item.seatId === fromSeat.id)?.id,
        toDeviceId: toSeat && roomState.computers.find((item) => item.seatId === toSeat.id)?.id,
        id: crypto.randomUUID(), examId: exam.id, studentId, teacherId: currentTeacher?.id,
        actorId: currentTeacher?.id, actorRole: 'teacher', eventType: 'seat_changed', result: 'success', provenance: 'frontend',
        timestamp: new Date().toISOString(), actor: currentTeacher?.fullName || 'อาจารย์',
        action: from && to ? 'ย้ายเครื่อง' : to ? 'จัดที่นั่ง' : 'ยกเลิกที่นั่ง',
        details: describe(oldRoom, from) + ' → ' + describe(room, to) + ' · ' + reason,
      });
    }
    return logs;
  };

  const examSeatRoster = (exam: ExamSession) => {
    const section = examSection(exam, storedCourses);
    const roster = students.filter((student) => student.accountStatus === 'active' && studentMatchesExamSection(student, exam, section));
    return examSeatRosterIds(roster, exam.importedStudentIds);
  };

  const saveExamSeats = (exam: ExamSession, existing?: ExamSession, allocation?: { assignments: SeatAssignment[]; reason: string }) => {
    if (role !== 'teacher' || !currentTeacher || currentTeacher.accountStatus !== 'active') return false;
    const section = examSection(exam, storedCourses);
    if (!section || !teacherCanManageSection(section, currentTeacher.id)) return false;
    if (!allocation) {
      const errors = validateExamWizard(examWizardStateFromSession(exam), {
        courses: storedCourses, students, rooms, examSessions: storedExamSessions, editingExamId: existing?.id,
        academicPeriod: existing ? undefined : resolveAcademicCalendar(),
      });
      if (Object.keys(errors).length) { showToast('บันทึกไม่ได้', Object.values(errors)[0], 'error'); return false; }
    }
    if (!managedRoomState.rooms.some((room) => room.id === exam.roomId)) {
      showToast('บันทึกไม่ได้', 'กรุณาเลือกห้องสอบชั้น 4', 'error');
      return false;
    }
    const previous = seatAssignments.filter((seat) => seat.examId === exam.id);
    const room = rooms.find((item) => item.id === exam.roomId);
    const preserveSeats = existing && sameExamReservation(existing, exam) && existing.sectionId === exam.sectionId &&
      JSON.stringify(existing.importedStudentIds) === JSON.stringify(exam.importedStudentIds);
    const assigned = allocation?.assignments ?? (preserveSeats ? previous : room && allocateExamSeats(
      exam.id, examSeatRoster(exam), availableExamSeats(room, exam.layout), existing?.roomId === exam.roomId ? previous : [],
    ));
    if (!assigned) {
      showToast('บันทึกไม่ได้', 'กรุณาตรวจรายชื่อ ผังห้อง และจำนวนเครื่องพร้อมใช้งาน', 'error');
      return false;
    }
    const seats = [...seatAssignments.filter((seat) => seat.examId !== exam.id), ...assigned];
    const events = [...seatChangeEvents(exam, previous, assigned, allocation?.reason || 'จัดตามรายชื่อผู้เข้าสอบ', existing?.roomId), ...auditLogs];
    if (allocation) events.unshift({
      id: crypto.randomUUID(), examId: exam.id, teacherId: currentTeacher.id, actorId: currentTeacher.id,
      actor: currentTeacher.fullName, actorRole: 'teacher', action: 'แก้ไขพื้นที่จัดสอบ', eventType: 'exam_area_changed',
      scope: 'room', timestamp: new Date().toISOString(), result: 'success', provenance: 'frontend',
      reason: allocation.reason, details: formatExamArea(existing?.layout) + ' → ' + formatExamArea(exam.layout),
    });
    const exams = existing ? storedExamSessions.map((item) => item.id === exam.id ? exam : item) : [exam, ...storedExamSessions];
    try {
      persistence.commit({
        securelab_exams: JSON.stringify(exams),
        securelab_seat_assignments: JSON.stringify(seats),
        securelab_audit_log: JSON.stringify(events),
      });
    } catch {
      showToast('ยังยืนยันการบันทึกไม่ได้', 'กรุณาโหลดหน้าใหม่ ตรวจรายการสอบและเลือกห้องจากข้อมูลล่าสุดก่อนลองอีกครั้ง', 'error');
      return false;
    }
    setSeatAssignments(seats);
    setAuditLogs(events);
    setExamSessions(exams);
    return true;
  };

  const saveTeacherExamDraft = (draft: ExamDraftRecord) => {
    if (role !== 'teacher' || currentTeacher?.accountStatus !== 'active' || currentTeacher.id !== draft.teacherId) return false;
    const { courseId, sectionId } = draft.state;
    const course = courses.find(({ id, status }) => id === courseId && status === 'active');
    if ((courseId && !course) || (sectionId && !course?.sections.some((section) =>
      sectionIdOf(courseId, section) === sectionId && section.status !== 'inactive')) ||
      (draft.editingExamId && !examSessions.some(({ id }) => id === draft.editingExamId))) {
      showToast('บันทึกร่างไม่สำเร็จ', 'คุณไม่มีสิทธิ์จัดการรายวิชาหรือตอนเรียนนี้', 'error');
      return false;
    }
    try {
      persistence.assertCurrent();
      persistExamDraft(draft);
      return true;
    } catch {
      showToast('บันทึกร่างไม่สำเร็จ', 'กรุณาโหลดหน้าใหม่และตรวจสิทธิ์กับข้อมูลล่าสุดก่อนลองอีกครั้ง', 'error');
      return false;
    }
  };

  const createExamSession = (newExam: Omit<ExamSession, 'id'>) => {
    const problem = questionPolicyError(newExam);
    if (problem) { showToast('เงื่อนไขการส่งไฟล์ไม่ถูกต้อง', problem, 'error'); return false; }
    const room = rooms.find((item) => item.id === newExam.roomId && item.status === 'ready');
    if (!room) {
      showToast('ไม่สามารถสร้างรอบการสอบได้', 'กรุณาเลือกห้องสอบที่พร้อมใช้งาน', 'error');
      return;
    }
    const course = courses.find((item) => item.id === newExam.courseId);
    const section = examSection(newExam, storedCourses);
    if (!course || course.status !== 'active' || !section || section.status === 'inactive') {
      showToast('ไม่สามารถสร้างรอบการสอบได้', 'กรุณาเลือกตอนเรียนที่เปิดใช้งานและได้รับมอบหมายให้คุณ', 'error');
      return;
    }
    const id = crypto.randomUUID();
    if (role !== 'teacher' || !currentTeacher || !section || !teacherCanManageSection(section, currentTeacher.id)) return false;
    const created: ExamSession = { ...newExam, layout: fullLayout(room), status: 'upcoming', sectionResolution: undefined, sectionId: sectionIdOf(newExam.courseId, section), sectionNo: section.sectionNo, id };
    if (!saveExamSeats(created)) return false;
    showToast('สร้างรอบการสอบแล้ว', `กำหนดสอบวันที่ ${created.examDate} เวลา ${created.startTime}`, 'success');
    return true;
  };

  const hasProtectedExamActivity = async (exam: ExamSession) => Boolean(
    exam.submissionPolicyLocked || exam.eligibleStudentIds || submissions.some((record) => record.examId === exam.id &&
      (record.files?.length || record.submittedAt || record.status === 'submitted' || record.status === 'late')) ||
    demoSubmissionAttempts.some((record) => record.examId === exam.id) || await hasExamStagedFiles(exam.id),
  );

  const updateExamSession = async (id: string, updates: Partial<ExamSession>) => {
    const existing = storedExamSessions.find((exam) => exam.id === id);
    if (!examSessions.some((exam) => exam.id === id)) return false;
    if (existing && !canEditExamSetup(existing)) {
      showToast('ไม่สามารถแก้ไขการสอบได้', 'การสอบที่เริ่มแล้วหรือเสร็จสิ้นแล้วไม่อนุญาตให้แก้ไขข้อมูลหลัก', 'error');
      return;
    }
    if (updates.roomId && updates.roomId !== existing?.roomId && !rooms.some((room) => room.id === updates.roomId && room.status === 'ready')) {
      showToast('ไม่สามารถเปลี่ยนห้องสอบได้', 'กรุณาเลือกห้องสอบที่พร้อมใช้งาน', 'error');
      return;
    }
    const course = courses.find((item) => item.id === (updates.courseId || existing?.courseId));
    const section = existing && examSection({ ...existing, ...updates }, storedCourses);
    if (!existing || !course || course.status !== 'active' || !section || section.status === 'inactive') {
      showToast('ไม่สามารถอัปเดตรอบการสอบได้', 'ตอนเรียนถูกปิดใช้งานหรือคุณไม่ได้รับมอบหมาย', 'error');
      return;
    }
    if (role !== 'teacher' || !currentTeacher || !teacherCanManageSection(section, currentTeacher.id)) return false;
    updates = { ...updates, id: existing.id, status: existing.status, sectionResolution: undefined, sectionId: sectionIdOf(course.id, section), sectionNo: section.sectionNo };
    const originalSection = examSection(existing, storedCourses);
    if (!originalSection || !teacherCanManageSection(originalSection, currentTeacher.id) ||
      course.id !== existing.courseId || section.academicYear !== originalSection.academicYear ||
      parseCourseSemester(String(section.semester)) !== parseCourseSemester(String(originalSection.semester))) return false;
    const room = rooms.find((item) => item.id === updates.roomId);
    const layout = room && room.id !== existing.roomId ? fullLayout(room) : existing.layout;
    const next = { ...existing, ...updates, layout, eligibleStudentIds: existing.eligibleStudentIds,
      submissionPolicyLocked: existing.submissionPolicyLocked };
    const changesRoster = next.sectionId !== existing.sectionId ||
      JSON.stringify(next.importedStudentIds) !== JSON.stringify(existing.importedStudentIds);
    const changesPolicy = submissionPolicyChanged(existing, next);
    if (changesPolicy || changesRoster || !sameExamReservation(existing, next)) {
      const problem = questionPolicyError(next);
      if (problem) { showToast('เงื่อนไขการส่งไฟล์ไม่ถูกต้อง', problem, 'error'); return false; }
      try {
        if (await hasProtectedExamActivity(existing)) {
          showToast(changesPolicy ? 'เปลี่ยนเงื่อนไขการส่งไฟล์ไม่ได้' : 'เปลี่ยนรายชื่อหรือการจองไม่ได้',
            'การสอบนี้มีการเข้าสอบหรือไฟล์คำตอบที่ต้องรักษาไว้', 'error');
          return false;
        }
        persistence.assertCurrent();
      } catch {
        showToast('ตรวจสอบไฟล์คำตอบเดิมไม่ได้', 'โหลดหน้าใหม่ก่อนแก้ไขเงื่อนไขการส่งไฟล์', 'error');
        return false;
      }
    }
    if (!canEditExamSetup(existing) || !saveExamSeats(next, existing)) return false;
    showToast('อัปเดตรอบการสอบแล้ว', 'บันทึกการเปลี่ยนแปลงเรียบร้อยแล้ว', 'success');
    return true;
  };

  const updateExamArea = async (id: string, layout: NonNullable<ExamSession['layout']>, reviewed: SeatAssignment[], reason: string) => {
    const exam = storedExamSessions.find((item) => item.id === id);
    const room = rooms.find((item) => item.id === exam?.roomId);
    const accessError = examAreaCommandError({ role, teacher: currentTeacher, courses: storedCourses }, exam, getEffectiveNow());
    if (accessError || !exam || !room || !reason.trim()) {
      showToast('แก้ไขพื้นที่จัดสอบไม่ได้', accessError || 'กรุณาตรวจสอบห้องและระบุเหตุผล', 'error');
      return false;
    }
    try {
      if (await hasProtectedExamActivity(exam) || !canManageExamArea(exam, getEffectiveNow())) {
        showToast('แก้ไขพื้นที่จัดสอบไม่ได้', 'การสอบนี้เริ่มแล้วหรือมีประวัติที่ต้องรักษาไว้', 'error');
        return false;
      }
      persistence.assertCurrent();
    } catch {
      showToast('ยังยืนยันการบันทึกไม่ได้', 'กรุณาโหลดหน้าใหม่และตรวจพื้นที่จัดสอบก่อนลองอีกครั้ง', 'error');
      return false;
    }
    const plan = planExamArea(exam, room, storedExamSessions, examSeatRoster(exam),
      seatAssignments.filter((item) => item.examId === id), layout);
    if (!plan.assignments || JSON.stringify(plan.assignments) !== JSON.stringify(reviewed)) {
      showToast('แก้ไขพื้นที่จัดสอบไม่ได้', plan.error || 'ผังหรือรายชื่อเปลี่ยนแล้ว กรุณาตรวจการจัดที่นั่งอีกครั้ง', 'error');
      return false;
    }
    if (!saveExamSeats({ ...exam, layout }, exam, { assignments: plan.assignments, reason: reason.trim() })) return false;
    showToast('บันทึกพื้นที่จัดสอบแล้ว', formatExamArea(layout), 'success');
    return true;
  };

  const saveExamTiming = (updated: ExamSession, event: AuditLog) => {
    const exams = storedExamSessions.map((exam) => exam.id === updated.id ? updated : exam);
    const events = [event, ...auditLogs];
    try {
      persistence.commit({ securelab_exams: JSON.stringify(exams), securelab_audit_log: JSON.stringify(events) });
    } catch {
      showToast('ยังยืนยันการบันทึกเวลาไม่ได้', 'กรุณาโหลดหน้าใหม่และตรวจเวลาสอบก่อนลองอีกครั้ง', 'error');
      return false;
    }
    setExamSessions(exams);
    setAuditLogs(events);
    return true;
  };

  const adjustExamTime = (
    examId: string,
    deltaMinutes: number,
    scope: 'room' | 'student',
    targetStudentId?: string,
    reason: string = 'Instructor adjustment'
  ) => {
    const exam = storedExamSessions.find((item) => item.id === examId);
    const commandError = examTimeCommandError({ role, teacher: currentTeacher, courses: storedCourses, students }, exam, 'adjust', deltaMinutes, scope, targetStudentId, reason, new Date());
    if (commandError || !exam) { showToast('ไม่สามารถปรับเวลาสอบได้', commandError, 'warning'); return false; }
    const { updated, error } = planExamTimeAdjustment(exam, storedExamSessions, deltaMinutes, targetStudentId);
    if (!updated) { showToast(error || 'ไม่สามารถปรับเวลาสอบได้', 'กรุณาตรวจตารางจองก่อนขอเวลาเพิ่ม', 'warning'); return false; }

    const log: AuditLog = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      actorId: currentTeacher?.id, actorRole: 'teacher', scope, result: 'success', provenance: 'frontend',
      examId, studentId: scope === 'student' ? targetStudentId : undefined, teacherId: currentTeacher?.id,
      eventType: 'exam_time_adjusted',
      actor: currentTeacher?.fullName || 'อาจารย์',
      action: `${deltaMinutes > 0 ? '+' : ''}${deltaMinutes} นาที (${scope === 'room' ? 'ทั้งห้อง' : 'รายบุคคล'})`,
      details: `เหตุผล: ${reason}${targetStudentId ? ` | นักศึกษา: ${targetStudentId}` : ''}`,
    };
    if (!saveExamTiming(updated, log)) return false;

    showToast(
      'ปรับเวลาสอบแล้ว',
      `ปรับเวลา ${deltaMinutes > 0 ? '+' : ''}${deltaMinutes} นาทีสำหรับ${scope === 'room' ? 'ทั้งห้อง' : 'นักศึกษาที่เลือก'} เหตุผล: ${reason}`,
      'warning'
    );
    return true;
  };

  const reopenSubmission = (
    examId: string,
    extraMinutes: number,
    scope: 'room' | 'student',
    targetStudentId?: string,
    reason: string = 'อนุญาตเป็นกรณีพิเศษ'
  ) => {
    // Reopening is persisted exam configuration, so its expiry always uses real time.
    const now = new Date();
    const exam = storedExamSessions.find((item) => item.id === examId);
    const commandError = examTimeCommandError({ role, teacher: currentTeacher, courses: storedCourses, students }, exam, 'reopen', extraMinutes, scope, targetStudentId, reason, now);
    if (commandError || !exam) { showToast('ไม่สามารถเปิดรับส่งใหม่ได้', commandError, 'warning'); return false; }
    const reopenedUntil = new Date(now.getTime() + extraMinutes * 60000).toISOString();
    const target = targetStudentId || '*';
    const previous = exam.reopenedStudents?.[target];
    if (previous && !previous.revoked && Date.parse(previous.reopenedUntil) >= Date.parse(reopenedUntil)) {
      showToast('คงเวลาเปิดรับส่งเดิม', 'การเปิดรับส่งที่มีอยู่หมดอายุช้ากว่าเวลาที่ขอ', 'info');
      return false;
    }
    const updated = { ...exam, reopenedStudents: { ...exam.reopenedStudents, [target]: { reopenedUntil, reason } } };

    const log: AuditLog = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      actorId: currentTeacher?.id, actorRole: 'teacher', scope, result: 'success', provenance: 'frontend',
      examId, studentId: scope === 'student' ? targetStudentId : undefined, teacherId: currentTeacher?.id,
      eventType: 'submission_reopened',
      actor: currentTeacher?.fullName || 'อาจารย์',
      action: `เปิดให้ส่งไฟล์อีกครั้ง (+${extraMinutes} นาที, ${scope === 'room' ? 'ทั้งห้อง' : 'รายบุคคล'})`,
      details: reason,
    };
    if (!saveExamTiming(updated, log)) return false;

    showToast('เปิดให้ส่งไฟล์อีกครั้ง', `ปลดล็อกการส่งไฟล์เพิ่มอีก ${extraMinutes} นาที`, 'success');
    return true;
  };

  // Seat Assignments
  const commitSeatChange = (exam: ExamSession, previous: SeatAssignment[], next: SeatAssignment[], reason: string) => {
    const seats = [...seatAssignments.filter((item) => item.examId !== exam.id), ...next];
    const logs = [...seatChangeEvents(exam, previous, next, reason), ...auditLogs];
    try {
      persistence.commit({ securelab_seat_assignments: JSON.stringify(seats), securelab_audit_log: JSON.stringify(logs) });
    } catch {
      showToast('ยังยืนยันการจัดที่นั่งไม่ได้', 'กรุณาโหลดหน้าใหม่และตรวจผังที่นั่งก่อนลองอีกครั้ง', 'error');
      return false;
    }
    setAuditLogs(logs);
    setSeatAssignments(seats);
    return true;
  };

  const assignSeat = (examId: string, seatNo: string, studentId: string, reason = '') => {
    if (role !== 'teacher' || currentTeacher?.accountStatus !== 'active' || !examSessions.some((exam) => exam.id === examId)) return false;
    const exam = storedExamSessions.find((item) => item.id === examId);
    if (!exam || !canEditExamSeats(exam)) {
      showToast('ไม่สามารถจัดที่นั่งได้', 'การสอบสิ้นสุดแล้ว ไม่สามารถเปลี่ยนผังที่นั่งย้อนหลัง', 'warning');
      return;
    }
    const room = rooms.find((item) => item.id === exam.roomId);
    const station = room && availableExamSeats(room, exam.layout).find((seat) => seat.seatNo === seatNo);
    if (!station || station.disabled || station.status !== 'online') {
      showToast('ไม่สามารถจัดที่นั่งได้', 'ที่นั่งหรือเครื่องไม่พร้อมใช้งาน', 'error');
      return;
    }
    const section = examSection(exam, storedCourses);
    const student = students.find((item) => item.id === studentId);
    if (!student || student.accountStatus !== 'active' || !exam || !studentMatchesExamSection(student, exam, section)) {
      showToast('ไม่สามารถจัดที่นั่งได้', 'นักศึกษาไม่อยู่ในสาขาวิชาและรหัสที่กำหนดสำหรับตอนเรียนนี้', 'error');
      return;
    }
    const previous = seatAssignments.filter((item) => item.examId === examId);
    const old = previous.find((item) => item.studentId === studentId);
    if (previous.some((item) => item.seatNo === seatNo) || (old && !reason.trim())) {
      showToast('จัดที่นั่งไม่ได้', 'เลือกที่นั่งว่างและระบุเหตุผลเมื่อย้ายเครื่อง', 'warning');
      return false;
    }
    const next = [...previous.filter((item) => item.studentId !== studentId), { examId, seatNo, studentId }];
    return commitSeatChange(exam, previous, next, reason.trim() || 'จัดที่นั่งรายบุคคล');
  };

  const unassignSeat = (examId: string, seatNo: string) => {
    const exam = storedExamSessions.find((item) => item.id === examId);
    if (!exam || role !== 'teacher' || currentTeacher?.accountStatus !== 'active' ||
      !examSessions.some((item) => item.id === examId) || !canEditExamSetup(exam) || exam.submissionPolicyLocked || exam.eligibleStudentIds) return false;
    const previous = seatAssignments.filter((item) => item.examId === examId);
    if (!previous.some((item) => item.seatNo === seatNo)) return false;
    return commitSeatChange(exam, previous, previous.filter((item) => item.seatNo !== seatNo), 'อาจารย์ยกเลิกที่นั่งก่อนสอบ');
  };

  const autoAssignSeats = (examId: string, roomId: string) => {
    const room = rooms.find(r => r.id === roomId);
    const exam = storedExamSessions.find((item) => item.id === examId);
    if (!exam || !canEditExamSeats(exam)) {
      showToast('ไม่สามารถจัดที่นั่งได้', 'การสอบสิ้นสุดแล้ว ไม่สามารถเปลี่ยนผังที่นั่งย้อนหลัง', 'warning');
      return;
    }
    if (!room || room.status !== 'ready' || exam.roomId !== roomId) return;

    if (role !== 'teacher' || currentTeacher?.accountStatus !== 'active' || !examSessions.some((item) => item.id === examId) ||
      !canEditExamSetup(exam) || exam.submissionPolicyLocked || exam.eligibleStudentIds) return;
    const previous = seatAssignments.filter((item) => item.examId === examId);
    const ids = examSeatRoster(exam);
    const ready = availableExamSeats(room, exam.layout);
    const next = allocateExamSeats(examId, ids, ready, previous);
    if (!next) { showToast('จัดที่นั่งไม่ได้', 'กรุณาตรวจรายชื่อและจำนวนเครื่องพร้อมใช้งาน', 'error'); return; }
    if (previous.some((seat) => !next.some((updated) => updated.studentId === seat.studentId && updated.seatNo === seat.seatNo))) {
      showToast('จัดที่นั่งไม่ได้', 'ตรวจและแก้ไขที่นั่งเดิมก่อนเติมที่นั่งว่าง', 'warning');
      return;
    }
    if (!commitSeatChange(exam, previous, next, 'เติมที่นั่งว่างก่อนสอบ')) return;
    showToast('จัดที่นั่งอัตโนมัติแล้ว', 'เติมที่นั่งว่างและเก็บตำแหน่งเดิมที่พร้อมสอบ', 'success');
  };

  // Student Submissions
  const submitStudentFiles = async (examId: string, studentId: string, ids: string[], mode: 'voluntary' | 'timeout') => {
    const exam = examSessions.find((entry) => entry.id === examId);
    const student = students.find((entry) => entry.id === studentId);
    if (role !== 'student' || currentStudent?.id !== studentId || !exam || currentExamId !== examId ||
      student?.accountStatus !== 'active' || !['ST4', 'ST5', 'ST6'].includes(activeStudentStep)) return false;
    if (!ids.length || new Set(ids).size !== ids.length) return false;
    const configured = exam.fileRequirements.questionRequirements !== undefined;
    const sessionKey = getStudentAttemptStagingKey(examId, studentId, studentExamAttemptId);
    let staged: Awaited<ReturnType<typeof getStagedUploads>>;
    try { staged = await getStagedUploads(sessionKey); }
    catch { showToast('อ่านไฟล์คำตอบไม่ได้', 'ตรวจสอบไฟล์ที่เตรียมส่งก่อนลองอีกครั้ง', 'error'); return false; }
    const identity = activeSubmissionIdentity.current;
    if (identity.role !== 'student' || identity.studentId !== studentId || identity.currentExamId !== examId ||
      identity.studentExamAttemptId !== studentExamAttemptId) return false;
    const now = getEffectiveNow();
    const section = examSection(exam, storedCourses);
    if (!studentMatchesExamSection(student, exam, section, now)) return false;
    const previous = submissions.find((entry) => entry.examId === examId && entry.studentId === studentId);
    const hasFinalSubmission = previous?.status === 'submitted' || previous?.status === 'late';
    const hasActiveReopening = Boolean(reopeningDeadline(exam, studentId, now));
    const selected = new Set(ids);
    const files = staged.filter((record) => selected.has(record.uploadId)).sort((a, b) => a.uploadSequence - b.uploadSequence);
    const grants = [exam.reopenedStudents?.[studentId], exam.reopenedStudents?.['*']]
      .filter((grant) => grant && !grant.revoked).map((grant) => Date.parse(grant!.reopenedUntil));
    const usedGrant = files.some((file) => file.reopeningDeadlineMs !== undefined && grants.includes(file.reopeningDeadlineMs));
    const expiry = Math.max(scheduledDeadline(exam, studentId), ...grants.filter(Number.isFinite));
    const automatic = mode === 'timeout' && configured && exam.submissionPolicyLocked && now.getTime() >= expiry;
    const normalAccess = canSubmitStudentAttempt(exam, now, hasActiveReopening, hasFinalSubmission, undefined, studentId);
    if (!normalAccess && !(automatic && (!hasFinalSubmission || usedGrant))) return false;
    if (configured && (mode === 'timeout' ? !automatic : now.getTime() > submissionDeadline(exam, studentId, now))) return false;
    if (files.length !== ids.length || files.some((file) => file.status !== 'ready' ||
      !(file.blob instanceof Blob) || file.blob.size !== file.sizeBytes || answerFileError(exam, file) ||
      (automatic && (!Number.isFinite(file.admittedAtMs) || file.admittedAtMs! > expiry)))) return false;
    if (new Set(files.map((file) => file.submissionName.toLowerCase())).size !== files.length) return false;
    const compliance = submissionCompliance(exam, files);
    if (mode === 'voluntary' && (compliance.status === 'incomplete' ||
      staged.some((file) => file.status !== 'submitted' && !selected.has(file.uploadId)))) return false;

    const submittedAt = new Date().toISOString();
    const verifiedFiles = files.map((file) => ({
      uploadId: file.uploadId, questionNumber: file.questionNumber, fileName: file.submissionName,
      originalName: file.originalName, extension: file.extension,
      sizeKb: file.sizeBytes / 1024, submittedAt, integrityStatus: 'unverified' as const,
      integrityMessage: 'ตรวจขนาดไฟล์แล้ว ยังไม่ตรวจสอบความถูกต้องเชิงเข้ารหัส',
    }));

    const newSub: Submission = {
      id: 'sub_' + Math.random().toString(36).substring(2, 9),
      examId,
      studentId,
      files: verifiedFiles,
      status: 'submitted',
      integrityCheck: 'unverified',
      ...(configured ? { questionCompliance: compliance } : {}),
      submittedAt,
    };

    const demo = isDemoSubmissionRetry(hasFinalSubmission, hasActiveReopening || (automatic && usedGrant));
    const next = recordStudentSubmission(submissions, demoSubmissionAttempts, newSub, demo);
    try {
      persistence.assertCurrent();
      persistence.commit(demo
        ? { [demoSubmissionStorageKey]: JSON.stringify(next.demoAttempts) }
        : { securelab_submissions: JSON.stringify(next.canonical) });
    } catch {
      showToast('ยังยืนยันการส่งไม่ได้', 'กรุณาโหลดหน้าใหม่และตรวจสอบประวัติการส่งก่อนลองอีกครั้ง', 'error');
      return false;
    }
    if (demo) setDemoSubmissionAttempts(next.demoAttempts);
    else setSubmissions(next.canonical);

    if (configured) clearConfiguredAttempt(examId, studentId);
    showToast('ยืนยันการส่งแล้ว', 'ระบบได้รับข้อมูลไฟล์คำตอบในโหมดจำลองแล้ว', 'success');
    return true;
  };

  // Simulation controls
  const triggerViolation = (
    examId: string,
    studentId: string,
    seatNo: string,
    type: ViolationType,
    detail: string
  ) => {
    const newViolation: Violation = {
      id: crypto.randomUUID(),
      examId,
      studentId,
      seatNo,
      type,
      detail,
      detectedAt: new Date().toLocaleString('th-TH'),
      acknowledged: false,
    };

    setViolations(prev => [newViolation, ...prev]);

    // If active student matches, trigger ST8 alert immediately
    if (currentStudent?.id === studentId) {
      setActiveViolationAlert(newViolation);
    }

    showToast('แจ้งเตือนเหตุผิดปกติ', `ที่นั่ง ${seatNo}: ${detail}`, 'error');
  };

  const acknowledgeViolation = (id: string) => {
    setViolations(prev => prev.map(v => v.id === id ? { ...v, acknowledged: true } : v));
    setActiveViolationAlert(null);
  };

  const toggleMachineStatus = (roomId: string, seatNo: string, status: MachineStatus) => {
    const seat = roomState.seats.find((item) => item.roomId === roomId && item.examSeatNo === seatNo);
    if (!seat) return;
    setRoomState((current) => ({ ...current, computers: current.computers.map((device) => device.seatId === seat.id
      ? { ...device, machineStatus: status, status: status === 'damaged' ? 'maintenance' : status === 'unavailable' ? 'inactive' : 'ready' } : device) }));
    const statusText: Record<MachineStatus, string> = {
      online: 'ออนไลน์',
      offline: 'ออฟไลน์',
      damaged: 'ชำรุด',
      unavailable: 'ไม่พร้อมใช้งาน',
    };
    showToast('อัปเดตสถานะอุปกรณ์แล้ว', `ตั้งค่าที่นั่ง ${seatNo} เป็น ${statusText[status]}`, 'info');
  };

  const resetToMockDefaults = () => {
    // Changing the simulated clock during an exam can trigger autosubmission.
    if (role !== 'student' || !['ST4', 'ST5', 'ST6', 'ST7'].includes(activeStudentStep)) {
      setDemoTimePreset('real');
    }
    setLanguageState('th');
    setToasts([]);
    showToast('รีเซ็ตการแสดงผลแล้ว', 'เก็บรอบสอบ ไฟล์คำตอบ และประวัติทั้งหมดไว้แล้ว', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        academicState,
        saveAcademicRecord,
        saveAcademicStructure,
        deleteAcademicRecord,
        setAcademicStatus,
        assignStudentsToClassGroup,
        language,
        setLanguage,
        toggleLanguage,
        t,

        role,
        setRole,
        activeAdminRoute,
        setActiveAdminRoute,
        activeTeacherRoute,
        setActiveTeacherRoute,
        activeStudentStep,
        setActiveStudentStep,

        currentStudent: derivedCurrentStudent,
        setCurrentStudent,
        currentTeacher,
        setCurrentTeacher: (teacher) => {
          setAuthenticatedTeacherAccountId(null);
          setCurrentTeacher(teacher);
        },
        authenticatedTeacherAccountId,
        startAuthenticatedTeacherSession,
        currentAdmin,
        setCurrentAdmin,
        currentExamId,
        setCurrentExamId,
        studentExamAttemptId,
        startStudentExamAttempt,
        enterStudentExam,

        mockAuthUsers,
        completeMockRegistration,

        activeViolationAlert,
        setActiveViolationAlert,
        acknowledgeViolation,

        securityRules,
        updateSecurityRules,

        students: visibleStudents,
        studentDirectory,
        teachers,
        admins,
        rooms: role === 'admin' ? rooms.filter((room) => managedRoomState.rooms.some((item) => item.id === room.id)) : rooms,
        roomState: managedRoomState,
        manageRooms,
        courses,
        examSessions,
        roomReservations: role === 'teacher' ? storedExamSessions.map(({ id, examDate, startTime, endTime, roomId, layout, adjustedMinutes, individualAdjustedMinutes }) => ({
          id, examDate, startTime, endTime, roomId, layout,
          adjustedMinutes: (adjustedMinutes || 0) + Math.max(0, ...Object.values(individualAdjustedMinutes || {}).map(Number).filter(Number.isFinite)),
        })) : [],
        seatAssignments,
        submissions,
        violations: role === 'teacher' ? violations.filter((item) => examSessions.some((exam) => item.examId === exam.id)) : violations,
        auditLogs: role === 'teacher' ? auditLogs.filter((item) => item.examId ? examSessions.some((exam) => item.examId === exam.id) : item.actor === currentTeacher?.fullName) : auditLogs,

        toasts,
        showToast,
        dismissToast,

        addStudent,
        importStudents,
        importSectionRoster,
        updateStudent,
        deleteStudent,
        updateAccountStatus,
        updateFaceReference,

        addTeacher,
        updateTeacher,
        deleteTeacher,

        addAdmin,
        updateAdmin,
        deleteAdmin,


        addCourse,
        updateCourse,
        deleteCourse,
        saveCourseRecord,
        importCourses,
        saveCoursePlan,
        saveSectionRecord,
        saveTeachingAssignment,
        importTeachingAssignments,
        saveSectionRoster,
        deleteSectionRecord,
        setSectionStatus,
        addStudentsToSection,
        previewTeacherRosterImport,
        moveStudentBetweenSections,
        removeStudentFromSection,
        findStudentSectionInCourse,

        createExamSession,
        saveTeacherExamDraft,
        updateExamSession,
        updateExamArea,
        adjustExamTime,
        reopenSubmission,

        assignSeat,
        unassignSeat,
        autoAssignSeats,

        submitStudentFiles,

        triggerViolation,
        toggleMachineStatus,
        resetToMockDefaults,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
