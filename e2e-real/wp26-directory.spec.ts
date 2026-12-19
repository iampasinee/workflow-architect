import { expect, test, type Locator, type Page } from '@playwright/test';

test.skip(process.env.SECURELAB_WP26_BROWSER_TEST !== '1', 'Requires the disposable WP26 fixture.');
test.use({ actionTimeout: 10_000 });

const studentCode = '6700000026001';
const studentEmail = `s${studentCode}@email.kmutnb.ac.th`;
const teacherEmail = 'wp26-browser-teacher@itm.kmutnb.ac.th';
const password = 'Synthetic browser password 720';

async function login(page: Page, email: string, secret: string) {
  await page.getByLabel('อีเมลมหาวิทยาลัย', { exact: true }).fill(email);
  await page.getByLabel('รหัสผ่าน SecureLab', { exact: true }).fill(secret);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
}

async function newPassword(area: Page | Locator, value: string) {
  await area.getByLabel('รหัสผ่านใหม่', { exact: true }).fill(value);
  await area.getByLabel('ยืนยันรหัสผ่านใหม่', { exact: true }).fill(value);
}

async function selectMajor(area: Page | Locator, name: RegExp = /^INET\b/) {
  const faculty = area.getByRole('combobox', { name: /^คณะ/ });
  for (const option of await faculty.locator('option').all()) {
    const id = await option.getAttribute('value');
    if (!id) continue;
    await faculty.selectOption(id);
    const department = area.getByRole('combobox', { name: /^ภาควิชา/ });
    for (const branch of await department.locator('option').all()) {
      const branchId = await branch.getAttribute('value');
      if (!branchId) continue;
      await department.selectOption(branchId);
      const select = area.getByRole('combobox', { name: /^สาขาวิชา/ });
      const target = select.getByRole('option', { name });
      if (await target.count() === 1) {
        await select.selectOption((await target.getAttribute('value'))!);
        return;
      }
    }
  }
  throw new Error('Expected seeded synthetic Academic catalog');
}

async function issue(page: Page): Promise<string> {
  const dialog = page.getByRole('dialog', { name: 'จัดเตรียมบัญชีสอบ' });
  await dialog.getByRole('button', { name: 'จัดเตรียมบัญชี', exact: true }).click();
  await expect(dialog.getByText('สถานะบัญชี รอเปิดใช้งาน')).toBeVisible();
  await dialog.getByRole('button', { name: 'ออกข้อมูลเปิดใช้งาน', exact: true }).click();
  await dialog.getByRole('button', { name: 'ยืนยันออกข้อมูลเปิดใช้งาน', exact: true }).click();
  const token = dialog.getByLabel('ข้อมูลเปิดใช้งานแบบใช้ครั้งเดียว');
  await token.waitFor();
  const value = await token.inputValue();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  return value;
}

async function activate(page: Page, token: string) {
  await page.getByRole('button', { name: 'มีข้อมูลเปิดใช้งานบัญชี' }).click();
  await page.getByLabel('ข้อมูลเปิดใช้งาน', { exact: true }).fill(token);
  await newPassword(page, password);
  await page.getByRole('button', { name: 'ยืนยันเปิดใช้งานบัญชี' }).click();
  await expect(page.getByText('เปิดใช้งานบัญชีแล้ว กรุณาเข้าสู่ระบบ')).toBeVisible();
}

async function verifyNoPrototypeStorage(page: Page) {
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  expect(await page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0);
}

async function captureLayout(page: Page, name: string, heading: Locator) {
  const destination = process.env.SECURELAB_WP26_SCREENSHOTS;
  if (!destination) return;
  const original = page.viewportSize();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(heading).toBeInViewport();
    await page.screenshot({ path: `${destination}/wp26-${name}-${width}.png`, animations: 'disabled' });
  }
  if (original) await page.setViewportSize(original);
}

