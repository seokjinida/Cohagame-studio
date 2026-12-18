// QA loop analysis for alley-cats-2 on the human-like novice bot (src/test/human.js), seeds 1-40.
// - action mix per minute (pick/place/take/craft/play/snack/pet/assign) and where items come from (walk pickup vs worker)
// - share of play time the goal line shows a recipe hint (S.hintOn), excluding the first cat (tutorial)
// - when new content opens (taste types, worker slots, gates, new pieces)
// Usage: node games/alley-cats-2/qa/tools/loop.js [seeds=40]
const H = require('path').resolve(__dirname, '../../src/test') + '/';
const HM = require(H + 'human.js'), S = HM.S, C = S.CFG;
const N = +(process.argv[2] || 40);
const step0 = S.step; let cur = null;
S.step = (st, dt) => {
  const r = step0(st, dt);
  if (cur) {
    for (const e of st.events) { cur.ev[e.type] = (cur.ev[e.type] || 0) + 1; const m = Math.floor(st.t / 60); (cur.byMin[m] = cur.byMin[m] || {})[e.type] = (cur.byMin[m][e.type] || 0) + 1;
      if (['type', 'slot', 'unlock', 'newFurn', 'arrive'].includes(e.type)) cur.opens.push([Math.round(st.t), e.type, e.k || e.f || e.slot || e.area || e.cat || '']); }
    const g = S.goal(st);
    if (g && S.housed(st) >= 1 && !st.complete) { cur.goalT += dt; if (S.hintOn(st, g.cat)) cur.hintT += dt; }
    if (st.play) cur.playT += dt;
  }
  return r;
};
const rows = [];
for (let s = 1; s <= N; s++) { cur = { ev: {}, byMin: {}, opens: [], goalT: 0, hintT: 0, playT: 0 }; const r = HM.runHuman(s); cur.min = r.min; rows.push(cur); }
const avg = f => rows.reduce((a, r) => a + f(r), 0) / rows.length;
const K = ['pick', 'work', 'place', 'take', 'craft', 'playStart', 'heart', 'pet', 'assign', 'arrive'];
console.log(`novice seeds 1-${N}, mean length ${avg(r => r.min).toFixed(2)} min`);
console.log('mean events per run: ' + K.map(k => `${k} ${avg(r => r.ev[k] || 0).toFixed(1)}`).join(', '));
console.log(`items: walk pickups ${avg(r => r.ev.pick || 0).toFixed(1)} vs worker deliveries ${avg(r => r.ev.work || 0).toFixed(1)} (worker share ${(100 * avg(r => (r.ev.work || 0) / ((r.ev.work || 0) + (r.ev.pick || 0)))).toFixed(0)}%)`);
console.log(`goal-line hint shown ${(100 * avg(r => r.hintT / Math.max(1, r.goalT))).toFixed(0)}% of goal time after the first cat (min ${(100 * Math.min(...rows.map(r => r.hintT / r.goalT))).toFixed(0)}%, max ${(100 * Math.max(...rows.map(r => r.hintT / r.goalT))).toFixed(0)}%)`);
console.log(`mini-game time ${avg(r => r.playT).toFixed(0)} s per run`);
console.log('per-minute mix (mean over runs): ');
for (let m = 0; m < 12; m++) console.log(`  min ${m}: ` + K.map(k => `${k} ${avg(r => (r.byMin[m] || {})[k] || 0).toFixed(1)}`).join(' '));
const first = {}; for (const r of rows) for (const [t, ty, k] of r.opens) { const key = ty + ':' + k; (first[key] = first[key] || []).push(t); }
const med = a => { a = a.slice().sort((x, y) => x - y); return a[a.length >> 1]; };
console.log('content opening (median s, runs): ' + Object.entries(first).filter(([k]) => !k.startsWith('arrive')).sort((a, b) => med(a[1]) - med(b[1])).map(([k, v]) => `${k}@${med(v)}(${v.length})`).join(' '));
