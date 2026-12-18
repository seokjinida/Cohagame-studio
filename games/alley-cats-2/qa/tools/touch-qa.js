// QA real-touch session for alley-cats-2. Inputs are CDP Input.dispatchTouchEvent only; __qa is used to read what is
// on screen and to set up mid-game situations (presets / give). The planner (AC2Sim.smartTarget) only picks WHAT to go
// for, like a player reading the goal line. Independent latency: a page-level touchstart listener + MutationObserver
// (not the game's own feel log) measures input -> first DOM change and input -> next painted frame.
// Usage (repo root): LIBS=<node_modules> node games/alley-cats-2/qa/tools/touch-qa.js [open|mid|sys|art|all]
const fs = require('fs'), path = require('path');
const H = require(path.resolve(__dirname, '../../src/test/harness'));
const OUT = path.resolve(__dirname, '../shots'); fs.mkdirSync(OUT, { recursive: true });
const PART = process.argv[2] || 'all';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (page, n) => page.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 76 });
const log = (k, v) => console.log(k + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));
const st = p => p.evaluate(() => __qa.state());
async function ui(p) { let a = await p.evaluate(() => __qa.ui()); for (let i = 0; i < 20; i++) { await sleep(60); const b = await p.evaluate(() => __qa.ui()); if (Math.abs(b.sheetRect.y - a.sheetRect.y) < 0.5) return b; a = b; } return a; }
const LAT = () => { window.__lat = []; let cur = null;
  window.addEventListener('pointerdown', e => { cur = { t: e.timeStamp, dom: null, frame: null }; window.__lat.push(cur); const c = cur; requestAnimationFrame(() => requestAnimationFrame(() => { c.frame = performance.now() - c.t; })); }, { capture: true, passive: true });
  new MutationObserver(() => { if (cur && cur.dom == null) cur.dom = performance.now() - cur.t; }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); };
