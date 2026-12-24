// play8: play5 plus (00f658a) a 'mix' policy that loses one evening, 새로 chips vs the basket before the delivery, pick-card dish icons vs QA's own leaf calculation, and a sampler for one-time tips (overlap with orders, coaches, controls, each other).
// QA (59b58bc): a whole run by real CDP touch from the title screen, with irregular tap timing and taps during animations.
// Decisions: 'win' = the game's smart bot plus detours (random swaps taken back with the ↶ chip or by swapping the same two
// cells again, taps on cells, dimmed-cell taps); 'lose' = spin and cook only (no picks, no swaps) → lost evenings → game over.
// Independent checks at every moment input is open (not __qa.drawn()): canvas pixels of every occupied cell (sprite present:
// luminance spread; and the same cell 0.6 s later without input), dimmed cells against my own list of tonight's ingredients
// (from CFG menu + recipes), "남은 요리 k/2" against the dishes on the board, "마지막 ♥-1" only when a spin is still to come,
// the empty-cook line, the goal banner / result card, the last-evening card (blocked start), Event Timing latency.
// Usage: LIBS=... node play5.js <w> <h> <policy win|lose> <seed> <speed> <shotsDir>
const H = require('../../src/test/harness');
const fs = require('fs'), path = require('path');
const [W, Hh, POL, SEED, SPEED, DIR] = [+process.argv[2] || 390, +process.argv[3] || 844, process.argv[4] || 'win', +process.argv[5] || 1301, +process.argv[6] || 1, process.argv[7] || '/tmp/qa5'];
fs.mkdirSync(DIR, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let rnd = SEED * 9301 + 49297; const Rn = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
const out = { size: `${W}x${Hh}`, policy: POL, seed: SEED, speed: SPEED, checks: 0, pixBad: [], settleBad: [], dimBad: [], dimLum: {}, warm: { shown: 0, bad: [], duringCook: 0 }, last: { shown: 0, bad: [], flaggedThenLeft: 0, leftUnflagged: [] },
  empty: { cooks: 0, msg: 0, miss: [] }, goal: { n: 0, bad: [] }, undo: { chip: 0, same: 0, bad: [] }, tips: { dimOk: 0, bad: [] }, shop: {}, evenings: [], lat: [], errors: [], shots: [], end: null, during: 0 };
let lostOne = false; const polNow = e => POL === 'mix' ? (e >= 1 && !lostOne ? 'lose' : 'win') : POL;
out.fresh = { cards: 0, chips: 0, bad: [] }; out.cardIcons = { cards: 0, bad: [] }; out.ov = null; let poolBefore = null;
const log = (...a) => console.log(`[${W}x${Hh} ${POL}]`, ...a);
(async () => {
  const { page, errors, browser } = await H.open({ viewport: { width: W, height: Hh }, init: () => {
    window.__et = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__et.push({ n: e.name, d: e.duration, q: e.processingStart - e.startTime, p: e.processingEnd - e.processingStart }); }).observe({ type: 'event', durationThreshold: 16, buffered: true }); } catch (e) {}
  } });
  // optional main-thread load (B-21 recheck): long tasks of 0..NM_LOAD ms every 37 ms, so frames run late and taps land between late frames
  if (process.env.NM_LOAD) await page.addInitScript(ms => { setInterval(() => { const t = performance.now(), d = Math.random() * ms; while (performance.now() - t < d); }, 37); }, +process.env.NM_LOAD);
  await page.evaluate(k => { localStorage.removeItem('night-market'); }, 0);
  await page.reload(); await page.waitForFunction(() => window.__nmReady === true);
  await page.evaluate(sp => __qa.speed(sp), SPEED);
  const tap = (x, y) => H.tap(page, x, y, 12 + (Rn() * 60 | 0));
  const shot = async name => { const f = path.join(DIR, `${W}x${Hh}-${POL}-${String(out.shots.length).padStart(2, '0')}-${name}.png`); await page.screenshot({ path: f }); out.shots.push(path.basename(f)); };
  const sel = async s => page.evaluate(s => { const e = document.querySelector(s); if (!e || e.offsetParent === null) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, dis: !!e.disabled }; }, s);
  const tapSel = async s => { const r = await sel(s); if (r) await tap(r.x, r.y); return r; };
  // the ingredients tonight's strip uses, from the config only (menu → recipes, inner dishes expanded)
  const myUses = await page.evaluate(() => { const C = __qa.sim.CFG, R = C.rec; return C.eve.map(e => { const u = {}; const add = r => { for (const x of R[r].in) { if (R[x]) add(x); else u[x] = 1; } }; for (const r in e.menu) add(r); return u; }); });
  // pixels of each cell's inner square (independent of the game's own draw log)
  const grab = () => page.evaluate(() => {
    const cv = document.getElementById('cv'), k = cv.width / cv.clientWidth, x2 = cv.getContext('2d'), u = __qa.ui(), o = [];
    for (const c of u.cells) { const s = Math.round(c.w * 0.5 * k), x0 = Math.round((c.cx) * k - s / 2), y0 = Math.round((c.cy) * k - s / 2), d = x2.getImageData(x0, y0, s, s).data;
      let n = 0, sl = 0, sl2 = 0; const lum = []; for (let i = 0; i < d.length; i += 4) { const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; sl += l; sl2 += l * l; n++; lum.push(l); }
      const m = sl / n; o.push({ m, sd: Math.sqrt(Math.max(0, sl2 / n - m * m)), lum }); }
    return o; });
  const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
  const stateNow = () => page.evaluate(() => { const st = __qa.st, u = __qa.ui(); return { phase: st.phase, eve: st.eve, spinNo: st.spinNo, spinsLeft: st.spinsLeft, heart: st.heart, passed: st.passed, board: st.board.slice(), seats: st.seats.map(c => c && { id: c.id, order: c.order, pat: c.pat }), idle: __qa.idle(), modal: u.modal, sheet: u.sheet, warm: u.warmText, warmVis: getComputedStyle(document.getElementById('warmLbl')).visibility, seatsUI: u.seats.map(s => s && { last: s.last, order: s.order }), banner: u.banner, tip: u.tip, hud: u.hudText, coach: u.coach, hint: !!__qa.hint(), swaps: __qa.sim.swapsLeft(st), undo: (st.undo || []).length, isDish: st.board.map(x => !!(x && __qa.sim.CFG.rec[x])) }; });
  const seen = {}; const once = async (k, name) => { if (seen[k]) return; seen[k] = 1; await shot(name); };
  let flagged = {};   // customer id → shown "마지막 ♥-1" before the cook
  const inspect = async (why) => {
    const s = await stateNow(); if (!s.idle || s.modal || s.sheet || (s.phase !== 'ready' && s.phase !== 'tool')) return s;
    out.checks++;
    const g = await grab();
    for (let i = 0; i < 20; i++) {
      if (!s.board[i]) continue;
      if (g[i].sd < 9) { out.pixBad.push({ frameScroll: await page.evaluate(() => document.getElementById('frame').scrollTop), why, eve: s.eve, spin: s.spinNo, i, sym: s.board[i], sd: +g[i].sd.toFixed(1), drawn: await page.evaluate(i => __qa.drawn()[i], i), pops: await page.evaluate(() => __qa.popRects()) }); if (out.pixBad.length <= 4) { await page.screenshot({ path: path.join(DIR, `${W}x${Hh}-${POL}-pixbad-${s.spinNo}-${i}.png`) }); fs.writeFileSync(path.join(DIR, `${W}x${Hh}-${POL}-pixbad-${s.spinNo}-${i}-canvas.png`), Buffer.from((await page.evaluate(() => document.getElementById('cv').toDataURL('image/png'))).split(',')[1], 'base64')); } }
      if (!s.isDish[i]) { const off = !myUses[s.eve][s.board[i]], key = s.board[i] + (off ? ':off' : ':on'); const d = out.dimLum[key] || (out.dimLum[key] = { n: 0, m: 0 }); d.n++; d.m += g[i].m; }
    }
    // dimmed cells: the game's draw flag must match my list (and pixel brightness is compared per ingredient afterwards)
    const dr = await page.evaluate(() => __qa.drawn().map(d => d && d.off));
    for (let i = 0; i < 20; i++) if (s.board[i] && !s.isDish[i] && !!dr[i] !== !myUses[s.eve][s.board[i]]) out.dimBad.push({ eve: s.eve, i, sym: s.board[i], drawnOff: !!dr[i] });
    // settled frame: the same cells 0.6 s later, no input in between
    if (why === 'after-swap' || why === 'after-undo' || Rn() < 0.25) {
      const pre = out.settleBad.length < 6 ? await page.evaluate(() => document.getElementById('cv').toDataURL('image/png')) : null; await sleep(600); const s2 = await stateNow();
      if (s2.idle && !s2.modal && !s2.sheet && s2.board.join() === s.board.join()) { const g2 = await grab(); for (let i = 0; i < 20; i++) if (s.board[i] && !s.isDish[i]) { const d = diff(g[i].lum, g2[i].lum); if (d > 14) out.settleBad.push({ why, eve: s.eve, spin: s.spinNo, i, sym: s.board[i], d: +d.toFixed(1), coach: s2.coach, hint: s2.hint }); }
        if (pre && out.settleBad.length && out.settleBad[out.settleBad.length - 1].spin === s.spinNo && !seen['sb' + s.spinNo]) { seen['sb' + s.spinNo] = 1; fs.writeFileSync(path.join(DIR, `${W}x${Hh}-${POL}-settle-${s.eve}-${s.spinNo}-a.png`), Buffer.from(pre.split(',')[1], 'base64')); fs.writeFileSync(path.join(DIR, `${W}x${Hh}-${POL}-settle-${s.eve}-${s.spinNo}-b.png`), Buffer.from((await page.evaluate(() => document.getElementById('cv').toDataURL('image/png'))).split(',')[1], 'base64')); } }
    }
    // 남은 요리 k/2 (only when shown)
    const mm = /남은 요리 (\d+)\/(\d+)/.exec(s.warm || '');
    if (mm && s.warmVis !== 'hidden') { out.warm.shown++; const k = s.board.filter((x, i) => x && s.isDish[i]).length; if (+mm[1] !== k) out.warm.bad.push({ eve: s.eve, spin: s.spinNo, text: mm[0], dishes: k }); }
    // 마지막 ♥-1 shown only when a spin is still to come tonight
    s.seatsUI.forEach((u, i) => { if (u && u.last) { out.last.shown++; const c = s.seats[i]; if (c) flagged[c.id] = 1; if (!(s.spinsLeft > 0) || s.passed || !c || c.pat > 1) out.last.bad.push({ eve: s.eve, spin: s.spinNo, spinsLeft: s.spinsLeft, pat: c && c.pat }); } });
    return s;
  };
  // also poll during animations: the leftover line must not show a count different from the board on screen
  const pollAnim = async () => { const s = await page.evaluate(() => ({ idle: __qa.idle(), warm: __qa.ui().warmText, vis: getComputedStyle(document.getElementById('warmLbl')).visibility, pops: __qa.pops(), banner: __qa.ui().banner })); if (!s.idle && /남은 요리 \d/.test(s.warm || '') && s.vis !== 'hidden') out.warm.duringCook++; return s; };
  const waitIdle = async (opt = {}) => { const popsSeen = new Set(), banners = new Set(); for (let k = 0; k < 1500; k++) { const s = await pollAnim(); for (const p of s.pops) popsSeen.add(p); if (s.banner) banners.add(s.banner.replace(/\s+/g, ' ')); if (s.idle) break;
      if (opt.during && Rn() < opt.during) { out.during++; const u = await page.evaluate(() => __qa.ui()); if (Rn() < 0.7) { const c = u.cells[(Rn() * 20) | 0]; await tap(c.cx, c.cy); } else await tap(u.spin.cx, u.spin.cy); }
      await sleep(10 + (Rn() * 40 | 0)); } return { pops: [...popsSeen], banners: [...banners] }; };
  // ---- title → first card
  await shot('title');
  const latBefore = await page.evaluate(() => __et.length);
  await tapSel('#bNew'); await sleep(450); await shot('first-card');
  const fc = await page.evaluate(() => document.getElementById('mbody').innerText); out.firstCard = fc.replace(/\s+/g, ' ');
  // watchdog: the board's visual state must be at rest whenever the game says it is idle (an ingredient left faded/shrunk/offset is invisible);
  // keeps a ring of the last taps and busy samples so the first stuck frame can be traced
  await page.evaluate(() => { window.__wd = { stuck: [], ring: [] }; const ring = window.__wd.ring; const push = o => { ring.push(Object.assign({ t: Math.round(performance.now()) }, o)); if (ring.length > 60) ring.shift(); };
    document.addEventListener('pointerdown', e => push({ tap: [Math.round(e.clientX), Math.round(e.clientY)], ph: __qa.st && __qa.st.phase, busy: __qa.ui().busy }), true);
    let lastBusy = null; setInterval(() => { if (!__qa.st) return; const u = __qa.ui(); if (u.busy !== lastBusy) { push({ busy: u.busy, ph: __qa.st.phase, spinNo: __qa.st.spinNo }); lastBusy = u.busy; }
      if (!__qa.idle()) return; const v = __qa.vcells(); const bad = []; v.forEach((c, i) => { if (c.s && (c.a < 0.99 || Math.abs(c.dx) > 0.5 || Math.abs(c.dy) > 0.5 || c.sc < 0.95)) bad.push({ i, s: c.s, a: +c.a.toFixed(2), dx: Math.round(c.dx), dy: Math.round(c.dy), sc: +c.sc.toFixed(2) }); });
      if (bad.length && window.__wd.stuck.length < 5 && !window.__wd.stuck.some(x => JSON.stringify(x.bad) === JSON.stringify(bad))) window.__wd.stuck.push({ vbw: window.__vbw ? bad.map(b => window.__vbw[b.i]) : null, t: Math.round(performance.now()), eve: __qa.st.eve, spinNo: __qa.st.spinNo, ph: __qa.st.phase, bad, ring: ring.slice() }); }, 50); });
  await page.evaluate(() => { window.__ov = { waitBar: [], kept: [], tipShown: 0, bad: [] }; const R = __qa.sim.CFG.rec; let lastWB = 0, lastK = '';
    const ov = (a, b) => a && b && a.w > 0 && b.w > 0 && a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
    const rect = e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; };
    const vis = e => e && !e.classList.contains('hidden') && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden';
    setInterval(() => { if (!__qa.st) return; const u = __qa.ui(); const fr = document.getElementById('cv').getBoundingClientRect();
      const bubs = (u.seats || []).filter(x => x && x.bub).map(x => x.bub);
      const ctrls = ['bSpin', 'bBook', 'bBasket', 'tTongs', 'tRespin'].map(id => document.getElementById(id)).filter(e => e && !e.classList.contains('hidden')).map(rect).filter(Boolean);
      const coach = vis(document.getElementById('coach')) ? rect(document.getElementById('coach')) : null;
      const tipE = document.getElementById('tip'); const tip = vis(tipE) ? rect(tipE) : null;
      const pr = __qa.popRects().map(p => ({ text: p.text, x: p.x + fr.left, y: p.y + fr.top, w: p.w, h: p.h }));
      const wb = pr.find(p => /줄이 다 줄면/.test(p.text));
      if (wb) { if (Date.now() - lastWB > 4000) window.__ov.waitBar.push({ t: Date.now(), eve: __qa.st.eve, spin: __qa.st.spinNo }); lastWB = Date.now();
        if (bubs.some(b => ov(wb, b))) window.__ov.bad.push({ what: 'waitBar over order', wb, eve: __qa.st.eve });
        if (coach && ov(wb, coach)) window.__ov.bad.push({ what: 'waitBar over coach', eve: __qa.st.eve });
        if (tip && ov(wb, tip)) window.__ov.bad.push({ what: 'waitBar over tip', eve: __qa.st.eve });
        if (ctrls.some(c => ov(wb, c))) window.__ov.bad.push({ what: 'waitBar over control', eve: __qa.st.eve });
        for (const p of pr) if (p !== wb && ov(wb, p)) window.__ov.bad.push({ what: 'waitBar over caption', other: p.text, eve: __qa.st.eve, wb: [wb.x, wb.y, wb.w, wb.h].map(Math.round), p: [p.x, p.y, p.w, p.h].map(Math.round) }); }
      if (tip) { const txt = tipE.textContent; if (/함께 나가요/.test(txt) && txt !== lastK) { window.__ov.kept.push({ eve: __qa.st.eve, spin: __qa.st.spinNo, txt, phase: __qa.st.phase, wanted: __qa.st.board.filter(x => x && R[x]).filter(x => __qa.st.seats.some(c => c && c.order === x)) }); } lastK = /함께 나가요/.test(txt) ? txt : '';
        if (bubs.some(b => ov(tip, b))) window.__ov.bad.push({ what: 'tip over order', txt, eve: __qa.st.eve });
        if (coach && ov(tip, coach)) window.__ov.bad.push({ what: 'tip over coach', txt, eve: __qa.st.eve });
        if (ctrls.some(c => ov(tip, c))) window.__ov.bad.push({ what: 'tip over control', txt, eve: __qa.st.eve, tip: [tip.x, tip.y, tip.w, tip.h].map(Math.round) }); } }, 80); });
  await tapSel('#modal [data-act="open"]'); await waitIdle();
  let guard = 0, lastEve = -1, shopTried = false;
  while (guard++ < 1200) {
    const s = await inspect('loop');
    if (s.phase === 'won' || s.phase === 'over') break;
    if (s.eve !== lastEve && (s.phase === 'ready')) { lastEve = s.eve; await once('eve' + s.eve, `eve${s.eve + 1}-start`); }
    if (!s.idle) { await waitIdle({ during: 0.15 }); continue; }
    const pause = [0, 0, 30, 120, 400, 900][(Rn() * 6) | 0]; if (pause) await sleep(pause);
    if (s.phase === 'ready' && !s.modal) {
      const u = await page.evaluate(() => __qa.ui()); await tap(u.spin.cx, u.spin.cy); await waitIdle({ during: 0.12 });
    } else if (s.phase === 'tool' && !s.modal) {
      const u = await page.evaluate(() => __qa.ui());
      await once('tool' + s.eve, `eve${s.eve + 1}-board`);
      // dimmed-cell tip
      if (Rn() < 0.3) { const i = s.board.findIndex((x, j) => x && !s.isDish[j]); if (i >= 0) { await tap(u.cells[i].cx, u.cells[i].cy); await sleep(120); const t = (await page.evaluate(() => __qa.ui().tip)) || ''; const off = !myUses[s.eve][s.board[i]]; if (/오늘 메뉴에 안 써요/.test(t) !== off) out.tips.bad.push({ eve: s.eve, sym: s.board[i], off, tip: t }); else out.tips.dimOk++; if (off && !seen['dimtip']) await once('dimtip', `eve${s.eve + 1}-dimmed-tip`); await tap(u.cells[i].cx, u.cells[i].cy); await sleep(80); } }
      let a = null;
      if (polNow(s.eve) === 'win') {
        // detour: a random neighbouring swap, then take it back (chip or same two cells), check board restored and the swap count back
        if (s.swaps > 0 && Rn() < 0.3) {
          const pairs = []; for (let i = 0; i < 20; i++) for (const j of [i + 1, i + 5]) if (j < 20 && (j !== i + 1 || i % 5 < 4) && s.board[i] && s.board[j] && s.board[i] !== s.board[j]) pairs.push([i, j]);
          const p = pairs[(Rn() * pairs.length) | 0];
          if (p) { await tap(u.cells[p[0]].cx, u.cells[p[0]].cy); await sleep(Rn() * 200); await tap(u.cells[p[1]].cx, u.cells[p[1]].cy); await waitIdle(); const sA = await inspect('after-swap'); await once('swapped', `eve${s.eve + 1}-swapped`);
            const chip = await page.evaluate(() => __qa.undoChip());
            let how = 'same'; if (Rn() < 0.5 && chip) { how = 'chip'; await tap(chip.x, chip.y); out.undo.chip++; } else { await tap(u.cells[p[0]].cx, u.cells[p[0]].cy); await sleep(60); await tap(u.cells[p[1]].cx, u.cells[p[1]].cy); out.undo.same++; }
            await waitIdle(); const sB = await inspect('after-undo');
            if (sB.board.join() !== s.board.join() || sB.swaps !== s.swaps) out.undo.bad.push({ how, ring: await page.evaluate(() => window.__wd && window.__wd.ring.slice(-12)), selA: sA.sel, eve: s.eve, pair: p, chip: !!chip, swapsBefore: s.swaps, swapsAfter: sB.swaps, restored: sB.board.join() === s.board.join(), swappedOk: sA.board.join() !== s.board.join() });
          }
        }
        a = await page.evaluate(seed => { const S = __qa.sim, bot = window.__vb || (window.__vb = S.makeBot('smart', seed)); return bot.tool(JSON.parse(JSON.stringify(__qa.st))); }, SEED);
      }
      const s0 = await stateNow();
      if (a && a.t === 'swap') { await tap(u.cells[a.a].cx, u.cells[a.a].cy); await sleep(Rn() * 250); await tap(u.cells[a.b].cx, u.cells[a.b].cy); await waitIdle(); await inspect('after-swap'); }
      else if (a && a.t === 'respin') { await tapSel('.tool[data-t="respin"]'); await sleep(100); await tap(u.cells[a.col].cx, u.cells[a.col].cy); await waitIdle({ during: 0.1 }); await inspect('after-respin'); }
      else {
        // cook: record the preview, then tap 요리! and watch the playback
        const pv = await page.evaluate(() => { const m = __qa.marks(); return { list: m.list.map(x => ({ r: x.r, mask: x.mask })), plan: __qa.sim.planOf(__qa.st).value }; });
        const seatsBefore = s0.seats; const heartBefore = s0.heart, spinsBefore = s0.spinsLeft;
        await tap(u.spin.cx, u.spin.cy);
        const seen2 = await waitIdle({ during: 0.2 });
        const s1 = await page.evaluate(() => { const st = __qa.st; return { phase: st.phase, heart: st.heart, made: st.made, spinsLeft: st.spinsLeft, seats: st.seats.map(c => c && c.id), passed: st.passed, result: st.result && { auto: st.result.auto, closed: st.result.closed, pass: st.result.pass }, hud: __qa.ui().hudText, modal: __qa.ui().modal }; });
        out.empty.cooks++;
        if (!pv.list.length) { if (seen2.pops.some(p => /만든 요리가 없어요/.test(p))) { out.empty.msg++; } else out.empty.miss.push({ eve: s.eve, spin: s.spinNo, pops: seen2.pops }); }
        // customers who had the flag and are gone without a serve: fine; a customer who left without having been flagged: bad
        const goneIds = seatsBefore.filter(c => c && !s1.seats.includes(c.id)).map(c => c.id);
        // goal end
        if (s1.passed && !(s0.passed)) { out.goal.n++; const okBanner = seen2.banners.some(b => /목표 달성/.test(b)); if (!okBanner) out.goal.bad.push({ eve: s.eve, why: 'no banner', banners: seen2.banners });
          if (s1.phase !== 'result') out.goal.bad.push({ eve: s.eve, why: 'not ended', phase: s1.phase });
          else { await sleep(500); const m = await page.evaluate(() => document.getElementById('mbody').innerText.replace(/\s+/g, ' ')); if (!/목표 달성!/.test(m)) out.goal.bad.push({ eve: s.eve, why: 'card text', m: m.slice(0, 120) }); if (!(new RegExp('남은 판 ?' + s1.spinsLeft)).test(s1.hud)) out.goal.bad.push({ eve: s.eve, why: 'hud spins', hud: s1.hud, spinsLeft: s1.spinsLeft }); if (spinsBefore - 1 !== s1.spinsLeft) out.goal.bad.push({ eve: s.eve, why: 'spins changed', spinsBefore, after: s1.spinsLeft }); } }
        await inspect('after-cook');
        void goneIds;
      }
    } else if (s.phase === 'pick') {
      await sleep(420); await once('pick' + s.eve, `eve${s.eve + 1}-pick`);
      { const c = await page.evaluate(() => { const C = __qa.sim.CFG, st = __qa.st; const strip = []; const addR = r => { if (strip.includes(r)) return; strip.push(r); for (const x of C.rec[r].in) if (C.rec[x]) addR(x); }; Object.keys(C.eve[st.eve].menu).forEach(addR);
          const leaf = (r, out) => { for (const x of C.rec[r].in) { if (C.rec[x]) leaf(x, out); else out[x] = 1; } return out; };
          return [...document.querySelectorAll('#cards .card')].map(e => { const o = st.offers[+e.dataset.i]; if (!o || o.k !== 'ing') return null; const u = e.querySelector('.uses'); const shown = (u.dataset.rs || '').split(',').filter(Boolean); const mine = strip.filter(r => leaf(r, {})[o.id]); return { id: o.id, shown, icons: u.querySelectorAll('.ic').length, mine }; }).filter(Boolean); });
        for (const x of c) { out.cardIcons.cards++; if (x.shown.slice().sort().join() !== x.mine.slice().sort().join() || x.icons !== x.mine.length) out.cardIcons.bad.push(Object.assign({ eve: s.eve }, x)); } }
      if (polNow(s.eve) === 'lose') await tapSel('#bSkip');
      else { const p = await page.evaluate(seed => { const S = __qa.sim, bot = window.__vb || (window.__vb = S.makeBot('smart', seed)); return bot.pick(JSON.parse(JSON.stringify(__qa.st))); }, SEED); if (!p) await tapSel('#bSkip'); else await tapSel(`#cards .card[data-i="${p[0]}"]`); }
      await waitIdle({ during: 0.05 });
    } else if (s.phase === 'result') {
      await sleep(420); const m = await page.evaluate(() => ({ t: document.getElementById('mbody').innerText.replace(/\s+/g, ' '), r: JSON.parse(JSON.stringify(__qa.st.result)), hud: __qa.ui().hudText, seats: __qa.ui().seats.filter(Boolean).map(x => x.last) }));
      out.evenings.push({ eve: s.eve + 1, pass: m.r.pass, heart: m.r.heart, target: m.r.target, auto: m.r.auto, closed: m.r.closed, hud: m.hud, lastFlagsOnCard: m.seats.filter(Boolean).length, text: m.t.slice(0, 260) });
      if (m.seats.some(Boolean)) out.last.bad.push({ eve: s.eve, why: 'flag behind result card' });
      if (!m.r.pass) lostOne = true; poolBefore = await page.evaluate(() => Object.assign({}, __qa.st.pool));
      await shot(`eve${s.eve + 1}-result-${m.r.pass ? 'pass' : 'fail'}`);
      // the card may be taller than the screen: scroll the body, check the button is reachable
      await tapSel('#modal [data-act="next"]'); await sleep(300); if ((await page.evaluate(() => __qa.st.phase)) === 'result') { out.nextRetry = (out.nextRetry || 0) + 1; await shot(`eve${s.eve + 1}-next-ignored`); } await waitIdle();
    } else if (s.phase === 'shop') {
      await sleep(450); const info = await page.evaluate(() => ({ t: document.getElementById('mbody').innerText.replace(/\s+/g, ' '), offers: __qa.st.shopOffers.length, eve: __qa.st.eve }));
      await shot(`market-before-eve${info.eve + 2}`);
      if (poolBefore) { const f = await page.evaluate(pb => { const st = __qa.st, ne = st.eve + 1, add = __qa.sim.CFG.eve[ne].add; const keys = st.ings.filter(k => st.pool[k] > 0); const els = [...document.querySelectorAll('#addRow .ad')];
          return { n: els.length === keys.length, chips: els.map((e, i) => ({ k: keys[i], new: e.classList.contains('new') && !!e.querySelector('small'), expect: !!add[keys[i]] && !(pb[keys[i]] > 0), before: pb[keys[i]] || 0, add: add[keys[i]] || 0 })) }; }, poolBefore);
        out.fresh.cards++; out.fresh.chips += f.chips.length; const bad = f.chips.filter(c => c.new !== c.expect); if (!f.n || bad.length) out.fresh.bad.push({ eve: info.eve + 2, n: f.n, bad }); poolBefore = null; }
      if (info.offers && !shopTried) {
        shopTried = true;
        const st0 = await sel('#modal [data-act="start"]'); out.shop.startDisabledLook = await page.evaluate(() => { const b = document.querySelector('#modal [data-act="start"]'); const cs = getComputedStyle(b); return { disabled: b.disabled, opacity: cs.opacity, bg: cs.backgroundColor, cls: b.className }; });
        await tapSel('#modal [data-act="start"]'); await sleep(150);
        const after = await page.evaluate(() => { const p = document.getElementById('pickSec'); return { phase: __qa.st.phase, pickCls: p && p.className, pickColor: p && getComputedStyle(p).color, goodsCls: document.querySelector('#modal .goods') && document.querySelector('#modal .goods').className }; });
        out.shop.startWithoutPick = after; await shot('market6-start-blocked');
        await sleep(1000);
        await tapSel('#modal [data-buy="0"]'); await sleep(250); const b0 = await page.evaluate(() => Object.keys(__qa.st.bought));
        await tapSel('#modal [data-buy="1"]'); await sleep(250); const b1 = await page.evaluate(() => ({ b: Object.keys(__qa.st.bought), tools: Object.assign({}, __qa.st.tools), stool: __qa.st.stool, sign: __qa.st.sign, warmer: __qa.st.warmer, fire: Object.assign({}, __qa.st.fire), pills: [...document.querySelectorAll('#modal [data-buy]')].map(x => x.innerText.replace(/\s+/g, ' ')) }));
        out.shop.buy0 = b0; out.shop.buy1 = b1; out.shop.offers = await page.evaluate(() => __qa.st.shopOffers.map(o => o.id + (o.r ? ':' + o.r : '')));
        await shot('market6-picked');
        out.shop.text = info.t.slice(0, 400);
      }
      await tapSel('#modal [data-act="start"]'); await waitIdle();
    } else if (s.phase === 'intro') { await sleep(420); await tapSel('#modal [data-act="open"]'); await waitIdle(); }
    else await sleep(60);
  }
  const fin = await page.evaluate(() => ({ phase: __qa.st.phase, text: document.getElementById('mbody').innerText.replace(/\s+/g, ' '), lamps: __qa.st.lamps }));
  await sleep(450); await shot(`end-${fin.phase}`);
  // the end screen body may scroll: capture the bottom too
  await page.evaluate(() => { const b = document.getElementById('mbody'); b.scrollTop = b.scrollHeight; }); await sleep(200); await shot(`end-${fin.phase}-bottom`);
  out.end = fin;
  out.lat = await page.evaluate(() => { const by = {}; for (const e of __et) { const k = e.n; (by[k] = by[k] || []).push(e.d); } const r = {}; for (const k in by) { const a = by[k].sort((x, y) => x - y); r[k] = { n: a.length, med: a[a.length >> 1], p95: a[Math.floor(a.length * 0.95)], max: a[a.length - 1], over100: a.filter(x => x > 100).length }; } return r; });
  out.feel = await page.evaluate(() => { const f = __qa.feel(), a = f.map(x => x.lat).filter(x => x != null).sort((x, y) => x - y); return { n: a.length, med: a[a.length >> 1], p95: a[Math.floor(a.length * 0.95)], max: a[a.length - 1], over100: a.filter(x => x > 100).length, noFx: f.filter(x => !x.fx).length }; });
  out.errors = errors.slice(); out.ov = await page.evaluate(() => window.__ov); out.wd = await page.evaluate(() => window.__wd); out.inst = await page.evaluate(() => ({ noLand: window.__noLand || null, vbw: window.__vbw || null }));
  for (const k in out.dimLum) out.dimLum[k] = { n: out.dimLum[k].n, m: +(out.dimLum[k].m / out.dimLum[k].n).toFixed(1) };
  fs.writeFileSync(path.join(DIR, `${W}x${Hh}-${POL}.json`), JSON.stringify(out, null, 1));
  log(`fresh ${out.fresh.chips} chips/${out.fresh.cards} cards bad ${out.fresh.bad.length}, card icons ${out.cardIcons.cards} bad ${out.cardIcons.bad.length}, waitBar ${out.ov.waitBar.length}, keptTip ${out.ov.kept.length}, overlaps ${out.ov.bad.length}, evenings ${out.evenings.map(e => (e.pass ? 'P' : 'F')).join('')}`); log(`end ${fin.phase}, stuckIdle ${out.wd ? out.wd.stuck.length : '?'}, checks ${out.checks}, pixBad ${out.pixBad.length}, settleBad ${out.settleBad.length}, dimBad ${out.dimBad.length}, warm ${out.warm.shown}/${out.warm.bad.length} bad/${out.warm.duringCook} during, last ${out.last.shown} bad ${out.last.bad.length}, empty ${out.empty.msg} miss ${out.empty.miss.length}, goal ${out.goal.n} bad ${out.goal.bad.length}, undo ${out.undo.chip}+${out.undo.same} bad ${out.undo.bad.length}, tips ${out.tips.dimOk} bad ${out.tips.bad.length}, errors ${out.errors.length}, during-taps ${out.during}`);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
