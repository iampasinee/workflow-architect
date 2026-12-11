import { expect, test, type Page } from '@playwright/test';
import { openExamSeating } from './crossRoleClosureSupport';
import type { RoomState } from '../src/types/rooms';
import { readStored, installFixture } from './fixtures';
import type { ExamSession, SeatAssignment } from '../src/types';

const storeKey = 'securelab_room_state';
const lab = 'B4-08';

async function openRoom(page: Page, code = lab) {
  await page.goto('/');
  await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
  const mobileNav = page.getByRole('button', { name: 'เปิดเมนูผู้ดูแลระบบ' });
  if (await mobileNav.isVisible()) await mobileNav.click();
  await page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' }).getByRole('button', { name: 'ห้องสอบและเครื่องคอมพิวเตอร์' }).click();
  const table = page.getByRole('row').filter({ hasText: code });
  await table.getByRole('button', { name: 'จัดการห้องสอบ' }).click();
}

const checkStat = async (page: Page, label: string, count: number) => {
  const stats = page.getByLabel('สรุปผังและความจุ');
  await expect(stats.locator('div').filter({ has: page.getByText(label, { exact: true }) }).locator('dd')).toHaveText(String(count));
};

const saveLayout = (page: Page) => page.getByRole('button', { name: 'บันทึกผัง', exact: true }).click();
const confirmLayout = (page: Page) => page.getByRole('button', { name: 'ยืนยันบันทึกผัง', exact: true }).click();

test('irregular layout persists, preserves identities and feeds Teacher room capacity', async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 960 });
  await installFixture(page);
  await openRoom(page);
  const before = await readStored<RoomState>(page, storeKey);
  const id = before.rooms.find(({ physicalRoomId }) => physicalRoomId === before.physicalRooms.find(({ roomCode }) => roomCode === lab)?.id)!.id;
  await page.getByRole('button', { name: 'แก้ไขผัง' }).click();
  await page.getByLabel('จำนวนแถว').fill('6');
  await page.getByLabel('จำนวนคอลัมน์').fill('9');
  await page.getByRole('button', { name: 'A09 ไม่มีเครื่อง', exact: true }).press('Enter');
  await page.getByRole('button', { name: 'กำหนดเป็นพื้นที่ว่าง' }).click();
  await page.getByRole('button', { name: 'C09 ไม่มีเครื่อง', exact: true }).click();
  await page.getByRole('button', { name: 'กำหนดเป็นพื้นที่ว่าง' }).click();
  await page.screenshot({ path: info.outputPath('room-editor.png') });
  await saveLayout(page);
  await checkStat(page, 'ตำแหน่งในผัง', 54);
  await checkStat(page, 'ที่นั่งจริง', 52);
  await checkStat(page, 'ที่นั่งไม่มีเครื่อง', 12);
  await checkStat(page, 'พื้นที่ว่าง / ทางเดิน', 2);
  await checkStat(page, 'ความจุสอบพร้อมจัดสรร', 40);
  const expanded = await readStored<RoomState>(page, storeKey);
  expect(expanded.computers).toEqual(before.computers);
  expect(expanded.seats.filter(({ id }) => before.seats.some((seat) => seat.id === id))).toEqual(before.seats);
  expect(expanded.rooms.filter((room) => room.id !== id)).toEqual(before.rooms.filter((room) => room.id !== id));

  await page.getByRole('button', { name: 'แก้ไขผัง' }).click();
  await page.getByLabel('จำนวนแถว').fill('4');
  await saveLayout(page);
  await confirmLayout(page);
  const rejection = page.getByRole('alert').filter({ hasText: /E01.*PC-B4-08-E01/ });
  await expect(rejection).toBeVisible();
  await rejection.screenshot({ path: info.outputPath('room-shrink-rejected.png') });
  expect(await readStored(page, storeKey)).toEqual(expanded);
  await page.getByLabel('จำนวนแถว').fill('5');
  await saveLayout(page);
  await confirmLayout(page);
  await checkStat(page, 'ตำแหน่งในผัง', 45);

  await page.getByRole('button', { name: 'E09 ไม่มีเครื่อง', exact: true }).click();
  const editor = page.getByRole('dialog');
  await editor.getByLabel('หมายเลขเครื่อง').fill('E2E-B4-08-E09');
  await editor.getByLabel('Serial Number').fill('E2E-ROOM-018');
  await editor.getByLabel('IP Address').fill('10.78.12.14');
  await editor.getByLabel('MAC Address').fill('02:66:78:00:00:14');
  await editor.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await checkStat(page, 'ความจุสอบพร้อมจัดสรร', 41);
  await page.getByRole('button', { name: /E09 E2E-B4-08-E09/ }).click();
  await editor.getByLabel('สถานะ', { exact: true }).selectOption('maintenance');
  await editor.screenshot({ path: info.outputPath('room-device-status.png') });
  await editor.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await checkStat(page, 'เครื่องบำรุงรักษา', 1);
  await checkStat(page, 'ความจุสอบพร้อมจัดสรร', 40);
  await page.screenshot({ path: info.outputPath('room-irregular-capacity.png') });

  await page.setViewportSize({ width: 390, height: 900 });
  await openRoom(page);
  await expect(page.getByRole('button', { name: /E09 E2E-B4-08-E09 บำรุงรักษา/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'A09 พื้นที่ว่าง / ทางเดิน' })).toHaveCount(1);
  const grid = page.getByLabel('เลื่อนผังที่นั่ง');
  expect(await grid.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('room-mobile.png') });

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');
  await page.getByRole('button', { name: /อาจารย์คุมสอบ/ }).click();
  await page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' }).getByRole('button', { name: 'จัดการสอบ' }).click();
  await page.clock.setFixedTime(new Date('2026-01-15T05:00:00Z'));
  await page.getByRole('button', { name: 'สร้างการสอบ' }).first().click();
  await page.getByLabel('รายวิชา *').selectOption('crs_0001');
  await page.getByLabel('Section *').selectOption('fixture-section-period-2');
  await page.getByRole('button', { name: 'ถัดไป', exact: true }).click();
  await page.getByRole('button', { name: 'ถัดไป', exact: true }).click();
  await page.getByLabel('วันที่สอบ *').fill('2030-01-15');
  await page.getByLabel('ห้องสอบ *').selectOption({ label: (await page.getByRole('option', { name: /B4-08 — พร้อมสอบ/ }).textContent())!.trim() });
  await expect(page.getByText(/พร้อมสอบ 40 เครื่อง · ผู้เข้าสอบ/)).toBeVisible();
  await page.screenshot({ path: info.outputPath('room-teacher-capacity.png') });
});

