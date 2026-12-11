import { expect, test, type Page } from '@playwright/test';
import { assignments, login, setup, teacherA, teacherB } from './crossRoleClosureSupport';
import { fixtureCourses, fixtureExams, readStored } from './fixtures';
import { initialTeachers } from '../src/data/initialData';
import { createInitialAcademicState } from '../src/services/academicState';
import { getMockAccountStatus, initialMockAuthUsers, resolveTeacherAccount } from '../src/services/authState';
import type { AuditLog, ExamSession } from '../src/types';

const teacherNav = (page: Page) => page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' });
const adminNav = (page: Page) => page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' });
const openProfile = (page: Page) => teacherNav(page).getByRole('button', { name: 'ข้อมูลอาจารย์ผู้สอน', exact: true }).click();
const capture = async (page: Page, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: test.info().outputPath(name + '.png') });
};

test('Admin sidebar keeps its order, rejects removed hashes and preserves alerts and audit history', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.clock.setFixedTime(new Date('2026-12-09T03:00:00Z'));
  await page.goto('/#/admin/biometrics');
  await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
  await expect(page).toHaveURL(/#\/admin\/dashboard$/);
  await capture(page, 'admin-after');
  for (const label of ['จัดการข้อมูลใบหน้าอ้างอิง', 'ความปลอดภัยและการตรวจจับ']) {
    await expect(adminNav(page).getByRole('button', { name: label, exact: true })).toHaveCount(0);
  }
  expect((await adminNav(page).getByRole('button').allTextContents()).map((label) => label.trim())
    .filter((label) => label && !['นักศึกษา', 'อาจารย์', 'ผู้ดูแลระบบ'].includes(label))).toEqual([
    'แดชบอร์ด', 'จัดการผู้ใช้งาน', 'จัดการคณะและกลุ่มเรียน', 'จัดการรายวิชาและตอนเรียน',
    'ห้องสอบและเครื่องคอมพิวเตอร์', 'บันทึกประวัติระบบ', 'ข้อมูลผู้ดูแลระบบ',
  ]);
  const beforeViolations = await readStored(page, 'securelab_violations');
  const beforeRules = await readStored(page, 'securelab_security_rules');
  const beforeAudit = await readStored(page, 'securelab_audit_log');
  for (const path of ['biometrics/details', 'security', 'security/incidents', 'teacher/profile']) {
    await page.evaluate((hash) => { location.hash = hash; }, '#/admin/' + path);
    await expect(page).toHaveURL(/#\/admin\/dashboard$/);
    await expect(adminNav(page).getByRole('button', { name: 'แดชบอร์ด', exact: true })).toHaveAttribute('aria-current', 'page');
  }
  await expect(page.getByText('การแจ้งเตือนการทุจริต', { exact: true })).toBeVisible();
  await capture(page, 'removed-route-recovery');
  expect(await readStored(page, 'securelab_violations')).toEqual(beforeViolations);
  expect(await readStored(page, 'securelab_security_rules')).toEqual(beforeRules);
  expect(await readStored(page, 'securelab_audit_log')).toEqual(beforeAudit);
  await adminNav(page).getByRole('button', { name: 'บันทึกประวัติระบบ' }).click();
  await expect(page).toHaveURL(/#\/admin\/audit-log$/);
  await expect(teacherNav(page)).toHaveCount(0);
});

test('Teacher sidebar and profile expose the signed-in identity and current-period primary and co-teaching totals', async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.clock.setFixedTime(new Date('2026-12-09T03:00:00Z'));
  const sources = fixtureCourses();
  const base = sources[0];
  const [primary, co] = base.sections.map((section) => ({ ...section, semester: 2 as const }));
  const unrelated = { ...sources[1].sections[0], semester: 2 as const, teacherId: 'tch_0002', primaryTeacherId: 'tch_0002' };
  const courses = [{ ...base, sections: [primary, co] }, { ...sources[1], sections: [unrelated] }];
  const exam = fixtureExams(sources)[0];
  const exams = [
    { ...exam, id: 'fe026-primary', sectionId: primary.id, sectionNo: primary.sectionNo },
    { ...exam, id: 'fe026-co', sectionId: co.id, sectionNo: co.sectionNo },
    { ...exam, id: 'fe026-other', courseId: unrelated.courseId, sectionId: unrelated.id, sectionNo: unrelated.sectionNo },
  ];
  await page.addInitScript(({ courses, exams }) => {
    if (!localStorage.getItem('securelab_courses')) {
      localStorage.setItem('securelab_courses', JSON.stringify(courses));
      localStorage.setItem('securelab_exams', JSON.stringify(exams));
    }
  }, { courses, exams });
  await login(page, teacherA);
  await expect(teacherNav(page)).toBeVisible();
  await capture(page, 'teacher-after');
  expect((await teacherNav(page).getByRole('button').allTextContents()).map((label) => label.trim().replace(/\s*\d+$/, ''))).toEqual([
    'แดชบอร์ด', 'จัดการรายวิชา & กลุ่มเรียน', 'จัดการสอบ', 'ติดตามการสอบ', 'คลังไฟล์คำตอบ', 'ข้อมูลอาจารย์ผู้สอน',
  ]);
  const profile = teacherNav(page).getByRole('button', { name: 'ข้อมูลอาจารย์ผู้สอน', exact: true });
  await profile.focus();
  await page.keyboard.press('Enter');
  await expect(profile).toHaveAttribute('aria-current', 'page');
  const first = initialTeachers[0];
  const main = page.getByRole('main');
  await expect(main.getByText(first.teacherCode, { exact: true })).toBeVisible();
  await expect(main.getByText(first.fullName, { exact: true })).toBeVisible();
  await expect(main.getByText('ยืนยันแล้ว (จำลอง)', { exact: true })).toBeVisible();
  await expect(main.getByText('ลงทะเบียนแล้ว', { exact: true })).toBeVisible();
  await expect(main.getByText('ภาคเรียนที่ 2 · ปีการศึกษา 2569')).toBeVisible();
  const summary = page.getByRole('region', { name: 'สรุปการสอนภาคปัจจุบัน' });
  await expect(summary.locator('dd')).toHaveText(['1', '2', '2']);
  await expect(main.locator('input, select, textarea, [contenteditable], button')).toHaveCount(0);
  await expect(main).not.toContainText('SecureLab123');
  await capture(page, 'teacher-profile');
  await login(page, teacherB);
  await openProfile(page);
  const second = initialTeachers[1];
  await expect(main.getByText(second.teacherCode, { exact: true })).toBeVisible();
  await expect(main.getByText(first.teacherCode, { exact: true })).toHaveCount(0);
  await expect(summary.locator('dd')).toHaveText(['2', '2', '2']);
  await capture(page, 'teacher-profile-second');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'เปิดเมนูอาจารย์', exact: true }).click();
  await openProfile(page);
  expect(await main.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  await capture(page, 'teacher-profile-mobile');
  await page.clock.setFixedTime(new Date('2027-04-01T00:00:00+07:00'));
  await login(page, teacherB);
  await page.getByRole('button', { name: 'เปิดเมนูอาจารย์', exact: true }).click();
  await openProfile(page);
  await expect(summary.locator('dd')).toHaveText(['0', '0', '0']);
  await expect(summary.getByText(/ภาคฤดูร้อน/)).toBeVisible();
});

