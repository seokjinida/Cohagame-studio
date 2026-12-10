// Warning lead time, save rate and warning frequency, measured on the DISPLAYED gauge level (drivers.shownLevel:
// predictive st.warn, never below the current-r level) in QA full games (fullgame.js, cheap60 upgrades).
//  - lead: for each spill, time since the current unbroken >= yellow / red display began.
//  - save rate (design completion 6b): for each red onset whose as-driven continuation spilled within 1.5 s, re-run from a
//    clone of the state at the onset: the recorded inputs for 0.2 s, then the stick released (or half stick) for 2 s.
//  - feel: red onsets per minute of play and per minute of loaded walking; share of red onsets that end in a spill (<= 1.5 s);
//    "버텼다!" events (st.stats.saves) per game.
// Usage: node leadtime.js [seeds=10] [styles=novice,careless,careful]
const { S, C, shownLevel } = require('./drivers'); const { play } = require('./fullgame');
const SEEDS = +process.argv[2] || 10, STY = (process.argv[3] || 'novice,careless,careful').split(',');
const orig = S.step; let G;
S.step = (st, inp, dt) => {
  const sp = st.stats.spills; G.inputs.push(inp ? { x: inp.x || 0, z: inp.z || 0 } : { x: 0, z: 0 });
  orig(st, inp, dt); G.f++;
  if (st.p.stack.length) G.loadedT += dt;
  if (st.stats.spills > sp) { G.leads.push([G.yT == null ? null : st.t - G.yT, G.rT == null ? null : st.t - G.rT]); for (const o of G.onsets) if (o.spillT == null && st.t - o.t <= 1.5) o.spillT = st.t; }
  const lv = st.p.stack.length ? shownLevel(st) : 0;
  if (lv >= 1 && G.prev < 1) G.yT = st.t; if (lv < 1) G.yT = null;
  if (lv >= 2 && G.prev < 2) { G.rT = st.t; G.onsets.push({ t: st.t, f: G.f, snap: structuredClone(st), spillT: null }); } if (lv < 2) G.rT = null;
  G.prev = lv;
};
function rescue(o, inputs, react) {
  const st = o.snap; let n = 0; const sp0 = st.stats.spills;
  for (let k = 0; k < 120 + 12; k++) { let i = k < 12 ? inputs[o.f + k] || { x: 0, z: 0 } : react === 'release' ? { x: 0, z: 0 } : { x: inputs[o.f + 11].x * 0.5, z: inputs[o.f + 11].z * 0.5 };
    orig(st, i, C.dt); if (st.stats.spills > sp0) return false; }
  return true;
}
const q = (a, p) => a.length ? +a[Math.floor(p * (a.length - 1))].toFixed(2) : null;
for (const sty of STY) {
  const L = [], ons = []; let playMin = 0, loadedMin = 0, saves = 0, spills = 0, resc = { release: 0, half: 0, n: 0 };
  for (let s = 1; s <= SEEDS; s++) {
    G = { f: 0, inputs: [], leads: [], onsets: [], prev: 0, yT: null, rT: null, loadedT: 0 };
    // capture the final state's counters through a step hook on the last state
    let last = null; const o2 = S.step; S.step = (st, inp, dt) => { last = st; o2(st, inp, dt); };
    const r = play(sty, s, 'cheap60'); S.step = o2;
    playMin += r.min; loadedMin += G.loadedT / 60; saves += (last.stats.saves || 0); spills += r.spills; L.push(...G.leads);
    for (const o of G.onsets) { ons.push(o.spillT != null); if (o.spillT != null) { resc.n++; if (rescue(o, G.inputs, 'release')) resc.release++; } }
  }
  const y = L.map(l => l[0]).filter(v => v != null).sort((a, b) => a - b), rr = L.map(l => l[1]).filter(v => v != null).sort((a, b) => a - b);
  const noRed = L.filter(l => l[1] == null).length;
  console.log(JSON.stringify({ style: sty, games: SEEDS, spills: L.length, spillsPerGame: +(spills / SEEDS).toFixed(1),
    yellowLead: { median: q(y, 0.5), p10: q(y, 0.1), share05: +(y.filter(v => v >= 0.5).length / Math.max(1, L.length)).toFixed(2) },
    redLead: { median: q(rr, 0.5), p10: q(rr, 0.1), share025: +(rr.filter(v => v >= 0.25).length / Math.max(1, L.length)).toFixed(2), spillsWithoutRed: noRed },
    rescueRelease02: resc.n ? +(resc.release / resc.n).toFixed(2) : null, rescueN: resc.n,
    redPerMin: +(ons.length / playMin).toFixed(1), redPerLoadedMin: +(ons.length / loadedMin).toFixed(1), redToSpill: +(ons.filter(Boolean).length / Math.max(1, ons.length)).toFixed(2),
    savesPerGame: +(saves / SEEDS).toFixed(1), avgMin: +(playMin / SEEDS).toFixed(2), loadedShare: +(loadedMin / playMin).toFixed(2) }));
}
