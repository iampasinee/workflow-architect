import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { Course, ExamSession, Student } from '../src/types';
import type { MockAuthUser } from '../src/types/auth';
import type { AcademicState } from '../src/types/academic';
import { sectionIdOf } from '../src/services/sectionIdentity';
import { fixtureCourses, fixtureExams, readStored } from './fixtures';
import { adminCatalog, openSectionRowAction } from './teachingAssignmentSupport';

test.use({ viewport: { width: 1365, height: 960 } });
const courseKey = 'securelab_courses';
const studentKey = 'securelab_students';
const rosterHeader = 'studentCode,email,fullName';
const teachingHeader = 'courseCode,courseName,sectionNumber,primaryTeacherEmail,coTeacherEmails';
const primary = 'anucha.w@icit.university.ac.th';
const co = 'kanchana.p@icit.university.ac.th';
const file = (name: string, lines: string[]) => ({
  name, mimeType: 'text/csv', buffer: Buffer.from('\uFEFF' + lines.join('\r\n')),
});

async function seedRosterTarget(page: Page) {
  const courses = fixtureCourses();
  const source = courses[0].sections[0];
  const target = courses.find((item) => item.courseCode === 'QA999')!;
  const section = {
    ...source, id: 'fe016-roster-test', courseId: target.id, semester: 2, rosterStatus: 'configured' as const,
    cohorts: [], includedStudentIds: ['std_0002'], excludedStudentIds: [],
  };
  target.sections = [section];
  const exams = fixtureExams(courses, 'completed');
  const historical: ExamSession = {
    ...exams[0], id: 'fe016-frozen-history', courseId: target.id, sectionId: section.id,
    examDate: '2026-06-01', status: 'completed', eligibleStudentIds: ['std_0002'],
  };
  await page.clock.setFixedTime(new Date('2026-12-03T04:00:00Z'));
  await page.addInitScript(({ courses, exams }) => {
    if (!localStorage.getItem('securelab_courses')) localStorage.setItem('securelab_courses', JSON.stringify(courses));
    if (!localStorage.getItem('securelab_exams')) localStorage.setItem('securelab_exams', JSON.stringify(exams));
  }, { courses, exams: [...exams, historical] });
  return target.id;
}

async function rosterDialog(page: Page) {
  await page.getByRole('tab', { name: 'ตอนเรียน', exact: true }).click();
  const row = page.getByRole('row').filter({ hasText: 'QA999' });
  await openSectionRowAction(page, row, 'จัดการรายชื่อนักศึกษา');
  await page.getByRole('dialog', { name: 'จัดการรายชื่อนักศึกษา' }).getByRole('button', { name: 'นำเข้ารายชื่อ', exact: true }).click();
  return page.getByRole('dialog', { name: 'นำเข้ารายชื่อเข้าตอนเรียน' });
}

