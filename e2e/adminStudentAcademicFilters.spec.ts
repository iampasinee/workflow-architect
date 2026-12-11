import { expect, test, type Page } from '@playwright/test';
import { initialStudents } from '../src/data/initialData';
import { createInitialAcademicState } from '../src/services/academicState';
import { initialMockAuthUsers, mockAuthStorageKey } from '../src/services/authState';
import type { AcademicState } from '../src/types/academic';
import { withoutStudentYear } from '../src/utils/academicYear';
import { readStored } from './fixtures';
import { studentAction, studentRow, studentsPage } from './studentAcceptanceSupport';

const academicKey = 'securelab_academic_state';
const studentsKey = 'securelab_students';
const sameName = 'วิชาทดสอบชื่อร่วม';
const active = { status: 'active' as const, updatedAt: '2026-06-01T00:00:00.000Z' };
const inactive = { ...active, status: 'inactive' as const };
const academic: AcademicState = createInitialAcademicState();
academic.faculties.push(
  { ...active, id: 'filter-faculty-a', code: 'QAA', name: 'คณะทดสอบ A' },
  { ...inactive, id: 'filter-faculty-b', code: 'QAB', name: 'คณะทดสอบย้อนหลัง B' },
);
academic.departments.push(
  { ...active, id: 'filter-dept-a', facultyId: 'filter-faculty-a', code: 'QA1', name: 'ภาควิชาทดสอบ A1' },
  { ...active, id: 'filter-dept-a2', facultyId: 'filter-faculty-a', code: 'QA2', name: 'ภาควิชาทดสอบ A2' },
  { ...inactive, id: 'filter-dept-b', facultyId: 'filter-faculty-b', code: 'QB1', name: 'ภาควิชาย้อนหลัง B1' },
);
academic.majors.push(
  { ...active, id: 'filter-major-a', departmentId: 'filter-dept-a', code: 'QA-IT', name: sameName },
  { ...active, id: 'filter-major-a2', departmentId: 'filter-dept-a2', code: 'QA-INE', name: sameName },
  { ...inactive, id: 'filter-major-b', departmentId: 'filter-dept-b', code: 'QA-INET', name: sameName },
);
academic.classGroups.push(
  { ...active, id: 'filter-group-a67', majorId: 'filter-major-a', admissionYear: 2567, code: 'QA-RA', name: '', sequence: 1 },
  { ...active, id: 'filter-group-a68', majorId: 'filter-major-a', admissionYear: 2568, code: 'QA-RA', name: '', sequence: 1 },
  { ...inactive, id: 'filter-group-b64', majorId: 'filter-major-b', admissionYear: 2564, code: 'QA-ARCHIVE', name: '', sequence: 1 },
);

const [faceOnly, registered, suspended, historical] = [0, 1, 2, 4].map((index) => withoutStudentYear(initialStudents[index]));
const roster = [
  { ...faceOnly, majorId: 'filter-major-a', classGroupId: 'filter-group-a67', admissionYear: 2567 },
  { ...registered, majorId: 'filter-major-a', classGroupId: 'filter-group-a68', admissionYear: 2568 },
  { ...suspended, majorId: 'filter-major-a2', classGroupId: undefined, admissionYear: 2567 },
  { ...historical, majorId: 'filter-major-b', classGroupId: 'filter-group-b64', admissionYear: 2564 },
  ...Array.from({ length: 12 }, (_, index) => {
    const studentCode = String(6789000000000 + index);
    return { ...faceOnly, id: 'filter-extra-' + index, fullName: 'Pagination Test ' + index,
      studentCode, email: 's' + studentCode + '@email.kmutnb.ac.th', majorId: 'filter-major-a2',
      classGroupId: undefined, admissionYear: 2567 };
  }),
];

async function seed(page: Page) {
  await page.clock.setFixedTime(new Date('2027-05-31T16:59:59Z'));
  await page.addInitScript((values) => {
    if (!localStorage.getItem('securelab_academic_schema_version')) localStorage.setItem('securelab_academic_schema_version', '7');
    if (!localStorage.getItem('securelab_academic_mock_students_v1')) localStorage.setItem('securelab_academic_mock_students_v1', 'complete');
    for (const [key, value] of Object.entries(values)) {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
    }
  }, {
    [academicKey]: academic,
    [studentsKey]: roster,
    [mockAuthStorageKey]: initialMockAuthUsers.map((account) => account.subjectId === faceOnly.id
      ? { ...account, registered: false, faceEnrollmentStatus: 'verified_mock' } : account),
  });
  await page.setViewportSize({ width: 1440, height: 950 });
  await studentsPage(page);
}

