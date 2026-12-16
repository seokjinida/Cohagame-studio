// Rules, balance and choice tests for mudflat-dig (Node, no browser). Usage: node test/sim.test.js [--quick] [--json out.json]
const fs = require('fs'), path = require('path');
const { load, grab } = require('./load-sim');
const { runHuman } = require('./human');
const S = load(), C = S.CFG;
const quick = process.argv.includes('--quick'), N = quick ? 6 : 20;
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
let fails = 0; const results = {};
function check(id, name, ok, detail) { results[id] = { name, ok, detail }; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; };
function stepUntil(st, cond, maxT, pre) { const ev = []; const t0 = st.t; while (!cond(st, ev) && st.t - t0 < (maxT || 30)) { if (pre) pre(st); S.step(st, C.dt); ev.push(...st.events); st.events.length = 0; } return ev; }
// the thumb: steer the joystick to a sign and let go next to it (the sim's precise pilot), then keep still until cond
function goDig(st, s, cond, maxT) { const pl = S.makePilot(false, S.rng(1)); S.aim(pl, s); return stepUntil(st, cond, maxT, x => S.pilotStep(x, pl)); }
function fresh(seed) { const st = S.create(seed); stepUntil(st, s => s.phase === 'flat', 3); return st; }
function place(st, kind, x, z) { const s = { id: 9000 + st.spots.length, kind, x, z, prog: 0, st: 'sign', yield: 2, var: 0.3 }; st.spots.push(s); return s; }
const BD = C.bands;
const findGround = (st, g, zmin, zmax) => { for (let z = zmin; z < zmax; z += 0.25) for (let x = -8; x <= 8; x += 0.25) if (S.groundAt(st.map, x, z) === g) return { x, z }; return null; };

check('M0', 'GameMeta 블록이 _common/meta.js와 바이트 단위로 같음', grab('gm-meta') === fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '_common', 'meta.js'), 'utf8'));

