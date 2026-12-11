import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewNewStudents, reviewRoster } from './rosterImport';
import { availableExamSeats, validLayout } from './examLayout';
import { findExamRoomConflict } from './examWizard';
import { studentMatchesExamSection } from './courseState';
import { completeMockRegistration, migrateMockAuthUsers, parseStudentUniversityEmail, studentAuthSeeds } from './authState';
import { createInitialAcademicState } from './academicState';
import { createStudentMaster, studentAccountStatus, studentRegistrationError } from './studentMaster';
import { initialStudents } from '../data/initialData';
import type { Student, Room, ExamSession, Section } from '../types';

const student = { id: 'student-one', studentCode: '6706022510018', email: 's6706022510018@email.kmutnb.ac.th', accountStatus: 'active' } as Student;
const header = ['ลำดับ', 'เลขประจำตัวนักศึกษา', '', 'ชื่อ - สกุล'];
const row = ['1', '67-060225-1001-8', 's6706022510018@email.kmutnb.ac.th', 'ตัวอย่าง ทดสอบ'];
test('admin import accepts one identical candidate and flags conflicting or reserved identities before saving', () => {
  const academic = createInitialAcademicState();
  const scope = { majorId: 'program_inet', admissionYear: 2567 };
  const rows = reviewNewStudents([header, row, row], [], [], academic, scope);
  assert.equal(rows[0].error, '');
  assert.equal(rows[0].studentCode, student.studentCode);
  assert.equal(rows[1].status, 'DUPLICATE_IN_FILE');
  const account = studentAuthSeeds([student]).find((item) => item.subjectId === student.id)!;
  assert.ok(reviewNewStudents([header, row], [], [{ ...account, email: row[2].toUpperCase() }], academic, scope)[0].error);
  assert.ok(reviewNewStudents([header, row], [{ ...student, email: 'legacy@example.test' }], [], academic, scope)[0].error);
});
test('registrar columns accept hyphenated IDs and reject duplicates, mismatched emails and nonmembers', () => {
  assert.equal(reviewRoster([header, row], [student])[0].student?.id, student.id);
  assert.equal(reviewRoster([header, row], [student])[0].error, '');
  assert.ok(reviewRoster([header, row, row], [student])[1].error);
  assert.ok(reviewRoster([header, [...row.slice(0, 2), 'different@example.com', row[3]]], [student])[0].error);
  assert.ok(reviewRoster([header, row], [])[0].error);
});
test('exam roster preview distinguishes selected, unknown, out-of-section, invalid and conflicting rows', () => {
  const unknown = ['2', '6706022510019', 's6706022510019@email.kmutnb.ac.th', 'ตัวอย่าง ทดสอบ'];
  assert.equal(reviewRoster([header, row], [student], [student], [student.id])[0].status, 'เลือกไว้แล้ว');
  assert.equal(reviewRoster([header, row], [student], [])[0].status, 'ไม่มีสิทธิ์ในตอนเรียนนี้');
  assert.equal(reviewRoster([header, unknown], [student])[0].status, 'ไม่พบรายชื่อ');
  assert.equal(reviewRoster([header, row, row], [student])[1].status, 'แถวซ้ำในไฟล์');
  assert.equal(reviewRoster([header, [...row.slice(0, 3), '']], [student])[0].status, 'ข้อมูลไม่ถูกต้อง');
  assert.equal(reviewRoster([header, [...row.slice(0, 2), unknown[2], row[3]]], [student])[0].status, 'ข้อมูลตัวตนขัดแย้ง');
});
test('an imported list restricts a matching Section even before the exam starts', () => {
  const section = { includedStudentIds: [student.id] } as Section;
  const exam = { examDate: '2035-01-01', startTime: '09:00', endTime: '11:00', status: 'upcoming', importedStudentIds: ['another'] } as ExamSession;
  assert.equal(studentMatchesExamSection(student, exam, section), false);
  assert.equal(studentMatchesExamSection(student, { ...exam, importedStudentIds: [student.id] }, section), true);
});
test('separate row ranges can share the room while overlapping or legacy full-room reservations conflict', () => {
  const exam = { id: 'a', examDate: '2035-01-01', roomId: 'r', startTime: '09:00', endTime: '11:00', layout: { firstRow: 1, rows: 2, columns: 3 } } as ExamSession;
  assert.equal(findExamRoomConflict([exam], { ...exam, layout: { firstRow: 3, rows: 1, columns: 3 } }), undefined);
  assert.equal(findExamRoomConflict([exam], { ...exam, layout: { firstRow: 2, rows: 1, columns: 1 } })?.id, exam.id);
  assert.equal(findExamRoomConflict([exam], { ...exam, layout: undefined })?.id, exam.id);
  const room = { rows: 3, columns: 2, seats: ['A01', 'B01', 'B02', 'C01'].map((seatNo) => ({ seatNo, status: seatNo === 'B02' ? 'offline' : 'online', machineNo: seatNo })) } as Room;
  assert.deepEqual(availableExamSeats(room, { firstRow: 2, rows: 1, columns: 2 }).map((seat) => seat.seatNo), ['B01']);
  assert.equal(validLayout({ firstRow: 2, rows: 3, columns: 2 }, room), false);
});
test('persisted credentials cannot invent a new student or staff role', () => {
  const seeds = studentAuthSeeds([student]);
  const account = seeds.find((user) => user.subjectId === student.id)!;
  const stored = [{ ...account, role: 'admin', registered: true, faceEnrollmentStatus: 'verified_mock', mockPassword: 'Example123' }];
  const restored = migrateMockAuthUsers(stored, seeds).find((user) => user.subjectId === student.id)!;
  assert.equal(restored.role, 'student');
  assert.equal(restored.mockPassword, 'Example123');
  assert.ok(!migrateMockAuthUsers(stored, studentAuthSeeds([])).some((user) => user.subjectId === student.id));
});

