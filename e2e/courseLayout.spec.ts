import { expect, test, type Locator } from '@playwright/test';
import { installFixture, readStored } from './fixtures';
import { advanceOpening, openingDialog } from './teachingAssignmentSupport';
import { createInitialAcademicState } from '../src/services/academicState';

test('Section academic filters cascade without retaining a hidden major', async ({ page }) => {
  const academic = createInitialAcademicState();
  const department = academic.departments.find(item => academic.majors.some(major => major.departmentId === item.id))!;
  const major = academic.majors.find(item => item.departmentId === department.id)!;
  academic.departments.push({ ...department, id: 'fixture-empty-department', code: 'EMPTY', name: 'Fixture Empty' });
  await page.addInitScript(state => localStorage.setItem('securelab_academic_state', JSON.stringify(state)), academic);
  await page.goto('/');
  await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
  await page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' })
    .getByRole('button', { name: 'จัดการรายวิชาและตอนเรียน' }).click();
  await page.getByRole('tab', { name: 'ตอนเรียน', exact: true }).click();
  const faculty = page.getByRole('combobox', { name: 'คณะ', exact: true });
  const branch = page.getByRole('combobox', { name: 'ภาควิชา', exact: true });
  const program = page.getByRole('combobox', { name: 'สาขาวิชา', exact: true });
  await expect(branch).toBeEnabled();
  await faculty.selectOption(department.facultyId);
  await branch.selectOption(department.id);
  await expect(program).toHaveCount(1);
  await expect(page.locator('select[aria-label="คณะ"] + select[aria-label="ภาควิชา"] + select[aria-label="สาขาวิชา"]')).toHaveCount(1);
  await program.selectOption(major.id);
  await faculty.selectOption('');
  await expect(branch).toHaveValue(department.id);
  await expect(program).toHaveValue(major.id);
  await branch.selectOption('fixture-empty-department');
  await expect(program).toHaveCount(0);
  await branch.selectOption(department.id);
  await expect(program).toHaveValue('');
  await page.setViewportSize({ width: 390, height: 900 });
  const [left, right] = await Promise.all([branch.boundingBox(), program.boundingBox()]);
  expect(right!.y).toBeGreaterThanOrEqual(left!.y + left!.height);
});

async function expectFilterLayout(first: Locator, second: Locator, search: Locator, stacked: boolean) {
  const [left, right, searchBox] = (await Promise.all([first.boundingBox(), second.boundingBox(), search.boundingBox()])).map((box) => box!);
  for (const box of [left, right]) {
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.width).toBeGreaterThan(0);
  }
  if (stacked) {
    expect(right.y).toBeGreaterThanOrEqual(left.y + left.height);
    expect(right.x).toBe(left.x);
    expect(right.width).toBe(left.width);
    return;
  }
  expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);
  expect(Math.abs(right.y + right.height - left.y - left.height)).toBeLessThanOrEqual(1);
  expect(searchBox.width).toBeGreaterThan(Math.min(left.width, right.width));
}

