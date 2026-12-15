// Human-like player model (owner plays on a phone with touch aiming). Measures per-level first-try clear rate,
// attempts until clear, 3-star rate and where players get stuck.
// Usage: LIBS=... node test/human.js [levels=1..13] [seeds=20] [outJson]
//   env JYPX / JPPX (finger noise in px for yaw / power drag, default 20 / 18 = ±5° / ±0.12 at 0.25°/px and 150 px), MAXA (max attempts per seed, default 6),
//   POL=human[,direct] (direct = shortcut check: aim straight at a remaining robot with the same human noise).
// Model ("human"):
//  - Knows the intended idea of the level (tip, arrows, x-ray ghosts) = the target of each recorded solution shot
//    (test/solutions.json), but aims with large touch noise in finger px: uniform ±JYPX px sideways, ±JPPX px
//    down (= yaw ±JYPX×yawSens°, power ±JPPX/dragFull), snapped to integer px.
//  - No perfect information: it never simulates ahead. Between shots it only looks at what is visible:
//    which robots are gone and which robots moved. Each solution shot has a visible "purpose" taken from the exact
//    replay (robots that fall or move during that shot); the next shot re-tries the first shot whose purpose is not
//    visibly done yet. If every purpose looks done but robots remain, it aims straight at a remaining robot.
//  - Misreads the puzzle sometimes: each shot, with probability q it ignores the idea and aims straight at a visible
//    robot instead (the obvious move). q = 0.5 on levels with no tip/arrow, 0.3 with a tip or target arrow, 0.15 on
//    tutorials (L1–2); q halves on each new attempt (learning), and drops to 0 once the game shows a target arrow
//    (lv.mark, or the auto hint after HINTF failed attempts when the build has CFG.hintAfter).
//  - Reaction delay: it fires the next shot 3.5–6 s after the previous one (does not wait for a perfect settle).
//  - Playtime: per attempt intro 1.3 s + per shot aim 4 s + watched time + result panel 3 s (+1.5 s clear/fail fx),
//    per level read 4 s, + title/map/shop 35 s → novice total (D-004).
const { open } = require('./harness');
const fs = require('fs'), path = require('path');
const SOL = JSON.parse(fs.readFileSync(path.join(__dirname, 'solutions.json'), 'utf8'));
const levels = (process.argv[2] || '1,2,3,4,5,6,7,8,9,10,11,12,13').split(',').map(Number);
const N = +(process.argv[3] || 20);
const OUT = process.argv[4];
const JYPX = +(process.env.JYPX || 20), JPPX = +(process.env.JPPX || 18), MAXA = +(process.env.MAXA || 6);
const POLS = (process.env.POL || 'human').split(',');
(async () => {
  const { browser, page, errors } = await open(); page.setDefaultTimeout(0);
  if (process.env.DEBUG) page.on('console', m => { if (m.type() === 'log') console.log(m.text()); });
  const all = {};
  for (const L of levels) {
    const t0 = Date.now();
    const res = await page.evaluate(([L, sol, N, JYPX, JPPX, MAXA, POLS, DEBUG]) => {
      const T = __tt, C = T.CFG, JY = JYPX * C.yawSens, JP = JPPX / C.dragFull; T.save.upgrades.scope = T.save.upgrades.powder = T.save.upgrades.spare = 0;
      const lv = T.LEVELS[L - 1], s3 = lv.s[0];
      let seed = 4242 + L * 101; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const snap = (y, p) => [Math.max(-C.yawMax, Math.min(C.yawMax, Math.round(y / C.yawSens) * C.yawSens)), Math.min(1, Math.max(0, Math.round(p * C.dragFull) / C.dragFull))];
      const jit = s => { const q = snap(s[0] + (rnd() * 2 - 1) * JY, s[1] + (rnd() * 2 - 1) * JP); return [q[0], q[1], s[2]]; };
      const totalAmmo = () => Object.values(T.state().ammo).reduce((x, y) => x + y, 0);
      const pos0 = T.load(L).robots.map(r => r.p);
      const moved = (r, i) => r.defeated || Math.hypot(r.p[0] - pos0[i][0], r.p[2] - pos0[i][2]) > 0.8;
      // visible purpose of each solution shot (exact replay)
      T.load(L); T.hold(true); let prev = T.state().robots; const purpose = [];
      for (let i = 0; i < sol.length; i++) {
        T.fire(sol[i][0], sol[i][1], sol[i][2]); const st = T.simulate(i === sol.length - 1 ? 11 : 7);
        purpose.push(st.robots.map((r, k) => r.defeated && !prev[k].defeated ? 'fall' : (!prev[k].defeated && moved(r, k) && !moved(prev[k], k) ? 'move' : null)));
        prev = st.robots;
      }
      const done = (i, robots) => purpose[i].every((p, k) => !p || (p === 'fall' ? robots[k].defeated : moved(robots[k], k)));
      function aimAt(q, type) {
        const m = T.muzzle(); const yaw = Math.atan2(q[0] - m.x, m.z - q[2]) * 180 / Math.PI; let best = null;
        for (let p = 0; p <= 1.0001; p += 0.04) {
          const pv = T.preview(yaw, p); let d;
          if (pv.hit) d = Math.hypot(pv.hit.x - q[0], pv.hit.y - q[1], pv.hit.z - q[2]); else d = 1e9;
          if (!best || d < best.d) best = { d, p };
        }
        return [yaw, best.p, type];
      }
      function direct(st) { const al = st.robots.filter(r => !r.defeated); const r = al[Math.floor(rnd() * al.length)]; return aimAt(r.p, st.sel); }
      const q0 = L <= 2 ? 0.15 : (lv.tip || lv.mark) ? 0.3 : 0.5, hintAfter = C.hintAfter || 0;
      function attempt(pol, a) {
        T.load(L); T.hold(true); let st = T.state(); const tStart = st.t; let nShot = 0; const log = [];
        const hinted = lv.mark || (hintAfter && a > hintAfter);
        const q = hinted ? 0 : q0 / Math.pow(2, a - 1);
        while (!st.won && totalAmmo() > 0) {
          let intent;
          let tag;
          if (pol === 'direct' || rnd() < q) { intent = direct(st); tag = 'd'; }
          else { const i = sol.findIndex((_, k) => !done(k, st.robots)); intent = i >= 0 ? sol[i].slice() : direct(st); tag = i >= 0 ? 's' + i : 'd*'; }
          if (!st.ammo[intent[2]]) intent[2] = Object.keys(st.ammo).find(k => st.ammo[k] > 0 && k !== 'spare') || 'spare';
          const s = jit(intent); if (!T.fire(s[0], s[1], s[2])) break; nShot++; log.push(tag + '@' + s[0].toFixed(1) + '/' + s[1].toFixed(2));
          st = T.simulate(totalAmmo() === 0 ? 11 : 3.5 + rnd() * 2.5);
        }
        if (!st.won) st = T.simulate(4);
        if (!st.won && DEBUG) console.log('L' + L, 'fail', log.join(' '), st.robots.map(r => r.defeated ? 'D' : r.p.join(',')).join(' | '));
        return { won: st.won, shots: st.shots, time: 1.3 + nShot * 4 + (st.t - tStart) + 4.5, left: st.robots.map((r, k) => r.defeated ? null : k).filter(k => k !== null) };
      }
      const out = { L, s3, ammo: lv.ammo };
      for (const pol of POLS) {
        let first = 0, first3 = 0, w3 = 0, wins = 0, time = 0; const atts = [], stuck = {};
        for (let k = 0; k < N; k++) {
          let a = 0, r;
          do { a++; r = attempt(pol, a); time += r.time; if (!r.won) for (const i of r.left) stuck[i] = (stuck[i] || 0) + 1; else { wins++; if (r.shots <= s3) w3++; } if (a === 1 && r.won) { first++; if (r.shots <= s3) first3++; } } while (!r.won && a < MAXA && pol === 'human');
          atts.push(r.won ? a : MAXA + 1);
        }
        const sorted = atts.slice().sort((a, b) => a - b);
        out[pol] = { n: N, first, first3, w3, wins, atts, median: sorted[Math.floor((N - 1) / 2)], mean: +(atts.reduce((a, b) => a + b, 0) / N).toFixed(2), stuck, timeSec: Math.round(4 + time / N) };
      }
      return out;
    }, [L, SOL[L], N, JYPX, JPPX, MAXA, POLS, !!process.env.DEBUG]);
    res.secs = Math.round((Date.now() - t0) / 1000); all[L] = res;
    if (OUT) fs.writeFileSync(OUT, JSON.stringify(all, null, 1));
    const h = res.human, d = res.direct;
    console.log(`L${L}` + (h ? ` first-try ${h.first}/${h.n} (${Math.round(100 * h.first / h.n)}%) 3star(first) ${h.first3}/${h.n} 3star(of clears) ${h.w3}/${h.wins} attempts median ${h.median} mean ${h.mean} stuck-robots ${JSON.stringify(h.stuck)} time ${h.timeSec}s` : '') + (d ? ` | direct ${d.first}/${d.n}` : '') + ` (${res.secs}s)`);
  }
  if (all[1] && all[13] && all[1].human) console.log('novice total (all levels, +35 s title/map/shop):', ((35 + Object.values(all).reduce((a, r) => a + r.human.timeSec, 0)) / 60).toFixed(1), 'min');
  if (errors.length) console.log('errors', errors.slice(0, 5));
  await browser.close();
})();
