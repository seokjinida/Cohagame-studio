// QA recheck (74fd536) of B-09..B-14 and R-05 by real CDP touch at one size.
// Usage: LIBS=... node recheck6.js <w> <h> <dir>
const H = require('../../src/test/harness'); const fs = require('fs'), path = require('path'), cp = require('child_process');
const [W, Hh, DIR] = [+process.argv[2] || 390, +process.argv[3] || 844, process.argv[4] || '/tmp/qa6'];
fs.mkdirSync(DIR, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const res = []; const ok = (c, name, d) => { res.push({ ok: !!c, name, d }); console.log(`${c ? 'PASS' : 'FAIL'} [${W}x${Hh}] ${name}${d !== undefined ? ' — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 500) : ''}`); };
(async () => {
  const browser = await H.launch();
  let { page, errors, context } = await H.open({ browser, viewport: { width: W, height: Hh } });
  const shot = n => page.screenshot({ path: path.join(DIR, `${W}x${Hh}-${n}.png`) });
  const tap = (x, y, hold) => H.tap(page, x, y, hold || 25);
  const ui = () => page.evaluate(() => __qa.ui());
  const idle = async (max = 1200) => { for (let k = 0; k < max; k++) { if (await page.evaluate(() => __qa.idle())) return k; await sleep(15); } return -1; };
  const tapSel = async s => { const r = await page.evaluate(s => { const e = document.querySelector(s); if (!e || e.offsetParent === null) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, s); if (r) await tap(r.x, r.y); return r; };
  const fill = (map, filler) => { const b = []; for (let i = 0; i < 20; i++) b.push(map[i] || filler[i % filler.length]); return b; };
  const setup = async (...a) => { const e = await setup0(...a); await sleep(700); return e; };
  const setup0 = (pre, seed, board, orders, extra, seen) => page.evaluate(([pre, seed, board, orders, extra, seen]) => {
    __qa.reset(seed, pre, { noTips: true }); const st = __qa.st;
    st.board = board.slice(); st.phase = 'tool'; st.swaps = 1; st.undo = [];
    const proto = st.seats.find(Boolean) || { id: 1, order: 'eomukbar', pat: 4, max: 4 };
    st.seats = orders.map((o, i) => o && Object.assign({}, proto, { id: 900 + i, order: o.r, pat: o.pat || 3, max: o.max || 4 }));
    Object.assign(st, extra || {}); if (seen) st.seen = seen; __qa.sync(); return st.eve;
  }, [pre, seed, board, orders, extra, seen]);
  const boardOk = () => page.evaluate(() => { const st = __qa.st, d = __qa.drawn(); const bad = []; for (let i = 0; i < 20; i++) { const s = st.board[i], x = d[i]; if (!s && x) bad.push(i + ':extra'); if (s && (!x || x.s !== s || x.a < 0.99)) bad.push(i + ':' + s + '/' + (x && x.s)); } return bad; });

  // ---------- B-09: tap a dimmed tile with a swap left → tip + selected, and it still swaps
  {
    const b = fill({ 0: 'tteok', 1: 'eomuk', 2: 'sauce', 3: 'egg', 4: 'pa' }, ['banjuk', 'pat', 'honey', 'kkochi']);
    await setup('late', 11, b, [{ r: 'eomuktang' }]); await sleep(300);
    let u = await ui(); await tap(u.cells[7].cx, u.cells[7].cy); await sleep(200); u = await ui(); await shot('b09-dim-tap');
    const t1 = u.tip, sel1 = u.sel, sym7 = await page.evaluate(() => __qa.st.board[7]);
    ok(/오늘 메뉴에 안 써요/.test(t1 || '') && sel1 === 7, 'B-09: dimmed tile tapped with a swap left → "오늘 메뉴에 안 써요" and the tile is selected', { tip: t1, sel: sel1, sym7 });
    // swap it with a neighbour that differs
    const st0 = await page.evaluate(() => __qa.st.board.slice()); const nb = [2, 6, 8, 12].find(j => st0[j] !== st0[7]);
    await tap(u.cells[nb].cx, u.cells[nb].cy); await idle(); await sleep(150);
    const st1 = await page.evaluate(() => ({ b: __qa.st.board.slice(), sw: __qa.sim.swapsLeft(__qa.st) }));
    ok(st1.b[7] === st0[nb] && st1.b[nb] === st0[7] && st1.sw === 0, 'B-09: the dimmed tile still swaps', { nb, sw: st1.sw });
    // a used ingredient: selected, no "안 써요"
    await page.evaluate(() => { __qa.st.swaps = 1; __qa.st.undo = []; __qa.sync(); }); for (let k = 0; k < 300 && (await ui()).tip; k++) await sleep(20);
    u = await ui(); await tap(u.cells[0].cx, u.cells[0].cy); await sleep(200); u = await ui();
    ok(!/오늘 메뉴에 안 써요/.test(u.tip || '') && u.sel === 0, 'B-09: a used ingredient is selected without that message', { tip: u.tip, sel: u.sel });
    await tap(u.cells[0].cx, u.cells[0].cy); await sleep(100);
  }
  // ---------- B-10: kept row at its real maximum (큰 보온판: 4 dishes) on the pick sheet
  {
    // five separate 어묵탕 pairs + nobody orders 어묵탕 → 4 stay with the warmer
    const b = fill({ 0: 'eomuk', 1: 'pa', 3: 'eomuk', 4: 'pa', 10: 'eomuk', 15: 'pa', 13: 'eomuk', 14: 'pa', 17: 'eomuk', 18: 'pa' }, ['banjuk', 'honey']);
    await setup('late', 15, b, [{ r: 'pocha', pat: 3 }], { warmer: 1, spinsLeft: 5 }, { keep: 1, serve: 1, sell_cap: 1, leave: 1, last: 1 });
    let u = await ui(); await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(1200);
    const r = await page.evaluate(() => {
      const u = __qa.ui(), st = __qa.st, vw = innerWidth, vh = innerHeight;
      const board = st.board.filter(x => x && __qa.sim.CFG.rec[x]);
      const els = [...document.querySelectorAll('#sheet .card, #bSkip, #bBook3, #keptRow, #basket')];
      const vis = els.map(e => { const b = e.getBoundingClientRect(); const pts = [[b.left + 12, b.top + 12], [b.right - 12, b.top + 12], [b.left + 12, b.bottom - 12], [b.right - 12, b.bottom - 12], [b.left + b.width / 2, b.top + b.height / 2]]; const inside = b.left >= 0 && b.top >= 0 && b.right <= vw + 0.5 && b.bottom <= vh + 0.5; const top = pts.every(([x, y]) => { const t = document.elementFromPoint(x, y); return t && (t === e || e.contains(t)); }); return { id: e.id || e.className, inside, top, h: Math.round(b.height), y: Math.round(b.top), b: Math.round(b.bottom) }; });
      return { sheet: u.sheet, sheetRect: u.sheetRect, kept: u.kept, board, keepCap: __qa.sim.keepCap(st), vis, phase: st.phase, rowIcons: [...document.querySelectorAll('#keptRow .ic')].map(e => Math.round(e.getBoundingClientRect().width)) };
    });
    await shot('b10-kept-row-max');
    ok(r.sheet && r.board.length === 4 && r.kept.length === 4 && r.kept.slice().sort().join() === r.board.slice().sort().join(), 'B-10: with 큰 보온판 four dishes stay and the sheet row lists exactly those four', { board: r.board, kept: r.kept, keepCap: r.keepCap });
    ok(r.vis.every(v => v.inside && v.top), 'B-10: every card, 레시피, 넘기기, the kept row and the basket fully on screen and not covered', r.vis.filter(v => !(v.inside && v.top)).concat([{ sheetH: Math.round(r.sheetRect.h), vh: Hh }]));
    ok(r.sheetRect.h <= Hh * 0.46 + 1, 'B-10: sheet still ≤46% of the screen', { h: r.sheetRect.h, max: Hh * 0.46 });
    // tap a card by touch: it takes
    const c0 = (await ui()).cards[0]; await tap(c0.cx, c0.cy); await sleep(400); const ph = await page.evaluate(() => __qa.st.phase);
    ok(ph === 'ready', 'B-10: a card tap still picks with the row present', ph);
  }
  // ---------- B-11: the sheet waits for a caption; how long; taps during the wait; reload; hidden tab
  const captionCook = async () => {   // first-ever leftover: captions are new → playback ends with a caption still up
    const b = fill({ 0: 'eomuk', 1: 'pa', 3: 'eomuk', 4: 'pa', 10: 'eomuk', 15: 'pa' }, ['banjuk', 'honey']);
    await setup('late', 25, b, [{ r: 'pocha', pat: 3 }], { spinsLeft: 5 }, { serve: 1, leave: 1, last: 1 });
    const u = await ui(); await tap(u.spin.cx, u.spin.cy);
    let tEnd = null; const t0 = Date.now();
    for (let k = 0; k < 800; k++) { const s = await page.evaluate(() => ({ busy: !__qa.idle(), sheet: __qa.ui().sheet, pops: __qa.pops() })); if (tEnd === null && s.pops.length === 0 && false) {} if (s.sheet) return { opened: Date.now() - t0, pops: s.pops }; await sleep(15); }
    return { opened: null };
  };
  {
    // plain: measure the queue end (game busy flag) to sheet open, and the captions left when the sheet opens
    const b = fill({ 0: 'eomuk', 1: 'pa', 3: 'eomuk', 4: 'pa', 10: 'eomuk', 15: 'pa' }, ['banjuk', 'honey']);
    await setup('late', 25, b, [{ r: 'pocha', pat: 3 }], { spinsLeft: 5 }, { serve: 1, leave: 1, last: 1 });
    let u = await ui(); await tap(u.spin.cx, u.spin.cy); const t0 = Date.now(); let tq = null, tOpen = null, popsAtOpen = null, shotDone = false;
    for (let k = 0; k < 1000; k++) { const s = await page.evaluate(() => ({ q: document.readyState && __qa.ui().busy, wait: !__qa.idle(), sheet: __qa.ui().sheet, pops: __qa.pops() })); if (tq === null && !s.q) tq = Date.now() - t0; if (s.sheet) { tOpen = Date.now() - t0; popsAtOpen = s.pops; break; } if (tq !== null && !shotDone) { shotDone = true; await shot('b11-caption-before-sheet'); } await sleep(10); }
    await sleep(500); await shot('b11-sheet-open');
    ok(tOpen !== null && popsAtOpen.filter(p => /남은 요리|치워요/.test(p)).length === 0 && tOpen - tq <= 2600, 'B-11: the sheet opens after the leftover caption is gone; wait after playback ≤2.6 s', { playbackEnd: tq, sheetOpen: tOpen, waited: tOpen - tq, popsAtOpen });
  }
  {
    // taps during the wait (cells, 돌리기, recipe button, hud): the sheet still opens, state stays pick, nothing else happens
    const b = fill({ 0: 'eomuk', 1: 'pa', 3: 'eomuk', 4: 'pa', 10: 'eomuk', 15: 'pa' }, ['banjuk', 'honey']);
    await setup('late', 26, b, [{ r: 'pocha', pat: 3 }], { spinsLeft: 5 }, { serve: 1, leave: 1, last: 1 });
    let u = await ui(); await tap(u.spin.cx, u.spin.cy); const t0 = Date.now();
    for (let k = 0; k < 400 && (await page.evaluate(() => __qa.ui().busy)); k++) await sleep(10); if ((await page.evaluate(() => __qa.st.phase)) !== 'pick') console.log('WARN the cook tap was not taken');
    const before = await page.evaluate(() => JSON.stringify([__qa.st.phase, __qa.st.board, __qa.st.heart, __qa.st.pool]));
    for (let k = 0; k < 40; k++) { if (await page.evaluate(() => __qa.ui().sheet)) break; const c = u.cells[(k * 7) % 20]; if (k % 3 === 0) await tap(u.spin.cx, u.spin.cy, 10); else await tap(c.cx, c.cy, 10); await sleep(25); }   // stop once the sheet is up (a later tap would pick a card)
    let opened = null; for (let k = 0; k < 400; k++) { if (await page.evaluate(() => __qa.ui().sheet)) { opened = Date.now() - t0; break; } await sleep(15); }
    const after = await page.evaluate(() => JSON.stringify([__qa.st.phase, __qa.st.board, __qa.st.heart, __qa.st.pool]));
    ok(opened !== null && before === after, 'B-11: tapping 돌리기 and cells during the wait: the sheet still opens, state unchanged', { opened });
    // book button during wait
    await setup('late', 27, b, [{ r: 'pocha', pat: 3 }], { spinsLeft: 5 }, { serve: 1, leave: 1, last: 1 });
    u = await ui(); await tap(u.spin.cx, u.spin.cy);
    for (let k = 0; k < 400 && (await page.evaluate(() => __qa.ui().busy)); k++) await sleep(10); if ((await page.evaluate(() => __qa.st.phase)) !== 'pick') console.log('WARN the cook tap was not taken');
    await tap(u.book.cx, u.book.cy); await sleep(800); const m = await page.evaluate(() => __qa.ui().modal);
    await shot('b11-book-during-wait');
    if (m) { await tapSel('#modal [data-act="close"]'); await sleep(400); }
    let op2 = null; for (let k = 0; k < 300; k++) { if (await page.evaluate(() => __qa.ui().sheet)) { op2 = k * 15; break; } await sleep(15); }
    if (op2 === null) { await page.evaluate(() => 0); }
    const ph2 = await page.evaluate(() => ({ phase: __qa.st.phase, sheet: __qa.ui().sheet, modal: __qa.ui().modal, idle: __qa.idle() }));
    ok(ph2.sheet && !ph2.modal, 'B-11: opening the recipe book during the wait, then closing it: the sheet comes up', { bookModal: m, ph2 });
  }
  {
    // reload during the wait → 이어서 하기 → sheet
    const b = fill({ 0: 'eomuk', 1: 'pa', 3: 'eomuk', 4: 'pa', 10: 'eomuk', 15: 'pa' }, ['banjuk', 'honey']);
    await setup('late', 28, b, [{ r: 'pocha', pat: 3 }], { spinsLeft: 5 }, { serve: 1, leave: 1, last: 1 });
    let u = await ui(); await tap(u.spin.cx, u.spin.cy);
    for (let k = 0; k < 400 && (await page.evaluate(() => __qa.ui().busy)); k++) await sleep(10); if ((await page.evaluate(() => __qa.st.phase)) !== 'pick') console.log('WARN the cook tap was not taken');
    await sleep(200); await page.reload(); await page.waitForFunction(() => window.__nmReady === true); await sleep(300);
    await tapSel('#bContinue'); let op = null; for (let k = 0; k < 300; k++) { if (await page.evaluate(() => __qa.ui().sheet)) { op = k * 15; break; } await sleep(15); }
    ok(op !== null && op < 3000, 'B-11: reload during the wait, 이어서 하기 → the sheet opens', { op });
    // hidden tab (page frozen) during the wait
    await setup('late', 29, b, [{ r: 'pocha', pat: 3 }], { spinsLeft: 5 }, { serve: 1, leave: 1, last: 1 });
    u = await ui(); await tap(u.spin.cx, u.spin.cy);
    for (let k = 0; k < 400 && (await page.evaluate(() => __qa.ui().busy)); k++) await sleep(10); if ((await page.evaluate(() => __qa.st.phase)) !== 'pick') console.log('WARN the cook tap was not taken');
    const cdp = await context.newCDPSession(page);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await cdp.send('Page.setWebLifecycleState', { state: 'frozen' }); await sleep(4000); await cdp.send('Page.setWebLifecycleState', { state: 'active' });
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    let op3 = null; for (let k = 0; k < 400; k++) { if (await page.evaluate(() => __qa.ui().sheet)) { op3 = k * 15; break; } await sleep(15); }
    ok(op3 !== null && op3 < 3000, 'B-11: page frozen 4 s during the wait → the sheet opens after', { op3 });
  }
  // ---------- R-05: ↶ taps at varied delays right after a swap, ↶ then 요리!, double ↶
  {
    const cases = []; for (const d of [0, 20, 40, 70, 100, 150, 220, 350]) cases.push({ kind: 'early', d });
    for (const d of [0, 30, 80, 150]) cases.push({ kind: 'undo+cook', d });
    for (const d of [0, 25, 60, 120]) cases.push({ kind: 'double', d });
    for (const d of [0, 50, 120]) cases.push({ kind: 'two swaps, double', d });
    for (const d of [0, 60]) cases.push({ kind: 'undo+reswap', d });
    let n = 0; const bad = [];
    for (const c of cases) for (let rep = 0; rep < 2; rep++) {
      await page.evaluate(s => { __qa.reset(s, 'tools', { noTips: true }); __qa.st.noFail = true; }, 100 + n); await sleep(250);
      let u = await ui(); await tap(u.spin.cx, u.spin.cy); await idle();
      const s0 = await page.evaluate(() => ({ b: __qa.st.board.slice(), sw: __qa.sim.swapsLeft(__qa.st), free: __qa.st.swaps, tongs: __qa.st.tools.tongs, heart: __qa.st.heart }));
      const pairs = []; for (let i = 0; i < 20; i++) for (const j of [i + 1, i + 5]) if (j < 20 && (j !== i + 1 || i % 5 < 4) && s0.b[i] !== s0.b[j]) pairs.push([i, j]);
      const p = pairs[(n * 7 + rep * 3) % pairs.length], q = pairs[(n * 11 + 5) % pairs.length];
      const doSwap = async (pp) => { await tap(u.cells[pp[0]].cx, u.cells[pp[0]].cy, 15); await sleep(40); await tap(u.cells[pp[1]].cx, u.cells[pp[1]].cy, 15); };
      const chip = async () => { const ch = await page.evaluate(() => __qa.undoChip()); if (ch) await tap(ch.x, ch.y, 15); return !!ch; };
      let expectUndo = 0, cooked = false, note = '';
      if (c.kind === 'early') { await doSwap(p); await sleep(c.d); note = await chip(); }
      else if (c.kind === 'undo+cook') { await doSwap(p); await sleep(c.d); await chip(); await sleep(c.d); await tap(u.spin.cx, u.spin.cy, 15); cooked = true; }
      else if (c.kind === 'double') { await doSwap(p); await sleep(30); const ch = await page.evaluate(() => __qa.undoChip()); if (ch) { await tap(ch.x, ch.y, 15); await sleep(c.d); await tap(ch.x, ch.y, 15); } }
      else if (c.kind === 'two swaps, double') { await doSwap(p); await sleep(60); const q2 = q[0] === p[0] || q[0] === p[1] || q[1] === p[0] || q[1] === p[1] ? pairs.find(x => ![p[0], p[1]].includes(x[0]) && ![p[0], p[1]].includes(x[1])) : q; await doSwap(q2); await sleep(30); const ch = await page.evaluate(() => __qa.undoChip()); if (ch) { await tap(ch.x, ch.y, 15); await sleep(c.d); const ch2 = await page.evaluate(() => __qa.undoChip()); if (ch2) await tap(ch2.x, ch2.y, 15); } }
      else if (c.kind === 'undo+reswap') { await doSwap(p); await sleep(c.d); await chip(); await sleep(c.d); await doSwap(p); }
      await idle(); await sleep(250); await idle();
      const s1 = await page.evaluate(() => ({ b: __qa.st.board.slice(), sw: __qa.sim.swapsLeft(__qa.st), undo: (__qa.st.undo || []).length, phase: __qa.st.phase, heart: __qa.st.heart, chip: !!__qa.undoChip(), free: __qa.st.swaps, tongs: __qa.st.tools.tongs }));
      const drawBad = await boardOk();
      // invariants: swaps left + swaps on the undo stack = swaps at the start (before any cook); never more than at the start; screen = state
      let okc = drawBad.length === 0;
      if (s1.phase === 'tool') {
        okc = okc && s1.sw + s1.undo === s0.sw && s1.sw <= s0.sw && s1.free <= 1 && s1.tongs <= s0.tongs;
        if (s1.undo === 0) okc = okc && s1.b.join() === s0.b.join();
        if (c.kind === 'early' || c.kind === 'double') okc = okc && s1.undo === 0 && s1.b.join() === s0.b.join();
        if (c.kind === 'two swaps, double') okc = okc && s1.undo <= 1;
        if (c.kind === 'undo+reswap') okc = okc && s1.undo <= 1;   // a swap tapped while the undo still plays is ignored (input closed); either way consistent
      } else {
        // after 요리!: tongs not above the start, nothing negative
        okc = okc && s1.tongs <= s0.tongs && s1.tongs >= 0;
      }
      if (!okc) bad.push({ case: c, rep, p, s0: { sw: s0.sw, tongs: s0.tongs }, s1: { sw: s1.sw, undo: s1.undo, phase: s1.phase, tongs: s1.tongs, same: s1.b.join() === s0.b.join() }, drawBad });
      n++;
    }
    ok(bad.length === 0, `R-05: ${n} early-↶ cases (delays 0–350 ms, ↶+요리!, double ↶, two swaps + double ↶, ↶+swap again): no double undo/refund, screen = state`, bad.slice(0, 4));
  }
  // ---------- B-13 / B-14
  {
    await page.evaluate(() => __qa.reset(84, 'market6', { noTips: true })); await sleep(600);
    await tapSel('#modal [data-buy="1"]'); await sleep(300);
    const pills = await page.evaluate(() => [...document.querySelectorAll('#modal [data-buy] .pr')].map(e => ({ t: e.textContent, h: Math.round(e.getBoundingClientRect().height), fs: getComputedStyle(e).fontSize, lh: parseFloat(getComputedStyle(e).lineHeight) || 0 })));
    await shot('b14-market6-picked');
    ok(pills.every(p => p.h <= 24), 'B-14: the good pills are one line', pills);
    const small = await page.evaluate(() => { const o = []; for (const e of document.querySelectorAll('body *')) { if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue; let p = e, hid = false; while (p) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden') { hid = true; break; } p = p.parentElement; } if (hid || !e.getBoundingClientRect().width) continue; const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 13) o.push(fs + ' ' + e.textContent.trim().slice(0, 20)); } return o; });
    ok(small.length === 0, 'B-13: no visible DOM text under 13 px (market6 card + HUD)', small);
    await page.evaluate(() => __qa.reset(85, 'tools', { noTips: true })); await sleep(400);
    const small2 = await page.evaluate(() => [...document.querySelectorAll('#hLbl, .tool b')].filter(e => e.offsetParent !== null).map(e => getComputedStyle(e).fontSize + ' ' + e.textContent));
    ok(small2.every(s => parseFloat(s) >= 13), 'B-13: HUD 목표 and tool counts ≥13 px', small2);
  }
  ok(errors.length === 0, 'no console errors', errors.slice(0, 3));
  fs.writeFileSync(path.join(DIR, `recheck-${W}x${Hh}.json`), JSON.stringify(res, null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
