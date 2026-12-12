// Playwright harness: serves index.html from a fake origin (no network), emulates a 390x844 touch phone.
// Usage: node test/<script>.js   (playwright from LIBS, the global install, or node_modules)
const path = require('path'), fs = require('fs');
const LIBS = process.env.LIBS || '';
const { chromium } = require(require.resolve('playwright', { paths: [LIBS, __dirname, process.cwd(), '/opt/node-tools/node_modules', '/opt/node22/lib/node_modules'].filter(Boolean) }));
const SRC = process.env.LR_SRC || path.resolve(__dirname, '..', 'index.html');
const ORIGIN = 'http://lawn-revive.test/';
async function open(opts = {}) {
  const browser = opts.browser || await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: opts.dpr || 1, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [], requests = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.route('**/*', async route => {
    const url = route.request().url(); requests.push(url);
    if (url === ORIGIN || url === ORIGIN + 'index.html') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(SRC, 'utf8') });
    return route.abort();
  });
  if (opts.noStorage) await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('SecurityError: storage blocked'); } }); });
  await page.addInitScript(() => { window.__vib = []; navigator.vibrate = p => { window.__vib.push(p); return true; }; });
  await page.goto(opts.url || ORIGIN);
  await page.waitForFunction(() => window.__lrReady === true, null, { timeout: 20000 });
  return { browser, context, page, errors, requests };
}
const sessions = new WeakMap();
async function cdp(page) { if (!sessions.has(page)) sessions.set(page, await page.context().newCDPSession(page)); return sessions.get(page); }
async function touch(page, type, x, y) { const c = await cdp(page); await c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); }
async function tap(page, x, y) { await touch(page, 'touchStart', x, y); await touch(page, 'touchEnd'); }
module.exports = { open, touch, tap, ORIGIN };
