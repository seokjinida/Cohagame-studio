// Rule / balance checks via the debug hook (no rendering needed for logic).
// Usage: LIBS=/path/to/node_modules node test/rules.js
const { open } = require('./harness');
const SOL = require('./solutions.json');
let failures = 0;
function check(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) failures++; }

(async () => {
  const { browser, page, errors } = await open();
  page.setDefaultTimeout(0);

  // 1. preview accuracy vs. actual ball path (before contact)
  const acc = await page.evaluate(() => {
    const T = __tt, C = T.CFG; let worst = 0, worstPrev = 0;
    for (const [L, yaw, pw] of [[1, 0, 0.3], [8, 10, 0.6], [14, -12, 0.9], [7, 20, 1.0]]) {
      T.load(L); T.hold(true);
      const pv = T.preview(yaw, pw), p0 = T.muzzle(), v = T.shotVel(yaw, pw);
      T.fire(yaw, pw);
      for (let k = 1; k <= 108; k++) {
        T.simulate(1 / 120);                       // exactly one physics step
        const b = T.balls()[0]; if (!b) break;
        const t = k * C.step;
        const tPrevEnd = pv.pts.length * C.dotStep; // preview covers flight until its first contact
        if (t > tPrevEnd - 1e-6) break;
        const ex = [p0.x + v.x * t, p0.y + v.y * t + 0.5 * C.gravity * t * t, p0.z + v.z * t];
        worst = Math.max(worst, Math.hypot(b[0] - ex[0], b[1] - ex[1], b[2] - ex[2]));
        const kk = Math.round(t / C.dotStep);       // preview dot at the same time
        if (Math.abs(kk * C.dotStep - t) < 1e-6 && kk >= 1) { const p = pv.pts[kk - 1]; worstPrev = Math.max(worstPrev, Math.hypot(b[0] - p.x, b[1] - p.y, b[2] - p.z)); }
      }
    }
    return Math.max(worst, worstPrev);
  });
  check('trajectory preview matches ball within 0.3', acc < 0.3, 'max err ' + acc.toFixed(3));

  // 2. materials & ammo
  const r = await page.evaluate(() => {
    const T = __tt, out = {};
    const stoneAlive = () => T.state().blocksAlive;
    T.load(8); T.hold(true); const s0 = stoneAlive(); T.fire(0, 1, 'wood'); T.simulate(3); out.woodVsStone = s0 - stoneAlive();
    T.load(9); T.hold(true); const s1 = stoneAlive(); T.fire(0, 1, 'steel'); T.simulate(3); out.steelVsStone = s1 - stoneAlive();
    T.load(6); T.hold(true); const g0 = stoneAlive(); T.fire(0, 0.15, 'wood'); T.simulate(2); out.woodVsGlass = g0 - stoneAlive();
    // fire box chain in level 13: hit middle hut
    T.load(13); T.hold(true); T.fire(0, 0.2, 'wood'); T.simulate(4);
    out.chain = T.fireBoxes();
    // fire ball explodes on desk: shoot short onto desk
    T.load(14); T.hold(true); T.fire(0, 0, 'fire'); const b0 = T.balls().length; T.simulate(1.2); out.fireBallGone = b0 === 1 && T.balls().length === 0;
    return out;
  });
  check('wood ball cannot break stone (L8 wall, full power)', r.woodVsStone === 0, 'broken=' + r.woodVsStone);
  check('steel ball breaks stone at full power (L9)', r.steelVsStone > 0, 'broken=' + r.steelVsStone);
  check('wood ball breaks glass (L6)', r.woodVsGlass > 0, 'broken=' + r.woodVsGlass);
  check('fire-box chain: one hit detonates all 5 boxes in L13', r.chain === 0, 'boxes left=' + r.chain);
  check('fire ball explodes on first contact (desk)', r.fireBallGone);

  // 3. traps: front-facing robots that are only woken do not fall (L4 center, L14 all)
  const trap = await page.evaluate(() => {
    const T = __tt, out = {};
    T.load(4); T.hold(true); T.wake(2); T.simulate(8); out.l4 = T.state().robots[2];
    T.load(14); T.hold(true); T.wake(0); T.wake(1); T.wake(2); T.simulate(8); out.l14 = T.state().robots.map(r => r.defeated);
    // side robots of L4 walk into blocking cubes and stop (shake), do not push through
    T.load(4); T.hold(true); T.wake(0); T.simulate(1.0); out.l4sideState = T.state().robots[0].state; T.simulate(4); out.l4side = T.state().robots[0];
    // re-wake works: wake, let it fall asleep, wake again → walks again
    T.CFG.robot.walkT = 0.6;
    T.load(2); T.hold(true); T.wake(1); T.simulate(1.5); const zA = T.state().robots[1].p[2], stA = T.state().robots[1].state;
    T.wake(1); T.simulate(1.2); const zB = T.state().robots[1].p[2];
    T.CFG.robot.walkT = 3.0;
    out.rewake = [zA, zB, stA];
    return out;
  });
  check('L4 front robot woken only stays on desk', !trap.l4.defeated, JSON.stringify(trap.l4.p));
  check('L14 front robots woken only stay (blocked by wall)', trap.l14.every(d => !d));
  check('robot sleeps after wind-up, re-woken robot walks again', trap.rewake[2] === 'sleep' && trap.rewake[1] < trap.rewake[0] - 0.3, JSON.stringify(trap.rewake));
  check('L4 blocked side robot does not fall, shakes head', !trap.l4side.defeated && (trap.l4sideState === 'shake' || trap.l4sideState === 'sleep'), trap.l4sideState);

  // 3b. wind-up gyro: woken robots walk off ledges upright and keep walking; a toppled robot stands back up when re-woken
  const gy = await page.evaluate(() => {
    const T = __tt, out = {};
    T.load(10); T.hold(true); T.wake(1); T.wake(2); T.simulate(6); out.l10 = T.state().robots.slice(1).map(r => r.defeated);
    T.load(4); T.hold(true); T.wake(2); T.simulate(6); const a = T.state().robots[2]; T.wake(2); T.simulate(6); const b = T.state().robots[2];
    out.l4 = [a.upright, a.defeated, b.defeated];
    return out;
  });
  check('woken outward robots on a 1-high base walk off the desk (L10 sides)', gy.l10.every(Boolean), JSON.stringify(gy.l10));
  check('front robot walks down a 3-high tower, lands upright, stays; re-woken it walks off the front edge (L4)', gy.l4[0] && !gy.l4[1] && gy.l4[2], JSON.stringify(gy.l4));
  const tip = await page.evaluate(() => {
    const T = __tt; T.load(2); T.hold(true); T.tip(1); T.simulate(2); const lying = T.robot(1).up;
    T.wake(1); T.simulate(0.8); const up = T.robot(1).up; T.simulate(5);
    return { lyingAfterTip: !lying, upAfterWake: up, defeated: T.state().robots[1].defeated };
  });
  check('toppled robot stands back up when woken and walks off (L2, tipped onto its back)', tip.lyingAfterTip && tip.upAfterWake && tip.defeated, JSON.stringify(tip));

  // 4. sleep after settling
  const sl = await page.evaluate(() => { const T = __tt; T.load(3); T.hold(true); T.fire(25, 0, 'wood'); T.simulate(7); const s = T.state(); return [s.sleeping, s.dyn]; });
  check('bodies go to sleep when still', sl[0] >= sl[1] - 1, `${sl[0]}/${sl[1]} sleeping`);

  // 5. every level can be 3-starred without upgrades (recorded solutions).
  // Physics is deterministic per load; the exact recorded aim must clear. Small aim jitter (±0.5°, ±0.01 power)
  // is replayed too and reported as a robustness indicator (physics is chaotic).
  for (const L of Object.keys(SOL).map(Number)) {
    const res = await page.evaluate(([L, seq]) => {
      const T = __tt; T.save.upgrades.scope = T.save.upgrades.powder = T.save.upgrades.spare = 0;
      const jit = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.01], [0, -0.01], [0.5, 0.01], [-0.5, -0.01]];
      let wins = 0, shots = 0, exact = false;
      for (const [dy, dp] of jit) {
        T.load(L); T.hold(true);
        let st;
        for (let i = 0; i < seq.length; i++) { const s = seq[i]; T.fire(s[0] + dy, Math.min(1, Math.max(0, s[1] + dp)), s[2]); st = T.simulate(i === seq.length - 1 ? 9 : 7); if (st.won) break; }
        st = T.simulate(2);
        if (st.won) { wins++; shots = Math.max(shots, st.shots); if (dy === 0 && dp === 0) exact = true; }
      }
      return { wins, exact, n: jit.length, shots, s3: T.LEVELS[L - 1].s[0] };
    }, [L, SOL[L]]);
    check(`L${L} 3-star clear with ${SOL[L].length} shot(s) ≤ ${res.s3}`, res.exact && res.shots <= res.s3, `aim-jitter robustness ${res.wins}/${res.n}`);
  }

  // 6. level layout counts (dynamic objects) match design
  const counts = await page.evaluate(() => __tt.LEVELS.map(l => l.e.filter(e => e.t !== 'B').length));
  const want = [4, 11, 8, 10, 12, 15, 9, 20, 8, 11, 14, 14, 17, 11, 26];
  check('dynamic object counts per level match design', JSON.stringify(counts) === JSON.stringify(want), JSON.stringify(counts));

  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  process.exit(failures ? 1 : 0);
})();
