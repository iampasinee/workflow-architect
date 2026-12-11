import { expect, test, type Locator, type Page } from '@playwright/test';
import type { Course, ExamSession } from '../src/types';
import { createInitialAcademicState } from '../src/services/academicState';
import { fixtureCourses, installFixture, readStored } from './fixtures';
import { adminCatalog, advanceOpening, createOneSection, openSectionRowAction, openingDialog, selectPrimaryTeacher } from './teachingAssignmentSupport';

test.use({ viewport: { width: 1365, height: 977 } });

const catalogKey = 'securelab_courses';
const yearKey = 'securelab_current_academic_year';
const courseRow = (page: Page, code: string) => page.getByRole('row').filter({ hasText: code });
async function launchFor(page: Page, code: string) {
  await courseRow(page, code).getByRole('button', { name: 'เปิดตอนเรียน', exact: true }).click();
  return openingDialog(page);
}
async function previewOne(dialog: Locator) {
  await selectPrimaryTeacher(dialog);
  for (let step = 0; step < 2; step++) await advanceOpening(dialog);
}

test('FA-05–12,17,19 searchable Teacher and multi-course batch previews per-Section options and saves atomically', async ({ page }) => {
  test.setTimeout(80_000);
  await installFixture(page);
  await adminCatalog(page);
  const before = await readStored<Course[]>(page, catalogKey);
  const examsBefore = await readStored<ExamSession[]>(page, 'securelab_exams');
  const cancelled = await launchFor(page, 'QA999');
  await previewOne(cancelled);
  await expect(cancelled.getByText('1 รายวิชา · 1 ตอนเรียนใหม่')).toBeVisible();
  await cancelled.getByRole('button', { name: 'ยกเลิก', exact: true }).click();
  expect(await readStored(page, catalogKey)).toEqual(before);

  await page.getByRole('button', { name: 'เปิดตอนเรียนใหม่', exact: true }).click();
  const dialog = openingDialog(page);
  await expect(dialog.getByLabel('ปีการศึกษา')).toHaveValue('2569');
  await dialog.getByLabel('ภาคการศึกษา').selectOption('1');
  await dialog.getByLabel('ค้นหาอาจารย์ผู้สอนหลัก').fill('anucha.w@');
  await expect(dialog.getByRole('radio')).toHaveCount(1);
  await dialog.getByRole('radio', { name: /Anucha/ }).check();
  await advanceOpening(dialog);
  await dialog.getByLabel('ค้นหารายวิชาที่จะเปิด').fill('Data Structures');
  await dialog.getByRole('button', { name: 'เพิ่มรายวิชา CS301' }).click();
  await expect(dialog.getByRole('button', { name: 'เพิ่มรายวิชา CS301' })).toBeDisabled();
  await dialog.getByLabel('ค้นหารายวิชาที่จะเปิด').fill('QA999');
  await dialog.getByRole('button', { name: 'เพิ่มรายวิชา QA999' }).click();
  await dialog.getByRole('button', { name: 'นำรายวิชา QA999 ออก' }).click();
  await dialog.getByRole('button', { name: 'เพิ่มรายวิชา QA999' }).click();
  await dialog.getByLabel('จำนวนตอนเรียนใหม่ CS301').fill('2');
  await expect(dialog.getByLabel('หมายเลขตอนเรียน CS301 รายการ 1')).toHaveValue('3');
  await expect(dialog.getByLabel('หมายเลขตอนเรียน CS301 รายการ 2')).toHaveValue('4');
  await expect(dialog.getByLabel('หมายเลขตอนเรียน QA999 รายการ 1')).toHaveValue('1');
  await expect(dialog.getByLabel('หมายเลขตอนเรียน CS301 รายการ 2')).toHaveAttribute('readonly', '');
  const source = dialog.getByRole('rowgroup', { name: /^CS301/ });
  await source.getByText('ผู้สอนร่วมทุกตอนเรียน', { exact: true }).click();
  const global = source.getByRole('group', { name: 'อาจารย์ผู้สอนร่วมทุกตอนเรียน', exact: true });
  await global.getByLabel('ค้นหาอาจารย์ผู้สอนร่วมทุกตอนเรียน').fill('Kanchana');
  await expect(global.getByRole('checkbox', { name: /Anucha/ })).toHaveCount(0);
  await global.getByRole('checkbox', { name: /Kanchana/ }).check();
  await source.getByRole('button', { name: 'ใช้กับทุกตอนเรียนของวิชานี้' }).click();
  await source.getByText('ตอนเรียนที่ 4 · ผู้สอนร่วม 1 คน', { exact: true }).click();
  await source.getByRole('group', { name: 'อาจารย์ผู้สอนร่วม ตอนเรียนที่ 4', exact: true }).getByRole('checkbox', { name: /Kanchana/ }).uncheck();
  await dialog.screenshot({ path: test.info().outputPath('assignment-table.png') });
  await advanceOpening(dialog);
  await expect(dialog.getByText('2 รายวิชา · 3 ตอนเรียนใหม่')).toBeVisible();
  await expect(dialog.getByText(/ผู้สอนร่วม · Dr. Kanchana/)).toHaveCount(1);
  await expect(dialog.getByText('ผู้สอนร่วม · ไม่มี', { exact: true })).toHaveCount(2);
  await expect(dialog.getByText(/ยังไม่ได้จัดรายชื่อ/)).toHaveCount(3);
  expect(await readStored(page, catalogKey)).toEqual(before);
  await dialog.screenshot({ path: test.info().outputPath('batch-preview.png') });
  await dialog.getByRole('button', { name: 'ยืนยันเปิด 3 ตอนเรียน' }).click();
  await expect(dialog).toBeHidden();
  const after = await readStored<Course[]>(page, catalogKey);
  const newSections = after.flatMap((course) => course.sections).filter((section) => section.id?.startsWith('sec_'));
  expect(newSections.map(({ sectionNumber, primaryTeacherId, coTeacherIds, cohorts, rosterStatus }) =>
    [sectionNumber, primaryTeacherId, coTeacherIds, cohorts, rosterStatus])).toEqual([
    [3, 'tch_0001', ['tch_0002'], [], 'pending'], [4, 'tch_0001', [], [], 'pending'], [1, 'tch_0001', [], [], 'pending'],
  ]);
  expect(new Set(newSections.map((section) => section.id)).size).toBe(3);
  expect(after.length).toBe(before.length);
  for (const course of before) {
    const saved = after.find((candidate) => candidate.id === course.id)!;
    expect(saved.sections.filter((section) => !section.id?.startsWith('sec_'))).toEqual(course.sections);
    expect(saved.departmentId).toBe(course.departmentId);
    expect(saved.plannedTerms).toEqual(course.plannedTerms);
  }
  expect(await readStored(page, 'securelab_exams')).toEqual(examsBefore);
  await adminCatalog(page);
  expect(await readStored(page, catalogKey)).toEqual(after);
  await page.getByRole('tab', { name: 'รายวิชาที่เปิดสอน' }).click();
  await page.getByLabel('ภาคการศึกษา', { exact: true }).selectOption('1');
  await expect(courseRow(page, 'CS301')).toContainText('2 ท่าน');
  await expect(courseRow(page, 'CS301')).toContainText('จัดรายชื่อแล้ว 2/4 ตอนเรียน');
  await expect(courseRow(page, 'QA999')).toContainText('ยังไม่ได้จัดรายชื่อ 1 ตอนเรียน');
  await page.screenshot({ path: test.info().outputPath('offering-progress.png') });
});

