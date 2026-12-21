// Re-QA real-touch checks for night-market after the swap / held-dish / set-card / shop rework (ad28213, ffdada0).
// Inputs are CDP touches only; __qa reads rects/state and sets presets. Which swap to make is decided with the sim's
// bestSwap (like a player who found it), the taps are real. Usage: node games/night-market/qa/tools/reqa-touch.js [sizes]
const fs = require('fs'), path = require('path');
const H = require(path.resolve(__dirname, '../../src/test/harness'));
const OUT = path.resolve(__dirname, '../shots'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (p, n) => p.screenshot({ path: path.join(OUT, 'r2-' + n + '.jpg'), type: 'jpeg', quality: 74 });
const log = (k, v) => console.log(k + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));
const ui = p => p.evaluate(() => __qa.ui()), st = p => p.evaluate(() => __qa.state());
const Cn = r => [r.x + r.w / 2, r.y + r.h / 2];
async function tapR(p, r) { await H.tap(p, ...Cn(r)); }
async function idle(p, ms = 15000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(() => __qa.idle())) return Date.now() - t0; await sleep(60); } return -1; }
const SIZES = (process.argv[2] || '360x640,375x667,390x844').split(',').map(s => { const [w, h] = s.split('x').map(Number); return { width: w, height: h }; });
const sameB = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function rectOf(p, sel) { return p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, sel); }

async function swapFlow(page, tag, n) {
  // one spin: free swap by tapping two neighbouring cells (the best one if any), record what happens
  let u = await ui(page); const s0 = await st(page); if (s0.phase !== 'ready') return null;
  const kept = s0.board.map((x, i) => x ? i : -1).filter(i => i >= 0), keptV = kept.map(i => s0.board[i]);
  const tSpin = Date.now(); await tapR(page, u.spin); await idle(page);
  let s = await st(page); u = await ui(page);
  const keptOK = kept.every((i, k) => sameB(s.board[i], keptV[k]));
  const res = { spinToToolMs: Date.now() - tSpin, phase: s.phase, label: u.spinLabel, keptBefore: kept.length, keptStay: keptOK, coach: u.coach };
  if (s.phase !== 'tool') return res;
  const bs = await page.evaluate(() => __qa.sim.bestSwap(__qa.st));
  if (bs && bs.gain >= 0.5) {
    const b0 = s.board.slice();
    await tapR(page, u.cells[bs.a]); await sleep(250); u = await ui(page); res.sel = u.sel;
    if (n === 0) await shot(page, tag + 'swap-selected');
    const tB = Date.now(); await tapR(page, u.cells[bs.b]); const idleMs = await idle(page); s = await st(page);
    res.swap = { a: bs.a, b: bs.b, gain: +bs.gain.toFixed(1), swapped: s.board !== b0, cookedMs: Date.now() - tB, idleMs, phaseAfter: s.phase, served: s.served };
  } else { const tB = Date.now(); await tapR(page, u.spin); res.noSwapCook = { ms: await idle(page), phaseAfter: (await st(page)).phase }; }
  return res;
}