const field = (page: Page, name: string) => page.getByLabel(name, { exact: true });
const toggle = (page: Page) => page.getByRole('button', { name: /^ตัวกรองข้อมูลการศึกษา/ });
const search = (page: Page) => page.getByRole('textbox', { name: 'ค้นหานักศึกษา', exact: true });
const results = (page: Page, count: number) => expect(page.getByText(`พบ ${count} จาก ${roster.length} รายชื่อ`, { exact: true })).toBeVisible();
const allReset = (page: Page) => page.getByRole('button', { name: 'ล้างตัวกรองทั้งหมด' }).click();
const capture = async (page: Page, name: string) => {
  if (process.env.FE0252_SCREENSHOTS) await page.screenshot({ path: `${process.env.FE0252_SCREENSHOTS}/${name}.png` });
};

test('Admin filters cascade by stable Faculty, Department, Major and Class Group IDs', async ({ page }) => {
  test.setTimeout(60_000);
  await seed(page);
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(field(page, 'คณะ')).toBeHidden();
  await expect.poll(() => search(page).evaluate((input) => {
    const toolbar = input.closest('.grid');
    return new Set([...toolbar!.children].map((child) => Math.round(child.getBoundingClientRect().bottom))).size;
  })).toBe(1);
  await expect(studentRow(page, faceOnly.studentCode).getByRole('cell').nth(2)).toHaveText('QA-IT');
  await capture(page, 'collapsed');
  const detail = await studentAction(page, faceOnly.studentCode, 'ดูรายละเอียด');
  await expect(detail).toContainText(sameName);
  await page.keyboard.press('Escape');
  const edit = await studentAction(page, faceOnly.studentCode, 'แก้ไขข้อมูล');
  await expect(edit.getByRole('combobox', { name: /^สาขาวิชา/ }).locator('option:checked')).toContainText(sameName);
  await page.keyboard.press('Escape');
  await toggle(page).focus();
  await page.keyboard.press('Enter');
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
  const panel = page.getByRole('region', { name: 'ตัวกรองข้อมูลการศึกษา' });
  await expect(panel.getByRole('combobox')).toHaveCount(6);
  const faculty = field(page, 'คณะ'), department = field(page, 'ภาควิชา'), major = field(page, 'สาขาวิชา');
  const admission = field(page, 'ปีที่เข้าศึกษา'), year = field(page, 'ชั้นปี'), group = field(page, 'กลุ่มเรียน');
  await capture(page, 'expanded');
  await expect(major.getByRole('option', { name: new RegExp(sameName) })).toHaveCount(3);
  await group.selectOption('filter-group-a68');
  await results(page, 1);
  await expect(studentRow(page, registered.studentCode)).toBeVisible();
  const repeats = group.getByRole('option', { name: /^QA-RA/ });
  await expect(repeats).toHaveCount(2);
  await expect(repeats.first()).toContainText('67');
  await expect(repeats.last()).toContainText('68');
  await capture(page, 'class-group');
  await faculty.selectOption('filter-faculty-b');
  await expect(group).toHaveValue('');
  await expect(department.locator('option[value^="filter-dept-"]')).toHaveCount(1);
  await expect(major.getByRole('option', { name: new RegExp(sameName) })).toHaveCount(1);
  await expect(studentRow(page, historical.studentCode)).toBeVisible();
  await results(page, 1);
  await department.selectOption('filter-dept-b');
  await major.selectOption('filter-major-b');
  await expect(group.locator('option[value^="filter-group-"]')).toHaveCount(1);
  await capture(page, 'cascading');
  await faculty.selectOption('filter-faculty-a');
  await expect(department).toHaveValue('');
  await expect(major).toHaveValue('');
  await results(page, 15);
  await department.selectOption('filter-dept-a');
  await results(page, 2);
  await major.selectOption('filter-major-a');
  await admission.selectOption('2568');
  await year.selectOption('2');
  await expect(group.locator('option[value^="filter-group-"]')).toHaveCount(1);
  await group.selectOption('filter-group-a68');
  await results(page, 1);
  await capture(page, 'admission-and-year');
  await year.selectOption('3');
  await expect(admission).toHaveValue('');
  await expect(group).toHaveValue('');
  await expect(studentRow(page, faceOnly.studentCode)).toBeVisible();
  await department.selectOption('filter-dept-a2');
  await expect(major).toHaveValue('');
  await expect(group.locator('option[value^="filter-group-"]')).toHaveCount(0);
  await group.selectOption('__unassigned__');
  await results(page, 13);
});

