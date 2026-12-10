// QA independent driver models (not the engineer's bots). Uses only WPSim.step/create/applyPreset/guide/findPath.
// Thumb model: the stick vector is a "thumb" with a rotation-rate limit, aim noise, reaction delay, and per-style magnitude rules.
//   careless : flicks the thumb (1800 deg/s) straight at the next point, mag 1, lets go on arrival, ignores the gauge.
//   careful  : rotates the thumb at 300 deg/s, mag 0.5 within 1.2 m of a >=45 deg bend and on final approach, eases to 0.5 when the gauge is yellow+.
//   beeline  : careless, but aims straight at the target (no path), sliding along props.
//   slow     : always mag 0.5.   low2: careless but leaves the source with 2 slots.
//   novice   : careless thumb at first; after its 2nd spill it eases to mag 0.6 when the gauge turns red (learns from the tip). delay 0.5-1.0 s, aim noise 8 deg, sloppy waypoints.
// Gauge (since fix 4d582e8): drivers read the DISPLAYED level = max(st.warn predictive level, level from current r), as the game
// draws it, and react only after it has been shown for REACT s (human reaction). Set QA_GAUGE=r to use the old r-only rule.
const path = require('path');
const { load } = require(path.resolve(__dirname, '../../src/test/load-sim.js'));
const S = load(), C = S.CFG;
const hyp = Math.hypot, D2R = Math.PI / 180;
const REACT = +(process.env.QA_REACT || 0.25);
// displayed gauge level 0/1/2, as drawn by the game (predictive level never below the current-r level)
function shownLevel(st) { const r = S.risk(st), lr = r >= C.sway.danger ? 2 : r >= C.sway.warn ? 1 : 0; return process.env.QA_GAUGE === 'r' ? lr : Math.max(st.warn || 0, lr); }

const STY = {
  careless: { rot: 1800, noise: 6, delay: [0.15, 0.4], sw: [0.15, 0.6] },
  beeline:  { rot: 1800, noise: 6, delay: [0.15, 0.4], sw: [0.15, 0.6], beeline: true },
  careful:  { rot: 300,  noise: 6, delay: [0.15, 0.4], sw: [0.8, 0.8], careful: true },
  slow:     { rot: 600,  noise: 6, delay: [0.15, 0.4], sw: [0.4, 0.6], mag: 0.5 },
  low2:     { rot: 1800, noise: 6, delay: [0.15, 0.4], sw: [0.15, 0.6], maxSlots: 2 },
  novice:   { rot: 900,  noise: 8, delay: [0.5, 1.0],  sw: [0.2, 0.8], learn: true, sloppy: 0.5 },
};
function mkDriver(style, seed) {
  const P = STY[style]; let a = seed * 9301 + 49297;
  const rng = S.mulberry32(a);
  return { P, style, rng, th: 0, thMag: 0, aimErr: 0, delayT: 0, path: null, wi: 0, swR: 0.3 };
}
function goTo(d, st, tx, tz) {
  const p = st.p;
  let pts = d.P.beeline ? [[tx, tz]] : S.findPath(st, p.x, p.z, tx, tz).map(q => q.slice());
  if (d.P.sloppy) for (let i = 0; i < pts.length - 1; i++) { pts[i][0] += (d.rng() - 0.5) * 2 * d.P.sloppy; pts[i][1] += (d.rng() - 0.5) * 2 * d.P.sloppy; }
  d.path = pts; d.wi = 0; d.target = [tx, tz];
}
function angBetween(a, b) { let x = b - a; return Math.atan2(Math.sin(x), Math.cos(x)); }
// returns stick {x,z}; arrived=true when within arriveR of the final point
function steer(d, st, arriveR) {
  const p = st.p, P = d.P;
  if (d.delayT > 0) { d.delayT -= C.dt; d.thMag = 0; return { x: 0, z: 0 }; }
  if (!d.path) return { x: 0, z: 0 };
  const last = d.wi >= d.path.length - 1, wp = d.path[d.wi];
  const dx = wp[0] - p.x, dz = wp[1] - p.z, dist = hyp(dx, dz);
  if (last && dist < arriveR) { d.path = null; d.thMag = 0; return { x: 0, z: 0, arrived: true }; }
  if (!last && dist < d.swR) { d.wi++; d.swR = P.sw[0] + d.rng() * (P.sw[1] - P.sw[0]); return steer(d, st, arriveR); }
  // aim noise (OU)
  const g = Math.sqrt(-2 * Math.log(d.rng() + 1e-12)) * Math.cos(2 * Math.PI * d.rng());
  d.aimErr += -d.aimErr / 0.3 * C.dt + P.noise * Math.sqrt(2 / 0.3) * g * Math.sqrt(C.dt);
  const want = Math.atan2(dx, dz) + d.aimErr * D2R;
  if (d.thMag === 0) d.th = want; else { const m = P.rot * D2R * C.dt, da = angBetween(d.th, want); d.th += Math.max(-m, Math.min(m, da)); }
  let mag = P.mag || 1;
  const loaded = p.stack.length > 0, lv = shownLevel(st);
  // how long has the gauge shown >= yellow / red (reaction delay)
  d.y0 = lv >= 1 ? (d.y0 == null ? st.t : d.y0) : null; d.r0 = lv >= 2 ? (d.r0 == null ? st.t : d.r0) : null;
  const seenY = d.y0 != null && st.t - d.y0 >= REACT, seenR = d.r0 != null && st.t - d.r0 >= REACT;
  if (P.careful && loaded) {
    let bend = 0; if (!last) { const nx = d.path[d.wi + 1]; bend = Math.abs(angBetween(Math.atan2(dx, dz), Math.atan2(nx[0] - wp[0], nx[1] - wp[1]))) / D2R; }
    if ((bend >= 45 && dist < 1.2) || (last && dist < 1.5) || seenY || Math.abs(angBetween(d.th, want)) > 30 * D2R) mag = 0.5;
  }
  if (P.learn && loaded && st.stats.spills >= 2 && seenR) mag = 0.6;
  d.thMag = mag;
  return { x: Math.sin(d.th) * mag, z: Math.cos(d.th) * mag };
}
function pause(d) { d.delayT = d.P.delay[0] + d.rng() * (d.P.delay[1] - d.P.delay[0]); }

