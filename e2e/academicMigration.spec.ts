import { expect, test, type Page } from '@playwright/test';
import preFe01 from './fixtures/pre-fe01-demo.json' with { type: 'json' };
import legacy from '../src/data/legacyAcademicDemo.json' with { type: 'json' };
import { initialStudents } from '../src/data/initialData';
import { createInitialAcademicState } from '../src/services/academicState';
import type { AcademicState } from '../src/types/academic';
import type { Student, Teacher } from '../src/types';
import type { MockAuthUser } from '../src/types/auth';
import { readStored } from './fixtures';

const keys = { academic: 'securelab_academic_state', students: 'securelab_students', teachers: 'securelab_teachers', auth: 'securelab_mock_auth_users_v1' };
const academicBefore = () => JSON.parse(preFe01.securelab_academic_state) as AcademicState;
const raw = (academic = academicBefore(), students = legacy.students) => ({
  ...preFe01, [keys.academic]: JSON.stringify(academic), [keys.students]: JSON.stringify(students), [keys.teachers]: JSON.stringify(legacy.teachers),
});
async function install(page: Page, values = raw()) {
  await page.addInitScript((fixture) => {
    for (const [key, value] of Object.entries(fixture)) {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }
  }, values);
}

async function openAcademic(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
  await page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' }).getByRole('button', { name: 'จัดการคณะและกลุ่มเรียน' }).click();
}

async function assertTarget(page: Page) {
  const stored = await readStored<AcademicState>(page, keys.academic);
  const expected = createInitialAcademicState();
  expect(stored.faculties).toEqual(expected.faculties);
  expect(stored.departments).toEqual(expected.departments);
  expect(stored.majors).toEqual(expect.arrayContaining(expected.majors));
  expect(stored.majors).toHaveLength(5);
  expect(stored.classGroups).toEqual(expected.classGroups);
  for (const [label, count] of [['คณะ', 1], ['ภาควิชา', 1], ['สาขาวิชา', 5]]) {
    const card = page.locator('span').filter({ hasText: new RegExp('^จำนวน' + label + '$') }).locator('../..');
    await expect(card.locator('strong')).toHaveText(String(count));
    await expect(page.getByRole('tab', { name: new RegExp('^' + label + '.*' + count + '$') })).toBeVisible();
  }
  await page.getByRole('tab', { name: /^ภาควิชา/ }).click();
  await expect(page.getByRole('row').nth(1)).toContainText('ภาควิชาเทคโนโลยีสารสนเทศ');
  await expect(page.getByRole('row').nth(1)).toContainText('5');
  await page.getByRole('tab', { name: /^สาขาวิชา/ }).click();
  await expect(page.getByRole('row')).toHaveCount(6);
  for (const major of expected.majors) {
    const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: major.code, exact: true }) });
    await expect(row).toContainText(major.name);
    await expect(row).toContainText(expected.departments[0].name);
  }
}

test('v5 browser snapshot converges on the exact fresh academic catalog and preserves identities and history on reload', async ({ page }) => {
  test.setTimeout(55_000);
  const source = academicBefore();
  expect([source.faculties.length, source.departments.length, source.majors.length, source.classGroups.length]).toEqual([1, 3, 5, 10]);
  await install(page);
  await openAcademic(page);
  await assertTarget(page);
  const students = await readStored<Student[]>(page, keys.students);
  expect(students.map(({ id, email, studentCode, majorId, classGroupId, admissionYear }) => ({ id, email, studentCode, majorId, classGroupId, admissionYear })))
    .toEqual(initialStudents.map(({ id, email, studentCode, majorId, classGroupId, admissionYear }) => ({ id, email, studentCode, majorId, classGroupId, admissionYear })));
  const teachers = await readStored<Teacher[]>(page, keys.teachers);
  expect(teachers[1]).toMatchObject({ id: 'tch_0002', departmentId: 'department_it' });
  const accounts = await readStored<MockAuthUser[]>(page, keys.auth);
  const registered = accounts.find((r) => r.id === 'auth_student_registered');
  const baseline = JSON.parse(preFe01.securelab_mock_auth_users_v1).find((record: MockAuthUser) => record.id === 'auth_student_registered');
  expect(registered).toEqual({ ...baseline, email: 's6710123457@email.kmutnb.ac.th' });
  for (const key of ['securelab_exams', 'securelab_seat_assignments', 'securelab_submissions', 'securelab_violations'] as const) {
    expect(await readStored(page, key)).toEqual(JSON.parse(preFe01[key]));
  }
  const expectedCourses = (JSON.parse(preFe01.securelab_courses) as import('../src/types').Course[]).map((course) => ({
    ...course,
    sections: course.sections.map((section) => ({ ...section, rosterStatus: 'configured' })),
  }));
  expect(await readStored(page, 'securelab_courses')).toEqual(expectedCourses);
  const state = await readStored(page, keys.academic);
  await page.reload();
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
  await page.getByLabel('บัญชีทดสอบ').selectOption(registered!.email);
  await page.getByLabel('รหัสผ่าน SecureLab').fill(baseline.mockPassword);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
  await expect(page.getByText('เข้าสู่ระบบ Mockup สำเร็จ')).toBeVisible();
  await page.getByRole('button', { name: 'ไปยังข้อมูลการสอบและระเบียบห้องสอบ' }).click();
  await expect(page.getByText('ขั้นตอนที่ 3 จาก 4', { exact: false })).toBeVisible();
  expect(await readStored(page, keys.academic)).toEqual(state);
  expect(await readStored(page, keys.students)).toEqual(students);
  expect(await readStored(page, 'securelab_courses')).toEqual(expectedCourses);

  await page.goto('/');
  await page.getByRole('button', { name: 'ลงทะเบียน', exact: true }).click();
  await page.getByLabel('บัญชีทดสอบ').selectOption('s6701011500167@email.kmutnb.ac.th');
  await page.getByRole('button', { name: 'ยืนยันบัญชี Google (จำลอง)' }).click();
  await expect(page.getByRole('heading', { name: 'ตั้งรหัสผ่านสำหรับ SecureLab' })).toBeVisible();
  await page.goto('/');
  await page.getByRole('button', { name: /อาจารย์คุมสอบ/ }).click();
  await page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' }).getByRole('button', { name: /จัดการรายวิชา/ }).click();
  await page.getByLabel('ปีการศึกษา', { exact: true }).selectOption('');
  await page.getByLabel('ภาคการศึกษา', { exact: true }).selectOption('');
  await expect(page.getByText('CS301', { exact: true })).toBeVisible();
});

