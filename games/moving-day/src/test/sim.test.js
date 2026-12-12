// Rules and balance tests for moving-day (Node, no browser). Usage: node test/sim.test.js [--quick] [--json out.json]
const fs = require('fs'), path = require('path');
const { load, grab } = require('./load-sim');
const S = load(), C = S.CFG;
const quick = process.argv.includes('--quick');
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const N = quick ? 5 : 20;
let fails = 0; const results = {};
function check(id, name, ok, detail) { results[id] = { name, ok, detail }; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const median = a => { const b = a.slice().sort((x, y) => x - y); return b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; };
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
const f1 = x => x.toFixed(1), t0 = Date.now();
const fill = st => st.truck.grid.reduce((a, v) => a + (v >= 0 ? 1 : 0), 0);
function stepN(st, n, inp) { const evs = []; for (let i = 0; i < n; i++) { S.step(st, typeof inp === 'function' ? inp(i) : inp, 1 / 30); evs.push(...st.events); st.events.length = 0; } return evs; }
function onRampPos(st) { st.p.x = st.L.rampX; st.p.y = st.L.rampY + C.ramp.h / 2; }

check('17', 'GameMeta 블록이 _common/meta.js와 같음', grab('gm-meta') === fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '_common', 'meta.js'), 'utf8'));
// ---- layout ----
{
  let bad = [];
  S.HOUSES.forEach((L, h) => {
    const st = S.create(1, h), f = S.field(st, L.start[0], L.start[1]);
    L.items.forEach((it, i) => { const rm = L.rooms[it.room]; if (it.x - it.w / 2 < rm.x0 || it.x + it.w / 2 > rm.x1 || it.y - it.h / 2 < rm.y0 || it.y + it.h / 2 > rm.y1) bad.push(h + ':' + i + ' out'); if (f[Math.floor(it.y / C.tile) * L.GW + Math.floor(it.x / C.tile)] >= 1e9) bad.push(h + ':' + i + ' unreachable'); });
    if (f[Math.floor((L.rampY + 0.7) / C.tile) * L.GW + Math.floor(L.rampX / C.tile)] >= 1e9) bad.push(h + ' ramp');
  });
  check('L1', '집 3개: 짐은 모두 자기 방 안, 문에서 걸어서 닿음, 발판도 닿음', bad.length === 0, S.HOUSES.map(L => `${L.name} 짐 ${L.items.length}개 ${L.cells}칸 방 ${L.rooms.length}`).join(' / ') + (bad.length ? ' ' + bad.join(',') : ''));
}
// ---- core rules ----
{ // pickups: arms carry `cap` slots; a small item takes 1, a big piece takes 2 (rides on the dolly, slows the walk); unloading order = stack top→down, then the big piece
  const st = S.create(1), smalls = st.items.filter(it => S.isSmall(it.type)), big = st.items.find(it => it.type === 'bed');
  for (const it of smalls.slice(0, 4)) { st.p.x = it.x; st.p.y = it.y; stepN(st, 1, {}); }
  const n = st.p.stack.length; st.p.x = big.x; st.p.y = big.y; const eb0 = stepN(st, 1, {}); const blocked = st.p.big < 0 && eb0.some(e => e.type === 'handsFull');
  const s1 = S.create(1), sm1 = s1.items.filter(it => S.isSmall(it.type)), bg1 = s1.items.find(it => it.type === 'bed');
  s1.p.x = sm1[0].x; s1.p.y = sm1[0].y; stepN(s1, 1, {}); s1.p.x = bg1.x; s1.p.y = bg1.y; const eb = stepN(s1, 1, {}); const mixed = s1.p.big === bg1.id && s1.p.stack.length === 1;
  s1.p.x = sm1[1].x; s1.p.y = sm1[1].y; const ef = stepN(s1, 1, {});
  const q = [S.nextItem(s1), ...S.queue(s1)];
  const s2 = S.create(1), b2 = s2.items.find(it => it.type === 'bed'); s2.p.x = b2.x; s2.p.y = b2.y; stepN(s2, 1, {}); s2.p.x = 6; s2.p.y = 9.5; s2.p.vx = s2.p.vy = 0;
  const x0 = s2.p.x; stepN(s2, 30, { mx: 1, my: 0 }); const v = (s2.p.x - x0);
  check('R1', `팔 ${S.cap(st)}칸: 작은 짐 1칸, 큰 가구 ${C.bigLoad}칸(손수레, 걷기 ×${C.up.dolly.values[0]}, 가구 밑 동전 +${C.bonus.find}); 싣는 순서 = 작은 짐 위→아래, 가구는 마지막`, n === S.cap(st) && blocked && mixed && eb.some(e => e.type === 'find') && ef.some(e => e.type === 'armsFull') && q[0] === sm1[0].id && q[q.length - 1] === bg1.id && v < C.walk * C.up.dolly.values[0] * 1.02 && v > C.walk * C.up.dolly.values[0] * 0.8, `작은 짐 ${n}개 뒤 가구 막힘 ${blocked}, 작은 짐1+가구 ${mixed}, 1초 이동 ${v.toFixed(2)}m`);
}
{ // loading: ramp → loading; valid landing spots are shown UNRANKED; tap → lands in that column and slides to the cab end; far taps rejected;
  // hint only on the first truck or after hesitating; rotate cycles through rotations that fit; "next" queue lists what comes after
  const st = S.create(1), its = st.items.filter(q => q.type === 'box').slice(0, 2), lb = st.items.find(q => q.type === 'longbox');
  for (const it of [lb, ...its]) { st.p.x = it.x; st.p.y = it.y; stepN(st, 1, {}); } onRampPos(st);
  stepN(st, 1, {}); const sl = S.slots(st), qn = S.queue(st).map(id => st.items[id].type);
  const ok1 = st.loading && sl.length === st.truck.cols && sl.every(q => q.idx.every(k => ((k / st.truck.cols) | 0) === st.truck.rows - 1)) && qn.join() === 'box,longbox';
  const hint1 = S.hintOn(st); st.stats.trips = 1; st.curSince = st.t; const hint2 = S.hintOn(st); stepN(st, 30 * C.pack.hintAfter + 2, {}); const hint3 = S.hintOn(st);
  const e2 = stepN(st, 1, { place: { cell: 0, fx: 0.5, fy: 0.5 } }); const pl = e2.find(e => e.type === 'place');
  stepN(st, 1, { place: { cell: 3, fx: 3.5, fy: 0.5 } });
  const r0 = st.rot, er = stepN(st, 1, { rotate: true }), r1 = st.rot; const nRot = S.slots(st).length;
  const e3 = stepN(st, 1, { place: { cell: -1, fx: 9, fy: 9 } });
  check('R2', '발판에 서면 싣기 모드, 들어갈 자리만 표시(순위 없음), 다음 짐 목록, 힌트는 첫 트럭·5초 망설일 때만, 회전, 먼 탭 거절', ok1 && hint1 && !hint2 && hint3 && pl && pl.idx[0] === (st.truck.rows - 1) * st.truck.cols && er.some(e => e.type === 'rotate') && r0 !== r1 && nRot > 0 && e3.some(e => e.type === 'reject'), `자리 ${sl.length}곳, 다음 ${qn.join('→')}, 힌트 첫트럭 ${hint1}/둘째 ${hint2}/5초 뒤 ${hint3}, 탭(0,0) → 칸 ${pl && pl.idx}, 회전 ${r0}→${r1}(${nRot}곳)`);
}
// put items straight into the arms (test helper)
function give(st, ids) { for (const id of ids) { const it = st.items[id]; if (S.isSmall(it.type)) { st.p.stack.push(id); } else st.p.big = id; it.s = 1; } }
const pick = (q) => ({ pl: { rot: q.rot, col: q.col } }), greedy = st => pick(S.greedyPl(st));
function loadAll(st, chooser) { const evs = []; for (let i = 0; i < 200 && (st.loading || S.nextItem(st) >= 0); i++) { const e = stepN(st, 1, st.loading && st.curItem >= 0 ? chooser(st) : {}); evs.push(...e); if (st.truck.state !== 'parked') break; } return evs; }
{ // row combos, perfect, nofit
  // 4x5 bed: the two cab rows are full except a 2x2 gap → the wardrobe completes 2 rows at once (combo)
  const st = S.create(1, 2), w = st.items.find(q => q.type === 'wardrobe'), box = st.items.find(q => q.type === 'box'), tr = st.truck;
  const pre = [12, 13, 16, 17]; for (const k of pre) tr.grid[k] = box.id; tr.placed.push({ id: box.id, idx: pre, rot: 0 }); tr.ver++; box.s = 4;
  give(st, [w.id]); onRampPos(st); stepN(st, 1, {}); const c0 = st.coins; const ev1 = stepN(st, 1, { pl: { rot: 0, col: 2 } }); const row = ev1.find(e => e.type === 'row');
  const s2 = S.create(1), tr2 = s2.truck, one = s2.items.filter(q => S.ROTS[q.type][0].length === 1).map(q => q.id);
  const idx19 = Array.from({ length: 20 }, (_, k) => k).filter(k => k !== 3); for (const k of idx19) tr2.grid[k] = one[0]; tr2.placed.push({ id: one[0], idx: idx19, rot: 0 }); tr2.ver++; s2.items[one[0]].s = 4;
  give(s2, [one[1]]); onRampPos(s2); const ev2 = loadAll(s2, greedy);
  const perf = ev2.find(e => e.type === 'perfect'), dep = ev2.find(e => e.type === 'depart');
  const s3 = S.create(1), bed = s3.items.find(q => q.type === 'bed'), t3 = s3.truck; const filler = s3.items.find(q => q.type === 'box');
  for (let k = 0; k < 20; k++) if (k % 4 !== 0 || k >= 16) t3.grid[k] = filler.id; t3.placed.push({ id: filler.id, idx: [], rot: 0 }); t3.ver++; filler.s = 4;
  give(s3, [bed.id]); onRampPos(s3); const ev3 = stepN(s3, 3, {});
  check('R3', `한 번에 꽉 찬 줄 콤보 ${C.bonus.rows.slice(1).join('/')}동전, 100%면 배달비 ×${1 + C.bonus.perfect}, 안 들어가면 트럭이 혼자 출발(짐은 손에 남음)`, row && row.n === 2 && st.coins === c0 + C.bonus.rows[2] && perf && dep.pay === 20 * (1 + C.bonus.perfect) && ev3.some(e => e.type === 'nofit') && ev3.some(e => e.type === 'depart' && e.why === 'nofit') && s3.p.big === bed.id, `옷장 2줄 콤보 +${row && row.coins}, perfect pay ${dep && dep.pay}, nofit → depart ${ev3.some(e => e.why === 'nofit')}`);
}
{ // trapped holes cost space: an L-desk placed sloppily traps a cell
  const st = S.create(1), desk = st.items.find(q => q.type === 'desk'); give(st, [desk.id]); onRampPos(st); stepN(st, 1, {});
  const all = S.placements(st, 'desk'), worst = all.slice().sort((a, b) => b.holes - a.holes)[0], best = S.lookPl(st);
  stepN(st, 1, { place: { cell: worst.idx[0], fx: worst.cx, fy: worst.cy } });
  check('R4', '빈틈: 엉성하게 넣은 L자 책상은 칸을 가두고(못 씀), 잘 생각한 자리는 가두지 않음', S.trapped(st).length >= 1 && best.holes === 0, `엉성 ${S.trapped(st).length}칸 갇힘, 계획 자리 holes ${best.holes}`);
}
{ // house flow: last load leaves → house done → next house loads after the cine
  const st = S.create(1); st.items.forEach((it, i) => { if (i) it.s = 5; }); give(st, [0]); onRampPos(st);
  const evs = []; evs.push(...loadAll(st, greedy)); evs.push(...stepN(st, Math.ceil(C.houseCine * 30) + 5, {}));
  check('R5', `마지막 짐을 넣으면 자동 출발 → 이사 완료 +${C.bonus.house} → ${C.houseCine}초 연출 뒤 다음 집`, evs.some(e => e.type === 'depart' && e.why === 'last') && evs.some(e => e.type === 'house') && evs.some(e => e.type === 'newhouse') && st.h === 1 && st.truck.state !== 'away', `house ${st.h}, events ${[...new Set(evs.map(e => e.type))].join(',')}`);
}
{ // room clean + helper carries only boxes to the curb, curb gets loaded by the player
  const st = S.create(1), r = st.items.find(q => q.room === 1).room, inRoom = st.items.filter(q => q.room === r); const c0 = st.coins;
  let roomEv = 0, finds = 0; for (const it of inRoom) { st.p.stack = []; st.p.big = -1; st.p.x = it.x; st.p.y = it.y; const e = stepN(st, 1, {}); roomEv += e.filter(e => e.type === 'room').length; finds += e.filter(e => e.type === 'find').length; }
  const s2 = S.create(2); s2.coins = 999; S.buy(s2, 'helper'); s2.coins = 0; s2.p.x = 1.5; s2.p.y = 12;
  stepN(s2, 30 * 60, {}); const types = s2.curb.map(id => s2.items[id].type);
  onRampPos(s2); const ev = loadAll(s2, greedy);
  check('R6', `방이 비면 "방 비움" +${C.bonus.room}; 도우미는 상자만 짐더미(최대 ${C.helper.curbMax})로, 짐더미는 플레이어가 실어야 배달`, roomEv === 1 && st.coins === c0 + C.bonus.room + finds * C.bonus.find && types.length > 0 && types.length <= C.helper.curbMax && types.every(t => t === 'box') && ev.filter(e => e.type === 'place').length === types.length, `room events ${roomEv}, curb ${types.length} (${[...new Set(types)].join(',')}), loaded ${ev.filter(e => e.type === 'place').length}`);
}
{ // truck upgrade: immediate when the truck is empty and parked, else from the next arrival
  const st = S.create(1); st.coins = 999; S.buy(st, 'truck'); const a = [st.truck.cols, st.truck.rows];
  const s2 = S.create(1), it = s2.items.find(q => q.type === 'box'); give(s2, [it.id]); onRampPos(s2); stepN(s2, 1, {}); stepN(s2, 1, greedy(s2)); s2.coins = 999; S.buy(s2, 'truck'); const b = [s2.truck.cols, s2.truck.rows];
  S.depart(s2, 'manual'); stepN(s2, 30 * 12, {}); const c = [s2.truck.cols, s2.truck.rows];
  check('R7', '큰 트럭: 빈 트럭이면 바로, 짐이 있으면 다음 도착부터 커짐', a.join('x') === C.up.truck.values[1].join('x') && b.join('x') === '4x5' && c.join('x') === C.up.truck.values[1].join('x'), `${a.join('x')} / ${b.join('x')} → ${c.join('x')}`);
}
{ // piano: two-step carry (wrap first, then lift) with its own reward beat; house milestones pay too
  const st = S.create(1, 2), pi = st.items.find(q => q.type === 'piano'); st.p.x = pi.x; st.p.y = pi.y; const c0 = st.coins;
  const e1 = stepN(st, Math.round(30 * C.wrap.t * 0.5), {}); const early = st.p.big;
  const e2 = stepN(st, Math.round(30 * C.wrap.t * 0.5) + 3, {});
  check('R8', `피아노는 두 단계: ${C.wrap.t}초 서서 뽁뽁이 포장(+${C.bonus.wrap}) → 들기(+${C.bonus.find}); 집 25/50/75% 이정표 +${C.bonus.ms}`, early < 0 && e1.some(e => e.type === 'wrapStart') && e2.some(e => e.type === 'wrap') && st.p.big === pi.id && st.coins === c0 + C.bonus.wrap + C.bonus.find && C.gapEvents.includes('ms'), `포장 중 들림 ${early >= 0}, 포장 후 들림 ${st.p.big === pi.id}, +${st.coins - c0}`);
}
{ // save round trip
  const st = S.runBot('novice', 3, { seconds: 200 }); const d = JSON.parse(JSON.stringify(S.toSave(st))); const s2 = S.fromSave(d, 3);
  const same = s2.h === st.h && s2.coins === st.coins && JSON.stringify(s2.up) === JSON.stringify(st.up) && S.deliveredCells(s2) === S.deliveredCells(st) && fill(s2) === (st.truck.state === 'parked' ? fill(st) : 0) && s2.items.every((it, i) => (st.items[i].s === 1 || st.items[i].s === 2 ? it.s === 0 : it.s === st.items[i].s || (st.items[i].s === 4 && st.truck.state !== 'parked')));
  check('15s', '저장 변환: 집·짐 상태·짐칸 배치·동전·업그레이드 그대로, 들고 있던 짐은 바닥으로', same, `save ${JSON.stringify(d).length} bytes, h ${s2.h}, delivered ${S.deliveredCells(s2)}`);
}