// ---- route test: shuttle src zone -> dst zone; counts spills per full carry ----
function routeTest({ style, seed, preset, upg, src, dst, minutes, feed }) {
  const st = S.create(seed); S.applyPreset(st, preset); Object.assign(st.upg, upg); st.graceLeft = 0;
  const d = mkDriver(style, seed); const capSlots = Math.min(S.cap(st), d.P.maxSlots || 99);
  st.p.x = src.zone[0]; st.p.z = src.zone[1] + 0.3;
  let phase = 'pick', carries = 0, full = 0, spilledFull = 0, spilledAny = 0, sp0 = 0, waitT = 0, maxR = 0, sold = 0, t0 = 0, legT = [], reasons = {};
  const N = minutes * 3600;
  for (let f = 0; f < N; f++) {
    feed && feed(st);
    let inp = { x: 0, z: 0 };
    if (phase === 'pick') {
      if (S.slotsUsed(st.p.stack) >= capSlots || (st.p.stack.length && waitT > 3)) { phase = 'go'; pause(d); goTo(d, st, dst.zone[0], dst.zone[1]); sp0 = st.stats.spills; t0 = st.t; carries++; this_full = S.slotsUsed(st.p.stack) >= capSlots; if (this_full) full++; }
      else { waitT += C.dt; st.p.pickLimit = capSlots; }
    }
    if (phase === 'go') { inp = steer(d, st, 0.55); if (inp.arrived) phase = 'drop'; }
    if (phase === 'drop') { if (!st.p.stack.length) { const sp = st.stats.spills - sp0 > 0; if (sp) spilledAny++; if (sp && this_full) spilledFull++; legT.push(st.t - t0); phase = 'back'; pause(d); goTo(d, st, src.zone[0], src.zone[1]); } }
    if (phase === 'back') { inp = steer(d, st, 0.55); if (inp.arrived) { phase = 'pick'; waitT = 0; } }
    const e0 = st.stats.spills; S.step(st, inp, C.dt);
    if (st.stats.spills > e0) reasons[st.lastReason] = (reasons[st.lastReason] || 0) + 1;
    if (st.p.stack.length) maxR = Math.max(maxR, S.risk(st));
  }
  return { style, carries, full, spillRateFull: full ? spilledFull / full : 0, spilledAny, earnedPerMin: st.stats.earned / minutes, legSec: legT.reduce((a, b) => a + b, 0) / Math.max(1, legT.length), reasons };
}
let this_full = false;
module.exports = { shownLevel, S, C, STY, mkDriver, goTo, steer, pause, routeTest };
