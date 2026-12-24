// QA (d228c76): first-evening coaches vs cell tips. A fresh run with no tips seen; on each tool phase where a coach is up, tap every
// cell (an info tap or a select/deselect) and check the cell tip against the coach. Usage: LIBS=... node coach9.js <w> <h> <seed>
const H = require('../../src/test/harness'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const [W, Hh, SEED] = [+process.argv[2] || 390, +process.argv[3] || 844, +process.argv[4] || 1];
const ov = (a, b) => a && b && a.w > 0 && b.w > 0 && a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
(async () => {
  const { page, browser, errors } = await H.open({ viewport: { width: W, height: Hh } });
  await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForFunction(() => window.__nmReady === true);
  const idle = async () => { for (let k = 0; k < 1500 && !(await page.evaluate(() => __qa.idle())); k++) await sleep(15); };
  const clickSel = async s => { const r = await page.evaluate(s => { const e = document.querySelector(s); if (!e || e.offsetParent === null) return null; e.scrollIntoView({ block: 'nearest' }); document.getElementById('frame').scrollTop = 0; const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, s); if (r) await H.tap(page, r[0], r[1], 20); return !!r; };
  await clickSel('#bNew'); await sleep(800);
  let checked = 0, coachTool = 0; const bad = [], coaches = new Set();
  for (let step = 0; step < 40; step++) {
    const s = await page.evaluate(() => ({ ph: __qa.st.phase, eve: __qa.st.eve, modal: __qa.ui().modal, sheet: __qa.ui().sheet }));
    if (s.eve > 1 || s.ph === 'won' || s.ph === 'over') break;
    if (s.modal) { if (!(await clickSel('#modal [data-act="start"]')) && !(await clickSel('#modal [data-act="next"]')) && !(await clickSel('#modal button'))) break; await sleep(700); await idle(); continue; }
    if (s.ph === 'pick') { await sleep(500); await clickSel('#bSkip'); await idle(); continue; }
    const u = await page.evaluate(() => __qa.ui());
    if (s.ph === 'tool') {
      const coach = await page.evaluate(() => { const e = document.getElementById('coach'); if (e.classList.contains('hidden')) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, t: e.textContent }; });
      if (coach) { coachTool++; coaches.add(coach.t.slice(0, 30));
        for (let i = 0; i < 20; i++) { const c0 = await page.evaluate(() => { const e = document.getElementById('coach'); if (e.classList.contains('hidden')) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, t: e.textContent }; }); if (!c0) break;
          await H.tap(page, u.cells[i].cx, u.cells[i].cy, 15); await sleep(150);
          const r = await page.evaluate(() => { const t = document.getElementById('tip'), e = document.getElementById('coach'); const R = x => { const b = x.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; }; return { tip: t.classList.contains('hidden') ? null : Object.assign(R(t), { t: t.textContent }), coach: e.classList.contains('hidden') ? null : Object.assign(R(e), { t: e.textContent }), sel: __qa.ui().sel, busy: __qa.ui().busy }; });
          if (r.tip && r.coach) { checked++; if (ov(r.tip, r.coach)) { bad.push({ eve: s.eve, i, tip: r.tip.t, coach: r.coach.t.slice(0, 40), tr: [r.tip.x, r.tip.y, r.tip.w, r.tip.h].map(Math.round), cr: [r.coach.x, r.coach.y, r.coach.w, r.coach.h].map(Math.round) }); if (bad.length === 1) await page.screenshot({ path: `/tmp/claude-0/s/179477471352/scratchpad/r9/coach9-${W}.png` }); } }
          if (r.busy) await idle(); if (r.sel >= 0) { await H.tap(page, u.cells[r.sel].cx, u.cells[r.sel].cy, 15); await sleep(120); await idle(); }
        }
      }
      await H.tap(page, u.spin.cx, u.spin.cy, 15); await idle(); continue;
    }
    if (s.ph === 'ready') { await H.tap(page, u.spin.cx, u.spin.cy, 15); await idle(); continue; }
    await sleep(300);
  }
  console.log(`[${W}x${Hh}] first evenings: tool phases with a coach ${coachTool}, tips checked with a coach up ${checked}, tip over coach ${bad.length}, coaches ${[...coaches].join(' | ')}, errors ${errors.length}`, JSON.stringify(bad.slice(0, 3)));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
