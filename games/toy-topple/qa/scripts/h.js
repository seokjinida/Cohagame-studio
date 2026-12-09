// QA harness (independent of src/test). Serves index.html at a fake origin, maps jsDelivr URLs to local libs.
// Usage: LIBS=/path/node_modules node <script>
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const SRC = path.resolve(__dirname, '../../src/index.html');
const LIBS = process.env.LIBS || '/tmp/claude-0/s/179477471352/scratchpad/libs/node_modules';
const CDN = {
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js': path.join(LIBS, 'three/build/three.module.js'),
  'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js': path.join(LIBS, 'cannon-es/dist/cannon-es.js'),
};
const ORIGIN = 'http://qa.test/';
async function open(o = {}) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: o.viewport || { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: o.isMobile !== false, hasTouch: true });
  const page = await context.newPage();
  const errors = [], requests = [], logs = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); if (m.type() === 'warning') logs.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.route('**/*', async route => {
    const url = route.request().url(); requests.push(url);
    if (url === ORIGIN) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(SRC, 'utf8') });
    if (CDN[url]) {
      let body = fs.readFileSync(CDN[url], 'utf8');
      // QA instrumentation (library side only, game code untouched): expose the physics world for inspection
      if (o.instrument && url.includes('cannon-es')) body += '\n;{const _ab=World.prototype.addBody;World.prototype.addBody=function(b){globalThis.__qaWorld=this;return _ab.call(this,b);};globalThis.__qaCANNON={Body,Vec3};}\n';
      return route.fulfill({ status: 200, contentType: 'application/javascript', body });
    }
    return route.abort();
  });
  if (o.init) for (const f of o.init) await page.addInitScript(f.fn, f.arg);
  await page.goto(ORIGIN);
  await page.waitForFunction(() => window.__ttReady === true, null, { timeout: 30000 });
  return { browser, context, page, errors, requests, logs };
}
async function cdp(page) { return page.context().newCDPSession(page); }
async function touch(c, type, x, y) { await c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); }
async function drag(page, x0, y0, x1, y1, steps = 12, holdMs = 0) {
  const c = await cdp(page);
  await touch(c, 'touchStart', x0, y0);
  for (let i = 1; i <= steps; i++) { await touch(c, 'touchMove', x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); await page.waitForTimeout(16); }
  if (holdMs) await page.waitForTimeout(holdMs);
  await touch(c, 'touchEnd'); await c.detach();
}
async function tap(page, x, y) { const c = await cdp(page); await touch(c, 'touchStart', x, y); await page.waitForTimeout(30); await touch(c, 'touchEnd'); await c.detach(); }
module.exports = { open, drag, tap, cdp, touch };
