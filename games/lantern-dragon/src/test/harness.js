// Playwright harness: serves index.html from a fake origin (all other requests are aborted and recorded),
// emulates a 390x844 touch phone.  Usage: node test/<script>.js   (LIBS=/path/to/node_modules to override)
const path = require('path');
const fs = require('fs');
const LIBS = process.env.LIBS || '/opt/node22/lib/node_modules';
const { chromium } = require(require.resolve('playwright', { paths: [LIBS, __dirname, process.cwd()] }));
const SRC = path.resolve(__dirname, '..', 'index.html');
const ORIGIN = 'http://lantern-dragon.test/';

async function open(opts = {}) {
  const browser = opts.browser || await chromium.launch();
  const context = await browser.newContext({ viewport: opts.viewport || { width: 390, height: 844 }, deviceScaleFactor: opts.dpr || 1, isMobile: opts.isMobile !== false, hasTouch: true });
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
  if (!opts.noWait) await page.waitForFunction(() => window.__ldReady === true, null, { timeout: 30000 });
  return { browser, context, page, errors, requests };
}
const sessions = new WeakMap();
async function cdp(page) { if (!sessions.has(page)) sessions.set(page, await page.context().newCDPSession(page)); return sessions.get(page); }
async function touch(page, type, x, y) { const c = await cdp(page); await c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); }
async function tap(page, x, y) { await touch(page, 'touchStart', x, y); await touch(page, 'touchEnd'); }
async function tapEl(page, sel) { const b = await page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel); if (!b) throw new Error('no element ' + sel); await tap(page, b[0], b[1]); return b; }
module.exports = { open, touch, tap, tapEl, ORIGIN, LIBS, SRC };
