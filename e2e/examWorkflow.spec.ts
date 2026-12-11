import { expect, test, type Page } from '@playwright/test';
import { installFixture, readStored } from './fixtures';
import type { AuditLog, ExamSession, SeatAssignment, Student } from '../src/types';
import type { RoomState } from '../src/types/rooms';

const examKey = 'securelab_exams';
const seatKey = 'securelab_seat_assignments';
const date = '2031-03-01';
const next = (page: Page) => page.getByRole('button', { name: 'ถัดไป', exact: true }).click();
const capture = (page: Page, name: string) => page.screenshot({ path: test.info().outputPath(name) });

async function loginTeacher(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /อาจารย์คุมสอบ/ }).click();
  await page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' }).getByRole('button', { name: 'จัดการสอบ', exact: true }).click();
}

async function begin(page: Page) {
  await page.getByRole('button', { name: 'สร้างการสอบ', exact: true }).first().click();
  await page.getByLabel('รายวิชา *').selectOption('crs_0001');
  await page.getByLabel('Section *').selectOption('fixture-section-period-2');
}

async function review(page: Page) {
  await next(page);
  await next(page);
  await next(page);
  await expect(page.getByText('ประเภทไฟล์ที่อนุญาตโดยรวม')).toBeVisible();
  expect(await page.getByLabel('จำนวนข้อสอบ *').evaluate((input) =>
    Boolean(input.closest('label')?.nextElementSibling?.textContent?.includes('ประเภทไฟล์ที่อนุญาตโดยรวม')))).toBe(true);
  await page.getByLabel('จำนวนข้อสอบ *').fill('0');
  await next(page);
  await expect(page.getByText('กรุณาระบุจำนวนข้อเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป')).toBeVisible();
  await page.getByLabel('จำนวนข้อสอบ *').fill('5');
  await capture(page, 'after-question-count.png');
  await next(page);
  await next(page);
  await page.getByRole('button', { name: 'ไปตรวจสอบและบันทึก' }).click();
  await expect(page.getByRole('heading', { name: 'ตรวจสอบและบันทึก' })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-01-15T05:00:00Z'));
  await installFixture(page);
});

