// Playwright harness: serves index.html from a fake origin, maps the jsDelivr CDN URL to the local three package,
// emulates a 390x844 touch phone with SwiftShader WebGL.
// Usage: LIBS=/path/to/node_modules node test/<script>.js   (CHROME=/path/to/chrome if Playwright's own Chromium is not installed)
const path = require('path');
const fs = require('fs');
const LIBS = process.env.LIBS || '/tmp/claude-0/s/179477471352/scratchpad/libs/node_modules';
const { chromium } = require(require.resolve('playwright', { paths: [LIBS, __dirname, process.cwd()] }));
const SRC = process.env.AC_SRC || path.resolve(__dirname, '..', 'index.html');   // AC_SRC: another build (before/after shots)
const CDN = { 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js': path.join(LIBS, 'three/build/three.module.js') };
const ORIGIN = 'http://alley-cats-2.test/';
function chromePath() {
  if (process.env.CHROME) return process.env.CHROME;
  if (fs.existsSync('/opt/pw-browsers/chromium-1243/chrome-linux64/chrome')) return '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
  try { const p = chromium.executablePath(); if (p && fs.existsSync(p)) return undefined; } catch (e) {}
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) if (fs.existsSync(p)) return p;
  return undefined;
}
async function launch() { return chromium.launch({ executablePath: chromePath(), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); }
async function open(opts = {}) {
  const browser = opts.browser || await launch();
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
  if (opts.init) await page.addInitScript(opts.init);
  await page.goto(ORIGIN);
  if (!opts.blockCdn) await page.waitForFunction(() => window.__acReady === true, null, { timeout: 30000 });
  return { browser, context, page, errors, requests };
}
const sessions = new WeakMap();
async function cdp(page) { if (!sessions.has(page)) sessions.set(page, await page.context().newCDPSession(page)); return sessions.get(page); }
async function touch(page, type, x, y) { const c = await cdp(page); await c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] }); }
async function drag(page, x0, y0, x1, y1, n = 6, ms = 16, hold = false) { await touch(page, 'touchStart', x0, y0); for (let i = 1; i <= n; i++) { await touch(page, 'touchMove', x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); if (ms) await new Promise(r => setTimeout(r, ms)); } if (!hold) await touch(page, 'touchEnd'); }
async function tap(page, x, y) { await touch(page, 'touchStart', x, y); await touch(page, 'touchEnd'); }
module.exports = { open, launch, touch, tap, drag, ORIGIN, LIBS };
