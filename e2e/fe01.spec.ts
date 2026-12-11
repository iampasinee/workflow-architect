import { configureOneCohort, createOneSection, openingDialog } from './teachingAssignmentSupport';
import { expect, test, type Page } from '@playwright/test';
import { initialStudents } from '../src/data/initialData';
import type { Course, Student } from '../src/types';
import type { AcademicState } from '../src/types/academic';
import type { MockAuthUser } from '../src/types/auth';
import { rosterHeader } from '../src/services/rosterImport';
import { readStored } from './fixtures';
import { studentLogin, studentStatus, studentsPage } from './studentAcceptanceSupport';

const code = '6700000099001';
const email = `s${code}@email.kmutnb.ac.th`;
const name = 'สมใจ ทดสอบ';
const existing = initialStudents.find((student) => student.id === 'std_0002')!;

const csv = (lines: string[]) => ({
  name: 'synthetic-roster.csv',
  mimeType: 'text/csv',
  buffer: Buffer.from('\uFEFF' + [rosterHeader.join(','), ...lines].join('\n')),
});

async function admin(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
  return page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' });
}

async function openImport(page: Page) {
  await page.getByRole('button', { name: 'นำเข้ารายชื่อนักศึกษา' }).click();
  const dialog = page.getByRole('dialog', { name: 'นำเข้านักศึกษาใหม่' });
  await dialog.getByLabel(/^คณะ/).selectOption('faculty-001');
  await dialog.getByLabel(/^ภาควิชา/).selectOption('department_it');
  await dialog.getByLabel(/^สาขาวิชา/).selectOption('program_inet');
  await dialog.getByLabel('ปีที่เข้าศึกษา', { exact: true }).selectOption('2567');
  return dialog;
}

