import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';

const email = 'synthetic-browser@itm.kmutnb.ac.th';
const temporary = 'WP24 browser fixture 316';
const replacement = 'WP24 browser changed 449';

function fixture(operation: 'expire' | 'verify') {
  if (process.env.SECURELAB_WP24_BROWSER_TEST !== '1') throw new Error('Disposable test not enabled.');
  const python = process.env.SECURELAB_WP24_TEST_PYTHON;
  if (!python) throw new Error('Test Python path missing.');
  execFileSync(python, ['tests/wp24_browser_fixture.py', operation], { cwd: 'backend', stdio: 'pipe' });
}

function testApi(action: 'stop' | 'start') {
  if (process.env.SECURELAB_WP24_BROWSER_TEST !== '1') throw new Error('Disposable test not enabled.');
  const manifest = process.env.SECURELAB_WP24_TEST_ENV;
  if (!manifest) throw new Error('Test environment file missing.');
  const prefix = [
    '--context', 'desktop-linux', 'compose', '-p', 'securelab-wp23-test-24bc91e7',
    '--env-file', manifest, '-f', 'backend/compose.yaml', '-f', 'backend/compose.test.yaml',
    '-f', 'backend/compose.wp23.yaml', '-f', 'backend/compose.wp24.yaml',
  ];
  const config = JSON.parse(execFileSync('docker', [...prefix, 'config', '--format', 'json'], { encoding: 'utf8' }));
  expect(config.services.db.environment.POSTGRES_DB).toBe('securelab_v6_test_wp23_24bc91e7');
  expect(config.volumes.pgdata.name).toBe('securelab-wp23-test-24bc91e7_pgdata');
  execFileSync('docker', [...prefix, action, ...(action === 'start' ? ['--wait', '--wait-timeout', '30'] : []), 'api']);
}

async function login(page: Page, password: string) {
  await page.getByLabel('อีเมลมหาวิทยาลัย').fill(email);
  await page.getByLabel('รหัสผ่าน SecureLab', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
}

test('isolated real Admin sign-in, first-use, profile, expiry, revocation and outage', async ({ page, browser }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ SecureLab' })).toBeVisible();
  await expect(page.getByText('Workflow Demo')).toHaveCount(0);
  await login(page, 'Synthetic wrong browser password');
  await expect(page.getByRole('alert')).toContainText('ไม่ถูกต้อง');
  await login(page, temporary);
  await expect(page.getByRole('heading', { name: 'เปลี่ยนรหัสผ่านก่อนใช้งาน' })).toBeVisible();
  expect((await page.request.get('/api/v1/me/profile')).status()).toBe(403);
  const restricted = (await page.context().cookies()).find(cookie => cookie.name === 'securelab-local-session');
  expect(restricted?.httpOnly).toBe(true);
  expect(restricted?.secure).toBe(false);
  expect(restricted?.sameSite).toBe('Lax');

  await page.getByLabel('รหัสผ่านปัจจุบัน', { exact: true }).fill(temporary);
  await page.getByLabel('รหัสผ่านใหม่', { exact: true }).fill(replacement);
  await page.getByLabel('ยืนยันรหัสผ่านใหม่', { exact: true }).fill(replacement);
  await page.getByRole('button', { name: 'เปลี่ยนรหัสผ่าน', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'แดชบอร์ด' })).toBeVisible();
  expect((await page.context().cookies()).find(cookie => cookie.name === restricted?.name)?.value !== restricted?.value).toBe(true);
  await page.getByRole('button', { name: 'ข้อมูลผู้ดูแลระบบ' }).click();
  const profile = page.getByRole('main');
  await expect(profile.getByText('Synthetic Browser Admin', { exact: true })).toBeVisible();
  await expect(profile.getByText('BROWSER-WP24')).toBeVisible();
  await page.reload();
  await expect(profile.getByText(email)).toBeVisible();

  const second = await browser.newPage({ baseURL: 'http://127.0.0.1:43122' });
  await second.goto('/');
  await login(second, replacement);
  await expect(second.getByRole('alert')).toContainText('เซสชันที่ใช้งานอยู่');
  await second.close();

  await page.getByRole('button', { name: 'จัดการรายวิชาและตอนเรียน' }).click();
  await expect(page.getByText('ส่วนนี้ยังไม่ได้เชื่อมต่อกับบริการข้อมูลจริง')).toBeVisible();
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  expect(await page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0);
  const previous = (await page.context().cookies()).find(cookie => cookie.name === restricted?.name)!;
  await page.getByRole('button', { name: 'ออกจากระบบ' }).click();
  await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ SecureLab' })).toBeVisible();
  await page.context().addCookies([previous]);
  expect((await page.request.get('/api/v1/auth/session')).status()).toBe(401);
  await login(page, replacement);
  await expect(page.getByRole('heading', { name: 'แดชบอร์ด' })).toBeVisible();
  fixture('expire');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ SecureLab' })).toBeVisible();

  try {
    testApi('stop');
    await page.reload();
    await expect(page.getByRole('alert')).toContainText('ไม่สามารถเชื่อมต่อ');
    await expect(page.getByText('Workflow Demo')).toHaveCount(0);
  } finally {
    testApi('start');
  }
  fixture('verify');
});