test('Admin roster filters and adds multiple explicit Students while retaining a frozen exam', async ({ page }, info) => {
  test.setTimeout(60_000);
  const courseId = await seedRosterTarget(page);
  await adminCatalog(page);
  const students = await readStored<Student[]>(page, studentKey);
  const academic = await readStored<AcademicState>(page, 'securelab_academic_state');
  const group = academic.classGroups.find((item) => item.majorId === 'program_inet' && item.status === 'active')!;
  const original = students.find(({ id }) => id === 'std_0002')!;
  const candidates = students.filter(({ id }) => id === 'std_0001' || id === 'std_0004');
  const exams = await readStored<ExamSession[]>(page, 'securelab_exams');
  await page.getByRole('tab', { name: 'ตอนเรียน', exact: true }).click();
  await openSectionRowAction(page, page.getByRole('row').filter({ hasText: 'QA999' }), 'จัดการรายชื่อนักศึกษา');
  const dialog = page.getByRole('dialog', { name: 'จัดการรายชื่อนักศึกษา' });
  const table = dialog.getByRole('table', { name: 'รายชื่อนักศึกษาในตอนเรียน' });
  await expect(table.getByText(original.studentCode, { exact: true })).toBeVisible();
  await dialog.screenshot({ path: info.outputPath('roster-current.png') });
  await dialog.getByRole('button', { name: 'เพิ่มนักศึกษารายคน' }).click();
  await expect(dialog.getByRole('checkbox', { name: new RegExp(original.studentCode) })).toHaveCount(0);
  await dialog.getByLabel(/^คณะ/).selectOption('faculty-001');
  await dialog.getByLabel(/^ภาควิชา/).selectOption('department_it');
  await dialog.getByLabel(/^สาขาวิชา/).selectOption('program_inet');
  await dialog.getByLabel('ปีที่เข้าศึกษา', { exact: true }).selectOption(String(group.admissionYear));
  await dialog.getByLabel('กลุ่มเรียน', { exact: true }).selectOption(group.id);
  await expect(dialog.getByLabel('กลุ่มเรียน', { exact: true })).toHaveValue(group.id);
  await dialog.screenshot({ path: info.outputPath('roster-filters.png') });
  await dialog.getByLabel(/^คณะ/).selectOption('');
  await expect(dialog.getByLabel(/^ภาควิชา/)).toHaveValue('');
  await expect(dialog.getByLabel(/^สาขาวิชา/)).toHaveValue('');
  await expect(dialog.getByLabel('กลุ่มเรียน', { exact: true })).toBeDisabled();
  await dialog.getByLabel('ปีที่เข้าศึกษา', { exact: true }).selectOption('');
  const search = dialog.getByRole('textbox', { name: 'ค้นหานักศึกษาเพื่อเพิ่ม' });
  for (const [i, student] of candidates.entries()) {
    await search.fill(i ? student.fullName : student.studentCode);
    await dialog.getByRole('checkbox', { name: new RegExp(student.studentCode) }).check();
  }
  await expect(dialog.getByText('เลือก 2 คน')).toBeVisible();
  await dialog.screenshot({ path: info.outputPath('roster-selected.png') });
  await dialog.getByRole('button', { name: 'เพิ่มนักศึกษาที่เลือก' }).click();
  for (const student of candidates) await expect(table.getByText(student.studentCode, { exact: true })).toBeVisible();
  const saved = (await readStored<Course[]>(page, courseKey)).find((course) => course.id === courseId)!.sections[0];
  expect(saved.includedStudentIds).toEqual([original.id, ...candidates.map(({ id }) => id)]);
  expect(await readStored(page, studentKey)).toEqual(students);
  expect((await readStored<ExamSession[]>(page, 'securelab_exams')).find(({ id }) => id === 'fe016-frozen-history'))
    .toEqual(exams.find(({ id }) => id === 'fe016-frozen-history'));
});

async function openTeachingImport(page: Page) {
  await page.getByRole('button', { name: 'นำเข้าแผนเปิดสอน (.csv / .xlsx)', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'นำเข้าแผนการสอน', exact: true });
  await expect(dialog.getByLabel('ปีการศึกษา')).toHaveValue('2569');
  await dialog.getByLabel('ภาคการศึกษา').selectOption('1');
  return dialog;
}

