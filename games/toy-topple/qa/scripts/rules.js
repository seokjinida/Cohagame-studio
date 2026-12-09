// QA criteria 9, 10, 18 checks via the debug hook + instrumented physics world.
const { open } = require('./h.js');
(async () => {
  const { browser, page } = await open({ instrument: true }); page.setDefaultTimeout(0);
  const r = await page.evaluate(() => {
    const T = __tt, W = () => globalThis.__qaWorld, o = {};
    const blocks = (m) => W().bodies.filter(b => b.ud && b.ud.kind === 'block' && (!m || b.ud.m === m)).length;
    // 9a wood vs stone: every yaw that hits the L8 wall at full power
    let broke = 0; for (let y = -10; y <= 10; y += 2) { T.load(8); T.hold(true); const s0 = blocks('stone'); T.fire(y, 1, 'wood'); T.simulate(3); broke += s0 - blocks('stone'); } o.woodBreaksStone_L8 = broke;
    // 9b steel vs stone at full power (L11 front stone wall)
    let sb = 0; for (let y = -4; y <= 4; y += 2) { T.load(11); T.hold(true); const s0 = blocks('stone'); T.fire(y, 1, 'steel'); T.simulate(3); sb += (s0 - blocks('stone')) > 0 ? 1 : 0; } o.steelBreaksStone_L11_of5 = sb;
    // 9c glass breaks on wood ball hit (L6 glass cubes y=0.5..1.5 at x=0): low power aimed at middle tower
    T.load(6); T.hold(true); const g0 = blocks('glass'); T.fire(0, 0.15, 'wood'); T.simulate(2); o.glassBroken_L6 = g0 - blocks('glass');
    // 9d fire box chain: L13 one shot at left connector box
    T.load(13); T.hold(true); T.fire(-14, 0.1, 'wood'); T.simulate(4); o.fireBoxesLeft_L13 = blocks('fire');
    // 9e fire ball explodes on first contact (desk, weak shot in L14) - ball disappears within ~1 s
    T.load(14); T.hold(true); T.fire(0, 0, 'fire'); let tEx = null; for (let k = 0; k < 120; k++) { T.simulate(1 / 60); if (T.balls().length === 0) { tEx = +(k / 60).toFixed(2); break; } } o.fireBallGoneAfter_s = tEx;
    // 10 immediate clear when last robot falls with ammo left (L1 one shot) + star counts
    T.load(1); T.hold(true); T.fire(-2, 0.75); let tw = null; for (let k = 0; k < 600; k++) { T.simulate(1 / 60); const s = T.state(); if (s.won) { tw = s; break; } } o.L1_wonWithAmmoLeft = tw && tw.ammo.wood;
    // 18 robot: wake by direct hit speed, walk speed/duration, shake when blocked, no forward progress when tipped
    T.load(2); T.hold(true); T.wake(1); const p0 = T.robot(1).p; T.simulate(0.3); const sA = T.robot(1).state; T.simulate(1.0); const p1 = T.robot(1).p; o.L2_walkSpeed_1s = +Math.hypot(p1[0] - p0[0], p1[2] - p0[2]).toFixed(2); o.L2_stateAfterSurprise = sA;
    T.load(4); T.hold(true); T.wake(0); const seq = []; for (let k = 0; k < 20; k++) { T.simulate(0.1); seq.push(T.robot(0).state); } o.L4_blockedRobotStates = [...new Set(seq)];
    // walk duration on open desk: L12 side robot (faces -x at x=-2.3); measure walk state duration
    T.load(12); T.hold(true); T.wake(3); let walkT = 0; for (let k = 0; k < 400; k++) { T.simulate(1 / 60); if (T.robot(3).state === 'walk') walkT += 1 / 60; } o.L12_walkStateSeconds = +walkT.toFixed(2);
    return o;
  });
  console.log(JSON.stringify(r, null, 1)); await browser.close();
})();