async function steer(page, A, x, z, r = 0.45, ms = 20000) {
  const sh = await page.evaluate(() => { const u = __qa.ui(); return u.sheetOpen ? u.sheetRect.y : 1e9; }); if (A[1] > sh - 50) A = [A[0], Math.max(120, sh - 70)];
  await H.touch(page, 'touchStart', A[0], A[1]); const t0 = Date.now(); let q;
  while (Date.now() - t0 < ms) {
    q = await page.evaluate(([x, z]) => { const s = __qa.state(), d = Math.hypot(x - s.p.x, z - s.p.z) || 1, a = __qa.screenOf(s.p.x, s.p.z), b = __qa.screenOf(s.p.x + (x - s.p.x) / d, s.p.z + (z - s.p.z) / d); return { d, dx: b.x - a.x, dy: b.y - a.y }; }, [x, z]);
    if (q.d < r) break;
    const L = Math.hypot(q.dx, q.dy) || 1, k = Math.min(1, Math.max(0.5, q.d / 1.2)); await H.touch(page, 'touchMove', A[0] + q.dx / L * 46 * k, A[1] + q.dy / L * 46 * k); await sleep(30);
  }
  await H.touch(page, 'touchEnd'); await sleep(200); return q && q.d;
}
async function tapCard(page, id) {
  const has = await page.evaluate(id => { const b = document.querySelector(`#sheet [data-id="${id}"]`); return !!b; }, id); if (!has) return 'none';
  let u = await ui(page), c = u.cards.find(c => c.id === id);
  const sr = u.sheetRect;
  if (c.cy > sr.y + sr.h - 10 || c.cy < sr.y) { // off-screen inside the sheet: use the "more" button like a player
    const m = await page.evaluate(() => { const e = document.getElementById('more'); const r = e.getBoundingClientRect(); return e.classList.contains('on') ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; });
    if (m) { await H.tap(page, m.x, m.y); await sleep(350); u = await ui(page); c = u.cards.find(c => c.id === id); }
  }
  await H.tap(page, c.cx, c.cy); await sleep(260); return 'tapped';
}
async function fontAudit(page) {
  return page.evaluate(() => { const small = {};
    for (const el of document.querySelectorAll('body *')) {
      if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      const cs = getComputedStyle(el), r = el.getBoundingClientRect(); if (cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0 || r.bottom < 0 || r.top > innerHeight) continue;
      let p = el, hid = false; while (p) { if (p.classList && (p.classList.contains('hidden') || p.classList.contains('off') || getComputedStyle(p).display === 'none')) { hid = true; break; } p = p.parentElement; } if (hid) continue;
      const f = parseFloat(cs.fontSize); if (f < 13) { const k = f + 'px ' + (el.id || el.className || el.tagName); small[k] = (small[k] || 0) + 1; }
    } return small; });
}
async function overlapAudit(page) {
  return page.evaluate(() => { const out = [], vis = el => el && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
    const ts = [...document.querySelectorAll('#toasts > *')].filter(vis).map(e => [e.textContent.slice(0, 20), e.getBoundingClientRect()]);
    const others = ['card', 'banner', 'tip', 'goal', 'sheet'].map(id => [id, document.getElementById(id)]).filter(([, e]) => vis(e) && !e.classList.contains('off')).map(([id, e]) => [id, e.getBoundingClientRect()]);
    for (const [n, r] of ts) { if (r.left < 0 || r.right > innerWidth) out.push('offscreen ' + n); for (const [id, b] of others) if (r.bottom > b.top + 2 && b.bottom > r.top + 2 && r.right > b.left && b.right > r.left) out.push(`toast "${n}" x ${id}`); }
    return out; });
}
function nextTaskFn() {
  const S = __qa.sim, s = __qa.st;
  const shy = Object.values(s.cats).find(c => c.shy);
  if (shy) { const pad = s.pads[shy.pad]; return { type: 'wait', x: Math.max(-2, Math.min(2, pad.x * 0.2)), z: Math.max(1, Math.min(S.zMax(s), pad.z + (pad.z > s.p.z ? -3.5 : 3.5))), r: 0.6 }; }
  const T = S.smartTarget(s); if (!T) return null; let p = null;
  if (T.type === 'item') p = S.itemTarget(T.it); else if (T.type === 'place' || T.type === 'take') p = S.padTarget(T.pad);
  else if (T.type === 'craft') p = S.spotTarget(T.spot); else if (T.type === 'play' || T.type === 'snack') p = S.catTarget(s, T.cat);
  else if (T.type === 'wait') p = { x: T.x, z: T.z, r: 0.6 };
  const o = { type: T.type, f: T.f, cat: T.cat, pad: T.pad ? T.pad.i : null, spot: T.spot };
  if (p) { o.x = p.x; o.z = p.z; o.r = Math.max(0.3, p.ok || p.r || 0.3); }
  if (T.type === 'take') { const pad = T.pad; o.rmF = pad.sides.length ? pad.sides[pad.sides.length - 1] : pad.top ? pad.top : pad.pil ? 'step' : pad.base; }
  return o;
}
async function playMini(page, vp) {   // play the wand/bell mini-game by touch
  const s = await page.evaluate(() => __qa.st.play && { toy: __qa.st.play.toy }); if (!s) return null;
  const cx = vp.width / 2, cy = vp.height * 0.62; const t0 = Date.now(); let n = 0;
  while (Date.now() - t0 < 15000 && await page.evaluate(() => !!__qa.st.play)) {
    if (s.toy === 'wand') { await H.drag(page, cx - 70, cy, cx + 70, cy, 5, 16); await H.drag(page, cx + 70, cy, cx - 70, cy, 5, 16); }
    else await H.drag(page, cx, cy + 60, cx, cy - 90, 4, 16);
    n++;
  }
  return { toy: s.toy, gestures: n, ms: Date.now() - t0, done: !(await page.evaluate(() => !!__qa.st.play)) };
}
async function doTask(page, A, T, vp) {
  if (T.x != null) await steer(page, A, T.x, T.z, T.r);
  if (T.type === 'place') return tapCard(page, T.f);
  if (T.type === 'take') return tapCard(page, 'rm');
  if (T.type === 'craft') return tapCard(page, T.f);
  if (T.type === 'snack') return tapCard(page, 'snack');
  if (T.type === 'play') { const r = await tapCard(page, 'play'); await sleep(300); return JSON.stringify(await playMini(page, vp)); }
  if (T.type === 'wait') { await sleep(1500); return 'wait'; }
  return T.type;
}

