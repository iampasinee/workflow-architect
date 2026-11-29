import { test, expect } from '@playwright/test';
import type * as Uploads from '../src/services/stagedUploadStorage';

test('aborted IndexedDB delete, rename, replacement and counter retain committed bytes after reload', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const path = '/src/services/stagedUploadStorage.ts';
    const api: typeof Uploads = await import(path);
    const key = 'exam:student:attempt:first';
    const [sequence] = await api.reserveUploadSequences(key, 1);
    const row = { uploadId: 'immutable-id', sessionKey: key, questionNumber: 2, originalName: 'x.py',
      submissionName: 's_2.py', uploadSequence: sequence, extension: '.py', status: 'ready' as const,
      progress: 100, lastUpdated: new Date().toISOString(), sizeBytes: 3, blob: new Blob(['old']) };
    await api.saveStagedUpload(row);
    const failures: boolean[] = [];
    let aborts = 0;
    for (const operation of ['delete', 'rename', 'replace', 'reserve']) {
      const method = operation === 'delete' ? 'delete' : 'put';
      const original = IDBObjectStore.prototype[method];
      Object.defineProperty(IDBObjectStore.prototype, method, { value: function (...args: Parameters<typeof original>) {
        const request = Reflect.apply(original, this, args);
        request.addEventListener('success', () => { aborts++; this.transaction.abort(); }, { once: true });
        return request;
      } });
      try {
        if (operation === 'delete') await api.deleteStagedUpload(row.uploadId);
        if (operation === 'rename') await api.patchStagedUpload(key, row.uploadId, { submissionName: 'new.py' });
        if (operation === 'replace') await api.saveQuestionFiles([{ ...row, blob: new Blob(['new']) }]);
        if (operation === 'reserve') await api.reserveUploadSequences(key, 2);
        failures.push(false);
      } catch { failures.push(true); }
      finally { Object.defineProperty(IDBObjectStore.prototype, method, { value: original }); }
    }
    return { aborts, failures, next: await api.reserveUploadSequences(key, 1) };
  });
  expect(result).toEqual({ aborts: 4, failures: [true, true, true, true], next: [2] });
  await page.reload();
  const restored = await page.evaluate(async () => {
    const path = '/src/services/stagedUploadStorage.ts';
    const api: typeof Uploads = await import(path);
    const [row] = await api.getStagedUploads('exam:student:attempt:first');
    return [row.uploadId, row.submissionName, row.uploadSequence, await row.blob.text(),
      (await api.getStagedUploads('exam:student:attempt:second')).length];
  });
  expect(restored).toEqual(['immutable-id', 's_2.py', 1, 'old', 0]);
});

test('display reset preserves drafts, canonical history and unrelated origin data', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'จำลองระบบแล็บ' }).click();
  const before = await page.evaluate(() => {
    localStorage.setItem('unrelated-example', 'keep');
    localStorage.setItem('securelab_teacher_exam_drafts_v1', '[]');
    return Object.fromEntries(Object.entries(localStorage));
  });
  await page.getByRole('button', { name: 'รีเซ็ตการแสดงผลตัวจำลอง' }).click();
  expect(await page.evaluate(() => Object.fromEntries(Object.entries(localStorage)))).toEqual(before);
});

test('invalid persisted root blocks startup without overwriting original', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('securelab_students', '{}'));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('securelab_students');
  expect(await page.evaluate(() => localStorage.getItem('securelab_students'))).toBe('{}');
});

test('interrupted startup commit displays recovery and completes on reload', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('injected')) return;
    sessionStorage.setItem('injected', '1');
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'securelab_seat_assignments') throw new DOMException('Injected quota', 'QuotaExceededError');
      return write.call(this, key, value);
    };
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('ระบบหยุดการทำงาน');
  const pending = await page.evaluate(() => JSON.parse(localStorage.getItem('securelab_pending_commit_v1')!));
  expect(pending.securelab_seat_assignments).toBeTruthy();
  await page.reload();
  await expect(page.getByRole('button', { name: 'จำลองระบบแล็บ' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('securelab_pending_commit_v1'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('securelab_seat_assignments'))).toBe(pending.securelab_seat_assignments);
});