test('CSV import skips matched registered and duplicate rows, then registers, suspends, reactivates', async ({ page, browser }) => {
  test.setTimeout(90_000);
  await studentsPage(page);
  const before = await readStored<Student[]>(page, 'securelab_students');
  const accountsBefore = await readStored<MockAuthUser[]>(page, 'securelab_mock_auth_users_v1');
  const registeredBefore = accountsBefore.find((account) => account.subjectId === existing.id);
  const file = csv([
    `1,${existing.studentCode},${existing.email.toUpperCase()},${existing.fullName}`,
    `2,67-000000-9900-1,${email},${name}`,
    `3,${code},${email},${name}`,
  ]);
  const dialog = await openImport(page);
  await dialog.getByLabel('กลุ่มเรียน', { exact: true }).selectOption('group_inet_de_ra');
  await dialog.getByLabel('เลือกไฟล์นำเข้านักศึกษา').setInputFiles(file);
  await expect(dialog.getByRole('row').filter({ hasText: existing.studentCode })).toContainText('มีข้อมูลตรงกันในระบบ');
  await expect(dialog.getByRole('row').filter({ hasText: 'แถวซ้ำในไฟล์' })).toHaveCount(1);
  await dialog.getByRole('button', { name: 'ยืนยันเพิ่มนักศึกษา 1 คน' }).click();
  await expect(page.getByText('เพิ่ม 1 คน · ข้าม 2 แถว')).toBeVisible();
  const created = (await readStored<Student[]>(page, 'securelab_students')).find((student) => student.studentCode === code)!;
  expect(created).toMatchObject({ studentCode: code, majorId: 'program_inet', classGroupId: 'group_inet_de_ra', email, admissionYear: 2567 });
  expect((await readStored<Student[]>(page, 'securelab_students')).slice(1)).toEqual(before);
  expect((await readStored<MockAuthUser[]>(page, 'securelab_mock_auth_users_v1')).find((account) => account.subjectId === existing.id)).toEqual(registeredBefore);

  await studentsPage(page);
  const importedRow = page.getByRole('row').filter({ hasText: code });
  await expect(importedRow).toContainText(name);
  await expect(importedRow.getByRole('cell').nth(7)).toHaveText('ยังไม่ลงทะเบียน');
  await expect(importedRow.getByRole('cell').nth(8)).toHaveText('ยังไม่ลงทะเบียน');
  await page.screenshot({ path: test.info().outputPath('fe013-imported.png') });
  const inactive = before.find((student) => student.accountStatus !== 'active' && student.majorId === 'program_inet' && student.admissionYear === 2567)!;
  expect(inactive).toBeTruthy();
  const repeat = await openImport(page);
  await repeat.getByLabel('เลือกไฟล์นำเข้านักศึกษา').setInputFiles({
    ...file, buffer: Buffer.concat([file.buffer, Buffer.from(`\n4,${inactive.studentCode},${inactive.email},${inactive.fullName}`)]),
  });
  await repeat.getByRole('button', { name: 'ยืนยันผลตรวจรายชื่อ' }).click();
  await expect(page.getByText('เพิ่ม 0 คน · ข้าม 4 แถว')).toBeVisible();
  expect((await readStored<Student[]>(page, 'securelab_students')).slice(1)).toEqual(before);

  await page.goto('/');
  await page.getByRole('button', { name: 'ลงทะเบียน', exact: true }).click();
  await page.getByLabel('บัญชีทดสอบ').selectOption(email);
  await page.getByRole('button', { name: 'ยืนยันบัญชี Google (จำลอง)' }).click();
  await page.getByLabel('รหัสผ่าน', { exact: true }).fill('SyntheticTest123');
  await page.getByLabel('ยืนยันรหัสผ่าน', { exact: true }).fill('SyntheticTest123');
  await page.getByRole('button', { name: 'ดำเนินการต่อ' }).click();
  await expect(page.getByLabel('รหัสนักศึกษา')).toHaveValue(code);
  await expect(page.getByLabel('สาขาวิชา', { exact: true })).toHaveAttribute('readonly', '');
  await expect(page.getByLabel('กลุ่มเรียน', { exact: true })).toHaveValue('INET-DE-RA');
  await page.getByRole('button', { name: 'ดำเนินการต่อ' }).click();
  await expect(page.getByRole('button', { name: 'ดำเนินการต่อ' })).toBeDisabled();
  await page.getByRole('button', { name: 'เริ่มสแกน', exact: true }).click();
  await expect(page.getByText('ลงทะเบียนใบหน้าแบบจำลองสำเร็จ')).toBeVisible({ timeout: 12_000 });
  await page.getByRole('button', { name: 'ดำเนินการต่อ' }).click();
  await page.getByRole('button', { name: 'ยืนยันการลงทะเบียน', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'ลงทะเบียนสำเร็จ' })).toBeVisible();
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
  await page.getByLabel('รหัสผ่าน SecureLab').fill('SyntheticTest123');
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
  await expect(page.getByText('เข้าสู่ระบบ Mockup สำเร็จ')).toBeVisible();

  await studentsPage(page);
  await page.getByLabel('การลงทะเบียน', { exact: true }).selectOption('yes');
  await page.getByLabel('การลงทะเบียนใบหน้า (จำลอง)', { exact: true }).selectOption('yes');
  await expect(importedRow.getByRole('cell').nth(6)).toHaveText('ปกติ');
  await expect(importedRow.getByRole('cell').nth(7)).toHaveText('ลงทะเบียนแล้ว');
  await expect(importedRow.getByRole('cell').nth(8)).toHaveText('ลงทะเบียนแล้ว');
  const verifiedCount = accountsBefore.filter((account) => account.role === 'student' && account.registered && account.faceEnrollmentStatus === 'verified_mock').length + 1;
  for (const [label, count] of [['นักศึกษาทั้งหมด', before.length + 1], ['ลงทะเบียนแล้ว', verifiedCount], ['ลงทะเบียนใบหน้าแล้ว (จำลอง)', verifiedCount]]) {
    await expect(page.locator('span').filter({ hasText: new RegExp('^' + String(label).replace(/[()]/g, '\\$&') + '$') })
      .locator('../..').locator('strong')).toHaveText(String(count));
  }
  expect((await readStored<Student[]>(page, 'securelab_students')).filter((student) => student.studentCode === code)).toEqual([created]);
  const accounts = () => readStored<MockAuthUser[]>(page, 'securelab_mock_auth_users_v1');
  const linked = (await accounts()).filter((account) => account.subjectId === created.id);
  expect(linked).toHaveLength(1);
  expect(linked[0]).toMatchObject({ email, registered: true, faceEnrollmentStatus: 'verified_mock' });
  await page.screenshot({ path: test.info().outputPath('fe013-registered.png') });
  await studentStatus(page, created, 'ระงับการใช้งาน', false);
  await expect(importedRow.getByRole('cell').nth(6)).toHaveText('ปกติ');
  await studentStatus(page, created, 'ระงับการใช้งาน');
  await page.getByLabel('สถานะบัญชี', { exact: true }).selectOption('suspended');
  await expect(importedRow.getByRole('cell').nth(6)).toHaveText('ถูกระงับ');
  await expect(importedRow.getByRole('cell').nth(8)).toHaveText('ลงทะเบียนแล้ว');
  await page.screenshot({ path: test.info().outputPath('fe013-suspended.png') });
  await studentLogin(page, email, 'SyntheticTest123');
  await expect(page.getByRole('alert')).toContainText('บัญชีนักศึกษาไม่พร้อมเข้าใช้งาน');
  await studentsPage(page);
  await expect(importedRow.getByRole('cell').nth(6)).toHaveText('ถูกระงับ');
  await studentStatus(page, created, 'เปิดใช้งาน');
  await studentLogin(page, email, 'SyntheticTest123');
  await expect(page.getByText('เข้าสู่ระบบ Mockup สำเร็จ')).toBeVisible();
  await studentsPage(page);
  await expect(importedRow.getByRole('cell').nth(6)).toHaveText('ปกติ');
  await expect(importedRow.getByRole('cell').nth(7)).toHaveText('ลงทะเบียนแล้ว');
  await expect(importedRow.getByRole('cell').nth(8)).toHaveText('ลงทะเบียนแล้ว');
  await page.getByRole('textbox', { name: 'ค้นหานักศึกษา' }).fill(code);
  await expect(importedRow).toHaveCount(1);
  await expect(importedRow.getByRole('cell').nth(1)).toContainText(name);
  await expect(importedRow.getByRole('cell').nth(1)).toContainText(email);
  await expect(importedRow.getByRole('cell').nth(2)).toHaveText('INET');
  await expect(importedRow.getByRole('cell').nth(3)).toHaveText('67');
  await expect(importedRow.getByRole('cell').nth(4)).toHaveText('3');
  await expect(importedRow.getByRole('cell').nth(5)).toHaveText('INET-DE-RA');
  await expect(page.getByRole('button', { name: 'ส่งออก CSV', exact: true })).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('fe013-reactivated.png') });
  expect((await readStored<Student[]>(page, 'securelab_students')).filter((student) => student.studentCode === code)).toEqual([created]);
  expect((await accounts()).filter((account) => account.subjectId === created.id)).toEqual(linked);
  const restarted = await browser.newContext({ storageState: await page.context().storageState(), baseURL: new URL(page.url()).origin });
  try {
    const nextPage = await restarted.newPage();
    await studentsPage(nextPage);
    const restored = nextPage.getByRole('row').filter({ hasText: code });
    await expect(restored.getByRole('cell').nth(6)).toHaveText('ปกติ');
    await expect(restored.getByRole('cell').nth(7)).toHaveText('ลงทะเบียนแล้ว');
    await expect(restored.getByRole('cell').nth(8)).toHaveText('ลงทะเบียนแล้ว');
  } finally {
    await restarted.close();
  }
  await page.goto('/');
  await page.getByRole('button', { name: 'ลงทะเบียน', exact: true }).click();
  await page.getByLabel('บัญชีทดสอบ').selectOption(email);
  await page.getByRole('button', { name: 'ยืนยันบัญชี Google (จำลอง)' }).click();
  await expect(page.getByRole('alert')).toContainText('ลงทะเบียนในระบบแล้ว');
});

