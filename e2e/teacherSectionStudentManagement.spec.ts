import { expect, test, type Page } from '@playwright/test';
import { openExamSeating } from './crossRoleClosureSupport';
import { fixtureCourses, fixtureExams, readStored } from './fixtures';
import { adminCatalog, openSectionRowAction } from './teachingAssignmentSupport';
import { studentRow, studentsPage } from './studentAcceptanceSupport';
import { initialStudents, initialSubmissions } from '../src/data/initialData';
import { initialMockAuthUsers, mockAuthStorageKey } from '../src/services/authState';
import { studentMatchesSection } from '../src/services/courseState';
import type { AuditLog, Course, ExamSession, Student } from '../src/types';

const courseCode = 'FE025QA';
const courseId = 'fe025-course';
const targetId = 'fe025-target';
const siblingId = 'fe025-sibling';
const coursesKey = 'securelab_courses';
const examsKey = 'securelab_exams';
const studentsKey = 'securelab_students';
const auditKey = 'securelab_audit_log';
const seatsKey = 'securelab_seat_assignments';
const submissionsKey = 'securelab_submissions';
const unknown = '0000000000000';
const capture = async (page: Page, name: string) => {
  if (process.env.FE025_SCREENSHOTS) await page.screenshot({ path: `${process.env.FE025_SCREENSHOTS}/${name}.png` });
};
const captureRefinement = async (page: Page, name: string) => {
  if (process.env.FE0251_SCREENSHOTS) await page.screenshot({ path: `${process.env.FE0251_SCREENSHOTS}/${name}.png` });
};

const student = (id: string) => initialStudents.find((entry) => entry.id === id)!;
const existingCohort = student('std_0001');
const inactive = student('std_0003');
const targetCohort = [{ majorId: existingCohort.majorId!, admissionYear: existingCohort.admissionYear!, classGroupIds: [existingCohort.classGroupId!] }];
const fixtureBase = fixtureCourses()[0].sections[0];
const target = {
  ...fixtureBase, id: targetId, courseId, academicYear: 2569, semester: 1 as const, sectionNo: '1', sectionNumber: 1,
  teacherId: 'tch_0002', primaryTeacherId: 'tch_0002', coTeacherIds: ['tch_0001'], cohorts: targetCohort,
  rosterStatus: 'configured' as const, includedStudentIds: [], excludedStudentIds: [],
};
const [explicitMember, otherSection, first, second] = initialStudents.filter((entry) =>
  entry.accountStatus === 'active' && !studentMatchesSection(entry, target));

async function seed(page: Page, statusFixture = false) {
  await page.clock.setFixedTime(new Date('2026-09-01T03:00:00Z'));
  const catalog = fixtureCourses();
  const course: Course = {
    ...catalog[0], id: courseId, courseCode, code: courseCode, courseName: 'ทดสอบจัดรายชื่อนักศึกษา', name: 'ทดสอบจัดรายชื่อนักศึกษา',
    sections: [
      { ...target, includedStudentIds: [explicitMember.id, ...(statusFixture ? [inactive.id, 'std_0005'] : [])] },
      { ...target, id: siblingId, sectionNo: '2', sectionNumber: 2, cohorts: [], includedStudentIds: [otherSection.id] },
    ],
  };
  const template = {
    ...fixtureExams(catalog)[0], courseId, sectionId: targetId, sectionNo: '1', eligibleStudentIds: undefined,
    examDate: '2031-07-02', startTime: '09:00', endTime: '11:00', status: 'upcoming' as const,
  };
  const baseSeat = { studentId: existingCohort.id, seatNo: 'A1' };
  const frozen = { ...template, id: 'fe025-frozen', examName: 'FE025 Frozen', status: 'completed' as const, examDate: '2026-08-31' };
  const running = { ...template, id: 'fe025-running', examName: 'FE025 Running', status: 'in_progress' as const,
    examDate: '2026-09-01', startTime: '00:00', endTime: '23:59' };
  const explicit = { ...template, id: 'fe025-subset', examName: 'FE025 Subset', importedStudentIds: [existingCohort.id] };
  const whole = { ...template, id: 'fe025-whole', examName: 'FE025 Whole', importedStudentIds: undefined };
  await page.addInitScript((values) => {
    for (const [key, value] of Object.entries(values)) {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(value));
    }
  }, {
    [coursesKey]: [...catalog, course],
    [examsKey]: [frozen, running, explicit, whole],
    [seatsKey]: [frozen, running, explicit, whole].map(({ id }) => ({ ...baseSeat, examId: id })),
    [submissionsKey]: [{ ...initialSubmissions[0], examId: frozen.id, studentId: existingCohort.id }],
    ...(statusFixture ? { [mockAuthStorageKey]: initialMockAuthUsers.map((account) => account.subjectId === existingCohort.id
      ? { ...account, registered: false, faceEnrollmentStatus: 'verified_mock' } : account) } : {}),
  });
}

