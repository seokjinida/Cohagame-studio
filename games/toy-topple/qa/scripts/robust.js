// Human-imprecision robustness per level (QA). Deterministic physics replay via window.__tt.
// Usage: LIBS=... node robust.js <levels e.g. 1,2,3> <trials> <outJson>
// Jitter model: each shot's intended aim gets uniform yaw ±1.5° and power ±0.05 (=±7.5px drag) noise, then is snapped to
// what an integer-px touch drag can produce (yaw step CFG.yawSens=0.25°, power step 1/CFG.dragFull=1/150) — re-verification 2.
// solutions.json: { "<level>": [[yawDeg, power01, ammoType], ...] } (values already on the integer-px grid since 5e27297).
// box: like direct, but aims at the most central remaining red fire box while one exists (L12, L13, L15).
// Policies:
//  expert: recorded 3-star solution (src/test/solutions.json) jittered; leftover ammo → replan (coarse grid search on the
//          actual state: yaw −24..24 step 4°, power 0..1 step 0.125, every ammo type) then jittered.
//  hybrid: recorded solution jittered; leftover ammo → direct aim tried with every ammo type, best kept (used for L15, where expert replan is too slow).
//  direct: every shot aims straight at the first remaining robot (yaw toward it, power whose preview landing point is
//          closest to the robot centre), jittered. Models a player who just shoots at the target.
// Also a first-shot aim map (yaw −24..24 step 1°, power 0..1 step 0.05): #cells that clear / defeat ≥1 robot.
const { open } = require('./h.js');
const fs = require('fs');
const SOL = JSON.parse(fs.readFileSync(require('path').resolve(__dirname, '../../src/test/solutions.json'), 'utf8'));
const levels = (process.argv[2] || '1').split(',').map(Number);
const N = +(process.argv[3] || 30);
const OUT = process.argv[4] || '/tmp/claude-0/s/179477471352/scratchpad/robust.json';
(async () => {
  const { browser, page, errors } = await open(); page.setDefaultTimeout(0);
  const results = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
  for (const L of levels) {
    const t0 = Date.now();
    const res = await page.evaluate(([L, sol, N, pols, doMap]) => {
      const T = __tt; T.save.upgrades.scope = T.save.upgrades.powder = T.save.upgrades.spare = 0;
      const lv = T.LEVELS[L - 1], s3 = lv.s[0], s2 = lv.s[1];
      let seed = 12345 + L; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const C = T.CFG;
      const snap = (y, p) => [Math.max(-C.yawMax, Math.min(C.yawMax, Math.round(y / C.yawSens) * C.yawSens)), Math.min(1, Math.max(0, Math.round(p * C.dragFull) / C.dragFull))];
      const jit = (s) => { const q = snap(s[0] + (rnd() * 2 - 1) * 1.5, s[1] + (rnd() * 2 - 1) * 0.05); return [q[0], q[1], s[2]]; };
      const totalAmmo = () => { const a = T.state().ammo; return Object.values(a).reduce((x, y) => x + y, 0); };
      const types = () => { const a = T.state().ammo; return Object.keys(a).filter(k => a[k] > 0); };
      function fireSim(s, last) { if (!T.fire(s[0], s[1], s[2])) return null; return T.simulate(last ? 11 : 7); }
      function replay(seq) { T.load(L); T.hold(true); let st = T.state(); for (let i = 0; i < seq.length; i++) { st = fireSim(seq[i], totalAmmo() === 1); if (st.won) break; } return st; }
      function score(st) { return (st.won ? 100 : 0) + st.robots.filter(r => r.defeated).length * 10 + (st.blocks - st.blocksAlive) * 0.1; }
      function replan(prefix) {
        replay(prefix); const tys = types(); let best = null;
        for (const t of tys) for (let y = -24; y <= 24; y += 4) for (let p = 0; p <= 1.0001; p += 0.125) {
          const st = replay([...prefix, [y, p, t]]); const sc = score(st);
          if (!best || sc > best.sc) best = { sc, s: [y, +p.toFixed(3), t] };
        }
        return best.s;
      }
      function directAim(box) {
        const st = T.state();
        if (box) { const bx = T.fireBoxPos().sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))[0]; if (bx) { const r = aimAtPoint(bx); return [r[0], r[1], st.sel]; } }
        const i = st.robots.findIndex(r => !r.defeated); if (i < 0) return null;
        const r = aimAtPoint(st.robots[i].p); return [r[0], r[1], st.sel];
      }
      function aimAtPoint(rp) {
        const m = T.muzzle();
        const yaw = Math.atan2(rp[0] - m.x, m.z - rp[2]) * 180 / Math.PI;
        let best = null;
        for (let p = 0; p <= 1.0001; p += 0.02) {
          const pv = T.preview(yaw, p); let q = pv.hit;
          if (!q) { // beyond preview: analytic closest approach
            const v = T.shotVel(yaw, p); let dmin = 1e9;
            for (let t = 0; t < 3; t += 0.01) { const x = m.x + v.x * t, y = m.y + v.y * t + 0.5 * C.gravity * t * t, z = m.z + v.z * t; const d = Math.hypot(x - rp[0], y - rp[1], z - rp[2]); if (d < dmin) dmin = d; }
            if (!best || dmin < best.d) best = { d: dmin, p }; continue;
          }
          const d = Math.hypot(q.x - rp[0], q.y - rp[1], q.z - rp[2]);
          if (!best || d < best.d) best = { d, p };
        }
        return [yaw, best.p];
      }
      function trial(policy) {
        T.load(L); T.hold(true); const fired = []; let st = T.state();
        while (!st.won && totalAmmo() > 0) {
          let intent;
          if (policy === 'expert') { intent = fired.length < sol.length ? sol[fired.length] : replan(fired); if (fired.length >= sol.length) replay(fired); }
          else if (policy === 'hybrid') { // solution shots, then for leftovers: direct aim with each ammo type, keep the best (evaluated on the real state)
            if (fired.length < sol.length) intent = sol[fired.length];
            else { let best = null; for (const t of types()) { replay(fired); const a = directAim(); if (!a) continue; a[2] = t; const st2 = replay([...fired, a]); const sc = score(st2); if (!best || sc > best.sc) best = { sc, a }; } intent = best && best.a; replay(fired); }
          }
          else intent = directAim(policy === 'box');
          if (!intent) break;
          if (!T.state().ammo[intent[2]]) intent[2] = types()[0];
          const s = jit(intent); fired.push(s);
          st = fireSim(s, totalAmmo() === 1); if (!st) break;
        }
        if (!st.won) st = T.simulate(3);
        return { won: st.won, shots: st.shots, left: st.robots.filter(r => !r.defeated).length };
      }
      const out = { L, s3, s2, ammo: lv.ammo, sol };
      // exact solution check
      out.solExact = replay(sol).won;
      // aim map (skip with MAP=0)
      if (doMap) {
      let mapWin = 0, mapAny = 0, cells = 0;
      const tys0 = [...new Set(lv.ammo.map(a => a[0]))];
      for (const t of tys0) for (let y = -24; y <= 24; y += 1) for (let p = 0; p <= 1.0001; p += 0.05) {
        T.load(L); T.hold(true); T.fire(y, p, t); const st = T.simulate(lv.s[0] === 1 || T.state().ammo && totalAmmo() === 0 ? 11 : 8); cells++;
        if (st.won) mapWin++; if (st.robots.some(r => r.defeated)) mapAny++;
      }
      out.map = { cells, win1: mapWin, anyDefeat: mapAny };
      }
      for (const pol of pols) {
        if (pol === 'box' && !lv.e.some(e => e.t === 'X')) continue;
        const n = N; let win = 0, w3 = 0, w2 = 0; const shots = [], left = [];
        for (let k = 0; k < n; k++) { const r = trial(pol); if (r.won) { win++; shots.push(r.shots); if (r.shots <= s3) w3++; if (r.shots <= s2) w2++; } else left.push(r.left); }
        out[pol] = { n, win, w3, w2, shots, leftWhenLost: left };
      }
      return out;
    }, [L, SOL[L], N, (process.env.POL || 'direct,expert').split(','), process.env.MAP === '1']);
    res.secs = Math.round((Date.now() - t0) / 1000);
    const cur = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
    cur[L] = res; fs.writeFileSync(OUT, JSON.stringify(cur, null, 1));
    console.log(L, JSON.stringify({ solExact: res.solExact, map: res.map, pols: Object.fromEntries(['direct', 'box', 'expert', 'hybrid'].filter(k => res[k]).map(k => [k, [res[k].win, res[k].w3, res[k].n]])), secs: res.secs }));
  }
  if (errors.length) console.log('errors', errors.slice(0, 5));
  await browser.close();
})();