test('mixed import skips existing inactive and registered identities without changing master or enrollment', () => {
  const academic = createInitialAcademicState();
  const scope = { majorId: 'program_inet', admissionYear: 2567, classGroupId: 'group_inet_de_ra' };
  const registered = initialStudents.find((item) => item.id === 'std_0002')!;
  const existing = { ...registered, accountStatus: 'suspended' as const };
  const accounts = studentAuthSeeds([existing]);
  const table = [header, ['1', existing.studentCode, existing.email.toUpperCase(), existing.fullName], row];
  const review = (records: Student[]) => reviewNewStudents(table, records, accounts, academic, scope);
  const first = review([existing]);
  assert.deepEqual(first.map((item) => item.status), ['EXISTING_MATCH', 'NEW_VALID']);
  const created = createStudentMaster(first[1], scope, academic);
  assert.equal(created.studentCode, student.studentCode);
  assert.equal(created.accountStatus, 'active');
  assert.equal(created.faceReferenceStatus, 'missing');
  assert.deepEqual(studentAccountStatus(created, accounts), { registered: false, faceEnrolled: false });
  assert.deepEqual(studentAccountStatus(existing, accounts), { registered: true, faceEnrolled: true });
  assert.deepEqual(review([existing, created]).map((item) => item.status), ['EXISTING_MATCH', 'EXISTING_MATCH']);
  assert.equal(existing.accountStatus, 'suspended');
  assert.equal(existing.id, registered.id);
});

