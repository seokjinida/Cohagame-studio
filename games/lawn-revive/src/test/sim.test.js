// Rules and balance tests for lawn-revive (Node, no browser). Usage: node test/sim.test.js [--quick] [--json out.json]
const fs = require('fs'), path = require('path');
const { load, grab } = require('./load-sim');
const S = load(), C = S.CFG, L = S.LAYOUT;
const quick = process.argv.includes('--quick');
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const N = quick ? 5 : 20;
let fails = 0; const results = {};
function check(id, name, ok, detail) { results[id] = { name, ok, detail }; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const median = a => { const b = a.slice().sort((x, y) => x - y); return b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; };
const f1 = x => x.toFixed(1), t0 = Date.now();

check('15', 'GameMeta 블록이 _common/meta.js와 같음', grab('gm-meta') === fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '_common', 'meta.js'), 'utf8'));
// ---- layout ----
check('L1', '깜짝 발견은 구역 안, 발판에서 1.8m 밖, 구역마다 장난감·고양이·요정 1개씩, 동전 꾸러미는 25% 이하', L.items.every(it => { const z = C.zones[it.zone]; return it.x > z.x0 && it.x < z.x1 && it.z > z.z0 && it.z < z.z1 && L.pads.every(p => Math.hypot(p.x - it.x, p.z - it.z) >= 1.8); }) && L.items.filter(i => i.type === 'coin').length <= L.items.length * 0.25 && C.zones.every((z, k) => ['toy', 'cat', 'gnome'].every(t => L.items.filter(i => i.zone === k && i.type === t).length === 1)), `${L.items.length} items (coin ${L.items.filter(i => i.type === 'coin').length}), per zone ${C.zones.map((z, k) => L.items.filter(i => i.zone === k).length).join('/')}`);
// ---- core rules ----
{ // mowing cuts exactly the swept capsule and fills the hopper
  const st = S.create(1); st.p.x = 10; st.p.z = 38; st.p.a = 0;
  for (let i = 0; i < 30; i++) S.step(st, { x: 1, z: 0 }, 1 / 30);
  const zs = st.zones[0], w = S.width(st);
  let stray = 0; for (let c = 0; c < st.cut.length; c++) if (st.cut[c]) { const [x, z] = S.cellXZ(c); if (Math.abs(z - 38) > w / 2 + 0.01) stray++; }
  check('R1', '깎기: 지나간 폭 안의 칸만 깎이고 수거통이 참', zs.n > 0 && stray === 0 && Math.abs(st.p.hopper - zs.n * C.cell * C.cell * C.zones[0].dens) < 1e-6, `cells ${zs.n}, hopper ${st.p.hopper.toFixed(2)}, stray ${stray}`);
}
{ // full hopper: no more cutting, a 'full' event
  const st = S.create(1); st.p.x = 10; st.p.z = 38; st.p.a = 0; st.p.hopper = S.cap(st); let full = 0;
  for (let i = 0; i < 30; i++) { S.step(st, { x: 1, z: 0 }, 1 / 30); full += st.events.filter(e => e.type === 'full').length; st.events.length = 0; }
  check('R2', '수거통 가득이면 더 깎지 않고 가득 이벤트', st.zones[0].n === 0 && full >= 1, `cut ${st.zones[0].n}, full events ${full}`);
}
{ // unload -> bales -> pay -> build
  const st = S.create(1); st.p.hopper = 25; st.p.x = C.baler.x; st.p.z = C.baler.z + 1.8; let t = 0;
  while (t < 3) { S.step(st, {}, 1 / 30); t += 1 / 30; }
  const b1 = st.p.bales, buf1 = st.baler.buf;
  const pi = L.pads.findIndex(p => p.id === 'mailbox'); st.pads[pi].revealed = true; st.p.bales = L.pads[pi].cost + 1; st.p.x = L.pads[pi].x; st.p.z = L.pads[pi].z - 1.2;
  for (let i = 0; i < 60; i++) S.step(st, {}, 1 / 30);
  check('R3', `비우기: 10단위 = 건초 1개(남는 단위는 압축기에 남음), 발판에 서면 건초를 내고 다 내면 완성`, b1 === 2 && Math.abs(buf1 - 5) < 1e-6 && st.pads[pi].built && st.p.bales === 1, `bales ${b1}, buf ${buf1.toFixed(1)}, built ${st.pads[pi].built}`);
}
{ // zone 90% -> 100%, sweep, cine, next zone opens; milestones each 25%
  const st = S.create(1); const k = 0, cells = L.zoneCells[k]; let ms = 0, restore = null;
  for (const c of cells.slice(0, Math.ceil(cells.length * C.doneFrac) - 1)) { st.cut[c] = 1; st.zones[k].n++; }
  S.step(st, {}, 1 / 30); ms = st.events.filter(e => e.type === 'ms').length; st.events.length = 0;
  const before = st.zones[1].open; st.cut[cells[cells.length - 1]] = 1; st.zones[k].n++; S.step(st, {}, 1 / 30); restore = st.events.find(e => e.type === 'restore');
  check('R4', `구역: 실제 ${C.doneFrac * 100}%면 100%(남은 풀 자동 정리), 25/50/75% 마일스톤, 다음 구역 열림, 연출 ${C.cine}초`, ms === 3 && !!restore && st.zones[k].done && !before && st.zones[1].open && Math.abs(st.cine - C.cine + 1 / 30) < 0.05 && cells.every(c => st.cut[c]), `ms ${ms}, restore ${!!restore}, cine ${st.cine.toFixed(2)}`);
}
{ // pads reveal when the grass on them is half cut; locked zones are solid
  const st = S.create(1), pi = L.pads.findIndex(p => p.id === 'house'), p = L.pads[pi];
  for (const c of p.cells.slice(0, Math.ceil(p.cells.length / 2))) { st.cut[c] = 1; st.zones[0].n++; }
  for (let i = 0; i < 10; i++) S.step(st, {}, 1 / 30);
  const st2 = S.create(1); st2.p.x = 8; st2.p.z = 34.4; for (let i = 0; i < 90; i++) S.step(st2, { x: 0, z: -1 }, 1 / 30);
  const z1 = C.zones[1]; const inside = st2.p.x > z1.x0 && st2.p.x < z1.x1 && st2.p.z > z1.z0 && st2.p.z < z1.z1;
  check('R5', '발판은 그 자리 풀이 절반 깎이면 드러남, 잠긴 구역은 못 들어감', st.pads[pi].revealed && !inside, `revealed ${st.pads[pi].revealed}, pos ${f1(st2.p.x)},${f1(st2.p.z)}`);
}
{ // hidden finds: coins, never a penalty
  const st = S.create(1), it = L.items.findIndex(i => i.zone === 0 && i.type === 'cat'); const p = L.items[it];
  st.p.x = p.x - 1.5; st.p.z = p.z; st.p.a = 0; const c0 = st.coins, h0 = st.p.hopper; for (let i = 0; i < 30; i++) S.step(st, { x: 1, z: 0 }, 1 / 30);
  check('R6', '깜짝 발견: 깎으면 나오고 동전만 줌(손해 없음)', st.items[it] && st.coins === c0 + L.items.reduce((a, q, i) => a + (st.items[i] ? C.items[q.type].coins : 0), 0) && st.coins >= c0 + C.items.cat.coins && st.p.hopper >= h0, `coins ${c0} → ${st.coins}`);
}
{ // twists: tall weeds need two passes, beds/rocks are solid and hold no grass, toys go back to their owner, gnome/sprinkler boosts
  const w = L.weeds[0], st = S.create(1); st.zones[w.zone].open = true; const c = w.cells[Math.floor(w.cells.length / 2)], [cx, cz] = S.cellXZ(c);
  st.p.x = cx - 2.5; st.p.z = cz; st.p.a = 0; for (let i = 0; i < 40; i++) S.step(st, { x: 1, z: 0 }, 1 / 30);
  const after1 = st.cut[c], hit = st.whit[c] > 0; st.p.x = cx - 2.5; st.p.z = cz; st.p.a = 0; st.p.v = 0; for (let i = 0; i < 40; i++) S.step(st, { x: 1, z: 0 }, 1 / 30);
  const o = L.obstacles[0], s2 = S.create(1); s2.p.x = o.x - 2; s2.p.z = o.z; s2.p.a = 0; let bump = 0; for (let i = 0; i < 60; i++) { S.step(s2, { x: 1, z: 0 }, 1 / 30); bump += s2.events.filter(e => e.type === 'bump').length; s2.events.length = 0; }
  const noGrass = L.zoneCells[o.zone].every(cc => { const [x, z] = S.cellXZ(cc); return Math.hypot(x - o.x, z - o.z) > o.r; });
  const s3 = S.create(1), ti = L.items.findIndex(i => i.zone === 0 && i.type === 'toy'), t = L.items[ti]; s3.p.x = t.x - 1.5; s3.p.z = t.z; s3.p.a = 0; for (let i = 0; i < 30; i++) S.step(s3, { x: 1, z: 0 }, 1 / 30);
  const carried = s3.p.toys.length === 1, c0 = s3.coins; const ow = C.owners[0]; s3.p.x = ow.x + 1; s3.p.z = ow.z; S.step(s3, {}, 1 / 30);
  const gi = L.items.findIndex(i => i.zone === 0 && i.type === 'gnome'), g = L.items[gi], s4 = S.create(1); const w0 = S.width(s4); s4.p.x = g.x - 1.5; s4.p.z = g.z; s4.p.a = 0; for (let i = 0; i < 30; i++) S.step(s4, { x: 1, z: 0 }, 1 / 30);
  check('T1', '구역 장치: 잡초는 두 번 지나가야 깎임, 꽃밭·바위는 단단하고 풀이 없음(부딪히면 알림만), 장난감은 주인에게 돌려주면 동전, 요정은 날 1.5배', !after1 && hit && st.cut[c] === 1 && Math.hypot(s2.p.x - o.x, s2.p.z - o.z) >= o.r + C.player.r - 0.01 && bump >= 1 && noGrass && carried && s3.p.toys.length === 0 && s3.coins === c0 + C.toyReward && Math.abs(S.width(s4) - w0 * C.boost.wide.k) < 1e-9, `weed 1st ${after1}/hit ${hit} → 2nd ${st.cut[c]}, bump ${bump}, toy ${carried} → coins +${s3.coins - c0}, width ${w0} → ${S.width(s4)}`);
  check('T2', '구역마다 장치가 1개 이상', C.zones.every((z, k) => C.twists[k].length >= 1), C.twists.map(t => t.map(x => x.type).join('+')).join(' / '));
}
{ // displayed % and the 100% trigger agree: 100% shown only when the zone is restored
  const st = S.create(1), cells = L.zoneCells[0]; let bad = 0;
  for (let i = 0; i < cells.length; i++) { st.cut[cells[i]] = 1; st.zones[0].n++; if (i % 5 === 0) { S.step(st, {}, 1 / 60); st.events.length = 0; } if ((S.zonePct(st, 0) >= 100) !== st.zones[0].done && i % 5 === 0) bad++; if (st.zones[0].done) break; }
  check('B4', '표시 %와 100% 판정이 같음(100%면 바로 복원, 99% 이하면 미복원)', bad === 0, `mismatch ${bad}`);
}
{ // robots: only zones the player opened (>=25%), never build
  const st = S.create(1); S.buy(Object.assign(st, { coins: 999 }), 'robot'); st.coins = 0;
  for (let i = 0; i < 30 * 20; i++) S.step(st, {}, 1 / 30);
  const a = st.stats.robotCells; S.cutZone(st, 0, 0.3); for (let i = 0; i < 30 * 20; i++) S.step(st, {}, 1 / 30);
  check('R7', '로봇은 플레이어가 25% 이상 깎은 구역에서만 깎음', a === 0 && st.stats.robotCells > 0, `before ${a}, after ${st.stats.robotCells}`);
}
{ // save round trip
  const st = S.runBot('novice', 3, { seconds: 200 }); const d = JSON.parse(JSON.stringify(S.toSave(st))); const s2 = S.fromSave(d, 3);
  const same = st.cut.every((v, i) => v === s2.cut[i]) && s2.coins === st.coins && s2.p.bales === st.p.bales && JSON.stringify(s2.up) === JSON.stringify(st.up) && s2.pads.every((p, i) => p.built === st.pads[i].built && p.paid === st.pads[i].paid) && s2.zones.every((z, k) => S.zonePct(s2, k) === S.zonePct(st, k));
  check('13s', '저장 변환: 깎인 칸·구역 %·발판·건초·동전·업그레이드가 그대로', same, `save ${JSON.stringify(d).length} bytes`);
}

