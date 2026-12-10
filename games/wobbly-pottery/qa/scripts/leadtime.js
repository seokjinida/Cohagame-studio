// Warning lead time before spills: for each spill in QA novice/careless full games, time since r last crossed 0.6 (yellow) and 0.85 (red).
const { S } = require('./drivers'); const { play } = require('./fullgame');
const orig = S.step; let yT = null, rT = null, prevR = 0, leads = [];
S.step = (st, inp, dt) => { const sp = st.stats.spills; orig(st, inp, dt); const r = S.risk(st);
  if (st.stats.spills > sp) { leads.push([yT == null ? null : st.t - yT, rT == null ? null : st.t - rT]); yT = rT = null; prevR = r; return; }
  if (r >= 0.6 && prevR < 0.6) yT = st.t; if (r >= 0.85 && prevR < 0.85) rT = st.t; if (r < 0.5) { yT = null; rT = null; }
  prevR = r; };
for (const sty of ['novice', 'careless']) { leads = []; for (let s = 1; s <= 10; s++) play(sty, s, 'cheap60');
  const y = leads.map(l => l[0]).filter(v => v != null).sort((a, b) => a - b), r = leads.map(l => l[1]).filter(v => v != null).sort((a, b) => a - b), q = (a, p) => +a[Math.floor(p * (a.length - 1))].toFixed(2);
  console.log(sty, 'spills', leads.length, 'yellow->spill s: median', q(y, 0.5), 'p10', q(y, 0.1), 'p90', q(y, 0.9), '| red->spill: median', q(r, 0.5), 'p10', q(r, 0.1), 'p90', q(r, 0.9), '| share with red >= 0.25 s before', (r.filter(v => v >= 0.25).length / r.length).toFixed(2)); }