async function partOpen(browser, vp, tag) {
  const { page, errors } = await H.open({ browser, viewport: vp, dpr: 2, vibrateLog: true, init: LAT });
  const A = [vp.width / 2, vp.height * 0.72];
  await sleep(400); await shot(page, tag + '01-title');
  const u0 = await ui(page); await H.tap(page, u0.start.x + u0.start.w / 2 || vp.width / 2, u0.start.y + u0.start.h / 2 || vp.height * 0.6); await sleep(500);
  await shot(page, tag + '02-start'); let u = await ui(page); log(tag + 'goal@start', u.goal + ' | hint=' + u.goalHint + ' | tip=' + u.tip);
  log(tag + 'fonts<13 hud', await fontAudit(page));
  const t0 = Date.now(); let firstSheet = false, firstHouse = null, steps = 0, goalNoHint = [];
  while (Date.now() - t0 < 240000) {
    const s = await st(page); if (s.housed >= 2) break;
    if (s.housed >= 1 && firstHouse == null) { firstHouse = s.t; await sleep(600); await shot(page, tag + '05-first-friend'); u = await ui(page); log(tag + 'card@friend', u.card); log(tag + 'overlaps@friend', await overlapAudit(page)); }
    const T = await page.evaluate(nextTaskFn); if (!T) { await sleep(500); continue; }
    const r = await doTask(page, A, T, vp); steps++;
    u = await ui(page);
    if (!u.goalHint && u.goal) goalNoHint.push(u.goal);
    if (u.sheetOpen && u.sheet === 'pad' && !firstSheet) { firstSheet = true; await shot(page, tag + '03-first-sheet');
      const vis = u.cards.filter(c => c.cy > u.sheetRect.y && c.cy < u.sheetRect.y + u.sheetRect.h);
      log(tag + 'sheet', { h: Math.round(u.sheetRect.h), frac: +(u.sheetRect.h / vp.height).toFixed(2), cards: u.cards.length, fullyVisible: vis.length, minW: Math.min(...u.cards.map(c => c.w)), minH: Math.min(...u.cards.map(c => c.h)), more: u.more });
      log(tag + 'fonts<13 sheet', await fontAudit(page)); }
    if (steps === 6) await shot(page, tag + '04-building');
  }
  const s = await st(page);
  log(tag + 'firstHoused st.t', firstHouse); log(tag + 'housed', s.housed + ' at st.t=' + s.t.toFixed(0) + ' steps=' + steps);
  log(tag + 'goal w/o hint (unique)', [...new Set(goalNoHint)].slice(0, 6));
  const lat = await page.evaluate(() => window.__lat.filter(l => l.dom != null || l.frame != null));
  const doms = lat.map(l => l.dom).filter(x => x != null).sort((a, b) => a - b), frs = lat.map(l => l.frame).filter(x => x != null).sort((a, b) => a - b);
  const pct = (a, p) => a.length ? +a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1) : null;
  log(tag + 'latency touch->DOM ms p50/p95/max', [pct(doms, 0.5), pct(doms, 0.95), pct(doms, 1), doms.length + '/' + lat.length]);
  log(tag + 'latency touch->2nd rAF ms p50/p95/max', [pct(frs, 0.5), pct(frs, 0.95), pct(frs, 1)]);
  const feel = await page.evaluate(() => __qa.feel()); const fl = feel.map(f => f.frameLat).filter(x => x != null).sort((a, b) => a - b);
  log(tag + 'game feelLog frameLat p95/max over ' + fl.length, [pct(fl, 0.95), pct(fl, 1)]);
  log(tag + 'errors', errors);
  await page.context().close();
}