test('room journal recovers a failed resize without displaying a successful write', async ({ page }) => {
  await openRoom(page);
  await page.getByRole('button', { name: 'แก้ไขผัง' }).click();
  await page.getByLabel('จำนวนคอลัมน์').fill('9');
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'securelab_room_state') throw new DOMException('test quota', 'QuotaExceededError');
      return set.call(this, key, value);
    };
  });
  await saveLayout(page);
  await expect(page.getByRole('alert')).toContainText('ยังยืนยันการบันทึกผังห้องและเครื่องไม่ได้');
  expect(await page.evaluate(() => Boolean(localStorage.getItem('securelab_pending_commit_v1')))).toBe(true);
  await openRoom(page);
  await checkStat(page, 'จำนวนคอลัมน์', 9);
  await checkStat(page, 'เครื่องทั้งหมด', 40);
  expect(await page.evaluate(() => localStorage.getItem('securelab_pending_commit_v1'))).toBeNull();
});

test('Admin maintenance flags an assigned station and Teacher reviews and moves the Student', async ({ page }, info) => {
  test.setTimeout(60_000);
  const fixture = await installFixture(page);
  await page.clock.setFixedTime(new Date('2026-01-15T05:00:00Z'));
  await page.goto('/');
  const exam = { ...fixture.exams[0], examName: 'E2E_SHARED_READINESS', examDate: '2031-01-01', status: 'upcoming' };
  await page.evaluate((exam) => localStorage.setItem('securelab_exams', JSON.stringify([exam])), exam);
  await openRoom(page, 'B4-01A');
  const rooms = await readStored<RoomState>(page, storeKey);
  const assignments = await readStored<SeatAssignment[]>(page, 'securelab_seat_assignments');
  const assignment = assignments.find((item) => item.examId === exam.id && item.studentId === 'std_0001')!;
  const seat = rooms.seats.find((item) => item.roomId === exam.roomId && item.examSeatNo === assignment.seatNo)!;
  const device = rooms.computers.find(({ seatId }) => seatId === seat.id)!;
  await page.getByRole('button', { name: new RegExp('^' + seat.seatCode + ' ' + device.computerCode) }).click();
  const editor = page.getByRole('dialog');
  await editor.getByLabel('สถานะ', { exact: true }).selectOption('maintenance');
  await editor.getByRole('button', { name: 'บันทึก', exact: true }).click();
  const changedRooms = await readStored<RoomState>(page, storeKey);
  expect(changedRooms.computers.find(({ id }) => id === device.id)).toMatchObject({ status: 'maintenance', seatId: seat.id });
  expect(await readStored(page, 'securelab_seat_assignments')).toEqual(assignments);
  await page.goto('/');
  await page.getByRole('button', { name: /อาจารย์คุมสอบ/ }).click();
  await openExamSeating(page, exam.id);
  await expect(page.getByText('ที่นั่งที่จัดแล้วแต่เครื่องไม่พร้อม: ' + assignment.seatNo)).toBeVisible();
  await page.screenshot({ path: info.outputPath('assigned-computer-maintenance.png') });
  await page.getByText(assignment.seatNo, { exact: true }).first().click();
  const destination = page.getByLabel('เครื่องปลายทาง');
  await destination.selectOption({ index: 1 });
  const target = await destination.inputValue();
  await page.getByLabel('เหตุผลที่ย้าย').fill('เครื่องเดิมอยู่ระหว่างบำรุงรักษา');
  await page.getByRole('button', { name: 'ยืนยันย้ายเครื่อง' }).click();
  expect((await readStored<SeatAssignment[]>(page, 'securelab_seat_assignments')).find((item) => item.examId === exam.id && item.studentId === assignment.studentId)?.seatNo).toBe(target);
  expect(await readStored<RoomState>(page, storeKey)).toEqual(changedRooms);
  expect((await readStored<ExamSession[]>(page, 'securelab_exams'))[0].layout).toEqual(exam.layout);
});