for (const extension of ['xlsx', 'pdf']) {
  test(`Admin imports the actual synthetic ${extension} roster, reloads and skips repeat`, async ({ page }) => {
    test.setTimeout(55_000);
    await studentsPage(page);
    const dialog = await openImport(page);
    await dialog.getByLabel('เลือกไฟล์นำเข้านักศึกษา').setInputFiles(`e2e/fixtures/roster.${extension}`);
    await expect(dialog.getByRole('row').filter({ hasText: '6700000000001' })).toContainText('พร้อมเพิ่ม', { timeout: 18_000 });
    await expect(dialog.getByRole('row').filter({ hasText: '6700000000001' })).toContainText('Demo Student');
    await dialog.getByRole('button', { name: 'ยืนยันเพิ่มนักศึกษา 1 คน' }).click();
    await studentsPage(page);
    await expect(page.getByRole('row').filter({ hasText: '6700000000001' })).toHaveCount(1);
    await expect(page.getByRole('row').filter({ hasText: '6700000000001' }).getByRole('cell').nth(7)).toHaveText('ยังไม่ลงทะเบียน');
    await expect(page.getByRole('row').filter({ hasText: '6700000000001' }).getByRole('cell').nth(8)).toHaveText('ยังไม่ลงทะเบียน');
    const repeat = await openImport(page);
    await repeat.getByLabel('เลือกไฟล์นำเข้านักศึกษา').setInputFiles(`e2e/fixtures/roster.${extension}`);
    await expect(repeat.getByRole('row').filter({ hasText: '6700000000001' })).toContainText('มีข้อมูลตรงกันในระบบ', { timeout: 18_000 });
    await repeat.getByRole('button', { name: 'ยืนยันผลตรวจรายชื่อ' }).click();
    await expect(page.getByText('เพิ่ม 0 คน · ข้าม 1 แถว')).toBeVisible();
  });
}

