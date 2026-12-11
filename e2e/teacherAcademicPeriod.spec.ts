import { expect, test, type Page } from '@playwright/test';
import { fixtureCourses, fixtureExams } from './fixtures';
import { begin, createCourse, publish, review, schedule, setup, teacherExams } from './crossRoleClosureSupport';

const year = (page: Page) => page.getByLabel('ปีการศึกษา', { exact: true });
const semester = (page: Page) => page.getByLabel('ภาคการศึกษา', { exact: true });
const go = (page: Page, name: string) => page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' })
  .getByRole('button', { name, exact: true }).click();
const coursesPage = (page: Page) => go(page, 'จัดการรายวิชา & กลุ่มเรียน');
const examsPage = (page: Page) => go(page, 'จัดการสอบ');
const row = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name });
const showAll = async (page: Page) => {
  await year(page).selectOption('');
  await semester(page).selectOption('');
};
const currentFilters = async (page: Page, academicYear = '2569', term = '1') => {
  await expect(year(page)).toHaveValue(academicYear);
  await expect(semester(page)).toHaveValue(term);
};

const snapshot = (page: Page) => page.evaluate(() => [
  'securelab_courses', 'securelab_exams', 'securelab_students', 'securelab_academic_state',
  'securelab_seat_assignments', 'securelab_teacher_exam_drafts_v1',
].map((key) => localStorage.getItem(key)));

async function seed(page: Page) {
  const courses = fixtureCourses();
  const exams = fixtureExams(courses);
  const base = exams[0];
  await page.addInitScript(({ courses, exams }) => {
    localStorage.setItem('securelab_courses', JSON.stringify(courses));
    localStorage.setItem('securelab_exams', JSON.stringify(exams));
  }, {
    courses,
    exams: [
      { ...base, examName: 'E2E_PERIOD_CURRENT', examDate: '2031-07-02' },
      { ...base, id: 'e2e-exam-historical', examName: 'E2E_PERIOD_HISTORICAL', examDate: '2031-07-03', sectionId: 'fixture-section-period-2' },
      { ...base, id: 'e2e-exam-summer', examName: 'E2E_PERIOD_SUMMER', examDate: '2031-07-04', sectionId: 'fixture-section-unreferenced' },
      ...exams.filter((exam) => exam.id.startsWith('fixture-')),
    ],
  });
}

const capture = async (page: Page, name: string) => {
  const path = process.env.FE024_SCREENSHOTS;
  if (path) await page.screenshot({ path: `${path}/after-${name}.png`, fullPage: true });
};

const expectNoPageOverflow = async (page: Page) => {
  await expect.poll(() => page.getByRole('main').evaluate((main) =>
    document.documentElement.scrollWidth <= window.innerWidth && main.scrollWidth <= main.clientWidth)).toBe(true);
};

test('assigned course offerings combine periods, search, roles, and effective roster counts', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-09-01T03:00:00Z'));
  await seed(page);
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto('/');
  await page.getByRole('button', { name: /อาจารย์คุมสอบ/ }).click();
  await coursesPage(page);
  const before = await snapshot(page);
  await currentFilters(page);
  const search = page.getByRole('searchbox', { name: 'ค้นหารายวิชา' });
  const course = page.getByRole('article').filter({ hasText: 'CS301' });
  await expect(course).toHaveCount(1);
  await expect(course).toContainText('ผู้สอนหลัก');
  const count = await course.getByText(/ผู้สอนหลัก · \d+ คน/).textContent();
  await capture(page, 'course-current-1440');
  await year(page).selectOption('2568');
  await expect(course).toHaveCount(0);
  await semester(page).selectOption('2');
  await expect(course).toHaveCount(1);
  await expect(course).toContainText('ผู้สอนร่วม');
  await capture(page, 'course-historical-1440');
  await year(page).selectOption('');
  await semester(page).selectOption('');
  await search.fill('Data Structures');
  await expect(course).toHaveCount(3);
  const current = course.filter({ hasText: 'ภาคเรียนที่ 1 / 2569' });
  await expect(course.filter({ hasText: 'ภาคเรียนที่ 2 / 2568' })).toContainText('Sec 1');
  await expect(course.filter({ hasText: 'ภาคฤดูร้อน / 2569' })).toContainText('Sec 9');
  await expect(page.getByText('ตอนเรียนที่พบ').locator('..')).toContainText('4');
  const unique = page.getByText('นักศึกษาไม่ซ้ำ').locator('..').getByText(/^\d+ คน$/);
  const memberships = page.getByText('สมาชิกตอนเรียนรวม').locator('..').getByText(/^\d+ รายการ$/);
  expect(parseInt((await memberships.textContent())!, 10)).toBeGreaterThan(parseInt((await unique.textContent())!, 10));
  await current.getByRole('button', { name: 'ดูรายละเอียด' }).click();
  await expect(page.getByRole('button', { name: /^Sec 1/ })).toContainText(count!.match(/\d+/)![0] + ' คน');
  await page.getByRole('button', { name: /กลับไปรายวิชาของฉัน/ }).click();
  await search.fill('qa998');
  await expect(page.getByText('ไม่พบรายวิชาที่ตรงกับปีการศึกษา ภาคการศึกษา หรือคำค้นหา')).toBeVisible();
  await search.fill('cs301');
  await semester(page).selectOption('summer');
  await expect(course).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await year(page).focus();
  await page.keyboard.press('Tab');
  await expect(semester(page)).toBeFocused();
  await expectNoPageOverflow(page);
  await capture(page, 'course-responsive-390');
  expect(await snapshot(page)).toEqual(before);
});

