import { configureOneCohort, createOneSection, openingDialog } from './teachingAssignmentSupport';
import { expect, test, type Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import Papa from 'papaparse';
import type { Course } from '../src/types';
import { fixtureCourses, readStored } from './fixtures';

test.use({ viewport: { width: 1280, height: 960 } });

const csv = (body: string) => 'courseCode,courseName\r\n' + body;
const file = (content: string, name = 'courses.csv') => ({ name, mimeType: 'text/csv', buffer: Buffer.from(content) });

async function catalog(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
  await page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' })
    .getByRole('button', { name: 'จัดการรายวิชาและตอนเรียน' }).click();
}

async function openImport(page: Page, selectScope = true) {
  await page.getByRole('button', { name: 'นำเข้ารายวิชา', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'นำเข้ารายวิชา' });
  if (selectScope) {
    await dialog.getByLabel(/^คณะ/).selectOption('faculty-001');
  }
  return dialog;
}

test('downloads the template and imports only Course Masters, preserving matching records, planning and Section creation', async ({ page }) => {
  test.setTimeout(65_000);
  const courses = fixtureCourses();
  const first = courses.find((course) => course.courseCode === 'QA999')!;
  first.status = 'inactive';
  const second = courses.find((course) => course.courseCode === 'CS301')!;
  await page.addInitScript((items) => {
    if (localStorage.getItem('securelab_courses') === null) localStorage.setItem('securelab_courses', JSON.stringify(items));
  }, courses);
  await catalog(page);
  const keys = ['securelab_students', 'securelab_teachers', 'securelab_exams', 'securelab_mock_auth_users_v1'];
  const unrelatedBefore = await Promise.all(keys.map((key) => readStored(page, key)));
  const before = await readStored<Course[]>(page, 'securelab_courses');
  await page.getByLabel('สถานะ', { exact: true }).selectOption('active');
  const dialog = await openImport(page);
  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('link', { name: 'ดาวน์โหลดไฟล์ตัวอย่าง CSV' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.csv$/);
  const templatePath = test.info().outputPath('course-template.csv');
  await download.saveAs(templatePath);
  const template = await readFile(templatePath, 'utf8');
  expect(template.charCodeAt(0)).toBe(0xFEFF);
  expect(Papa.parse<string[]>(template, { skipEmptyLines: true }).data).toEqual([
    ['courseCode', 'courseName'], ['SAMPLE-101', 'รายวิชาตัวอย่าง'],
  ]);

  const newCourses = [
    ['00140', 'การจัดการข้อมูล'],
    ['FE014-A', 'Security, "Laboratory"'],
    ['FE014-B', 'Software Engineering'],
  ];
  const csvPath = test.info().outputPath('course-mixed.csv');
  await writeFile(csvPath, '\uFEFF' + Papa.unparse([
    ['courseCode', 'courseName'], [' qa999 ', first.courseName], [second.courseCode, second.courseName], ...newCourses,
  ]));
  await dialog.getByLabel('เลือกไฟล์นำเข้ารายวิชา').setInputFiles(csvPath);
  const preview = dialog.getByRole('table', { name: 'ตัวอย่างรายวิชาที่นำเข้า' });
  await expect(preview.getByRole('cell', { name: 'รายวิชาที่มีอยู่แล้ว', exact: true })).toHaveCount(2);
  await expect(preview.getByRole('cell', { name: 'รายวิชาใหม่', exact: true })).toHaveCount(3);
  await expect(preview.getByRole('cell', { name: newCourses[1][1], exact: true })).toBeVisible();
  await dialog.screenshot({ path: test.info().outputPath('course-mixed-preview.png') });
  await dialog.getByRole('button', { name: 'ยืนยันเพิ่ม 3 รายวิชา' }).click();
  await expect(dialog.getByRole('status')).toContainText('เพิ่ม 3 รายวิชา · ข้าม 2 รายการ');
  await dialog.screenshot({ path: test.info().outputPath('course-import-result.png') });
  await dialog.getByRole('button', { name: 'เสร็จสิ้น' }).click();
  const after = await readStored<Course[]>(page, 'securelab_courses');
  expect(after).toHaveLength(before.length + 3);
  const newCodes = newCourses.map(([code]) => code);
  expect(after.filter((course) => !newCodes.includes(course.courseCode))).toEqual(before);
  const added = after.filter((course) => newCodes.includes(course.courseCode));
  expect(new Set(added.map((course) => course.id)).size).toBe(3);
  for (const course of added) {
    expect(course.id).toMatch(/^crs_/);
    expect(course).toMatchObject({ facultyId: 'faculty-001', status: 'active', sections: [] });
    expect(course.departmentId).toBeUndefined();
    expect(course.department).toBe('');
    expect(course.plannedTerms).toBeUndefined();
  }
  expect(await Promise.all(keys.map((key) => readStored(page, key)))).toEqual(unrelatedBefore);
  await catalog(page);
  await expect(page.getByRole('row').filter({ hasText: '00140' })).toContainText('การจัดการข้อมูล');
  const reloaded = await readStored<Course[]>(page, 'securelab_courses');
  expect(reloaded).toEqual(after);
  const repeat = await openImport(page);
  await repeat.getByLabel('เลือกไฟล์นำเข้ารายวิชา').setInputFiles(csvPath);
  await expect(repeat.getByRole('cell', { name: 'รายวิชาที่มีอยู่แล้ว', exact: true })).toHaveCount(5);
  await repeat.getByRole('button', { name: 'ยืนยันผลตรวจรายวิชา' }).click();
  await expect(repeat.getByRole('status')).toContainText('เพิ่ม 0 รายวิชา · ข้าม 5 รายการ');
  await repeat.getByRole('button', { name: 'เสร็จสิ้น' }).click();
  expect(await readStored<Course[]>(page, 'securelab_courses')).toEqual(reloaded);

  await page.getByRole('tab', { name: 'รายวิชาที่เปิดสอน' }).click();
  await page.getByLabel('ปีการศึกษา', { exact: true }).selectOption('2568');
  await page.getByLabel('ภาคการศึกษา', { exact: true }).selectOption('summer');
  await expect(page.getByRole('row').filter({ hasText: '00140' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'รายวิชาทั้งหมด' }).click();
  const master = added.find((course) => course.courseCode === '00140')!;
  await page.getByRole('row').filter({ hasText: '00140' }).getByRole('button', { name: 'เปิดตอนเรียน', exact: true }).click();
  const editor = openingDialog(page);
  await editor.getByLabel('ปีการศึกษา').selectOption('2568');
  await editor.getByLabel('ภาคการศึกษา').selectOption('summer');
  await createOneSection(editor);
  await page.getByRole('tab', { name: 'รายวิชาที่เปิดสอน' }).click();
  const offering = page.getByRole('row').filter({ hasText: '00140' });
  await expect(offering).toContainText('1 ท่าน');
  await configureOneCohort(page, '00140', 'INET-DE-RA');
  const updated = (await readStored<Course[]>(page, 'securelab_courses')).find((course) => course.id === master.id)!;
  expect(updated.sections[0]).toMatchObject({ academicYear: 2568, semester: 'summer', primaryTeacherId: 'tch_0001' });
  await page.screenshot({ path: test.info().outputPath('imported-course-offering.png') });
});

test('blocks invalid and conflicting Course CSV batches and leaves the catalog unchanged on cancel', async ({ page }) => {
  await catalog(page);
  const before = await readStored<Course[]>(page, 'securelab_courses');
  const dialog = await openImport(page, false);
  const upload = dialog.getByLabel('เลือกไฟล์นำเข้ารายวิชา');
  await upload.setInputFiles(file(csv('FE014-VALID,Valid Course')));
  await expect(dialog.getByRole('cell', { name: /กรุณาเลือกคณะ/ })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'ยืนยันผลตรวจรายวิชา' })).toBeDisabled();
  await dialog.getByLabel(/^คณะ/).selectOption('faculty-001');
  await upload.setInputFiles(file(csv('FE014-VALID,Valid Course\r\nCS301,Wrong title\r\nABC!,Invalid code\r\nFE014-EMPTY,\r\nFE014-X,First\r\nfe014-x,Second')));
  await expect(dialog.getByRole('alert')).toContainText('กรุณาแก้ไข 5 รายการ');
  await expect(dialog.getByRole('cell', { name: /ไม่ตรงกับข้อมูลเดิม/ })).toHaveCount(1);
  await expect(dialog.getByRole('cell', { name: /ชื่อวิชาไม่ตรงกัน/ })).toHaveCount(2);
  await expect(dialog.getByRole('cell', { name: /กรุณากรอกชื่อวิชา/ })).toHaveCount(1);
  await expect(dialog.getByRole('button', { name: 'ยืนยันเพิ่ม 1 รายวิชา' })).toBeDisabled();
  await dialog.screenshot({ path: test.info().outputPath('course-import-conflict.png') });
  await upload.setInputFiles(file(csv('FE014-COLS,Too,many')));
  await expect(dialog.getByRole('cell', { name: /2 คอลัมน์/ })).toBeVisible();
  await upload.setInputFiles(file(csv('FE014-MAL,"unclosed')));
  await expect(dialog.getByRole('alert')).toContainText('อ่าน CSV ไม่สำเร็จ');
  await upload.setInputFiles(file('code,name\nA,Name'));
  await expect(dialog.getByRole('alert')).toContainText('หัวคอลัมน์');
  await upload.setInputFiles(file(csv('FE014-VALID,Valid Course'), 'courses.xlsx'));
  await expect(dialog.getByRole('alert')).toContainText('กรุณาเลือกไฟล์ CSV');
  await upload.setInputFiles(file(csv('FE014-VALID,Valid Course')));
  await expect(dialog.getByRole('button', { name: 'ยืนยันเพิ่ม 1 รายวิชา' })).toBeEnabled();
  await dialog.getByRole('button', { name: 'ยกเลิก' }).click();
  await expect(dialog).toBeHidden();
  expect(await readStored<Course[]>(page, 'securelab_courses')).toEqual(before);
});

test('deduplicates equivalent rows and does not report success when the Course journal write fails', async ({ page }) => {
  await catalog(page);
  const before = await readStored<Course[]>(page, 'securelab_courses');
  const dialog = await openImport(page);
  await dialog.getByLabel('เลือกไฟล์นำเข้ารายวิชา').setInputFiles(file(csv('FE014-D,Course\r\n fe014-d , Course ')));
  await expect(dialog.getByRole('cell', { name: 'รายการซ้ำในไฟล์', exact: true })).toHaveCount(1);
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'securelab_pending_commit_v1') throw new DOMException('synthetic quota', 'QuotaExceededError');
      return setItem.call(this, key, value);
    };
  });
  await dialog.getByRole('button', { name: 'ยืนยันเพิ่ม 1 รายวิชา' }).click();
  await expect(dialog.getByRole('alert')).toContainText('ยังยืนยันการบันทึกรายวิชาไม่ได้');
  await expect(dialog.getByRole('status')).toHaveCount(0);
  expect(await readStored<Course[]>(page, 'securelab_courses')).toEqual(before);

  await catalog(page);
  const retry = await openImport(page);
  await retry.getByLabel('เลือกไฟล์นำเข้ารายวิชา').setInputFiles(file(csv('FE014-D,Course\r\n fe014-d , Course ')));
  await retry.getByRole('button', { name: 'ยืนยันเพิ่ม 1 รายวิชา' }).click();
  await expect(retry.getByRole('status')).toContainText('เพิ่ม 1 รายวิชา · ข้าม 1 รายการ');
  expect((await readStored<Course[]>(page, 'securelab_courses')).map((course) => course.courseCode).filter((code) => code === 'FE014-D')).toHaveLength(1);
});

