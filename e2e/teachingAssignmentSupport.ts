import { expect, type Locator, type Page } from '@playwright/test';

export async function adminCatalog(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
  await page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' })
    .getByRole('button', { name: 'จัดการรายวิชาและตอนเรียน' }).click();
}

export function openingDialog(page: Page) {
  return page.getByRole('dialog', { name: 'เปิดตอนเรียนใหม่', exact: true });
}

export async function advanceOpening(dialog: Locator) {
  await dialog.getByRole('button', { name: /^ถัดไป/ }).click();
}

export async function selectPrimaryTeacher(dialog: Locator, query = 'tch_0001') {
  const search = dialog.getByRole('textbox', { name: 'ค้นหาอาจารย์ผู้สอนหลัก' });
  if (query !== 'tch_0001') await search.fill(query);
  await dialog.getByRole('radio').first().check();
}

export async function openSectionRowAction(page: Page, row: Locator, action: string) {
  await row.getByRole('button', { name: /^การดำเนินการ/ }).click();
  await page.getByRole('menuitem', { name: action, exact: true }).click();
}

export async function createOneSection(dialog: Locator) {
  await selectPrimaryTeacher(dialog);
  for (let step = 0; step < 2; step++) await advanceOpening(dialog);
  await dialog.getByRole('button', { name: 'ยืนยันเปิด 1 ตอนเรียน' }).click();
  await expect(dialog).toBeHidden();
}

export async function configureOneCohort(page: Page, courseCode: string, group: string) {
  await page.getByRole('tab', { name: 'ตอนเรียน', exact: true }).click();
  await page.getByLabel('ปีการศึกษา', { exact: true }).selectOption('');
  await page.getByLabel('ภาคการศึกษา', { exact: true }).selectOption('');
  const row = page.getByRole('row').filter({ hasText: courseCode });
  await openSectionRowAction(page, row, 'จัดการรายชื่อนักศึกษา');
  await page.getByRole('dialog', { name: 'จัดการรายชื่อนักศึกษา' }).getByRole('button', { name: 'จัดการกลุ่มและข้อยกเว้นเดิม' }).click();
  const roster = page.getByRole('dialog', { name: 'จัดการกลุ่มและข้อยกเว้นเดิม' });
  await roster.getByRole('checkbox', { name: group, exact: true }).check();
  await roster.getByRole('button', { name: 'บันทึกรายชื่อ' }).click();
  await expect(roster).toBeHidden();
}