// ---------------- rules ----------------
{ // R1 ground: hardness (strokes) and walking speed differ; boots help in mud
  const st = fresh(3), sand = findGround(st, 'sand', 1, BD[0] - 1.3), mud = findGround(st, 'mud', BD[0] + 1.5, BD[1] - 1.5), grav = findGround(st, 'gravel', BD[1] + 1.5, BD[2] - 1.2), bar = findGround(st, 'bar', BD[2] + 1.2, BD[2] + 6);
  const k = 'bajirak', mk = g => ({ kind: k, x: g.x, z: g.z, prog: 0 });
  const sk = { sand: S.strokesFor(st, mk(sand)), mud: S.strokesFor(st, mk(mud)), gravel: S.strokesFor(st, mk(grav)), bar: S.strokesFor(st, mk(bar)) };
  const vSand = S.speedAt(st, sand.x, sand.z), vMud = S.speedAt(st, mud.x, mud.z); st.lv.boots = 4; const vMud4 = S.speedAt(st, mud.x, mud.z);
  check('R1', '바닥마다 파는 횟수와 걷는 속도가 다르다 (모래 < 펄 ≤ 모래톱 ≤ 자갈, 펄은 느리고 장화가 빠르게)', sk.sand < sk.mud && sk.mud <= sk.bar && sk.bar <= sk.gravel && vMud < vSand && vMud4 > vMud * 1.3,
    `같은 일 3.0의 호미질: 펄 ${sk.mud}, 모래 ${sk.sand}, 모래톱 ${sk.bar}, 자갈 ${sk.gravel} / 걷기 모래 ${vSand.toFixed(2)}, 펄 ${vMud.toFixed(2)} → 장화 5단계 ${vMud4.toFixed(2)} m/s`);
}
{ // R2 tools: a crab rock without a rake is locked; with it the rock is lifted and the crab runs
  const st = fresh(4), g = findGround(st, 'gravel', BD[1] + 1.5, BD[2] - 1.2); st.low = 40; const s = place(st, 'crab', g.x, g.z); st.p.x = g.x; st.p.z = g.z - 1.2;
  const e1 = goDig(st, s, (x, ev) => ev.some(e => e.type === 'locked'), 5);
  st.lv.rake = 1; st.blocked = {}; const e2 = goDig(st, s, (x, ev) => ev.some(e => e.type === 'pop'), 10);
  const strokes = e2.filter(e => e.type === 'stroke').length;
  // a missed crab is not lost: it scuttles back under the same stone, which stays half lifted
  const e3 = stepUntil(st, (x, ev) => ev.some(e => e.type === 'escape'), 5); const half = s.st === 'sign' && s.prog > 0 && s.prog < S.workOf(s);
  const e4 = stepUntil(st, (x, ev) => ev.some(e => e.type === 'pop'), 10); const strokes2 = e4.filter(e => e.type === 'stroke').length;
  check('R2', '도구가 없으면 표시 앞에서 멈추고(잠김), 도구가 있으면 판다. 놓친 꽃게는 같은 돌 밑으로 돌아가 반쯤 들린 채 남는다', e1.some(e => e.type === 'locked' && e.tool === 'rake') && e2.some(e => e.type === 'pop' && e.kind === 'crab') && e3.length && half && strokes2 > 0 && strokes2 < strokes,
    `갈퀴 없음: 잠김, 갈퀴 1단계: 돌 들기 ${strokes}번 → 꽃게 튀어나옴, 놓친 뒤 다시 ${strokes2}번`);
}
{ // R3 salt + grab: no salt → message; salt → razor clam pops; grab → catch; miss → it goes back and the sign stays
  const st = fresh(5), g = findGround(st, 'sand', 2, 7); const s = place(st, 'mat', g.x, g.z); st.p.x = g.x; st.p.z = g.z - 1;
  st.lv.salt = 1; st.salt = 0; const e0 = goDig(st, s, (x, ev) => ev.some(e => e.type === 'noSalt'), 5);
  st.salt = 2; st.blocked = {}; const e1 = goDig(st, s, (x, ev) => ev.some(e => e.type === 'pop'), 5); const popT = st.t;
  const e2 = stepUntil(st, (x, ev) => ev.some(e => e.type === 'escape'), 5); const missOK = s.st === 'sign' && st.salt + (st.act && st.act.type === 'salt' ? 1 : 0) === 2;   // standing still re-salts right away
  goDig(st, s, (x, ev) => ev.some(e => e.type === 'pop'), 5); S.grab(st); const got = st.bask.mat;
  check('R3', '맛조개: 소금이 없으면 안내, 서 있으면 소금을 뿌려 솟고, 튕겨 잡으면 바구니에, 놓치면 다시 들어가고 표시와 소금이 남는다', e0.length && e1.some(e => e.type === 'salt') && e2.some(e => e.type === 'escape') && missOK && got >= 1, `잡기 시간 ${C.grabWin.mat}s, 놓친 뒤 소금 ${2}개 그대로, 잡은 맛조개 ${got}`);
}
{ // C1 (controls) joystick: pushing moves, letting go next to a sign digs it by itself, moving away stops the dig and keeps the hole
  const st = fresh(12), g = findGround(st, 'mud', BD[0] + 1.5, BD[1] - 1.5); st.low = 40; const s = place(st, 'bajirak', g.x, g.z); s.yield = 3;
  st.p.x = g.x; st.p.z = g.z - 3; st.p.face = 0;
  const z0 = st.p.z; stepUntil(st, () => false, 0.5, x => S.setStick(x, 0, 1)); const moved = st.p.z - z0;
  st.p.z = g.z - 0.6; const t0 = st.t; const e1 = stepUntil(st, (x, ev) => ev.some(e => e.type === 'digStart'), 3, x => S.setStick(x, 0, 0)); const lag = st.t - t0;
  stepUntil(st, (x, ev) => ev.filter(e => e.type === 'stroke').length >= 1, 3); const prog = s.prog;
  const e2 = stepUntil(st, () => false, 0.5, x => S.setStick(x, 1, 0)); const stopped = e2.some(e => e.type === 'digStop') && !st.act && s.prog === prog && s.st === 'sign';
  const e3 = goDig(st, s, (x, ev) => ev.some(e => e.type === 'catch'), 10); const left = e3.filter(e => e.type === 'stroke').length;
  const full = Math.ceil(S.workOf(s) / (S.power(st, 'bajirak') / S.hardAt(st, s)) - 1e-9);
  check('C1', '조이스틱: 밀면 걷고, 표시 옆에서 손을 떼면 저절로 파고, 움직이면 멈추되 판 만큼은 남는다', moved > 1 && e1.some(e => e.type === 'digStart') && lag < 0.1 && stopped && left === full - 2,
    `0.5초에 ${moved.toFixed(2)}m, 손 떼고 ${(lag * 1000).toFixed(0)}ms 만에 파기 시작, 2번 판 뒤 옆으로 → 멈춤(${(prog / S.workOf(s) * 100).toFixed(0)}% 남음), 돌아와서 ${left}/${full}번 더`);
}
{ // C2 the sign that will be dug: the nearest one within reach in front of the player; one behind is not dug
  const st = fresh(13), g = findGround(st, 'sand', 2, 7); st.low = 40; const a = place(st, 'dongjuk', g.x, g.z + 0.9), b = place(st, 'dongjuk', g.x, g.z - 0.95);
  st.p.x = g.x; st.p.z = g.z; st.p.face = 0; const t1 = S.targetOf(st); st.p.face = Math.PI; const t2 = S.targetOf(st);
  st.p.face = Math.PI / 2; const t3 = S.targetOf(st);
  check('C2', '팔 표시: 손이 닿는 곳(1.15m) 안, 앞쪽에서 가장 가까운 것 하나 (뒤쪽·옆쪽 것은 안 판다)', t1 === a && t2 === b && t3 === null, `앞을 보면 앞 표시 ${t1 === a}, 뒤돌면 뒤 표시 ${t2 === b}, 옆을 보면 ${t3 ? '있음' : '없음'}`);
}
{ // C3 (D-016 by feel) stroke rhythm follows the ground: quick in sand, slow and heavy in mud
  const beats = {}; for (const gname of ['sand', 'bar', 'gravel', 'mud']) beats[gname] = C.ground[gname].beat;
  const st = fresh(14), gs = findGround(st, 'sand', 2, 7), gm = findGround(st, 'mud', BD[0] + 1.5, BD[1] - 1.5); st.low = 40; st.spots.length = 0;
  const rhythm = (g, kind) => { const s = place(st, kind, g.x, g.z); s.yield = 3; st.p.x = g.x; st.p.z = g.z - 0.5; st.p.face = 0; st.act = null; const a = stepUntil(st, (x, ev) => ev.filter(e => e.type === 'stroke').length >= 2, 5).filter(e => e.type === 'stroke'); s.st = 'gone'; st.act = null; return a.length > 1 ? a[1].t - a[0].t : 0; };
  const d1 = rhythm(gs, 'dongjuk'), d2 = rhythm(gm, 'bajirak');
  check('C3', '호미질 박자가 바닥을 따른다: 모래는 빠르고 가볍게, 펄은 느리고 무겁게 (펄 ≥ 모래 × 1.5)', d1 > 0 && d2 >= d1 * 1.5 && beats.sand < beats.bar && beats.bar < beats.gravel && beats.gravel < beats.mud,
    `모래 ${d1.toFixed(2)}초, 펄 ${d2.toFixed(2)}초 간격 (설정: 모래 ${beats.sand}, 모래톱 ${beats.bar}, 자갈 ${beats.gravel}, 펄 ${beats.mud})`);
}
{ // R4 tide: water comes after the still time, sweeps the player to shore, the basket is banked (nothing lost)
  const st = fresh(6); st.p.x = 0; st.p.z = 12; st.bask.bajirak = 5; st.bN = 5; st.wasOut = true;
  const w0 = S.waterZ(st); const ev = stepUntil(st, s => s.phase === 'shop', 120); const sw = ev.find(e => e.type === 'swept');
  check('R4', '물때: 정지 시간 뒤 물이 들어오고, 물에 닿으면 뭍으로 밀려나며, 바구니는 창고로 그대로 들어간다', w0 === st.low && !!sw && st.phase === 'shop' && st.store.bajirak === 5, `저조선 ${st.low}m, 밀려남 ${sw ? sw.t.toFixed(1) : '-'}s(물때 ${C.tide.still}s 정지 + ${C.tide.speed}m/s), 창고 바지락 ${st.store.bajirak}`);
}
{ // R5 basket full
  const st = fresh(7), g = findGround(st, 'sand', 2, 7); const s = place(st, 'dongjuk', g.x, g.z); st.p.x = g.x; st.p.z = g.z - 1; st.bN = S.cap(st); st.bask.dongjuk = st.bN;
  const ev = goDig(st, s, (x, ev) => ev.some(e => e.type === 'full'), 5);
  check('R5', '바구니가 가득이면 새로 파지 않고 안내한다', ev.some(e => e.type === 'full') && !ev.some(e => e.type === 'stroke'), `바구니 ${st.bN}/${S.cap(st)}`);
}
{ // R6 upgrades: buy with the right species only, each level changes its value by ≥ 5% (and the model shows it, see e2e 8)
  const st = fresh(8); st.phase = 'shop'; const no = S.buy(st, 'salt'); for (const k of C.species) st.store[k] = 999; const ok = S.buy(st, 'salt') && st.salt === C.up.salt.values[1];
  const bad = []; for (const id of C.upOrder) { const v = C.up[id].values; for (let i = 1; i < v.length; i++) if (v[i - 1] > 0 && v[i] / v[i - 1] < 1.05) bad.push(id + i); if (C.up[id].costs.length !== v.length - 1) bad.push(id + ':len'); }
  const curs = new Set(); for (const id of C.upOrder) for (const c of C.up[id].costs) for (const k in c) curs.add(k);
  check('R6', '도구: 필요한 생물이 있으면 사고 없으면 못 산다, 단계마다 +5% 이상, 가격에 생물 8종이 모두 쓰인다', !no && ok && bad.length === 0 && curs.size === C.species.length, `미달 ${bad.join(',') || '없음'}, 가격에 쓰이는 생물 ${curs.size}종`);
}
{ // R7 idle: nothing happens
  const st = S.create(9); let n = 0; for (let i = 0; i < 600 / C.dt; i++) { S.step(st, C.dt); n += st.events.filter(e => e.type === 'catch').length; st.events.length = 0; }
  check('R7', '방치하면 아무것도 잡히지 않는다 (10분)', n === 0 && st.stats.catches === 0, `잡은 수 ${st.stats.catches}, 상태 ${st.phase}`);
}
{ // R8 granny's order: done → reward straight into the store
  const st = fresh(10); st.order = { kind: 'dongjuk', n: 2, got: 0, done: false, reward: { godung: 1 } }; const g = findGround(st, 'sand', 2, 7); const s = place(st, 'dongjuk', g.x, g.z); st.p.x = g.x; st.p.z = g.z - 1;
  const ev = goDig(st, s, (x, ev) => ev.some(e => e.type === 'catch'), 10);
  check('R8', '할머니 주문을 채우면 보상이 바로 창고에 들어온다', ev.some(e => e.type === 'orderDone') && st.store.godung === 1, `주문 동죽 2 → 고둥 +${st.store.godung}`);
}
{ // R10 (D-016) the first tide already offers easy-and-cheap vs hard-and-rich: sand clams take fewer strokes than mud clams, and big holes are harder but pay double
  let lessOK = 0, bigSeeds = 0, bigHarder = true, ds = [], bs = [];
  for (let seed = 1; seed <= N; seed++) {
    const st = S.create(seed); const sp = st.spots, sf = s => S.strokesFor(st, s);
    const dj = sp.filter(s => s.kind === 'dongjuk' && !s.big), bj = sp.filter(s => s.kind === 'bajirak' && !s.big);
    ds.push(...dj.map(sf)); bs.push(...bj.map(sf));
    if (Math.max(...dj.map(sf)) < Math.min(...bj.map(sf))) lessOK++;
    const big = sp.filter(s => s.big); if (big.length) bigSeeds++;
    for (const b of big) { const n = sp.find(s => s.kind === b.kind && !s.big && S.groundAt(st.map, s.x, s.z) === S.groundAt(st.map, b.x, b.z)); if (n && !(sf(b) > sf(n) && b.yield > n.yield)) bigHarder = false; }
  }
  const avg = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
  check('R10', '첫 물때부터 재질이 다르다: 동죽(모래) 호미질 < 바지락(펄), 모든 시드에 큰 숨구멍(더 단단하고 두 배)', lessOK === N && bigSeeds === N && bigHarder, `동죽 평균 ${avg(ds)}번, 바지락 평균 ${avg(bs)}번, 모든 표시에서 동죽 < 바지락 ${lessOK}/${N}시드, 큰 숨구멍 있는 시드 ${bigSeeds}/${N}`);
}
{ // R9 golden clam: only on spring tides, needs hoe 4 and spade 2, ends the game
  const st = S.create(11, { save: { tide: 4, lv: { hoe: 6, spade: 2, boots: 6 }, store: {}, found: {}, t: 0 } }); stepUntil(st, s => s.phase === 'flat', 3);
  const gs = st.spots.find(s => s.kind === 'golden'); const st2 = S.create(11); const none = !st2.spots.some(s => s.kind === 'golden');
  st.p.x = gs.x; st.p.z = gs.z - 1; goDig(st, gs, s => s.complete, 20);
  check('R9', '황금 백합은 사리에만 드러나고, 호미 7단계·가래 2단계·장화 7단계로 캐면 끝난다', !!gs && none && st.complete, `사리 ${st.tide}물 위치 z=${gs && gs.z}, 1물에는 없음, 완료 ${st.complete}`);
}

