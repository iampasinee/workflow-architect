import { expect, test, type Page } from '@playwright/test';
import { initialStudents } from '../src/data/initialData';
import type { ExamSession, Student } from '../src/types';
import { initialAcademicYear } from '../src/utils/academicYear';
import { readStored } from './fixtures';
import { downloadStudentsCsv, studentAction, studentRow, studentsPage } from './studentAcceptanceSupport';

const customCode = '6709900012031';
const customEmail = `s${customCode}@email.kmutnb.ac.th`;
const search = (page: Page) => page.getByRole('textbox', { name: 'ค้นหานักศึกษา' });
const demo = initialStudents.find((student) => student.id === 'std_0001')!;

async function records(page: Page) {
  return readStored<Student[]>(page, 'securelab_students');
}

async function installStudents(page: Page, overwrite: (students: Student[]) => Student[]) {
  await page.goto('/');
  const next = overwrite(await records(page));
  await page.evaluate((data) => localStorage.setItem('securelab_students', JSON.stringify(data)), next);
}

test('AC-01/10/12/17 manual creation, edit/cancel, safe deletion and restart', async ({ page, browser }) => {
  test.setTimeout(60_000);
  await studentsPage(page);
  await page.getByRole('button', { name: 'เพิ่มนักศึกษาใหม่', exact: true }).click();
  const form = page.getByRole('dialog');
  const create = form.getByRole('button', { name: 'บันทึกข้อมูลนักศึกษา' });
  await create.click();
  await expect(form.getByRole('alert')).toContainText('กรุณากรอกข้อมูลประจำตัวให้ครบถ้วน');
  await form.getByLabel(/^รหัสนักศึกษา/).fill(customCode);
  await form.getByLabel('ชื่อ', { exact: true }).fill('มาลี');
  await form.getByLabel('นามสกุล', { exact: true }).fill('ทดสอบ');
  await form.getByLabel('อีเมล', { exact: true }).fill(demo.email);
  await create.click();
  await expect(form.getByRole('alert')).toContainText('อีเมลมหาวิทยาลัย');
  await form.getByLabel('อีเมล', { exact: true }).fill(customEmail);
  await form.getByLabel(/^คณะ/).selectOption('faculty-001');
  await form.getByLabel(/^ภาควิชา/).selectOption('department_it');
  await form.getByLabel(/^สาขาวิชา/).selectOption('program_inet');
  const year = form.getByLabel(/^ปีที่เข้าศึกษา/);
  const group = form.getByLabel(/^กลุ่มเรียน/);
  await year.selectOption('2567');
  await expect(year.locator('option[value="2570"]')).toHaveCount(0);
  await group.selectOption('group_inet_de_ra');
  await year.selectOption('2568');
  await expect(group).toHaveValue('');
  await expect(group.locator('option[value="group_inet_de_ra"]')).toHaveCount(0);
  await year.selectOption('2567');
  await group.selectOption('group_inet_de_ra');
  await create.click();
  const item = (await records(page)).find((student) => student.studentCode === customCode)!;
  expect(item).toMatchObject({ email: customEmail, admissionYear: 2567, classGroupId: 'group_inet_de_ra', majorId: 'program_inet' });
  await expect(studentRow(page, customCode).getByRole('cell').nth(7)).toHaveText('ยังไม่ลงทะเบียน');
  await expect(studentRow(page, customCode).getByRole('cell').nth(8)).toHaveText('ยังไม่ลงทะเบียน');
  await studentsPage(page);
  expect((await records(page)).find((student) => student.id === item.id)).toEqual(item);
  await studentAction(page, customCode, 'แก้ไขข้อมูล');
  await expect(form.getByLabel('อีเมล', { exact: true })).toHaveValue(customEmail);
  await form.getByLabel('ชื่อ', { exact: true }).fill('เปลี่ยนแล้ว');
  await form.getByRole('button', { name: 'ยกเลิก' }).click();
  expect((await records(page)).find((student) => student.id === item.id)).toEqual(item);

  await studentAction(page, customCode, 'แก้ไขข้อมูล');
  await form.getByLabel(/^รหัสนักศึกษา/).fill(demo.studentCode);
  await form.getByLabel('อีเมล', { exact: true }).fill(demo.email);
  await form.getByRole('button', { name: 'บันทึกการแก้ไข' }).click();
  await expect(form.getByRole('alert')).toContainText('มีรหัสนักศึกษาหรืออีเมลนี้ในระบบแล้ว');
  await form.getByLabel(/^รหัสนักศึกษา/).fill(customCode);
  await form.getByLabel('อีเมล', { exact: true }).fill(customEmail);
  await form.getByLabel('ชื่อ', { exact: true }).fill('มาลีแก้ไข');
  await form.getByRole('button', { name: 'บันทึกการแก้ไข' }).click();
  await expect(studentRow(page, customCode)).toContainText('มาลีแก้ไข');
  expect((await records(page)).find((student) => student.id === item.id)).toMatchObject({
    fullName: 'มาลีแก้ไข ทดสอบ', classGroupId: item.classGroupId, isFirstTime: item.isFirstTime,
  });
  const reopened = await page.context().newPage();
  await studentsPage(reopened);
  await expect(studentRow(reopened, customCode)).toContainText('มาลีแก้ไข');
  await reopened.close();

  await studentAction(page, customCode, 'ลบข้อมูล');
  await expect(form).toContainText('มาลีแก้ไข');
  await form.getByRole('button', { name: 'ยกเลิก', exact: true }).click();
  await expect(studentRow(page, customCode)).toBeVisible();
  await studentAction(page, customCode, 'ลบข้อมูล');
  await form.getByRole('button', { name: 'ยืนยัน', exact: true }).click();
  await expect(studentRow(page, customCode)).toHaveCount(0);
  const saved = await page.context().storageState();
  const context = await browser.newContext({ storageState: saved, baseURL: new URL(page.url()).origin });
  try {
    const restarted = await context.newPage();
    await studentsPage(restarted);
    expect((await records(restarted)).some((student) => student.id === item.id)).toBe(false);
  } finally {
    await context.close();
  }
});