test('in-file identity conflicts, admission year and invalid academic context block the new batch', () => {
  const academic = createInitialAcademicState();
  const scope = { majorId: 'program_inet', admissionYear: 2567 };
  const review = (table: string[][], overrides = {}) =>
    reviewNewStudents(table, [], [], academic, { ...scope, ...overrides });
  assert.deepEqual(review([header, row, ['2', '6706022510018', row[2], 'ชื่อ ไม่ตรง']]).map((item) => item.status),
    ['IDENTITY_CONFLICT', 'IDENTITY_CONFLICT']);
  assert.deepEqual(review([header, row, ['2', '6706022510019', row[2], row[3]]]).map((item) => item.status),
    ['IDENTITY_CONFLICT', 'IDENTITY_CONFLICT']);
  assert.equal(review([header, row], { admissionYear: 2568 })[0].status, 'ADMISSION_YEAR_CONFLICT');
  assert.equal(review([[...header, 'ปีที่เข้าศึกษา'], [...row, '2568']])[0].status, 'ADMISSION_YEAR_CONFLICT');
  assert.equal(review([header, row], { classGroupId: 'group_ine_de_ra' })[0].status, 'INVALID_ROW');
  assert.equal(review([header, row], { majorId: 'absent' })[0].status, 'INVALID_ROW');
  assert.equal(review([header, ['1', '0001234000000', 's0001234000000@email.kmutnb.ac.th', row[3]]], { admissionYear: 2500 })[0].studentCode, '0001234000000');
  assert.equal(review([header, ['1', 'x', 'broken', '']])[0].status, 'INVALID_ROW');
});

test('Student mock registration requires precisely one active matching master and preserves its canonical admission year', () => {
  const academic = createInitialAcademicState();
  const master = createStudentMaster({
    studentCode: student.studentCode, email: student.email, fullName: 'ตัวอย่าง ทดสอบ',
  }, { majorId: 'program_inet', admissionYear: 2568 }, academic);
  const accounts = studentAuthSeeds([master]);
  const account = accounts.find((item) => item.subjectId === master.id)!;
  const snapshot = structuredClone(master);
  assert.equal(studentRegistrationError(account, [master], academic), undefined);
  assert.ok(studentRegistrationError(account, [], academic));
  assert.ok(studentRegistrationError(account, [{ ...master, accountStatus: 'suspended' }], academic));
  assert.ok(studentRegistrationError(account, [{ ...master, email: 'different@example.test' }], academic));
  assert.ok(studentRegistrationError(account, [{ ...master, majorId: 'absent' }], academic));
  assert.ok(studentRegistrationError(account, [master, { ...master, id: 'duplicate' }], academic));
  assert.equal(completeMockRegistration(accounts, account.id, 'not_started', 'Example123', 'Example123').success, false);
  const registered = completeMockRegistration(accounts, account.id, 'verified_mock', 'Example123', 'Example123');
  assert.equal(registered.success, true);
  assert.equal(completeMockRegistration(registered.users, account.id, 'verified_mock', 'Example123', 'Example123').success, false);
  assert.deepEqual(studentAccountStatus(master, registered.users), { registered: true, faceEnrolled: true });
  assert.deepEqual(master, snapshot);
});

test('fresh Students have unique canonical identities, correct cohort references and derived years', () => {
  const academic = createInitialAcademicState();
  const accounts = studentAuthSeeds(initialStudents);
  assert.equal(new Set(initialStudents.map((item) => item.studentCode)).size, initialStudents.length);
  assert.equal(new Set(initialStudents.map((item) => item.email)).size, initialStudents.length);
  for (const item of initialStudents) {
    assert.equal(parseStudentUniversityEmail(item.email)?.studentId, item.studentCode);
    assert.equal(parseStudentUniversityEmail(item.email)?.admissionYear, item.admissionYear);
    assert.equal(item.year, 2569 - item.admissionYear! + 1);
    const group = academic.classGroups.find((entry) => entry.id === item.classGroupId)!;
    assert.equal(group.majorId, item.majorId);
    assert.equal(group.admissionYear, item.admissionYear);
    assert.equal(accounts.find((account) => account.subjectId === item.id)?.email, item.email);
  }
  assert.equal(initialStudents.filter((item) => studentAccountStatus(item, accounts).registered).length, 1);
});