async function sizeRun(browser, vp) {
  const tag = vp.width + '-';
  const { page, errors } = await H.open({ browser, viewport: vp, dpr: 2, vibrateLog: true });
  const bNew = await rectOf(page, '#bNew'); await tapR(page, bNew); await sleep(500);
  let u = await ui(page); const op = u.acts.find(a => a.act === 'open'); if (op) { await tapR(page, op); await sleep(500); }
  await shot(page, tag + '01-ready');
  const t0 = Date.now(); const flows = []; let firstServe = null, picks = [];
  for (let k = 0; k < 40 && Date.now() - t0 < 240000; k++) {
    const s = await st(page); u = await ui(page);
    if (s.eve >= 1 && s.phase === 'ready' && flows.length >= 8) break;
    if (s.phase === 'ready' && !u.modal) { const f = await swapFlow(page, tag, flows.length); flows.push(f); if (firstServe == null && (await st(page)).served > 0) firstServe = (Date.now() - t0) / 1000; if (flows.length === 2) await shot(page, tag + '02-after-cook'); continue; }
    if (s.phase === 'pick') { await idle(page); u = await ui(page); if (!u.sheet) { await sleep(200); continue; }
      if (picks.length === 0) { await shot(page, tag + '03-pick'); const rb = await rectOf(page, '#bBook3'); log(tag + 'pick sheet', { frac: +(u.sheetRect.h / vp.height).toFixed(2), recipeBtn: rb && [Math.round(rb.w), Math.round(rb.h)], offers: s.offers.map(o => o.k + ':' + o.id) });
        await tapR(page, rb); await sleep(500); const u2 = await ui(page); log(tag + 'pick recipe button', { modal: u2.modal, rows: await page.evaluate(() => document.querySelectorAll('#mbox .row').length) }); await shot(page, tag + '04-pick-book');
        const cl = u2.acts.find(a => a.act === 'close'); if (cl) { await tapR(page, cl); await sleep(500); } const u3 = await ui(page); log(tag + 'back to pick', { sheet: u3.sheet, phase: (await st(page)).phase }); u = u3; }
      const si = s.offers.findIndex(o => o.k === 'set'); const i = si >= 0 ? si : 0; const p0 = s.pool; const c = u.cards.find(c => c.i === i); if (!c) { await sleep(300); continue; }
      await tapR(page, c); await sleep(400); await idle(page); const p1 = (await st(page)).pool; const d = {}; for (const kk in p1) if (p1[kk] !== p0[kk]) d[kk] = p1[kk] - p0[kk]; picks.push([s.offers[i].k + ':' + s.offers[i].id, d]); continue; }
    if (u.modal === 'result') { const a = u.acts.find(a => a.act === 'next'); await tapR(page, a); await sleep(500); await idle(page); continue; }
    if (u.modal === 'shop') break;
    if (u.modal) { const a = u.acts.find(a => a.act); if (a) { await tapR(page, a); await sleep(400); continue; } }
    await sleep(200);
  }
  log(tag + 'first serve (wall s from start tap)', firstServe);
  log(tag + 'swap flows', flows.map(f => f && Object.assign({}, f, { coach: f.coach ? f.coach.slice(0, 30) : null })));
  log(tag + 'picks (pool delta)', picks.slice(0, 6));
  const feel = await page.evaluate(() => __qa.feel()); log(tag + 'feel', { n: feel.length, latMax: Math.max(...feel.map(f => f.lat || 0)).toFixed(1), noFx: feel.filter(f => !(f.fx && f.fx.length) && !(f.snd && f.snd.length)).map(f => f.type), kinds: [...new Set(feel.map(f => f.type))] });

  // shop: tile layout, cue, reach every buy by real touch scroll; nothing sits under the start button
  await page.evaluate(() => __qa.reset(11, 'shop', { noTips: true })); await sleep(900);
  u = await ui(page); await shot(page, tag + '05-shop-top');
  const cue = await page.evaluate(() => document.getElementById('mcue').classList.contains('on'));
  const under = await page.evaluate(() => [...document.querySelectorAll('#modal [data-buy]')].map(b => { const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, Math.min(innerHeight - 1, r.y + r.height / 2)); return { y: Math.round(r.y), hit: e ? (e.closest('[data-buy]') ? 'buy' : e.dataset.act || e.id || e.className) : null }; }));
  log(tag + 'shop', { cue, boxH: Math.round(u.mboxRect.h), buys: under });
  const m = u.mboxRect; const x = m.x + m.w / 2, y0 = m.y + m.h * 0.5; await H.touch(page, 'touchStart', x, y0); for (let i = 1; i <= 12; i++) { await H.touch(page, 'touchMove', x, y0 - i * 25); await sleep(16); } await H.touch(page, 'touchEnd'); await sleep(500);
  u = await ui(page); await shot(page, tag + '06-shop-scrolled');
  const by = u.acts.find(a => a.buy != null && !a.disabled); const hit = by && await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.closest('[data-buy]') ? 'buy' : (e && (e.dataset.act || e.id)); }, Cn(by));
  const c0 = (await st(page)).coins; if (by && hit === 'buy') { await tapR(page, by); await sleep(500); }
  log(tag + 'shop after scroll', { scrollTop: await page.evaluate(() => document.getElementById('mbody').scrollTop), cueAfter: await page.evaluate(() => document.getElementById('mcue').classList.contains('on')), buyHit: hit, coins: [c0, (await st(page)).coins] });
  const fonts = await page.evaluate(() => { const o = {}; for (const el of document.querySelectorAll('#modal *')) { if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue; const f = parseFloat(getComputedStyle(el).fontSize); if (f < 13) o[f + 'px ' + (el.className || el.tagName)] = 1; } return Object.keys(o); });
  log(tag + 'shop text <13px', fonts);
  log(tag + 'errors', errors);
  await page.context().close();
}

