// Rules, balance and choice tests for alley-cats (Node, no browser). Usage: node test/sim.test.js [--quick] [--json out.json]
const fs = require('fs'), path = require('path');
const { load, grab } = require('./load-sim');
const { runHuman } = require('./human');
const S = load(), C = S.CFG;
const quick = process.argv.includes('--quick'), N = quick ? 6 : 20;
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
let fails = 0; const results = {};
function check(id, name, ok, detail) { results[id] = { name, ok, detail }; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; };
function run(st, sec, pre) { const ev = []; const t0 = st.t; while (st.t - t0 < sec) { if (pre) pre(st); S.step(st, C.dt); ev.push(...st.events); st.events.length = 0; } return ev; }
function fresh(seed) { const st = S.create(seed || 1); st.events.length = 0; return st; }
const give = (st, o) => { for (const k in o) { st.bag[k] = o[k]; st.found[k] = true; } };
const stand = (st, pi) => { st.p.x = st.pads[pi].x; st.p.z = st.pads[pi].z; };
const far = st => { st.p.x = 0; st.p.z = 0.5; };   // stand away from every pad (shy cats come in)

check('M0', 'GameMeta 블록이 _common/meta.js와 바이트 단위로 같음', grab('gm-meta') === fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '_common', 'meta.js'), 'utf8'));

