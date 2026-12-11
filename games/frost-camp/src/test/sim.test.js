// Rules and balance tests for frost-camp (Node, no browser). Usage: node test/sim.test.js [--quick] [--json out.json]
const fs = require('fs'), path = require('path');
const { load, grab } = require('./load-sim');
const S = load(), C = S.CFG;
const quick = process.argv.includes('--quick');
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const N = quick ? 5 : 20;
let fails = 0; const results = {};
function check(id, name, ok, detail) { results[id] = { name, ok, detail }; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const median = a => { const b = a.slice().sort((x, y) => x - y); return b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; };
const t0 = Date.now();

// ---- meta module is byte-identical to games/_common/meta.js ----
const meta = fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '_common', 'meta.js'), 'utf8');
check('M', 'GameMeta 블록이 _common/meta.js와 같음', grab('gm-meta') === meta);

// ---- layout sanity ----
const L = S.LAYOUT, objs = L.trees.concat(L.rocks, L.crates);
check('L1', '나무·바위·상자가 맵 안, 화로 2.8m 밖', objs.every(o => Math.hypot(o.x, o.z) < C.mapR - 0.3 && Math.hypot(o.x, o.z) > 2.7), `${L.trees.length} trees, ${L.rocks.length} rocks, ${L.crates.length} crates`);
check('L2', '시작 땅(Lv0)에 나무 6그루 이상', L.trees.filter(t => Math.hypot(t.x, t.z) < C.radii[0] - 0.2).length >= 6);

// ---- core rules ----
{ // feeding: log -> heat +1, fuel +perLog; stones are not fed
  const st = S.create(1); st.p.stack = ['stone', 'log', 'log']; st.p.x = 0; st.p.z = 1.6; st.fuel = 10;
  for (let i = 0; i < 60; i++) S.step(st, { x: 0, z: 0 }, 1 / 60);
  check('R1', '화로: 장작만 들어가고 장작 1개 = 온기 +1, 연료 +' + C.fuel.perLog, st.heat === 2 && st.p.stack.join() === 'stone' && Math.abs(st.fuel - (10 + 2 * C.fuel.perLog - 1 * C.fuel.burnDay)) < 0.2, `heat ${st.heat}, fuel ${st.fuel.toFixed(2)}`);
}
{ // fuel < full shrinks the warm circle, melted land stays
  const st = S.create(1); st.fuel = C.fuel.max; const r1 = S.effR(st); st.fuel = 0; const r0 = S.effR(st);
  check('R2', '연료 0이면 온기 원이 0.4배(녹은 땅은 그대로)', Math.abs(r1 - C.radii[0]) < 1e-6 && Math.abs(r0 - Math.max(2.5, C.radii[0] * C.fuel.ember)) < 1e-6 && st.thawR === C.radii[0], `${r1} -> ${r0}`);
}
{ // cold: outside warm circle -> faint after ~9 s, lose half the stack, back at the fire
  const st = S.create(1); st.level = 3; st.thawR = C.radii[3]; st.fuel = 0; st.p.x = 8; st.p.z = 0; st.p.stack = Array(6).fill('log'); let t = 0;
  while (st.stats.faints === 0 && t < 30) { S.step(st, { x: 0, z: 0 }, 1 / 30); t += 1 / 30; }
  check('R3', '추위: 원 밖 약 9초 → 꽁꽁, 등짐 절반 잃고 화로 옆으로', st.stats.faints === 1 && t > 8 && t < 10.5 && st.p.stack.length === 3 && Math.hypot(st.p.x, st.p.z) < 3, `t=${t.toFixed(1)}s stack ${st.p.stack.length}`);
}
{ // fire out during a storm halves level progress, never the level
  const st = S.create(1); st.level = 4; st.thawR = C.radii[4]; st.heat = 6; S.startDusk(st); st.storm.t = 0.001; st.fuel = 1;
  for (let i = 0; i < 120; i++) S.step(st, { x: 0, z: 0 }, 1 / 60);
  check('R4', '눈보라 중 불 꺼짐: 그 Lv 진행만 절반, Lv 유지', st.level === 4 && st.heat === 3 && st.storm.failed, `heat ${st.heat}`);
}
{ // walls stop wolves from their side; towers shoot; player bonks
  const st = S.create(1); st.level = 4; st.thawR = C.radii[4]; st.pads[C.pads.findIndex(p => p.id === 'wall0')].lvl = 1; S.startDusk(st); st.storm.t = 0.001; S.step(st, {}, 1 / 60); st.storm.spawn = [];
  const w = C.pads.find(p => p.id === 'wall0'); st.wolves.push({ x: Math.cos(w.a) * 14, z: Math.sin(w.a) * 14, a: w.a, st: 'come', t: 0, id: 99 });
  st.p.x = -10; st.p.z = 10;
  let walled = false; for (let i = 0; i < 400; i++) { S.step(st, { x: 0, z: 0 }, 1 / 60); if (st.wolves.some(q => q.id === 99 && q.st === 'scratch')) walled = true; }
  check('R5', '울타리 방향 늑대는 울타리에서 멈춤', walled);
}
{ // workers: only fuel, never heat
  const st = S.create(1); S.applyPreset(st, 'mid'); st.p.x = 12; st.p.z = 0; const h0 = st.heat, f0 = st.fuel; st.fuel = 20;
  let fed = 0; for (let i = 0; i < 60 * 30; i++) { const f = st.fuel; S.step(st, { x: 0, z: 0 }, 1 / 60); if (st.fuel > f + 1) fed++; }
  check('R6', '나무꾼 장작은 연료만 채움(온기 +0)', st.heat === h0 && fed > 0, `worker feeds ${fed}`);
}

