import { expect, test, type Page } from '@playwright/test';
import oldAcademic from './fixtures/fe011-academic.json' with { type: 'json' };
import { initialStudents } from '../src/data/initialData';
import type { AcademicState } from '../src/types/academic';
import type { Student } from '../src/types';
import { readStored } from './fixtures';

const registered = initialStudents.find((student) => student.id === 'std_0002')!;
const unregistered = initialStudents.find((student) => student.id === 'std_0001')!;
const suspended = initialStudents.find((student) => student.id === 'std_0003')!;
const storedKeys = ['students', 'teachers', 'courses', 'exams', 'seat_assignments', 'submissions', 'mock_auth_users_v1', 'audit_log'];
const positions = { operational: 6, registration: 7, face: 8 };

async function studentsPage(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
  const nav = page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' });
  await nav.getByRole('button', { name: 'จัดการผู้ใช้งาน', exact: true }).click();
  await nav.getByRole('button', { name: 'นักศึกษา', exact: true }).click();
}

const row = (page: Page, student: Student) => page.getByRole('row').filter({
  has: page.getByRole('cell', { name: student.studentCode, exact: true }),
});
const trigger = (page: Page, student: Student) => row(page, student).getByRole('button', { name: `การดำเนินการของ ${student.studentCode}` });