test('integrated mixed roster creates one Master, reuses IDs, preserves frozen exams and is repeatable', async ({ page }) => {
  test.setTimeout(60_000);
  const courseId = await seedRosterTarget(page);
  await adminCatalog(page);
  const before = await readStored<Student[]>(page, studentKey);
  const savedExams = await readStored<ExamSession[]>(page, 'securelab_exams');
  const existing = before.find((student) => student.id === 'std_0001')!;
  const already = before.find((student) => student.id === 'std_0002')!;
  const code = '6700000016602';
  const newRow = `${code},s${code}@email.kmutnb.ac.th,New Synthetic Student`;
  const input = file('mixed-section.csv', [rosterHeader,
    `${existing.studentCode},${existing.email},${existing.fullName}`,
    `${already.studentCode},${already.email},${already.fullName}`, newRow, newRow,
  ]);
  const dialog = await rosterDialog(page);
  await dialog.getByLabel('เลือกไฟล์รายชื่อตอนเรียน').setInputFiles(input);
  await expect(dialog.getByRole('button', { name: 'ยืนยันนำเข้า', exact: true })).toBeDisabled();
  await dialog.getByLabel(/^คณะ/).selectOption('faculty-001');
  await dialog.getByLabel(/^ภาควิชา/).selectOption('department_it');
  await dialog.getByLabel(/^สาขาวิชา/).selectOption('program_inet');
  await dialog.getByLabel('ปีที่เข้าศึกษา', { exact: true }).selectOption('2567');
  for (const status of ['สร้างข้อมูลนักศึกษาและเพิ่มเข้าตอนเรียน', 'เพิ่มจากข้อมูลนักศึกษาเดิม', 'อยู่ในตอนเรียนแล้ว', 'แถวซ้ำในไฟล์']) {
    await expect(dialog.getByRole('cell', { name: status, exact: true })).toHaveCount(1);
  }
  expect(await readStored(page, studentKey)).toEqual(before);
  await dialog.screenshot({ path: test.info().outputPath('section-roster-preview.png') });
  await dialog.getByRole('button', { name: 'ยืนยันนำเข้า', exact: true }).click();
  await expect(dialog.getByRole('status')).toHaveText('สร้างข้อมูลนักศึกษา 1 คน · เพิ่มสมาชิก 2 คน');
  const after = await readStored<Student[]>(page, studentKey);
  const created = after.find((student) => student.studentCode === code)!;
  expect((await readStored<MockAuthUser[]>(page, 'securelab_mock_auth_users_v1'))
    .some((account) => account.subjectId === created.id)).toBe(false);
  expect(after.filter((student) => student.id !== created.id)).toEqual(before);
  const saved = (await readStored<Course[]>(page, courseKey)).find((course) => course.id === courseId)!.sections[0];
  expect(saved.includedStudentIds).toEqual(['std_0002', 'std_0001', created.id]);
  const afterExams = await readStored<ExamSession[]>(page, 'securelab_exams');
  expect(afterExams.find((exam) => exam.id === 'fe016-frozen-history')).toEqual(savedExams.find((exam) => exam.id === 'fe016-frozen-history'));
  const withoutRoster = ({ eligibleStudentIds: _roster, ...exam }: ExamSession) => exam;
  expect(afterExams.map(withoutRoster)).toEqual(savedExams.map(withoutRoster));
  expect(afterExams.every((exam) => !exam.eligibleStudentIds?.includes(created.id))).toBe(true);

  await adminCatalog(page);
  const repeat = await rosterDialog(page);
  await repeat.getByLabel('เลือกไฟล์รายชื่อตอนเรียน').setInputFiles(input);
  await expect(repeat.getByRole('cell', { name: 'อยู่ในตอนเรียนแล้ว', exact: true })).toHaveCount(3);
  await repeat.getByRole('button', { name: 'ยืนยันนำเข้า', exact: true }).click();
  await expect(repeat.getByRole('status')).toHaveText('สร้างข้อมูลนักศึกษา 0 คน · เพิ่มสมาชิก 0 คน');
  const auth = await readStored<MockAuthUser[]>(page, 'securelab_mock_auth_users_v1');
  expect(auth.find((account) => account.subjectId === created.id)).toMatchObject({ registered: false, faceEnrollmentStatus: 'not_started' });
  await repeat.getByRole('button', { name: 'เสร็จสิ้น' }).click();
  await page.getByRole('dialog', { name: 'จัดการรายชื่อนักศึกษา' }).getByRole('button', { name: 'ปิด', exact: true }).click();
  const nav = page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' });
  await nav.getByRole('button', { name: 'จัดการผู้ใช้งาน', exact: true }).click();
  await nav.getByRole('button', { name: 'นักศึกษา', exact: true }).click();
  await page.getByRole('textbox', { name: 'ค้นหานักศึกษา' }).fill(code);
  await expect(page.getByRole('row').filter({ hasText: code })).toContainText('New Synthetic Student');
  await page.screenshot({ path: test.info().outputPath('student-master-from-section.png') });
  await page.goto('/');
  await page.getByRole('button', { name: /อาจารย์คุมสอบ/ }).click();
  await page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' }).getByRole('button', { name: 'จัดการสอบ', exact: true }).click();
  await page.getByRole('button', { name: 'สร้างการสอบ', exact: true }).first().click();
  await page.getByLabel('รายวิชา *').selectOption(courseId);
  await page.getByLabel('Section *').selectOption(saved.id!);
  await page.getByRole('button', { name: 'ถัดไป', exact: true }).click();
  await page.getByRole('radio', { name: 'เลือกนักศึกษาเฉพาะรายบุคคล' }).check();
  await page.getByRole('searchbox').fill(code);
  await page.getByRole('checkbox', { name: new RegExp(code) }).check();
  await page.getByRole('button', { name: 'ดูรายชื่อผู้มีสิทธิ์สอบ' }).click();
  await expect(page.getByRole('dialog', { name: 'รายชื่อผู้มีสิทธิ์สอบ' }).getByRole('row').filter({ hasText: code })).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath('teacher-roster-after-admin-import.png') });
  expect(await readStored<Student[]>(page, studentKey)).toEqual(after);
  await page.goto('/');
  await page.getByRole('button', { name: 'ลงทะเบียน', exact: true }).click();
  await page.getByLabel('บัญชีทดสอบ').selectOption(created.email);
  await page.getByRole('button', { name: 'ยืนยันบัญชี Google (จำลอง)' }).click();
  await expect(page.getByRole('heading', { name: 'ตั้งรหัสผ่านสำหรับ SecureLab' })).toBeVisible();
});