async function openRoster(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /อาจารย์คุมสอบ/ }).click();
  await page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' }).getByRole('button', { name: /จัดการรายวิชา/ }).click();
  await expect(page.getByLabel('ปีการศึกษา', { exact: true })).toHaveValue('2569');
  await expect(page.getByLabel('ภาคการศึกษา', { exact: true })).toHaveValue('1');
  await page.getByRole('article').filter({ hasText: courseCode }).getByRole('button', { name: 'ดูรายละเอียด' }).click();
}

const openAdd = async (page: Page) => {
  await page.getByRole('button', { name: 'เพิ่มนักศึกษา', exact: true }).click();
  return page.getByRole('dialog', { name: 'เพิ่มนักศึกษาเข้า Section' });
};
const rosterRow = (page: Page, entry: Student) => page.getByRole('table').getByRole('row').filter({ hasText: entry.studentCode });
const currentCourse = async (page: Page) => (await readStored<Course[]>(page, coursesKey)).find(({ id }) => id === courseId)!;
const additions = async (page: Page) => (await readStored<AuditLog[]>(page, auditKey)).filter((event) => event.eventType === 'section_students_added');
const fullCsv = (...codes: string[]) => '\uFEFFstudent_id\r\n' + codes.join('\r\n') + '\r\n';
const upload = (page: Page, content: string, name = 'section-roster.csv') => page.getByLabel('เลือกไฟล์ CSV', { exact: true })
  .setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(content, 'utf8') });

async function withdrawAssignment(page: Page) {
  const admin = await page.context().newPage();
  try {
    await admin.clock.setFixedTime(new Date('2026-09-01T03:00:00Z'));
    await adminCatalog(admin);
    await admin.getByRole('tab', { name: 'ตอนเรียน', exact: true }).click();
    await openSectionRowAction(admin, admin.getByRole('row').filter({ hasText: courseCode }).filter({ hasText: 'ตอนเรียนที่ 1' }), 'แก้ไข');
    const edit = admin.getByRole('dialog', { name: 'แก้ไขตอนเรียน' });
    await edit.getByRole('checkbox', { name: /Anucha Wichaidee/ }).uncheck();
    await edit.getByRole('button', { name: 'เปิดตอนเรียน' }).click();
    await expect(edit).toBeHidden();
    const saved = await currentCourse(admin);
    expect(saved.sections.find(({ id }) => id === targetId)?.coTeacherIds).not.toContain('tch_0001');
    return saved;
  } finally {
    await admin.close();
  }
}

