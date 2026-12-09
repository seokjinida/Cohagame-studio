// QA physics sanity: idle stability, penetration, sleep, robot walk behaviour, game-time durations.
// Usage: LIBS=... node phys.js <outJson>
const { open } = require('./h.js');
const fs = require('fs');
const SOL = JSON.parse(fs.readFileSync(require('path').resolve(__dirname, '../../src/test/solutions.json'), 'utf8'));
(async () => {
  const { browser, page, errors } = await open({ instrument: true }); page.setDefaultTimeout(0);
  const res = await page.evaluate((SOL) => {
    const T = __tt, W = () => globalThis.__qaWorld, DYN = 1;
    const dyn = () => W().bodies.filter(b => b.type === DYN);
    const snap = () => dyn().map(b => ({ b, p: b.position.clone(), kind: b.ud && b.ud.kind }));
    function maxPen() { let m = 0, who = null; for (const c of W().contacts) { const xi = c.bi.position.vadd(c.ri), xj = c.bj.position.vadd(c.rj); const d = xj.vsub(xi).dot(c.ni); if (-d > m) { m = -d; who = [c.bi.ud && (c.bi.ud.kind + ':' + (c.bi.ud.m || '')), c.bj.ud ? (c.bj.ud.kind + ':' + (c.bj.ud.m || '')) : 'static']; } } return { m: +m.toFixed(3), who }; }
    const out = {};
    for (let L = 1; L <= 15; L++) {
      const o = {};
      // 1. idle from a real start (no stabilisation skip): 12 s, no input
      T.load(L, false); T.hold(true);
      const s0 = snap(); let pen = { m: 0 };
      for (let k = 0; k < 12 * 60; k++) { T.simulate(1 / 60); const p = maxPen(); if (p.m > pen.m) pen = p; }
      let maxD = 0, maxDk = null; for (const s of s0) { const d = s.b.position.distanceTo(s.p); if (d > maxD) { maxD = d; maxDk = s.kind; } }
      const st = T.state();
      o.idle = { maxDisp: +maxD.toFixed(3), maxDispKind: maxDk, maxPen: pen, robotsAwake: st.robots.filter(r => r.state !== 'sleep').length, defeated: st.robots.filter(r => r.defeated).length, sleeping: st.sleeping + '/' + st.dyn, phase: st.phase };
      // 2. after the recorded first shot: penetration during collapse and sleep after 10s
      T.load(L); T.hold(true); const sh = SOL[L][0]; T.fire(sh[0], sh[1], sh[2]);
      let pen2 = { m: 0 }, peakV = 0;
      for (let k = 0; k < 10 * 60; k++) { T.simulate(1 / 60); const p = maxPen(); if (p.m > pen2.m) pen2 = p; for (const b of dyn()) if (b.ud && b.ud.kind !== 'ball') peakV = Math.max(peakV, b.velocity.length()); }
      const st2 = T.state();
      const awakeSlow = dyn().filter(b => b.sleepState !== 2 && b.velocity.length() < 0.15).length;
      o.shot = { maxPen: pen2, peakBodySpeed: +peakV.toFixed(1), sleeping: st2.sleeping + '/' + st2.dyn, awakeButSlow: awakeSlow };
      // 3. each robot woken alone at start: where does it end up?
      o.wake = [];
      const n = T.LEVELS[L - 1].e.filter(e => e.t === 'R').length;
      for (let i = 0; i < n; i++) {
        T.load(L); T.hold(true); const p0 = T.robot(i).p; T.wake(i);
        let minUp = 1; for (let k = 0; k < 6 * 60; k++) { T.simulate(1 / 60); }
        const r = T.state().robots[i];
        o.wake.push({ i, f: T.LEVELS[L - 1].e.filter(e => e.t === 'R')[i].f, from: p0.map(v => +v.toFixed(2)), to: r.p, defeated: r.defeated, upright: r.upright, state: r.state });
      }
      // 4. game time from recorded winning sequence's last shot to result panel
      T.load(L); T.hold(true); const seq = SOL[L]; let tLast = 0;
      for (let i = 0; i < seq.length; i++) { T.fire(seq[i][0], seq[i][1], seq[i][2]); tLast = T.state().t; if (i < seq.length - 1) T.simulate(7); }
      const t0 = T.state().t; const st4 = T.simulate(20); o.lastShotToResult = st4.resultShown ? +(st4.t - t0).toFixed(2) : null;
      out[L] = o;
    }
    return out;
  }, SOL);
  fs.writeFileSync(process.argv[2] || '/tmp/claude-0/s/179477471352/scratchpad/phys.json', JSON.stringify(res, null, 1));
  for (const L in res) { const o = res[L]; console.log(L, JSON.stringify(o.idle), JSON.stringify(o.shot), 'toResult', o.lastShotToResult); for (const w of o.wake) console.log('   wake', JSON.stringify(w)); }
  if (errors.length) console.log(errors.slice(0, 5));
  await browser.close();
})();