test('existing Admin directory provisions real Student and Teacher identities and imports roster formats', async ({ page, browser }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/#/admin/users/students');
  const initial = 'WP24 browser fixture 316';
  await login(page, 'synthetic-browser@itm.kmutnb.ac.th', initial);
  await page.getByLabel('รหัสผ่านปัจจุบัน', { exact: true }).fill(initial);
  await newPassword(page, 'Synthetic Bootstrap changed 630');
  await page.getByRole('button', { name: 'เปลี่ยนรหัสผ่าน', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'จัดการข้อมูลนักศึกษา' })).toBeVisible();
  await expect(page.getByText('พบ 0 จาก 0 รายชื่อ')).toBeVisible();
  await page.getByRole('button', { name: 'เพิ่มนักศึกษาใหม่' }).click();
  const editor = page.getByRole('dialog', { name: 'เพิ่มนักศึกษาใหม่' });
  await editor.getByRole('textbox', { name: /^รหัสนักศึกษา/ }).fill(studentCode);
  await editor.getByLabel('ชื่อ', { exact: true }).fill('Synthetic');
  await editor.getByLabel('นามสกุล', { exact: true }).fill('Browser Student');
  await editor.getByLabel('อีเมล', { exact: true }).fill(studentEmail);
  await selectMajor(editor);
  await editor.getByRole('button', { name: 'บันทึกข้อมูลนักศึกษา' }).click();
  await expect(editor).toHaveCount(0);
  const student = page.getByRole('row').filter({ hasText: studentCode });
  await expect(student.getByText('ยังไม่ลงทะเบียน')).toBeVisible();
  await expect(student.getByText('ยังไม่เปิดใช้')).toBeVisible();
  const filters = page.getByRole('button', { name: /^ตัวกรองข้อมูลการศึกษา/ });
  await expect(filters).toHaveAttribute('aria-expanded', 'false');
  await filters.click();
  await page.getByRole('combobox', { name: 'ปีที่เข้าศึกษา', exact: true }).selectOption('2567');
  await expect(page.getByText('พบ 1 จาก 1 รายชื่อ')).toBeVisible();
  await filters.click();
  await expect(filters).toHaveText(/\(1\)/);
  await page.getByRole('button', { name: 'ล้างตัวกรองทั้งหมด' }).click();
  await student.getByRole('button', { name: `การดำเนินการของ ${studentCode}` }).click();
  await page.getByRole('menuitem', { name: 'จัดเตรียมบัญชีสอบ' }).click();
  const studentToken = await issue(page);

  await page.goto('/#/admin/faculties-and-groups');
  await page.getByRole('tab', { name: /^กลุ่มเรียน/ }).click();
  await page.getByRole('button', { name: 'เพิ่มกลุ่มเรียน', exact: true }).first().click();
  const groupEditor = page.getByRole('dialog', { name: 'เพิ่มกลุ่มเรียน' });
  await selectMajor(groupEditor);
  await groupEditor.getByRole('combobox', { name: /^ปีที่เข้าศึกษา/ }).selectOption('2567');
  await groupEditor.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await expect(groupEditor).toHaveCount(0);
  const group = page.getByRole('row').filter({ hasText: 'INET-RA' });
  await group.getByRole('button', { name: 'ดูรายละเอียด', exact: true }).click();
  await page.getByRole('button', { name: 'เพิ่มนักศึกษา', exact: true }).click();
  const assignment = page.getByRole('dialog', { name: 'เพิ่มนักศึกษาเข้ากลุ่มเรียน' });
  await assignment.getByRole('checkbox', { name: /Synthetic Browser Student/ }).check();
  await assignment.getByRole('button', { name: /^เพิ่มนักศึกษา \(1\)/ }).click();
  await expect(assignment).toHaveCount(0);
  await expect(group.getByRole('cell', { name: '1 คน', exact: true })).toBeVisible();
  await group.getByRole('button', { name: 'ดูรายละเอียด', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'รายละเอียด' }).getByText(studentCode)).toBeVisible();

  await page.goto('/#/admin/users/teachers');
  await expect(page.getByRole('heading', { name: 'จัดการข้อมูลอาจารย์' })).toBeVisible();
  await page.getByRole('button', { name: 'เพิ่มอาจารย์', exact: true }).click();
  const teacherEditor = page.getByRole('dialog');
  await teacherEditor.getByRole('textbox', { name: /^รหัส/ }).fill('FIX-BROWSER-T26');
  await teacherEditor.getByLabel('ชื่อ-นามสกุล', { exact: true }).fill('Synthetic Browser Teacher');
  await teacherEditor.getByLabel('อีเมลมหาวิทยาลัย', { exact: true }).fill(teacherEmail);
  await teacherEditor.getByRole('combobox', { name: /^คณะ/ }).selectOption({ index: 1 });
  await teacherEditor.getByRole('combobox', { name: /^ภาควิชา/ }).selectOption({ index: 1 });
  await teacherEditor.getByRole('button', { name: 'สร้างบัญชีผู้ใช้', exact: true }).click();
  const teacher = page.getByRole('row').filter({ hasText: 'FIX-BROWSER-T26' });
  await expect(teacher).toBeVisible();
  await teacher.getByRole('button', { name: 'แก้ไข', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'แก้ไขข้อมูลผู้ใช้งาน' });
  await edit.getByLabel('ชื่อ-นามสกุล', { exact: true }).fill('Synthetic Browser Teacher Edited');
  await edit.getByRole('button', { name: 'บันทึกการแก้ไข' }).click();
  await expect(edit).toHaveCount(0);
  await expect(teacher.getByText('Synthetic Browser Teacher Edited', { exact: true })).toBeVisible();
  await captureLayout(page, 'admin-teachers', page.getByRole('heading', { name: 'จัดการข้อมูลอาจารย์' }));
  await teacher.getByRole('button', { name: 'จัดเตรียมบัญชีสอบ' }).click();
  const teacherToken = await issue(page);

  for (const [email, token, heading, role] of [
    [studentEmail, studentToken, 'บัญชีนักศึกษา', 'student'],
    [teacherEmail, teacherToken, 'ข้อมูลอาจารย์ผู้สอน', 'teacher'],
  ]) {
    const context = await browser.newContext();
    try {
      const rolePage = await context.newPage();
      await rolePage.goto('/');
      await activate(rolePage, token);
      await login(rolePage, email, password);
      await expect(rolePage.getByRole('heading', { name: heading, exact: true })).toBeVisible();
      await rolePage.reload();
      await expect(rolePage.getByRole('heading', { name: heading, exact: true })).toBeVisible();
      await captureLayout(rolePage, role, rolePage.getByRole('heading', { name: heading, exact: true }));
      expect((await rolePage.request.get('/api/v1/students')).status()).toBe(403);
      await verifyNoPrototypeStorage(rolePage);
      await rolePage.getByRole('button', { name: 'ออกจากระบบ' }).click();
      await expect(rolePage.getByRole('heading', { name: 'เข้าสู่ระบบ SecureLab' })).toBeVisible();
      expect((await rolePage.request.get('/api/v1/auth/session')).status()).toBe(401);
    } finally {
      await context.close();
    }
  }

  await page.goto('/#/admin/users');
  const overview = page.getByRole('heading', { name: 'ภาพรวมผู้ใช้งาน', exact: true });
  await expect(overview).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: studentCode })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'FIX-BROWSER-T26' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'BROWSER-WP24' })).toBeVisible();
  await captureLayout(page, 'admin-overview', overview);
  await page.goto('/#/admin/users/admins');
  const administrators = page.getByRole('heading', { name: 'จัดการข้อมูลผู้ดูแลระบบ', exact: true });
  await expect(administrators).toBeVisible();
  const bootstrap = page.getByRole('row').filter({ hasText: 'BROWSER-WP24' });
  await expect(bootstrap.getByRole('button', { name: /ไม่สามารถลบบัญชี/ })).toBeDisabled();
  await captureLayout(page, 'admin-directory', administrators);
  await page.goto('/#/admin/profile');
  const adminProfile = page.getByRole('heading', { name: 'ข้อมูลผู้ดูแลระบบ', exact: true });
  await expect(adminProfile).toBeVisible();
  await expect(page.getByRole('main').getByText('ได้รับสิทธิ์', { exact: true })).toBeVisible();
  await captureLayout(page, 'admin-profile', adminProfile);
  await page.goto('/#/admin/users/students');
  const importButton = page.getByRole('button', { name: 'นำเข้ารายชื่อนักศึกษา' });
  for (const [file, expectedCount] of [
    ['browser.csv', 1], ['student-mixed.xlsx', 4], ['roster.pdf', 1], ['roster.pdf', 0],
  ] as const) {
    await importButton.click();
    const importer = page.getByRole('dialog', { name: 'นำเข้านักศึกษาใหม่' });
    await selectMajor(importer);
    await importer.getByRole('combobox', { name: 'ปีที่เข้าศึกษา', exact: true }).selectOption('2567');
    const upload = importer.getByLabel('เลือกไฟล์นำเข้านักศึกษา');
    if (file === 'browser.csv') {
      await upload.setInputFiles({ name: file, mimeType: 'text/csv', buffer: Buffer.from(
        'student_id,email,full_name\n6700000026002,s6700000026002@email.kmutnb.ac.th,Synthetic Browser CSV\n',
      ) });
    } else await upload.setInputFiles(`e2e/fixtures/${file}`);
    await importer.getByRole('button', { name: /^ยืนยันเพิ่มนักศึกษา|^ยืนยันผลตรวจรายชื่อ/ }).click();
    await expect(importer).toHaveCount(0);
    await expect(page.getByText(`บันทึกรายชื่อใหม่ ${expectedCount} รายการ`, { exact: true })).toBeVisible();
  }
  await captureLayout(page, 'admin-students', page.getByRole('heading', { name: 'จัดการข้อมูลนักศึกษา' }));
  await verifyNoPrototypeStorage(page);
});