test('Teacher searches, selects and confirms multiple Students with stable IDs and retains Section movement', async ({ page }) => {
  test.setTimeout(60_000);
  await seed(page);
  await openRoster(page);
  await expect(page.getByLabel('กรองการลงทะเบียนนักศึกษา')).toHaveCount(0);
  await expect(rosterRow(page, existingCohort)).toBeVisible();
  await expect(rosterRow(page, explicitMember)).toBeVisible();
  await capture(page, 'after-section-roster');
  const rosterSearch = page.getByRole('searchbox', { name: /ค้นหานักศึกษาใน Section/ });
  await rosterSearch.fill(existingCohort.studentCode);
  await expect(rosterRow(page, explicitMember)).toHaveCount(0);
  await rosterSearch.clear();
  const before = await currentCourse(page);
  const dialog = await openAdd(page);
  const search = dialog.getByRole('searchbox');
  const rowCheckbox = (entry: Student) => dialog.getByRole('checkbox', { name: new RegExp(entry.studentCode) });
  await expect(dialog.getByRole('tab', { name: 'ค้นหาและเลือกนักศึกษา' })).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByRole('tab', { name: 'นำเข้าจากไฟล์ CSV' })).toBeVisible();
  await expect(search).toBeFocused();
  await capture(page, 'add-student-modal');
  for (const member of [existingCohort, explicitMember]) {
    await search.fill(member.studentCode);
    await expect(rowCheckbox(member)).toBeDisabled();
  }
  await search.fill(inactive.studentCode);
  await expect(rowCheckbox(inactive)).toBeDisabled();
  await search.fill(first.studentCode);
  await rowCheckbox(first).check();
  await search.fill(second.email);
  await dialog.getByRole('button', { name: 'เลือกทั้งหมดที่แสดง' }).click();
  await expect(dialog.getByText('เลือกแล้ว 2 คน')).toBeVisible();
  await search.fill(first.fullName);
  await expect(rowCheckbox(first)).toBeChecked();
  await capture(page, 'multiple-selection');
  await dialog.getByRole('button', { name: new RegExp('เอา ' + first.studentCode) }).click();
  await expect(dialog.getByText('เลือกแล้ว 1 คน')).toBeVisible();
  await dialog.getByRole('button', { name: 'ล้างรายการที่เลือก' }).click();
  await expect(dialog.getByText('เลือกแล้ว 0 คน')).toBeVisible();
  await rowCheckbox(first).check();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'เพิ่มนักศึกษา', exact: true })).toBeFocused();
  expect(await currentCourse(page)).toEqual(before);
  await openAdd(page);
  await expect(dialog.getByText('เลือกแล้ว 0 คน')).toBeVisible();
  await search.fill(first.studentCode);
  await rowCheckbox(first).check();
  await search.fill(second.fullName);
  await rowCheckbox(second).check();
  await dialog.getByRole('button', { name: 'เพิ่มนักศึกษา 2 คน', exact: true }).click();
  await expect(rosterRow(page, first)).toHaveCount(0);
  expect(await currentCourse(page)).toEqual(before);
  await dialog.getByRole('button', { name: 'ยืนยันเพิ่ม 2 คน' }).click();
  await expect(dialog).toBeHidden();
  await expect(rosterRow(page, first)).toBeVisible();
  await expect(rosterRow(page, second)).toBeVisible();
  expect(await additions(page)).toMatchObject([{ actorId: 'tch_0001', sectionId: targetId, studentIds: [first.id, second.id], rosterSource: 'manual', result: 'success' }]);
  await capture(page, 'updated-roster');
  await page.getByRole('button', { name: /^Sec 2/ }).click();
  await expect(rosterRow(page, otherSection)).toBeVisible();
  await rosterRow(page, otherSection).getByRole('button', { name: /การจัดการ/ }).click();
  await page.getByRole('menuitem', { name: 'ย้ายตอนเรียน' }).click();
  const move = page.getByRole('dialog', { name: 'ย้ายนักศึกษา', exact: true });
  await move.getByLabel('ไปยัง').selectOption(targetId);
  await move.getByRole('button', { name: 'ยืนยันการย้าย' }).click();
  await expect(rosterRow(page, otherSection)).toHaveCount(0);
  await page.getByRole('button', { name: /^Sec 1/ }).click();
  await expect(rosterRow(page, otherSection)).toBeVisible();
  await openRoster(page);
  await expect(rosterRow(page, first)).toHaveCount(1);
  await expect(rosterRow(page, second)).toHaveCount(1);
  await capture(page, 'reload-roster');
});

