// QA full-game player model: follows the on-screen guide arrow (S.guide) like a first-time player,
// fills the tower at a source until full (or the source runs dry), buys upgrades at the workbench by its own rule,
// and drives with a thumb style from drivers.js. Logs pad/purchase times, spill counts and the longest waits.
// Usage: node fullgame.js [style=novice] [seeds=20] [upgRule=cheap60|none|noShoes60]
const { S, C, mkDriver, goTo, steer, pause } = require('./drivers');
const hyp = Math.hypot;
function play(style, seed, upgRule = 'cheap60', maxMin = 30) {
  const st = S.create(seed), d = mkDriver(style, seed);
  const UPG = S.UPG; let task = null, waitT = 0, lastPick = 0, stuck = { t: 0, x: 0, z: 0 }, esc = 0, escDir = [0, 0];
  const buys = [], afford = []; let lastPurchase = 0, firstWarn = -1, firstSale = -1, firstCarryT = -1;
  let affGap = 0, affAt = 0, affPending = true, affLog = []; const ev = []; let prevBuilt = st.built.join(), prevUpg = JSON.stringify(st.upg);
  const capS = () => Math.min(S.cap(st), d.P.maxSlots || 99);
  function chooseUpgrade() {
    if (upgRule === 'none' || !st.built[0]) return null;
    const ap = S.activePad(st), rem = ap >= 0 ? S.padPrice(ap) - st.pads[ap] : Infinity;
    let best = null, bc = Infinity;
    for (const id of ['rack', 'rope', 'shoes']) { if (upgRule === 'noShoes60' && id === 'shoes') continue; if (upgRule.startsWith('only:') && !upgRule.slice(5).split(',').includes(id)) continue; const l = st.upg[id]; if (l >= UPG.max(id)) continue; const c = UPG.cost(id, l); if (c <= st.money && c < bc) { bc = c; best = id; } }
    if (best && ap >= 0 && bc > 0.6 * S.padPrice(ap)) return null;
    if (best && ap >= 0 && st.money >= rem) return null;     // pad affordable: the arrow wins
    return best;
  }
  function decide() {
    const g = S.guide(st); const up = chooseUpgrade();
    if (up && !(g && g.kind === 'pad')) return { kind: 'buy', id: up, pos: C.bench.zone };
    if (!g) return { kind: 'idle', pos: null };
    return { kind: g.kind, pos: g.pos };
  }
  const N = maxMin * 3600; let inp;
  for (let f = 0; f < N && !st.done; f++) {
    if (!task) { task = decide(); waitT = 0; if (task.pos) goTo(d, st, task.pos[0], task.pos[1]); else d.path = null; }
    if (task.kind === 'pad') { const g = S.guide(st); if (!g || g.kind !== 'pad') { task = null; pause(d); continue; } }
    inp = { x: 0, z: 0 };
    if (esc > 0) { esc -= C.dt; inp = { x: escDir[0], z: escDir[1] }; if (esc <= 0 && task.pos) goTo(d, st, task.pos[0], task.pos[1]); }
    else if (d.path) inp = steer(d, st, task.kind === 'cash' ? 0.8 : 0.5);
    else {
      waitT += C.dt; let done = false;
      if (task.pos && hyp(st.p.x - task.pos[0], st.p.z - task.pos[1]) > 1.0) goTo(d, st, task.pos[0], task.pos[1]);
      switch (task.kind) {
        case 'pick': { const u = S.slotsUsed(st.p.stack); if (u >= capS()) done = true; else if (st.p.stack.length && st.t - lastPick > 1.5 && waitT > 1.5) done = true; else if (!st.p.stack.length && waitT > 4) done = true; st.p.pickLimit = capS(); break; }
        case 'drop': { const g = S.guide(st); done = !g || g.kind !== 'drop' || hyp(g.pos[0] - task.pos[0], g.pos[1] - task.pos[1]) > 0.1 || waitT > 6; break; }
        case 'pad': done = st.money <= 0 || waitT > 8 || S.activePad(st) < 0 || st.built[S.activePad(st)] && false; { const ap = S.activePad(st); const g = S.guide(st); if (!g || g.kind !== 'pad') done = true; } break;
        case 'cash': done = true; break;
        case 'buy': if (!task.sent) { inp.buy = task.id; task.sent = true; } else done = true; break;
        default: done = waitT > 0.5;
      }
      if (done) { task = null; pause(d); }
    }
    if (st.p.stack.length > (st._ln || 0)) lastPick = st.t; st._ln = st.p.stack.length;
    if (st.t - stuck.t > 2) { if (d.path && hyp(st.p.x - stuck.x, st.p.z - stuck.z) < 0.3) { const a = Math.atan2(0 - st.p.x, 1.5 - st.p.z) + (d.rng() - 0.5) * 1.5; escDir = [Math.sin(a), Math.cos(a)]; esc = 0.6; } stuck = { t: st.t, x: st.p.x, z: st.p.z }; }
    const sp0 = st.stats.spills; S.step(st, inp, C.dt);
    if (firstWarn < 0 && st.p.stack.length && require("./drivers").shownLevel(st) >= 1) firstWarn = st.t;
    if (firstSale < 0 && st.stats.earned > 0) firstSale = st.t;
    const b = st.built.join(), u = JSON.stringify(st.upg);
    // director metric: from the last purchase until something (next pad remainder or any upgrade) is affordable with money in hand
    if (affPending) { const ap = S.activePad(st); let need = ap >= 0 ? S.padPrice(ap) - st.pads[ap] : Infinity;
      if (st.built[0]) for (const id of ['rack', 'rope', 'shoes']) if (st.upg[id] < UPG.max(id)) need = Math.min(need, UPG.cost(id, st.upg[id]));
      if (need !== Infinity && st.money >= need) { const g = st.t - lastPurchase; affLog.push([Math.round(lastPurchase), Math.round(g)]); if (g > affGap) { affGap = g; affAt = lastPurchase; } affPending = false; } }
    if (b !== prevBuilt || u !== prevUpg) { affPending = true; buys.push({ t: st.t, what: b !== prevBuilt ? 'pad' + st.built.lastIndexOf(true) : 'upg ' + u }); prevBuilt = b; prevUpg = u; lastPurchase = st.t; }
  }
  // gaps between purchases
  const ts = [0, ...buys.map(b => b.t)]; let maxGap = 0, gapAt = 0; for (let i = 1; i < ts.length; i++) if (ts[i] - ts[i - 1] > maxGap) { maxGap = ts[i] - ts[i - 1]; gapAt = ts[i - 1]; }
  return { style, seed, done: st.done, min: st.t / 60, padT: st.padT.map(x => Math.round(x)), buys: buys.length, maxGap, gapAt, affGap, affAt, affLog, spills: st.stats.spills, lost: st.stats.lost, upg: st.upg, firstBuild: st.padT[0], firstWarn, firstSale, buyLog: buys };
}
module.exports = { play };
if (require.main === module) {
  const style = process.argv[2] || 'novice', seeds = +process.argv[3] || 20, rule = process.argv[4] || 'cheap60';
  const R = []; for (let s = 1; s <= seeds; s++) R.push(play(style, s, rule));
  const avg = k => R.reduce((a, r) => a + r[k], 0) / R.length, mx = k => Math.max(...R.map(r => r[k]));
  const padAvg = [0, 1, 2, 3, 4, 5, 6, 7].map(i => Math.round(R.reduce((a, r) => a + r.padT[i], 0) / R.length));
  console.log(JSON.stringify({ style, rule, seeds, finished: R.filter(r => r.done).length, avgMin: +avg('min').toFixed(2), minMin: +Math.min(...R.map(r => r.min)).toFixed(2), maxMin: +mx('min').toFixed(2),
    padAvgSec: padAvg, maxGapSec: +mx('maxGap').toFixed(1), affGapMax: +mx('affGap').toFixed(1), affGapAvg: +avg('affGap').toFixed(1), affOver45: R.filter(r => r.affGap > 45).length, affAtWorst: Math.round(R.reduce((a, r) => r.affGap > a[0] ? [r.affGap, r.affAt] : a, [0, 0])[1]), avgMaxGap: +avg('maxGap').toFixed(1), spillsAvg: +avg('spills').toFixed(1), lostAvg: +avg('lost').toFixed(1),
    firstBuildMax: +mx('firstBuild').toFixed(1), firstWarnMax: +mx('firstWarn').toFixed(1), firstSaleMax: +mx('firstSale').toFixed(1) }));
  if (process.argv[5]) { console.log(JSON.stringify(R[0].buyLog.map(b => [Math.round(b.t), b.what]))); console.log('affordable gaps [purchaseT, wait]:', JSON.stringify(R[0].affLog)); }
}
