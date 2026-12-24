// R-06 stress (00f658a: swap taps count while a swap or the spin's settle still animates).
// Real CDP touch. Every tap is checked against QA's own model of the tap rules, from the state read just before it.
// Usage: LIBS=... node r06.js <w> <h> <trials> <seed>
const H = require('../../src/test/harness'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const [W, Hh, N, SEED] = [+process.argv[2] || 390, +process.argv[3] || 844, +process.argv[4] || 60, +process.argv[5] || 1]; const FAST = process.argv[6] === 'fast';   // fast: back-to-back real swaps, the first right as the reels stop
let rs = SEED * 7919 + 1; const rnd = () => (rs = (rs * 1103515245 + 12345) % 2147483648) / 2147483648; const ri = n => Math.floor(rnd() * n);
const GW = 5; const NB = i => { const o = []; const r = (i / GW) | 0, c = i % GW; if (c > 0) o.push(i - 1); if (c < GW - 1) o.push(i + 1); if (r > 0) o.push(i - GW); if (r < 3) o.push(i + GW); return o; };
(async () => {
  const { page, browser, errors } = await H.open({ viewport: { width: W, height: Hh } });
  // optional main-thread load: long tasks of 0..NM_LOAD ms every 37 ms (frames late, taps between late frames)
  if (process.env.NM_LOAD) await page.evaluate(ms => { setInterval(() => { const t = performance.now(), d = Math.random() * ms; while (performance.now() - t < d); }, 37); }, +process.env.NM_LOAD);
  const read = () => page.evaluate(() => { const st = __qa.st, u = __qa.ui(); const ch = __qa.undoChip(); return { board: st.board.slice(), undo: (st.undo || []).map(x => ({ a: x.a, b: x.b, free: x.free })), swaps: st.swaps, tongs: st.tools.tongs, respin: st.tools.respin, sel: u.sel, mode: u.mode, busy: u.busy, phase: st.phase, chip: ch }; });
  const stats = { trials: 0, taps: 0, cellTaps: 0, swaps: 0, undos: 0, respins: 0, cooks: 0, duringBusy: 0, swapsDuringBusy: 0, ignoredInReels: 0, bad: [], endBad: [], pixBad: 0, pixChecks: 0 };
  const isDish = s => !!s && /bar|bungeo|tteokbokki|eggbread|tang|yangnyeom|eggbokki|hotteok|modum|pocha/.test(s);
  for (let t = 0; t < N; t++) {
    await page.evaluate(s => { __qa.reset(s, 'tools', { noTips: true }); __qa.st.noFail = true; __qa.st.tools.tongs = 2 + (s % 3); __qa.sync(); }, 4000 + SEED * 100 + t); await sleep(250);
    const u = await page.evaluate(() => __qa.ui()); const cells = u.cells, spinB = u.spin;
    const respB = await page.evaluate(() => { const e = document.getElementById('tRespin'); if (e.classList.contains('hidden')) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    stats.trials++;
    await H.tap(page, spinB.cx, spinB.cy, 10); let tSpin = Date.now(), tResp = 0;
    await sleep(FAST ? [900, 950, 1000, 1050, 1100, 1150, 1250][ri(7)] : [0, 100, 300, 600, 800, 950, 1050, 1150, 1300, 1600][ri(10)]);
    const nAct = FAST ? 10 + ri(10) : 6 + ri(10); let done = false;
    for (let k = 0; k < nAct && !done; k++) {
      const pre = await read(); if (pre.phase !== 'tool') break;
      const r = rnd(); let act;
      if (FAST) act = r < 0.03 ? 'cook' : r < 0.13 && pre.chip ? 'chip' : 'cell'; else if (r < 0.06) act = 'cook'; else if (r < 0.16 && pre.chip) act = 'chip'; else if (r < 0.21 && respB && pre.respin > 0) act = 'respinBtn'; else act = 'cell';
      let cell = -1;
      if (act === 'cell' && FAST && pre.mode !== 'respin') { if (pre.sel >= 0) { const nb = NB(pre.sel).filter(j => pre.board[j] !== pre.board[pre.sel]); cell = nb.length ? nb[ri(nb.length)] : NB(pre.sel)[0]; } else { const c = []; for (let i = 0; i < 20; i++) if (NB(i).some(j => pre.board[j] !== pre.board[i])) c.push(i); cell = c[ri(c.length)]; } } else if (act === 'cell') { if (pre.mode === 'respin') cell = ri(20); else if (pre.sel >= 0 && rnd() < 0.75) { const nb = NB(pre.sel); cell = rnd() < 0.15 ? pre.sel : nb[ri(nb.length)]; } else cell = ri(20); }
      const now = Date.now();
      if (act === 'cell') await H.tap(page, cells[cell].cx, cells[cell].cy, 8);
      else if (act === 'chip') await H.tap(page, pre.chip.x, pre.chip.y, 8);
      else if (act === 'respinBtn') await H.tap(page, respB.x, respB.y, 8);
      else await H.tap(page, spinB.cx, spinB.cy, 8);
      const post = await read(); stats.taps++; if (pre.busy) stats.duringBusy++;
      // the model
      const exp = JSON.parse(JSON.stringify(pre)); let note = act, allowIgnore = false;
      const inReels = pre.busy && (now - tSpin < 1500 || now - tResp < 1100);
      const doSwap = (a, b) => { const top = exp.undo[exp.undo.length - 1];
        if (top && ((top.a === a && top.b === b) || (top.a === b && top.b === a))) { exp.undo.pop(); const x = exp.board[a]; exp.board[a] = exp.board[b]; exp.board[b] = x; if (top.free) exp.swaps++; else exp.tongs++; return 'undo'; }
        if (exp.swaps + exp.tongs <= 0 || exp.board[a] === exp.board[b]) return 'none';
        const x = exp.board[a]; exp.board[a] = exp.board[b]; exp.board[b] = x; const free = exp.swaps > 0; if (free) exp.swaps--; else exp.tongs--; exp.undo.push({ a, b, free }); return 'swap'; };
      if (act === 'chip') { exp.sel = -1; const top = exp.undo[exp.undo.length - 1]; note += ':' + (top ? doSwap(top.a, top.b) : 'none'); }
      else if (act === 'respinBtn') { exp.mode = pre.mode === 'respin' ? null : 'respin'; exp.sel = -1; if (pre.busy) allowIgnore = true; }   // busy may end between the read and the tap: either outcome
      else if (act === 'cook') { if (pre.busy) allowIgnore = true; else { done = true; stats.cooks++; } }
      else {
        stats.cellTaps++;
        if (pre.mode === 'respin') { if (!pre.busy) { note = 'respin'; } else { allowIgnore = true; note = 'respin-busy'; } }
        else if (pre.busy && inReels) { allowIgnore = true; note = 'reels?'; }
        if (pre.mode !== 'respin') {
          if (exp.swaps + exp.tongs > 0 || exp.undo.length) {
            if (exp.sel < 0 || exp.sel === cell) exp.sel = exp.sel === cell ? -1 : cell;
            else if (NB(exp.sel).includes(cell)) { const a = exp.sel; exp.sel = -1; note += ':' + doSwap(a, cell); }
            else exp.sel = cell;
          }
        }
      }
      const key = o => JSON.stringify([o.board, o.undo, o.swaps, o.tongs, o.sel, o.mode]);
      let okTap;
      if (act === 'cook') { okTap = done ? post.phase !== 'tool' : (key(post) === key(pre) || post.phase !== 'tool'); if (!done && post.phase !== 'tool') { done = true; stats.cooks++; } }
      else if (note === 'respin') { okTap = post.respin === pre.respin - 1 && post.undo.length === 0 && post.mode === null; tResp = Date.now(); stats.respins++; }
      else if (act === 'chip' && !pre.chip) okTap = true;
      else okTap = key(post) === key(exp) || (allowIgnore && key(post) === key(pre));
      if (allowIgnore && key(post) === key(pre) && note === 'reels?') stats.ignoredInReels++;
      if (/:swap/.test(note) && okTap) { stats.swaps++; if (pre.busy) stats.swapsDuringBusy++; }
      if (/:undo/.test(note) && okTap) stats.undos++;
      if (!okTap) stats.bad.push({ t, k, act, cell, note, busy: pre.busy, msSinceSpin: now - tSpin, pre: { sel: pre.sel, mode: pre.mode, sw: pre.swaps, tg: pre.tongs, undo: pre.undo.length }, post: { sel: post.sel, mode: post.mode, sw: post.swaps, tg: post.tongs, undo: post.undo.length, sameBoard: post.board.join() === pre.board.join() }, exp: { sel: exp.sel, sw: exp.swaps, tg: exp.tongs, undo: exp.undo.length } });
      await sleep(FAST ? [0, 0, 5, 15, 30, 60][ri(6)] : [0, 0, 0, 10, 20, 40, 90, 250][ri(8)]);
    }
    // settle, then: drawn = state, every ingredient visible in canvas pixels, counts add up
    for (let k = 0; k < 800 && !(await page.evaluate(() => __qa.idle())); k++) await sleep(15); await sleep(150);
    const end = await page.evaluate(() => { const st = __qa.st, d = __qa.drawn(), u = __qa.ui(); const db = []; for (let i = 0; i < 20; i++) { const s = st.board[i], x = d[i]; if (!s && x) db.push(i + ':extra'); if (s && (!x || x.s !== s || x.a < 0.99)) db.push(i + ':' + s + '/' + (x && x.s)); }
      const cv = document.getElementById('cv'), g = cv.getContext('2d'), k = cv.width / cv.getBoundingClientRect().width, fr = cv.getBoundingClientRect(); const pix = [];
      if (st.phase === 'tool' || st.phase === 'ready' || st.phase === 'pick') for (let i = 0; i < 20; i++) { if (!st.board[i]) continue; const c = u.cells[i]; const x0 = Math.round((c.x - fr.left + c.w * 0.25) * k), y0 = Math.round((c.y - fr.top + c.h * 0.25) * k), w = Math.max(2, Math.round(c.w * 0.5 * k)), h = Math.max(2, Math.round(c.h * 0.5 * k)); const im = g.getImageData(x0, y0, w, h).data; let s = 0, s2 = 0, n = 0; for (let j = 0; j < im.length; j += 4) { const L = 0.299 * im[j] + 0.587 * im[j + 1] + 0.114 * im[j + 2]; s += L; s2 += L * L; n++; } const sd = Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)); if (sd < 9) pix.push(i + ':' + st.board[i] + ':' + sd.toFixed(1)); }
      const sheet = u.sheet; return { db, pix, n: st.board.filter(Boolean).length, phase: st.phase, sheet, swaps: st.swaps, tongs: st.tools.tongs, undo: (st.undo || []).length }; });
    stats.pixChecks += end.n; stats.pixBad += end.pix.length;
    if (end.db.length || end.pix.length) stats.endBad.push({ t, phase: end.phase, db: end.db, pix: end.pix });
  }
  console.log(`[${W}x${Hh}] R-06 stress: ${stats.trials} spins, ${stats.taps} taps (${stats.duringBusy} while animating), ${stats.cellTaps} cell taps, swaps ${stats.swaps} (${stats.swapsDuringBusy} while animating), undos ${stats.undos}, 다시 담기 ${stats.respins}, cooks ${stats.cooks}, ignored during reels ${stats.ignoredInReels}; tap mismatches ${stats.bad.length}; end checks: drawn≠state or missing pixels ${stats.endBad.length} (pixel cells ${stats.pixChecks}, missing ${stats.pixBad}); errors ${errors.length}`);
  if (stats.bad.length) console.log(JSON.stringify(stats.bad.slice(0, 6)));
  if (stats.endBad.length) console.log(JSON.stringify(stats.endBad.slice(0, 4)));
  if (errors.length) console.log(errors.slice(0, 3));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