test('Teacher CSV previews every outcome, commits eligible rows once and Admin reads the same roster', async ({ page }) => {
  test.setTimeout(60_000);
  await seed(page);
  await openRoster(page);
  const before = await currentCourse(page);
  const masters = await readStored(page, studentsKey);
  const dialog = await openAdd(page);
  const tab = dialog.getByRole('tab', { name: 'ค้นหาและเลือกนักศึกษา' });
  await tab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByRole('tab', { name: 'นำเข้าจากไฟล์ CSV' })).toBeFocused();
  const download = page.waitForEvent('download');
  await dialog.getByRole('link', { name: 'ดาวน์โหลดตัวอย่าง CSV' }).click();
  const template = await download;
  const contents = await (await template.createReadStream()).toArray();
  expect(Buffer.concat(contents).toString('utf8')).toMatch(/^\uFEFFstudent_id\r\n\d{13}\r\n\d{13}\r\n$/);
  await capture(page, 'csv-template');
  await upload(page, fullCsv(first.studentCode, otherSection.studentCode, unknown, inactive.studentCode, 'bad'));
  const preview = dialog.getByRole('table', { name: 'ตัวอย่างนำเข้า CSV' });
  for (const label of ['ไม่พบนักศึกษา', 'นักศึกษาไม่มีสิทธิ์', 'รายชื่อขัดแย้งกับตอนเรียนอื่น', 'ข้อมูลไม่ถูกต้อง']) {
    await expect(preview.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(dialog.getByRole('button', { name: 'ยืนยันนำเข้า 1 คน' })).toBeDisabled();
  await capture(page, 'csv-conflict');
  expect(await currentCourse(page)).toEqual(before);
  expect(await readStored(page, studentsKey)).toEqual(masters);
  await upload(page, `student_id,email\r\n${first.studentCode},${second.email}\r\n`);
  await expect(preview.getByText('ข้อมูลตัวตนขัดแย้ง', { exact: true })).toBeVisible();
  const importCsv = fullCsv(first.studentCode, existingCohort.studentCode, second.studentCode, first.studentCode, explicitMember.studentCode);
  await upload(page, importCsv);
  await expect(preview.getByText('อยู่ในตอนเรียนแล้ว', { exact: true })).toHaveCount(2);
  await expect(preview.getByText('แถวซ้ำในไฟล์', { exact: true })).toHaveCount(1);
  const summary = dialog.getByLabel('สรุปผลตรวจ CSV');
  await expect(summary.getByText('แถวทั้งหมด').locator('..').locator('dd')).toHaveText('5');
  await expect(summary.getByText('พร้อมเพิ่ม').locator('..').locator('dd')).toHaveText('2');
  await capture(page, 'csv-preview-existing-members');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(dialog.getByRole('button', { name: 'ยืนยันนำเข้า 2 คน' })).toBeInViewport();
  await expect.poll(() => dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await capture(page, 'csv-responsive-390');
  await page.setViewportSize({ width: 1440, height: 950 });
  await dialog.getByRole('button', { name: 'ยืนยันนำเข้า 2 คน' }).click();
  await expect(dialog).toBeHidden();
  await expect(rosterRow(page, first)).toBeVisible();
  await expect(rosterRow(page, second)).toBeVisible();
  const committed = await currentCourse(page);
  expect(committed.sections[0].includedStudentIds).toEqual([explicitMember.id, first.id, second.id]);
  expect(await additions(page)).toMatchObject([{ sectionId: targetId, studentIds: [first.id, second.id], rosterSource: 'csv', result: 'success' }]);
  await openAdd(page);
  await dialog.getByRole('tab', { name: 'นำเข้าจากไฟล์ CSV' }).click();
  await upload(page, importCsv);
  await expect(preview.getByText('อยู่ในตอนเรียนแล้ว', { exact: true })).toHaveCount(4);
  await expect(dialog.getByRole('button', { name: 'ยืนยันนำเข้า 0 คน' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'ยกเลิก' }).click();
  expect(await currentCourse(page)).toEqual(committed);
  const admin = await page.context().newPage();
  await admin.clock.setFixedTime(new Date('2026-09-01T03:00:00Z'));
  await adminCatalog(admin);
  await admin.getByRole('tab', { name: 'ตอนเรียน', exact: true }).click();
  const section = admin.getByRole('row').filter({ hasText: courseCode }).filter({ hasText: 'ตอนเรียนที่ 1' });
  await openSectionRowAction(admin, section, 'จัดการรายชื่อนักศึกษา');
  const adminTable = admin.getByRole('dialog', { name: 'จัดการรายชื่อนักศึกษา' }).getByRole('table');
  for (const item of [first, second, explicitMember, existingCohort]) await expect(adminTable.getByText(item.studentCode, { exact: true })).toBeVisible();
  await admin.close();
  expect(await readStored(page, studentsKey)).toEqual(masters);
});

test('Teacher stale confirmation fails after Admin withdraws the target Section assignment', async ({ page }) => {
  await seed(page);
  await openRoster(page);
  const dialog = await openAdd(page);
  await dialog.getByRole('searchbox').fill(first.studentCode);
  await dialog.getByRole('checkbox', { name: new RegExp(first.studentCode) }).check();
  await dialog.getByRole('button', { name: 'เพิ่มนักศึกษา 1 คน', exact: true }).click();
  const afterAdmin = await withdrawAssignment(page);
  await dialog.getByRole('button', { name: 'ยืนยันเพิ่ม 1 คน' }).click();
  await expect(dialog.getByRole('alert')).toContainText('ข้อมูลในแท็บอื่นเปลี่ยนแล้ว');
  expect(await currentCourse(page)).toEqual(afterAdmin);
  expect(await additions(page)).toHaveLength(0);
  await openRoster(page);
  await expect(page.getByRole('button', { name: /^Sec 1/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Sec 2/ })).toBeVisible();
});

test('Teacher addition journals roster, frozen eligibility and audit with recovery and preserves upcoming seat review', async ({ page }) => {
  test.setTimeout(60_000);
  await seed(page);
  await openRoster(page);
  const beforeExams = await readStored<ExamSession[]>(page, examsKey);
  const beforeSeats = await readStored(page, seatsKey);
  const beforeSubmissions = await readStored(page, submissionsKey);
  const beforeMasters = await readStored(page, studentsKey);
  const dialog = await openAdd(page);
  await dialog.getByRole('tab', { name: 'นำเข้าจากไฟล์ CSV' }).click();
  await upload(page, fullCsv(first.studentCode, second.studentCode));
  await page.evaluate((blockedKey) => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === blockedKey) throw new DOMException('synthetic quota failure', 'QuotaExceededError');
      return setItem.call(this, key, value);
    };
  }, examsKey);
  await dialog.getByRole('button', { name: 'ยืนยันนำเข้า 2 คน' }).click();
  await expect(dialog.getByRole('alert')).toContainText('ยังยืนยันการบันทึกรายชื่อไม่ได้');
  await expect(page.getByText('เพิ่มนักศึกษาเข้า Section แล้ว', { exact: true })).toHaveCount(0);
  expect(await additions(page)).toHaveLength(0);
  await openRoster(page);
  await expect(rosterRow(page, first)).toBeVisible();
  await expect(rosterRow(page, second)).toBeVisible();
  const recovered = await readStored<ExamSession[]>(page, examsKey);
  for (const id of ['fe025-frozen', 'fe025-running']) {
    const before = beforeExams.find((exam) => exam.id === id)!;
    const after = recovered.find((exam) => exam.id === id)!;
    expect(after.eligibleStudentIds).toContain(existingCohort.id);
    expect(after.eligibleStudentIds).not.toContain(first.id);
    expect(after.eligibleStudentIds).not.toContain(second.id);
    expect({ ...after, eligibleStudentIds: before.eligibleStudentIds }).toEqual(before);
  }
  expect(recovered.find(({ id }) => id === 'fe025-subset')?.importedStudentIds).toEqual([existingCohort.id]);
  expect(recovered.find(({ id }) => id === 'fe025-whole')?.eligibleStudentIds).toBeUndefined();
  expect(await readStored(page, seatsKey)).toEqual(beforeSeats);
  expect(await readStored(page, submissionsKey)).toEqual(beforeSubmissions);
  expect(await readStored(page, studentsKey)).toEqual(beforeMasters);
  expect(await additions(page)).toHaveLength(1);
  await openExamSeating(page, 'fe025-subset');
  await expect(page.getByText(/ผู้มีสิทธิ์สอบยังไม่มีที่นั่ง/)).toHaveCount(0);
  await page.getByRole('button', { name: 'กลับไปยังรายละเอียดการสอบ' }).click();
  await page.getByRole('button', { name: 'ย้อนกลับ', exact: true }).click();
  await openExamSeating(page, 'fe025-whole');
  await expect(page.getByText(/ผู้มีสิทธิ์สอบยังไม่มีที่นั่ง/)).toBeVisible();
  expect(await readStored(page, seatsKey)).toEqual(beforeSeats);
});

