// Cross-check with the engineer's novice/expert bots (WPSim.mkBot/botInput), re-driven here so purchase gaps can be logged.
// Variants: upgMax 0.6 (director spec), default, and no upgrades at all.  Usage: node botcross.js [seeds=20]
const { S, C } = require('./drivers');
const SEEDS = +process.argv[2] || 20;
function run(profile, seed, patch) {
  const saved = Object.assign({}, S.PROFILES[profile]); Object.assign(S.PROFILES[profile], patch);
  const st = S.create(seed), bot = S.mkBot(profile, 'full', seed); const UPG = S.UPG;
  let prevB = st.built.join(), prevU = JSON.stringify(st.upg), lastP = 0, pending = true, affGap = 0, gapAt = 0, buyGap = 0, buys = [];
  for (let f = 0; f < 30 * 3600 && !st.done; f++) {
    S.step(st, S.botInput(bot, st), C.dt);
    if (pending) { const ap = S.activePad(st); let need = ap >= 0 ? S.padPrice(ap) - st.pads[ap] : Infinity;
      if (st.built[0]) for (const id of ['rack', 'rope', 'shoes']) if (st.upg[id] < UPG.max(id)) need = Math.min(need, UPG.cost(id, st.upg[id]));
      if (st.money >= need) { const g = st.t - lastP; if (g > affGap) { affGap = g; gapAt = lastP; } pending = false; } }
    const b = st.built.join(), u = JSON.stringify(st.upg);
    if (b !== prevB || u !== prevU) { buyGap = Math.max(buyGap, st.t - lastP); lastP = st.t; pending = true; prevB = b; prevU = u; buys.push(Math.round(st.t)); }
  }
  for (const k of Object.keys(S.PROFILES[profile])) delete S.PROFILES[profile][k]; Object.assign(S.PROFILES[profile], saved);
  return { min: st.t / 60, done: st.done, affGap, gapAt, buyGap, spills: st.stats.spills, padT: st.padT };
}
const V = [['novice', { upgMax: 0.6 }, 'novice upgMax0.6'], ['novice', {}, 'novice default'], ['novice', { upg: null }, 'novice no-upgrades'], ['expert', {}, 'expert'], ['expert', { upg: null }, 'expert no-upgrades']];
for (const [p, patch, name] of V) {
  const R = []; for (let s = 1; s <= SEEDS; s++) R.push(run(p, s, patch));
  const avg = k => R.reduce((a, r) => a + r[k], 0) / R.length, mx = k => Math.max(...R.map(r => r[k]));
  const worst = R.reduce((a, r) => r.affGap > a.affGap ? r : a);
  console.log(name.padEnd(20), JSON.stringify({ finished: R.filter(r => r.done).length, avgMin: +avg('min').toFixed(2), min: +Math.min(...R.map(r => r.min)).toFixed(2), max: +mx('min').toFixed(2), spills: +avg('spills').toFixed(1),
    affGapMax: +mx('affGap').toFixed(1), affGapAvg: +avg('affGap').toFixed(1), over45: R.filter(r => r.affGap > 45).length, worstGapStartsAt: Math.round(worst.gapAt), buyGapMax: +mx('buyGap').toFixed(1),
    padAvg: [0, 1, 2, 3, 4, 5, 6, 7].map(i => Math.round(R.reduce((a, r) => a + r.padT[i], 0) / R.length)) }));
}
