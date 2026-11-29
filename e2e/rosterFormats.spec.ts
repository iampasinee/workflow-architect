import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

for (const extension of ['pdf', 'xlsx']) {
  test('browser reads the ' + extension + ' roster through the lazy parser', async ({ page }) => {
    const bytes = [...readFileSync('e2e/fixtures/roster.' + extension)];
    await page.goto('/');
    const rows = await page.evaluate(async ({ bytes, extension }) => {
      const path = '/src/services/rosterImport.ts';
      const roster: typeof import('../src/services/rosterImport') = await import(path);
      const academicPath = '/src/services/academicState.ts';
      const { createInitialAcademicState }: typeof import('../src/services/academicState') = await import(academicPath);
      const table = await roster.readRosterFile(new File([new Uint8Array(bytes)], 'roster.' + extension));
      return roster.reviewNewStudents(table, [], [], createInitialAcademicState(), { majorId: 'program_inet', admissionYear: 2567 });
    }, { bytes, extension });
    expect(rows).toEqual([expect.objectContaining({ studentCode: '6700000000001', fullName: 'Demo Student', error: '' })]);
  });
}
