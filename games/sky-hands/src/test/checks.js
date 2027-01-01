/* node test/checks.js : the numeric checks of design.md "시제품에서 먼저 확인할 것" */
const S = require('../parts/sim.js'), { CFG } = S, dt = 1 / 60, norm = r => () => { let a = 0; for (let i = 0; i < 12; i++) a += r(); return a - 6; };
/* straight drop, let go `err` seconds after the hoop. returns what happened and when */
function drop(H, err, x = 0, kind = 'calm') {
  const s = S.create(0, { place: [{ kind, x, y: -H, z: 0 }] }), f = s.friends[0]; let cross = -1, rel = -1, k = 0;
  for (; s.t < 15; k++) { const hp = S.hoop(s, f); if (cross < 0 && hp && s.p.y <= f.p.y + hp) cross = s.t; /* negative err: let go that long before, by own speed */
    const early = err < 0 && hp && s.p.y - f.p.y - hp <= -err * -s.v.y; if (rel < 0 && ((cross >= 0 && s.t >= cross + Math.max(0, err)) || early)) rel = s.t;
    S.step(s, { hold: rel < 0, x: 0, z: 0 }, dt); for (const e of s.ev.splice(0)) { if (e.k === 'bump') return { r: 'bump', rel, t: s.t }; if (e.k === 'reach') s.reach = s.t; if (e.k === 'catch') return { r: 'catch', rel, reach: s.reach, t: s.t }; }
    if (rel >= 0 && s.v.y > 1 && s.p.y > f.p.y + CFG.catchY) return { r: 'short', rel, t: s.t }; }
  return { r: 'none' };
}
const win = H => { let a = 0, b = 0; for (let e = -.6; e <= .6; e += .02) { if (drop(H, e).r === 'catch') { if (e < 0) a = Math.min(a, e); b = Math.max(b, e); } } return [a, b]; };
if (require.main === module) {
  const w = win(55); console.log('2. one-try window around the hoop', w.map(v => v.toFixed(2)).join(' .. '), 's');
  const nz = norm(S.rng(9)), rate = (m, sd) => { let c = 0, b = 0, n = 4000; for (let i = 0; i < n; i++) { const r = drop(50, m + sd * nz()).r; c += r === 'catch'; b += r === 'bump'; } return `one try ${(c / n * 100).toFixed(0)}%  bump ${(b / n * 100).toFixed(0)}%  short ${((n - c - b) / n * 100).toFixed(0)}%`; };
  console.log('   design beginner, friends 1-2 (+0.10, sd 0.28):', rate(.1, .28)); console.log('   design beginner, friend 3+   (+0.03, sd 0.18):', rate(.03, .18));
  for (const v of [13, 14, 15]) { const o = CFG.vCatch; CFG.vCatch = v; console.log(`   with vCatch ${v}: 1-2`, rate(.1, .28), '| 3+', rate(.03, .18)); CFG.vCatch = o; }
  const d = drop(55, 0); console.log('3. let go at the hoop -> in reach', (d.reach - d.rel).toFixed(2), 's, hands joined', (d.t - d.rel).toFixed(2), 's; full stop if nothing is there', (CFG.dive / CFG.accBrake).toFixed(2), 's');
  /* 4. how far I slide after letting go at full side speed */
  { const s = S.create(0, { place: [{ kind: 'calm', x: 0, y: -900, z: 0 }] }); for (let i = 0; i < 66; i++) S.step(s, { hold: true, x: 1, z: 0 }, dt); const a = s.p.x, v = s.v.x; let t = 0; while (Math.abs(s.v.x) > .2 && t < 5) { S.step(s, { hold: false, x: 0, z: 0 }, dt); t += dt; } console.log('4. side speed', v.toFixed(1), 'slide', (s.p.x - a).toFixed(1), 'm in', t.toFixed(2), 's'); }
  /* 5. a friend at my level, 10 m to the side: best single hold, then let go; also after 0.3 s reaction */
  for (const dy of [0, 3, 6, -3, -6]) { let best = 99, bh = 0, good = 0, all = 0; for (let h = .1; h < 2; h += 1 / 60) { const s = S.create(0, { place: [{ kind: 'calm', x: 10, y: dy, z: 0 }] }); s.v.y = 0; while (s.t < 8) { S.step(s, { hold: s.t < h, x: 1, z: 0 }, dt); const e = s.ev.splice(0); if (e.some(q => q.k === 'bump')) break; if (e.some(q => q.k === 'catch')) { if (s.t < 4) good++; if (s.t < best) { best = s.t; bh = h; } break; } } all++; } console.log(`5. friend 10 m aside, ${dy} m up: fastest`, best.toFixed(2), 's, hold', bh.toFixed(2), 's; holds that catch within 4 s span', (good / 60).toFixed(2), 's'); }
}
module.exports = { drop };
/* the friend's sign must never lie: whenever it says "open", letting go now must be a catch; "late" must be a bump */
if (require.main === module) { const r = S.rng(77); let open = 0, late = 0, lie = 0; for (let i = 0; i < 6000; i++) { const s = S.create(1 + i % 60), f = s.friends[i % 3]; s.friends = [f]; s.t = r() * 9; s.hold = true; s.p = { x: f.p.x + r() * 12 - 6, y: f.p.y + r() * 34 - 8, z: f.p.z + r() * 12 - 6 }; s.v = { x: r() * 24 - 12, y: -r() * 22, z: r() * 24 - 12 }; for (let k = 0; k < 2; k++) S.step(s, { hold: true, x: 0, z: 0 }, 1e-4); if (f.pull >= 0 || s.stun) continue;
  const g = S.sign(s, f); if (g !== 'open' && g !== 'late') continue; let res = '', k0 = 0; const h0 = s.p.y - f.p.y, v0 = { ...s.v }; for (let k = 0; k < 150 && !res; k++) { S.step(s, { hold: false, x: 0, z: 0 }, dt); k0 = k; for (const e of s.ev.splice(0)) if (e.k === 'reach' || e.k === 'bump') res = e.k; } g === 'open' ? open++ : late++; if (res !== (g === 'open' ? 'reach' : 'bump')) { lie++; if (process.env.D && lie < 8) console.log(g, 'got', res || 'nothing', 'H', h0.toFixed(1), 'v', JSON.stringify(v0), f.kind, 'after', k0); } }
  console.log(`sign truth: open ${open}, late ${late}, wrong ${lie}`); }
