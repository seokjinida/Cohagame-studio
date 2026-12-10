// QA robustness + shortcut measurement for the 13-level rework (commit 227ec69). Independent of src/test/robust.js.
// Usage: LIBS=... [UPG='{"powder":2,"spare":2,"scope":2}'] [POL=direct,dbest,mid,rand,expert] node robust3.js <levels> <trials> <out.json>
// Jitter: each shot gets uniform yaw ±JY° (default 1.5), power ±JP (default 0.05), then snapped to integer-px drag values (yaw 0.25°, power 1/150).
// Policies (all jittered):
//  direct: every shot aims at the first remaining robot with the auto-selected ammo (power whose preview landing is closest).
//  dbest:  like direct, but always the strongest ammo left (fire > steel > wood > spare).
//  mid:    "spam the strongest ball at the middle": aims at the centroid of remaining robots + alive blocks, strongest ammo.
//  rand:   uniformly random yaw (±25°) and power (0..1), auto-selected ammo (luck baseline).
//  expert: recorded 3-star solution (src/test/solutions.json); leftover ammo → coarse grid replan on the real state
//          (yaw −24..24 step 4°, power 0..1 step 0.125, every ammo type), then jittered.
// Stars: 3★ if shots (spare not counted, as in the game) ≤ s3.
const { open } = require('./h.js');
const fs = require('fs');
const SOL = JSON.parse(fs.readFileSync(require('path').resolve(__dirname, '../../src/test/solutions.json'), 'utf8'));
const levels = (process.argv[2] || '1').split(',').map(Number);
const N = +(process.argv[3] || 40);
const OUT = process.argv[4] || '/tmp/claude-0/s/179477471352/scratchpad/robust3.json';
const UPG = JSON.parse(process.env.UPG || '{}');
const POLS = (process.env.POL || 'direct,dbest,mid,rand,expert').split(',');
const JY = +(process.env.JY || 1.5), JP = +(process.env.JP || 0.05); // hand-error half-widths (novice model uses 3 / 0.10)
(async () => {
  const { browser, page, errors } = await open(); page.setDefaultTimeout(0);
  for (const L of levels) {
    const t0 = Date.now();
    const res = await page.evaluate(([L, sol, N, pols, upg, JY, JP]) => {
      const T = __tt; for (const k of ['scope', 'powder', 'spare']) T.save.upgrades[k] = upg[k] | 0;
      const lv = T.LEVELS[L - 1], s3 = lv.s[0], s2 = lv.s[1];
      let seed = 777 + L * 31; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const C = T.CFG;
      const snap = (y, p) => [Math.max(-C.yawMax, Math.min(C.yawMax, Math.round(y / C.yawSens) * C.yawSens)), Math.min(1, Math.max(0, Math.round(p * C.dragFull) / C.dragFull))];
      const jit = (s) => { const q = snap(s[0] + (rnd() * 2 - 1) * JY, s[1] + (rnd() * 2 - 1) * JP); return [q[0], q[1], s[2]]; };
      const totalAmmo = () => Object.values(T.state().ammo).reduce((x, y) => x + y, 0);
      const types = () => { const a = T.state().ammo; return Object.keys(a).filter(k => a[k] > 0); };
      const strongest = () => { const a = T.state().ammo; return ['fire', 'steel', 'wood', 'spare'].find(k => a[k] > 0); };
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
      function aimAtPoint(rp) {
        const m = T.muzzle(); const yaw = Math.atan2(rp[0] - m.x, m.z - rp[2]) * 180 / Math.PI; let best = null;
        for (let p = 0; p <= 1.0001; p += 0.02) {
          const pv = T.preview(yaw, p); const q = pv.hit; let d;
          if (!q) { const v = T.shotVel(yaw, p); d = 1e9; for (let t = 0; t < 3; t += 0.01) { const x = m.x + v.x * t, y = m.y + v.y * t + 0.5 * C.gravity * t * t, z = m.z + v.z * t; d = Math.min(d, Math.hypot(x - rp[0], y - rp[1], z - rp[2])); } }
          else d = Math.hypot(q.x - rp[0], q.y - rp[1], q.z - rp[2]);
          if (!best || d < best.d) best = { d, p };
        }
        return [yaw, best.p];
      }
      function intentFor(pol, fired) {
        const st = T.state();
        if (pol === 'rand') return [(rnd() * 2 - 1) * 25, rnd(), st.sel];
        if (pol === 'mid') {
          const pts = st.robots.filter(r => !r.defeated).map(r => r.p).concat(T.blocksInfo().filter(b => !b.dead).map(b => b.p));
          const c = [0, 1, 2].map(i => pts.reduce((a, p) => a + p[i], 0) / pts.length);
          const a = aimAtPoint(c); return [a[0], a[1], strongest()];
        }
        const r = st.robots.find(r => !r.defeated); if (!r) return null;
        const a = aimAtPoint(r.p); return [a[0], a[1], pol === 'dbest' ? strongest() : st.sel];
      }
      function trial(pol) {
        T.load(L); T.hold(true); const fired = []; let st = T.state();
        while (!st.won && totalAmmo() > 0) {
          let intent;
          if (pol === 'expert') { if (fired.length < sol.length) intent = sol[fired.length].slice(); else { intent = replan(fired); replay(fired); } }
          else intent = intentFor(pol, fired);
          if (!intent) break;
          if (!T.state().ammo[intent[2]]) intent[2] = types()[0];
          const s = jit(intent); fired.push(s);
          st = fireSim(s, totalAmmo() === 1); if (!st) break;
        }
        if (!st.won) st = T.simulate(3);
        return { won: st.won, shots: st.shots, fired: fired.length, left: st.robots.filter(r => !r.defeated).length };
      }
      const out = { L, s3, s2, ammo: lv.ammo, upg, JY, JP };
      out.solExact = replay(sol).won;
      for (const pol of pols) {
        let win = 0, w3 = 0, w2 = 0; const shots = [], left = [], fired = [];
        for (let k = 0; k < N; k++) { const r = trial(pol); fired.push(r.fired); if (r.won) { win++; shots.push(r.shots); if (r.shots <= s3) w3++; if (r.shots <= s2) w2++; } else left.push(r.left); }
        out[pol] = { n: N, win, w3, w2, shots, fired, leftWhenLost: left };
      }
      return out;
    }, [L, SOL[L], N, POLS, UPG, JY, JP]);
    res.secs = Math.round((Date.now() - t0) / 1000);
    const cur = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
    cur[L] = res; fs.writeFileSync(OUT, JSON.stringify(cur, null, 1));
    console.log(L, JSON.stringify({ solExact: res.solExact, pols: Object.fromEntries(POLS.map(k => [k, [res[k].win, res[k].w3, res[k].n]])), secs: res.secs }));
  }
  if (errors.length) console.log('errors', errors.slice(0, 5));
  await browser.close();
})();