for (const format of ['xlsx', 'pdf']) {
  test(`Section roster reads ${format} and recovers the combined import on a failed collection write`, async ({ page }) => {
    test.setTimeout(60_000);
    const courseId = await seedRosterTarget(page);
    await adminCatalog(page);
    const dialog = await rosterDialog(page);
    await dialog.getByLabel(/^คณะ/).selectOption('faculty-001');
    await dialog.getByLabel(/^ภาควิชา/).selectOption('department_it');
    await dialog.getByLabel(/^สาขาวิชา/).selectOption('program_inet');
    await dialog.getByLabel('ปีที่เข้าศึกษา', { exact: true }).selectOption('2567');
    await dialog.getByLabel('เลือกไฟล์รายชื่อตอนเรียน').setInputFiles(`e2e/fixtures/roster.${format}`);
    await expect(dialog.getByRole('cell', { name: 'สร้างข้อมูลนักศึกษาและเพิ่มเข้าตอนเรียน', exact: true })).toBeVisible({ timeout: 20_000 });
    if (format === 'xlsx') await dialog.screenshot({ path: test.info().outputPath('section-xlsx-preview.png') });
    await page.evaluate(() => {
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === 'securelab_courses') throw new DOMException('synthetic quota', 'QuotaExceededError');
        return setItem.call(this, key, value);
      };
    });
    await dialog.getByRole('button', { name: 'ยืนยันนำเข้า', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('ยังยืนยันการบันทึกรายชื่อไม่ได้');
    await expect(dialog.getByRole('status')).toHaveCount(0);
    expect(await page.evaluate(() => !!localStorage.getItem('securelab_pending_commit_v1'))).toBe(true);
    await adminCatalog(page);
    const recovered = (await readStored<Student[]>(page, studentKey)).filter((student) => student.studentCode === '6700000000001');
    expect(recovered).toHaveLength(1);
    expect((await readStored<Course[]>(page, courseKey)).find((course) => course.id === courseId)!.sections[0].includedStudentIds).toContain(recovered[0].id);
    const repeat = await rosterDialog(page);
    await repeat.getByLabel('เลือกไฟล์รายชื่อตอนเรียน').setInputFiles(`e2e/fixtures/roster.${format}`);
    await expect(repeat.getByRole('cell', { name: 'อยู่ในตอนเรียนแล้ว', exact: true })).toBeVisible({ timeout: 20_000 });
    await repeat.getByRole('button', { name: 'ยืนยันนำเข้า', exact: true }).click();
    await expect(repeat.getByRole('status')).toHaveText('สร้างข้อมูลนักศึกษา 0 คน · เพิ่มสมาชิก 0 คน');
  });
}

