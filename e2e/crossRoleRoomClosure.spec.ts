import { expect, test, type Page } from '@playwright/test';
import type { AuditLog, Student, Submission } from '../src/types';
import type { RoomState } from '../src/types/rooms';
import { availableExamSeats } from '../src/services/examLayout';
import { applyRoomAction, projectRooms } from '../src/services/roomState';
import { readStored } from './fixtures';
import { studentAction, studentsPage } from './studentAcceptanceSupport';
import { addStudent, assignments, begin, createCourse, date, exams, login, publish,
  registeredStudent, review, schedule, setup, teacherExams } from './crossRoleClosureSupport';

const roomState = (page: Page) => readStored<RoomState>(page, 'securelab_room_state');
const submissions = (page: Page) => readStored<Submission[]>(page, 'securelab_submissions');

async function adminRoom(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
  await page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' }).getByRole('button', { name: 'ห้องสอบและเครื่องคอมพิวเตอร์' }).click();
  await page.getByRole('row').filter({ hasText: 'B4-08' }).getByRole('button', { name: 'จัดการห้องสอบ' }).click();
}

const capture = (page: Page, name: string) => page.screenshot({ path: test.info().outputPath(name) });

async function blobBytes(page: Page, id: string) {
  return page.evaluate(async (uploadId) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('securelab-staged-uploads');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const blob = await new Promise<Blob>((resolve, reject) => {
        const request = db.transaction('uploadsByUploadId').objectStore('uploadsByUploadId').get(uploadId);
        request.onsuccess = () => resolve(request.result?.blob);
        request.onerror = () => reject(request.error);
      });
      return blob.text();
    } finally { db.close(); }
  }, id);
}

test.use({ timezoneId: 'Asia/Bangkok', viewport: { width: 1440, height: 960 } });