test('FA-13–16,18,19 pending roster grants no Student exam, then deferred matches appear across roles', async ({ page }) => {
  test.setTimeout(85_000);
  const fixture = await installFixture(page);
  await adminCatalog(page);
  await createOneSection(await launchFor(page, 'QA999'));
  const course = (await readStored<Course[]>(page, catalogKey)).find((item) => item.courseCode === 'QA999')!;
  const sectionId = course.sections[0].id;
  const currentExams = await readStored<ExamSession[]>(page, 'securelab_exams');
  const exam: ExamSession = {
    ...fixture.exams[0], id: 'fe015-roster-test-exam', examName: 'Synthetic deferred roster',
    sectionId, sectionNo: '1', courseId: course.id, examDate: '2090-01-02', status: 'upcoming', eligibleStudentIds: undefined,
  };
  await page.evaluate((exams) => localStorage.setItem('securelab_exams', JSON.stringify(exams)), [...currentExams, exam]);
  async function studentExamCount(expectedCount: number) {
    await page.goto('/');
    await page.getByRole('button', { name: /นักศึกษา \(เคยลงทะเบียนแล้ว\)/ }).click();
    await page.getByRole('button', { name: 'ไปยังข้อมูลการสอบและระเบียบห้องสอบ' }).click();
    await expect(page.getByRole('combobox', { name: 'รอบสอบที่มีสิทธิ์' }).locator('option[value="fe015-roster-test-exam"]')).toHaveCount(expectedCount);
  }
  await studentExamCount(0);
  await page.goto('/');
  await page.getByRole('button', { name: /อาจารย์คุมสอบ/ }).click();
  const nav = page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' });
  await nav.getByRole('button', { name: /จัดการรายวิชา/ }).click();
  await expect(page.getByText('QA999', { exact: true })).toBeVisible();
  await adminCatalog(page);
  await page.getByRole('tab', { name: 'ตอนเรียน', exact: true }).click();
  await page.getByPlaceholder('ค้นหาด้วยรหัสวิชา หรือชื่อวิชา...').fill('QA999');
  const row = courseRow(page, 'QA999');
  await page.getByLabel('สถานะการจัดรายชื่อ').selectOption('pending');
  await expect(row).toContainText('ยังไม่ได้จัดรายชื่อ');
  await expect(row).toContainText('0 คน');
  await openSectionRowAction(page, row, 'จัดการรายชื่อนักศึกษา');
  const rosterHome = page.getByRole('dialog', { name: 'จัดการรายชื่อนักศึกษา' });
  await expect(rosterHome.getByText('ยังไม่มีนักศึกษาในตอนเรียน')).toBeVisible();
  await rosterHome.getByRole('button', { name: 'จัดการกลุ่มและข้อยกเว้นเดิม' }).click();
  const roster = page.getByRole('dialog', { name: 'จัดการกลุ่มและข้อยกเว้นเดิม' });
  await expect(roster.getByText(/ยังไม่มีผู้มีสิทธิ์สอบ/)).toBeVisible();
  await roster.getByRole('button', { name: 'บันทึกรายชื่อ' }).click();
  await expect(row).toHaveCount(0);
  await page.getByLabel('สถานะการจัดรายชื่อ').selectOption('configured');
  await expect(row).toContainText('จัดรายชื่อแล้ว');
  await expect(row).toContainText('0 คน');
  await openSectionRowAction(page, row, 'จัดการรายชื่อนักศึกษา');
  await rosterHome.getByRole('button', { name: 'จัดการกลุ่มและข้อยกเว้นเดิม' }).click();
  await roster.getByRole('checkbox', { name: 'INET-DE-RA', exact: true }).check();
  await roster.screenshot({ path: test.info().outputPath('deferred-roster.png') });
  await roster.getByRole('button', { name: 'บันทึกรายชื่อ' }).click();
  await expect(row).toContainText('INET-DE-RA');
  await expect(row).not.toContainText('0 คน');
  await studentExamCount(1);
  const stored = (await readStored<Course[]>(page, catalogKey)).find((item) => item.id === course.id)!;
  expect(stored.sections[0]).toMatchObject({ id: sectionId, rosterStatus: 'configured' });
  expect((await readStored<ExamSession[]>(page, 'securelab_exams')).find((item) => item.id === exam.id)?.sectionId).toBe(sectionId);
});