test('bulk CSV and XLSX templates, explicit Course creation and idempotent sections remain canonical', async ({ page }) => {
  test.setTimeout(75_000);
  await page.clock.setFixedTime(new Date('2026-12-03T04:00:00Z'));
  await adminCatalog(page);
  const before = await readStored<Course[]>(page, courseKey);
  const existing = before.find((course) => course.courseCode === 'CS301')!;
  const section = existing.sections.find((item) => item.semester === 1 && item.sectionNo === '1')!;
  const teachers = await readStored<{ id: string; email: string }[]>(page, 'securelab_teachers');
  const email = (id: string) => teachers.find((teacher) => teacher.id === id)!.email;
  const existingLine = [existing.courseCode, existing.courseName, '1', email(section.primaryTeacherId || section.teacherId),
    (section.coTeacherIds || []).map(email).join(';')].join(',');
  const newLine = `00160,Teaching CSV and XLSX,6,${primary},${co}`;
  const input = file('teaching.csv', [teachingHeader, existingLine, newLine, newLine]);
  const dialog = await openTeachingImport(page);
  for (const type of ['CSV', 'XLSX']) {
    const downloadPromise = page.waitForEvent('download');
    await dialog.getByRole('link', { name: `ดาวน์โหลดตัวอย่าง ${type}` }).click();
    const download = await downloadPromise;
    const data = await readFile((await download.path())!);
    if (type === 'CSV') expect(data.toString('utf8').split('\r\n')[0]).toBe('\uFEFF' + teachingHeader);
    else {
      const header = await page.evaluate(async (bytes) => {
        const path = '/src/services/rosterImport.ts';
        const { readImportWorksheet } = await import(path);
        const sheet = await readImportWorksheet(new File([new Uint8Array(bytes)], 'template.xlsx'));
        return [sheet[0], sheet[1][0]];
      }, [...data]);
      expect(header).toEqual([teachingHeader.split(','), '00123']);
    }
  }
  await dialog.getByLabel('เลือกไฟล์แผนการสอน').setInputFiles(input);
  await expect(dialog.getByRole('button', { name: 'ยืนยันนำเข้าแผนการสอน' })).toBeDisabled();
  await expect(dialog.getByRole('cell', { name: /กรุณาอนุมัติสร้างรายวิชาใหม่/ })).toBeVisible();
  await dialog.getByRole('checkbox', { name: /อนุมัติสร้างรายวิชา/ }).check();
  await dialog.getByLabel(/^คณะ/).selectOption('faculty-001');
  await expect(dialog.getByRole('cell', { name: 'ตอนเรียนเดิมตรงกัน', exact: true })).toHaveCount(1);
  await expect(dialog.getByRole('cell', { name: 'แถวซ้ำในไฟล์', exact: true })).toHaveCount(1);
  await dialog.screenshot({ path: test.info().outputPath('teaching-csv-mixed.png') });
  await dialog.getByRole('button', { name: 'ยืนยันนำเข้าแผนการสอน' }).click();
  await expect(dialog.getByRole('status')).toHaveText('สร้าง 1 รายวิชา · เปิด 1 ตอนเรียน · ข้าม 2 รายการ');
  await dialog.getByRole('button', { name: 'เสร็จสิ้น' }).click();
  await adminCatalog(page);
  const xlsx = await openTeachingImport(page);
  await xlsx.getByLabel('เลือกไฟล์แผนการสอน').setInputFiles('e2e/fixtures/teaching-assignments.xlsx');
  await expect(xlsx.getByRole('cell', { name: /00160/ })).toBeVisible();
  await xlsx.screenshot({ path: test.info().outputPath('teaching-xlsx-preview.png') });
  await xlsx.getByRole('button', { name: 'ยืนยันนำเข้าแผนการสอน' }).click();
  await expect(xlsx.getByRole('status')).toHaveText('สร้าง 0 รายวิชา · เปิด 1 ตอนเรียน · ข้าม 0 รายการ');
  await xlsx.getByRole('button', { name: 'เสร็จสิ้น' }).click();
  const current = await readStored<Course[]>(page, courseKey);
  const created = current.find((course) => course.courseCode === '00160')!;
  expect(current.filter((course) => course.id !== created.id)).toEqual(before);
  expect(created.sections.map((item) => [item.sectionNumber, item.rosterStatus, item.cohorts.length])).toEqual([[6, 'pending', 0], [7, 'pending', 0]]);
  expect(new Set(created.sections.map((item) => sectionIdOf(created.id, item))).size).toBe(2);
  for (const source of [input, 'e2e/fixtures/teaching-assignments.xlsx']) {
    const repeat = await openTeachingImport(page);
    await repeat.getByLabel('เลือกไฟล์แผนการสอน').setInputFiles(source);
    await repeat.getByRole('button', { name: 'ยืนยันนำเข้าแผนการสอน' }).click();
    await expect(repeat.getByRole('status')).toContainText('สร้าง 0 รายวิชา · เปิด 0 ตอนเรียน');
    await repeat.getByRole('button', { name: 'เสร็จสิ้น' }).click();
  }
  expect(await readStored(page, courseKey)).toEqual(current);
  await page.getByRole('tab', { name: 'รายวิชาที่เปิดสอน' }).click();
  await page.getByLabel('ภาคการศึกษา', { exact: true }).selectOption('1');
  await expect(page.getByRole('row').filter({ hasText: '00160' })).toContainText('ยังไม่ได้จัดรายชื่อ 2 ตอนเรียน');
  await page.screenshot({ path: test.info().outputPath('bulk-offering-summary.png') });
});

