// Playwright harness: serves index.html from a fake origin (no network needed: the game is one file with no CDN),
// emulates a touch phone (default 390x844) with SwiftShader.
// Usage: LIBS=/path/to/node_modules node test/<script>.js   (CHROME=/path/to/chrome to override the browser)
const path = require('path');
const fs = require('fs');
const LIBS = process.env.LIBS || '/tmp/claude-0/s/179477471352/scratchpad/libs/node_modules';
const { chromium } = require(require.resolve('playwright', { paths: [LIBS, __dirname, process.cwd()] }));
const SRC = process.env.NM_SRC || path.resolve(__dirname, '..', 'index.html');
const ORIGIN = 'http://night-market.test/';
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
  const context = opts.context || await browser.newContext({ viewport: opts.viewport || { width: 390, height: 844 }, deviceScaleFactor: opts.dpr || 1, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [], requests = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.route('**/*', async route => {
    const url = route.request().url();
    requests.push(url);
    if (url === ORIGIN || url === ORIGIN + 'index.html') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: opts.html || fs.readFileSync(SRC, 'utf8') });
    return route.abort();
  });
  if (opts.noStorage) await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('SecurityError: storage blocked'); } }); });
  if (opts.vibrateLog) await page.addInitScript(() => { window.__vib = []; navigator.vibrate = p => { window.__vib.push(p); return true; }; });
  if (opts.init) await page.addInitScript(opts.init);
  await page.goto(ORIGIN);
  if (!opts.noWait) await page.waitForFunction(() => window.__nmReady === true, null, { timeout: 20000 });
  return { browser, context, page, errors, requests };
}
const sessions = new WeakMap();
async function cdp(page) { if (!sessions.has(page)) sessions.set(page, await page.context().newCDPSession(page)); return sessions.get(page); }
async function touch(page, type, x, y) { const c = await cdp(page); await c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] }); }
async function tap(page, x, y, hold) { await touch(page, 'touchStart', x, y); if (hold) await new Promise(r => setTimeout(r, hold)); await touch(page, 'touchEnd'); }
module.exports = { open, launch, touch, tap, ORIGIN, LIBS };
