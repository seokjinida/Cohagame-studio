// Progression and rule tests for dream-dig (Node, no browser). Usage: node test/sim.test.js [--quick] [--json out.json]
const fs = require('fs'), path = require('path');
const { load, grab } = require('./load-sim');
const S = load(), C = S.CFG;
const quick = process.argv.includes('--quick'), N = quick ? 5 : 20;
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
let fails = 0; const results = {};
function check(id, name, ok, detail) { results[id] = { name, ok, detail }; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; };
const mn = x => (x / 60).toFixed(2), f0 = x => x.toFixed(0), f1 = x => x.toFixed(1);
function stepN(st, n, inp) { const ev = []; for (let i = 0; i < n; i++) { S.step(st, inp, C.dt); ev.push(...st.events); st.events.length = 0; } return ev; }
function runFull(profile, seed, maxT) {
  const st = S.create(seed), bot = S.makeBot(profile, seed), track = []; let nextT = 0;
  while (!st.complete && st.t < (maxT || 5400)) { S.step(st, S.botInput(st, bot), C.dt); st.events.length = 0; if (st.t >= nextT) { track.push({ t: st.t, layer: st.layer, act: S.speed(st, true), idle: S.speed(st, false), inc: S.speed(st, true) * S.fpm(st) }); nextT += 5; } }
  const at = [0, ...st.stats.affords.map(a => a.t)], gaps = []; for (let i = 1; i < at.length; i++) gaps.push(at[i] - at[i - 1]);
  const L = st.stats.layerT.concat(st.complete ? [st.endT] : []), lt = []; for (let i = 1; i < L.length; i++) lt.push(L[i] - L[i - 1]);
  return { st, gaps, lt, track, end: st.complete ? st.endT : Infinity };
}
check('P8', 'GameMeta 블록이 _common/meta.js와 바이트 단위로 같음', grab('gm-meta') === fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '_common', 'meta.js'), 'utf8'));
// ---- rules ----
{
  const st = S.create(1); const e1 = stepN(st, 30, { dig: true }); const d1 = st.depth;
  const s2 = S.create(1); stepN(s2, 30, {}); const d2 = s2.depth;
  const s3 = S.create(1); let taps = 0; for (let i = 0; i < 30; i++) { S.step(s3, { tap: i % 6 === 0 }, C.dt); s3.events.length = 0; } const d3 = s3.depth;
  check('R1', '누르기 = 드릴+두더지, 방치 = 두더지만, 연타 ≈ 누르기', Math.abs(d1 - (1 + 0.12) * 1.35) < 0.05 && Math.abs(d2 - 0.12 * 1.35) < 0.02 && d3 > d1 * 0.8 && d3 <= d1 * 1.05, `1초: 누르기 ${d1.toFixed(2)}m, 방치 ${d2.toFixed(2)}m, 0.2초마다 탭 ${d3.toFixed(2)}m`);
  const st4 = S.create(1); st4.frags = 1e9; const ok = S.buy(st4, 'power'), lv = st4.lv.power; const bad = S.create(1); const ok2 = S.buy(bad, 'power');
  for (let i = 0; i < 9; i++) S.buy(st4, 'width'); check('R2', '업그레이드: 돈이 있으면 사고, 없으면 못 사고, 최대 레벨에서 멈춤', ok && lv === 1 && !ok2 && st4.lv.width === C.up.width.values.length - 1, `power ${lv}, 무일푼 ${ok2}, width 최대 ${st4.lv.width}`);
  const st5 = S.create(3); st5.depth = S.starts[1] - 0.01; st5.layer = 0; st5.band = Math.floor(S.depthToPx(st5.depth) / C.bandPx); const ev = stepN(st5, 3, { dig: true });
  check('R3', '꿈 경계를 넘으면 layer 이벤트, 띠마다 rip 이벤트', ev.some(e => e.type === 'layer') && st5.layer === 1 && stepN(S.create(1), 30 * 30, { dig: true }).some(e => e.type === 'rip'), `layer ${st5.layer}`);
  const st6 = S.create(4); st6.lv.magnet = 0; const r0 = S.reach(st6); st6.lv.magnet = 2; st6.lv.width = 2; const r2 = S.reach(st6);
  check('R4', '줍는 거리 = 구멍 반폭 + 자석', r0 === C.shaftHalfPx && Math.abs(r2 - (C.shaftHalfPx * 2.1 + 130)) < 1e-6, `Lv0 ${r0}px → 최대 ${f0(r2)}px`);
  const st7 = S.create(5); st7.depth = S.starts[5] + 10; st7.layer = 5; const sp = []; for (let i = 0; i < 90; i++) { sp.push(S.speed(st7, true)); S.step(st7, { dig: true }, C.dt); st7.events.length = 0; }
  check('R5', '심장 꿈: 2.2초마다 0.45초 동안 ×1.9', Math.max(...sp) / Math.min(...sp) > 1.85, `최고/최저 ${f1(Math.max(...sp))}/${f1(Math.min(...sp))}`);
}
// ---- progression (bots, N seeds) ----
const R = {}; for (const p of ['novice-active', 'slow-novice', 'efficient', 'idle-only']) { R[p] = []; for (let s = 1; s <= (p === 'idle-only' ? Math.min(N, 5) : N); s++) R[p].push(runFull(p, s, p === 'idle-only' ? 7200 : 3600)); }
{
  const nv = R['novice-active'], ends = nv.map(r => r.end), m = med(ends);
  check('P1', `초보 완주 중앙값 9.5~12.5분, ${N}시드 모두 9~13.5분`, m >= 570 && m <= 750 && ends.every(e => e >= 540 && e <= 810), `중앙값 ${mn(m)}분, 범위 ${mn(Math.min(...ends))}~${mn(Math.max(...ends))}분`);
  const gm = nv.map(r => med(r.gaps)), gx = nv.map(r => Math.max(...r.gaps));
  check('P2', '초보: 새 업그레이드 간격 중앙값 30~60초, 최대 ≤75초 (모든 시드)', med(gm) >= 30 && med(gm) <= 60 && Math.max(...gx) <= 75, `중앙값 ${f1(med(gm))}초(시드별 ${f1(Math.min(...gm))}~${f1(Math.max(...gm))}), 최대 ${f1(Math.max(...gx))}초, 업그레이드 ${nv[0].gaps.length}개`);
  const lt = [].concat(...nv.map(r => r.lt));
  check('P3', '초보: 꿈 하나 중앙값 1.5~2.5분, 모든 꿈 1~3분', med(lt) >= 90 && med(lt) <= 150 && lt.every(x => x >= 60 && x <= 180), `중앙값 ${mn(med(lt))}분, 범위 ${mn(Math.min(...lt))}~${mn(Math.max(...lt))}분 / 꿈별(시드1) ${nv[0].lt.map(mn).join(', ')}`);
  const tr = nv[0].track, inc0 = tr[1].inc, inc1 = tr[tr.length - 1].inc, costs = [].concat(...C.order.map(id => C.up[id].costs));
  check('P4', '숫자가 커진다: 초당 조각 ×1000 이상, 가격 3자리 → 7자리', inc1 / inc0 >= 1000 && Math.min(...costs) < 1000 && Math.max(...costs) >= 1e6, `초당 ${f0(inc0)} → ${f0(inc1)} (×${f0(inc1 / inc0)}), 가격 ${Math.min(...costs)} ~ ${Math.max(...costs)}`);
  const idle = R['idle-only'], ie = med(idle.map(r => r.end)), at10 = idle.map(r => r.track.find(x => x.t >= 600).layer), ratio = Math.min(...[].concat(...nv.map(r => r.track.map(x => x.act / x.idle))));
  check('P5', '방치만: 완주 ≥ 초보 × 2.5, 10분에 2번째 꿈 못 넘김, 직접 ÷ 방치 ≥ 2.5', ie >= m * 2.5 && at10.every(l => l <= 1) && ratio >= 2.5, `방치 완주 ${mn(ie)}분(×${f1(ie / m)}), 10분 때 꿈 ${at10.map(l => l + 1).join('/')}번째, 직접÷방치 최저 ×${f1(ratio)}`);
  const sl = med(R['slow-novice'].map(r => r.end)), ef = med(R['efficient'].map(r => r.end));
  check('P6', '느린 초보 ≤ 16분, 효율 ≥ 7분', Math.max(...R['slow-novice'].map(r => r.end)) <= 960 && Math.min(...R['efficient'].map(r => r.end)) >= 420, `느린 초보 중앙값 ${mn(sl)}분(최대 ${mn(Math.max(...R['slow-novice'].map(r => r.end)))}), 효율 ${mn(ef)}분`);
  // every upgrade level improves its own number by >= 10%
  const bad = []; for (const id of C.order) { const v = C.up[id].values; for (let i = 1; i < v.length; i++) { const a = id === 'magnet' ? C.shaftHalfPx + v[i - 1] : v[i - 1], b = id === 'magnet' ? C.shaftHalfPx + v[i] : v[i]; if (b / a < 1.1) bad.push(id + i); } }
  // and is felt in play: a novice with the upgrade vs without (same seed, 60 s after the purchase moment)
  const felt = {}; for (const id of C.order) { const a = S.create(7), b = S.create(7); a.frags = b.frags = 0; b.lv[id] = 1; stepN(a, 1800, { dig: true }); stepN(b, 1800, { dig: true }); felt[id] = id === 'magnet' ? b.stats.finds / Math.max(1, a.stats.finds) : b.total / a.total; }
  check('P7', '업그레이드 한 단계마다 자기 수치 +10% 이상, 첫 단계를 사면 60초 플레이에서 체감', bad.length === 0 && Object.values(felt).every(x => x >= 1.1), `미달 ${bad.join(',') || '없음'} / 60초 효과: ${Object.entries(felt).map(([k, v]) => k + ' ×' + v.toFixed(2)).join(', ')}`);
  const fd = nv.map(r => r.st.stats.finds), ks = nv.map(r => r.st.keepsakes.length);
  check('P9', '발견물: 초보가 꿈마다 줍고 기념품 6개를 모두 얻음', ks.every(k => k === 6) && Math.min(...fd) >= 30, `주운 발견물 중앙값 ${med(fd)}개(최소 ${Math.min(...fd)}), 기념품 ${Math.min(...ks)}~${Math.max(...ks)}개, 별자리 ${nv[0].st.constellations}개`);
  results.summary = { novice: ends, slow: R['slow-novice'].map(r => r.end), efficient: R['efficient'].map(r => r.end), idle: idle.map(r => r.end), gapsMedian: gm, gapsMax: gx };
}
// P10: human-like player (same model as qa/scripts/human.js: hold 3–15 s, rest 2–8 s, buys cheapest 3–15 s after it is affordable)
{
  function human(seed) { const st = S.create(seed), R = S.rng(seed * 7919 + 13), rr = (a, b) => a + (b - a) * R(); let dig = true, until = rr(3, 15), buyAt = -1;
    while (!st.complete && st.t < 5400) { if (st.t >= until) { dig = !dig; until = st.t + (dig ? rr(3, 15) : (R() < 0 ? 0 : rr(2, 8))); } const inp = { dig }; let can = null, bc = Infinity; for (const id of C.order) { const c = S.cost(st, id); if (c != null && c <= st.frags && c < bc) { bc = c; can = id; } }
      if (can && buyAt < 0) buyAt = st.t + rr(3, 15); if (!can) buyAt = -1; if (can && buyAt >= 0 && st.t >= buyAt) { inp.buy = can; buyAt = -1; } S.step(st, inp, C.dt); st.events.length = 0; }
    const at = [0, ...st.stats.affords.map(a => a.t)], g = []; for (let i = 1; i < at.length; i++) g.push(at[i] - at[i - 1]); return { end: st.endT, gmax: Math.max(...g), gmed: med(g) }; }
  const hs = []; for (let s = 1; s <= 20; s++) hs.push(human(s)); const ok = hs.filter(r => r.gmax <= 75).length;
  check('P10', '사람형(60% 누르기) 봇: 업그레이드 간격 ≤75초가 20시드 중 18 이상', ok >= 18, `${ok}/20 시드, 최대 ${f1(Math.max(...hs.map(r => r.gmax)))}초, 간격 중앙값 ${f1(med(hs.map(r => r.gmed)))}초, 완주 ${mn(med(hs.map(r => r.end)))}분`);
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1));
console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