test('12 17 18 20: real irregular Room, guarded references, Student workstation and historical submission', async ({ page }) => {
  test.setTimeout(120_000);
  await setup(page);
  const course = await createCourse(page, 'CLOSURE20');
  const section = course.sections[0];
  await adminRoom(page);
  await page.getByRole('button', { name: 'แก้ไขผัง' }).click();
  await page.getByLabel('จำนวนคอลัมน์').fill('9');
  await page.getByRole('button', { name: 'A09 ไม่มีเครื่อง', exact: true }).click();
  await page.getByRole('button', { name: 'กำหนดเป็นพื้นที่ว่าง' }).click();
  await page.getByRole('button', { name: 'บันทึกผัง', exact: true }).click();
  for (const [position, status] of [['A01', 'maintenance'], ['A02', 'inactive']]) {
    await page.getByRole('button', { name: new RegExp('^' + position + ' PC-B4-08') }).click();
    const editor = page.getByRole('dialog', { name: 'แก้ไขเครื่องคอมพิวเตอร์' });
    await editor.getByLabel('สถานะ', { exact: true }).selectOption(status);
    await editor.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(editor).toBeHidden();
  }
  const physical = await roomState(page);
  const room = projectRooms(physical).find(({ labName }) => labName === 'B4-08')!;
  const ready = availableExamSeats(room);
  expect(ready).toHaveLength(38);
  expect(room.seats.find(({ seatNo }) => seatNo === 'B9')?.machineNo).toBe('');
  expect(room.seats.some(({ seatNo }) => seatNo === 'A9')).toBe(false);
  await teacherExams(page);
  await begin(page, course);
  await schedule(page, 'B4-08');
  await expect(page.getByLabel('ห้องสอบ *').locator('option:checked')).toHaveText('B4-08 — พร้อมสอบ 38 เครื่อง');
  await review(page, async () => {
    await page.getByLabel('จำนวนข้อสอบ *').fill('2');
    await page.getByRole('button', { name: '.py', exact: true }).click();
    await page.getByRole('checkbox', { name: 'กำหนดเงื่อนไขการส่งไฟล์แยกรายข้อ' }).check();
    const question = page.locator('details').filter({ has: page.locator('summary').filter({ hasText: /^ข้อ 1$/ }) });
    await question.locator('summary').first().click();
    await question.getByRole('checkbox', { name: 'กำหนดจำนวนไฟล์' }).check();
    await question.getByRole('checkbox', { name: 'กำหนดนามสกุลไฟล์ที่อนุญาต' }).check();
    await question.getByRole('checkbox', { name: '.py', exact: true }).check();
  });
  const exam = await publish(page, section.id!);
  const initial = await assignments(page, exam.id);
  expect(initial).toHaveLength(1);
  expect(initial[0].studentId).toBe('std_0002');
  expect(ready.some(({ seatNo }) => seatNo === initial[0].seatNo)).toBe(true);
  expect(['A1', 'A2', 'A9', 'B9']).not.toContain(initial[0].seatNo);
  const examRow = page.getByRole('row').filter({ hasText: date }).filter({ hasText: course.courseCode });
  await examRow.getByRole('button', { name: 'จัดการพื้นที่จัดสอบในห้อง' }).click();
  const area = page.getByRole('dialog', { name: 'จัดการพื้นที่จัดสอบในห้อง' });
  await area.getByLabel('จำนวนแถว').fill('1');
  await area.getByLabel('เริ่มที่แถว').fill('2');
  await area.getByLabel('เหตุผลที่เปลี่ยนพื้นที่ *').fill('ตรวจสอบการย้ายจากแถว A ไป B');
  await expect(area.getByText(/ตรวจการเปลี่ยนที่นั่ง/)).toBeVisible();
  await area.getByRole('button', { name: 'ยืนยันบันทึกพื้นที่' }).click();
  await expect(area).toBeHidden();
  const [after] = await assignments(page, exam.id);
  expect(after.seatNo).toMatch(/^B/);
  expect(after.studentId).toBe(initial[0].studentId);
  expect((await exams(page)).find(({ id }) => id === exam.id)?.layout).toMatchObject({ firstRow: 2, rows: 1 });
  const audit = await readStored<AuditLog[]>(page, 'securelab_audit_log');
  expect(audit).toEqual(expect.arrayContaining([expect.objectContaining({ examId: exam.id, eventType: 'exam_area_changed' })]));
  await adminRoom(page);
  expect(await roomState(page)).toEqual(physical);
  await expect(page.getByLabel('สรุปผังและความจุ').getByText('ความจุสอบพร้อมจัดสรร')).toBeVisible();
  const station = physical.seats.find(({ roomId, examSeatNo }) => roomId === exam.roomId && examSeatNo === after.seatNo)!;
  const device = physical.computers.find(({ seatId }) => seatId === station.id)!;
  await page.getByRole('button', { name: 'แก้ไขผัง' }).click();
  await page.getByLabel('จำนวนแถว').fill('1');
  await page.getByRole('button', { name: 'บันทึกผัง', exact: true }).click();
  await page.getByRole('button', { name: 'ยืนยันบันทึกผัง', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  expect(await roomState(page)).toEqual(physical);
  await adminRoom(page);
  await page.getByRole('button', { name: 'แก้ไขผัง' }).click();
  await page.getByRole('button', { name: new RegExp('^' + station.seatCode + ' ' + device.computerCode) }).click();
  await expect(page.getByRole('button', { name: 'กำหนดเป็นพื้นที่ว่าง' })).toHaveCount(0);
  expect(applyRoomAction(physical, { type: 'layout', roomId: room.id, rows: room.rows, columns: room.columns,
    positions: [{ row: station.row, column: station.column, kind: 'unused' }] }, await exams(page), [after], audit).success).toBe(false);
  expect(await roomState(page)).toEqual(physical);
  await adminRoom(page);
  expect(applyRoomAction(physical, { type: 'delete', entity: 'rooms', id: room.id }, await exams(page), [after], audit).success).toBe(false);
  await page.getByRole('tab', { name: 'เครื่องคอมพิวเตอร์', exact: true }).click();
  const deviceRow = page.getByRole('row').filter({ hasText: device.computerCode });
  await deviceRow.getByRole('button', { name: 'ลบ', exact: true }).click();
  const deleteDialog = page.getByRole('dialog', { name: 'ยืนยันการลบ' });
  await deleteDialog.getByRole('button', { name: 'ยืนยันลบ' }).click();
  await expect(deleteDialog.getByRole('alert')).toContainText('มีประวัติการจัดสอบอ้างอิง');
  await capture(page, 'protected-device.png');
  await deleteDialog.getByRole('button', { name: 'ยกเลิก' }).click();
  await deviceRow.getByRole('button', { name: 'แก้ไข', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'แก้ไขเครื่องคอมพิวเตอร์' });
  await editor.getByLabel('Serial Number').fill(device.serialNumber || 'FE0231-PROTECTED');
  await editor.getByRole('button', { name: 'นำเครื่องออกจากที่นั่ง' }).click();
  await editor.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(editor.getByRole('alert')).toContainText('มีประวัติการจัดสอบอ้างอิง');
  expect(await roomState(page)).toEqual(physical);
  await page.clock.setFixedTime(new Date(date + 'T10:00:00+07:00'));
  await login(page, registeredStudent);
  await page.getByRole('button', { name: 'ไปยังข้อมูลการสอบและระเบียบห้องสอบ' }).click();
  await page.getByRole('combobox', { name: 'รอบสอบที่มีสิทธิ์' }).selectOption(exam.id);
  await expect(page.getByText('ที่นั่ง ' + after.seatNo, { exact: true })).toBeVisible();
  await expect(page.getByText(device.computerCode, { exact: true })).toBeVisible();
  await capture(page, 'student-confirmed-seat.png');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'ยืนยันและเริ่มทำข้อสอบ' }).click();
  await page.locator('label').filter({ has: page.locator('input[name="answer-question"][value="1"]') }).click();
  const bytes = '# FE-02.3.1 synthetic answer\n';
  await page.locator('input[type="file"][multiple]').setInputFiles({ name: 'answer.py', mimeType: 'text/plain', buffer: Buffer.from(bytes) });
  await expect(page.getByText('พร้อมส่ง', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'เสร็จสิ้นการสอบและส่งไฟล์' }).click();
  await page.getByRole('button', { name: 'เสร็จสิ้นและส่งไฟล์' }).click();
  await expect(page.getByText('ยืนยันการส่งไฟล์สำเร็จ (ST7)')).toBeVisible();
  const submitted = (await submissions(page)).find(({ examId }) => examId === exam.id)!;
  expect(submitted).toMatchObject({ studentId: after.studentId, questionCompliance: { status: 'complete' }, files: [{ questionNumber: 1 }] });
  const file = submitted.files[0];
  expect(await blobBytes(page, file.uploadId!)).toBe(bytes);
  await page.clock.setFixedTime(new Date(date + 'T13:00:00+07:00'));
  await studentsPage(page);
  const masterEdit = await studentAction(page, '6710123457', 'แก้ไขข้อมูล');
  await masterEdit.getByLabel('ชื่อ', { exact: true }).fill('มาลี');
  await masterEdit.getByRole('button', { name: 'บันทึกการแก้ไข' }).click();
  await expect(masterEdit).toBeHidden();
  expect((await readStored<Student[]>(page, 'securelab_students')).find(({ id }) => id === submitted.studentId)?.fullName).toContain('มาลี');
  await addStudent(page, course.courseCode, '6701011500167');
  await adminRoom(page);
  expect(await roomState(page)).toEqual(physical);
  await page.getByRole('button', { name: new RegExp('^' + station.seatCode + ' ' + device.computerCode) }).click();
  await editor.getByLabel('สถานะ', { exact: true }).selectOption('maintenance');
  await editor.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(editor).toBeHidden();
  const maintained = await roomState(page);
  expect(maintained.computers.find(({ id }) => id === device.id)).toMatchObject({ seatId: station.id, status: 'maintenance' });
  expect(maintained.seats).toEqual(physical.seats);
  expect(maintained.rooms).toEqual(physical.rooms);
  await page.clock.setFixedTime(new Date(date + 'T13:00:00+07:00'));
  await teacherExams(page);
  await page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' }).getByRole('button', { name: 'คลังไฟล์คำตอบ' }).click();
  const summary = page.getByRole('heading', { name: course.courseName, exact: true }).locator('..');
  await expect(summary).toContainText('1 ไฟล์คำตอบที่บันทึกไว้');
  await expect(page.getByText('0 ไฟล์คำตอบที่บันทึกไว้', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/24 ไฟล์คำตอบที่ผ่านการตรวจสอบแล้ว/)).toHaveCount(0);
  await capture(page, 'archive-count.png');
  await summary.getByText('เปิดดูไฟล์', { exact: true }).click();
  await expect(page.getByText(file.fileName, { exact: false }).first()).toBeVisible();
  await expect(page.getByText('ส่งครบตามเงื่อนไข', { exact: true })).toBeVisible();
  await capture(page, 'historical-submission.png');
  await page.reload();
  const historical = (await exams(page)).find(({ id }) => id === exam.id)!;
  expect(historical).toMatchObject({ sectionId: section.id, questionCount: 2, submissionPolicyLocked: true, eligibleStudentIds: ['std_0002'] });
  expect(historical.fileRequirements).toEqual(exam.fileRequirements);
  expect(historical.fileRequirements.questionRequirements).toEqual([
    { questionNumber: 1, fileCount: { mode: 'exact', count: 1 }, allowedExtensions: ['.py'] },
  ]);
  expect((await submissions(page)).find(({ id }) => id === submitted.id)).toEqual(submitted);
  expect(await blobBytes(page, file.uploadId!)).toBe(bytes);
  expect(await assignments(page, exam.id)).toEqual([after]);
});

