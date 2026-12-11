import { expect, type Page } from '@playwright/test';
import { readStored } from './fixtures';
import { adminCatalog, createOneSection, openingDialog, openSectionRowAction } from './teachingAssignmentSupport';
import { initialMockAuthUsers, legacyMockPassword } from '../src/services/authState';
import type { Course, ExamSession, SeatAssignment } from '../src/types';

export const date = '2031-03-07';
export const registeredStudent = 's6710123457@email.kmutnb.ac.th';
export const teacherA = 'anucha@itm.kmutnb.ac.th';
export const teacherB = 'teacher@itm.kmutnb.ac.th';
export const exams = (page: Page) => readStored<ExamSession[]>(page, 'securelab_exams');
export const assignments = async (page: Page, id: string) =>
  (await readStored<SeatAssignment[]>(page, 'securelab_seat_assignments')).filter(({ examId }) => examId === id);
export const next = (page: Page) => page.getByRole('button', { name: 'ถัดไป', exact: true }).click();

export async function setup(page: Page) {
  await page.clock.setFixedTime(new Date('2026-09-01T03:00:00Z'));
  await page.addInitScript((users) => {
    const key = 'securelab_mock_auth_users_v1';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(users));
  }, initialMockAuthUsers.map((user) => user.subjectId === 'tch_0002'
    ? { ...user, registered: true, faceEnrollmentStatus: 'verified_mock', mockPassword: legacyMockPassword } : user));
}

export async function login(page: Page, email: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
  await page.getByLabel('บัญชีทดสอบ').selectOption(email);
  await page.getByLabel('รหัสผ่าน SecureLab').fill(legacyMockPassword);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
}

export async function teacherExams(page: Page, email = teacherA) {
  await login(page, email);
  await page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' }).getByRole('button', { name: 'จัดการสอบ', exact: true }).click();
}

export async function openExamSeating(page: Page, examId: string) {
  await page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' })
    .getByRole('button', { name: 'จัดการสอบ', exact: true }).click();
  await page.getByLabel('ปีการศึกษา', { exact: true }).selectOption('');
  await page.getByLabel('ภาคการศึกษา', { exact: true }).selectOption('');
  const exam = (await exams(page)).find(({ id }) => id === examId)!;
  await page.getByRole('row').filter({ has: page.getByRole('cell', { name: new RegExp(exam.examDate) }) })
    .getByRole('button', { name: 'ดูรายละเอียด ' + exam.examName, exact: true }).click();
  await page.getByRole('button', { name: 'ดูผังที่นั่งสอบ', exact: true }).click();
}

export async function begin(page: Page, course?: Course) {
  await page.getByRole('button', { name: 'สร้างการสอบ', exact: true }).first().click();
  if (!course) return;
  await page.getByLabel('รายวิชา *').selectOption(course.id);
  await page.getByLabel('Section *').selectOption(course.sections[0].id!);
  await next(page);
}

export async function rosterDialog(page: Page, code: string) {
  await adminCatalog(page);
  await page.getByRole('tab', { name: 'ตอนเรียน', exact: true }).click();
  await page.getByLabel('ปีการศึกษา', { exact: true }).selectOption('');
  await page.getByLabel('ภาคการศึกษา', { exact: true }).selectOption('');
  await openSectionRowAction(page, page.getByRole('row').filter({ hasText: code }), 'จัดการรายชื่อนักศึกษา');
  return page.getByRole('dialog', { name: 'จัดการรายชื่อนักศึกษา', exact: true });
}

export async function addStudent(page: Page, code: string, studentCode: string) {
  const roster = await rosterDialog(page, code);
  await roster.getByRole('button', { name: 'เพิ่มนักศึกษารายคน' }).click();
  await roster.getByRole('textbox', { name: 'ค้นหานักศึกษาเพื่อเพิ่ม' }).fill(studentCode);
  await roster.getByRole('checkbox', { name: new RegExp(studentCode) }).check();
  await roster.getByRole('button', { name: 'เพิ่มนักศึกษาที่เลือก' }).click();
  await expect(roster.getByRole('table').getByText(studentCode, { exact: true })).toBeVisible();
}

export async function createCourse(page: Page, code: string, studentCode = '6710123457') {
  await adminCatalog(page);
  await page.getByRole('button', { name: 'เพิ่มรายวิชา', exact: true }).first().click();
  const catalog = page.getByRole('dialog', { name: 'เพิ่มรายวิชาใหม่' });
  await catalog.getByLabel(/รหัสวิชา/).fill(code);
  await catalog.getByLabel(/ชื่อวิชา/).fill('ทดสอบ ' + code);
  await catalog.getByRole('button', { name: 'บันทึกรายวิชา' }).click();
  await page.getByRole('row').filter({ hasText: code }).getByRole('button', { name: 'เปิดตอนเรียน', exact: true }).click();
  const opening = openingDialog(page);
  await expect(opening.getByLabel('ปีการศึกษา')).toHaveValue('2569');
  await expect(opening.getByLabel('ภาคการศึกษา')).toHaveValue('1');
  await createOneSection(opening);
  await addStudent(page, code, studentCode);
  return (await readStored<Course[]>(page, 'securelab_courses')).find(({ courseCode }) => courseCode === code)!;
}

export async function schedule(page: Page, roomCode: string, day = date) {
  await next(page);
  await page.getByLabel('วันที่สอบ *').fill(day);
  const room = page.getByLabel('ห้องสอบ *');
  await room.selectOption((await room.getByRole('option', { name: new RegExp(roomCode + ' —') }).getAttribute('value'))!);
}

export async function review(page: Page, configure?: () => Promise<void>) {
  for (let step = 0; step < 3; step++) await next(page);
  await configure?.();
  await next(page);
  await next(page);
  await page.getByRole('button', { name: 'ไปตรวจสอบและบันทึก' }).click();
}

export async function publish(page: Page, sectionId: string, day = date) {
  const before = await exams(page);
  await page.getByRole('button', { name: 'สร้างการสอบ', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'จัดการสอบ', exact: true })).toBeVisible();
  const exam = (await exams(page)).find((row) => row.examDate === day && row.sectionId === sectionId && !before.some(({ id }) => id === row.id));
  expect(exam).toBeDefined();
  return exam!;
}