test('automatic calendar crosses Bangkok boundaries, keeps an open draft and historical filters, and ignores legacy settings', async ({ page }) => {
  test.setTimeout(65_000);
  const seeded = fixtureCourses();
  seeded[0].plannedTerms = [{ academicYear: 2555, semester: 2 }, { academicYear: 2574, semester: 'summer' }];
  await page.addInitScript((records) => {
    if (!localStorage.getItem('securelab_courses')) localStorage.setItem('securelab_courses', JSON.stringify(records));
    localStorage.setItem('securelab_current_academic_year', '2551');
    localStorage.setItem('securelab_planning_academic_year', '2590');
  }, seeded);
  await page.clock.install({ time: new Date('2026-11-30T16:00:00Z') });
  await adminCatalog(page);
  await page.getByRole('tab', { name: 'รายวิชาที่เปิดสอน' }).click();
  const years = page.getByLabel('ปีการศึกษา', { exact: true });
  const semesters = page.getByLabel('ภาคการศึกษา', { exact: true });
  await expect(years).toHaveValue('2569');
  await expect(semesters).toHaveValue('1');
  for (const year of [2555, 2568, 2569, 2574]) await expect(years.locator(`option[value="${year}"]`)).toHaveCount(1);
  for (const year of [2570, 2590]) await expect(years.locator(`option[value="${year}"]`)).toHaveCount(0);
  await expect(semesters.getByRole('option')).toHaveText(['ภาคเรียนที่ 1', 'ภาคเรียนที่ 2', 'ภาคฤดูร้อน']);
  await expect(page.getByRole('button', { name: 'ตั้งปีการศึกษา', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'เพิ่มแผนเปิดสอน', exact: true })).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('after-period-controls.png') });
  await page.getByRole('button', { name: 'เปิดตอนเรียนใหม่', exact: true }).click();
  const draft = openingDialog(page);
  await expect(draft.getByText('ขั้นที่ 1 จาก 3')).toBeVisible();
  await expect(draft.getByLabel('ภาคการศึกษา')).toHaveValue('1');
  await page.clock.setSystemTime(new Date('2026-11-30T16:59:58Z'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.clock.runFor(2500);
  await expect(draft.getByLabel('ภาคการศึกษา')).toHaveValue('1');
  await draft.getByRole('button', { name: 'ยกเลิก' }).click();
  await expect(semesters).toHaveValue('2');
  await years.selectOption('2574');
  await semesters.selectOption('summer');
  await expect(courseRow(page, 'CS301')).toContainText('วางแผนเปิดสอน');
  await expect(courseRow(page, 'CS301').getByRole('button', { name: 'เพิ่มตอนเรียน' })).toBeDisabled();
  await years.selectOption('2555');
  await page.clock.setSystemTime(new Date('2027-05-31T16:59:58Z'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.clock.runFor(2500);
  await expect(years).toHaveValue('2555');
  await expect(years.locator('option[value="2570"]')).toHaveCount(1);
  await adminCatalog(page);
  await page.getByRole('tab', { name: 'รายวิชาที่เปิดสอน' }).click();
  await expect(years).toHaveValue('2570');
  await expect(semesters).toHaveValue('1');
  expect(await readStored(page, yearKey)).toBe(2551);
});

test('FA-01/02 import into Faculty without Departments and reject the same code under another Faculty', async ({ page }) => {
  const academic = createInitialAcademicState();
  academic.faculties.push({ ...academic.faculties[0], id: 'fe015-faculty', code: 'FE015', name: 'คณะทดสอบ' });
  await page.addInitScript((state) => {
    if (!localStorage.getItem('securelab_academic_state')) localStorage.setItem('securelab_academic_state', JSON.stringify(state));
  }, academic);
  await adminCatalog(page);
  await page.getByRole('button', { name: 'นำเข้ารายวิชา', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'นำเข้ารายวิชา' });
  await dialog.getByLabel(/^คณะ/).selectOption('fe015-faculty');
  await expect(dialog.getByLabel(/^ภาควิชา/)).toHaveCount(0);
  const input = { name: 'faculty-only.csv', mimeType: 'text/csv', buffer: Buffer.from('courseCode,courseName\n00155,รายวิชาคณะทดสอบ') };
  await dialog.getByLabel('เลือกไฟล์นำเข้ารายวิชา').setInputFiles(input);
  await expect(dialog.getByRole('cell', { name: '00155', exact: true })).toBeVisible();
  await dialog.screenshot({ path: test.info().outputPath('faculty-only-import.png') });
  await dialog.getByRole('button', { name: 'ยืนยันเพิ่ม 1 รายวิชา' }).click();
  await dialog.getByRole('button', { name: 'เสร็จสิ้น' }).click();
  await adminCatalog(page);
  await courseRow(page, '00155').getByRole('button', { name: 'แก้ไข', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'แก้ไขรายวิชา' });
  await expect(editor.getByLabel(/^ภาควิชาที่รับผิดชอบ/)).toHaveValue('');
  await editor.getByLabel(/^ชื่อวิชา/).fill('ชื่อรายวิชาที่แก้ไข');
  await editor.getByRole('button', { name: 'บันทึกรายวิชา' }).click();
  const created = (await readStored<Course[]>(page, catalogKey)).find((course) => course.courseCode === '00155')!;
  expect(created.facultyId).toBe('fe015-faculty');
  expect(created.departmentId).toBeUndefined();
  expect(created.courseName).toBe('ชื่อรายวิชาที่แก้ไข');
  await page.getByRole('button', { name: 'นำเข้ารายวิชา', exact: true }).click();
  await dialog.getByLabel(/^คณะ/).selectOption('faculty-001');
  await dialog.getByLabel('เลือกไฟล์นำเข้ารายวิชา').setInputFiles({ ...input, buffer: Buffer.from('courseCode,courseName\n00155,ชื่อรายวิชาที่แก้ไข') });
  await expect(dialog.getByRole('cell', { name: /คณะไม่ตรงกับข้อมูลเดิม/ })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'ยืนยันผลตรวจรายวิชา' })).toBeDisabled();
});

