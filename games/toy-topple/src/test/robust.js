// Human-imprecision robustness per level (same jitter model as QA's qa/scripts/robust.js, plus integer-px drags).
// Usage: LIBS=... node test/robust.js <levels e.g. 1,2,3> [trials=40] [outJson]
// Jitter: each shot's intended aim gets uniform yaw ±1.5° and power ±0.05, then is snapped to what an integer-px
// touch drag can produce (yaw step 0.25°, power step 1/150).
// Policies:
//  direct: aim straight at the first remaining robot (yaw toward it, power whose preview lands closest to it), with the
//          currently selected ammo. 'rdirect': same, but each shot targets a random remaining robot. 'box' variant: aim at the most central red fire box while one exists (fire-box levels).
//  expert: recorded 3-star solution (test/solutions.json) jittered; leftover ammo → coarse grid replan on the actual state.
const { open } = require('./harness');
const fs = require('fs'), path = require('path');
const SOL = JSON.parse(fs.readFileSync(path.join(__dirname, 'solutions.json'), 'utf8'));
const levels = (process.argv[2] || '1,2,3,4,5,6,7,8,9,10,11,12,13').split(',').map(Number);
const N = +(process.argv[3] || 40);
const OUT = process.argv[4];
const POLS = (process.env.POL || 'direct,expert').split(',');
const JY = +(process.env.JY || 1.5), JP = +(process.env.JP || 0.05);   // jitter (QA default ±1.5°, ±0.05)
const UPG = process.env.UPG ? JSON.parse(process.env.UPG) : null;   // e.g. UPG='{"spare":1}' to measure with an upgrade
(async () => {
  const { browser, page, errors } = await open(); page.setDefaultTimeout(0);
  for (const L of levels) {
    const t0 = Date.now();
    const res = await page.evaluate(([L, sol, N, pols, process_upg, JY, JP]) => {
      const T = __tt, C = T.CFG; T.save.upgrades.scope = T.save.upgrades.powder = T.save.upgrades.spare = 0; if (process_upg) Object.assign(T.save.upgrades, process_upg);
      const lv = T.LEVELS[L - 1], s3 = lv.s[0], s2 = lv.s[1];
      let seed = 777 + L; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const snap = (y, p) => [Math.max(-C.yawMax, Math.min(C.yawMax, Math.round(y / C.yawSens) * C.yawSens)), Math.min(1, Math.max(0, Math.round(p * C.dragFull) / C.dragFull))];
      const jit = s => { const q = snap(s[0] + (rnd() * 2 - 1) * JY, s[1] + (rnd() * 2 - 1) * JP); return [q[0], q[1], s[2]]; };
      const totalAmmo = () => Object.values(T.state().ammo).reduce((x, y) => x + y, 0);
      const types = () => { const a = T.state().ammo; return Object.keys(a).filter(k => a[k] > 0); };
      const fireSim = (s, last) => T.fire(s[0], s[1], s[2]) ? T.simulate(last ? 11 : 7) : null;
      function replay(seq) { T.load(L); T.hold(true); let st = T.state(); for (let i = 0; i < seq.length; i++) { st = fireSim(seq[i], totalAmmo() === 1); if (!st || st.won) break; } return st || T.state(); }
      const score = st => (st.won ? 100 : 0) + st.robots.filter(r => r.defeated).length * 10 + (st.blocks - st.blocksAlive) * 0.1;
      function replan(prefix) {
        let best = null;
        replay(prefix); const tys = types();
        for (const t of tys) for (let y = -24; y <= 24; y += 4) for (let p = 0; p <= 1.0001; p += 0.125) {
          const st = replay([...prefix, [y, +p.toFixed(3), t]]); const sc = score(st);
          if (!best || sc > best.sc) best = { sc, s: [y, +p.toFixed(3), t] };
        }
        replay(prefix); return best.s;
      }
      function aimAt(q, type) {
        const m = T.muzzle(); const yaw = Math.atan2(q[0] - m.x, m.z - q[2]) * 180 / Math.PI; let best = null;
        for (let p = 0; p <= 1.0001; p += 0.02) {
          const pv = T.preview(yaw, p); let d;
          if (pv.hit) d = Math.hypot(pv.hit.x - q[0], pv.hit.y - q[1], pv.hit.z - q[2]);
          else { const v = T.shotVel(yaw, p); d = 1e9; for (let t = 0; t < 3; t += 0.01) { const x = m.x + v.x * t, y = m.y + v.y * t + 0.5 * C.gravity * t * t, z = m.z + v.z * t; d = Math.min(d, Math.hypot(x - q[0], y - q[1], z - q[2])); } }
          if (!best || d < best.d) best = { d, p };
        }
        return [yaw, best.p, type];
      }
      function directAim(box, random) {
        const st = T.state();
        if (box) { const bx = T.fireBoxPos().sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))[0]; if (bx) return aimAt(bx, st.sel); }
        const al = st.robots.filter(r => !r.defeated); if (!al.length) return null;
        const r = random ? al[Math.floor(rnd() * al.length)] : al[0]; return aimAt(r.p, st.sel);
      }
      function trial(policy) {
        T.load(L); T.hold(true); const fired = []; let st = T.state();
        while (!st.won && totalAmmo() > 0) {
          let intent;
          if (policy === 'expert') intent = fired.length < sol.length ? sol[fired.length] : replan(fired);
          else intent = directAim(policy === 'box', policy === 'rdirect');
          if (!intent) break;
          if (!T.state().ammo[intent[2]]) intent[2] = types()[0];
          const s = jit(intent); fired.push(s);
          st = fireSim(s, totalAmmo() === 1); if (!st) break;
        }
        if (!st.won) st = T.simulate(3);
        return { won: st.won, shots: st.shots, left: st.robots.filter(r => !r.defeated).length };
      }
      const out = { L, s3, s2, solExact: replay(sol).won };
      for (const pol of pols) {
        if (pol === 'box' && !lv.e.some(e => e.t === 'X')) continue;
        let win = 0, w3 = 0, w2 = 0; const left = [];
        for (let k = 0; k < N; k++) { const r = trial(pol); if (r.won) { win++; if (r.shots <= s3) w3++; if (r.shots <= s2) w2++; } else left.push(r.left); }
        out[pol] = { n: N, win, w3, w2, left };
      }
      return out;
    }, [L, SOL[L], N, POLS, UPG, JY, JP]);
    res.secs = Math.round((Date.now() - t0) / 1000);
    if (OUT) { const cur = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {}; cur[L] = res; fs.writeFileSync(OUT, JSON.stringify(cur, null, 1)); }
    const f = k => res[k] ? `${k} clear ${res[k].win}/${res[k].n} 3star ${res[k].w3}/${res[k].n}` : '';
    console.log(`L${L}${UPG ? ' upg=' + JSON.stringify(UPG) : ''} exact=${res.solExact} ${POLS.map(f).filter(Boolean).join(' | ')} (${res.secs}s)`);
  }
  if (errors.length) console.log('errors', errors.slice(0, 5));
  await browser.close();
})();