// ---------------- rules ----------------
{ // R1 walking over an item picks it up; unlimited bag; respawn
  const st = fresh(3), it = st.items.find(i => i.kind === 'box'); const pl = S.makePilot(false, S.rng(1)); S.aim(pl, S.itemTarget(it));
  const ev = run(st, 8, x => S.pilotStep(x, pl)); const p = ev.find(e => e.type === 'pick');
  far(st); const ev2 = run(st, C.items.box.re * 1.3 + 1); const back = st.items.some(i => i.sp === it.sp);
  check('R1', '물건 옆을 지나가면 저절로 줍고(첫 물건은 새 물건 알림), 그 자리에 다시 생긴다', !!p && ev.some(e => e.type === 'newItem') && st.bag.box >= 1 && back, `줍기 ${p ? p.t || 'ok' : '없음'}, 다시 생김 ${back} (${C.items.box.re}초 ±${C.reJit * 100}%)`);
}
{ // R2 crafting: consumes recipe, unknown/lack/full refused without consuming
  const st = fresh(4); stand(st, 0);
  const r0 = S.craft(st, 0, 'boxhouse');
  give(st, { box: 1 }); const r1 = S.craft(st, 0, 'boxhouse'); const keep = st.bag.box === 1;
  give(st, { box: 2 }); const r2 = S.craft(st, 0, 'boxhouse'); const used = st.bag.box === 0 && st.pads[0].stack.length === 1;
  check('R2', '조합: 재료를 모두 본 조합만, 재료가 부족하면 아무것도 쓰지 않고 거절, 있으면 재료를 쓰고 맨 위에 쌓는다', r0 === 'unknown' && r1 === 'lack' && keep && r2 === 'ok' && used, `모르는 조합 ${r0}, 부족 ${r1}, 성공 ${r2}`);
}
{ // R3 the stack decides who comes: boxhouse → kitten, two cushions → granny, toy on cushions puts granny off
  const st = fresh(5); far(st); give(st, { box: 2 }); S.craft(st, 0, 'boxhouse'); const e1 = run(st, 12);
  const st2 = fresh(5); far(st2); give(st2, { blanket: 4, yarn: 1, cap: 2 }); S.craft(st2, 1, 'cushion'); S.craft(st2, 1, 'toy'); S.craft(st2, 1, 'cushion');
  const off = S.putOff(st2, st2.pads[1]); const e2 = run(st2, 5); const gr = st2.cats.granny.st;
  S.removeTop(st2, 1); S.removeTop(st2, 1); S.craft(st2, 1, 'cushion'); const e3 = run(st2, 12);
  check('R3', '쌓은 것이 오는 고양이를 정한다: 박스집 → 꼬물이, 방석 2 → 할미, 털실 장난감이 끼면 할미가 안 오고 내리면 온다', e1.some(e => e.type === 'arrive' && e.cat === 'kitten') && off.some(o => o.id === 'granny') && gr === 'hide' && e3.some(e => e.type === 'arrive' && e.cat === 'granny'),
    `꼬물이 도착 ${e1.some(e => e.type === 'arrive')}, 장난감 낀 탑의 할미 ${gr}(싫음 ${off.map(o => o.hated).join()}), 내린 뒤 도착 ${e3.some(e => e.type === 'arrive' && e.cat === 'granny')}`);
}
{ // R4 every cat's plan attracts that cat (when it is the one peeking) and nobody hates its own plan
  const bad = [];
  for (const id of C.catOrder) {
    const st = fresh(6); st.area = 2; for (const o of C.catOrder) { st.cats[o].st = o === id ? 'hide' : 'later'; }
    const inf = S.info(C.cats[id].plan.map(f => ({ f }))); const j = S.judge(id, inf);
    if (!j.ok || S.whoComes(st, st.pads[0], C.cats[id].plan.map(f => ({ f }))) !== id) bad.push(id);
  }
  const b = C.cats.boss, jb = S.judge('boss', S.info(b.plan.map(f => ({ f }))));
  check('R4', '고양이 19마리와 대장 모두 설계 표의 계획대로 쌓으면 온다(싫은 것 없음, 흔들리지 않음)', !bad.length && jb.ok && b.plan.length <= C.maxGrand, `안 맞는 고양이 ${bad.join(',') || '없음'}, 대장 계획 ${b.plan.length}개/${C.maxGrand}`);
}
{ // R5 wobble: wide on narrow → wobbly; removing fixes; spring settles < 1.5 s; never collapses
  const st = fresh(7); give(st, { yarn: 2, cap: 4, blanket: 4, box: 4, stick: 4 }); stand(st, 4);
  S.craft(st, 4, 'toy'); const settle = []; let t0 = st.t; run(st, 3, x => { if (Math.abs(x.pads[4].wob.a) > 0.01) settle.push(x.t - t0); });
  const kick1 = settle.length; const tSettle1 = settle.length ? settle[settle.length - 1] : 0;
  S.craft(st, 4, 'cushion'); const wob = S.info(st.pads[4].stack).wobbly; const a0 = Math.abs(st.pads[4].wob.v);
  settle.length = 0; t0 = st.t; run(st, 3, x => { if (Math.abs(x.pads[4].wob.a) > 0.01) settle.push(x.t - t0); }); const tSettle2 = settle.length ? settle[settle.length - 1] : 0;
  const n = st.pads[4].stack.length; S.removeTop(st, 4); const fixed = !S.info(st.pads[4].stack).wobbly; const back = st.bag.blanket === 4 - 2 + 2;
  check('R5', '얹으면 출렁이고 1.5초 안에 멈춘다. 넓은 걸 좁은 것 위에 얹으면 흔들흔들, 내리면 사라지고 재료가 돌아온다. 무너지지 않는다', kick1 > 0 && tSettle1 < 1.5 && tSettle2 < 1.5 && wob && a0 > 0 && n === 2 && fixed && back,
    `첫 출렁임 멈춤 ${tSettle1.toFixed(2)}s, 흔들흔들 뒤 ${tSettle2.toFixed(2)}s, 흔들흔들 ${wob}, 내린 뒤 ${fixed ? '고쳐짐' : '그대로'}, 담요 돌려받음 ${back}`);
}
{ // R6 shy cat waits while the player stands on the pad, comes in when the player steps away
  const st = fresh(8); give(st, { box: 2 }); stand(st, 0); S.craft(st, 0, 'boxhouse');
  const e1 = run(st, 14); const shy = e1.some(e => e.type === 'shy') && st.cats.kitten.st === 'come';
  far(st); const e2 = run(st, 8);
  check('R6', '수줍음: 플레이어가 아지트에 있으면 고양이가 앞에서 기다리고, 비켜 주면 들어온다', shy && e2.some(e => e.type === 'arrive' && e.cat === 'kitten'), `기다림 ${shy}, 비킨 뒤 도착 ${e2.some(e => e.type === 'arrive')}`);
}
{ // R7 gates open at 3 / 7 cats; locked area keeps the player out
  const st = fresh(9); const zm0 = S.zMax(st);
  far(st); give(st, { box: 4, blanket: 6 }); S.craft(st, 0, 'boxhouse'); run(st, 15); S.craft(st, 2, 'cushion'); S.craft(st, 2, 'cushion'); run(st, 15); S.craft(st, 1, 'boxhouse'); S.craft(st, 1, 'cushion'); const ev = run(st, 15);
  check('R7', `대문: 닫힌 구역에는 못 들어가고, 고양이 ${C.gates[0].need}마리가 되면 B가 열린다(C는 ${C.gates[1].need}마리)`, zm0 < C.gates[0].z && ev.some(e => e.type === 'unlock' && e.area === 1) && S.zMax(st) > C.gates[0].z, `닫혔을 때 최대 z ${zm0}, 열린 뒤 ${S.zMax(st)}`);
}
{ // R8 helpers: arrived cat guides to its stash after the delay, then brings gifts; stash once
  const st = fresh(10); far(st); give(st, { box: 2 }); S.craft(st, 0, 'boxhouse'); const ev = run(st, 15 + C.guideDelay + 30 + C.cats.kitten.every + 5);
  const stash = ev.filter(e => e.type === 'stash'), gift = ev.filter(e => e.type === 'gift' && e.cat === 'kitten');
  check('R8', '이사 온 고양이가 보물 자리로 안내해 물건 더미를 꺼내고(한 번), 그 뒤 선물을 물어 온다', stash.length === 1 && stash[0].cat === 'kitten' && gift.length >= 1, `보물 ${stash.map(e => e.stash)}, 선물 ${gift.length}개`);
}
{ // R9 wish reactions fire once per cat per condition, not on hated stacks
  const st = fresh(11); far(st); for (const o of C.catOrder) st.cats[o].st = 'later'; st.area = 2; st.cats.cheese.st = 'hide';
  give(st, { box: 4, blanket: 4 }); S.craft(st, 3, 'boxhouse'); const e1 = st.events.filter(e => e.type === 'wish'); st.events.length = 0;
  S.removeTop(st, 3); S.craft(st, 3, 'boxhouse'); const e2 = st.events.filter(e => e.type === 'wish');
  check('R9', '바람 반응: 처음 다가가면 "힐끗", 조건 하나를 채우면 "마음에 들어요", 고양이·조건마다 한 번만', e1.length === 2 && e1.some(e => e.k === null) && e1.some(e => e.k === 'box') && e2.length === 0, `첫 박스집 ${e1.map(e => e.k)}, 다시 쌓기 ${e2.length}`);
}
{ // R10 save round trip
  const st = fresh(12); far(st); give(st, { box: 4, blanket: 2 }); S.craft(st, 0, 'boxhouse'); run(st, 15); S.craft(st, 2, 'cushion');
  const sv = JSON.parse(JSON.stringify(S.toSave(st))); const st2 = S.create(99, { save: sv });
  const same = st2.cats.kitten.st === 'home' && st2.pads[0].cat === 'kitten' && st2.pads[2].stack.length === 1 && st2.bag.box === st.bag.box && st2.found.blanket && Math.abs(st2.t - st.t) < 1;
  check('R10', '저장 왕복: 가방, 쌓은 것, 이사 온 고양이, 발견, 시간이 그대로 돌아온다', same, `저장 크기 ${JSON.stringify(sv).length}바이트`);
}
{ // R11 layout: pads do not overlap each other, nothing inside a gate, every cat has a hiding place and stash
  const P = C.pads, bad = [];
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (Math.hypot(P[i].x - P[j].x, P[i].z - P[j].z) < C.padR * 2 + 0.1) bad.push(P[i].id + '-' + P[j].id);
  for (const g of C.gates) { for (const p of P) if (Math.abs(p.z - g.z) < C.padR + 0.3) bad.push('gate-' + p.id); for (const s of C.spawns) if (Math.abs(s[2] - g.z) < 0.6) bad.push('gate-' + s.join()); }
  for (const id of C.catOrder) if (!C.stashes[C.cats[id].stash]) bad.push('stash-' + id);
  check('R11', '배치: 아지트끼리 겹치지 않고, 대문 위에 아무것도 없고, 고양이마다 보물 자리가 있다', !bad.length, bad.join(' ') || `아지트 ${P.length}자리, 물건 자리 ${C.spawns.length}, 보물 ${Object.keys(C.stashes).length}`);
}
{ // R12 idling does nothing
  const st = fresh(13); const ev = run(st, 600);
  check('R12', '방치하면 아무 고양이도 오지 않는다 (10분)', S.housed(st) === 0 && !ev.some(e => e.type === 'come'), `이사 온 고양이 ${S.housed(st)}`);
}

