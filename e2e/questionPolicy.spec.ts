import { expect, test, type Page } from '@playwright/test';
import type { ExamSession, Submission } from '../src/types';
import { installFixture, readStored } from './fixtures';

const examKey = 'securelab_exams';
const next = (page: Page) => page.getByRole('button', { name: 'ถัดไป', exact: true }).click();
const capture = (page: Page, name: string) => page.screenshot({ path: test.info().outputPath(name) });
const file = (name: string, text = 'Synthetic exam answer') => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(text) });

async function teacher(page: Page, route = 'จัดการสอบ') {
  await page.goto('/');
  await page.getByRole('button', { name: /อาจารย์คุมสอบ/ }).click();
  await page.getByRole('navigation', { name: 'เมนูอาจารย์ผู้สอน' }).getByRole('button', { name: route, exact: true }).click();
}

async function toFileStep(page: Page, fresh: boolean) {
  await next(page);
  await next(page);
  if (fresh) {
    await page.getByLabel('วันที่สอบ *').fill('2032-07-18');
    await page.getByLabel('ห้องสอบ *').selectOption({ label: (await page.getByRole('option', { name: /B4-08 — พร้อมสอบ/ }).textContent())!.trim() });
  }
  await next(page);
  await next(page);
  await next(page);
}

async function toReview(page: Page) {
  await next(page);
  await next(page);
  await page.getByRole('button', { name: 'ไปตรวจสอบและบันทึก' }).click();
  await expect(page.getByRole('heading', { name: 'ตรวจสอบและบันทึก' })).toBeVisible();
}