test('AC-04/05/06/07/08 search, filter counts and admission-year groups', async ({ page }) => {
  const thai = { ...demo, id: 'qa13-thai', fullName: 'มาลี ทดสอบ', firstName: 'มาลี', lastName: 'ทดสอบ', studentCode: customCode, email: customEmail };
  await installStudents(page, (data) => [thai, ...data]);
  await studentsPage(page);
  const all = await records(page);
  const count = (n: number) => expect(page.getByText(new RegExp('จาก ' + n + ' รายการ$'))).toBeVisible();
  const query = async (key: string) => {
    await search(page).fill(key);
    const matches = all.filter((student) => [student.studentCode, student.fullName, student.email, student.firstName, student.lastName]
      .some((value) => value?.toLowerCase().includes(key.toLowerCase())));
    await count(matches.length);
    expect(await page.getByRole('row').filter({ has: page.getByRole('cell') }).allTextContents()).toHaveLength(Math.min(matches.length, 10) || 1);
  };
  for (const queryText of [customCode, '670990', thai.fullName, 'มาลี', demo.fullName, 'Som', 'ZZ_NO_STUDENT']) await query(queryText);
  await expect(page.getByText('ไม่พบนักศึกษาที่ตรงกับเงื่อนไข')).toBeVisible();
  await search(page).clear();
  await count(all.length);
  const state = page.getByLabel('สถานะบัญชี', { exact: true });
  for (const value of ['active', 'suspended', 'graduated_inactive']) {
    await state.selectOption(value);
    await count(all.filter((student) => student.accountStatus === value).length);
  }
  await state.selectOption('suspended');
  await search(page).fill('มาลี');
  await count(0);
  await search(page).clear();
  await state.selectOption('');
  const signup = page.getByLabel('การลงทะเบียน', { exact: true });
  const face = page.getByLabel('การลงทะเบียนใบหน้า (จำลอง)', { exact: true });
  await signup.selectOption('no');
  await count(all.length - 1);
  await face.selectOption('yes');
  await count(0);
  await signup.selectOption('yes');
  await state.selectOption('active');
  await count(1);
  await face.selectOption('no');
  await count(0);
  await signup.selectOption('');
  await face.selectOption('');
  await state.selectOption('');
  await page.getByRole('button', { name: 'แยกตามปีที่เข้าศึกษา' }).click();
  await expect(page.getByRole('rowheader', { name: /^ปีที่เข้าศึกษา 68/ })).toBeVisible();
  await expect(page.getByRole('rowheader', { name: /^ปีที่เข้าศึกษา 67/ })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('fe013-admission-groups.png') });
  for (const value of [2567, 2568]) {
    await page.getByLabel('ปีที่เข้าศึกษา', { exact: true }).selectOption(String(value));
    const expected = all.filter((student) => student.admissionYear === value);
    await count(expected.length);
    await expect(page.getByRole('rowheader', { name: `ปีที่เข้าศึกษา ${String(value).slice(-2)} · ${expected.length} คน` })).toBeVisible();
    expect(await page.getByRole('row').filter({ has: page.getByRole('button', { name: /การดำเนินการของ/ }) })
      .evaluateAll((rows) => rows.map((entry) => entry.querySelectorAll('td')[4].textContent)))
      .toEqual(expected.slice(0, 10).map(() => String(initialAcademicYear - value + 1)));
  }
  await search(page).fill('มาลี');
  await count(0);
  await page.getByRole('button', { name: 'นักศึกษาทั้งหมด', exact: true }).click();
  await count(1);
  await expect(studentRow(page, customCode)).toBeVisible();
});