test('import rejects conflicting, invalid and unreadable rows and reports journal write failure without creating a Student', async ({ page }) => {
  test.setTimeout(45_000);
  await studentsPage(page);
  const before = await readStored<Student[]>(page, 'securelab_students');
  const dialog = await openImport(page);
  const file = dialog.getByLabel('เลือกไฟล์นำเข้านักศึกษา');
  await file.setInputFiles(csv([`1,${code},${email},${name}`]));
  await dialog.getByLabel('ปีที่เข้าศึกษา', { exact: true }).selectOption('2568');
  await expect(dialog.getByRole('row').filter({ hasText: code })).toContainText('ปีที่เข้าศึกษาไม่ตรง');
  await dialog.getByLabel('ปีที่เข้าศึกษา', { exact: true }).selectOption('');
  await expect(dialog.getByRole('button', { name: 'ยืนยันผลตรวจรายชื่อ' })).toBeDisabled();
  await dialog.getByLabel('ปีที่เข้าศึกษา', { exact: true }).selectOption('2567');
  await file.setInputFiles(csv([`1,${code},${email},${name}`, `2,${code},${email},ชื่อ ไม่ตรง`]));
  await expect(dialog.getByRole('alert')).toContainText('ต้องแก้ไข 2 แถว');
  await file.setInputFiles(csv([`1,${code},${email},${name}`, `2,6700000099002,${email},${name}`, '3,x,invalid,']));
  await expect(dialog.getByRole('alert')).toContainText('ต้องแก้ไข 3 แถว');
  await expect(dialog.getByRole('button', { name: 'ยืนยันผลตรวจรายชื่อ' })).toBeDisabled();
  for (const extension of ['xlsx', 'pdf', 'txt']) {
    await file.setInputFiles({ name: `broken.${extension}`, mimeType: 'application/octet-stream', buffer: Buffer.from('unreadable') });
    await expect(dialog.getByRole('alert')).toContainText(extension === 'txt' ? 'รองรับ CSV' : 'อ่านไฟล์');
  }
  await file.setInputFiles({ name: 'too-large.csv', mimeType: 'text/csv', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
  await expect(dialog.getByRole('alert')).toContainText('ไม่เกิน 10 MB');
  await file.setInputFiles(csv([`1,${code},${email},${name}`]));
  await expect(dialog.getByRole('button', { name: 'ยืนยันเพิ่มนักศึกษา 1 คน' })).toBeEnabled();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'securelab_pending_commit_v1') throw new DOMException('synthetic quota', 'QuotaExceededError');
      return original.call(this, key, value);
    };
  });
  await dialog.getByRole('button', { name: 'ยืนยันเพิ่มนักศึกษา 1 คน' }).click();
  await expect(dialog.getByRole('alert')).toContainText('ยังยืนยันการบันทึกรายชื่อไม่ได้');
  expect(await readStored<Student[]>(page, 'securelab_students')).toEqual(before);
  await studentsPage(page);
  await expect(page.getByRole('row').filter({ hasText: code })).toHaveCount(0);
});