test('bulk assignment conflicts and unknown teachers block the entire batch', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T04:00:00Z'));
  await adminCatalog(page);
  const before = await readStored<Course[]>(page, courseKey);
  const course = before.find((item) => item.courseCode === 'CS301')!;
  const dialog = await openTeachingImport(page);
  await dialog.getByLabel('เลือกไฟล์แผนการสอน').setInputFiles(file('conflicts.csv', [
    teachingHeader,
    `CS301,${course.courseName},1,${co},`,
    `CS301,${course.courseName},11,missing@example.edu,`,
    `CS301,${course.courseName},12,${primary},${primary}`,
    `CS301,${course.courseName},13,${primary},`,
  ]));
  await expect(dialog.getByRole('cell', { name: /ตอนเรียนนี้มีอยู่แล้วและผู้สอนไม่ตรง/ })).toBeVisible();
  await expect(dialog.getByRole('cell', { name: /ไม่พบอาจารย์ที่เปิดใช้งาน/ })).toBeVisible();
  await expect(dialog.getByRole('cell', { name: /ต้องเป็นคนละบัญชี/ })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'ยืนยันนำเข้าแผนการสอน' })).toBeDisabled();
  await dialog.screenshot({ path: test.info().outputPath('bulk-conflicts.png') });
  expect(await readStored(page, courseKey)).toEqual(before);
});

test('bulk assignment refuses a stale preview and replays Course and Section records together after quota failure', async ({ page }) => {
  test.setTimeout(70_000);
  await page.clock.setFixedTime(new Date('2026-12-03T04:00:00Z'));
  await adminCatalog(page);
  const before = await readStored<Course[]>(page, courseKey);
  const input = file('batch-recovery.csv', [teachingHeader, `00161,Recovery Course,19,${primary},`]);

  async function stage() {
    const dialog = await openTeachingImport(page);
    await dialog.getByLabel('เลือกไฟล์แผนการสอน').setInputFiles(input);
    await dialog.getByRole('checkbox', { name: /อนุมัติสร้างรายวิชา/ }).check();
    await dialog.getByLabel(/^คณะ/).selectOption('faculty-001');
    await expect(dialog.getByRole('button', { name: 'ยืนยันนำเข้าแผนการสอน' })).toBeEnabled();
    return dialog;
  }

  const stale = await stage();
  const changed = before.map((course, index) => !index ? { ...course, updatedAt: '2026-12-03T00:00:00.000Z' } : course);
  await page.evaluate((courses) => localStorage.setItem('securelab_courses', JSON.stringify(courses)), changed);
  await stale.getByRole('button', { name: 'ยืนยันนำเข้าแผนการสอน' }).click();
  await expect(stale.getByRole('alert')).toContainText('กรุณาโหลดหน้าใหม่');
  expect(await readStored(page, courseKey)).toEqual(changed);

  await adminCatalog(page);
  const retry = await stage();
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'securelab_courses') throw new DOMException('test quota', 'QuotaExceededError');
      return setItem.call(this, key, value);
    };
  });
  await retry.getByRole('button', { name: 'ยืนยันนำเข้าแผนการสอน' }).click();
  await expect(retry.getByRole('alert')).toContainText('ยังยืนยันการบันทึกไม่ได้');
  await expect(retry.getByRole('status')).toHaveCount(0);
  expect(await readStored(page, courseKey)).toEqual(changed);
  await adminCatalog(page);
  const recovered = (await readStored<Course[]>(page, courseKey)).find((course) => course.courseCode === '00161')!;
  expect(recovered.sections).toHaveLength(1);
  expect(recovered.sections[0]).toMatchObject({ sectionNumber: 19, rosterStatus: 'pending' });
  const repeat = await openTeachingImport(page);
  await repeat.getByLabel('เลือกไฟล์แผนการสอน').setInputFiles(input);
  await repeat.getByRole('button', { name: 'ยืนยันนำเข้าแผนการสอน' }).click();
  await expect(repeat.getByRole('status')).toHaveText('สร้าง 0 รายวิชา · เปิด 0 ตอนเรียน · ข้าม 1 รายการ');
});