async function sys(browser) {
  const vp = { width: 390, height: 844 };
  // reload mid-swap: first cell selected, then reload
  let o = await H.open({ browser, viewport: vp });
  await o.page.evaluate(() => __qa.reset(21, null, { noTips: true })); await sleep(400);
  let u = await ui(o.page); const op = u.acts.find(a => a.act === 'open'); if (op) { await tapR(o.page, op); await sleep(400); }
  u = await ui(o.page); await tapR(o.page, u.spin); await idle(o.page);
  let s = await st(o.page); u = await ui(o.page);
  await tapR(o.page, u.cells[6]); await sleep(250);
  const pre = await o.page.evaluate(() => ({ s: __qa.state(), swaps: __qa.st.swaps, sel: __qa.ui().sel }));
  await o.page.reload(); await o.page.waitForFunction(() => window.__nmReady === true); await sleep(400);
  const bc = await rectOf(o.page, '#bContinue'); await tapR(o.page, bc); await sleep(700);
  const post = await o.page.evaluate(() => ({ s: __qa.state(), swaps: __qa.st.swaps, sel: __qa.ui().sel, label: __qa.ui().spinLabel }));
  log('reload mid-swap', { phase: [pre.s.phase, post.s.phase], swaps: [pre.swaps, post.swaps], sel: [pre.sel, post.sel], label: post.label, board: sameB(pre.s.board, post.s.board), seats: sameB(pre.s.seats, post.s.seats), pool: sameB(pre.s.pool, post.s.pool) });
  // finish the swap after reload by touch
  u = await ui(o.page); const nb = await o.page.evaluate(() => { const S = __qa.sim; return S.NB[6][0]; }); await tapR(o.page, u.cells[6]); await sleep(200); await tapR(o.page, u.cells[nb]); await idle(o.page);
  log('swap after reload', { phase: (await st(o.page)).phase });
  // rotate mid-game (canvas error fix)
  await o.page.setViewportSize({ width: 844, height: 390 }); await sleep(800); await o.page.screenshot({ path: path.join(OUT, 'r2-s01-landscape.jpg'), type: 'jpeg', quality: 70 });
  const rot = await o.page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display);
  await o.page.setViewportSize({ width: 360, height: 640 }); await sleep(500); await o.page.setViewportSize(vp); await sleep(500);
  log('rotate', { overlay: rot, errors: o.errors }); await o.context.close();
  // error screen
  const html = fs.readFileSync(path.resolve(__dirname, '../../src/index.html'), 'utf8'); const bad = html.replace('showTitle();\nrequestAnimationFrame(frameLoop);', 'showTitle(); null.x;\nrequestAnimationFrame(frameLoop);');
  o = await H.open({ browser, viewport: vp, html: bad, noWait: true, dpr: 2 }); await sleep(900);
  log('error screen', { patched: bad !== html, ...(await o.page.evaluate(() => ({ shown: !document.getElementById('err').classList.contains('hidden'), visibleText: document.getElementById('err').innerText.replace(/\s+/g, ' '), detailsOpen: document.getElementById('errMore').open }))) });
  await o.page.screenshot({ path: path.join(OUT, 'r2-s02-error.jpg'), type: 'jpeg', quality: 70 }); await o.context.close();
}

(async () => {
  const browser = await H.launch();
  try { for (const vp of SIZES) await sizeRun(browser, vp); await sys(browser); } catch (e) { console.log('SCRIPT ERROR', e.stack); }
  await browser.close();
})();
