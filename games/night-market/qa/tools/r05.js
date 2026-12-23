// R-05 stress: random early ↶ taps around swaps by real CDP touch. Usage: LIBS=... node r05.js <w> <h> <n> <seed>
const H = require('../../src/test/harness'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const [W, Hh, N, SEED] = [+process.argv[2] || 390, +process.argv[3] || 844, +process.argv[4] || 100, +process.argv[5] || 1];
let rs = SEED; const rnd = () => (rs = (rs * 1103515245 + 12345) % 2147483648) / 2147483648; const ri = n => Math.floor(rnd() * n);
(async () => {
  const { page, browser, errors } = await H.open({ viewport: { width: W, height: Hh } });
  const bad = [], kinds = {}; let undos = 0, cooks = 0;
  for (let n = 0; n < N; n++) {
    await page.evaluate(s => { __qa.reset(s, 'tools', { noTips: true }); __qa.st.noFail = true; }, 300 + n + SEED * 1000); await sleep(200);
    const u = await page.evaluate(() => __qa.ui()); await H.tap(page, u.spin.cx, u.spin.cy, 15);
    for (let k = 0; k < 600 && !(await page.evaluate(() => __qa.idle())); k++) await sleep(15);
    const s0 = await page.evaluate(() => ({ b: __qa.st.board.slice(), sw: __qa.sim.swapsLeft(__qa.st), tongs: __qa.st.tools.tongs }));
    const pairs = []; for (let i = 0; i < 20; i++) for (const j of [i + 1, i + 5]) if (j < 20 && (j !== i + 1 || i % 5 < 4) && s0.b[i] !== s0.b[j]) pairs.push([i, j]);
    // a random script of 2–6 quick actions: swap (two taps), ↶, double ↶, 요리!
    const acts = []; const len = 2 + ri(5); for (let k = 0; k < len; k++) { const r = rnd(); acts.push(r < .4 ? 'swap' : r < .75 ? 'undo' : r < .9 ? 'undo2' : 'cook'); }
    if (acts[0] !== 'swap') acts.unshift('swap');
    const key = acts.join('>'); kinds[key] = (kinds[key] || 0) + 1;
    let cooked = false;
    for (const a of acts) {
      if (cooked) break;
      const d = [0, 10, 30, 60, 100, 160, 250, 400][ri(8)];
      if (a === 'swap') { const p = pairs[ri(pairs.length)]; await H.tap(page, u.cells[p[0]].cx, u.cells[p[0]].cy, 12); await sleep(20 + ri(60)); await H.tap(page, u.cells[p[1]].cx, u.cells[p[1]].cy, 12); }
      else if (a === 'undo' || a === 'undo2') { const ch = await page.evaluate(() => __qa.undoChip()); if (ch) { undos++; await H.tap(page, ch.x, ch.y, 12); if (a === 'undo2') { await sleep(ri(80)); await H.tap(page, ch.x, ch.y, 12); } } }
      else { await H.tap(page, u.spin.cx, u.spin.cy, 12); cooked = true; cooks++; }
      await sleep(d);
    }
    for (let k = 0; k < 800 && !(await page.evaluate(() => __qa.idle())); k++) await sleep(15); await sleep(200);
    const s1 = await page.evaluate(() => { const st = __qa.st, d = __qa.drawn(); const db = []; for (let i = 0; i < 20; i++) { const s = st.board[i], x = d[i]; if (!s && x) db.push(i); if (s && (!x || x.s !== s || x.a < 0.99)) db.push(i); } return { b: st.board.slice(), sw: __qa.sim.swapsLeft(st), undo: (st.undo || []).length, phase: st.phase, tongs: st.tools.tongs, free: st.swaps, db, chip: !!__qa.undoChip() }; });
    let okc = s1.db.length === 0 && s1.tongs >= 0 && s1.tongs <= s0.tongs;
    if (s1.phase === 'tool') { okc = okc && s1.sw + s1.undo === s0.sw && (s1.undo > 0) === s1.chip; if (s1.undo === 0) okc = okc && s1.b.join() === s0.b.join(); }
    if (!okc) bad.push({ n, key, s0: { sw: s0.sw, tongs: s0.tongs }, s1: { sw: s1.sw, undo: s1.undo, phase: s1.phase, tongs: s1.tongs, chip: s1.chip, db: s1.db, same: s1.b.join() === s0.b.join() } });
  }
  console.log(`[${W}x${Hh}] R-05 stress: ${N} scripts, ${undos} ↶ taps, ${cooks} cooks, ${Object.keys(kinds).length} distinct sequences, bad ${bad.length}, errors ${errors.length}`, bad.length ? JSON.stringify(bad.slice(0, 3)) : '');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