test('fresh context renders the same target catalog', async ({ page }) => {
  await openAcademic(page);
  await assertTarget(page);
});

test('migration preserves custom hierarchy and unresolved modified academic references', async ({ page }) => {
  const academic = academicBefore();
  const [faculty] = academic.faculties;
  academic.faculties.push({ ...faculty, id: 'own-faculty', code: 'CUSTOM' });
  academic.departments.push({ ...academic.departments[0], id: 'own-dept', facultyId: 'own-faculty' });
  academic.majors.push({ ...academic.majors[0], id: 'own-major', departmentId: 'own-dept' });
  const modified = academic.majors.find((major) => major.id === 'prog_004')!;
  modified.name = 'สาขาที่ผู้ดูแลแก้ไข';
  const custom = { ...legacy.students[2], id: 'own-student', studentCode: '6709990001', email: 's6709990001@email.kmutnb.ac.th' };
  const customStudent = { ...custom, id: 'own-major-student', studentCode: '6709990002', email: 's6709990002@email.kmutnb.ac.th', majorId: 'own-major', classGroupId: undefined };
  await install(page, raw(academic, [...legacy.students, custom, customStudent]));
  await openAcademic(page);
  await expect(page.getByRole('status').filter({ hasText: 'prog_004' })).toBeVisible();
  const state = await readStored<AcademicState>(page, keys.academic);
  expect(state.majors).toEqual(expect.arrayContaining([modified, academic.majors.at(-1)]));
  expect(state.faculties).toContainEqual(academic.faculties.at(-1));
  expect(state.departments).toContainEqual(academic.departments.at(-1));
  expect((await readStored<Student[]>(page, keys.students)).find((item) => item.id === custom.id)).toEqual(custom);
  expect((await readStored<Student[]>(page, keys.students)).find((item) => item.id === customStudent.id)?.majorId).toBe('own-major');
  await page.getByRole('button', { name: 'เพิ่มคณะ', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/รหัส/).fill('QA11');
  await dialog.getByLabel(/ชื่อ/).fill('คณะทดสอบหลังย้ายข้อมูล');
  await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: 'คณะทดสอบหลังย้ายข้อมูล' })).toBeVisible();
});

test('v6 interrupted journal shows recovery, then replays migration and stays idempotent', async ({ page }) => {
  await install(page);
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'securelab_academic_state' && !sessionStorage.getItem('fe011-allow-replay') && localStorage.getItem('securelab_pending_commit_v1')) {
        throw new DOMException('synthetic write interruption', 'QuotaExceededError');
      }
      return original.call(this, key, value);
    };
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'โหลดหน้าใหม่', exact: true })).toBeVisible();
  expect(await readStored(page, keys.academic)).toEqual(academicBefore());
  expect(await page.evaluate(() => localStorage.getItem('securelab_academic_schema_version'))).toBe('5');
  expect(await readStored(page, 'securelab_pending_commit_v1')).toMatchObject({ securelab_academic_schema_version: '6' });
  await page.evaluate(() => sessionStorage.setItem('fe011-allow-replay', '1'));
  await openAcademic(page);
  await assertTarget(page);
  expect(await readStored(page, 'securelab_pending_commit_v1')).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('securelab_academic_schema_version'))).toBe('7');
});
