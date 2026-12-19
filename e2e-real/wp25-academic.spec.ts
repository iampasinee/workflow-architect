import { expect, test } from '@playwright/test';

test.skip(process.env.SECURELAB_WP25_BROWSER_TEST !== '1', 'Requires the disposable WP25 fixture.');

test('original Admin Academic screens persist real hierarchy changes and wizard groups', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/#/admin/faculties-and-groups');
  await page.getByLabel('อีเมลมหาวิทยาลัย').fill('synthetic-browser@itm.kmutnb.ac.th');
  await page.getByLabel('รหัสผ่าน SecureLab', { exact: true }).fill('WP24 browser fixture 316');
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'เปลี่ยนรหัสผ่านก่อนใช้งาน' })).toBeVisible();
  await page.getByLabel('รหัสผ่านปัจจุบัน', { exact: true }).fill('WP24 browser fixture 316');
  await page.getByLabel('รหัสผ่านใหม่', { exact: true }).fill('WP25 browser changed 421');
  await page.getByLabel('ยืนยันรหัสผ่านใหม่', { exact: true }).fill('WP25 browser changed 421');
  await page.getByRole('button', { name: 'เปลี่ยนรหัสผ่าน', exact: true }).click();
  const heading = page.getByRole('heading', { name: 'จัดการคณะ ภาควิชา สาขาวิชา และกลุ่มเรียน' });
  await expect(heading).toBeVisible();
  const screenshots = process.env.SECURELAB_WP25_SCREENSHOTS;
  if (screenshots) {
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1440, 1920, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      await expect(page.getByRole('tab', { name: /^กลุ่มเรียน/ })).toBeInViewport({ ratio: 0.5 });
      await page.screenshot({ path: screenshots + '/real-academic-' + width + '.png', fullPage: true });
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  await page.getByRole('tab', { name: /^สาขาวิชา/ }).click();
  await expect(page.getByRole('row')).toHaveCount(6);
  await page.getByRole('tab', { name: /^คณะ/ }).click();
  await page.getByRole('button', { name: 'เพิ่มคณะ', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'เพิ่มคณะ' });
  await editor.getByLabel('รหัสคณะ').fill('FIX-BROWSER');
  await editor.getByLabel('ชื่อคณะ').fill('คณะทดสอบ WP25');
  await editor.getByRole('button', { name: 'บันทึก', exact: true }).click();
  const created = page.getByRole('row').filter({ hasText: 'FIX-BROWSER' });
  await expect(created).toBeVisible();
  await page.reload();
  await expect(created).toBeVisible();
  await created.getByRole('button', { name: 'ปิดใช้งาน' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'ยืนยัน', exact: true }).click();
  await expect(created.getByRole('cell', { name: 'ปิดใช้งาน', exact: true })).toBeVisible();
  await created.getByRole('button', { name: 'ลบ', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'ยืนยัน', exact: true }).click();
  await expect(created).toHaveCount(0);

  await page.getByRole('button', { name: 'เพิ่มโครงสร้างการศึกษา' }).click();
  const wizard = page.getByRole('dialog', { name: 'เพิ่มโครงสร้างการศึกษา' });
  const next = wizard.getByRole('button', { name: 'ถัดไป' });
  await wizard.getByRole('combobox', { name: 'คณะ', exact: true }).selectOption({ index: 1 });
  await next.click();
  await wizard.getByRole('combobox', { name: 'ภาควิชา', exact: true }).selectOption({ index: 1 });
  await next.click();
  await wizard.getByRole('combobox', { name: 'สาขาวิชา', exact: true }).selectOption({ label: 'IT — สาขาวิชาเทคโนโลยีสารสนเทศ' });
  await next.click();
  await wizard.getByLabel('จำนวนกลุ่มเรียน').fill('2');
  await expect(wizard.getByText('IT-RB', { exact: true })).toBeVisible();
  await next.click();
  if (screenshots) await page.screenshot({ path: screenshots + '/real-academic-wizard-1440.png' });
  await wizard.getByRole('checkbox').check();
  await wizard.getByRole('button', { name: 'ยืนยันและบันทึก' }).click();
  await expect(wizard).toHaveCount(0);
  await expect(page.getByRole('row').filter({ hasText: 'IT-RB' })).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: /^กลุ่มเรียน/ }).click();
  await expect(page.getByRole('row').filter({ hasText: 'IT-RB' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  expect(await page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0);
});
