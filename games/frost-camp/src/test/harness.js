// Playwright harness: serves index.html from a fake origin, maps the jsDelivr CDN URL to the local three package,
// emulates a 390x844 touch phone with SwiftShader WebGL.
// Usage: LIBS=/path/to/node_modules node test/<script>.js
const path = require('path');
const fs = require('fs');
const LIBS = process.env.LIBS || path.resolve(__dirname, '..', '..', '..', '..', 'node_modules');
const { chromium } = require(require.resolve('playwright', { paths: [LIBS, __dirname, process.cwd()] }));
const SRC = process.env.FC_SRC || path.resolve(__dirname, '..', 'index.html');   // FC_SRC: another build (before/after shots)
const CDN = { 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js': path.join(LIBS, 'three/build/three.module.js') };
const ORIGIN = 'http://frost-camp.test/';

async function open(opts = {}) {
  const browser = opts.browser || await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: opts.viewport || { width: 390, height: 844 }, deviceScaleFactor: opts.dpr || 1, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [], requests = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.route('**/*', async route => {
    const url = route.request().url();
    requests.push(url);
    if (url === ORIGIN || url === ORIGIN + 'index.html') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(SRC, 'utf8') });
    if (CDN[url]) { if (opts.blockCdn) return route.abort(); return route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(CDN[url], 'utf8') }); }
    return route.abort();
  });
  if (opts.noStorage) await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('SecurityError: storage blocked'); } }); });
  if (opts.vibrateLog) await page.addInitScript(() => { window.__vib = []; navigator.vibrate = p => { window.__vib.push(p); return true; }; });
  await page.goto(ORIGIN);
  if (!opts.blockCdn) await page.waitForFunction(() => window.__fcReady === true, null, { timeout: 30000 });
  return { browser, context, page, errors, requests };
}
const sessions = new WeakMap();
async function cdp(page) { if (!sessions.has(page)) sessions.set(page, await page.context().newCDPSession(page)); return sessions.get(page); }
async function touch(page, type, x, y) { const c = await cdp(page); await c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); }
async function tap(page, x, y) { await touch(page, 'touchStart', x, y); await touch(page, 'touchEnd'); }
module.exports = { open, touch, tap, ORIGIN, LIBS };
