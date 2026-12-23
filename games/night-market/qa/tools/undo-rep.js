// QA: ↶ chip taps by touch, many swaps (every neighbouring pair kind), checking the board and the swap count come back.
// Usage: LIBS=... node undo-rep.js <w> <h> <seed> <preset|fresh> <dir>
const H = require('../../src/test/harness'); const fs = require('fs');
const [W, Hh, SEED, PRE, DIR] = [+process.argv[2], +process.argv[3], +process.argv[4], process.argv[5], process.argv[6] || '/tmp/undo'];
fs.mkdirSync(DIR, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const { page, browser, errors } = await H.open({ viewport: { width: W, height: Hh } });
  await page.evaluate(([s, p]) => { if (p === 'fresh' || p === 'tips') { __qa.reset(s, null, { noTips: p !== 'tips' }); } else __qa.reset(s, p, { noTips: true }); __qa.st.noFail = true; __qa.speed(2); }, [SEED, PRE]);
  const idle = async () => { for (let k = 0; k < 800 && !(await page.evaluate(() => __qa.idle())); k++) await sleep(15); };
  let n = 0, bad = 0, rnd = SEED; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  for (let g = 0; g < 400; g++) {
    await idle(); const s = await page.evaluate(() => ({ ph: __qa.st.phase, modal: __qa.ui().modal, sheet: __qa.ui().sheet, board: __qa.st.board.slice(), sw: __qa.sim.swapsLeft(__qa.st), u: __qa.ui() }));
    if (s.ph === 'won' || s.ph === 'over' || g > 300) break;
    const tapSel = async q => { const r = await page.evaluate(q => { const e = document.querySelector(q); if (!e || e.offsetParent === null) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, q); if (r) await H.tap(page, r.x, r.y, 30); };
    if (s.ph === 'ready' && !s.modal) { await H.tap(page, s.u.spin.cx, s.u.spin.cy, 30); continue; }
    if (s.ph === 'tool' && !s.modal) {
      if (s.sw > 0) {
        const pairs = []; for (let i = 0; i < 20; i++) for (const j of [i + 1, i + 5]) if (j < 20 && (j !== i + 1 || i % 5 < 4) && s.board[i] && s.board[j] && s.board[i] !== s.board[j]) pairs.push([i, j]);
        for (let t = 0; t < 3 && pairs.length; t++) {
          const p = pairs[(R() * pairs.length) | 0]; const c = s.u.cells;
          await H.tap(page, c[p[0]].cx, c[p[0]].cy, 30); await sleep(80 + R() * 200); await H.tap(page, c[p[1]].cx, c[p[1]].cy, 30); await idle(); await sleep(R() * 700);
          const chip = await page.evaluate(() => __qa.undoChip()); const mid = await page.evaluate(() => ({ b: __qa.st.board.join(), coach: __qa.ui().coach, tip: __qa.ui().tip, sel: __qa.ui().sel, hint: !!__qa.hint() }));
          if (!chip) { bad++; console.log('no chip after swap', p); continue; }
          await H.tap(page, chip.x, chip.y, 30); await idle(); await sleep(100); n++;
          const a = await page.evaluate(() => ({ b: __qa.st.board.join(), sw: __qa.sim.swapsLeft(__qa.st), sel: __qa.ui().sel }));
          if (a.b !== s.board.join() || a.sw !== s.sw) { bad++; console.log('UNDO FAILED', JSON.stringify({ eve: await page.evaluate(() => __qa.st.eve), p, chip, swBefore: s.sw, swAfter: a.sw, selAfter: a.sel, mid: { coach: mid.coach, tip: mid.tip, sel: mid.sel, hint: mid.hint, swapped: mid.b !== s.board.join() } })); if (bad < 4) await page.screenshot({ path: `${DIR}/undo-fail-${W}-${bad}.png` }); await page.evaluate(() => { __qa.st.undo = []; }); break; }
        }
      }
      const u = await page.evaluate(() => __qa.ui()); await H.tap(page, u.spin.cx, u.spin.cy, 30); continue;
    }
    if (s.ph === 'pick') { await sleep(400); await tapSel('#bSkip'); continue; }
    if (s.ph === 'result') { await sleep(400); await tapSel('#modal [data-act="next"]'); continue; }
    if (s.ph === 'shop') { await sleep(400); await tapSel('#modal [data-buy="0"]'); await sleep(200); await tapSel('#modal [data-act="start"]'); continue; }
    if (s.ph === 'intro') { await sleep(400); await tapSel('#modal [data-act="open"]'); continue; }
    await sleep(50);
  }
  console.log(`${W}x${Hh} ${PRE} seed ${SEED}: chip undos ${n}, failures ${bad}, errors ${errors.length}`);
  await browser.close();
})();
