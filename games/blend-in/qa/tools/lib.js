/* 실제 터치 시험의 공통 부분. 화면은 CDP 터치로만 움직인다.
 * BLEND_PAGE=index.html 주소(기본: ../../src/index.html), CHROME=브라우저 실행 파일 */
const path = require('path'), { chromium } = require('playwright'), SRC = process.env.BLEND_SRC || path.join(__dirname, '../../src');
const S = require(SRC + '/parts/sim.js'), SP = require(SRC + '/parts/spots.js'), PAGE = process.env.BLEND_PAGE || 'file://' + path.join(SRC, 'index.html');
async function open(w, h, { test, dpr = 1, prep, page: url = PAGE, ctx: old } = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' }); if (prep) await ctx.addInitScript(prep);
  const page = await ctx.newPage(), errors = [], requests = []; page.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall/.test(m.text())) errors.push(m.text()); }); page.on('pageerror', e => errors.push('pageerror ' + e.message)); ctx.on('request', r => { if (!/^(file|blob|data):/.test(r.url())) requests.push(r.url()); });
  await page.goto(url + (test ? '?test=1' : '')); await page.waitForSelector('#go'); await page.waitForTimeout(500);
  const cdp = await ctx.newCDPSession(page), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id: id || 0 })) }), W = ms => page.waitForTimeout(ms), ev = (f, a) => page.evaluate(f, a);
  const o = { browser, ctx, page, errors, requests, cdp, T, W, ev, w, h };
  o.tap = async (x, y, ms = 40) => { await T('touchStart', [[x, y]]); await W(ms); await T('touchEnd', []); };
  o.drag = async (a, b, n = 8, ms = 16) => { await T('touchStart', [a]); for (let i = 1; i <= n; i++) { await T('touchMove', [[a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]]); await W(ms); } await T('touchEnd', []); };
  o.rect = sel => ev(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2, l: r.x, t: r.y, w: r.width, h: r.height } : null; }, sel);
  o.press = async sel => { const r = await o.rect(sel); if (!r) throw new Error('없음 ' + sel); await o.tap(r.x, r.y); };
  o.phase = () => ev(() => document.getElementById('stage').dataset.p);
  o.until = (want, ms = 30000) => page.waitForFunction(l => l.includes(document.getElementById('stage').dataset.p), [].concat(want), { timeout: ms, polling: 15 });
  /* 보이는 것만 읽는다 */
  o.see = () => ev(() => { const t = i => { const e = document.getElementById(i); return e && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && !e.classList.contains('hide') ? e.textContent.trim() : ''; }; return { p: document.getElementById('stage').dataset.p, pct: parseInt(t('pct')) || 0, hint: t('hint'), belly: ((c, l) => c.length ? c.filter(l => l.classList.contains('on')).length + '/' + c.length : '')([...document.querySelectorAll('#cells i')]), room: t('bn'), gifts: [...document.querySelectorAll('#gifts button')].map(b => b.dataset.k), cells: [...document.querySelectorAll('#room.on .cell:not(:disabled)')].map(c => c.dataset.id), ate: document.querySelectorAll('#room.on .cell:disabled').length, ices: t('ices') }; });
  const small = h < 740; o.TOP = small ? 80 : 104; o.SH = h - o.TOP - (small ? 152 : 164);
  return o;
}
module.exports = { open, S, SP, PAGE, SRC, path };
