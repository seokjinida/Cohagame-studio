// QA: structural self-stability (all bodies forced awake at start, no shot) + resting penetration after a shot.
const { open } = require('./h.js');
const fs = require('fs');
const SOL = JSON.parse(fs.readFileSync(require('path').resolve(__dirname, '../../src/test/solutions.json'), 'utf8'));
(async () => {
  const { browser, page } = await open({ instrument: true }); page.setDefaultTimeout(0);
  const res = await page.evaluate((SOL) => {
    const T = __tt, W = () => globalThis.__qaWorld;
    const dyn = () => W().bodies.filter(b => b.type === 1);
    function pen() { let m = 0; for (const c of W().contacts) { const xi = c.bi.position.vadd(c.ri), xj = c.bj.position.vadd(c.rj); const d = xj.vsub(xi).dot(c.ni); if (-d > m) m = -d; } return +m.toFixed(3); }
    const out = {};
    for (let L = 1; L <= __tt.LEVELS.length; L++) {
      T.load(L); T.hold(true);
      const s0 = dyn().map(b => ({ b, p: b.position.clone(), k: b.ud.kind + ':' + (b.ud.m || '') }));
      for (const s of s0) s.b.wakeUp();
      T.simulate(10);
      let maxD = 0, who = ''; for (const s of s0) { const d = s.b.position.distanceTo(s.p); if (d > maxD) { maxD = d; who = s.k; } }
      const st = T.state();
      const restPen0 = pen();
      // resting penetration + residual jitter after the recorded first shot
      T.load(L); T.hold(true); const sh = SOL[L][0]; T.fire(sh[0], sh[1], sh[2]); T.simulate(10);
      // keep stepping 2s more: count bodies that are awake and moving slowly (jitter)
      let jitter = 0; for (let k = 0; k < 120; k++) { T.simulate(1 / 60); }
      for (const b of dyn()) if (b.sleepState !== 2) jitter++;
      out[L] = { forcedAwake: { maxDisp: +maxD.toFixed(3), who, robotsDefeated: st.robots.filter(r => r.defeated).length, robotsWoke: st.robots.filter(r => r.state !== 'sleep').length }, restPenIdle: restPen0, restPenAfterShot: pen(), awakeAfter12s: jitter + '/' + dyn().length };
    }
    return out;
  }, SOL);
  for (const L in res) console.log(L, JSON.stringify(res[L]));
  fs.writeFileSync('/tmp/claude-0/s/179477471352/scratchpad/phys2.json', JSON.stringify(res, null, 1));
  await browser.close();
})();