test('registration denies unknown and inactive Students before collecting a password', async ({ page }) => {
  const inactive = initialStudents.find((student) => student.accountStatus !== 'active')!;
  await page.goto('/');
  await page.getByRole('button', { name: 'ลงทะเบียน', exact: true }).click();
  for (const candidate of ['s6709999999999@email.kmutnb.ac.th', inactive.email]) {
    await page.getByLabel('บัญชีทดสอบ').selectOption(candidate);
    await page.getByRole('button', { name: 'ยืนยันบัญชี Google (จำลอง)' }).click();
    await expect(page.getByRole('alert')).toContainText('กรุณาติดต่อผู้ดูแลระบบ');
    await expect(page.getByLabel('รหัสผ่าน', { exact: true })).toHaveCount(0);
  }
});

test('academic seed renders the approved hierarchy and Admin can add another Faculty', async ({ page }) => {
  const nav = await admin(page);
  await nav.getByRole('button', { name: 'จัดการคณะและกลุ่มเรียน' }).click();
  const academic = await readStored<AcademicState>(page, 'securelab_academic_state');
  expect(academic.faculties).toHaveLength(1);
  expect(academic.departments.map(({ code }) => code)).toEqual(['IT']);
  await page.getByRole('tab', { name: /^สาขาวิชา/ }).click();
  await expect(page.getByRole('row')).toHaveCount(6);
  await expect(page.getByRole('cell', { name: 'สาขาวิชาเทคโนโลยีสารสนเทศ', exact: true })).toHaveCount(3);
  await expect(page.getByRole('cell', { name: 'สาขาวิชาวิศวกรรมสารสนเทศและเครือข่าย', exact: true })).toHaveCount(2);
  await page.getByRole('tab', { name: /^คณะ/ }).click();
  await page.getByRole('button', { name: 'เพิ่มคณะ', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/รหัส/).fill('DEMO');
  await dialog.getByLabel(/ชื่อ/).fill('คณะทดสอบ FE-01');
  await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: 'คณะทดสอบ FE-01' })).toBeVisible();
});

test('catalog, derived offering, Section, term filters and Teacher projection work together', async ({ page }) => {
  test.setTimeout(55_000);
  const nav = await admin(page);
  await nav.getByRole('button', { name: 'จัดการรายวิชาและตอนเรียน' }).click();
  await page.getByRole('button', { name: 'เพิ่มรายวิชา', exact: true }).first().click();
  const catalog = page.getByRole('dialog', { name: 'เพิ่มรายวิชาใหม่' });
  await catalog.getByLabel(/รหัสวิชา/).fill('FE01TEST');
  await catalog.getByLabel(/ชื่อวิชา/).fill('รายวิชาสังเคราะห์');
  await catalog.getByRole('button', { name: 'บันทึกรายวิชา' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'FE01TEST' })).toBeVisible();
  const master = (await readStored<Course[]>(page, 'securelab_courses')).find((course) => course.courseCode === 'FE01TEST')!;
  expect(master.sections).toEqual([]);
  await page.getByRole('tab', { name: 'รายวิชาที่เปิดสอน' }).click();
  await page.getByLabel('ปีการศึกษา', { exact: true }).selectOption('2568');
  await page.getByLabel('ภาคการศึกษา', { exact: true }).selectOption('summer');
  await expect(page.getByRole('button', { name: 'เพิ่มแผนเปิดสอน' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'รายวิชาทั้งหมด' }).click();
  await page.getByRole('row').filter({ hasText: 'FE01TEST' }).getByRole('button', { name: 'เปิดตอนเรียน', exact: true }).click();
  const editor = openingDialog(page);
  await editor.getByLabel('ปีการศึกษา').selectOption('2568');
  await editor.getByLabel('ภาคการศึกษา').selectOption('summer');
  await createOneSection(editor);
  await page.getByRole('tab', { name: 'รายวิชาที่เปิดสอน' }).click();
  const offeringRow = page.getByRole('row').filter({ hasText: 'FE01TEST' });
  await expect(offeringRow).toContainText('1 ท่าน');
  await configureOneCohort(page, 'FE01TEST', 'INET-DE-RA');
  const row = page.getByRole('row').filter({ hasText: 'FE01TEST' });
  await expect(row).toContainText('ภาคฤดูร้อน / 2568');
  await page.getByLabel('ภาคการศึกษา', { exact: true }).selectOption('1');
  await expect(row).toHaveCount(0);
  await page.getByLabel('ภาคการศึกษา', { exact: true }).selectOption('summer');
  await expect(row).toHaveCount(1);
  const saved = (await readStored<Course[]>(page, 'securelab_courses')).find((item) => item.id === master.id)!;
  expect(saved.sections[0]).toMatchObject({ academicYear: 2568, semester: 'summer', primaryTeacherId: 'tch_0001' });
  await page.goto('/');
  await page.getByRole('button', { name: /อาจารย์คุมสอบ/ }).click();
  await page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' }).getByRole('button', { name: /จัดการรายวิชา/ }).click();
  await page.getByLabel('ปีการศึกษา', { exact: true }).selectOption('2568');
  await page.getByLabel('ภาคการศึกษา', { exact: true }).selectOption('summer');
  await expect(page.getByText('FE01TEST', { exact: true })).toBeVisible();
});

