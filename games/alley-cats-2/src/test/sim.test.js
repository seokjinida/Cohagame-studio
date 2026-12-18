// Rules, balance and choice tests for alley-cats-2 (Node, no browser). Usage: node test/sim.test.js [--quick] [--json out.json]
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
const give = (st, o) => { for (const k in o) { st.bag[k] = o[k]; if (C.items[k]) st.found[k] = true; } };
const stand = (st, pi) => { st.p.x = st.pads[pi].x; st.p.z = st.pads[pi].z - 0.5; S.step(st, 0); st.events.length = 0; };
const far = st => { st.p.x = 0; st.p.z = 0.5; S.step(st, 0); st.events.length = 0; };
const home = (st, id, pi) => { const c = st.cats[id], pad = st.pads[pi]; c.st = 'home'; c.pad = pi; c.x = pad.x; c.z = pad.z; pad.cat = id; if (!pad.base) pad.base = 'boxhouse'; };

check('M0', 'GameMeta 블록이 _common/meta.js와 바이트 단위로 같음', grab('gm-meta') === fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '_common', 'meta.js'), 'utf8'));

// ---------------- rules: slot assembly ----------------
{ // R1 walking over an item picks it up, it respawns
  const st = fresh(3), it = st.items.find(i => i.kind === 'box'); const pl = S.makePilot(false, S.rng(1)); S.aim(pl, S.itemTarget(it));
  const ev = run(st, 8, x => S.pilotStep(x, pl)); const p = ev.find(e => e.type === 'pick');
  far(st); run(st, C.items.box.re * 1.3 + 1); const back = st.items.some(i => i.sp === it.sp);
  check('R1', '물건 위를 지나가면 줍고 같은 자리에 다시 생긴다', !!p && st.bag.box >= 1 && back, `다시 생김 ${back}`);
}
{ // R2 slots: base first; pillar needs a base; top / base swap give the old piece back; side pieces go around; taking the base only when it is alone
  const st = fresh(4); for (const id of C.catOrder) st.cats[id].st = 'later'; stand(st, 0);
  give(st, { box: 6, blanket: 4, stick: 8, cap: 2, yarn: 2 });
  const r0 = S.place(st, 0, 'step'), r1 = S.place(st, 0, 'boxhouse'), r2 = S.place(st, 0, 'step'), r3 = S.place(st, 0, 'roof');
  const b1 = st.bag.box, s1 = st.bag.stick; const r4 = S.place(st, 0, 'hammock'); const back = st.bag.box === b1 + 1 && st.bag.stick === s1 - 1 + 1;
  const r5 = S.place(st, 0, 'yarnball'), r6 = S.take(st, 0, 'boxhouse');
  const pad = st.pads[0], inf = S.info(pad);
  check('R2', '칸 조립: 바닥 없이 기둥 불가, 꼭대기 교체 시 재료 반환, 옆은 둘레, 다른 칸이 있으면 바닥은 못 뺌', r0 === 'nobase' && r1 === 'ok' && r2 === 'ok' && r3 === 'ok' && r4 === 'ok' && back && r5 === 'ok' && r6 === 'busy' && pad.top === 'hammock' && pad.sides.join() === 'yarnball' && Math.abs(inf.h - (0.9 + 1 + 0.45)) < 1e-6,
    `${[r0, r1, r2, r3, r4, r5, r6].join(',')} h ${inf.h}`);
}
{ // R3 height only from pillars, wobble only when pillars exceed the base's stability
  const st = fresh(5); stand(st, 3); give(st, { blanket: 4, stick: 8, box: 4 });
  S.place(st, 3, 'cushion'); S.place(st, 3, 'step'); const w1 = S.info(st.pads[3]).wobbly; S.place(st, 3, 'step'); const w2 = S.info(st.pads[3]).wobbly;
  const st2 = fresh(5); stand(st2, 3); give(st2, { box: 4, stick: 8 }); S.place(st2, 3, 'boxhouse'); for (let i = 0; i < 3; i++) S.place(st2, 3, 'step'); const w3 = S.info(st2.pads[3]).wobbly;
  const ev = run(st, 0.2); const amp = Math.abs(st.pads[3].wob.a) + Math.abs(st.pads[3].wob.v);
  check('R3', '높이는 기둥(캣타워 단)으로만, 흔들림은 바닥 튼튼함(방석1·숨숨집2·박스집3)보다 기둥이 많을 때만', !w1 && w2 && !w3 && amp > 0, `방석+1단 ${w1}, 방석+2단 ${w2}, 박스집+3단 ${w3}`);
}
// ---------------- taste types ----------------
{ // T1 place: a cat that wants a sunny place never comes to a pad that is not sunny, even when the assembly fits
  const st = fresh(6); st.cats.kitten.st = 'later'; st.cats.granny.st = 'hide'; st.area = 0;
  give(st, { blanket: 4 }); stand(st, 0); S.place(st, 0, 'cushion'); far(st); const e1 = run(st, 1);
  const sunny = st.pads.findIndex(p => p.place === 'sunny' && p.area === 0); stand(st, sunny); S.place(st, sunny, 'cushion'); const e2 = run(st, 0.1);
  check('T1', '장소 취향: 할미(양지)는 같은 방석이라도 양지 자리에만 온다', !e1.some(e => e.type === 'come' && e.cat === 'granny') && st.pads[sunny].coming === 'granny', `양지 패드 ${C.pads[sunny].name}`);
}
{ // T2 play: crafting at the bench (only standing there), the mini-game fills the heart, the cat then comes
  const st = fresh(7); st.area = 1; st.types.play = true; for (const id of ['kitten', 'granny', 'bori']) st.cats[id].st = 'later'; st.cats.bangul.st = 'hide';
  give(st, { cap: 2, yarn: 2, box: 4 });
  const far1 = S.craftAt(st, 'bench', 'bell'); const B = C.spots.bench; st.p.x = B.x + 0.6; st.p.z = B.z; S.step(st, 0); const ok = S.craftAt(st, 'bench', 'bell');
  const water = st.pads.findIndex(p => p.place === 'water' && p.area <= 1); stand(st, water); S.place(st, water, 'boxhouse'); const before = st.pads[water].coming;
  const c = st.cats.bangul; st.p.x = c.x - 1.1; st.p.z = c.z; S.step(st, 0); const sp = S.startPlay(st, 'bangul');
  let n = 0; while (st.play && n < 400) { S.playInput(st, 0.25 * C.dt); S.step(st, C.dt); n++; }
  check('T2', '놀이 취향: 작업대 앞에서만 장난감을 만들고, 미니게임으로 마음(♥)을 열어야 방울이가 온다', far1 === 'far' && ok === 'ok' && !before && sp === 'ok' && st.heart.bangul.play && st.pads[water].coming === 'bangul', `${far1}/${ok}, 미니게임 ${(n * C.dt).toFixed(1)}초`);
}
{ // T3 snack: give the snack at the hiding cat
  const st = fresh(8); st.area = 2; Object.assign(st.types, { play: true, snack: true }); for (const id of C.catOrder) if (st.cats[id].st === 'hide') st.cats[id].st = 'later'; st.cats.chubby.st = 'hide';
  give(st, { fish: 1, milk: 1 }); const T = C.spots.table; st.p.x = T.x + 0.6; st.p.z = T.z; S.step(st, 0); S.craftAt(st, 'table', 'porridge');
  const c = st.cats.chubby; st.p.x = c.x + 1.1; st.p.z = c.z; S.step(st, 0); const r = S.giveSnack(st, 'chubby');
  check('T3', '간식 취향: 간식 테이블에서 만든 생선 우유죽을 숨은 뚱이에게 주면 마음이 열린다', r === 'ok' && st.heart.chubby.snack && st.bag.porridge === 0, r);
}
{ // T4 neighbour: kkami only next to tuxedo; somi never next to tuxedo
  const st = fresh(9); st.area = 2; Object.assign(st.types, { play: true, snack: true, nb: true }); for (const id of C.catOrder) if (st.cats[id].st === 'hide') st.cats[id].st = 'later';
  const tp = st.pads.findIndex(p => p.id === 'P16'); home(st, 'tuxedo', tp); st.cats.kkami.st = 'hide'; st.cats.somi.st = 'hide'; st.heart.somi.snack = true;
  const nbI = st.pads[tp].nb[0], farI = st.pads.findIndex(p => !p.grand && !st.pads[tp].nb.includes(p.i) && p.i !== tp);
  const okFar = S.judgePlace(st, 'kkami', st.pads[farI]).ok, okNb = S.judgePlace(st, 'kkami', st.pads[nbI]).ok, somiNb = S.judgePlace(st, 'somi', st.pads[nbI]).ok;
  check('T4', '이웃 취향: 까미는 턱시 옆집만, 솜뭉치는 턱시 옆집은 싫다', !okFar && okNb && !somiNb, `옆집 ${C.pads[nbI].name}, 먼 집 ${farI >= 0 ? C.pads[farI].name : '-'}`);
}
{ // T5 types open over time and later cats combine types
  const order = C.catOrder.map(id => S.typesOf(id).length), comb = C.catOrder.filter(id => S.typesOf(id).length >= 2).length;
  const at = C.typeOrder.map(k => k + '@' + C.types[k].at).join(' ');
  check('T5', '취향 종류가 시간에 따라 열리고(놀이 3·간식 7·이웃 9마리), 뒤 고양이는 취향을 섞는다', C.types.play.at > 0 && C.types.snack.at > C.types.play.at && C.types.nb.at > C.types.snack.at && comb >= 8, `${at}, 섞인 고양이 ${comb}/${C.catOrder.length}`);
}
// ---------------- workers, petting ----------------
{ // W1 slots open at milestones (2 cats housed → first slot); an assigned cat brings its item; not every cat works
  const st = fresh(10), bot = S.makeBot('smart', 10); let at1 = null;
  while (S.housed(st) < 2 && st.t < 300) { if (S.housed(st) === 1 && at1 == null) at1 = st.slots; S.botStep(st, bot); S.step(st, C.dt); st.events.length = 0; }
  const n2 = st.slots; for (const id of C.catOrder) if (S.workerSlot(st, id) >= 0) S.unassign(st, id);
  const worker = C.catOrder.find(id => S.homeOf(st, id) != null && S.works(id)), r1 = S.assign(st, worker), it = C.cats[worker].work.item;
  const st2 = fresh(10); home(st2, 'granny', 1); st2.slots = 1; const r2 = S.assign(st2, 'granny');
  const b0 = st.bag[it]; far(st); run(st, C.cats[worker].work.every + 1); const got = st.bag[it] - b0;
  check('W1', '일꾼: 고양이 2마리면 첫 칸이 열리고, 맡기면 특기 물건을 가방에 넣으며, 일 안 하는 고양이(할미)도 있다', at1 === 0 && n2 >= 1 && r1 === 'ok' && got >= 1 && r2 === 'no', `1마리 칸 ${at1}, 2마리 칸 ${n2}, ${worker} → +${got} ${it}, 할미 ${r2}`);
}
{ // W2 swapping: a full slot is replaced
  const st = fresh(11); home(st, 'kitten', 0); home(st, 'bori', 4); st.slots = 1;
  S.assign(st, 'kitten'); const r = S.assign(st, 'bori', 0);
  check('W2', '일꾼 칸이 차면 고르는 칸의 고양이와 바꾼다', r === 'ok' && st.workers[0] === 'bori' && S.workerSlot(st, 'kitten') < 0, st.workers.join(','));
}
{ // W3 petting at home: a heart every petT, affection makes work faster, capped
  const st = fresh(12); home(st, 'kitten', 0); stand(st, 0);
  const e0 = S.workEvery(st, 'kitten'); let hearts = 0; for (let i = 0; i < 40 * 30; i++) { const r = S.pet(st, 'kitten', C.dt); if (r === 'heart') hearts++; }
  const e1 = S.workEvery(st, 'kitten');
  check('W3', '쓰다듬기: 꾹 누르면 애정이 쌓이고(최대 5) 일꾼 속도가 빨라진다', hearts === C.affMax && e1 < e0 * 0.65, `${e0.toFixed(0)}초 → ${e1.toFixed(0)}초`);
}
// ---------------- goal, hint ----------------
{ // G1 the goal line shows the wish; the hint (next step) only for the first cat, after a wrong try, or after idling
  const st = fresh(13); const g0 = S.goal(st), h0 = S.hintOn(st, g0.cat);
  home(st, 'granny', 1); st.cats.granny.st = 'home'; st.goalSince = st.t; st.lastProg = st.t; const g1 = S.goal(st); const h1 = S.hintOn(st, g1.cat);
  give(st, { blanket: 4 }); stand(st, g1.pad); S.place(st, g1.pad, 'cushion'); const h2 = S.hintOn(st, g1.cat);
  check('G1', '힌트(다음 할 일)는 첫 고양이·틀린 시도·25초 정체 때만 켜진다', h0 && !h1 && (h2 || S.goal(st).plan.places.includes('cushion')), `첫 고양이 ${h0}, 두 번째 처음 ${h1}, 틀린 조각 뒤 ${h2}`);
}
{ // G2 save → load keeps assemblies, workers, hearts, affection, types
  const st = fresh(14); home(st, 'kitten', 0); st.pads[0].pil = 1; st.pads[0].top = 'roof'; st.pads[0].sides = ['yarnball']; st.slots = 1; st.workers[0] = 'kitten'; st.aff.kitten = 3; st.heart.bangul.play = true; st.types.play = true;
  const sv = JSON.parse(JSON.stringify(S.toSave(st))), st2 = S.create(99, { save: sv }), p = st2.pads[0];
  check('G2', '저장/불러오기: 칸 조립, 일꾼, 마음, 애정, 취향 종류가 그대로', p.base === 'boxhouse' && p.pil === 1 && p.top === 'roof' && p.sides.join() === 'yarnball' && st2.workers[0] === 'kitten' && st2.aff.kitten === 3 && st2.heart.bangul.play && st2.types.play && st2.cats.kitten.st === 'home', '');
}
// ---------------- bots, pacing ----------------
const bots = { smart: [], random: [] };
for (let s = 1; s <= (quick ? 3 : 8); s++) for (const k of ['smart', 'random']) { const st = S.runBot(k, s, 2400); bots[k].push({ done: st.complete, t: st.complete ? st.endT : 2400, at10: st.stats.cats.filter(c => c[1] <= 600).length }); }
{ const sm = med(bots.smart.map(r => r.t)), rd = med(bots.random.map(r => r.t)), sc = med(bots.smart.map(r => r.at10)), rc = med(bots.random.map(r => r.at10));
  check('P1', '계획하는 봇이 무작위 봇보다 확실히 빠름 (완주 시간 2배 이상 빠르고, 무작위 봇은 절반 넘게 40분 안에 못 끝냄)', sm * 2 <= rd && bots.smart.every(r => r.done) && bots.random.filter(r => r.done).length * 2 < bots.random.length, `smart 중앙값 ${Math.round(sm)}초·10분에 ${sc}마리, random ${bots.random.filter(r => r.done).length}/${bots.random.length} 완주·중앙값 ${Math.round(rd)}초(40분 상한)·10분에 ${rc}마리`); }
{ const rows = [], firsts = []; let allOK = true, firstOK = true;
  const batches = quick ? [[1, 6]] : [[1, 20], [21, 40], [41, 60], [61, 80], [81, 100], [101, 120]];
  for (const [a, b] of batches) {
    const rs = []; for (let s = a; s <= b; s++) rs.push(runHuman(s));
    const m = med(rs.map(r => r.min)), ok45 = rs.filter(r => r.gap <= 45).length, done = rs.filter(r => r.done).length, f60 = rs.filter(r => r.firstCat != null && r.firstCat <= 60).length, need = Math.floor(rs.length * 0.9);
    const ok = m >= 9.5 && m <= 12.5 && ok45 >= need && done === rs.length; allOK = allOK && ok; firstOK = firstOK && f60 >= need;
    rows.push(`${a}-${b}: ${m.toFixed(2)}분, ≤45초 ${ok45}/${rs.length}, 완주 ${done}`); firsts.push(f60);
  }
  check('P2', '사람형 봇: 묶음마다 완주 중앙값 9.5~12.5분, 엄격한 간격 ≤45초 ≥ 90%, 모두 완주', allOK, rows.join(' / '));
  check('P3', '첫 1분 안에 첫 고양이(사람형 봇, 묶음마다 90% 이상)', firstOK, firsts.join(','));
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1));
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