test('FA-20 teaching batch rejects stale preview and persistence failure without partial records', async ({ page }) => {
  test.setTimeout(60_000);
  await installFixture(page);
  await adminCatalog(page);
  const dialog = await launchFor(page, 'QA999');
  await previewOne(dialog);
  const before = await readStored<Course[]>(page, catalogKey);
  const changed = before.map((course) => course.courseCode === 'QA999' ? { ...course, status: 'inactive' } : course);
  await page.evaluate((records) => localStorage.setItem('securelab_courses', JSON.stringify(records)), changed);
  await dialog.getByRole('button', { name: 'ยืนยันเปิด 1 ตอนเรียน' }).click();
  await expect(dialog.getByRole('alert')).toContainText('กรุณาโหลดหน้าใหม่');
  expect(await readStored(page, catalogKey)).toEqual(changed);
  await page.evaluate((records) => localStorage.setItem('securelab_courses', JSON.stringify(records)), before);
  await adminCatalog(page);
  const retry = await launchFor(page, 'QA999');
  await selectPrimaryTeacher(retry);
  await advanceOpening(retry);
  await retry.getByLabel('จำนวนตอนเรียนใหม่ QA999').fill('2');
  await advanceOpening(retry);
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'securelab_pending_commit_v1') throw new DOMException('test quota', 'QuotaExceededError');
      return setItem.call(this, key, value);
    };
  });
  await retry.getByRole('button', { name: 'ยืนยันเปิด 2 ตอนเรียน' }).click();
  await expect(retry.getByRole('alert')).toContainText('ยังยืนยันการบันทึกไม่ได้');
  await expect(retry).toBeVisible();
  expect(await readStored(page, catalogKey)).toEqual(before);
});