test('participant selection, import preview and a restored draft use the same explicit subset', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await page.evaluate(() => {
    const key = 'securelab_students';
    const students = JSON.parse(localStorage.getItem(key)!) as Student[];
    students.push({ ...students[0], id: 'fixture-import-participant', studentCode: '6700000000001',
      fullName: 'Demo Student', email: 's6700000000001@email.kmutnb.ac.th' });
    localStorage.setItem(key, JSON.stringify(students));
  });
  await loginTeacher(page);
  await begin(page);
  await expect(page.getByText('ภาคเรียนที่ 2 · ปีการศึกษา 2568')).toBeVisible();
  await expect(page.getByLabel('จำนวนข้อสอบ *')).toHaveCount(0);
  await capture(page, 'after-academic-period.png');
  await next(page);
  await capture(page, 'after-participant-modes.png');
  await page.getByRole('radio', { name: 'เลือกนักศึกษาเฉพาะรายบุคคล' }).check();
  await next(page);
  await expect(page.getByRole('alert')).toContainText('อย่างน้อย 1 คน');
  const candidates = await readStored<Student[]>(page, 'securelab_students');
  const selectable: Student[] = [];
  for (const student of candidates) {
    if (await page.getByRole('checkbox', { name: new RegExp(student.studentCode) }).count()) selectable.push(student);
  }
  expect(selectable.length).toBeGreaterThanOrEqual(2);
  const [first, second] = selectable;
  const search = page.getByRole('searchbox', { name: 'ค้นหานักศึกษาด้วยรหัสหรือชื่อ' });
  await search.fill(first.studentCode);
  await page.getByRole('button', { name: 'เลือกทุกคนที่แสดง' }).click();
  await expect(page.getByRole('checkbox', { name: new RegExp(first.studentCode) })).toBeChecked();
  await search.fill(second.fullName);
  await page.getByRole('checkbox', { name: new RegExp(second.studentCode) }).check();
  await search.clear();
  await expect(page.getByText('ผู้มีสิทธิ์สอบรอบนี้ 2 คน')).toBeVisible();
  await capture(page, 'after-manual-selection.png');
  await page.getByRole('button', { name: 'ดูรายชื่อผู้มีสิทธิ์สอบ' }).click();
  const roster = page.getByRole('dialog', { name: 'รายชื่อผู้มีสิทธิ์สอบ' });
  await expect(roster.getByRole('row')).toHaveCount(3);
  await capture(page, 'after-participant-roster.png');
  await page.keyboard.press('Escape');
  await page.getByRole('radio', { name: 'นำเข้ารายชื่อผู้มีสิทธิ์สอบ' }).check();
  const csvRow = (student: Student) => [student.studentCode, student.email, student.fullName].map((value) => '"' + value.replace(/"/g, '""') + '"').join(',');
  const upload = page.getByLabel('เลือกไฟล์รายชื่อผู้เข้าสอบ');
  const header = 'studentCode,email,fullName\n';
  await upload.setInputFiles({ name: 'invalid.csv', mimeType: 'text/csv', buffer: Buffer.from(
    header + csvRow(first) + '\n' + csvRow(first) + '\n6700000000987,s6700000000987@email.kmutnb.ac.th,Unknown',
  ) });
  await expect(page.getByRole('cell', { name: /แถวซ้ำในไฟล์/ })).toBeVisible();
  await expect(page.getByRole('cell', { name: /ไม่พบรายชื่อ/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /ยืนยันใช้รายชื่อ/ })).toBeDisabled();
  await capture(page, 'after-import-preview.png');
  await upload.setInputFiles({ name: 'valid.csv', mimeType: 'text/csv', buffer: Buffer.from(header + csvRow(first)) });
  await expect(page.getByText('เลือกไว้แล้ว', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'ยืนยันใช้รายชื่อ 1 คน' }).click();
  await expect(page.getByText('เพิ่มรายชื่อ 0 คน · เลือกแล้ว 2 คน')).toBeVisible();
  for (const extension of ['xlsx', 'pdf']) {
    await upload.setInputFiles('e2e/fixtures/roster.' + extension);
    await expect(page.getByRole('row', { name: /6700000000001/ })).toContainText(extension === 'xlsx' ? 'พร้อมเพิ่ม' : 'เลือกไว้แล้ว', { timeout: 18_000 });
    await capture(page, 'after-import-' + extension + '.png');
    await page.getByRole('button', { name: 'ยืนยันใช้รายชื่อ 1 คน' }).click();
  }
  expect(await readStored<Student[]>(page, 'securelab_students')).toEqual(candidates);
  await page.getByRole('button', { name: 'บันทึกร่าง' }).click();
  await loginTeacher(page);
  await page.getByRole('tab', { name: /ร่างการสอบ/ }).click();
  await page.getByRole('button', { name: 'แก้ไขต่อ' }).click();
  await next(page);
  await expect(page.getByRole('radio', { name: 'นำเข้ารายชื่อผู้มีสิทธิ์สอบ' })).toBeChecked();
  await expect(page.getByText('ผู้มีสิทธิ์สอบรอบนี้ 3 คน')).toBeVisible();
  await page.getByRole('radio', { name: 'ใช้รายชื่อทั้งหมดในตอนเรียน' }).click();
  await page.getByRole('dialog', { name: 'เปลี่ยนไปใช้รายชื่อทั้งหมด' }).getByRole('button', { name: 'ยกเลิก' }).click();
  await expect(page.getByRole('radio', { name: 'นำเข้ารายชื่อผู้มีสิทธิ์สอบ' })).toBeChecked();
  await page.getByRole('button', { name: 'ย้อนกลับ', exact: true }).click();
  await page.getByLabel('รายวิชา *').selectOption({ index: 2 });
  const reset = page.getByRole('dialog', { name: 'ยืนยันเปลี่ยนรายวิชาหรือตอนเรียน' });
  await reset.getByRole('button', { name: 'ยืนยันเปลี่ยนและล้างรายชื่อ' }).click();
  await expect(page.getByLabel('Section *')).toHaveValue('');
  await page.getByLabel('Section *').selectOption({ index: 1 });
  await next(page);
  await expect(page.getByRole('radio', { name: 'ใช้รายชื่อทั้งหมดในตอนเรียน' })).toBeChecked();
  await page.clock.setFixedTime(new Date('2026-12-05T05:00:00Z'));
  await loginTeacher(page);
  await page.getByRole('button', { name: 'สร้างการสอบ', exact: true }).first().click();
  await expect(page.getByText('ไม่มีรายวิชาที่ได้รับมอบหมายในภาคการศึกษานี้')).toBeVisible();
});

test('whole-room availability excludes hidden partial reservations and protects a stale final save', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  const roomState = await readStored<RoomState>(page, 'securelab_room_state');
  const room = roomState.rooms.find(({ physicalRoomId }) => roomState.physicalRooms.find(({ id }) => id === physicalRoomId)?.roomCode === 'B4-01A')!;
  await page.evaluate(({ roomId, allRooms, date }) => {
    const exams = JSON.parse(localStorage.getItem('securelab_exams')!) as ExamSession[];
    const base = exams[0];
    exams.push({ ...base, id: 'outside-partial', courseId: 'fixture-course-unique', sectionId: 'fixture-unique-section',
      examDate: date, startTime: '08:00', endTime: '10:00', roomId, layout: { firstRow: 2, rows: 1, columns: 2 } });
    for (const id of allRooms) exams.push({ ...base, id: 'busy-' + id, examDate: date, startTime: '12:00', endTime: '15:00', roomId: id });
    localStorage.setItem('securelab_exams', JSON.stringify(exams));
  }, { roomId: room.id, allRooms: roomState.rooms.map(({ id }) => id), date });
  await loginTeacher(page);
  await begin(page);
  await next(page);
  await next(page);
  const selector = page.getByLabel('ห้องสอบ *');
  await expect(selector).toBeDisabled();
  await expect(page.getByLabel('เริ่มที่แถว')).toHaveCount(0);
  await page.getByLabel('วันที่สอบ *').fill(date);
  await expect(selector.locator('option[value="' + room.id + '"]')).toHaveCount(0);
  await page.getByLabel('เวลาเริ่ม *').fill('12:00');
  await page.getByLabel('เวลาสิ้นสุด *').fill('13:00');
  await expect(page.getByText('ไม่มีห้องสอบที่ว่างและรองรับผู้เข้าสอบในช่วงเวลานี้')).toBeVisible();
  await capture(page, 'after-no-room.png');
  await page.getByLabel('เวลาเริ่ม *').fill('10:00');
  await page.getByLabel('เวลาสิ้นสุด *').fill('12:00');
  await selector.selectOption(room.id);
  await expect(page.getByText(/ที่นั่งจริง · พร้อมสอบ .* · ผู้เข้าสอบ/)).toBeVisible();
  await capture(page, 'after-room-dropdown.png');
  await review(page);
  await expect(page.getByText(/จองทั้งห้อง · แถว/)).toBeVisible();
  await capture(page, 'after-review.png');
  const competitor = await page.context().newPage();
  await competitor.goto('/');
  await competitor.evaluate(({ roomId, date }) => {
    const exams = JSON.parse(localStorage.getItem('securelab_exams')!) as ExamSession[];
    const latest: ExamSession = { ...exams[0], id: 'late-competing-reservation', roomId, examDate: date, startTime: '10:30', endTime: '11:30' };
    localStorage.setItem('securelab_exams', JSON.stringify([...exams, latest]));
  }, { roomId: room.id, date });
  const expected = await readStored<ExamSession[]>(competitor, examKey);
  await page.getByRole('button', { name: 'สร้างการสอบ', exact: true }).last().click();
  await expect(page.getByText('ยังยืนยันการบันทึกไม่ได้', { exact: true })).toBeVisible();
  expect(await readStored<ExamSession[]>(competitor, examKey)).toEqual(expected);
  await competitor.close();
});

