// QA re-verification 2: wind-up gyro behaviour (5e27297). Tracks every robot per physics step (1/60 s).
// Usage: LIBS=... node gyro.js <outJson>
// Per level:
//  idle  : real start (no stabilisation skip), 12 s without input → max displacement of any dynamic body, robots awake/defeated.
//  wake_i: robot i woken alone, 14 s → awake time, final state, max angular speed, max per-step move (teleport check),
//          peak height gain (flying), heading reversals while upright (jitter), yaw error to level facing at the end of walk.
//  tip_i : robot i laid on its side (__tt.tip), then woken → did it get up (upright) and walk, time to stand.
//  shots : recorded solution fired; robots tracked 12 s after each shot → same motion metrics, any robot still awake at end.
const { open } = require('./h.js');
const fs = require('fs');
const SOL = JSON.parse(fs.readFileSync(require('path').resolve(__dirname, '../../src/test/solutions.json'), 'utf8'));
const LV = (process.argv[3] || '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15').split(',').map(Number);
(async () => {
  const { browser, page, errors } = await open({ instrument: true }); page.setDefaultTimeout(0);
  const res = await page.evaluate(([SOL, LV]) => {
    const T = __tt, W = () => globalThis.__qaWorld;
    const robots = () => W().bodies.filter(b => b.ud && b.ud.yaw0 !== undefined);
    const dyn = () => W().bodies.filter(b => b.type === 1);
    const up = b => { const q = b.quaternion; return 1 - 2 * (q.x * q.x + q.z * q.z); };
    const head = b => { const q = b.quaternion; const fx = 2 * (q.x * q.z + q.w * q.y), fz = 1 - 2 * (q.x * q.x + q.y * q.y); return Math.atan2(fx, fz); };
    const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
    function track(sec, idx) { // idx: robot indices to track (all if null)
      const rb = robots(); const ids = idx || rb.map((_, i) => i);
      const m = ids.map(i => ({ i, awake: 0, maxW: 0, maxStep: 0, maxStepAt: null, y0: rb[i].position.y, peakRise: 0, rev: 0, lastWy: 0, standT: null, walkDist: 0, p0: rb[i].position.clone(), awakeEnd: null }));
      const prev = ids.map(i => rb[i].position.clone());
      for (let k = 0; k < sec * 60; k++) {
        T.simulate(1 / 60);
        ids.forEach((i, j) => {
          const b = rb[i], r = b.ud, o = m[j];
          if (r.defeated || r.removed) return;
          const st = r.state, awake = st === 'surprise' || st === 'walk';
          const d = b.position.distanceTo(prev[j]); prev[j].copy(b.position);
          if (d > o.maxStep) { o.maxStep = d; o.maxStepAt = +(k / 60).toFixed(2); }
          if (awake) {
            o.awake += 1 / 60; o.awakeEnd = +(k / 60).toFixed(2);
            o.maxW = Math.max(o.maxW, b.angularVelocity.length());
            o.peakRise = Math.max(o.peakRise, b.position.y - o.y0);
            if (up(b) > 0.95) { const wy = b.angularVelocity.y; if (Math.abs(wy) > 0.3 && Math.sign(wy) !== Math.sign(o.lastWy) && o.lastWy !== 0) o.rev++; if (Math.abs(wy) > 0.3) o.lastWy = wy; if (o.standT === null) o.standT = +(k / 60).toFixed(2); }
          }
        });
      }
      return m.map((o, j) => { const b = rb[ids[j]], r = b.ud; return { i: o.i, awakeS: +o.awake.toFixed(2), lastAwakeAt: o.awakeEnd, state: r.state, defeated: !!r.defeated, upright: up(b) > 0.8, maxW: +o.maxW.toFixed(2), maxStep: +o.maxStep.toFixed(3), maxStepAt: o.maxStepAt, peakRise: +o.peakRise.toFixed(2), headRev: o.rev, standT: o.standT, yawErrDeg: r.defeated ? null : +(wrap(head(b) - r.yaw0) * 180 / Math.PI).toFixed(1), moved: +b.position.distanceTo(o.p0).toFixed(2) }; });
    }
    const out = {};
    for (const L of LV) {
      const o = {}; const n = T.LEVELS[L - 1].e.filter(e => e.t === 'R').length;
      T.load(L, false); T.hold(true);
      const s0 = dyn().map(b => b.position.clone()); const bs = dyn();
      T.simulate(12);
      let maxD = 0; bs.forEach((b, i) => { maxD = Math.max(maxD, b.position.distanceTo(s0[i])); });
      const st = T.state(); o.idle = { maxDisp: +maxD.toFixed(3), awake: st.robots.filter(r => r.state !== 'sleep').length, defeated: st.robots.filter(r => r.defeated).length, phase: st.phase };
      o.wake = []; o.tip = [];
      for (let i = 0; i < n; i++) { T.load(L); T.hold(true); T.wake(i); o.wake.push(track(14, [i])[0]); }
      for (let i = 0; i < n; i++) { T.load(L); T.hold(true); T.tip(i); T.simulate(1); T.wake(i); o.tip.push(track(14, [i])[0]); }
      T.load(L); T.hold(true); o.shots = [];
      for (const s of SOL[L]) { if (T.state().won) break; T.fire(s[0], s[1], s[2]); o.shots.push(track(12)); }
      o.wonAfterSol = T.state().won;
      out[L] = o;
    }
    return out;
  }, [SOL, LV]);
  fs.writeFileSync(process.argv[2] || '/tmp/claude-0/s/179477471352/scratchpad/gyro.json', JSON.stringify(res, null, 1));
  for (const L in res) {
    const o = res[L]; console.log(`L${L} idle ${JSON.stringify(o.idle)} solWon=${o.wonAfterSol}`);
    for (const w of o.wake) console.log('  wake', JSON.stringify(w));
    for (const w of o.tip) console.log('  tip ', JSON.stringify(w));
    o.shots.forEach((s, k) => console.log('  shot' + k, JSON.stringify(s.map(r => [r.i, r.awakeS, r.state, r.defeated ? 'D' : '', r.maxW, r.maxStep, r.peakRise, r.headRev]))));
  }
  if (errors.length) console.log('errors', errors.slice(0, 5));
  await browser.close();
})();