test('Admin intersects search and status with academic filters, preserves collapse state and resets pagination safely', async ({ page }) => {
  test.setTimeout(60_000);
  await seed(page);
  const snapshot = () => Promise.all([studentsKey, academicKey, mockAuthStorageKey, 'securelab_courses', 'securelab_exams',
    'securelab_seat_assignments', 'securelab_submissions', 'securelab_audit_log'].map((key) => readStored(page, key)));
  const initial = await snapshot();
  await page.getByRole('button', { name: 'หน้าถัดไป' }).click();
  await expect(page.getByText('2 / 2', { exact: true })).toBeVisible();
  for (const [query, count] of [['QA-IT', 2], [sameName, 16], ['QA-RA', 2], [faceOnly.email, 1]] as const) {
    await search(page).fill(query);
    await results(page, count);
  }
  await expect(page.getByText('1 / 1', { exact: true })).toBeVisible();
  await search(page).fill('QA-RA');
  await toggle(page).click();
  const status = field(page, 'สถานะบัญชี'), registration = field(page, 'การลงทะเบียน'), face = field(page, 'การลงทะเบียนใบหน้า (จำลอง)');
  await field(page, 'สาขาวิชา').selectOption('filter-major-a');
  await status.selectOption('active');
  await registration.selectOption('no');
  await face.selectOption('yes');
  await results(page, 1);
  await expect(studentRow(page, faceOnly.studentCode).getByRole('cell').nth(7)).toHaveText('ยังไม่ลงทะเบียน');
  await expect(studentRow(page, faceOnly.studentCode).getByRole('cell').nth(8)).toHaveText('ลงทะเบียนแล้ว');
  await capture(page, 'combined');
  await toggle(page).click();
  await expect(toggle(page)).toHaveText('ตัวกรองข้อมูลการศึกษา (1)');
  await expect(field(page, 'สาขาวิชา')).toBeHidden();
  await results(page, 1);
  await capture(page, 'collapsed-active');
  await toggle(page).click();
  await expect(field(page, 'สาขาวิชา')).toHaveValue('filter-major-a');
  await page.getByRole('button', { name: 'ล้างตัวกรองข้อมูลการศึกษา' }).click();
  await expect(search(page)).toHaveValue('QA-RA');
  await expect(status).toHaveValue('active');
  await expect(registration).toHaveValue('no');
  await expect(face).toHaveValue('yes');
  await face.selectOption('no');
  await results(page, 0);
  await expect(page.getByText('ไม่พบนักศึกษาที่ตรงกับเงื่อนไข')).toBeVisible();
  await capture(page, 'empty');
  await allReset(page);
  await results(page, 16);
  await page.setViewportSize({ width: 390, height: 844 });
  await toggle(page).focus();
  await page.keyboard.press('Space');
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Space');
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
  await field(page, 'คณะ').focus();
  await page.keyboard.press('Tab');
  await expect(field(page, 'ภาควิชา')).toBeFocused();
  await expect.poll(() => page.getByRole('main').evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await capture(page, 'responsive-390');
  expect(await snapshot()).toEqual(initial);
  await page.setViewportSize({ width: 1440, height: 950 });
  await studentsPage(page);
  await results(page, 16);
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('button', { name: 'นำเข้ารายชื่อนักศึกษา', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await capture(page, 'existing-import');
});

test('Admin Year Level advances at June rollover while persisted Admission Year stays fixed', async ({ page }) => {
  await seed(page);
  const before = await readStored(page, studentsKey);
  const history = studentRow(page, historical.studentCode).getByRole('cell');
  await expect(history.nth(3)).toHaveText('64');
  await expect(history.nth(4)).toHaveText('6');
  await toggle(page).click();
  await field(page, 'ปีที่เข้าศึกษา').selectOption('2564');
  await field(page, 'ชั้นปี').selectOption('6');
  await results(page, 1);
  await page.clock.setFixedTime(new Date('2027-05-31T17:00:00Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(history.nth(4)).toHaveText('7');
  await expect(history.nth(3)).toHaveText('64');
  await expect(field(page, 'ปีที่เข้าศึกษา')).toHaveValue('2564');
  await expect(field(page, 'ชั้นปี')).toHaveValue('');
  await field(page, 'ชั้นปี').selectOption('7');
  await results(page, 1);
  expect(await readStored(page, studentsKey)).toEqual(before);
});