async function partMid(browser, vp, tag) {
  const { page, errors } = await H.open({ browser, viewport: vp, dpr: 2, vibrateLog: true });
  const A = [vp.width / 2, vp.height * 0.72];
  await H.tap(page, vp.width / 2, vp.height * 0.6); await sleep(300);
  await page.evaluate(() => { __qa.reset(5, 'mid', { noTips: true }); __qa.give({ wand: 2, bell: 2, box: 9, plank: 9, cushion: 4, can: 9, stick: 6, feather: 4, cap: 4, yarn: 6 }); });
  await sleep(500); await shot(page, tag + 'm01-mid');
  let s = await st(page); log(tag + 'mid', { housed: s.housed, slots: s.slots, area: s.area, workers: s.workers });
  // 1) play mini-games: find hiding cats that want wand / bell
  const playCats = await page.evaluate(() => Object.entries(__qa.st.cats).filter(([id, c]) => c.st === 'hide' && __qa.sim.CFG.cats[id].want.play && !__qa.st.heart[id].play).map(([id, c]) => ({ id, toy: __qa.sim.CFG.cats[id].want.play, area: __qa.sim.CFG.cats[id].area })));
  log(tag + 'playable hiding cats', playCats);
  for (const pc of playCats.filter(p => p.area <= s.area).slice(0, 2)) {
    const p = await page.evaluate(id => __qa.sim.catTarget(__qa.st, id), pc.id);
    await steer(page, A, p.x, p.z, Math.max(0.3, p.ok || p.r || 0.3));
    let u = await ui(page); log(tag + 'cat sheet ' + pc.id, { sheet: u.sheet, key: u.sheetKey, cards: u.cards.map(c => c.id + (c.can ? '+' : '')) });
    if (u.sheet === 'cat') { await tapCard(page, 'play'); await sleep(300); await shot(page, tag + 'm02-play-' + pc.toy); log(tag + 'play ' + pc.toy, await playMini(page, vp)); await sleep(400); await shot(page, tag + 'm03-play-done-' + pc.toy); }
  }
  // 2) worker panel from HUD
  let u = await ui(page); log(tag + 'wkBtn', { vis: u.wkVisible, r: u.wkBtn });
  if (u.wkVisible) { await H.tap(page, u.wkBtn.x + u.wkBtn.w / 2, u.wkBtn.y + u.wkBtn.h / 2); await sleep(400); u = await ui(page); await shot(page, tag + 'm04-workers');
    log(tag + 'work sheet', { sheet: u.sheet, cards: u.cards.map(c => c.id), frac: +(u.sheetRect.h / vp.height).toFixed(2) });
    const c = u.cards.find(c => c.id && c.id.startsWith('cat:')); if (c) { await tapCard(page, c.id); s = await st(page); log(tag + 'assigned', s.workers); }
    const before = (await st(page)).bag; await page.evaluate(() => __qa.setTimeScale(8)); await sleep(6000); await page.evaluate(() => __qa.setTimeScale(1));
    const after = (await st(page)).bag; const d = {}; for (const k in after) if (after[k] !== before[k]) d[k] = after[k] - before[k]; log(tag + 'worker bag delta (~48 game s)', d);
    await tapCard(page, 'close'); }
  // 3) pet: go to a pad with a housed cat, hold the pet card 2.5s
  const hp = await page.evaluate(() => __qa.st.pads.findIndex(p => p.cat));
  const pp = await page.evaluate(i => __qa.sim.padTarget(__qa.st.pads[i]), hp); await steer(page, A, pp.x, pp.z, Math.max(0.3, pp.ok || pp.r || 0.3));
  u = await ui(page); const cat = await page.evaluate(i => __qa.st.pads[i].cat, hp); const aff0 = await page.evaluate(c => __qa.st.aff[c], cat);
  const pc = u.cards.find(c => c.id === 'pet'); log(tag + 'pad sheet with cat', { sheet: u.sheet, cards: u.cards.map(c => c.id) });
  if (pc) { await H.touch(page, 'touchStart', pc.cx, pc.cy); await sleep(1200); await shot(page, tag + 'm05-petting'); await sleep(1300); await H.touch(page, 'touchEnd'); await sleep(200);
    log(tag + 'pet hold 2.5s aff', [aff0, await page.evaluate(c => __qa.st.aff[c], cat)]);
    const a1 = await page.evaluate(c => __qa.st.aff[c], cat); for (let i = 0; i < 6; i++) { await H.tap(page, pc.cx, pc.cy); await sleep(120); }
    log(tag + 'pet 6 quick taps aff', [a1, await page.evaluate(c => __qa.st.aff[c], cat)]); }
  // 4) swap + more + drag from card at an empty-ish pad
  const ep = await page.evaluate(() => __qa.st.pads.findIndex((p, i) => !p.cat && !p.coming && p.z < __qa.sim.zMax(__qa.st) - 0.5));
  const ept = await page.evaluate(i => __qa.sim.padTarget(__qa.st.pads[i]), ep); await steer(page, A, ept.x, ept.z, Math.max(0.3, ept.ok || ept.r || 0.3));
  u = await ui(page); log(tag + 'pad ' + ep + ' sheet', { sheet: u.sheet, frac: +(u.sheetRect.h / vp.height).toFixed(2), cards: u.cards.map(c => c.id + (c.can ? '+' : '')), more: u.more });
  await shot(page, tag + 'm06-pad-sheet');
  const bases = await page.evaluate(() => Object.keys(__qa.sim.CFG.furn).filter(f => __qa.sim.CFG.furn[f].slot === 'base'));
  const bc = u.cards.filter(c => bases.includes(c.id) && c.can).map(c => c.id);
  if (bc.length >= 2) { await tapCard(page, bc[0]); const p1 = (await st(page)).pads[ep].base; await tapCard(page, bc[1]); await sleep(300); const p2 = (await st(page)).pads[ep]; log(tag + 'swap base', { first: bc[0], after1: p1, second: bc[1], after2: p2.base, pil: p2.pil, top: p2.top, sides: p2.sides }); await shot(page, tag + 'm07-after-swap'); }
  else log(tag + 'swap base', 'not enough base cards: ' + JSON.stringify(bc));
  u = await ui(page);
  if (u.more) { const sc0 = await page.evaluate(() => document.getElementById('cards').scrollTop); const m = await page.evaluate(() => { const r = document.getElementById('more').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, t: document.getElementById('more').textContent }; }); await H.tap(page, m.x, m.y); await sleep(400); log(tag + 'more btn', { text: m.t, scroll: [sc0, await page.evaluate(() => document.getElementById('cards').scrollTop)] }); }
  u = await ui(page); const c0 = u.cards.find(c => c.cy > u.sheetRect.y + 20 && c.cy < u.sheetRect.y + u.sheetRect.h - 20);
  if (c0) { const s0 = await st(page), pads0 = JSON.stringify(s0.pads); await H.drag(page, c0.cx, c0.cy, c0.cx, c0.cy - 80, 8, 30, true); await sleep(900); await H.touch(page, 'touchEnd'); await sleep(200); const s1 = await st(page);
    log(tag + 'drag from card (B-15)', { card: c0.id, moved: +Math.hypot(s1.p.x - s0.p.x, s1.p.z - s0.p.z).toFixed(2), padsChanged: JSON.stringify(s1.pads) !== pads0 }); }
  log(tag + 'errors', errors);
  await page.context().close();
}