test('manual creation normalizes identity and rejects the same Student entered with a different code format', async ({ page }) => {
  await studentsPage(page);
  const openManual = async (studentCode: string) => {
    await page.getByRole('button', { name: 'เพิ่มนักศึกษาใหม่', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'เพิ่มนักศึกษาใหม่' });
    await dialog.getByLabel(/^รหัสนักศึกษา/).fill(studentCode);
    await dialog.getByLabel('อีเมล', { exact: true }).fill(email.toUpperCase());
    await dialog.getByLabel('ชื่อ', { exact: true }).fill('สมใจ');
    await dialog.getByLabel('นามสกุล', { exact: true }).fill('ทดสอบ');
    await dialog.getByLabel(/^คณะ/).selectOption('faculty-001');
    await dialog.getByLabel(/^ภาควิชา/).selectOption('department_it');
    await dialog.getByLabel(/^สาขาวิชา/).selectOption('program_inet');
    await dialog.getByRole('button', { name: 'บันทึกข้อมูลนักศึกษา' }).click();
    return dialog;
  };
  await openManual('67-000000-9900-1');
  await expect(page.getByRole('row').filter({ hasText: code })).toContainText(email);
  const duplicate = await openManual(code);
  await expect(duplicate.getByRole('alert')).toContainText('มีรหัสนักศึกษาหรืออีเมลนี้ในระบบแล้ว');
  expect((await readStored<Student[]>(page, 'securelab_students')).filter((record) => record.studentCode === code)).toHaveLength(1);
});

test('stale import confirmation keeps an externally added Master then reports a match after reload', async ({ page }) => {
  await studentsPage(page);
  const dialog = await openImport(page);
  const file = csv([`1,${code},${email},${name}`]);
  await dialog.getByLabel('เลือกไฟล์นำเข้านักศึกษา').setInputFiles(file);
  await expect(dialog.getByRole('button', { name: 'ยืนยันเพิ่มนักศึกษา 1 คน' })).toBeEnabled();
  const otherTabRecord = { ...existing, id: 'fe01-other-tab', studentCode: code, email, fullName: name, firstName: 'สมใจ', lastName: 'ทดสอบ' };
  await page.evaluate((record) => {
    const key = 'securelab_students';
    localStorage.setItem(key, JSON.stringify([record, ...JSON.parse(localStorage.getItem(key) || '[]')]));
  }, otherTabRecord);
  await dialog.getByRole('button', { name: 'ยืนยันเพิ่มนักศึกษา 1 คน' }).click();
  await expect(dialog.getByRole('alert')).toContainText('กรุณาโหลดหน้าใหม่');
  await studentsPage(page);
  const repeated = await openImport(page);
  await repeated.getByLabel('เลือกไฟล์นำเข้านักศึกษา').setInputFiles(file);
  await expect(repeated.getByRole('row').filter({ hasText: code })).toContainText('มีข้อมูลตรงกันในระบบ');
  await repeated.getByRole('button', { name: 'ยืนยันผลตรวจรายชื่อ' }).click();
  const stored = (await readStored<Student[]>(page, 'securelab_students')).filter((record) => record.studentCode === code);
  expect(stored.map((record) => record.id)).toEqual([otherTabRecord.id]);
});

