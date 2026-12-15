// QA independent: human-like player ~60% holding with breaks (+ occasional long breaks)
const { load } = require('/home/user/game-studio/games/dream-dig/src/test/load-sim.js');
const S = load(), C = S.CFG;
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; };
function run(seed, variant) {
  const st = S.create(seed), R = S.rng(seed * 7919 + 13), rr = (a, b) => a + (b - a) * R();
  let dig = true, until = rr(3, 15), buyAt = -1, held = 0;
  const ev = [0];
  while (!st.complete && st.t < 5400) {
    if (st.t >= until) { dig = !dig; if (dig) until = st.t + rr(3, 15); else until = st.t + (R() < variant.longP ? rr(20, 45) : rr(2, 8)); }
    const inp = { dig };
    let can = null, bc = Infinity; for (const id of C.order) { const c = S.cost(st, id); if (c != null && c <= st.frags && c < bc) { bc = c; can = id; } }
    if (can && buyAt < 0) buyAt = st.t + rr(3, 15); if (!can) buyAt = -1;
    if (can && buyAt >= 0 && st.t >= buyAt) { inp.buy = can; buyAt = -1; }
    const L0 = st.layer; S.step(st, inp, C.dt); if (dig) held += C.dt;
    for (const e of st.events) if (e.type === 'afford' || e.type === 'layer') ev.push(st.t);
    st.events.length = 0;
  }
  const at = [0, ...st.stats.affords.map(a => a.t)], gaps = []; for (let i = 1; i < at.length; i++) gaps.push(at[i] - at[i - 1]);
  ev.push(st.endT || st.t); ev.sort((a, b) => a - b); let dead = 0; for (let i = 1; i < ev.length; i++) dead = Math.max(dead, ev[i] - ev[i - 1]);
  const L = st.stats.layerT.concat([st.endT]), lt = []; for (let i = 1; i < L.length; i++) lt.push(L[i] - L[i - 1]);
  const big = []; for (let i = 1; i < at.length; i++) if (at[i]-at[i-1] > 75) big.push(`${(at[i-1]/60).toFixed(1)}분→${st.stats.affords[i-1].id}${st.stats.affords[i-1].lv+1}(${(at[i]-at[i-1]).toFixed(0)}s)`); if (variant.longP===0 && big.length) console.log(seed, big.join(" ")); return { end: st.endT || Infinity, ratio: held / st.t, gmed: med(gaps), gmax: Math.max(...gaps), lmed: med(lt), lmin: Math.min(...lt), lmax: Math.max(...lt), dead };
}
for (const [name, v] of [['human60', { longP: 0 }], ['human60+longbreaks', { longP: 0.15 }]]) {
  const rs = []; for (let s = 1; s <= 20; s++) rs.push(run(s, v));
  const f = k => `${med(rs.map(r => r[k])).toFixed(1)} (${Math.min(...rs.map(r => r[k])).toFixed(1)}~${Math.max(...rs.map(r => r[k])).toFixed(1)})`;
  console.log(name, '| hold비율', f('ratio'), '| 완주분', med(rs.map(r => r.end / 60)).toFixed(2), `(${Math.min(...rs.map(r => r.end / 60)).toFixed(2)}~${Math.max(...rs.map(r => r.end / 60)).toFixed(2)})`,
    '| 업글간격 중앙', f('gmed'), '| 업글간격 최대', f('gmax'), '| 꿈중앙(분)', (med(rs.map(r => r.lmed)) / 60).toFixed(2), `꿈 범위 ${(Math.min(...rs.map(r => r.lmin)) / 60).toFixed(2)}~${(Math.max(...rs.map(r => r.lmax)) / 60).toFixed(2)}`, '| 무사건최대(업글/꿈)', f('dead'), '| >75s 시드', rs.filter(r => r.gmax > 75).length);
}
// idle-only and active-vs-idle ratio per level
const idle = []; for (let s = 1; s <= 20; s++) idle.push(S.run('idle-only', s, 9000).endT / 60);
console.log('idle-only 완주분 중앙', med(idle).toFixed(1));