async function partSys(browser) {
  const vp = { width: 390, height: 844 };
  // save/reload while a cat is coming
  let o = await H.open({ browser, viewport: vp, dpr: 1 });
  await H.tap(o.page, 195, 500); await sleep(300);
  await o.page.evaluate(() => { __qa.reset(9, 'mid', { noTips: true }); __qa.setTimeScale(1); });
  const pre = await o.page.evaluate(() => { const st = __qa.st; return { housed: __qa.sim.housed(st), bag: Object.assign({}, st.bag), pads: st.pads.map(p => [p.base, p.pil, p.top, p.sides.join('+'), p.cat]), workers: st.workers.slice(), area: st.area, t: st.t }; });
  await o.page.evaluate(() => __qa.save()); await sleep(300);
  await o.page.reload(); await o.page.waitForFunction(() => window.__acReady === true); await sleep(400);
  const tt = await o.page.evaluate(() => ({ title: __qa.ui().titleOn, txt: document.getElementById('title') && document.getElementById('title').textContent.slice(0, 120) }));
  await o.page.screenshot({ path: path.join(OUT, 's01-reload-title.jpg'), type: 'jpeg', quality: 70 });
  await H.tap(o.page, 195, 500); await sleep(600);
  const post = await o.page.evaluate(() => { const st = __qa.st; return { housed: __qa.sim.housed(st), bag: Object.assign({}, st.bag), pads: st.pads.map(p => [p.base, p.pil, p.top, p.sides.join('+'), p.cat]), workers: st.workers.slice(), area: st.area, t: st.t }; });
  log('save/reload equal (housed, pads, workers, area, bag)', { housed: [pre.housed, post.housed], pads: JSON.stringify(pre.pads) === JSON.stringify(post.pads), workers: JSON.stringify(pre.workers) === JSON.stringify(post.workers), area: [pre.area, post.area], bag: JSON.stringify(pre.bag) === JSON.stringify(post.bag), t: [pre.t.toFixed(0), post.t.toFixed(0)], title: tt });
  // reload while a cat is "coming": build a goal pad to completion via the smart bot, catch the coming state
  await o.page.evaluate(() => { __qa.reset(3, null, { noTips: true }); __qa.runBot('smart', 120, 3); __qa.setTimeScale(6); });
  let coming = null; for (let i = 0; i < 200 && !coming; i++) { await sleep(100); coming = await o.page.evaluate(() => { const p = __qa.st.pads.find(p => p.coming); return p ? { pad: p.id, cat: p.coming } : null; }); }
  await o.page.evaluate(() => { __qa.stopBot(); __qa.setTimeScale(1); __qa.save(); });
  log('coming before reload', coming);
  await o.page.reload(); await o.page.waitForFunction(() => window.__acReady === true); await H.tap(o.page, 195, 500); await sleep(500);
  await o.page.evaluate(() => __qa.setTimeScale(6)); await sleep(5000); await o.page.evaluate(() => __qa.setTimeScale(1));
  const after = await o.page.evaluate(c => c && { cat: __qa.st.cats[c.cat].st, padCat: __qa.st.pads.find(p => p.id === c.pad) && __qa.st.pads.find(p => p.id === c.pad).cat, housed: __qa.sim.housed(__qa.st) }, coming);
  log('coming after reload (+30 game s)', after);
  await o.page.screenshot({ path: path.join(OUT, 's02-reload-coming.jpg'), type: 'jpeg', quality: 70 });
  log('sys errors', o.errors); await o.context.close();
  // rotate
  o = await H.open({ browser, viewport: vp, dpr: 1 }); await H.tap(o.page, 195, 500); await sleep(300);
  await o.page.evaluate(() => __qa.reset(2, null, { noTips: true }));
  const t0 = await o.page.evaluate(() => __qa.st.t);
  await o.page.setViewportSize({ width: 844, height: 390 }); await sleep(1500);
  const rot = await o.page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display);
  const t1 = await o.page.evaluate(() => __qa.st.t);
  await o.page.screenshot({ path: path.join(OUT, 's03-landscape.jpg'), type: 'jpeg', quality: 70 });
  await o.page.setViewportSize(vp); await sleep(700);
  const rot2 = await o.page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display);
  await o.page.screenshot({ path: path.join(OUT, 's04-back-portrait.jpg'), type: 'jpeg', quality: 70 });
  log('rotate overlay', { landscape: rot, simAdvancedWhileRotated: +(t1 - t0).toFixed(2), portrait: rot2 });
  await o.page.setViewportSize({ width: 1024, height: 768 }); await sleep(600);
  log('tablet landscape 1024x768 overlay', await o.page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display));
  await o.page.screenshot({ path: path.join(OUT, 's05-tablet-landscape.jpg'), type: 'jpeg', quality: 70 });
  log('rotate errors', o.errors); await o.context.close();
  // CDN blocked
  o = await H.open({ browser, viewport: vp, dpr: 1, blockCdn: true }); await sleep(3500);
  const er = await o.page.evaluate(() => ({ err: !document.getElementById('err').classList.contains('hidden'), txt: document.getElementById('err').textContent.trim().slice(0, 120), btn: [...document.querySelectorAll('#err button')].map(b => b.textContent) }));
  await o.page.screenshot({ path: path.join(OUT, 's06-cdn-error.jpg'), type: 'jpeg', quality: 70 });
  log('cdn error screen', er); log('cdn console (expected load errors only)', o.errors.map(e => e.slice(0, 90))); await o.context.close();
  // storage blocked
  o = await H.open({ browser, viewport: vp, dpr: 1, noStorage: true }); await H.tap(o.page, 195, 500); await sleep(500);
  await o.page.evaluate(() => { __qa.reset(4, null, { noTips: true }); __qa.runBot('smart', 60, 4); __qa.setTimeScale(4); }); await sleep(4000);
  log('noStorage plays', { housed: await o.page.evaluate(() => __qa.sim.housed(__qa.st)), errors: o.errors }); await o.context.close();
}

