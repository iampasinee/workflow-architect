import type { Course, ExamSession, Role, Student, Teacher } from '../types';
import { teacherCanManageSection, studentMatchesExamSection } from './courseState';
import { examSection } from './sectionIdentity';
import { canAdjustExamTime, canReopenExamSubmissions } from './examStatus';
import { findExamRoomConflict, type ExamRoomReservation } from './examWizard';

export interface ExamCommandEnvironment {
  role: Role;
  teacher?: Teacher | null;
  courses: Course[];
  students: Student[];
}

export function planExamTimeAdjustment(
  exam: ExamSession, reservations: ExamRoomReservation[], minutes: number, studentId?: string,
) {
  const updated: ExamSession = studentId ? {
    ...exam,
    individualAdjustedMinutes: {
      ...exam.individualAdjustedMinutes,
      [studentId]: (exam.individualAdjustedMinutes?.[studentId] || 0) + minutes,
    },
  } : { ...exam, adjustedMinutes: (exam.adjustedMinutes || 0) + minutes };
  if (minutes > 0 && findExamRoomConflict(reservations, updated, exam.id)) {
    return { error: 'พื้นที่สอบถูกจองในช่วงเวลาที่ขอเพิ่ม' };
  }
  return { updated };
}

export function examTimeCommandError(
  environment: ExamCommandEnvironment,
  exam: ExamSession | undefined,
  command: 'adjust' | 'reopen',
  minutes: number,
  scope: 'room' | 'student',
  targetStudentId: string | undefined,
  reason: string,
  now: Date,
): string | undefined {
  const { role, teacher, courses, students } = environment;
  const section = examSection(exam, courses);
  if (role !== 'teacher' || teacher?.accountStatus !== 'active' || !section ||
    !teacherCanManageSection(section, teacher.id)) return 'คุณไม่มีสิทธิ์จัดการการสอบนี้';
  if (!exam || (command === 'adjust' ? !canAdjustExamTime(exam, now) : !canReopenExamSubmissions(exam, now))) {
    return 'สถานะการสอบไม่อนุญาตให้ดำเนินการนี้';
  }
  if (!Number.isSafeInteger(minutes) || minutes === 0 ||
    (command === 'reopen' && (minutes < 5 || minutes > 60)) || !reason.trim()) {
    return 'กรุณาระบุจำนวนนาทีและเหตุผลที่ถูกต้อง';
  }
  if (scope !== 'room' && scope !== 'student') return 'ขอบเขตคำสั่งไม่ถูกต้อง';
  if (scope === 'student') {
    const student = students.find((item) => item.id === targetStudentId);
    if (!student || student.accountStatus !== 'active' || !studentMatchesExamSection(student, exam, section, now)) {
      return 'นักศึกษาไม่มีสิทธิ์ในการสอบนี้';
    }
  } else if (targetStudentId) return 'คำสั่งทั้งห้องต้องไม่มีเป้าหมายนักศึกษารายบุคคล';
  return undefined;
}
