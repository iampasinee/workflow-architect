import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const frontend = 'http://127.0.0.1:3001';
const backend = 'http://127.0.0.1:28083';
const sessionPath = '/api/v1/auth/session';
const banner = 'ไม่สามารถเชื่อมต่อบริการยืนยันตัวตนได้ กรุณาลองอีกครั้ง';

async function freePort() {
  const server = net.createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

async function probe(url) {
  const start = performance.now();
  const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
  const body = await response.json().catch(() => null);
  return {
    status: response.status,
    ms: Math.round(performance.now() - start),
    code: body?.code,
    health: body?.status,
  };
}

async function openLogin(page, origin, reload = false) {
  const errors = [];
  const consoleMessages = [];
  const onError = error => errors.push(error.name);
  const onConsole = message => {
    if (message.type() === 'error') consoleMessages.push(message.text());
  };
  page.on('pageerror', onError);
  page.on('console', onConsole);
  const sessionResponse = page.waitForResponse(
    response => response.url() === origin + sessionPath && response.request().method() === 'GET',
  );
  try {
    const document = await (reload ? page.reload() : page.goto(origin));
    assert.equal(document.status(), 200);
    const response = await sessionResponse;
    const form = page.getByLabel('อีเมลมหาวิทยาลัย');
    await form.waitFor();
    assert.equal(await page.getByText('Workflow Demo').count(), 0);
    assert.equal(errors.length, 0);
    const body = await response.json().catch(() => null);
    return {
      document_status: document.status(),
      session_status: response.status(),
      session_code: body?.code ?? null,
      health_banner_visible: await page.getByText(banner, { exact: true }).isVisible(),
      trace_matches_response: Boolean(
        body?.correlationId && response.headers()['x-request-id'] === body.correlationId,
      ),
      page_errors: errors.length,
      console_http_errors: consoleMessages.filter(message => message.includes('Failed to load resource')).length,
    };
  } finally {
    page.off('pageerror', onError);
    page.off('console', onConsole);
  }
}

async function withIsolatedVite(port, target, run) {
  let proxyRefused = false;
  const app = spawn(process.execPath, [
    'node_modules/vite/bin/vite.js', '--mode', 'real', '--host', '127.0.0.1',
    '--port', String(port), '--strictPort',
  ], {
    env: { ...process.env, SECURELAB_DEV_API: target, DISABLE_HMR: 'true' },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  app.stderr.setEncoding('utf8').on('data', msg => {
    proxyRefused ||= msg.includes('ECONNREFUSED');
  });
  const stopped = once(app, 'exit');
  const origin = 'http://127.0.0.1:' + port;
  try {
    let ready = false;
    for (let attempt = 0; attempt < 40; attempt++) {
      assert.equal(app.exitCode, null, 'Isolated Vite exited before serving its port.');
      try {
        const response = await fetch(origin, { signal: AbortSignal.timeout(1000) });
        if (response.ok) {
          await response.text();
          ready = true;
          break;
        }
      } catch { /* Retry while the isolated Vite process binds its port. */ }
      await delay(250);
    }
    assert(ready, 'Isolated Vite did not start.');
    return await run(origin, () => proxyRefused);
  } finally {
    if (app.exitCode === null && app.signalCode === null) app.kill();
    await stopped;
  }
}

const live = await probe(backend + '/health/live');
const ready = await probe(backend + '/health/ready');
const direct = await probe(backend + sessionPath);
const proxy = await probe(frontend + sessionPath);
assert.equal(live.status, 200);
assert.equal(ready.status, 200);
for (const response of [direct, proxy]) {
  assert.equal(response.status, 401);
  assert.equal(response.code, 'AUTH_REQUIRED');
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const actual = await openLogin(page, frontend);
  const reload = await openLogin(page, frontend, true);
  for (const result of [actual, reload]) {
    assert.equal(result.session_status, 401);
    assert.equal(result.session_code, 'AUTH_REQUIRED');
    assert.equal(result.health_banner_visible, false);
    assert.equal(result.trace_matches_response, true);
  }
  const isolated = await browser.newPage();
  const [vitePort, unusedPort] = await Promise.all([freePort(), freePort()]);
  const outage = await withIsolatedVite(vitePort, 'http://127.0.0.1:' + unusedPort, async (origin, refused) => {
    const result = await openLogin(isolated, origin);
    assert(result.session_status >= 500);
    assert(result.health_banner_visible);
    assert(refused(), 'Vite did not log an upstream connection refusal.');
    return { ...result, upstream_connection_refused: true };
  });
  const recovered = await withIsolatedVite(vitePort, backend, async origin => {
    const result = await openLogin(isolated, origin, true);
    assert.equal(result.session_status, 401);
    assert.equal(result.session_code, 'AUTH_REQUIRED');
    assert.equal(result.health_banner_visible, false);
    assert.equal(result.trace_matches_response, true);
    return result;
  });
  console.log(JSON.stringify({ live, ready, direct, proxy, actual, reload, outage, recovered }, null, 2));
} finally {
  await browser.close();
}
