import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

for (const extension of ['pdf', 'xlsx']) {
  test('browser reads the ' + extension + ' roster through the lazy parser', async ({ page }) => {
    const bytes = [...readFileSync('e2e/fixtures/roster.' + extension)];
    await page.goto('/');
    const rows = await page.evaluate(async ({ bytes, extension }) => {
      const path = '/src/services/rosterImport.ts';
      const roster: typeof import('../src/services/rosterImport') = await import(path);
      const table = await roster.readRosterFile(new File([new Uint8Array(bytes)], 'roster.' + extension));
      return roster.reviewNewStudents(table, [], []);
    }, { bytes, extension });
    expect(rows).toEqual([expect.objectContaining({ studentCode: '6700000000001', fullName: 'Demo Student', error: '' })]);
  });
}