{ // R14 a stash brings out what the goal line is missing first (then its usual things), same count
  const st = fresh(15); far(st); give(st, { box: 2 }); S.craft(st, 0, 'boxhouse'); run(st, 15);
  const g = S.goal(st), want = Object.keys(g.miss);
  const ev = run(st, C.guideDelay + 30).filter(e => e.type === 'stash'), n = Object.values(C.stashes[C.cats.kitten.stash].items).reduce((a, b) => a + b, 0);
  check('R14', '보물 더미는 목표 줄에 모자란 물건부터 꺼낸다(개수는 그대로)', ev.length === 1 && ev[0].items.length === n && want.includes(ev[0].items[0]), `목표 ${g.cat} 모자람 ${JSON.stringify(g.miss)}, 보물 ${ev[0] && ev[0].items}`);
}
{ // R13 reload while a cat is on its way (B-03): the cat keeps coming and moves in
  const st = fresh(14); give(st, { box: 2 }); stand(st, 0); S.craft(st, 0, 'boxhouse'); run(st, 0.5);
  const coming = st.cats.kitten.st === 'come';
  const st2 = S.create(14, { save: JSON.parse(JSON.stringify(S.toSave(st))) });
  const again = st2.cats.kitten.st === 'come' && st2.pads[0].coming === 'kitten';
  far(st2); const ev = run(st2, 15);
  check('R13', '고양이가 오는 중에 새로고침해도 다시 오는 중이고, 비켜 주면 이사 온다', coming && again && ev.some(e => e.type === 'arrive' && e.cat === 'kitten'), `저장 시 ${st.cats.kitten.st}, 불러온 뒤 ${st2.cats.kitten.st}/${st2.pads[0].coming}, 도착 ${ev.some(e => e.type === 'arrive')}`);
}