test('course header and three-step assignment preserve layout and draft at supported widths', async ({ page }, info) => {
  test.setTimeout(120_000);
  await page.clock.setFixedTime(new Date('2026-12-04T04:00:00Z'));
  await installFixture(page);
  for (const width of [1920, 1440, 1280, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
    const mobileMenu = page.getByRole('button', { name: 'เปิดเมนูผู้ดูแลระบบ' });
    if (await mobileMenu.isVisible()) await mobileMenu.click();
    await page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' })
      .getByRole('button', { name: 'จัดการรายวิชาและตอนเรียน' }).click();
    await page.evaluate(() => document.fonts.ready);
    const header = page.locator('main header').first();
    await expect(header.getByRole('button')).toHaveText([
      'นำเข้าแผนเปิดสอน (.csv / .xlsx)', 'เพิ่มรายวิชา', 'เปิดตอนเรียนใหม่',
    ]);
    expect(await header.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    expect(await page.locator('main').evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    for (const button of await header.getByRole('button').all()) {
      expect(await button.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    }
    await header.screenshot({ path: info.outputPath(`after-header-${width}.png`) });

    const before = await readStored(page, 'securelab_courses');
    await header.getByRole('button', { name: 'เปิดตอนเรียนใหม่' }).click();
    const dialog = openingDialog(page);
    const steps = dialog.getByRole('navigation', { name: 'ขั้นตอนเปิดตอนเรียน' });
    await expect(steps.getByRole('listitem')).toHaveCount(3);
    await expect(dialog.getByLabel('ปีการศึกษา')).toHaveValue('2569');
    await expect(dialog.getByLabel('ภาคการศึกษา')).toHaveValue('2');
    await expect(dialog.getByLabel('ภาคการศึกษา').getByRole('option')).toHaveCount(3);
    await expect(dialog.getByRole('button', { name: /^ถัดไป/ })).toBeDisabled();
    const teacherSearch = dialog.getByLabel('ค้นหาอาจารย์ผู้สอนหลัก');
    const teacherFaculty = dialog.getByRole('combobox', { name: 'คณะของอาจารย์' });
    await expectFilterLayout(teacherSearch, teacherFaculty, teacherSearch, width === 390);
    await teacherSearch.fill('anucha.w@');
    await dialog.getByRole('radio', { name: /Anucha/ }).check();
    if (width === 1440 || width === 390) await dialog.screenshot({ path: info.outputPath(`after-wizard-${width}.png`) });

    await advanceOpening(dialog);
    await expect(dialog.getByRole('heading', { name: /ปีการศึกษา 2569/ })).toBeVisible();
    await expect(dialog.getByText(/อาจารย์ผู้สอนหลัก · .*Anucha/)).toBeVisible();
    await dialog.getByRole('button', { name: 'เพิ่มแถวรายวิชา' }).click();
    const search = dialog.getByLabel('ค้นหารายวิชาที่จะเปิด');
    const courseFaculty = dialog.getByRole('combobox', { name: 'คณะของรายวิชา' });
    await expectFilterLayout(courseFaculty, search, search, width === 390);
    await expect(search).toBeFocused();
    await search.fill('Data Structures');
    await dialog.getByRole('button', { name: 'เพิ่มรายวิชา CS301' }).click();
    await dialog.getByLabel('จำนวนตอนเรียนใหม่ CS301').fill('20');
    const chips = dialog.getByRole('textbox', { name: /หมายเลขตอนเรียน CS301 รายการ/ });
    await expect(chips).toHaveCount(20);
    await expect(chips.first()).toHaveAttribute('readonly', '');
    const boxes = await Promise.all([0, 1, 3, 4].map((index) => chips.nth(index).boundingBox()));
    const [first, second, fourth, fifth] = boxes.map((box) => box!);
    expect(second.x).toBeGreaterThan(first.x);
    expect(fourth.y).toBe(first.y);
    expect(fifth.y).toBeGreaterThan(first.y);
    expect(fifth.x).toBe(first.x);
    const scroll = dialog.getByLabel('เลื่อนตารางรายวิชาและตอนเรียน');
    expect(await scroll.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
    if (width === 390) expect(await scroll.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
    await scroll.evaluate((node) => { node.scrollTop = 180; });
    const head = scroll.getByRole('row').first();
    const [headerBounds, scrollBounds] = await Promise.all([head.boundingBox(), scroll.boundingBox()]);
    expect(Math.abs(headerBounds!.y - scrollBounds!.y)).toBeLessThanOrEqual(2);
    const next = dialog.getByRole('button', { name: /^ถัดไป/ });
    const footerBounds = (await next.boundingBox())!;
    expect(footerBounds.x + footerBounds.width).toBeLessThanOrEqual(width);
    expect(footerBounds.y + footerBounds.height).toBeLessThanOrEqual(900);
    await scroll.evaluate((node) => { node.scrollTop = 0; node.scrollLeft = 0; });
    await dialog.screenshot({ path: info.outputPath(`after-table-${width}.png`) });

    await advanceOpening(dialog);
    await expect(dialog.getByText('1 รายวิชา · 20 ตอนเรียนใหม่')).toBeVisible();
    await expect(dialog.getByText('ยังไม่ได้จัดรายชื่อ', { exact: true })).toHaveCount(20);
    if (width === 1440 || width === 390) await dialog.screenshot({ path: info.outputPath(`after-review-${width}.png`) });
    await dialog.getByRole('button', { name: 'ย้อนกลับ' }).click();
    await expect(dialog.getByLabel('จำนวนตอนเรียนใหม่ CS301')).toHaveValue('20');
    await dialog.getByRole('button', { name: 'ย้อนกลับ' }).click();
    await expect(dialog.getByRole('radio', { name: /Anucha/ })).toBeChecked();
    await dialog.getByRole('button', { name: 'ยกเลิก' }).click();
    expect(await readStored(page, 'securelab_courses')).toEqual(before);
  }
});