async function partLat(browser, dpr) {
  // taps on cards at an open pad sheet: touchend -> first DOM change / -> 2nd rAF (a painted frame), independent of the game's feel log
  const vp = { width: 390, height: 844 };
  // browser Event Timing API: per input event, handler time (processingEnd-startTime) and time to the next paint (duration)
  const { page, errors } = await H.open({ browser, viewport: vp, dpr, init: () => { window.__ev = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__ev.push({ n: e.name, t: Math.round(e.startTime), q: Math.round(e.processingStart - e.startTime), h: Math.round(e.processingEnd - e.processingStart), d: e.duration }); }).observe({ type: 'event', durationThreshold: 16, buffered: true }); } });
  await H.tap(page, 195, 500); await sleep(400);
  await page.evaluate(() => { __qa.reset(6, 'rich', { noTips: true }); }); await sleep(400);
  const A = [195, 600]; const ep = await page.evaluate(() => __qa.st.pads.findIndex((p, i) => !p.cat && !p.coming && p.z < __qa.sim.zMax(__qa.st) - 0.5));
  const t = await page.evaluate(i => __qa.sim.padTarget(__qa.st.pads[i]), ep); await steer(page, A, t.x, t.z, Math.max(0.3, t.ok || t.r || 0.3));
  await page.evaluate(() => { window.__ev.length = 0; }); { const u0 = await ui(page); log('lat sheet', { ep, sheet: u0.sheet, open: u0.sheetOpen, cards: u0.cards.map(c => c.id + (c.can ? '+' : '')), p: (await st(page)).p, t }); }
  let u = await ui(page); const ids = u.cards.filter(c => c.can && c.cy > u.sheetRect.y && c.cy < u.sheetRect.y + u.sheetRect.h - 10).map(c => c.id).slice(0, 4);
  for (let k = 0; k < 3; k++) for (const id of ids) { u = await ui(page); const c = u.cards.find(c => c.id === id); if (c) { await H.tap(page, c.cx, c.cy); await sleep(400); } }
  await sleep(500); const E = await page.evaluate(() => window.__ev.filter(e => e.n === 'pointerup' || e.n === 'pointerdown' || e.n === 'click')); const s = await page.evaluate(() => __qa.state());
  const pct = (a, p) => a.length ? +a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1) : null;
  const up = E.filter(e => e.n === 'pointerup');
  log('lat dpr' + dpr + ' pointerup n=' + up.length + ' handler ms p50/p95/max', [pct(up.map(e => e.h), .5), pct(up.map(e => e.h), .95), pct(up.map(e => e.h), 1)]);
  log('lat dpr' + dpr + ' pointerup->next paint ms p50/p95/max', [pct(up.map(e => e.d), .5), pct(up.map(e => e.d), .95), pct(up.map(e => e.d), 1)]);
  log('lat all events', E.map(e => [e.n, e.t, 'queue' + e.q, 'run' + e.h, 'paint' + e.d]));
  log('lat dpr' + dpr + ' fps/frameMs/quality', [s.fps, s.frameMs, s.quality]);
  log('lat errors', errors); await page.context().close();
}