// ---------------- balance & choice (20 seeds) ----------------
const bots = {};
for (const prof of ['smart', 'naive']) {
  bots[prof] = [];
  for (let s = 1; s <= N; s++) {
    const st = S.create(s), bot = S.makeBot(prof, s); const reach = []; let firstMin = null;
    while (!st.complete && st.t < 2400) {
      const before = bot.pl.tgt;
      S.botStep(st, bot);
      if (bot.pl.tgt && bot.pl.tgt !== before && bot.pl.tgt.id != null && st.phase === 'flat') { const ks = new Set(); for (const q of st.spots) if (q.st === 'sign' && Math.hypot(q.x - st.p.x, q.z - st.p.z) < 12 && S.needOK(st, q.kind) && q.z < S.waterZ(st) - 1 && !(C.kinds[q.kind].salt && st.salt <= 0)) ks.add(q.kind); reach.push(ks.size); }
      S.step(st, C.dt);
      if (firstMin == null && st.t >= 60) firstMin = Object.keys(st.found).length;
      st.events.length = 0;
    }
    bots[prof].push({ seed: s, done: st.complete, min: st.complete ? st.t / 60 : Infinity, reach, firstMin });
  }
}
const sm = med(bots.smart.map(r => r.min)), nv = med(bots.naive.map(r => r.min));
check('P3', '필요한 생물을 노리는 봇이 가장 가까운 표시만 파는 봇보다 25% 이상 빨리 끝낸다', sm <= nv * 0.75, `노리는 봇 중앙값 ${sm.toFixed(2)}분, 가까운 표시 봇 ${nv.toFixed(2)}분 → ${Math.round((1 - sm / nv) * 100)}% 빠름`);
const reachAll = bots.smart.flatMap(r => r.reach), r2 = reachAll.filter(n => n >= 2).length / reachAll.length;
const first2 = bots.smart.filter(r => r.firstMin >= 2).length;
check('P4', '첫 60초 안에 2종 이상을 잡고, 표시를 고를 때 12m 안에 팔 수 있는 생물이 2종 이상', first2 === N && r2 >= 0.9, `첫 60초 2종 이상 ${first2}/${N}시드, 고를 때 2종 이상 ${(r2 * 100).toFixed(1)}% (${reachAll.length}번)`);
const hum = []; for (let s = 1; s <= N; s++) hum.push(runHuman(s));
check('P5', '모든 봇이 40분 안에 끝낸다 (노리는 봇, 가까운 표시 봇, 사람형 봇)', bots.smart.every(r => r.done) && bots.naive.every(r => r.done) && hum.every(r => r.done), `노리는 ${bots.smart.filter(r => r.done).length}/${N}, 가까운 ${bots.naive.filter(r => r.done).length}/${N} (최대 ${Math.max(...bots.naive.map(r => r.min)).toFixed(1)}분), 사람형 ${hum.filter(r => r.done).length}/${N}`);
const hm = med(hum.map(r => r.min));
check('P1', '사람형 봇(D-013) 완주 중앙값 9.5~12.5분', hm >= 9.5 && hm <= 12.5, `중앙값 ${hm.toFixed(2)}분 (범위 ${Math.min(...hum.map(r => r.min)).toFixed(2)}~${Math.max(...hum.map(r => r.min)).toFixed(2)})`);
const gapOK = hum.filter(r => r.gap <= 45).length;
check('P2', '사람형 봇: 의미 있는 단계 사이 최대 간격 ≤ 45초인 시드 ≥ 18/20 (주문은 물때당 1번만 셈)', gapOK >= Math.ceil(N * 0.9), `${gapOK}/${N}시드, 시드별 최대 간격 ${hum.map(r => Math.round(r.gap)).join(' ')}`);
{ // P6: the same two checks on three more seed batches (21–40, 41–60, 61–80) so the tuning does not lean on seeds 1–20
  const rows = []; let ok = true;
  for (const f of [21, 41, 61]) { const h = []; for (let s = f; s < f + 20; s++) h.push(runHuman(s)); const m = med(h.map(r => r.min)), g = h.filter(r => r.gap <= 45).length; if (m < 9.5 || m > 12.5 || g < 18 || !h.every(r => r.done)) ok = false; rows.push(`${f}~${f + 19}: 중앙값 ${m.toFixed(2)}분, 간격 ${g}/20 (최대 ${Math.max(...h.map(r => r.gap)).toFixed(0)}초)`); }
  check('P6', '다른 시드 묶음 3개에서도 완주 중앙값 9.5~12.5분, 간격 ≤45초 ≥ 18/20', ok, rows.join(' / '));
}

if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ results, smart: bots.smart.map(r => +r.min.toFixed(2)), naive: bots.naive.map(r => +r.min.toFixed(2)), human: hum.map(r => ({ seed: r.seed, min: r.min, gap: r.gap })) }, null, 1));
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
