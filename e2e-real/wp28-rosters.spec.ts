import { expect, test, type Page } from '@playwright/test';

test.skip(process.env.SECURELAB_WP28_ROSTER_BROWSER_TEST !== '1', 'Requires the disposable WP28 roster fixture.');
test.use({ actionTimeout: 12_000 });

const origin = 'http://127.0.0.1:43122';
const teacherEmail = 'wp28-roster-browser@itm.kmutnb.ac.th';
const password = 'Synthetic roster browser 491';

async function login(page: Page, email: string, secret: string) {
  await page.getByLabel('อีเมลมหาวิทยาลัย', { exact: true }).fill(email);
  await page.getByLabel('รหัสผ่าน SecureLab', { exact: true }).fill(secret);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
}

test('Admin import survives reload and assigned Teacher can import, move and remove members', async ({ page, browser }) => {
  await page.goto('/#/admin/courses');
  await login(page, 'synthetic-browser@itm.kmutnb.ac.th', 'WP24 browser fixture 316');
  await page.getByLabel('รหัสผ่านปัจจุบัน', { exact: true }).fill('WP24 browser fixture 316');
  await page.getByLabel('รหัสผ่านใหม่', { exact: true }).fill(password);
  await page.getByLabel('ยืนยันรหัสผ่านใหม่', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'เปลี่ยนรหัสผ่าน', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'จัดการรายวิชาและตอนเรียน' })).toBeVisible();

  const { csrfToken } = await (await page.request.get('/api/v1/auth/session')).json();
  const headers = { Origin: origin, 'X-CSRF-Token': csrfToken, 'X-SecureLab-Request': '1' };
  async function post(path: string, data?: object) {
    const response = await page.request.post('/api/v1/' + path, {
      headers: { ...headers, 'Idempotency-Key': crypto.randomUUID() },
      data,
    });
    expect(response.status(), path).toBeLessThan(300);
    return response.json();
  }
  const { items: [major] } = await (await page.request.get('/api/v1/academic/majors?q=INET')).json();
  const { items: departments } = await (await page.request.get('/api/v1/academic/departments')).json();
  const department = departments.find(item => item.id === major.parentId);
  const { currentAcademicYear: year, term: semester } = await (await page.request.get('/api/v1/academic-settings')).json();
  const importedCode = `${year % 100}0000002931`;
  const existingCode = `${year % 100}0000002932`;
  const course = await post('courses', { code: 'FIX-ROSTER-28', name: 'Synthetic Roster Browser',
    status: 'active', facultyId: department.parentId });
  const primary = await post('teachers', { code: 'FIX-PRIMARY-28', fullName: 'Synthetic Primary',
    email: 'wp28-primary-browser@itm.kmutnb.ac.th' });
  const teacher = await post('teachers', { code: 'FIX-CO-28', fullName: 'Synthetic Co Teacher', email: teacherEmail });
  const account = await post('accounts', { profileId: teacher.id, role: 'teacher' });
  const ticket = await post(`accounts/${account.id}/activation`);
  await post('students', { code: existingCode, email: `s${existingCode}@email.kmutnb.ac.th`,
    fullName: 'Synthetic Existing Student', majorId: major.id, admissionYear: year });
  const { items } = await post('sections/batch', { academicYear: year, semester, primaryTeacherId: primary.id,
    courses: [{ courseId: course.id, sections: [
      { sectionNumber: 1, coTeacherIds: [teacher.id] },
      { sectionNumber: 2, coTeacherIds: [teacher.id] },
      { sectionNumber: 3, coTeacherIds: [] },
    ] }] });
  const testDraftPolicy = process.env.SECURELAB_WP30_BROWSER_TEST === '1';
  if (testDraftPolicy) {
    const { items: [physical] } = await (await page.request.get('/api/v1/rooms')).json();
    const setup = { physicalRoomId: physical.physicalRoomId, status: 'ready' };
    const room = await post('rooms', setup);
    const roomPath = `/api/v1/rooms/${room.id}`;
    const layout = await page.request.put(roomPath, {
      headers: { ...headers, 'If-Match': `"${room.version}"` },
      data: { ...setup, layout: { rows: 1, columns: 1 } },
    });
    expect(layout.status()).toBe(200);
    const { seats: [seat] } = await (await page.request.get(roomPath + '/seats')).json();
    await post('devices', { computerCode: 'FIX-DRAFT-30', serialNumber: 'FIX-SN-30',
      seatId: seat.id, status: 'ready', ipAddress: '192.0.2.30', macAddress: '02:00:00:00:00:30' });
  }

  await page.reload();
  await page.getByRole('tab', { name: 'ตอนเรียน', exact: true }).click();
  const row = page.getByRole('row').filter({ hasText: 'FIX-ROSTER-28' }).filter({ hasText: 'ตอนเรียนที่ 1' });
  await expect(row.getByText('ยังไม่ได้จัดรายชื่อ')).toBeVisible();
  await row.getByRole('button', { name: /การดำเนินการ/ }).click();
  await page.getByRole('menuitem', { name: 'แก้ไข', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'แก้ไขตอนเรียน' });
  await edit.getByRole('spinbutton', { name: /หมายเลขตอนเรียน/ }).fill('4');
  await edit.getByRole('button', { name: 'บันทึกตอนเรียน' }).click();
  await expect(edit).toHaveCount(0);
  const edited = page.getByRole('row').filter({ hasText: 'FIX-ROSTER-28' }).filter({ hasText: 'ตอนเรียนที่ 4' });
  await edited.getByRole('button', { name: /การดำเนินการ/ }).click();
  await page.getByRole('menuitem', { name: 'นำเข้ารายชื่อเข้าตอนเรียน' }).click();
  const importDialog = page.getByRole('dialog', { name: 'นำเข้ารายชื่อเข้าตอนเรียน' });
  await importDialog.getByRole('combobox', { name: /^คณะ/ }).selectOption(department.parentId);
  await importDialog.getByRole('combobox', { name: /^ภาควิชา/ }).selectOption(department.id);
  await importDialog.getByRole('combobox', { name: /^สาขาวิชา/ }).selectOption(major.id);
  await importDialog.getByRole('combobox', { name: 'ปีที่เข้าศึกษา' }).selectOption(String(year));
  await importDialog.getByLabel('เลือกไฟล์รายชื่อตอนเรียน').setInputFiles({
    name: 'admin-roster.csv', mimeType: 'text/csv',
    buffer: Buffer.from(`student_id,email,full_name\n${importedCode},s${importedCode}@email.kmutnb.ac.th,Synthetic Imported Student\n`),
  });
  await importDialog.getByRole('button', { name: 'ตรวจไฟล์', exact: true }).click();
  await expect(importDialog.getByRole('table').getByText('สร้างข้อมูลนักศึกษาและเพิ่มเข้าตอนเรียน')).toBeVisible();
  await importDialog.getByRole('button', { name: 'ยืนยันนำเข้า' }).click();
  await expect(importDialog.getByText('สร้างข้อมูลนักศึกษา 1 คน · เพิ่มสมาชิก 1 คน')).toBeVisible();
  await importDialog.getByRole('button', { name: 'เสร็จสิ้น' }).click();
  await expect(edited.getByText('1 คน', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'ตอนเรียน', exact: true }).click();
  await expect(edited.getByText('1 คน', { exact: true })).toBeVisible();
  const majorFilter = page.getByRole('combobox', { name: 'สาขาวิชา', exact: true });
  await expect(majorFilter).toHaveCount(1);
  const filtered = page.waitForResponse(response => response.url().includes('/api/v1/sections?') &&
    new URL(response.url()).searchParams.get('majorId') === major.id);
  await majorFilter.selectOption(major.id);
  expect(await (await filtered).json()).toEqual({ ids: [items[0].id], filteredCount: 1 });
  await expect(page.getByText('แสดง 1–1 จาก 1 รายการ')).toBeVisible();
  await majorFilter.selectOption('');

  const context = await browser.newContext({ baseURL: origin });
  try {
    const teacherPage = await context.newPage();
    await teacherPage.goto('/');
    await teacherPage.getByRole('button', { name: 'มีข้อมูลเปิดใช้งานบัญชี' }).click();
    await teacherPage.getByLabel('ข้อมูลเปิดใช้งาน', { exact: true }).fill(ticket.credential);
    await teacherPage.getByLabel('รหัสผ่านใหม่', { exact: true }).fill(password);
    await teacherPage.getByLabel('ยืนยันรหัสผ่านใหม่', { exact: true }).fill(password);
    await teacherPage.getByRole('button', { name: 'ยืนยันเปิดใช้งานบัญชี' }).click();
    await login(teacherPage, teacherEmail, password);
    if (testDraftPolicy) {
      const next = () => teacherPage.getByRole('button', { name: 'ถัดไป', exact: true }).click();
      await teacherPage.getByRole('button', { name: 'จัดการสอบ', exact: true }).click();
      await teacherPage.getByRole('button', { name: 'สร้างการสอบ', exact: true }).click();
      await teacherPage.getByLabel('รายวิชา *').selectOption(course.id);
      await teacherPage.getByLabel('Section *').selectOption(items[0].id);
      await next();
      await next();
      await teacherPage.getByLabel('วันที่สอบ *').fill('2032-07-18');
      await teacherPage.getByLabel('ห้องสอบ *').selectOption({ index: 1 });
      await next();
      await next();
      await next();
      await teacherPage.getByRole('checkbox', { name: 'อนุญาตทุกประเภทไฟล์' }).check();
      await teacherPage.getByLabel('จำนวนข้อสอบ *').fill('2');
      await teacherPage.getByRole('checkbox', { name: 'กำหนดเงื่อนไขการส่งไฟล์แยกรายข้อ' }).check();
      await teacherPage.getByRole('group', { name: 'ประเภทไฟล์ ข้อที่ 1' }).getByRole('radio', { name: 'กำหนดประเภทไฟล์เฉพาะข้อนี้' }).check();
      await teacherPage.getByRole('button', { name: 'กำหนดประเภทไฟล์ ข้อที่ 1' }).click();
      const dialog = teacherPage.getByRole('dialog', { name: 'กำหนดประเภทไฟล์ — ข้อที่ 1' });
      await dialog.getByRole('textbox', { name: 'ระบุนามสกุลอื่น' }).fill('wp30test');
      await dialog.getByRole('button', { name: 'เพิ่ม', exact: true }).click();
      await dialog.getByRole('button', { name: 'บันทึกการเลือก' }).click();
      await teacherPage.getByLabel('จำนวนไฟล์', { exact: true }).first().fill('2');
      await teacherPage.getByRole('button', { name: 'บันทึกร่าง' }).click();
      await expect(teacherPage.getByRole('button', { name: 'แก้ไขต่อ' })).toBeVisible();
      await teacherPage.reload();
      await teacherPage.getByRole('button', { name: 'จัดการสอบ', exact: true }).click();
      const detail = teacherPage.waitForResponse(response => /\/api\/v1\/exam-drafts\/[^/?]+$/.test(response.url()));
      await teacherPage.getByRole('button', { name: 'แก้ไขต่อ' }).click();
      const saved = await detail;
      expect((await saved.json()).state).toMatchObject({
        extensionMode: 'allow_all', questionPolicyEnabled: true,
        questionRequirements: [
          { questionNumber: 1, extensionMode: 'custom_allow_list', fileCount: { mode: 'exact', count: 2 }, allowedExtensions: ['.wp30test'] },
          { questionNumber: 2, extensionMode: 'inherit_global', fileCount: { mode: 'exact', count: 1 } },
        ],
      });
      const preview = await teacherPage.request.get(`${saved.url()}/file-policy-preview`, {
        headers: { 'If-Match': saved.headers().etag },
      });
      expect(preview.status()).toBe(200);
      expect((await preview.json()).questions).toEqual([
        { questionNumber: 1, exactCount: 2, extensionMode: 'allow_list', allowedExtensions: ['.wp30test'] },
        { questionNumber: 2, exactCount: 1, extensionMode: 'allow_all', allowedExtensions: [] },
      ]);
      await teacherPage.getByRole('button', { name: 'จัดการรายวิชา & กลุ่มเรียน', exact: true }).click();
    }
    else await teacherPage.getByText('จัดการรายวิชา & กลุ่มเรียน', { exact: true }).click();
    await teacherPage.getByRole('button', { name: 'ดูรายละเอียด' }).click();
    await expect(teacherPage.getByRole('heading', { name: 'ตอนเรียนที่ 3', exact: true })).toHaveCount(0);
    expect((await teacherPage.request.get(`/api/v1/sections/${items[2].id}/roster`)).status()).toBe(404);

    const source = teacherPage.getByRole('article').filter({ hasText: 'ตอนเรียนที่ 4' });
    await source.getByRole('button', { name: 'จัดการรายชื่อนักศึกษา' }).click();
    const roster = teacherPage.getByRole('dialog', { name: 'จัดการรายชื่อนักศึกษา' });
    await expect(roster.getByText(importedCode)).toBeVisible();
    await roster.getByRole('button', { name: 'นำเข้ารายชื่อ' }).click();
    const csv = teacherPage.getByRole('dialog', { name: 'นำเข้ารายชื่อเข้าตอนเรียน' });
    await csv.getByLabel('เลือกไฟล์รายชื่อตอนเรียน').setInputFiles({
      name: 'teacher-roster.csv', mimeType: 'text/csv', buffer: Buffer.from(`student_id\n${existingCode}\n`),
    });
    await csv.getByRole('button', { name: 'ตรวจไฟล์', exact: true }).click();
    await expect(csv.getByRole('table').getByText('พร้อมเพิ่ม')).toBeVisible();
    await csv.getByRole('button', { name: 'ยืนยันนำเข้า' }).click();
    await expect(csv.getByText('เพิ่มสมาชิก 1 คน')).toBeVisible();
    await csv.getByRole('button', { name: 'เสร็จสิ้น' }).click();
    const learner = roster.getByRole('row').filter({ hasText: existingCode });
    await learner.getByRole('button', { name: 'ย้ายตอนเรียน' }).click();
    const move = teacherPage.getByRole('dialog', { name: 'ยืนยันการย้ายตอนเรียน' });
    await move.getByRole('combobox', { name: 'ตอนเรียนปลายทาง' }).selectOption({ label: 'ตอนเรียนที่ 2' });
    await move.getByRole('button', { name: 'ยืนยันการย้าย' }).click();
    await expect(learner).toHaveCount(0);
    await roster.getByRole('button', { name: 'ปิด', exact: true }).click();

    await teacherPage.getByRole('article').filter({ hasText: 'ตอนเรียนที่ 2' })
      .getByRole('button', { name: 'จัดการรายชื่อนักศึกษา' }).click();
    await expect(learner).toBeVisible();
    await learner.getByRole('button', { name: 'นำออก', exact: true }).click();
    await teacherPage.getByRole('button', { name: 'นำออกจากตอนเรียน' }).click();
    await expect(roster.getByText('0 คน · จัดรายชื่อแล้ว')).toBeVisible();

    await page.reload();
    await page.getByRole('tab', { name: 'ตอนเรียน', exact: true }).click();
    const destination = page.getByRole('row').filter({ hasText: 'FIX-ROSTER-28' }).filter({ hasText: 'ตอนเรียนที่ 2' });
    await expect(destination.getByText('0 คน', { exact: true })).toBeVisible();
    await expect(destination.getByText('จัดรายชื่อแล้ว', { exact: true })).toBeVisible();
    const assignedPath = `/api/v1/sections/${items[1].id}`;
    const assigned = await page.request.get(assignedPath);
    const revocation = await page.request.put(assignedPath, {
      headers: { ...headers, 'If-Match': assigned.headers().etag },
      data: {
        courseId: course.id, academicYear: year, semester, sectionNumber: 2,
        primaryTeacherId: primary.id, coTeacherIds: [], status: 'active',
      },
    });
    expect(revocation.status()).toBe(200);
    expect((await teacherPage.request.get(assignedPath + '/roster')).status()).toBe(404);
    for (const current of [page, teacherPage]) {
      expect(await current.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
      expect(await current.evaluate(async () => (await indexedDB.databases()).length)).toBe(0);
    }
  } finally {
    await context.close();
  }
});