// ---- bots ----
function run(profile, seed, opts) {
  let lastCut = 0, lastBuilt = 0, lost = 0;
  const st = S.runBot(profile, seed, Object.assign({ seconds: 1800, onStep: s => { const c = s.zones.reduce((a, z) => a + z.n, 0), b = s.pads.filter(p => p.built).length; if (c < lastCut || b < lastBuilt) lost++; lastCut = c; lastBuilt = b; } }, opts));
  return { st, T: st.complete ? st.completeT : Infinity, gap: S.maxGap(st), fb: st.stats.firstBale, lost, up: st.up, bought: st.stats.upgrades };
}
const nov = [], slow = [], eff = [];
for (let s = 1; s <= N; s++) nov.push(run('novice', s));
for (let s = 1; s <= N; s++) slow.push(run('slow', s));
for (let s = 1; s <= (quick ? 3 : 5); s++) eff.push(run('efficient', s));
const nT = nov.map(r => r.T / 60), sT = slow.map(r => r.T / 60), eT = eff.map(r => r.T / 60);
check('2', 'novice 첫 건초 더미 중앙값 60초 이내', median(nov.map(r => r.fb)) <= 60, `median ${f1(median(nov.map(r => r.fb)))}s, max ${f1(Math.max(...nov.map(r => r.fb)))}s`);
check('3', '실패 없음: 깎인 칸·지은 발판이 줄어든 적 없음', nov.concat(slow, eff).every(r => r.lost === 0));
check('8', `novice ${N}시드 완성 시간 중앙값 9.5~12.5분`, nov.every(r => isFinite(r.T)) && median(nT) >= 9.5 && median(nT) <= 12.5, `median ${median(nT).toFixed(2)}분, 범위 ${Math.min(...nT).toFixed(2)}~${Math.max(...nT).toFixed(2)}`);
const nGap = nov.map(r => r.gap), sGap = slow.map(r => r.gap), sOk = sGap.filter(g => g <= 45).length;
check('10', `정체 구간 45초 이하: novice 전부, slow ${N}시드 중 ${Math.ceil(N * 0.9)} 이상`, nGap.every(g => g <= 45) && sOk >= Math.ceil(N * 0.9) && slow.every(r => isFinite(r.T)), `novice max ${f1(Math.max(...nGap))}s, slow ${sOk}/${N} (max ${f1(Math.max(...sGap))}s), slow 완성 중앙값 ${median(sT).toFixed(2)}분`);
check('12', 'efficient가 novice보다 빨리 완성, novice는 업그레이드 4종을 모두 삼', median(eT) < median(nT) && nov.every(r => ['width', 'speed', 'hopper', 'robot'].every(id => r.up[id] >= 1)), `efficient ${median(eT).toFixed(2)}분, novice 업그레이드 ${JSON.stringify(nov[0].up)}`);
// ---- shortcuts ----
{
  const idle = S.runBot('idle', 1, { seconds: 600 });
  const ri = S.runBot('idle', 1, { seconds: 900, setup: st => { st.coins = 999; S.buy(st, 'robot'); S.buy(st, 'robot'); st.coins = 0; S.cutZone(st, 0, 0.3); } });
  check('9', '지름길 없음: idle 10분 진행 0, 로봇 2대 + 가만히 15분 지은 발판 0·미완성', idle.stats.cells === 0 && idle.stats.bales === 0 && idle.pads.every(p => !p.built) && ri.pads.every(p => !p.built) && !ri.complete, `idle cells ${idle.stats.cells}; robot-idle: 로봇이 깎은 칸 ${ri.stats.robotCells}, 구역 ${ri.zones.map((z, k) => S.zonePct(ri, k)).join('/')}, 팔레트 건초 ${ri.baler.pallet}, 지은 발판 ${ri.pads.filter(p => p.built).length}`);
}
// ---- upgrade feel (efficient bot, no shopping) ----
function feelRun(setup, seconds, seeds, onStep) {
  const out = []; for (let s = 1; s <= seeds; s++) { const st = S.runBot('efficient', s, { seconds, noBuy: true, keepGoing: true, setup, onStep }); out.push({ cells: st.stats.cells, trips: st.stats.trips, units: st.stats.units, robot: st.stats.robotCells }); } return out;
}
{
  const avg = (a, f) => a.reduce((x, y) => x + f(y), 0) / a.length;
  // width/speed: mowing rate with the hopper kept empty, so trips do not mask them
  const empty = st => { st.p.hopper = 0; };
  const base = feelRun(null, 120, 5, empty), wide = feelRun(st => { st.up.width = 2; }, 120, 5, empty), fast = feelRun(st => { st.up.speed = 2; }, 120, 5, empty);
  const big = feelRun(st => st.up.hopper = 2, 240, 5), small = feelRun(null, 240, 5);
  const rb = feelRun(st => { S.cutZone(st, 0, 0.3); }, 120, 5), rr = feelRun(st => { S.cutZone(st, 0, 0.3); st.coins = 999; S.buy(st, 'robot'); st.coins = 0; }, 120, 5);
  const gW = avg(wide, r => r.cells) / avg(base, r => r.cells) - 1, gS = avg(fast, r => r.cells) / avg(base, r => r.cells) - 1;
  const tpu = a => avg(a, r => r.trips / r.units), gH = 1 - tpu(big) / tpu(small);
  const gR = avg(rr, r => r.cells + r.robot) / avg(rb, r => r.cells + r.robot) - 1;
  check('11', '업그레이드 체감: 넓은 날 Lv2 +40%↑, 엔진 Lv2 +20%↑(수거통을 비운 채 깎는 속도), 큰 수거통 Lv2 왕복 −30%↑, 로봇 1대 +15%↑', gW >= 0.4 && gS >= 0.2 && gH >= 0.3 && gR >= 0.15, `날 +${(gW * 100).toFixed(0)}%, 엔진 +${(gS * 100).toFixed(0)}%, 수거통 왕복 −${(gH * 100).toFixed(0)}%, 로봇 +${(gR * 100).toFixed(0)}%`);
}
console.log(`novice 시간(분): ${nT.map(x => x.toFixed(2)).join(' ')}`);
console.log(`novice 최대 정체(초): ${nGap.map(f1).join(' ')}`);
console.log(`slow 최대 정체(초): ${sGap.map(f1).join(' ')}`);
console.log(`efficient 시간(분): ${eT.map(x => x.toFixed(2)).join(' ')}`);
console.log(`${fails ? 'FAILED ' + fails : 'ALL PASS'} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ results, novice: { times: nT, gaps: nGap }, slow: { times: sT, gaps: sGap }, efficient: eT }, null, 1));
process.exit(fails ? 1 : 0);