// ---- bots ----
const nov = [], eff = [];
for (let s = 1; s <= N; s++) nov.push(S.runBot('novice', 1500, { seed: s }));
for (let s = 1; s <= N; s++) eff.push(S.runBot('efficient', 1500, { seed: s }));
const novT = nov.map(r => r.done ? r.doneT / 60 : 99), effT = eff.map(r => r.done ? r.doneT / 60 : 99);
check('2', `첫 온기 Lv 상승 중앙값 ≤ 60초 (novice ${N}시드)`, median(nov.map(r => r.firstLevelT || 999)) <= 60, `median ${median(nov.map(r => r.firstLevelT || 999)).toFixed(1)}s, max ${Math.max(...nov.map(r => r.firstLevelT || 999)).toFixed(1)}s`);
check('8', `완성 시간 중앙값 9.5~12.5분 (novice ${N}시드)`, nov.every(r => r.done) && median(novT) >= 9.5 && median(novT) <= 12.5, `median ${median(novT).toFixed(2)}분, 범위 ${Math.min(...novT).toFixed(2)}~${Math.max(...novT).toFixed(2)}`);
const gaps = nov.map(r => r.maxGap);
check('10', '정체 구간 ≤ 45초 (novice 모든 시드)', Math.max(...gaps) <= 45, `max ${Math.max(...gaps).toFixed(1)}s (seed ${gaps.indexOf(Math.max(...gaps)) + 1}), median ${median(gaps).toFixed(1)}s`);
const storms = [0, 1, 2].map(k => nov.filter(r => r.storms[k] === true).length / nov.filter(r => r.storms.length > k).length);
check('11', '눈보라별 첫 시도 생존 ≥ 85% (novice)', storms.every(x => x >= 0.85), storms.map((x, k) => `${k + 1}: ${(x * 100).toFixed(0)}%`).join(', '));
check('13', 'efficient가 novice보다 빠름', median(effT) < median(novT), `efficient median ${median(effT).toFixed(2)}분`);
// idle / campfire: no progress without logs
const idle = S.runBot('idle', 600, { seed: 1 }), camp = S.runBot('campfire', 600, { seed: 1 });
check('9', '방치·화로 옆 대기 10분: 온기 Lv 0, 건설 0', idle.level === 0 && idle.builds === 0 && camp.level === 0 && camp.builds === 0, `idle Lv${idle.level}/${idle.builds}, campfire Lv${camp.level}/${camp.builds}`);