test('exam filters authorize canonical Section periods and do not change stored records', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-09-01T03:00:00Z'));
  await seed(page);
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto('/');
  await page.getByRole('button', { name: /อาจารย์คุมสอบ/ }).click();
  await examsPage(page);
  const before = await snapshot(page);
  await currentFilters(page);
  await expect(row(page, 'E2E_PERIOD_CURRENT')).toContainText('ภาคเรียนที่ 1 / 2569');
  await expect(row(page, 'E2E_PERIOD_HISTORICAL')).toHaveCount(0);
  await expect(page.getByText('พบ 1 จาก 3 รายการที่มีสิทธิ์ทุกภาคการศึกษา')).toBeVisible();
  await capture(page, 'exams-current-1440');
  await year(page).selectOption('2568');
  await expect(page.getByText('ไม่พบการสอบที่ตรงกับตัวกรอง')).toBeVisible();
  await capture(page, 'exams-empty-1440');
  await semester(page).selectOption('');
  await expect(row(page, 'E2E_PERIOD_HISTORICAL')).toContainText('ภาคเรียนที่ 2 / 2568');
  await capture(page, 'exams-historical-1440');
  const search = page.getByRole('textbox', { name: 'ค้นหาการสอบ' });
  const status = page.getByLabel('สถานะการสอบ', { exact: true });
  const format = page.getByLabel('รูปแบบการสอบ', { exact: true });
  await search.fill('historical');
  await status.selectOption('upcoming');
  await expect(row(page, 'E2E_PERIOD_HISTORICAL')).toBeVisible();
  await status.selectOption('completed');
  await format.selectOption('offline');
  await expect(row(page, 'E2E_PERIOD_HISTORICAL')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'แสดงทั้งหมด', exact: true })).toHaveCount(0);
  await expect(page.getByText('ภาคการศึกษาปัจจุบัน', { exact: true })).toHaveCount(0);
  await showAll(page);
  await currentFilters(page, '', '');
  await expect(search).toHaveValue('historical');
  await expect(status).toHaveValue('completed');
  await expect(format).toHaveValue('offline');
  await page.getByRole('button', { name: 'ล้างตัวกรอง' }).click();
  await expect(search).toHaveValue('');
  await expect(status).toHaveValue('all');
  await expect(format).toHaveValue('all');
  await expect(page.getByText('พบ 3 จาก 3 รายการที่มีสิทธิ์ทุกภาคการศึกษา')).toBeVisible();
  for (const name of ['UNAUTHORIZED_UNIQUE', 'UNRESOLVED_AMBIGUOUS', 'UNRESOLVED_MISSING']) {
    await expect(row(page, 'E2E_' + name)).toHaveCount(0);
  }
  await capture(page, 'exams-all-1440');
  await semester(page).selectOption('summer');
  await expect(row(page, 'E2E_PERIOD_SUMMER')).toBeVisible();
  await expect(row(page, 'E2E_PERIOD_CURRENT')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await year(page).focus();
  await page.keyboard.press('Tab');
  await expect(semester(page)).toBeFocused();
  await year(page).selectOption('2569');
  await semester(page).selectOption('1');
  await currentFilters(page);
  await expect(row(page, 'E2E_PERIOD_CURRENT')).toBeVisible();
  await expectNoPageOverflow(page);
  await capture(page, 'exams-responsive-390');
  expect(await snapshot(page)).toEqual(before);
});

test('Admin assignment and published exam follow the same period through Bangkok rollover', async ({ page }) => {
  test.setTimeout(90_000);
  await setup(page);
  const course = await createCourse(page, 'PA240');
  await teacherExams(page);
  await coursesPage(page);
  await currentFilters(page);
  await expect(page.getByRole('article').filter({ hasText: 'PA240' })).toContainText('Sec 1');
  await examsPage(page);
  await begin(page, course);
  await schedule(page, 'B4-01B');
  await review(page);
  const exam = await publish(page, course.sections[0].id!);
  await expect(row(page, 'PA240')).toContainText('ภาคเรียนที่ 1 / 2569');
  const before = await snapshot(page);
  await semester(page).selectOption('2');
  await expect(row(page, 'PA240')).toHaveCount(0);
  await showAll(page);
  await expect(row(page, 'PA240')).toBeVisible();
  await coursesPage(page);
  await examsPage(page);
  await currentFilters(page);
  await page.clock.setFixedTime(new Date('2026-11-30T17:00:00Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await currentFilters(page, '2569', '2');
  await expect(row(page, 'PA240')).toHaveCount(0);
  await showAll(page);
  await expect(row(page, 'PA240')).toContainText('ภาคเรียนที่ 1 / 2569');
  await coursesPage(page);
  await currentFilters(page, '2569', '2');
  await expect(page.getByRole('article').filter({ hasText: 'PA240' })).toHaveCount(0);
  await semester(page).selectOption('1');
  await expect(page.getByRole('article').filter({ hasText: 'PA240' })).toBeVisible();
  expect(await snapshot(page)).toEqual(before);
  expect(exam.sectionId).toBe(course.sections[0].id);
});