test('existing schema 6 gets exact Major names without changing stable relationships or stored domain collections', async ({ page }) => {
  await page.goto('/');
  const snapshot = await page.evaluate((keys) => keys.map((key) => localStorage.getItem('securelab_' + key)), storedKeys);
  await page.evaluate((legacy) => {
    localStorage.setItem('securelab_academic_state', JSON.stringify(legacy));
    localStorage.setItem('securelab_academic_schema_version', '6');
  }, oldAcademic);
  await studentsPage(page);
  const canonical = await readStored<AcademicState>(page, 'securelab_academic_state');
  expect(canonical.classGroups).toEqual(oldAcademic.classGroups);
  expect(canonical.majors.map(({ id, code, departmentId }) => [id, code, departmentId])).toEqual([
    ['program_inet', 'INET', 'department_it'], ['program_ine', 'INE', 'department_it'], ['prog_002', 'IT', 'department_it'],
    ['program_iti', 'ITI', 'department_it'], ['program_itt', 'ITT', 'department_it'],
  ]);
  expect(canonical.majors.map(({ code, name }) => [code, name])).toEqual([
    ['INET', 'สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย'],
    ['INE', 'สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย'],
    ['IT', 'สาขาวิชาเทคโนโลยีสารสนเทศ'],
    ['ITI', 'สาขาวิชาเทคโนโลยีสารสนเทศ'],
    ['ITT', 'สาขาวิชาเทคโนโลยีสารสนเทศ'],
  ]);
  expect(await page.evaluate((keys) => keys.map((key) => localStorage.getItem('securelab_' + key)), storedKeys)).toEqual(snapshot);
  expect(await page.evaluate(() => localStorage.getItem('securelab_academic_schema_version'))).toBe('7');
  await studentsPage(page);
  expect(await readStored(page, 'securelab_academic_state')).toEqual(canonical);
  await page.getByRole('button', { name: 'นำเข้ารายชื่อนักศึกษา' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/^คณะ/).selectOption('faculty-001');
  await dialog.getByLabel(/^ภาควิชา/).selectOption('department_it');
  for (const { code, name, id } of canonical.majors) {
    await expect(dialog.getByRole('option', { name: `${code} — ${name}`, exact: true })).toHaveAttribute('value', id);
  }
});

test('Student statuses occupy independent cells and filters continue to work after reload', async ({ page }) => {
  await studentsPage(page);
  for (const label of ['สถานะ', 'การลงทะเบียน', 'การลงทะเบียนใบหน้า']) {
    await expect(page.getByRole('columnheader', { name: label, exact: true })).toBeVisible();
  }
  const cell = (student: Student, index: number) => row(page, student).getByRole('cell').nth(index);
  await expect(cell(registered, positions.operational)).toHaveText('ปกติ');
  await expect(cell(registered, positions.registration)).toHaveText('ลงทะเบียนแล้ว');
  await expect(cell(registered, positions.face)).toHaveText('ลงทะเบียนแล้ว');
  await expect(cell(unregistered, positions.registration)).toHaveText('ยังไม่ลงทะเบียน');
  await expect(cell(unregistered, positions.face)).toHaveText('ยังไม่ลงทะเบียน');
  await expect(cell(suspended, positions.operational)).toHaveText('ถูกระงับ');
  await expect(cell(suspended, positions.registration)).toHaveText('ยังไม่ลงทะเบียน');
  await page.getByLabel('การลงทะเบียน', { exact: true }).selectOption('yes');
  await expect(row(page, registered)).toBeVisible();
  await expect(row(page, unregistered)).toHaveCount(0);
  await page.getByLabel('การลงทะเบียน', { exact: true }).selectOption('');
  await page.getByLabel('การลงทะเบียนใบหน้า (จำลอง)', { exact: true }).selectOption('no');
  await expect(row(page, registered)).toHaveCount(0);
  await expect(row(page, unregistered)).toBeVisible();
  await page.getByLabel('สถานะบัญชี', { exact: true }).selectOption('suspended');
  await expect(row(page, suspended)).toBeVisible();
  await expect(row(page, unregistered)).toHaveCount(0);
  await studentsPage(page);
  await expect(cell(registered, positions.face)).toHaveText('ลงทะเบียนแล้ว');
});

test('row menu supports exclusive opening, keyboard and existing dialogs and guards', async ({ page }) => {
  test.setTimeout(55_000);
  await studentsPage(page);
  const menu = page.getByRole('menu');
  expect(await row(page, registered).getByRole('button').count()).toBe(1);
  const first = trigger(page, registered);
  const second = trigger(page, unregistered);
  await first.click();
  await expect(menu.getByRole('menuitem')).toHaveText(['ดูรายละเอียด', 'แก้ไขข้อมูล', 'ระงับการใช้งาน', 'ลบข้อมูล']);
  await second.click();
  await expect(menu).toHaveCount(1);
  await expect(second).toHaveAttribute('aria-expanded', 'true');
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('heading', { name: 'จัดการข้อมูลนักศึกษา' }).click();
  await expect(menu).toHaveCount(0);
  await first.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: 'ดูรายละเอียด' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(menu.getByRole('menuitem', { name: 'ลบข้อมูล' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(first).toBeFocused();
  await first.press('ArrowDown');
  await page.keyboard.press('Enter');
  let dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(registered.email);
  await page.keyboard.press('Escape');
  await expect(first).toBeFocused();
  await first.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveAccessibleName('แก้ไขข้อมูลนักศึกษา');
  await expect(dialog.getByLabel(/^รหัสนักศึกษา/)).toHaveValue(registered.studentCode);
  await page.keyboard.press('Escape');

  for (const [action, status] of [['ระงับการใช้งาน', 'ถูกระงับ'], ['เปิดใช้งาน', 'ปกติ']]) {
    await first.click();
    await menu.getByRole('menuitem', { name: action }).click();
    dialog = page.getByRole('dialog', { name: 'ยืนยันการเปลี่ยนสถานะบัญชี' });
    await expect(dialog).toContainText(registered.fullName);
    await dialog.getByRole('button', { name: 'ยืนยัน', exact: true }).click();
    await expect(row(page, registered).getByRole('cell').nth(positions.operational)).toHaveText(status);
    await expect(row(page, registered).getByRole('cell').nth(positions.registration)).toHaveText('ลงทะเบียนแล้ว');
  }
  await first.click();
  await menu.getByRole('menuitem', { name: 'ลบข้อมูล' }).click();
  dialog = page.getByRole('dialog', { name: 'ยืนยันการลบนักศึกษา' });
  await expect(dialog).toContainText(registered.fullName);
  await dialog.getByRole('button', { name: 'ยืนยัน', exact: true }).click();
  await expect(page.getByText('ไม่สามารถลบนักศึกษาได้')).toBeVisible();
  expect((await readStored<Student[]>(page, 'securelab_students')).some((student) => student.id === registered.id)).toBe(true);
});

test('row menu fits the viewport and is not clipped by the responsive table', async ({ page }) => {
  test.setTimeout(55_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await studentsPage(page);
  for (const width of [1920, 1440, 1280, 390]) {
    await page.setViewportSize({ width, height: 800 });
    const button = trigger(page, registered);
    await button.scrollIntoViewIfNeeded();
    await button.click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    const bounds = (await menu.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(800);
    expect(await menu.evaluate((element) => {
      const r = element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(r.left + r.width / 2, r.bottom - 8)) &&
        document.documentElement.scrollWidth <= window.innerWidth;
    })).toBe(true);
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
  }
  expect(errors).toEqual([]);
});
