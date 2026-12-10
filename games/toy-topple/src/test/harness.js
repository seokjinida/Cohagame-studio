// Shared Playwright harness: serves index.html from a fake origin and maps the
// jsDelivr CDN URLs to locally installed npm packages (same versions).
// Usage: LIBS=/path/to/node_modules node test/<script>.js
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const SRC = path.resolve(__dirname, '..', 'index.html');
const LIBS = process.env.LIBS || path.resolve(__dirname, '..', '..', '..', '..', 'node_modules');
const CDN = {
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js': path.join(LIBS, 'three/build/three.module.js'),
  'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js': path.join(LIBS, 'cannon-es/dist/cannon-es.js'),
};
const ORIGIN = 'http://toy-topple.test/';

async function open(opts = {}) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [], requests = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.route('**/*', async route => {
    const url = route.request().url();
    requests.push(url);
    if (url === ORIGIN || url === ORIGIN + 'index.html') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(SRC, 'utf8') });
    if (CDN[url]) {
      if (opts.blockCdn) return route.abort();
      return route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(CDN[url], 'utf8') });
    }
    return route.abort();
  });
  if (opts.noStorage) {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('SecurityError: storage blocked'); } });
    });
  }
  if (opts.initSave) {
    await page.addInitScript(([k, s]) => { try { if (!sessionStorage.getItem('__seeded')) { localStorage.setItem(k, s); sessionStorage.setItem('__seeded', '1'); } } catch (e) {} }, [opts.initSaveKey || 'toy-topple.v2', JSON.stringify(opts.initSave)]);
  }
  await page.goto(ORIGIN);
  if (!opts.blockCdn) await page.waitForFunction(() => window.__ttReady === true, null, { timeout: 30000 });
  return { browser, context, page, errors, requests };
}

// Touch-drag using CDP touch events (generates pointer events with pointerType=touch)
async function touchDrag(page, x0, y0, x1, y1, steps = 12) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t }] });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}
async function tap(page, x, y) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

module.exports = { open, touchDrag, tap, ORIGIN };
