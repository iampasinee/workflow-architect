import { openSectionRowAction } from './teachingAssignmentSupport';
import { expect, test } from '@playwright/test';
import type { Course, ExamSession, SeatAssignment, Submission } from '../src/types';
import { installFixture, readStored } from './fixtures';

async function openAdminCourses(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
  await page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' }).getByRole('button', { name: 'จัดการรายวิชาและตอนเรียน' }).click();
  await page.getByRole('tab', { name: 'ตอนเรียน', exact: true }).click();
  await page.getByLabel('ปีการศึกษา', { exact: true }).selectOption('');
  await page.getByLabel('ภาคการศึกษา', { exact: true }).selectOption('');
}

test('Admin removing a Co-Teacher blocks saving the open Teacher draft', async ({ page }, info) => {
  await page.clock.setFixedTime(new Date('2026-01-15T05:00:00Z'));
  await installFixture(page);
  await page.goto('/');
  await page.getByRole('button', { name: /อาจารย์คุมสอบ/ }).click();
  await page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' }).getByRole('button', { name: 'จัดการสอบ', exact: true }).click();
  await page.getByRole('button', { name: 'สร้างการสอบ', exact: true }).first().click();
  await page.getByLabel('รายวิชา *').selectOption('crs_0001');
  await page.getByLabel('Section *').selectOption('fixture-section-period-2');
  const exams = await readStored(page, 'securelab_exams');
  const admin = await page.context().newPage();
  try {
    await openAdminCourses(admin);
    const row = admin.getByRole('row').filter({ hasText: 'CS301' }).filter({ hasText: 'ภาคเรียนที่ 2 / 2568' });
    await openSectionRowAction(admin, row, 'แก้ไข');
    const dialog = admin.getByRole('dialog', { name: 'แก้ไขตอนเรียน' });
    await dialog.getByRole('checkbox', { name: /Anucha Wichaidee/ }).uncheck();
    await dialog.getByRole('button', { name: 'เปิดตอนเรียน' }).click();
    await expect(dialog).toBeHidden();
    const courses = await readStored<Course[]>(admin, 'securelab_courses');
    expect(courses[0].sections.find(({ id }) => id === 'fixture-section-period-2')?.coTeacherIds).not.toContain('tch_0001');
    await page.getByRole('button', { name: 'บันทึกร่าง' }).click();
    await expect(page.getByText('บันทึกร่างไม่สำเร็จ', { exact: true })).toBeVisible();
    expect(await readStored(page, 'securelab_teacher_exam_drafts_v1')).toBeNull();
    expect(await readStored(page, 'securelab_exams')).toEqual(exams);
    await page.screenshot({ path: info.outputPath('stale-teacher-draft.png') });
  } finally { await admin.close(); }
});

for (const status of ['upcoming', 'in_progress', 'completed'] as const) {
  test(`Admin rejects ${status} Exam Section reassignment without partial persistence`, async ({ page }) => {
    const { exams } = await installFixture(page, status);
    await openAdminCourses(page);
    await expect.poll(async () => (await readStored<ExamSession[]>(page, 'securelab_exams'))?.length).toBe(exams.length);
    await page.getByPlaceholder('ค้นหาด้วยรหัสวิชา หรือชื่อวิชา...').fill('CS301');
    const row = page.getByRole('row').filter({ hasText: 'CS301' }).filter({ hasText: 'ภาคเรียนที่ 1 / 2569' }).filter({ hasText: 'ตอนเรียนที่ 1' });
    await expect(row).toHaveCount(1);
    await openSectionRowAction(page, row, 'แก้ไข');
    const dialog = page.getByRole('dialog', { name: 'แก้ไขตอนเรียน' });
    const before = {
      courses: await readStored<Course[]>(page, 'securelab_courses'),
      exams: await readStored<ExamSession[]>(page, 'securelab_exams'),
      seats: await readStored<SeatAssignment[]>(page, 'securelab_seat_assignments'),
      submissions: await readStored<Submission[]>(page, 'securelab_submissions'),
    };
    await dialog.getByLabel(/รายวิชา \(Course\)/).selectOption('fixture-course-target');
    await dialog.getByRole('button', { name: 'เปิดตอนเรียน' }).click();
    await expect(dialog.getByRole('alert')).toContainText('ไม่สามารถย้ายตอนเรียนไปยังรายวิชาอื่นได้');
    expect(await readStored<Course[]>(page, 'securelab_courses')).toEqual(before.courses);
    expect(await readStored<ExamSession[]>(page, 'securelab_exams')).toEqual(before.exams);
    expect(await readStored<SeatAssignment[]>(page, 'securelab_seat_assignments')).toEqual(before.seats);
    expect(await readStored<Submission[]>(page, 'securelab_submissions')).toEqual(before.submissions);
    await page.reload();
    expect(await readStored<Course[]>(page, 'securelab_courses')).toEqual(before.courses);
    expect(await readStored<ExamSession[]>(page, 'securelab_exams')).toEqual(before.exams);
  });
}

test('Admin can move unreferenced Section and edit within its Course', async ({ page }) => {
  await installFixture(page);
  await openAdminCourses(page);
  await page.getByPlaceholder('ค้นหาด้วยรหัสวิชา หรือชื่อวิชา...').fill('CS301');
  const row = page.getByRole('row').filter({ hasText: 'CS301' }).filter({ hasText: 'ตอนเรียนที่ 9' });
  await expect(row).toHaveCount(1);
  await openSectionRowAction(page, row, 'แก้ไข');
  const dialog = page.getByRole('dialog', { name: 'แก้ไขตอนเรียน' });
  await dialog.getByLabel(/หมายเลขตอนเรียน/).fill('10');
  await dialog.getByRole('button', { name: 'เปิดตอนเรียน' }).click();
  await expect(dialog).toBeHidden();
  let courses = await readStored<Course[]>(page, 'securelab_courses');
  expect(courses[0].sections.find((section) => section.id === 'fixture-section-unreferenced')?.sectionNo).toBe('10');
  await page.getByPlaceholder('ค้นหาด้วยรหัสวิชา หรือชื่อวิชา...').fill('CS301');
  const updated = page.getByRole('row').filter({ hasText: 'CS301' }).filter({ hasText: 'ตอนเรียนที่ 10' });
  await openSectionRowAction(page, updated, 'แก้ไข');
  await dialog.getByLabel(/รายวิชา \(Course\)/).selectOption('fixture-course-target');
  await dialog.getByLabel('ทั้งหมดในปีที่เข้าศึกษา').first().check();
  await dialog.getByRole('button', { name: 'เปิดตอนเรียน' }).click();
  await expect(dialog).toBeHidden();
  courses = await readStored<Course[]>(page, 'securelab_courses');
  expect(courses.find((course) => course.id === 'fixture-course-target')?.sections.some((section) => section.id === 'fixture-section-unreferenced')).toBe(true);
});
