const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const [dist, output] = process.argv.slice(2).map((value) => path.resolve(value));
const docs = path.join(__dirname, '..');
const script = '/mermaid.esm.min.mjs';
const diagrams = fs.readdirSync(docs).filter((name) => name.endsWith('.md')).flatMap((name) =>
  [...fs.readFileSync(path.join(docs, name), 'utf8').matchAll(/^\x60\x60\x60mermaid\r?\n([\s\S]*?)\r?\n\x60\x60\x60$/gm)]
    .map(([, text], index) => ({ name: name.replace('.md', '') + '-' + (index + 1), text })));
assert.ok(diagrams.length, 'No Mermaid blocks');
fs.mkdirSync(output, { recursive: true });
const server = http.createServer((request, response) => {
  const resource = new URL(request.url, 'http://localhost').pathname;
  if (resource === '/') {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end('<!doctype html><meta charset="utf-8"><div id="render"></div>');
    return;
  }
  const filename = path.resolve(dist, '.' + decodeURIComponent(resource));
  if (!filename.startsWith(dist + path.sep) || !fs.existsSync(filename) || !fs.statSync(filename).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.setHeader('Content-Type', /\.m?js$/.test(filename) ? 'text/javascript' : 'application/octet-stream');
  fs.createReadStream(filename).pipe(response);
});

async function run() {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await page.route('**/*', (route) => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
    await page.goto(base);
    await page.evaluate(async (script) => {
      const { default: mermaid } = await import(script);
      mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', maxTextSize: 100000 });
      window.localMermaid = mermaid;
    }, script);
    for (const [index, { name, text }] of diagrams.entries()) {
      const result = await page.evaluate(async ({ index, text }) => {
        const { svg } = await window.localMermaid.render('diagram' + index, text);
        const container = document.getElementById('render');
        container.innerHTML = svg;
        const node = container.querySelector('svg');
        const { width, height } = node.viewBox.baseVal;
        const glyphs = node.querySelectorAll('text, foreignObject').length;
        return { svg, width, height, glyphs, parseError: !!node.querySelector('.error-icon, .error-text') };
      }, { index, text });
      assert.ok(!result.parseError && result.width > 0 && result.height > 0 && result.glyphs > 0, name);
      fs.writeFileSync(path.join(output, name + '.svg'), result.svg);
      await page.locator('#render > svg').screenshot({ path: path.join(output, name + '.png') });
      console.log(name + ' | ' + Math.round(result.width) + 'x' + Math.round(result.height) + ' | ' + result.glyphs + ' text/label elements');
    }
    console.log('Rendered ' + diagrams.length + ' diagrams in Chromium ' + browser.version());
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => server.close());
