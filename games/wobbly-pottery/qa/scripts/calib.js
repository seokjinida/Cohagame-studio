// Independent calibration probes on WPSim.step: C1-C7 at each shoe speed, and r for real stacks.
// Also: r vs thumb rotation time for a 90 deg turn (how fast a human may swing the thumb), and a full-speed wall bump.
const { S, C } = require('./drivers');
function run({ h, s = 0, stack, speed = 3.5, prog, secs = 5, spill = false }) {
  const st = S.create(1); st.noCollide = true; st.p.x = 0; st.p.z = 0; st.upg.shoes = [3.5, 4, 4.5].indexOf(speed);
  st.ropeOverride = s; if (stack) st.p.stack = stack.slice(); else st.p.hOverride = h; st.noSpill = !spill; st.graceLeft = 0;
  let maxR = 0, spills = 0; const N = secs * 60;
  for (let f = 0; f < N; f++) { const t = f / 60, i = prog(t); const e = st.stats.spills; S.step(st, i, C.dt); spills += st.stats.spills - e; maxR = Math.max(maxR, S.risk(st)); }
  return { maxR: +maxR.toFixed(3), spills, reason: st.lastReason };
}
const turn = (deg, rotT, mag = 1, T0 = 2) => t => { if (t < T0) return { x: 0, z: -mag }; const a = Math.min(1, rotT > 0 ? (t - T0) / rotT : 1) * deg * Math.PI / 180; return { x: Math.sin(a) * mag, z: -Math.cos(a) * mag }; };
const stop = (T0 = 2) => t => t < T0 ? { x: 0, z: -1 } : { x: 0, z: 0 };
const startP = t => ({ x: 0, z: -1 });
const codes = { C1: turn(180, 0), C2: turn(90, 0), C3: stop(), C4: startP, C5: turn(90, 0, 0.5), C6: turn(90, 0.6), C7: turn(180, 0, 0.5) };
console.log('== calibration (h=1, s=0), max r by speed ==');
for (const sp of [3.5, 4.0, 4.5]) console.log(sp, Object.entries(codes).map(([k, p]) => k + ' ' + run({ h: 1, speed: sp, prog: p }).maxR).join('  '));
const H = st => st.reduce((a, t) => a + C.items[t].h, 0), hf = st => (H(st) + C.sway.hAdd) / C.sway.hDiv;
const stacks = { 'pot x4': Array(4).fill('pot'), 'pot x6': Array(6).fill('pot'), 'bowl x6': Array(6).fill('bowl'), 'bowl x8 rope1': [Array(8).fill('bowl'), 0.15], 'bowl x10 rope2': [Array(10).fill('bowl'), 0.28], 'jar x5 rope2': [Array(5).fill('jar'), 0.28], 'jar x6 rope3': [Array(6).fill('jar'), 0.38] };
console.log('\n== real stacks: h, and spill? on full-speed 90 deg flick / U-turn / stop / 0.3 s and 0.6 s thumb swing ==');
for (const [nm, v] of Object.entries(stacks)) {
  const [stk, s] = Array.isArray(v[0]) ? v : [v, 0];
  const row = [];
  for (const sp of [3.5, 4.0, 4.5]) {
    const r = (prog) => { const q = run({ stack: stk, s, speed: sp, prog, spill: true }); return q.spills ? 'SPILL' : q.maxR; };
    row.push(`v${sp}: 90°=${r(turn(90, 0))} U=${r(turn(180, 0))} stop=${r(stop())} 90°/0.3s=${r(turn(90, 0.3))} 90°/0.6s=${r(turn(90, 0.6))}`);
  }
  console.log(nm.padEnd(15), 'h=' + hf(stk).toFixed(2), 'h(1-s)=' + (hf(stk) * (1 - s)).toFixed(2), '\n   ' + row.join('\n   '));
}
console.log('\n== thumb swing time needed for a 90 deg turn at full speed to stay under r 0.85 / no spill (pot x6, s 0, v3.5) ==');
for (const rt of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1.0]) console.log(' swing', rt, 's ->', run({ stack: Array(6).fill('pot'), speed: 3.5, prog: turn(90, rt) }).maxR);
console.log('\n== 90 deg flick at partial stick (pot x6, v3.5) ==');
for (const m of [1, 0.9, 0.8, 0.7, 0.6, 0.5]) console.log(' mag', m, '->', run({ stack: Array(6).fill('pot'), speed: 3.5, prog: turn(90, 0, m) }).maxR);
// wall bump: run full speed into the yard wall with 6 pots
{ const st = S.create(1); S.applyPreset(st, 'bench'); st.p.x = 0; st.p.z = 6; st.p.stack = Array(6).fill('pot'); st.graceLeft = 0; let maxR = 0, sp = 0, why = null;
  for (let f = 0; f < 240; f++) { const e = st.stats.spills; S.step(st, { x: 0, z: 1 }, C.dt); if (st.stats.spills > e) { sp++; why = st.lastReason; } maxR = Math.max(maxR, S.risk(st)); }
  console.log('\nwall bump at full speed, pot x6: maxR', maxR.toFixed(2), 'spills', sp, why || ''); }
{ const st = S.create(1); S.applyPreset(st, 'all'); st.p.x = 1.6; st.p.z = 4.5 - 0.0; st.p.stack = Array(10).fill('bowl'); st.upg.rack = 3; st.upg.rope = 2; st.graceLeft = 0; st.p.x = 1.6; st.p.z = -4.0 + 8.0; let maxR = 0, sp = 0, why = null;
  st.p.x = 1.6; st.p.z = 2.5; for (let f = 0; f < 240; f++) { const e = st.stats.spills; S.step(st, { x: 0, z: -1 }, C.dt); if (st.stats.spills > e) { sp++; why = st.lastReason; } maxR = Math.max(maxR, S.risk(st)); }
  console.log('head-on into the jangdok at full speed, bowl x10 rope2: maxR', maxR.toFixed(2), 'spills', sp, why || ''); }
// rescue test: U-turn / 90 deg flick with pot x6 at v3.5; at the first frame r >= 0.85 the player reacts (after a reaction delay) by releasing, or by steering back
console.log('\n== rescue: react to red (r>=0.85) after delay d; does the spill still happen? (pot x6, v3.5) ==');
for (const [nm, deg] of [['U-turn', 180], ['90 flick', 90]]) for (const react of ['release', 'steer back', 'half stick']) for (const dly of [0, 0.1, 0.25]) {
  const st = S.create(1); st.noCollide = true; st.p.x = 0; st.p.z = 0; st.p.stack = Array(6).fill('pot'); st.graceLeft = 0; let redT = null, spilled = false;
  for (let f = 0; f < 300; f++) { const t = f / 60; let i = t < 2 ? { x: 0, z: -1 } : { x: Math.sin(deg * Math.PI / 180), z: -Math.cos(deg * Math.PI / 180) };
    if (redT != null && t >= redT + dly) i = react === 'release' ? { x: 0, z: 0 } : react === 'steer back' ? { x: 0, z: -1 } : { x: i.x * 0.5, z: i.z * 0.5 };
    const e = st.stats.spills; S.step(st, i, C.dt); if (st.stats.spills > e) { spilled = true; break; } if (redT == null && t >= 2 && S.risk(st) >= 0.85) redT = t; }
  console.log(' ', nm.padEnd(9), react.padEnd(11), 'delay', dly, '->', spilled ? 'SPILL' : 'saved', redT == null ? '(never red)' : '');
}
