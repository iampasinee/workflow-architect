import { expect, test } from '@playwright/test';
import { adminCatalog } from './teachingAssignmentSupport';

test('Chromium renders the local UI fonts with external requests blocked', async ({ page, context, baseURL }, info) => {
  const requests = new Map<string, { status: number; mime: string }>();
  const blocked: string[] = [];
  const fontErrors: string[] = [];
  await context.route(/^https?:/, (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    blocked.push(url.origin);
    return route.abort();
  });
  page.on('response', (response) => {
    if (response.request().resourceType() === 'font') {
      requests.set(new URL(response.url()).pathname, {
        status: response.status(),
        mime: response.headers()['content-type'],
      });
    }
  });
  page.on('console', (message) => {
    if (/decode downloaded font|OTS parsing|font.*CORS/i.test(message.text())) fontErrors.push(message.text());
  });
  await adminCatalog(page);
  await expect(page.getByRole('heading', { name: 'จัดการรายวิชาและตอนเรียน' })).toHaveCSS('font-weight', '700');

  const weights = await page.evaluate(async () => {
    const samples: Record<string, Record<string, number[]>> = {
      Sarabun: { 'ข้อมูล': [400, 500, 600, 700], 'SecureLab': [400, 500, 600, 700] },
      'IBM Plex Mono': { CS301: [400, 500, 600] },
      'Noto Sans Thai': { 'ข้อมูล': [400, 700] },
    };
    return Promise.all(Object.entries(samples).flatMap(([family, texts]) =>
      Object.entries(texts).flatMap(([sample, weights]) => weights.map(async (weight) => {
        const font = `${weight} 16px "${family}"`;
        const faces = await document.fonts.load(font, sample);
        return { family, weight, sample, loaded: faces.length > 0 && faces.every((face) => face.status === 'loaded') && document.fonts.check(font, sample) };
      })),
    ));
  });
  expect(weights.every(({ loaded }) => loaded)).toBe(true);
  await expect(page.locator('body')).toHaveCSS('font-size', '16px');
  await expect(page.locator('body')).toHaveCSS('line-height', '25.6px');
  const client = await context.newCDPSession(page);
  await client.send('DOM.enable');
  await client.send('CSS.enable');
  const { root } = await client.send('DOM.getDocument');
  const code = page.locator('main .font-mono').filter({ hasText: /^CS301$/ }).first();
  const course = page.getByText('Data Structures and Algorithms', { exact: true }).first();
  const thai = page.getByRole('heading', { name: 'จัดการรายวิชาและตอนเรียน' });
  const stat = page.locator('main article strong.font-mono').first();
  const expected = [
    { target: thai, family: 'Sarabun' },
    { target: course, family: 'Sarabun' },
    { target: code, family: 'IBM Plex Mono' },
    { target: stat, family: 'IBM Plex Mono' },
  ];
  const rendered = [];
  for (const { target, family } of expected) {
    await target.evaluate((node) => node.setAttribute('data-font-probe', 'current'));
    const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-font-probe="current"]' });
    const { fonts } = await client.send('CSS.getPlatformFontsForNode', { nodeId });
    expect(fonts.some((font) =>
      font.postScriptName.startsWith(`${family.replaceAll(' ', '')}-`) && font.isCustomFont && font.glyphCount > 0,
    ), JSON.stringify(fonts)).toBe(true);
    rendered.push({ text: await target.textContent(), fonts });
    await target.evaluate((node) => node.removeAttribute('data-font-probe'));
  }
  expect(requests.size).toBeGreaterThanOrEqual(12);
  for (const [path, result] of requests) {
    expect(path).toMatch(/^\/fonts\/.*\.woff2$/);
    expect(result.status).toBe(200);
    expect(result.mime).toMatch(/^font\/woff2\b/);
  }
  expect(blocked).toEqual([]);
  expect(fontErrors).toEqual([]);
  await info.attach('font-runtime', {
    body: JSON.stringify({ weights, requests: Object.fromEntries(requests), rendered, blocked, fontErrors }, null, 2),
    contentType: 'application/json',
  });
});