test('area change reviews seat moves, retries failed writes and preserves disjoint reservations', async ({ page }) => {
  test.setTimeout(90_000);
  await loginTeacher(page);
  await begin(page);
  await next(page);
  await next(page);
  await page.getByLabel('วันที่สอบ *').fill(date);
  const selector = page.getByLabel('ห้องสอบ *');
  const room = await selector.getByRole('option', { name: /B4-08 — พร้อมสอบ/ }).getAttribute('value');
  await selector.selectOption(room!);
  await review(page);
  await page.getByRole('button', { name: 'สร้างการสอบ', exact: true }).last().click();
  const row = page.getByRole('row').filter({ hasText: date });
  const button = row.getByRole('button', { name: 'จัดการพื้นที่จัดสอบในห้อง' });
  await expect(button).toBeVisible();
  await capture(page, 'after-area-action.png');
  const original = (await readStored<ExamSession[]>(page, examKey)).find((exam) => exam.examDate === date)!;
  const beforeSeats = (await readStored<SeatAssignment[]>(page, seatKey)).filter(({ examId }) => examId === original.id);
  const roomState = await readStored<RoomState>(page, 'securelab_room_state');
  const roomLayout = roomState.rooms.find(({ id }) => id === room)!;
  expect(original.layout).toEqual({ firstRow: 1, rows: roomLayout.rows, columns: roomLayout.columns });
  expect(beforeSeats.length).toBeGreaterThan(1);
  await button.click();
  const dialog = page.getByRole('dialog', { name: 'จัดการพื้นที่จัดสอบในห้อง' });
  await expect(dialog.getByText('ผังห้องและที่นั่งที่จัดไว้')).toBeVisible();
  await capture(page, 'after-area-dialog.png');
  await dialog.getByLabel('จำนวนแถว').fill('1');
  await dialog.getByLabel('จำนวนคอลัมน์').fill('1');
  await expect(dialog.getByRole('alert')).toContainText('จำนวนที่นั่งไม่เพียงพอ');
  await capture(page, 'after-area-capacity.png');
  await dialog.getByRole('button', { name: 'ยกเลิก' }).click();
  expect((await readStored<ExamSession[]>(page, examKey)).find(({ id }) => id === original.id)).toEqual(original);
  await button.click();
  await dialog.getByLabel('จำนวนแถว').fill(String(roomLayout.rows - 1));
  await dialog.getByLabel('เริ่มที่แถว').fill('2');
  await dialog.getByLabel('เหตุผลที่เปลี่ยนพื้นที่ *').fill('ย้ายไปใช้แถวที่สอง');
  await expect(dialog.getByText(/ตรวจการเปลี่ยนที่นั่ง/)).toBeVisible();
  await capture(page, 'after-area-seat-review.png');
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'securelab_pending_commit_v1') {
        Storage.prototype.setItem = set;
        throw new DOMException('test quota', 'QuotaExceededError');
      }
      return set.call(this, key, value);
    };
  });
  await dialog.getByRole('button', { name: 'ยืนยันบันทึกพื้นที่' }).click();
  await expect(page.getByText('ยังยืนยันการบันทึกไม่ได้', { exact: true })).toBeVisible();
  expect((await readStored<ExamSession[]>(page, examKey)).find(({ id }) => id === original.id)).toEqual(original);
  await dialog.getByRole('button', { name: 'ยืนยันบันทึกพื้นที่' }).click();
  await expect(dialog).toHaveCount(0);
  const exam = (await readStored<ExamSession[]>(page, examKey)).find(({ id }) => id === original.id)!;
  expect(exam.layout).toEqual({ firstRow: 2, rows: roomLayout.rows - 1, columns: roomLayout.columns });
  const afterSeats = (await readStored<SeatAssignment[]>(page, seatKey)).filter(({ examId }) => examId === original.id);
  expect(afterSeats.map(({ studentId }) => studentId)).toEqual(beforeSeats.map(({ studentId }) => studentId));
  expect(afterSeats.every(({ seatNo }) => !seatNo.startsWith('A'))).toBe(true);
  const audit = await readStored<AuditLog[]>(page, 'securelab_audit_log');
  expect(audit.filter(({ eventType, examId }) => eventType === 'exam_area_changed' && examId === original.id)).toHaveLength(1);
  await page.evaluate((exam) => {
    const exams = JSON.parse(localStorage.getItem('securelab_exams')!);
    exams.push({ ...exam, id: 'shared-unauthorized', courseId: 'fixture-course-unique', sectionId: 'fixture-unique-section',
      examName: 'E2E hidden shared reservation', layout: { firstRow: 1, rows: 1, columns: 3 } });
    localStorage.setItem('securelab_exams', JSON.stringify(exams));
  }, exam);
  await loginTeacher(page);
  await expect(page.getByText('E2E hidden shared reservation')).toHaveCount(0);
  await button.click();
  await expect(dialog.getByText('พื้นที่เดิม', { exact: true }).locator('..')).toContainText('แถว 2–' + roomLayout.rows);
  await dialog.getByLabel('เริ่มที่แถว').fill('1');
  await expect(dialog.getByRole('alert')).toContainText('พื้นที่นั่งสอบซ้อน');
  await expect(dialog.getByRole('button', { name: 'ยืนยันบันทึกพื้นที่' })).toBeDisabled();
  await capture(page, 'after-area-conflict.png');
});