test('a stale Course preview cannot overwrite courses added after preview', async ({ page }) => {
  await catalog(page);
  const dialog = await openImport(page);
  const input = file(csv('FE014-STALE,Course'));
  await dialog.getByLabel('เลือกไฟล์นำเข้ารายวิชา').setInputFiles(input);
  const confirm = dialog.getByRole('button', { name: 'ยืนยันเพิ่ม 1 รายวิชา' });
  await expect(confirm).toBeEnabled();
  const before = await readStored<Course[]>(page, 'securelab_courses');
  const next = [{ ...before[0], id: 'crs_external', courseCode: 'FE014-STALE', code: 'FE014-STALE', courseName: 'Course', name: 'Course', sections: [] }, ...before];
  await page.evaluate((courses) => localStorage.setItem('securelab_courses', JSON.stringify(courses)), next);
  await confirm.click();
  await expect(dialog.getByRole('alert')).toContainText('กรุณาโหลดหน้าใหม่');
  expect(await readStored<Course[]>(page, 'securelab_courses')).toEqual(next);
  await catalog(page);
  const current = await openImport(page);
  await current.getByLabel('เลือกไฟล์นำเข้ารายวิชา').setInputFiles(input);
  await expect(current.getByRole('cell', { name: 'รายวิชาที่มีอยู่แล้ว', exact: true })).toHaveCount(1);
  await page.evaluate((courses) => localStorage.setItem('securelab_courses', JSON.stringify(courses)), before);
  await current.getByRole('button', { name: 'ยืนยันผลตรวจรายวิชา' }).click();
  await expect(current.getByRole('alert')).toContainText('กรุณาโหลดหน้าใหม่');
  await expect(current.getByRole('status')).toHaveCount(0);
  expect(await readStored<Course[]>(page, 'securelab_courses')).toEqual(before);
});
