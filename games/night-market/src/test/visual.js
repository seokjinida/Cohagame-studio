// Drawn-board test (real browser): whole runs played by touch with varied tap timing — very fast play, taps during the
// animations, slow play — checking that whenever input is open (no animation, no card, the board waiting for a spin or a
// swap) every occupied cell is drawn with the sim's ingredient or dish, at full size, full opacity and in its own cell.
// It reads what the last frame actually drew (__qa.drawn()), not the tween state. A cell tapped in the last 0.12 s is drawn
// 10% bigger on purpose (touch feedback), and a cell that refused a swap shakes sideways for 0.35 s; those are the only allowed differences.
// Usage: LIBS=... node test/visual.js [profiles=fast,during,slow]
const H = require('./harness');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PROFILES = {   // speed: animation time scale; wait: ms before each decision; during: chance per poll to tap the board or the button mid-animation
  fast:   { seed: 3,  speed: 1, wait: [0, 0],    during: 0.35 },
  during: { seed: 8,  speed: 1, wait: [0, 250],  during: 0.6 },
  slow:   { seed: 11, speed: 2, wait: [300, 700], during: 0.05 },
  turbo:  { seed: 21, speed: 4, wait: [0, 0],    during: 0.5 },
};
const which = (process.argv[2] || 'fast,during,slow,turbo').split(',');
let fails = 0; const check = (ok, name, d) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${d ? ' — ' + d : ''}`); };
(async () => {
  const browser = await H.launch();
  for (const name of which) {
    const P = PROFILES[name]; let rnd = P.seed * 7 + 1; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
    const { page, errors, context } = await H.open({ browser, viewport: { width: 360, height: 640 } });
    await page.evaluate(([s, sp]) => { __qa.reset(s, null, { noTips: false }); __qa.st.noFail = true; __qa.speed(sp); }, [P.seed, P.speed]);
    const tapXY = (x, y) => H.tap(page, x, y, 16);
    const tapSel = async sel => { const r = await page.evaluate(s => { const e = document.querySelector(s); if (!e || e.offsetParent === null) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel); if (r) await tapXY(r.x, r.y); return !!r; };
    const cells = await page.evaluate(() => __qa.ui().cells), spin = await page.evaluate(() => __qa.ui().spin);
    const decide = what => page.evaluate(([w, seed]) => { const S = __qa.sim, bot = window.__vbot || (window.__vbot = S.makeBot('smart', seed)); return bot[w](JSON.parse(JSON.stringify(__qa.st))); }, [what, P.seed]);
    let checks = 0, bad = 0, during = 0, first = '', guard = 0;
    const inspect = async () => {
      const r = await page.evaluate(() => {
        const st = __qa.st, d = __qa.drawn(), u = __qa.ui(), out = [];
        if (!__qa.idle() || u.modal || u.sheet || (st.phase !== 'ready' && st.phase !== 'tool')) return null;
        for (let i = 0; i < 20; i++) { const s = st.board[i], x = d[i];
          if (!s) { if (x) out.push(`${i}: drawn ${x.s} on an empty cell`); continue; }
          if (!x) { out.push(`${i}: ${s} not drawn`); continue; }
          if (x.s !== s || (!x.tapped && (Math.abs(x.size - x.full) > 0.5 || Math.abs(x.x - x.cx) > 1)) || (x.tapped && Math.abs(x.size - x.full) > 0.5 && Math.abs(x.size - x.full * 1.1) > 0.5) || x.a < 0.999 || Math.abs(x.y - x.cy) > 1) out.push(`${i}: sim ${s}, drawn ${x.s} size ${x.size.toFixed(1)}/${x.full.toFixed(1)} alpha ${x.a.toFixed(2)} at ${(x.x - x.cx).toFixed(1)},${(x.y - x.cy).toFixed(1)}`);
        }
        return { out, phase: st.phase, eve: st.eve, spin: st.spinNo };
      });
      if (!r) return; checks++; if (r.out.length) { bad++; if (!first) first = `evening ${r.eve + 1} spin ${r.spin} (${r.phase}): ${r.out.join('; ')}`; }
    };
    while (guard++ < 900) {
      // wait for input, tapping the board and the button now and then while the animation plays
      for (let k = 0; k < 600 && !(await page.evaluate(() => __qa.idle())); k++) {
        if (R() < P.during) { during++; if (R() < 0.7) { const c = cells[(R() * 20) | 0]; await tapXY(c.cx, c.cy); } else await tapXY(spin.cx, spin.cy); }
        await sleep(15);
      }
      await sleep(30); await inspect();
      const s = await page.evaluate(() => ({ phase: __qa.st.phase, modal: __qa.ui().modal, sheet: __qa.ui().sheet }));
      if (s.phase === 'won' || s.phase === 'over') break;
      const w = P.wait[0] + R() * (P.wait[1] - P.wait[0]); if (w) await sleep(w);
      if (s.phase === 'ready' && !s.modal) await tapXY(spin.cx, spin.cy);
      else if (s.phase === 'tool' && !s.modal) {
        const a = await decide('tool');
        if (a && a.t === 'swap') { await tapXY(cells[a.a].cx, cells[a.a].cy); if (R() < 0.5) await sleep(R() * 150); await tapXY(cells[a.b].cx, cells[a.b].cy); }
        else if (a && a.t === 'respin') { await tapSel('.tool[data-t="respin"]'); await tapXY(cells[a.col].cx, cells[a.col].cy); }
        else await tapXY(spin.cx, spin.cy);
        await inspect();   // right after the touch: if nothing started (no animation), the board must still be whole
      } else if (s.phase === 'pick') { await sleep(320); const p = await decide('pick'); if (!p || R() < 0.2) await tapSel('#bSkip'); else await tapSel(`#cards .card[data-i="${p[0]}"]`); }
      else if (s.phase === 'result') { await sleep(320); await tapSel('#modal [data-act="next"]'); }
      else if (s.phase === 'shop') { await sleep(380); if (await page.evaluate(() => __qa.st.shopOffers.length && !Object.keys(__qa.st.bought).length)) { await tapSel('#modal [data-buy="0"]'); await sleep(150); } await tapSel('#modal [data-act="start"]'); }
      else if (s.phase === 'intro') { await sleep(380); await tapSel('#modal [data-act="open"]'); }
      else await sleep(50);
    }
    const end = await page.evaluate(() => ({ phase: __qa.st.phase, eves: __qa.st.log.eve.length }));
    console.log(`${name}: seed ${P.seed}, x${P.speed}, ${end.eves} evenings to ${end.phase}, ${checks} input-open checks, ${during} taps during animations`);
    check(end.phase === 'won' || end.phase === 'over', `[${name}] the run reaches its end`, end.phase);
    check(checks >= 40 && bad === 0, `[${name}] every occupied cell drawn at full size and opacity whenever input is open`, bad ? `${bad}/${checks} bad; first: ${first}` : `${checks} checks`);
    check(errors.length === 0, `[${name}] no console errors`, errors.slice(0, 3).join(' | '));
    await context.close();
  }
  await browser.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