test('AC-09 detail dialog exposes independent status for the correct rows', async ({ page }) => {
  await studentsPage(page);
  for (const subject of initialStudents.slice(0, 3)) {
    const dialog = await studentAction(page, subject.studentCode, 'ดูรายละเอียด');
    const registered = subject.id === 'std_0002';
    await expect(dialog).toContainText(subject.studentCode);
    await expect(dialog).toContainText(subject.fullName);
    await expect(dialog).toContainText(subject.email);
    await expect(dialog.getByText('สถานะ', { exact: true }).locator('..')).toContainText(subject.accountStatus === 'suspended' ? 'ถูกระงับ' : 'ปกติ');
    await expect(dialog.getByText('การลงทะเบียน', { exact: true }).locator('..')).toContainText(registered ? 'ลงทะเบียนแล้ว' : 'ยังไม่ลงทะเบียน');
    await expect(dialog.getByText('ใบหน้า', { exact: true }).locator('..')).toContainText(registered ? 'ลงทะเบียนใบหน้าแล้ว (จำลอง)' : 'ยังไม่ลงทะเบียนใบหน้า');
    await page.keyboard.press('Escape');
    await expect(studentRow(page, subject.studentCode).getByRole('button')).toBeFocused();
  }
});

test('AC-11 failed status writes keep the confirmation open and saved state unchanged', async ({ page }) => {
  await studentsPage(page);
  const dialog = await studentAction(page, demo.studentCode, 'ระงับการใช้งาน');
  const before = await records(page);
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'securelab_pending_commit_v1') throw new DOMException('Synthetic quota', 'QuotaExceededError');
      return set.call(this, key, value);
    };
  });
  await dialog.getByRole('button', { name: 'ยืนยัน', exact: true }).click();
  await expect(page.getByText('ยังยืนยันการบันทึกข้อมูลไม่ได้')).toBeVisible();
  await expect(dialog).toBeVisible();
  expect(await records(page)).toEqual(before);
});