test('Admin Teacher Master updates survive reload and the role sandbox cannot reuse an authenticated profile', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
  await adminNav(page).getByRole('button', { name: 'จัดการผู้ใช้งาน', exact: true }).click();
  await adminNav(page).getByRole('button', { name: 'อาจารย์', exact: true }).click();
  const first = initialTeachers[0];
  const row = page.getByRole('row').filter({ hasText: first.teacherCode });
  await row.getByRole('button', { name: 'แก้ไข', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'แก้ไขข้อมูลผู้ใช้งาน' });
  const updatedName = 'อาจารย์ทดสอบ โปรไฟล์';
  await dialog.getByLabel('ชื่อ-นามสกุล').fill(updatedName);
  await dialog.getByLabel(/คณะ/).selectOption('faculty-001');
  await dialog.getByLabel(/ภาควิชา/).selectOption('department_it');
  await dialog.getByRole('button', { name: 'บันทึกการแก้ไข' }).click();
  await expect(row).toContainText(updatedName);
  const checkProfile = async () => {
    await login(page, teacherA);
    await openProfile(page);
    const main = page.getByRole('main');
    const academics = createInitialAcademicState();
    await expect(main.getByText(updatedName, { exact: true })).toBeVisible();
    await expect(page.getByRole('banner').getByText(updatedName, { exact: true })).toBeVisible();
    await expect(main.getByText(academics.faculties.find(({ id }) => id === 'faculty-001')!.name, { exact: true })).toBeVisible();
    await expect(main.getByText(academics.departments.find(({ id }) => id === 'department_it')!.name, { exact: true })).toBeVisible();
    await expect(main.getByText('สถานะปกติ', { exact: true })).toBeVisible();
  };
  await checkProfile();
  await page.reload();
  await expect(teacherNav(page)).toHaveCount(0);
  await checkProfile();
  await page.goto('/#/teacher/profile');
  await page.reload();
  await page.getByRole('button', { name: /อาจารย์คุมสอบ/ }).click();
  await openProfile(page);
  await expect(page.getByRole('main').getByRole('status')).toContainText('ไม่พบข้อมูลอาจารย์');
  await expect(page.getByRole('main').getByText(updatedName)).toHaveCount(0);
  await page.goto('/#/teacher/profile');
  await page.reload();
  await page.getByRole('button', { name: /นักศึกษา \(เคยลงทะเบียนแล้ว\)/ }).click();
  await expect(page.getByRole('main')).toBeVisible();
  await expect(teacherNav(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'ข้อมูลอาจารย์ผู้สอน' })).toHaveCount(0);
});