test('Teacher publishes, reviews and edits optional question requirements with confirmed shrinking', async ({ page }) => {
  test.setTimeout(90_000);
  await page.clock.setFixedTime(new Date('2026-01-15T05:00:00Z'));
  await installFixture(page);
  await teacher(page);
  await page.getByRole('button', { name: 'สร้างการสอบ', exact: true }).first().click();
  await page.getByLabel('รายวิชา *').selectOption('crs_0001');
  await page.getByLabel('Section *').selectOption('fixture-section-period-2');
  const questionCount = page.getByLabel(/จำนวนข้อสอบ/);
  await expect(questionCount).toHaveCount(0);
  await toFileStep(page, true);
  await questionCount.fill('5');
  await capture(page, 'teacher-question-count.png');
  const master = page.getByRole('checkbox', { name: 'กำหนดเงื่อนไขการส่งไฟล์แยกรายข้อ' });
  await expect(master).not.toBeChecked();
  await capture(page, 'teacher-policy-disabled.png');
  await page.setViewportSize({ width: 1440, height: 900 });
  await capture(page, 'teacher-global-allow-list.png');
  await page.getByRole('button', { name: 'กำหนดประเภทไฟล์', exact: true }).click();
  const global = page.getByRole('dialog', { name: 'กำหนดประเภทไฟล์โดยรวม' });
  await capture(page, 'teacher-extension-selector.png');
  await global.getByRole('button', { name: 'Source Code', exact: true }).click();
  await global.getByRole('button', { name: 'เลือกทั้งกลุ่ม' }).click();
  await capture(page, 'teacher-extension-category.png');
  await global.getByRole('button', { name: 'ยกเลิกทั้งกลุ่ม' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await global.getByRole('textbox', { name: 'ค้นหานามสกุลไฟล์' }).fill('PY');
  await global.getByRole('button', { name: '.py', exact: true }).click();
  await capture(page, 'mobile-extension-selector.png');
  await page.keyboard.press('Escape');
  await expect(global).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('checkbox', { name: 'อนุญาตทุกประเภทไฟล์' }).check();
  await expect(page.getByRole('button', { name: 'กำหนดประเภทไฟล์', exact: true })).toHaveCount(0);
  await capture(page, 'teacher-allow-all.png');
  await master.check();
  const questionOne = page.getByRole('group', { name: 'ประเภทไฟล์ ข้อที่ 1' });
  await expect(questionOne.getByRole('radio', { name: 'อิงตามข้อกำหนดโดยรวม' })).toBeChecked();
  await expect(page.getByRole('button', { name: /กำหนดประเภทไฟล์ ข้อที่/ })).toHaveCount(0);
  await questionOne.getByRole('radio', { name: 'กำหนดประเภทไฟล์เฉพาะข้อนี้' }).check();
  await expect(page.getByText(/ข้อ 1.*เลือกประเภทไฟล์อย่างน้อย/)).toBeVisible();
  await page.getByRole('button', { name: 'กำหนดประเภทไฟล์ ข้อที่ 1' }).click();
  const picker = page.getByRole('dialog', { name: 'กำหนดประเภทไฟล์ — ข้อที่ 1' });
  for (const extension of ['PY', 'WP30TEST']) {
    await picker.getByRole('textbox', { name: 'ระบุนามสกุลอื่น' }).fill(extension);
    await picker.getByRole('button', { name: 'เพิ่ม', exact: true }).click();
  }
  await capture(page, 'teacher-extension-custom.png');
  await picker.getByRole('button', { name: '.pdf', exact: true }).click();
  await picker.getByRole('button', { name: 'บันทึกการเลือก' }).click();
  await page.getByLabel('จำนวนไฟล์', { exact: true }).first().fill('2');
  await questionOne.getByRole('radio', { name: 'อิงตามข้อกำหนดโดยรวม' }).check();
  await page.getByRole('checkbox', { name: 'อนุญาตทุกประเภทไฟล์' }).uncheck();
  await expect(page.getByText(/ข้อ 1.*นอกเหนือ/)).toHaveCount(0);
  await expect(page.getByText('.zip, .pdf', { exact: true }).first()).toBeVisible();
  await questionOne.getByRole('radio', { name: 'กำหนดประเภทไฟล์เฉพาะข้อนี้' }).check();
  await expect(page.getByLabel('จำนวนไฟล์', { exact: true }).first()).toHaveValue('2');
  await expect(page.getByText(/ข้อ 1.*นอกเหนือ.*\.py/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await questionOne.scrollIntoViewIfNeeded();
  await capture(page, 'teacher-inheritance-mobile.png');
  await page.getByRole('button', { name: 'กำหนดประเภทไฟล์ ข้อที่ 1' }).click();
  await picker.getByRole('textbox', { name: 'ระบุนามสกุลอื่น' }).fill('docx');
  await picker.getByRole('button', { name: 'เพิ่ม', exact: true }).click();
  await expect(picker.getByText('นามสกุลนี้อยู่นอกประเภทไฟล์โดยรวม', { exact: true })).toBeVisible();
  await expect(picker.getByRole('button', { name: '.docx', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('checkbox', { name: 'อนุญาตทุกประเภทไฟล์' }).check();
  await capture(page, 'teacher-policy-enabled.png');
  await toReview(page);
  await expect(page.getByRole('row', { name: /1 เท่ากับ 2 ไฟล์ .*\.p/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /3 เท่ากับ 1 ไฟล์ อนุญาตทุกนามสกุลไฟล์ อิงตามข้อกำหนดโดยรวม/ })).toBeVisible();
  await capture(page, 'teacher-review.png');
  await page.getByRole('button', { name: 'สร้างการสอบ', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'จัดการสอบ', exact: true })).toBeVisible();
  const created = (await readStored<ExamSession[]>(page, examKey)).find((exam) => exam.examDate === '2032-07-18')!;
  expect(created.questionCount).toBe(5);
  expect(created.fileRequirements.questionRequirements?.map((row) => row.questionNumber)).toEqual([1, 2, 3, 4, 5]);
  await page.getByRole('row').filter({ hasText: '2032-07-18' }).getByRole('button', { name: /แก้ไข/ }).click();
  await toFileStep(page, false);
  await questionCount.fill('3');
  const confirmation = page.getByRole('dialog', { name: 'ยืนยันการลดจำนวนข้อสอบ' });
  await confirmation.getByRole('button', { name: 'คงจำนวนข้อเดิม' }).click();
  await expect(questionCount).toHaveValue('5');
  await questionCount.fill('3');
  await confirmation.getByRole('button', { name: 'ยืนยันลดจำนวนข้อ' }).click();
  await toReview(page);
  await page.getByRole('button', { name: 'บันทึกการแก้ไข' }).click();
  await expect.poll(async () => (await readStored<ExamSession[]>(page, examKey)).find(({ id }) => id === created.id)?.questionCount).toBe(3);
  const edited = (await readStored<ExamSession[]>(page, examKey)).find(({ id }) => id === created.id)!;
  expect(edited.fileRequirements.questionRequirements).toEqual(created.fileRequirements.questionRequirements?.slice(0, 3));
  await page.evaluate(({ id }) => {
    const key = 'securelab_submissions';
    const records = JSON.parse(localStorage.getItem(key) || '[]');
    records.push({ id: 'protected-policy-test', examId: id, studentId: 'std_0002', submittedAt: '2026-12-05T03:00:00Z',
      status: 'submitted', integrityCheck: 'unverified', files: [] });
    localStorage.setItem(key, JSON.stringify(records));
  }, edited);
  await teacher(page);
  await page.getByRole('row').filter({ hasText: '2032-07-18' }).getByRole('button', { name: /แก้ไข/ }).click();
  await toFileStep(page, false);
  await questionCount.fill('4');
  await page.getByRole('group', { name: 'ประเภทไฟล์ ข้อที่ 4' }).getByRole('radio', { name: 'กำหนดประเภทไฟล์เฉพาะข้อนี้' }).check();
  await page.getByRole('button', { name: 'กำหนดประเภทไฟล์ ข้อที่ 4' }).click();
  const fourth = page.getByRole('dialog', { name: 'กำหนดประเภทไฟล์ — ข้อที่ 4' });
  await fourth.getByRole('button', { name: '.pdf', exact: true }).click();
  await fourth.getByRole('button', { name: 'บันทึกการเลือก' }).click();
  await toReview(page);
  await page.getByRole('button', { name: 'บันทึกการแก้ไข' }).click();
  await expect(page.getByText('เปลี่ยนเงื่อนไขการส่งไฟล์ไม่ได้', { exact: true })).toBeVisible();
  expect((await readStored<ExamSession[]>(page, examKey)).find(({ id }) => id === edited.id)).toEqual(edited);
});

test.use({ timezoneId: 'Asia/Bangkok' });

async function seedStudent(page: Page) {
  await page.clock.install({ time: new Date('2026-12-05T03:00:00Z') });
  await installFixture(page);
  await page.goto('/');
  await page.evaluate(() => {
    const exams = JSON.parse(localStorage.getItem('securelab_exams')!) as ExamSession[];
    localStorage.setItem('securelab_exams', JSON.stringify(exams.map((exam) => exam.id === 'exam_0001' ? {
      ...exam, examDate: '2026-12-05', startTime: '09:00', endTime: '10:30', status: 'in_progress', questionCount: 5,
      fileRequirements: { ...exam.fileRequirements, acceptedExtensions: ['.py', '.pdf', '.zip'], requiredFileCount: 1,
        questionRequirements: [
          { questionNumber: 1, allowedExtensions: ['.py', '.pdf'], fileCount: { mode: 'exact', count: 2 },
            requiredExtensionCounts: [{ extension: '.py', count: 1 }, { extension: '.pdf', count: 1 }] },
          { questionNumber: 2, fileCount: { mode: 'maximum', count: 1 } },
          { questionNumber: 3, fileCount: { mode: 'minimum', count: 1 } },
        ] },
    } : exam)));
    const previous = JSON.parse(localStorage.getItem('securelab_submissions')!) as Submission[];
    localStorage.setItem('securelab_submissions', JSON.stringify(previous.filter((entry) => entry.examId !== 'exam_0001')));
  });
}

async function studentRules(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /นักศึกษา \(เคยลงทะเบียนแล้ว\)/ }).click();
  await page.getByRole('button', { name: 'ไปยังข้อมูลการสอบและระเบียบห้องสอบ' }).click();
}

async function startStudent(page: Page) {
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'ยืนยันและเริ่มทำข้อสอบ' }).click();
  await expect(page.getByText('เลือกข้อสอบสำหรับไฟล์คำตอบ')).toBeVisible();
}

const chooseQuestion = (page: Page, number: number) =>
  page.locator('label').filter({ has: page.locator(`input[name="answer-question"][value="${number}"]`) }).click();

test('Student staging survives reload, preserves replacement identity and enforces completeness', async ({ page }) => {
  test.setTimeout(90_000);
  await seedStudent(page);
  await studentRules(page);
  await expect(page.getByText(/จำนวนข้อสอบ 5 ข้อ/)).toBeVisible();
  await expect(page.getByRole('row', { name: /1 เท่ากับ 2 ไฟล์/ })).toBeVisible();
  await capture(page, 'student-rules.png');
  await startStudent(page);
  await expect(page.getByRole('radio', { name: /^ข้อ / })).toHaveCount(5);
  await chooseQuestion(page, 1);
  const upload = page.locator('input[type="file"]').first();
  await upload.setInputFiles(file('declined.zip'));
  await expect(page.getByText(/ข้อ 1 · ไม่อนุญาตไฟล์ \.zip/)).toBeVisible();
  await capture(page, 'student-invalid-extension.png');
  await upload.setInputFiles(file('answer1.PY'));
  await expect(page.getByText('พร้อมส่ง', { exact: true })).toHaveCount(1);
  await expect(page.getByLabel('สถานะไฟล์รายข้อ')).toContainText('ขาด .pdf');
  await capture(page, 'student-missing.png');
  await studentRules(page);
  await startStudent(page);
  await chooseQuestion(page, 1);
  await expect(page.getByText('พร้อมส่ง', { exact: true })).toHaveCount(1);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'เลือกไฟล์แทนที่' }).click();
  await (await chooser).setFiles(file('replacement.py'));
  const replace = page.getByRole('dialog', { name: 'ยืนยันการแทนที่ไฟล์' });
  await replace.getByRole('button', { name: 'แทนที่ไฟล์' }).click();
  await expect(page.getByText('replacement.py', { exact: true })).toBeVisible();
  await expect(page.getByText('พร้อมส่ง', { exact: true })).toHaveCount(1);
  await upload.setInputFiles(file('extra.py'));
  await expect(page.getByText('พร้อมส่ง', { exact: true })).toHaveCount(2);
  await upload.setInputFiles(file('report.pdf'));
  await expect(page.getByText('ข้อ 1 ส่งได้ไม่เกิน 2 ไฟล์', { exact: true })).toBeVisible();
  await capture(page, 'student-maximum.png');
  await expect(page.getByRole('button', { name: 'เสร็จสิ้นการสอบและส่งไฟล์' })).toBeDisabled();
  await page.getByRole('button', { name: 'ลบไฟล์', exact: true }).last().click();
  await page.getByRole('dialog', { name: 'ยืนยันการลบไฟล์' }).getByRole('button', { name: 'ลบไฟล์' }).click();
  await expect(page.getByLabel('สถานะไฟล์รายข้อ')).toContainText('พร้อมส่ง 1 ไฟล์');
  await upload.setInputFiles(file('report.pdf'));
  await expect(page.getByLabel('สถานะไฟล์รายข้อ')).toContainText('ครบตามเงื่อนไขรายข้อ');
  await chooseQuestion(page, 3);
  await upload.setInputFiles(file('part3.py'));
  await expect(page.getByRole('button', { name: 'เสร็จสิ้นการสอบและส่งไฟล์' })).toBeEnabled();
  await page.setViewportSize({ width: 390, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await capture(page, 'student-responsive.png');
  await page.getByRole('button', { name: 'เสร็จสิ้นการสอบและส่งไฟล์' }).click();
  await page.getByRole('button', { name: 'เสร็จสิ้นและส่งไฟล์' }).click();
  await expect(page.getByText('ยืนยันการส่งไฟล์สำเร็จ (ST7)')).toBeVisible();
  const rows = await readStored<Submission[]>(page, 'securelab_submissions');
  expect(rows.find(({ examId }) => examId === 'exam_0001')).toMatchObject({ questionCompliance: { status: 'complete' }, files: [
    { originalName: 'replacement.py' }, { originalName: 'report.pdf' }, { originalName: 'part3.py' },
  ] });
});

test('time expiry preserves admitted incomplete files and Teacher can inspect the saved outcome', async ({ page }) => {
  await seedStudent(page);
  await studentRules(page);
  await startStudent(page);
  await chooseQuestion(page, 1);
  await page.locator('input[type="file"]').first().setInputFiles(file('partial.py'));
  await expect(page.getByText('พร้อมส่ง', { exact: true })).toHaveCount(1);
  await page.clock.setSystemTime(new Date('2026-12-05T03:31:00Z'));
  await page.clock.runFor(1500);
  await expect(page.getByText('ยืนยันการส่งไฟล์สำเร็จ (ST7)')).toBeVisible();
  const receipt = (await readStored<Submission[]>(page, 'securelab_submissions')).find(({ examId }) => examId === 'exam_0001')!;
  expect(receipt.status).toBe('submitted');
  expect(receipt.files).toHaveLength(1);
  expect(receipt.files[0].originalName).toBe('partial.py');
  expect(receipt.questionCompliance?.status).toBe('incomplete');
  expect(receipt.questionCompliance?.questions[0].issues.join(' ')).toContain('.pdf');
  await teacher(page, 'คลังไฟล์คำตอบ');
  await page.getByText('เปิดดูไฟล์', { exact: true }).first().click();
  const incomplete = page.getByText('ส่งแล้วแต่เงื่อนไขยังไม่ครบ', { exact: true });
  await incomplete.click();
  await expect(page.getByText(/ข้อ 1 · ส่ง 1 ไฟล์.*ขาด \.pdf/)).toBeVisible();
  await capture(page, 'teacher-incomplete.png');
});