test('Teacher roster and Admin show the same three statuses and filters preserve membership', async ({ page }) => {
  test.setTimeout(60_000);
  await seed(page, true);
  await page.setViewportSize({ width: 1440, height: 950 });
  await openRoster(page);
  const captureKeys = [studentsKey, coursesKey, mockAuthStorageKey, examsKey, seatsKey, submissionsKey];
  const snapshot = () => Promise.all(captureKeys.map((key) => readStored(page, key)));
  const before = await snapshot();
  await expect(page.getByRole('columnheader')).toHaveText([
    'รหัสนักศึกษา', 'ชื่อ-นามสกุล', 'สาขาวิชา', 'ปีที่เข้าศึกษา / ชั้นปี', 'กลุ่มเรียน',
    'สถานะ', 'การลงทะเบียน', 'การลงทะเบียนใบหน้า', 'การจัดการ',
  ]);
  for (const old of ['ตามกลุ่มเรียนปกติ', 'เพิ่มรายบุคคล', 'นักศึกษาใน Section']) {
    await expect(page.getByText(old, { exact: true })).toHaveCount(0);
  }
  await expect(page.getByText('กลุ่มเรียน', { exact: true })).toHaveCount(1);
  await expect(page.getByText('สถานะใบหน้าเป็นข้อมูลจำลอง')).toBeVisible();
  const status = page.getByLabel('สถานะ', { exact: true });
  const registration = page.getByLabel('การลงทะเบียน', { exact: true });
  const face = page.getByLabel('การลงทะเบียนใบหน้า', { exact: true });
  const switcher = page.getByRole('button', { name: /^Sec 1/ });
  const count = await switcher.textContent();
  for (const control of [status, registration, face]) {
    await expect(control).toHaveValue('');
    await expect(control.locator('option:checked')).toHaveText('ทั้งหมด');
  }
  const compareWithAdmin = async () => {
    const admin = await page.context().newPage();
    try {
      await studentsPage(admin);
      for (const entry of [existingCohort, student('std_0002'), inactive, student('std_0005')]) {
        await admin.getByRole('textbox', { name: 'ค้นหานักศึกษา', exact: true }).fill(entry.studentCode);
        const teacherCells = await rosterRow(page, entry).getByRole('cell').allTextContents();
        const adminCells = await studentRow(admin, entry.studentCode).getByRole('cell').allTextContents();
        expect(teacherCells.slice(5, 8)).toEqual(adminCells.slice(6, 9));
      }
    } finally { await admin.close(); }
  };
  await compareWithAdmin();
  await expect(rosterRow(page, existingCohort).getByRole('cell').nth(6)).toHaveText('ยังไม่ลงทะเบียน');
  await expect(rosterRow(page, existingCohort).getByRole('cell').nth(7)).toHaveText('ลงทะเบียนแล้ว');
  await status.selectOption('suspended');
  await expect(rosterRow(page, inactive)).toBeVisible();
  await expect(rosterRow(page, existingCohort)).toHaveCount(0);
  await status.selectOption('graduated_inactive');
  await expect(rosterRow(page, student('std_0005'))).toBeVisible();
  await status.selectOption('');
  await registration.selectOption('yes');
  await expect(rosterRow(page, student('std_0002'))).toBeVisible();
  await expect(rosterRow(page, existingCohort)).toHaveCount(0);
  await registration.selectOption('');
  await face.selectOption('yes');
  await expect(rosterRow(page, existingCohort)).toBeVisible();
  await expect(rosterRow(page, inactive)).toHaveCount(0);
  await status.selectOption('active');
  await registration.selectOption('no');
  const search = page.getByRole('searchbox', { name: /ค้นหานักศึกษาใน Section/ });
  await search.fill(existingCohort.studentCode);
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);
  await expect(rosterRow(page, existingCohort)).toBeVisible();
  await expect(switcher).toHaveText(count!);
  await captureRefinement(page, 'combined-status-filters');
  await page.getByRole('button', { name: /^Sec 2/ }).click();
  await expect(page.getByText('ไม่พบนักศึกษาที่ตรงกับตัวกรองในตอนเรียนนี้')).toBeVisible();
  await expect(switcher).toHaveText(count!);
  await switcher.click();
  await expect(rosterRow(page, existingCohort)).toBeVisible();
  expect(await snapshot()).toEqual(before);
  await page.setViewportSize({ width: 390, height: 844 });
  await status.focus();
  await page.keyboard.press('Tab');
  await expect(registration).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(face).toBeFocused();
  const region = page.getByRole('region', { name: 'ตารางรายชื่อนักศึกษา' });
  await expect.poll(() => region.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  await expect.poll(() => page.getByRole('main').evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await captureRefinement(page, 'roster-responsive-390');
  await page.setViewportSize({ width: 1440, height: 950 });
  await openRoster(page);
  await compareWithAdmin();
});

const openRemoval = async (page: Page, entry = existingCohort) => {
  await rosterRow(page, entry).getByRole('button', { name: /การจัดการ/ }).click();
  await page.getByRole('menuitem', { name: 'นำออกจากตอนเรียน' }).click();
  return page.getByRole('dialog', { name: 'ยืนยันการนำออกจากตอนเรียน' });
};

test('Teacher removes cohort and explicit members after confirmation while preserving historical exams', async ({ page }) => {
  test.setTimeout(60_000);
  await seed(page, true);
  await page.setViewportSize({ width: 1440, height: 950 });
  await openRoster(page);
  const before = await currentCourse(page);
  const preserved = [studentsKey, mockAuthStorageKey, seatsKey, submissionsKey];
  const evidence = () => Promise.all(preserved.map((key) => readStored(page, key)));
  const beforeEvidence = await evidence();
  const beforeExams = await readStored<ExamSession[]>(page, examsKey);
  const trigger = rosterRow(page, existingCohort).getByRole('button', { name: /การจัดการ/ });
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  for (const name of ['ย้ายตอนเรียน', 'นำออกจากตอนเรียน']) {
    await expect(page.getByRole('menuitem', { name }).locator('svg')).toBeVisible();
    await expect(page.getByRole('menuitem', { name })).toBeVisible();
  }
  await captureRefinement(page, 'move-remove-menu');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: 'นำออกจากตอนเรียน' })).toBeFocused();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'ยืนยันการนำออกจากตอนเรียน' });
  await expect(dialog).toContainText(existingCohort.studentCode);
  await expect(dialog).toContainText(existingCohort.fullName);
  await expect(dialog).toContainText(courseCode);
  await expect(dialog).toContainText('ตอนเรียนที่ 1');
  await captureRefinement(page, 'remove-confirmation');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  expect(await currentCourse(page)).toEqual(before);
  for (const entry of [existingCohort, explicitMember]) {
    await openRemoval(page, entry);
    await dialog.getByRole('button', { name: 'นำออกจากตอนเรียน', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(rosterRow(page, entry)).toHaveCount(0);
  }
  const after = await currentCourse(page);
  expect(after.sections[0].excludedStudentIds).toEqual([existingCohort.id]);
  expect(after.sections[0].includedStudentIds).toEqual(before.sections[0].includedStudentIds!.filter((id) => id !== explicitMember.id));
  expect(after.sections[0].cohorts).toEqual(before.sections[0].cohorts);
  expect(after.sections[1]).toEqual(before.sections[1]);
  const afterExams = await readStored<ExamSession[]>(page, examsKey);
  for (const exam of afterExams) {
    const original = beforeExams.find(({ id }) => id === exam.id)!;
    if (['fe025-frozen', 'fe025-running'].includes(exam.id)) {
      expect(exam.eligibleStudentIds).toEqual(expect.arrayContaining([existingCohort.id, explicitMember.id]));
      expect({ ...exam, eligibleStudentIds: original.eligibleStudentIds }).toEqual(original);
    } else expect(exam).toEqual(original);
  }
  expect(await evidence()).toEqual(beforeEvidence);
  const removalEvents = (await readStored<AuditLog[]>(page, auditKey)).filter((event) => event.eventType === 'section_student_removed');
  expect(removalEvents).toHaveLength(2);
  for (const event of removalEvents) expect(event).toMatchObject({ actorId: 'tch_0001', sectionId: targetId, result: 'success' });
  await openExamSeating(page, 'fe025-whole');
  await expect(page.getByText(/ที่นั่ง A1 มีผู้ที่ไม่มีสิทธิ์เข้าสอบในรอบนี้/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'ยกเลิกการจัดที่นั่ง A1' })).toBeVisible();
  await openRoster(page);
  await expect(rosterRow(page, existingCohort)).toHaveCount(0);
  await expect(rosterRow(page, explicitMember)).toHaveCount(0);
  await openAdd(page);
  await expect(page.getByRole('tab', { name: 'นำเข้าจากไฟล์ CSV' })).toBeVisible();
  await captureRefinement(page, 'existing-add-import');
});

test('Teacher stale removal remains blocked after Admin withdraws the assignment', async ({ page }) => {
  await seed(page);
  await openRoster(page);
  const dialog = await openRemoval(page);
  const afterAdmin = await withdrawAssignment(page);
  // Admin's own Section commit can freeze eligible exam rosters.
  const examBefore = await readStored(page, examsKey);
  const auditBefore = await readStored(page, auditKey);
  await dialog.getByRole('button', { name: 'นำออกจากตอนเรียน', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('ข้อมูลในแท็บอื่นเปลี่ยนแล้ว');
  expect(await currentCourse(page)).toEqual(afterAdmin);
  expect(await readStored(page, examsKey)).toEqual(examBefore);
  expect(await readStored(page, auditKey)).toEqual(auditBefore);
});