test('read-only Wizard numbers are recalculated only after a stale draft is restored for review', async ({ page }) => {
  test.setTimeout(60_000);
  await page.clock.setFixedTime(new Date('2026-12-03T04:00:00Z'));
  await installFixture(page);
  await adminCatalog(page);
  const first = await launchFor(page, 'QA999');
  await previewOne(first);
  await expect(first.getByText('ตอนเรียนที่ 1', { exact: true })).toBeVisible();
  const before = await readStored<Course[]>(page, catalogKey);
  const existing = before[0].sections[0];
  const next = before.map((course) => course.courseCode === 'QA999' ? {
    ...course, sections: [{ ...existing, id: 'externally-allocated-section-1', courseId: course.id, sectionNumber: 1, sectionNo: '1',
      academicYear: 2569, semester: 2, primaryTeacherId: 'tch_0001', coTeacherIds: [], rosterStatus: 'pending', cohorts: [] }],
  } : course);
  await page.evaluate((records) => localStorage.setItem('securelab_courses', JSON.stringify(records)), next);
  await first.getByRole('button', { name: 'ยืนยันเปิด 1 ตอนเรียน' }).click();
  await expect(first.getByRole('alert')).toContainText('กรุณาโหลดหน้าใหม่');
  expect(await readStored(page, catalogKey)).toEqual(next);
  await first.getByRole('button', { name: 'เก็บร่างและโหลดข้อมูลล่าสุด' }).click();
  await adminCatalog(page);
  const recovered = await launchFor(page, 'QA999');
  await expect(recovered.getByText(/คำนวณหมายเลขจากข้อมูลล่าสุดแล้ว/)).toBeVisible();
  await expect(recovered.getByLabel('หมายเลขตอนเรียน QA999 รายการ 1')).toHaveValue('2');
  await advanceOpening(recovered);
  await expect(recovered.getByText('ตอนเรียนที่ 2', { exact: true })).toBeVisible();
  await recovered.getByRole('button', { name: 'ยืนยันเปิด 1 ตอนเรียน' }).click();
  await expect(recovered).toBeHidden();
  expect((await readStored<Course[]>(page, catalogKey)).find((course) => course.courseCode === 'QA999')!.sections.map((section) => section.sectionNumber)).toEqual([1, 2]);
});

test('the assignment table scrolls horizontally and vertically inside the mobile dialog', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
  await page.getByRole('button', { name: 'เปิดเมนูผู้ดูแลระบบ', exact: true }).click();
  await page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' }).getByRole('button', { name: 'จัดการรายวิชาและตอนเรียน' }).click();
  const dialog = await launchFor(page, 'CS301');
  await selectPrimaryTeacher(dialog);
  await advanceOpening(dialog);
  await dialog.getByLabel('จำนวนตอนเรียนใหม่ CS301').fill('20');
  const area = dialog.getByLabel('เลื่อนตารางรายวิชาและตอนเรียน');
  const scroll = await area.evaluate((element) => ({
    horizontal: element.scrollWidth > element.clientWidth,
    vertical: element.scrollHeight > element.clientHeight,
    pageFits: document.documentElement.scrollWidth <= window.innerWidth,
  }));
  expect(scroll).toEqual({ horizontal: true, vertical: true, pageFits: true });
  await expect(dialog.getByRole('button', { name: /^ถัดไป/ })).toBeVisible();
  await dialog.screenshot({ path: test.info().outputPath('mobile-assignment-table.png') });
});