// ---------------- balance and choice ----------------
const bots = { smart: [], random: [] };
for (const prof of ['smart', 'random']) for (let s = 1; s <= (quick ? 4 : 10); s++) { const st = S.runBot(prof, s, 2400); bots[prof].push({ done: st.complete, t: st.complete ? st.endT : 2400, at600: st.stats.cats.filter(c => c[1] <= 600).length }); }
const sm = med(bots.smart.map(r => r.t)), rd = med(bots.random.map(r => r.t)), sc = med(bots.smart.map(r => r.at600)), rc = med(bots.random.map(r => r.at600));
check('P1', '계획해서 쌓는 봇이 무작위 봇보다 10분 시점 고양이 2배 이상, 완주 1.5배 이상 빠름', sc >= rc * 2 && rd >= sm * 1.5, `smart 완주 중앙값 ${Math.round(sm)}초·10분에 ${sc}마리, random ${bots.random.filter(r => r.done).length}/${bots.random.length} 완주·중앙값 ${Math.round(rd)}초(40분 상한)·10분에 ${rc}마리`);
const batches = quick ? [1] : [1, 21, 41, 61], rows = [];
let allOK = true, firstOK = true;
for (const f of batches) {
  const hum = []; for (let s = f; s < f + N; s++) hum.push(runHuman(s));
  const hm = med(hum.map(r => r.min)), gapOK = hum.filter(r => r.gap <= 45).length, first = hum.filter(r => r.firstCat <= 60).length, done = hum.filter(r => r.done).length;
  const ok = hm >= 9.5 && hm <= 12.5 && gapOK >= Math.ceil(N * 0.9) && done === N; if (!ok) allOK = false; if (first < Math.ceil(N * 0.9)) firstOK = false;
  rows.push(`시드 ${f}~${f + N - 1}: 중앙값 ${hm.toFixed(2)}분(${Math.min(...hum.map(r => r.min)).toFixed(2)}~${Math.max(...hum.map(r => r.min)).toFixed(2)}), 간격≤45초 ${gapOK}/${N}(최악 ${Math.max(...hum.map(r => r.gap)).toFixed(0)}초), 첫 고양이≤60초 ${first}/${N}, 완주 ${done}/${N}`);
}
check('P2', '사람형 봇(D-013): 묶음마다 완주 중앙값 9.5~12.5분, 의미 있는 단계 간격 ≤45초 ≥ 18/20, 모두 완주', allOK, rows.join(' / '));
check('P3', '첫 1분 안에 첫 고양이(사람형 봇, 묶음마다 18/20 이상)', firstOK, '');

if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1));
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
