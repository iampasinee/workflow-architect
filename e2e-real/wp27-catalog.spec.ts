import { expect, test } from '@playwright/test';

test.skip(process.env.SECURELAB_WP27_BROWSER_TEST !== '1', 'Requires the disposable WP27 fixture.');
test.use({ actionTimeout: 12_000 });

test('original Admin course catalog persists faculty-only courses, reviewed CSV import and teaching plans', async ({ page }) => {
  await page.goto('/#/admin/courses');
  await page.getByLabel('อีเมลมหาวิทยาลัย').fill('synthetic-browser@itm.kmutnb.ac.th');
  await page.getByLabel('รหัสผ่าน SecureLab', { exact: true }).fill('WP24 browser fixture 316');
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
  await page.getByLabel('รหัสผ่านปัจจุบัน', { exact: true }).fill('WP24 browser fixture 316');
  await page.getByLabel('รหัสผ่านใหม่', { exact: true }).fill('WP27 Synthetic updated 691');
  await page.getByLabel('ยืนยันรหัสผ่านใหม่', { exact: true }).fill('WP27 Synthetic updated 691');
  await page.getByRole('button', { name: 'เปลี่ยนรหัสผ่าน', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'จัดการรายวิชาและตอนเรียน' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'เปิดตอนเรียนใหม่' })).toBeDisabled();

  await page.getByRole('button', { name: 'เพิ่มรายวิชา', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'เพิ่มรายวิชาใหม่' });
  await editor.getByRole('textbox', { name: /^รหัสวิชา/ }).fill('FIX-BROWSER-27');
  await editor.getByRole('textbox', { name: /^ชื่อวิชา/ }).fill('Synthetic Browser Catalog');
  await editor.getByRole('button', { name: 'บันทึกรายวิชา' }).click();
  await expect(editor).toHaveCount(0);
  const creator = page.getByRole('row').filter({ hasText: 'FIX-BROWSER-27' });
  await expect(creator).toBeVisible();
  await creator.getByRole('button', { name: 'แก้ไข', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'แก้ไขรายวิชา' });
  await edit.getByRole('textbox', { name: /^ชื่อวิชา/ }).fill('Synthetic Browser Catalog Edited');
  await edit.getByRole('button', { name: 'บันทึกรายวิชา' }).click();
  await expect(edit).toHaveCount(0);
  await expect(creator.getByText('Synthetic Browser Catalog Edited')).toBeVisible();

  await page.getByRole('button', { name: 'นำเข้ารายวิชา', exact: true }).click();
  const importer = page.getByRole('dialog', { name: 'นำเข้ารายวิชา' });
  await importer.getByRole('combobox', { name: /^คณะ/ }).selectOption({ index: 1 });
  await importer.getByLabel('เลือกไฟล์นำเข้ารายวิชา', { exact: true }).setInputFiles({
    name: 'catalog.csv', mimeType: 'text/csv', buffer: Buffer.from(
      'courseCode,courseName\nFIX-BROWSER-27,Synthetic Browser Catalog Edited\nFIX-CSV-27,Synthetic CSV Course\n',
    ),
  });
  await expect(importer.getByRole('table').getByText('รายวิชาที่มีอยู่แล้ว')).toBeVisible();
  await importer.getByRole('button', { name: 'ยืนยันเพิ่ม 1 รายวิชา' }).click();
  await expect(importer.getByText('เพิ่ม 1 รายวิชา · ข้าม 1 รายการ')).toBeVisible();
  await importer.getByRole('button', { name: 'เสร็จสิ้น' }).click();
  const csvCourse = page.getByRole('row').filter({ hasText: 'FIX-CSV-27' });
  await expect(csvCourse).toBeVisible();

  await page.getByRole('tab', { name: 'รายวิชาที่เปิดสอน' }).click();
  const plan = page.getByRole('combobox', { name: 'รายวิชาที่ต้องการวางแผน' });
  await plan.selectOption({ label: 'FIX-CSV-27 — Synthetic CSV Course' });
  await page.getByRole('button', { name: 'เพิ่มแผนเปิดสอน', exact: true }).click();
  await expect(csvCourse.getByText('วางแผนเปิดสอน')).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'รายวิชาที่เปิดสอน' }).click();
  await expect(csvCourse).toBeVisible();
  await csvCourse.getByRole('button', { name: 'ลบแผน', exact: true }).click();
  await page.getByRole('button', { name: 'ยืนยันลบแผน' }).click();
  await expect(csvCourse).toHaveCount(0);

  if (process.env.SECURELAB_WP28_BROWSER_TEST === '1') {
    await page.goto('/#/admin/users/teachers');
    await page.getByRole('button', { name: 'เพิ่มอาจารย์', exact: true }).click();
    const teacher = page.getByRole('dialog', { name: 'เพิ่มผู้ใช้งาน', exact: true });
    await teacher.getByLabel('รหัสประจำตัว').fill('FIX-WIZARD-28');
    await teacher.getByLabel('ชื่อ-นามสกุล').fill('Synthetic Instructor Wizard');
    await teacher.getByLabel('อีเมลมหาวิทยาลัย').fill('wizard-fixture@itm.kmutnb.ac.th');
    await teacher.getByRole('combobox', { name: /^คณะ/ }).selectOption({ index: 1 });
    await teacher.getByRole('combobox', { name: /^ภาควิชา/ }).selectOption({ index: 1 });
    await teacher.getByRole('button', { name: 'สร้างบัญชีผู้ใช้', exact: true }).click();
    await expect(teacher).toHaveCount(0);

    await page.goto('/#/admin/courses');
    await page.getByRole('row').filter({ hasText: 'FIX-CSV-27' }).getByRole('button', { name: 'เปิดตอนเรียน', exact: true }).click();
    const wizard = page.getByRole('dialog', { name: 'เปิดตอนเรียนใหม่' });
    await wizard.getByRole('radio', { name: /Synthetic Instructor Wizard/ }).check();
    await wizard.getByRole('button', { name: /^ถัดไป/ }).click();
    await expect(wizard.getByText('FIX-CSV-27 — Synthetic CSV Course', { exact: true })).toBeVisible();
    await wizard.getByRole('button', { name: /^ถัดไป/ }).click();
    await wizard.getByRole('button', { name: 'ยืนยันเปิด 1 ตอนเรียน' }).click();
    await expect(wizard).toHaveCount(0);
    await page.reload();
    await page.getByRole('tab', { name: 'ตอนเรียน', exact: true }).click();
    const section = page.getByRole('row').filter({ hasText: 'FIX-CSV-27' });
    await expect(section.getByText('Synthetic Instructor Wizard', { exact: true })).toBeVisible();
    await expect(section.getByText('ยังไม่ได้จัดรายชื่อ', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'นำเข้าแผนเปิดสอน (.csv / .xlsx)', exact: true }).click();
    const teachingImport = page.getByRole('dialog', { name: 'นำเข้าแผนการสอน', exact: true });
    await teachingImport.getByLabel('เลือกไฟล์แผนการสอน', { exact: true }).setInputFiles({
      name: 'plan.csv', mimeType: 'text/csv', buffer: Buffer.from(
        'courseCode,courseName,sectionNumber,primaryTeacherEmail,coTeacherEmails\n' +
        'FIX-CSV-27,Synthetic CSV Course,2,wizard-fixture@itm.kmutnb.ac.th,\n',
      ),
    });
    await expect(teachingImport.getByRole('table').getByText('เปิดตอนเรียนใหม่', { exact: true })).toBeVisible();
    await teachingImport.getByRole('button', { name: 'ยืนยันนำเข้าแผนการสอน' }).click();
    await expect(teachingImport.getByText('สร้าง 0 รายวิชา · เปิด 1 ตอนเรียน · ข้าม 0 รายการ')).toBeVisible();
    await teachingImport.getByRole('button', { name: 'เสร็จสิ้น', exact: true }).click();
    await expect(section).toHaveCount(2);
  }
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  expect(await page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0);
});
