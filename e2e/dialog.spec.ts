import { expect, test } from '@playwright/test';

test('shared dialogs contain keyboard focus, restore triggers and defer dismissal during work', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const path = '/e2e/dialogHarness.tsx';
    const harness: typeof import('./dialogHarness') = await import(path);
    const container = document.createElement('section');
    document.body.appendChild(container);
    harness.mount(container);
  });
  const trigger = page.getByRole('button', { name: 'เปิดฟอร์ม' });
  await trigger.click();
  const parent = page.getByRole('dialog', { name: 'ฟอร์มหลัก' });
  await expect(parent.getByRole('button', { name: 'ปิดหน้าต่าง' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  const opener = parent.getByRole('button', { name: 'เปิดรายละเอียด' });
  await expect(opener).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(parent.getByRole('button', { name: 'ปิดหน้าต่าง' })).toBeFocused();
  await opener.click();
  const child = page.getByRole('dialog', { name: 'รายละเอียด' });
  await child.getByRole('button', { name: 'เริ่มอ่าน' }).click();
  await page.keyboard.press('Escape');
  await expect(child).toHaveAttribute('aria-busy', 'true');
  await trigger.focus();
  await expect(child.getByRole('button', { name: 'อ่านเสร็จ' })).toBeFocused();
  await child.getByRole('button', { name: 'อ่านเสร็จ' }).click();
  await page.keyboard.press('Escape');
  await expect(child).toBeHidden();
  await expect(opener).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(parent).toBeHidden();
  await expect(trigger).toBeFocused();
});