test('Monitoring opens the assigned exam seating, requires a reason and journals a live movement', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  const current = new Date('2026-09-01T03:00:00Z');
  await page.clock.setFixedTime(current);
  const courses = fixtureCourses();
  const exam: ExamSession = {
    ...fixtureExams(courses)[0], examName: 'FE026 Active', examType: undefined,
    examDate: '2026-09-01', startTime: '00:00', endTime: '23:59', status: 'in_progress',
  };
  await page.addInitScript(({ courses, exam }) => {
    if (!localStorage.getItem('securelab_exams')) {
      localStorage.setItem('securelab_courses', JSON.stringify(courses));
      localStorage.setItem('securelab_exams', JSON.stringify([exam]));
    }
  }, { courses, exam });
  await login(page, teacherA);
  await teacherNav(page).getByRole('button', { name: 'ติดตามการสอบ', exact: true }).click();
  await page.getByRole('button', { name: 'ดูรายละเอียด', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'FE026 Active', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'ดูผังที่นั่งสอบ', exact: true }).click();
  await expect(page.getByRole('button', { name: 'จัดที่นั่งอัตโนมัติ' })).toBeDisabled();
  const source = (await assignments(page, exam.id)).find(({ studentId }) => studentId === 'std_0001')!;
  await page.getByText(source.seatNo, { exact: true }).first().click();
  const destination = page.getByLabel('เครื่องปลายทาง');
  await destination.selectOption({ index: 1 });
  const target = await destination.inputValue();
  const confirm = page.getByRole('button', { name: 'ยืนยันย้ายเครื่อง' });
  await expect(confirm).toBeDisabled();
  await page.getByLabel('เหตุผลที่ย้าย').fill('เครื่องทดสอบขัดข้อง');
  await capture(page, 'live-seat-movement');
  await confirm.click();
  await expect(page.getByText('บันทึกการย้ายเครื่องแล้ว', { exact: true })).toBeVisible();
  expect((await assignments(page, exam.id)).find(({ studentId }) => studentId === source.studentId)?.seatNo).toEqual(target);
  const audit = await readStored<AuditLog[]>(page, 'securelab_audit_log');
  expect(audit.find(({ eventType }) => eventType === 'seat_changed')).toMatchObject({
    examId: exam.id, studentId: source.studentId, teacherId: 'tch_0001', reason: 'เครื่องทดสอบขัดข้อง',
  });
  await page.getByRole('button', { name: 'กลับไปยังรายละเอียดการสอบ' }).click();
  await expect(page.getByRole('heading', { name: 'FE026 Active', exact: true })).toBeVisible();
});

test('Teacher account resolution rejects missing, inactive, ambiguous and unrelated records', () => {
  const account = initialMockAuthUsers.find(({ subjectId }) => subjectId === 'tch_0001')!;
  const other = initialTeachers[1];
  const active = initialTeachers[0];
  expect(resolveTeacherAccount(account.id, initialMockAuthUsers, [other, active])?.teacher.id).toBe(active.id);
  expect(resolveTeacherAccount(account.id, initialMockAuthUsers, [other])).toBeNull();
  expect(resolveTeacherAccount(account.id, initialMockAuthUsers, [{ ...active, accountStatus: 'suspended' }])).toBeNull();
  expect(resolveTeacherAccount(account.id, initialMockAuthUsers, [active, active])).toBeNull();
  expect(resolveTeacherAccount(account.id, [account, account], [active])).toBeNull();
  expect(resolveTeacherAccount(account.id, [{ ...account, role: 'admin' }], [active])).toBeNull();
  expect(getMockAccountStatus({ ...account, registered: false })).toEqual({ registered: false, faceEnrolled: true });
  expect(getMockAccountStatus({ ...account, faceEnrollmentStatus: 'not_started' })).toEqual({ registered: true, faceEnrolled: false });
});