test('AC-12 historical individual timing references protect deletion', async ({ page }) => {
  await studentsPage(page);
  const subject = { ...demo, id: 'qa13-timing-only', studentCode: customCode, email: customEmail, majorId: 'prog_002', classGroupId: undefined };
  await installStudents(page, (data) => [subject, ...data]);
  const exams = await readStored<ExamSession[]>(page, 'securelab_exams');
  exams[0].individualAdjustedMinutes = { [subject.id]: 5 };
  await page.evaluate((data) => localStorage.setItem('securelab_exams', JSON.stringify(data)), exams);
  await studentsPage(page);
  await studentAction(page, subject.studentCode, 'ลบข้อมูล');
  await page.getByRole('dialog').getByRole('button', { name: 'ยืนยัน', exact: true }).click();
  await expect(page.getByText('ไม่สามารถลบนักศึกษาได้')).toBeVisible();
  expect((await records(page)).some((student) => student.id === subject.id)).toBe(true);
  expect(await readStored(page, 'securelab_exams')).toEqual(exams);
});

test('AC-14 incompatible Master email and unsupported domain do not enter mock registration', async ({ page }) => {
  await installStudents(page, (data) => data.map((student) => student.id === demo.id ? { ...student, email: customEmail } : student));
  await page.goto('/');
  const before = await records(page);
  const accounts = await readStored(page, 'securelab_mock_auth_users_v1');
  await page.getByRole('button', { name: 'ลงทะเบียน', exact: true }).click();
  for (const email of [demo.email, 'user@gmail.com']) {
    await page.getByLabel('บัญชีทดสอบ').selectOption(email);
    await page.getByRole('button', { name: 'ยืนยันบัญชี Google (จำลอง)' }).click();
    await expect(page.getByRole('alert')).toContainText(email === demo.email ? 'กรุณาติดต่อผู้ดูแลระบบ' : 'ไม่ใช่บัญชีที่รองรับ');
    await expect(page.getByLabel('รหัสผ่าน', { exact: true })).toHaveCount(0);
  }
  expect(await records(page)).toEqual(before);
  expect(await readStored(page, 'securelab_mock_auth_users_v1')).toEqual(accounts);
});

test('AC-16 export downloads filtered UTF-8 data with escaped text and spreadsheet-safe cells', async ({ page }) => {
  const exactName = 'ทดสอบ, "ข้อความ"\nอีกบรรทัด';
  const literalPrefix = '= ข้อความตัวอย่าง';
  const fixture = [
    { ...demo, id: 'qa13-export-one', studentCode: '0001234567890', email: 's0001234567890@email.kmutnb.ac.th', fullName: exactName, firstName: 'CSV13' },
    { ...demo, id: 'qa13-export-two', studentCode: customCode, email: customEmail, fullName: literalPrefix, firstName: 'CSV13' },
  ];
  await installStudents(page, (data) => [...fixture, ...data]);
  await studentsPage(page);
  const unfiltered = await downloadStudentsCsv(page);
  expect(unfiltered.rows).toHaveLength((await records(page)).length);
  expect(new Set(unfiltered.rows.map(([code]) => code)).size).toBe(unfiltered.rows.length);
  await search(page).fill('CSV13');
  const { rows, download } = await downloadStudentsCsv(page);
  expect(rows).toHaveLength(2);
  expect(rows[0]).toEqual([
    fixture[0].studentCode, exactName, fixture[0].email, 'คณะเทคโนโลยีและการจัดการอุตสาหกรรม',
    'ภาควิชาเทคโนโลยีสารสนเทศ', 'สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย', '67', '3', 'INET-DE-RA', 'active',
  ]);
  expect(rows[1][1]).toBe("'" + literalPrefix);
  await download.saveAs(test.info().outputPath('synthetic-student-export.csv'));
});
