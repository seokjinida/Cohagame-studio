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
    for (const [L, yaw, pw] of [[1, 0, 0.3], [9, 10, 0.95], [10, -12, 0.9], [11, 20, 1.0]]) {   // L9: speed range is 10~13 now; 0.95 clears the wall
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
    const stone = () => T.blocksInfo().find(b => b.m === 'stone');
    const glassAlive = () => T.blocksInfo().filter(b => b.m === 'glass' && !b.dead).length;
    // L8: the stone wall (W) that blocks the right robot. Wood ball at full power and at the best push power: not broken, still blocking.
    out.woodVsStone = [1, 0.4].map(pw => { T.load(8); T.hold(true); T.fire(18, pw, 'wood'); T.simulate(4); const st = stone(); return !st.dead && !T.state().robots[1].p.every(v => v === 0) && !T.state().robots[1].defeated; });
    T.load(8); T.hold(true); T.fire(18, 0.3, 'steel'); T.simulate(4); out.steelVsStone = stone().dead;
    T.load(5); T.hold(true); const g0 = glassAlive(); T.fire(21, 0.3, 'wood'); T.simulate(2); out.woodVsGlass = g0 - glassAlive();
    // fire box chain in level 11: hit the front box → all 5 boxes go off
    T.load(11); T.hold(true); T.fire(21, 0.3, 'wood'); T.simulate(4);
    out.chain = T.fireBoxes();
    // fire ball explodes on desk: shoot short onto desk
    T.load(12); T.hold(true); T.fire(0, 0, 'fire'); const b0 = T.balls().length; T.simulate(1.2); out.fireBallGone = b0 === 1 && T.balls().length === 0;
    return out;
  });
  check('wood ball neither breaks nor clears the stone wall (L8, power 1.0 and 0.4)', r.woodVsStone.every(Boolean), JSON.stringify(r.woodVsStone));
  check('steel ball breaks the stone wall (L8)', r.steelVsStone);
  check('wood ball breaks glass (L5)', r.woodVsGlass > 0, 'broken=' + r.woodVsGlass);
  check('fire-box chain: one hit detonates all 5 boxes in L11', r.chain === 0, 'boxes left=' + r.chain);
  check('fire ball explodes on first contact (desk)', r.fireBallGone);

  // 3. traps: front-facing robots that are only woken do not fall (L4 center, L14 all)
  const trap = await page.evaluate(() => {
    const T = __tt, out = {};
    T.load(4); T.hold(true); T.fire(17, 0.45, 'wood'); T.simulate(8); out.l4 = T.state().robots[2]; out.l4b = T.state().robots[1].defeated;
    T.load(11); T.hold(true); T.wake(0); T.wake(1); T.wake(2); T.simulate(8); out.l14 = T.state().robots.map(r => r.defeated);
    // blocked robots of L3 walk into the blocking cube and stop (shake), do not push through
    T.load(3); T.hold(true); T.wake(0); T.simulate(2.0); out.l4sideState = T.state().robots[0].state; T.simulate(4); out.l4side = T.state().robots[0];
    // re-wake works: wake, let it fall asleep, wake again → walks again
    T.CFG.robot.walkT = 0.6;
    T.load(2); T.hold(true); T.wake(1); T.simulate(1.5); const zA = T.state().robots[1].p[2], stA = T.state().robots[1].state;
    T.wake(1); T.simulate(1.2); const zB = T.state().robots[1].p[2];
    T.CFG.robot.walkT = 3.0;
    out.rewake = [zA, zB, stA];
    return out;
  });
  check('L4 order matters: hitting the right tower first frees the alarm robot but the robot on top drops onto the desk and stays', trap.l4b && !trap.l4.defeated && trap.l4.upright, JSON.stringify(trap.l4));
  check('L11 front robots woken only stay (blocked by books)', trap.l14.every(d => !d));
  check('robot sleeps after wind-up, re-woken robot walks again', trap.rewake[2] === 'sleep' && trap.rewake[1] < trap.rewake[0] - 0.3, JSON.stringify(trap.rewake));
  check('L3 blocked robot does not fall, shakes head', !trap.l4side.defeated && (trap.l4sideState === 'shake' || trap.l4sideState === 'sleep'), trap.l4sideState);

  // 3b. wind-up gyro: woken robots walk off ledges upright and keep walking; a toppled robot stands back up when re-woken
  const gy = await page.evaluate(() => {
    const T = __tt, out = {};
    // L6: robot walks 3, stops behind the books (glass column in its way); without the column a second wake takes it off the edge
    T.load(6); T.hold(true); T.wake(0); T.simulate(5); const a = T.state().robots[0];
    T.load(1); T.hold(true); T.wake(0); T.simulate(6); out.l1 = T.state().robots[0].defeated;
    out.l6 = [a.p[0], a.defeated];
    return out;
  });
  check('woken robot walks off the top of a 3-high tower and the desk edge, landing gyro (L1)', gy.l1);
  check('one wind-up walks ~3 units then stops (L6: from x=-1.0 to ~2.0, still on desk)', gy.l6[0] > 1.5 && gy.l6[0] < 2.8 && !gy.l6[1], JSON.stringify(gy.l6));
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

  // 6. meta upgrades have a felt effect in play
  const meta = await page.evaluate(() => {
    const T = __tt, U = T.save.upgrades, out = {};
    // powder: wood ball damage on stone x1 / x1.8 / x3
    const stoneHits = lv => { U.scope = U.spare = 0; U.powder = lv; T.load(8); T.hold(true); const r = [];
      for (let k = 0; k < 2; k++) { T.fire(18, 0.3, 'wood'); T.simulate(4); r.push(T.blocksInfo().find(b => b.m === 'stone').dead); } return r; };
    out.powder = [0, 1, 2].map(stoneHits);
    // spare: bonus ball sits last in the tray and is not counted for stars
    U.powder = 0; U.spare = 1; T.load(1); T.hold(true); const a0 = T.state().ammo; T.fire(25, 0, 'spare'); T.simulate(2); const s1 = T.state();
    T.fire(-3, 0.6333, 'wood'); const s2 = T.simulate(8);
    out.spare = { ammo0: a0, shotsAfterSpare: s1.shots, won: s2.won, shots: s2.shots, tray: T.ui().tray };
    // scope: longer preview at higher levels
    U.spare = 0; out.scope = [0, 1, 2].map(lv => { U.scope = lv; T.load(9); return T.preview(0, 1).pts.length; }); U.scope = 0;
    return out;
  });
  check('powder: wood balls vs the L8 stone wall — Lv0 two hits hold, Lv1 breaks on the 2nd hit, Lv2 on the 1st', JSON.stringify(meta.powder) === '[[false,false],[false,true],[true,true]]', JSON.stringify(meta.powder));
  check('spare ball: extra tray slot "+1", firing it does not count as a shot', meta.spare.ammo0.spare === 1 && meta.spare.shotsAfterSpare === 0 && meta.spare.won && meta.spare.shots === 1 && meta.spare.tray.includes('spare:+0'), JSON.stringify(meta.spare));
  check('scope levels lengthen the preview (L9 lob)', meta.scope[0] < meta.scope[1] && meta.scope[1] < meta.scope[2], JSON.stringify(meta.scope));

  // 6b. scope (B-13): Lv0 nothing, Lv1 wake range + "!" over the robot the L6 alarm shot wakes, Lv2 + its walk path
  const sc = await page.evaluate(() => { const T = __tt, U = T.save.upgrades; const o = [0, 1, 2].map(lv => { U.scope = lv; T.load(6); return T.scopeView(-20, 0.5); }); U.scope = 0; return o; });
  check('scope: Lv0 none / Lv1 range + "!" / Lv2 + walk path', !sc[0].ring && sc[0].excl === 0 && sc[1].ring && sc[1].excl === 1 && sc[1].path === 0 && sc[2].excl === 1 && sc[2].path > 3, JSON.stringify(sc));
  // 6c. robots hidden behind big books get the x-ray ghost (B-11)
  const gh = await page.evaluate(() => { const T = __tt; T.save.upgrades.scope = 0; T.save.seenTutorial = true; const o = {}; for (const L of [4, 6, 7, 10, 12]) { T.load(L); o[L] = T.ghosts(); } T.load(1); o[1] = T.ghosts(); return o; });
  check('x-ray ghost on robots behind big books (L4 back 2, L6, L7 right, L10 book robot, L12 both), none on L1', gh[4][0] && gh[4][1] && gh[6][0] && gh[7][1] && gh[10][0] && gh[12][0] && gh[12][1] && !gh[1][0], JSON.stringify(gh));

  // 6d. auto hint (rebalance): after CFG.hintAfter failed tries of a level, an arrow marks the next intended target
  const hint = await page.evaluate(() => {
    const T = __tt, o = {}; T.save.upgrades.scope = T.save.upgrades.powder = T.save.upgrades.spare = 0;
    T.failTimes(3, 0); T.load(3); T.hold(true); while (T.fire(0, 0)); T.simulate(12); o.failCounted = T.hintState().fails;   // a real loss counts
    T.failTimes(6, 1); T.load(6); o.before = T.hintState();
    T.failTimes(6, 2); T.load(6); T.hold(true); o.on = T.hintState(); o.tip = T.ui().tip;
    T.fire(-20, 0.5, 'wood'); T.simulate(7); o.next = T.hintState();
    T.failTimes(6, 0); T.failTimes(3, 0);
    return o;
  });
  check('auto hint: a loss counts, no hint after 1 fail, after 2 fails arrow on the alarm tower then on the second alarm', hint.failCounted === 1 && !hint.before.on && hint.on.on && hint.on.at && hint.on.at[0] === -3 && hint.tip.includes('힌트') && hint.next.at && hint.next.at[0] === 3.6, JSON.stringify(hint));

  // 6e. yaw curve (B-19): linear 0.2°/px from the centre (recorded solutions = integer px from a centre start), ±25° reachable from x 300 / 90
  const yc = await page.evaluate(SOL => { const T = __tt, C = T.CFG, f = (dx, sx) => T.dragYaw(dx, sx);
    const solOk = Object.values(SOL).flat().every(s => { const px = -s[0] / C.yawSens; return Math.abs(px - Math.round(px)) < 1e-6 && Math.abs(f(Math.round(px), 195) - s[0]) < 1e-9; });
    return { solOk, r: f(89, 300), l: f(-90, 90), c: f(-110, 195), mono: [...Array(86).keys()].every(d => f(d + 1, 300) < f(d, 300)) };
  }, SOL);
  check('yaw curve: solutions are integer-px drags from the centre, ±25° from x 300/90, monotonic', yc.solOk && yc.r === -25 && yc.l === 25 && yc.c === 22 && yc.mono, JSON.stringify(yc));

  // 7. level layout counts (dynamic objects) match design
  const counts = await page.evaluate(() => __tt.LEVELS.map(l => l.e.filter(e => e.t !== 'B').length));
  const want = [4, 11, 4, 9, 14, 5, 10, 4, 4, 5, 8, 3, 7];   // L4 left alarm tower is 2 wide (rebalance)   // L9 stone wall is a fixed (static) wall
  check('dynamic object counts per level match design', JSON.stringify(counts) === JSON.stringify(want), JSON.stringify(counts));

  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  process.exit(failures ? 1 : 0);
})();
