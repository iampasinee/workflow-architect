import type { ExamLayout, ExamSession, Room, SeatAssignment, Student } from '../types';
import { allocateExamSeats, availableExamSeats, validLayout } from './examLayout';
import { canEditExamSetup } from './examStatus';
import { findExamRoomConflict, type ExamRoomReservation } from './examWizard';
import { teacherCanManageSection } from './courseState';
import { examSection } from './sectionIdentity';
import type { ExamCommandEnvironment } from './examCommand';

export const canManageExamArea = (exam: ExamSession, now?: Date) =>
  !exam.submissionPolicyLocked && !exam.eligibleStudentIds && canEditExamSetup(exam, now);

export function examAreaCommandError(
  { role, teacher, courses }: Pick<ExamCommandEnvironment, 'role' | 'teacher' | 'courses'>,
  exam: ExamSession | undefined, now: Date,
) {
  const section = examSection(exam, courses);
  if (role !== 'teacher' || teacher?.accountStatus !== 'active' || !section || !teacherCanManageSection(section, teacher.id)) {
    return 'คุณไม่มีสิทธิ์จัดการการสอบนี้';
  }
  if (!exam || !canManageExamArea(exam, now)) return 'สถานะการสอบไม่อนุญาตให้แก้พื้นที่';
}

export const formatExamArea = (layout?: ExamLayout) =>
  layout ? `แถว ${layout.firstRow}–${layout.firstRow + layout.rows - 1} · ${layout.columns} คอลัมน์` : 'ทั้งห้อง';

export function examSeatRosterIds(roster: Student[], subset?: string[]) {
  if (!subset) return [...roster].sort((a, b) => a.studentCode.localeCompare(b.studentCode)).map(({ id }) => id);
  const eligible = new Set(roster.map(({ id }) => id));
  return eligible.size === subset.length && subset.every((id) => eligible.delete(id)) ? subset : [];
}

export function planExamArea(
  exam: ExamSession, room: Room, exams: ExamRoomReservation[], studentIds: string[], previous: SeatAssignment[], layout: ExamLayout,
) {
  if (!validLayout(layout, room)) return { error: 'กรุณาระบุแถวและคอลัมน์ภายในผังห้อง' };
  if (room.status !== 'ready') return { error: 'ห้องสอบไม่พร้อมใช้งาน' };
  const seatedStudents = new Set(previous.map(({ studentId }) => studentId));
  if (seatedStudents.size !== previous.length || [...seatedStudents].some((id) => !studentIds.includes(id))) {
    return { error: 'ที่นั่งเดิมไม่ตรงกับรายชื่อผู้มีสิทธิ์สอบ กรุณาตรวจการจัดที่นั่งก่อนเปลี่ยนพื้นที่' };
  }
  const seats = availableExamSeats(room, layout);
  if (findExamRoomConflict(exams, { ...exam, layout }, exam.id)) return { error: 'พื้นที่นั่งสอบซ้อนกับการสอบในช่วงเวลาเดียวกัน' };
  const assignments = allocateExamSeats(exam.id, studentIds, seats, previous);
  if (!assignments) return { error: 'จำนวนที่นั่งไม่เพียงพอสำหรับผู้เข้าสอบ หรือรายชื่อผู้เข้าสอบไม่ถูกต้อง' };
  return { assignments };
}