// ---- bots ----
function run(profile, seed, opts) {
  let lastDel = 0, lost = 0, lastCoins = 0, spent = 0;
  const st = S.runBot(profile, seed, Object.assign({ seconds: 2400, onStep: s => { for (const e of s.events) if (e.type === 'buy') spent += C.up[e.id].costs[e.lvl - 1]; const d = s.stats.delivered; if (d < lastDel || s.coins + spent < lastCoins) lost++; lastDel = d; lastCoins = s.coins + spent; } }, opts));
  return { st, T: st.complete ? st.completeT : Infinity, gap: S.maxGap(st), lost, up: st.up, earn: st.stats.pay + st.stats.bonus, trips: st.stats.trips, combo: st.stats.combo || 0, fp: st.stats.firstPlace, fd: st.stats.firstDepart, perfect: st.stats.perfect };
}
const R = {}; for (const p of ['novice', 'slow', 'look', 'greedy', 'first', 'random']) { R[p] = []; for (let s = 1; s <= N; s++) R[p].push(run(p, s)); }
R.efficient = []; for (let s = 1; s <= (quick ? 3 : 5); s++) R.efficient.push(run('efficient', s));
const mins = p => R[p].map(r => r.T / 60);
check('2', `novice ${N}시드 첫 짐칸 넣기 중앙값 30초 이내, 첫 출발 중앙값 90초 이내`, median(R.novice.map(r => r.fp)) <= 30 && median(R.novice.map(r => r.fd)) <= 90, `첫 넣기 ${f1(median(R.novice.map(r => r.fp)))}s, 첫 출발 ${f1(median(R.novice.map(r => r.fd)))}s`);
check('3', '실패 없음: 배달한 짐·동전(쓴 돈 포함)이 줄어든 적 없음, idle 외 모든 봇 완료', Object.values(R).every(a => a.every(r => r.lost === 0 && isFinite(r.T))));
check('9', `novice ${N}시드 완료 시간 중앙값 9.5~12.5분`, R.novice.every(r => isFinite(r.T)) && median(mins('novice')) >= 9.5 && median(mins('novice')) <= 12.5, `median ${median(mins('novice')).toFixed(2)}분, 범위 ${Math.min(...mins('novice')).toFixed(2)}~${Math.max(...mins('novice')).toFixed(2)}`);
const nGap = R.novice.map(r => r.gap), sGap = R.slow.map(r => r.gap), sOk = sGap.filter(g => g <= 45).length;
check('10', `정체 구간(엄격: 줄·콤보·딱 맞음·출발·방·이사 완료·구매·이정표·동전 발견·포장만 인정) 45초 이하: novice 전부, slow ${N}시드 중 ${Math.ceil(N * 0.9)} 이상`, nGap.every(g => g <= 45) && sOk >= Math.ceil(N * 0.9), `novice max ${f1(Math.max(...nGap))}s, slow ${sOk}/${N} (max ${f1(Math.max(...sGap))}s), slow 완료 중앙값 ${median(mins('slow')).toFixed(2)}분`);
{
  const e = p => median(R[p].map(r => r.earn)), eL = e('look'), eG = e('greedy'), eR = e('random'), eF = e('first'), eN = e('novice'), cb = p => median(R[p].map(r => r.combo));
  check('11', '짐 싣기는 진짜 선택(B-01): 다음 짐을 보고 계획(look) ≥ 지금만 좋은 자리(greedy) ×1.15, greedy ≥ 아무 데나(random) ×1.10, novice는 둘 사이', eL >= eG * 1.15 && eG >= eR * 1.10 && eN >= eG && eN <= eL, `동전 중앙값 look ${eL} / greedy ${eG} / first-fit ${eF} / random ${eR} / novice ${eN} — look/greedy +${((eL / eG - 1) * 100).toFixed(1)}%, greedy/random +${((eG / eR - 1) * 100).toFixed(1)}%; 콤보 ${cb('look')}/${cb('greedy')}/${cb('random')}회, 왕복 ${median(R.look.map(r => r.trips))}/${median(R.greedy.map(r => r.trips))}/${median(R.random.map(r => r.trips))}`);
}
// ---- upgrade feel (efficient bot, house 2, no shopping) ----
{
  function h2(up) { const out = []; for (let s = 1; s <= 5; s++) { const st = S.create(s, 1); Object.assign(st.up, up); S.setTruckSize(st); st.helpers = []; for (let i = 0; i < (up.helper || 0); i++) st.helpers.push({ x: st.L.curbX, y: st.L.curbY - 0.8 - i * 0.5, carry: [], target: -1, field: null, ft: -1 }); let done = null; S.runBot('efficient', s, { state: st, noBuy: true, seconds: 1500, onStep: x => { if (done == null && x.events.some(e => e.type === 'house')) done = x.t; } }); out.push({ t: done, trips: st.stats.trips }); } return out; }
  const base = h2({}), arms = h2({ arms: 2 }), dolly = h2({ dolly: 2 }), truck = h2({ truck: 2 }), helper = h2({ helper: 1 });
  const g = a => 1 - avg(a.map(r => r.t)) / avg(base.map(r => r.t)), gt = a => 1 - avg(a.map(r => r.trips)) / avg(base.map(r => r.trips));
  check('12', '업그레이드 체감(집 2): 힘센 팔 Lv2 −15%↑, 손수레 Lv2 −10%↑, 큰 트럭 Lv2 왕복 −25%↑, 도우미 1명 −10%↑', g(arms) >= 0.15 && g(dolly) >= 0.1 && gt(truck) >= 0.25 && g(helper) >= 0.1, `기본 ${f1(avg(base.map(r => r.t)))}s/${avg(base.map(r => r.trips))}회 → 팔 −${(g(arms) * 100).toFixed(0)}%, 손수레 −${(g(dolly) * 100).toFixed(0)}%, 트럭 왕복 −${(gt(truck) * 100).toFixed(0)}%, 도우미 −${(g(helper) * 100).toFixed(0)}%`);
}
// ---- shortcuts ----
{
  const idle = S.runBot('idle', 1, { seconds: 600 });
  const hi = S.runBot('helperIdle', 1, { seconds: 900, setup: st => { st.coins = 999; S.buy(st, 'helper'); S.buy(st, 'helper'); st.coins = 0; } });
  check('13', '지름길 없음: idle 10분 배달 0, 도우미 2명 + 발판에서 탭만 15분 집 1 미완료', idle.stats.delivered === 0 && idle.stats.placed === 0 && hi.h === 0 && !hi.items.every(it => it.s === 5), `idle 배달 ${idle.stats.delivered}; helper-idle: 도우미가 나른 상자 ${hi.stats.helperCarried}, 배달 ${S.deliveredCells(hi)}/${hi.L.cells}칸, 남은 가구 ${hi.items.filter(it => it.s === 0 && !S.isSmall(it.type)).length}개`);
}
check('14', 'novice는 업그레이드 4종을 모두 1번 이상 삼, efficient가 novice보다 빨리 끝냄', R.novice.every(r => ['arms', 'dolly', 'truck', 'helper'].every(id => r.up[id] >= 1)) && median(mins('efficient')) < median(mins('novice')), `novice 업그레이드 ${JSON.stringify(R.novice[0].up)}, 4종 모두 ${R.novice.filter(r => ['arms', 'dolly', 'truck', 'helper'].every(id => r.up[id] >= 1)).length}/${N}, efficient ${median(mins('efficient')).toFixed(2)}분`);
for (const p of ['novice', 'slow', 'look', 'greedy', 'first', 'random', 'efficient']) console.log(`${p.padEnd(9)} 시간(분): ${mins(p).map(x => x.toFixed(2)).join(' ')}`);
console.log(`novice 최대 정체(초): ${nGap.map(f1).join(' ')}`);
console.log(`slow 최대 정체(초): ${sGap.map(f1).join(' ')}`);
console.log(`${fails ? 'FAILED ' + fails : 'ALL PASS'} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ results, times: Object.fromEntries(Object.keys(R).map(p => [p, mins(p)])), gaps: { novice: nGap, slow: sGap }, earn: Object.fromEntries(['novice', 'slow', 'look', 'greedy', 'first', 'random'].map(p => [p, R[p].map(r => r.earn)])) }, null, 1));
process.exit(fails ? 1 : 0);