async function partArt(browser) {
  // 1편과 같은 구도: start / mid / late, 390x844 dpr2, quality auto
  const vp = { width: 390, height: 844 };
  const { page, errors } = await H.open({ browser, viewport: vp, dpr: 2 });
  await H.tap(page, 195, 500); await sleep(500);
  log('quality', await page.evaluate(() => __qa.quality()));
  await page.evaluate(() => __qa.reset(1, null, { noTips: true })); await sleep(800); await shot(page, 'a01-start');
  await page.evaluate(() => __qa.reset(1, 'mid', { noTips: true })); await sleep(800); await shot(page, 'a02-mid');
  await page.evaluate(() => { __qa.reset(1, 'late', { noTips: true }); }); await sleep(800); await shot(page, 'a03-late');
  const s = await page.evaluate(() => __qa.state()); log('late perf', { fps: s.fps, frameMs: s.frameMs, calls: s.calls, tris: s.tris, quality: s.quality });
  await page.evaluate(() => __qa.quality('low')); await sleep(800); await shot(page, 'a04-late-low');
  log('art errors', errors); await page.context().close();
}

(async () => {
  const browser = await H.launch();
  try {
    if (PART === 'open' || PART === 'all') { await partOpen(browser, { width: 390, height: 844 }, '390-'); await partOpen(browser, { width: 360, height: 640 }, '360-'); }
    if (PART === 'mid' || PART === 'all') { await partMid(browser, { width: 390, height: 844 }, '390-'); await partMid(browser, { width: 360, height: 640 }, '360-'); }
    if (PART === 'sys' || PART === 'all') await partSys(browser);
    if (PART === 'lat' || PART === 'all') { await partLat(browser, 1); await partLat(browser, 2); }
    if (PART === 'art' || PART === 'all') await partArt(browser);
  } catch (e) { console.log('SCRIPT ERROR', e.stack); }
  await browser.close();
})();