for (const extension of ['csv', 'xlsx', 'pdf']) {
  test(`mixed Student ${extension} skips existing active, suspended and inactive Masters and preserves their accounts`, async ({ page }) => {
    test.setTimeout(55_000);
    await page.setViewportSize({ width: 1280, height: 960 });
    const masters = [
      { suffix: 1, fullName: 'Suspended Demo', accountStatus: 'suspended' },
      { suffix: 2, fullName: 'Inactive Demo', accountStatus: 'inactive' },
      { suffix: 3, fullName: 'Active Demo', accountStatus: 'active' },
    ].map(({ suffix, fullName, accountStatus }) => {
      const studentCode = `670000001400${suffix}`;
      const [firstName, lastName] = fullName.split(' ');
      return { ...existing, id: `fe014-student-${suffix}`, studentCode, fullName, firstName, lastName, accountStatus, email: `s${studentCode}@email.kmutnb.ac.th` };
    });
    await page.addInitScript((students) => {
      if (!localStorage.getItem('securelab_students')) localStorage.setItem('securelab_students', JSON.stringify(students));
    }, [...initialStudents, ...masters]);
    await studentsPage(page);
    const before = await readStored<Student[]>(page, 'securelab_students');
    const accounts = await readStored<MockAuthUser[]>(page, 'securelab_mock_auth_users_v1');
    const newCode = '6700000014004';
    const newRow = `${newCode},s${newCode}@email.kmutnb.ac.th,New Demo`;
    const file = extension === 'csv' ? csv([
      `1,67-000000-1400-1,${masters[0].email.toUpperCase()},Suspended Demo`,
      `2,${masters[1].studentCode},${masters[1].email},Inactive Demo`,
      `3,${masters[2].studentCode},${masters[2].email},Active Demo`,
      `4,${newRow}`, `5,${newRow}`,
    ]) : `e2e/fixtures/student-mixed.${extension}`;
    const dialog = await openImport(page);
    await dialog.getByLabel('เลือกไฟล์นำเข้านักศึกษา').setInputFiles(file);
    await expect(dialog.getByRole('cell', { name: 'มีข้อมูลตรงกันในระบบ', exact: true })).toHaveCount(3, { timeout: 18_000 });
    await expect(dialog.getByRole('cell', { name: 'แถวซ้ำในไฟล์', exact: true })).toHaveCount(1);
    await dialog.screenshot({ path: test.info().outputPath(`student-mixed-${extension}.png`) });
    await dialog.getByRole('button', { name: 'ยืนยันเพิ่มนักศึกษา 1 คน' }).click();
    await expect(page.getByText('เพิ่ม 1 คน · ข้าม 4 แถว')).toBeVisible();
    const after = await readStored<Student[]>(page, 'securelab_students');
    expect(after).toHaveLength(before.length + 1);
    expect(after.filter((student) => student.studentCode !== newCode)).toEqual(before);
    expect(after.find((student) => student.studentCode === newCode)).toMatchObject({ fullName: 'New Demo', majorId: 'program_inet', admissionYear: 2567 });
    await studentsPage(page);
    expect(await readStored<Student[]>(page, 'securelab_students')).toEqual(after);
    const repeat = await openImport(page);
    await repeat.getByLabel('เลือกไฟล์นำเข้านักศึกษา').setInputFiles(file);
    await expect(repeat.getByRole('cell', { name: 'มีข้อมูลตรงกันในระบบ', exact: true })).toHaveCount(4, { timeout: 18_000 });
    await repeat.getByRole('button', { name: 'ยืนยันผลตรวจรายชื่อ' }).click();
    await expect(page.getByText('เพิ่ม 0 คน · ข้าม 5 แถว')).toBeVisible();
    expect(await readStored<Student[]>(page, 'securelab_students')).toEqual(after);
    const accountsAfter = await readStored<MockAuthUser[]>(page, 'securelab_mock_auth_users_v1');
    const created = after.find((student) => student.studentCode === newCode)!;
    expect(accountsAfter.filter((account) => account.subjectId !== created.id)).toEqual(accounts);
    expect(accountsAfter.filter((account) => account.subjectId === created.id)).toEqual([
      expect.objectContaining({ registered: false, faceEnrollmentStatus: 'not_started' }),
    ]);
  });
}
