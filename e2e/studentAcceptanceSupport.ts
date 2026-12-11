import { expect, type Page } from '@playwright/test';
import type { Student } from '../src/types';

export async function studentsPage(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /ผู้ดูแลระบบส่วนกลาง/ }).click();
  const nav = page.getByRole('navigation', { name: 'เมนูผู้ดูแลระบบ' });
  await nav.getByRole('button', { name: 'จัดการผู้ใช้งาน', exact: true }).click();
  await nav.getByRole('button', { name: 'นักศึกษา', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'จัดการข้อมูลนักศึกษา' })).toBeVisible();
}

export const studentRow = (page: Page, code: string) =>
  page.getByRole('row').filter({ has: page.getByRole('cell', { name: code, exact: true }) });

export async function studentAction(page: Page, code: string, action: string) {
  await studentRow(page, code).getByRole('button', { name: `การดำเนินการของ ${code}` }).click();
  await page.getByRole('menuitem', { name: action, exact: true }).click();
  return page.getByRole('dialog');
}

export async function studentStatus(page: Page, student: Student, action: 'ระงับการใช้งาน' | 'เปิดใช้งาน', confirm = true) {
  const dialog = await studentAction(page, student.studentCode, action);
  await expect(dialog).toHaveAccessibleName('ยืนยันการเปลี่ยนสถานะบัญชี');
  await expect(dialog).toContainText(student.fullName);
  await dialog.getByRole('button', { name: confirm ? 'ยืนยัน' : 'ยกเลิก', exact: true }).click();
}

export async function studentLogin(page: Page, email: string, password: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
  await page.getByLabel('บัญชีทดสอบ').selectOption(email);
  await page.getByLabel('รหัสผ่าน SecureLab').fill(password);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
}