// ---- upgrade feel (D-004) ----
function timeToLogs(axeLvl, n) { const st = S.create(1); const i = C.pads.findIndex(p => p.id === 'axe'); st.pads[i].lvl = axeLvl; st.pads[0].lvl = 3; const t = st.trees[0]; st.p.x = t.x + 1.0; st.p.z = t.z; let tm = 0; while (st.p.stack.length < n && tm < 60) { S.step(st, { x: 0, z: 0 }, 1 / 60); tm += 1 / 60; if (!t.alive) { t.alive = true; t.logs = 3; } } return tm; }
const ax0 = timeToLogs(0, 6), ax1 = timeToLogs(1, 6), ax3 = timeToLogs(3, 6);
check('12a', '도끼 Lv1: 장작 1개당 시간 30% 이상 감소', ax1 <= ax0 * 0.7, `${(ax0 / 6).toFixed(2)}s → ${(ax1 / 6).toFixed(2)}s (Lv3 ${(ax3 / 6).toFixed(2)}s)`);
function perTrip(bag) { let fed = 0, trips = 0; for (let s = 1; s <= 5; s++) { const r = S.runBot('efficient', 200, { seed: s, keepState: true, setup: st => { st.pads[0].lvl = bag; } }); fed += r.stats.fed; } return fed; }
check('12b', '배낭 Lv1: 용량 6 → 10, 같은 시간 넣는 장작 증가', C.cap[1] > C.cap[0] && perTrip(1) > perTrip(0), `200초 효율 봇 5시드 넣은 장작 ${perTrip(0)} → ${perTrip(1)}`);
function reachRatio(towers) {
  let reached = 0, total = 0;
  for (let s = 1; s <= 20; s++) {
    const st = S.create(s); S.applyPreset(st, 'storm'); st.heat = 0;
    if (towers) C.pads.forEach((d, i) => { if (d.id === 'tower0' || d.id === 'tower1') { st.level = Math.max(st.level, d.lv); st.pads[i].lvl = 1; } });
    st.thawR = C.radii[st.level]; S.startDusk(st); st.storm.t = 0.001; st.p.x = 0; st.p.z = -20; st.fuel = 60;
    for (let i = 0; i < 50 * 30; i++) { S.step(st, { x: 0, z: 0 }, 1 / 30); st.p.cold = 0; st.fuel = 60; }
    reached += st.stats.wolvesReached; total += C.storm.wolves[0];
  }
  return reached / total;
}
const r0 = reachRatio(false), r1 = reachRatio(true);
check('12c', '망루 2개: 화로에 닿는 늑대 비율 감소', r1 < r0, `${(r0 * 100).toFixed(0)}% → ${(r1 * 100).toFixed(0)}%`);

// ---- save round trip ----
{
  const r = S.runBot('novice', 300, { seed: 3, keepState: true }); const st = r.st;
  const d = JSON.parse(JSON.stringify(S.toSave(st))), st2 = S.fromSave(d, 9);
  const same = st2.level === st.level && st2.heat === st.heat && Math.abs(st2.fuel - st.fuel) < 1e-9 && JSON.stringify(st2.pads.map(p => [p.lvl, p.paid])) === JSON.stringify(st.pads.map(p => [p.lvl, p.paid])) && st2.workers.length === st.workers.length && st2.p.stack.join() === st.p.stack.join();
  const bad = S.fromSave({ level: 'x', pos: [NaN, 1], stack: ['log', 'bomb'], pads: [{ lvl: 99 }] }, 1);
  check('14', '저장 왕복(온기 Lv·발판·연료·등짐) + 깨진 저장 복구', same && bad.level === 0 && bad.p.stack.join() === 'log' && bad.pads[0].lvl === C.pads[0].levels.length, `Lv${st.level} heat ${st.heat}`);
}

const summary = { n: N, novice: { median: median(novT), min: Math.min(...novT), max: Math.max(...novT), firstLevelMedian: median(nov.map(r => r.firstLevelT)), maxGap: Math.max(...gaps), storms }, efficient: { median: median(effT) }, perSeed: nov.map((r, i) => ({ seed: i + 1, min: +(r.doneT / 60).toFixed(2), maxGap: +r.maxGap.toFixed(1), storms: r.storms, faints: r.stats.faints, wolvesReached: r.stats.wolvesReached })) };
console.log(JSON.stringify(summary.novice), 'efficient', summary.efficient.median.toFixed(2), `(${((Date.now() - t0) / 1000).toFixed(1)}s)`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ results, summary }, null, 1));
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
