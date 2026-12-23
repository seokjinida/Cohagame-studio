// Real-touch play test: a whole run (six evenings or until the lanterns go out) played only with CDP touch events on a
// 390x844 phone. The smart bot only decides (which card, which clean-up, which tool move); every action is a tap on the
// screen. Animations run 4x faster to keep the test short. Checks: the run reaches its end screen, every action is saved
// (the saved run equals the live state after each tap), no console errors, every touch answered within 100 ms.
// Usage: LIBS=... node test/touch.js [seed=5] [screenshotDir]
const path = require('path');
const H = require('./harness');
const SEED = +(process.argv[2] || 5), OUT = process.argv[3] || null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const check = (ok, name, d) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${d ? ' — ' + d : ''}`); };
(async () => {
  const { page, errors, browser } = await H.open({ viewport: { width: 390, height: 844 } });
  const idle = async () => { for (let i = 0; i < 600; i++) { if (await page.evaluate(() => __qa.idle())) return; await sleep(25); } };
  async function tapEl(sel) { const r = await page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel); if (!r) throw new Error('no element ' + sel); await sleep(380); await H.tap(page, r.x, r.y, 30); await sleep(50); }
  async function tapCell(i) { const c = await page.evaluate(i => __qa.ui().cells[i], i); await H.tap(page, c.cx, c.cy, 30); await sleep(50); }
  const saved = () => page.evaluate(() => { const r = JSON.parse(localStorage.getItem('night-market') || '{}'); const run = (r.data || r).run; const s = __qa.st; return !!run && run.phase === s.phase && run.spinNo === s.spinNo && run.heart === s.heart && run.coins === s.coins && JSON.stringify(run.pool) === JSON.stringify(s.pool); });
  // the bot that decides, running on a copy of the live state inside the page
  const decide = (what) => page.evaluate(([w, seed]) => { const S = __qa.sim, bot = window.__bot || (window.__bot = S.makeBot('smart', seed)); const st = JSON.parse(JSON.stringify(__qa.st)); return bot[w](st); }, [what, SEED]);
  await page.evaluate(() => __qa.speed(4));
  const t0 = Date.now(); let actions = 0, unsaved = 0, guard = 0, swaps = 0, closeN = 0;
  await tapEl('#bNew'); await sleep(200);
  await page.evaluate(seed => { /* fixed seed for a reproducible run: replace the random new run by the seeded one */ __qa.reset(seed); }, SEED); await sleep(200);
  await tapEl('#modal [data-act="open"]'); actions++;
  while (guard++ < 400) {
    await idle(); const s = await page.evaluate(() => __qa.state());
    if (s.phase === 'won' || s.phase === 'over') break;
    if ((await page.evaluate(() => __qa.ui().modal)) === 'goal') { await tapEl(closeN++ % 2 ? '#modal [data-act="closeEve"]' : '#modal [data-act="more"]'); actions++; await idle(); if (!(await saved())) unsaved++; continue; }
    if (s.phase === 'ready') { await tapEl('#bSpin'); actions++; }
    else if (s.phase === 'tool') {
      const a = await decide('tool');
      if (a && a.t === 'swap') { await tapCell(a.a); await tapCell(a.b); swaps++; }
      else if (a && a.t === 'respin') { await tapEl('.tool[data-t="respin"]'); await tapCell(a.col); }
      else await tapEl('#bSpin');
      actions++;
    } else if (s.phase === 'pick') {
      for (let i = 0; i < 80 && !(await page.evaluate(() => __qa.ui().sheet)); i++) await sleep(25);
      const p = await decide('pick');
      if (!p) await tapEl('#bSkip');
      else { await tapEl(`#cards .card[data-i="${p[0]}"]`); if (s.offers[p[0]] && s.offers[p[0]].id === 'remove') { await sleep(100); await tapEl(`#basket .bk[data-ing="${p[1]}"]`); } }
      actions++;
    } else if (s.phase === 'result') {
      for (let i = 0; i < 80 && (await page.evaluate(() => __qa.ui().modal)) !== 'result'; i++) await sleep(25);
      if (OUT) await page.screenshot({ path: path.join(OUT, `touch-result-${s.eve + 1}.png`) });
      await tapEl('#modal [data-act="next"]'); actions++;
    } else if (s.phase === 'shop') {
      const k = await decide('trim');
      if (k && s.pool[k] > 1 && (await page.evaluate(() => __qa.st.trims)) > 0) await tapEl(`#modal [data-trim="${k}"]`);
      else { const b = await decide('shop'); if (b) { await tapEl(`#modal [data-buy="${b[0]}"]`); await tapEl(`#modal [data-buy="${b[0]}"]`); } else await tapEl('#modal [data-act="start"]'); if (b) { const still = await page.evaluate(i => !!__qa.st.bought[i], b[0]); if (!still) await tapEl('#modal [data-act="start"]'); } }
      actions++;
    } else if (s.phase === 'intro') { await tapEl('#modal [data-act="open"]'); actions++; }
    await idle();
    if (!(await saved())) unsaved++;
  }
  const s = await page.evaluate(() => __qa.state()), u = await page.evaluate(() => __qa.ui());
  if (OUT) await page.screenshot({ path: path.join(OUT, 'touch-end.png') });
  const feel = (await page.evaluate(() => __qa.feel())).filter(f => f.frame), slow = feel.filter(f => f.lat >= 100);
  console.log(`seed ${SEED}: ${s.phase}, evenings ${s.result ? s.result.eve + 1 : '?'}, lamps ${s.lamps}, served ${s.served}, left ${s.left}, ${actions} touch actions (${swaps} swaps) in ${((Date.now() - t0) / 1000).toFixed(0)} s (animations x4)`);
  check(s.phase === 'won' || s.phase === 'over', 'the run reaches its end by touch alone', s.phase);
  check(u.modal === 'end', 'end screen shown');
  check(unsaved === 0, 'every action saved (saved run equals live state)', `${unsaved} mismatches`);
  check(slow.length === 0, 'every touch answered within 100 ms', `${feel.length} touches, max ${Math.max(...feel.map(f => f.lat)).toFixed(1)} ms`);
  check(errors.length === 0, '0 console errors', errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
