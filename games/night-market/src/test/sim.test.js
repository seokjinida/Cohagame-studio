// Rules, balance and choice tests for night-market (Node, no browser). Usage: node test/sim.test.js [--quick] [--json out.json]
const fs = require('fs'), path = require('path');
const { load, grab } = require('./load-sim');
const { runHuman } = require('./human');
const S = load(), C = S.CFG, R = C.rec, W = C.W, N = C.N;
const quick = process.argv.includes('--quick');
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
let fails = 0; const results = {};
function check(id, name, ok, detail) { results[id] = { name, ok: !!ok, detail }; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const med = a => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2; };
const at = (c, r) => r * W + c;
function board(map) { const b = new Array(N).fill(null); for (const k in map) b[+k] = map[k]; return b; }
// a stall at evening e, opened, with the given orders seated and the given board ready to cook
function stall(e, orders, cells, seed) {
  const st = S.create(seed || 1);
  for (let i = 1; i <= e; i++) { st.phase = 'result'; st.result = { out: false, last: false }; S.next(st); S.leaveShop(st); }
  if (st.phase === 'intro') S.begin(st);
  if (orders) st.seats = orders.map((o, i) => o && { id: 900 + i, look: 0, order: o, pat: 3, max: 3 });
  st.phase = 'tool'; if (cells) st.board = board(cells); st.events.length = 0; return st;
}
const evs = (st, type) => st.events.filter(e => e.type === type);

check('M0', 'GameMeta 블록이 _common/meta.js와 바이트 단위로 같음', grab('gm-meta') === fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '_common', 'meta.js'), 'utf8'));

// ---------------- cooking on the board ----------------
{ // R1 adjacency: a recipe cooks only on connected cells (up, down, left, right)
  const un = ['eomukbar', 'bungeo'];
  const a = S.plan(board({ [at(0, 0)]: 'eomuk', [at(1, 0)]: 'kkochi' }), un).steps;
  const b = S.plan(board({ [at(0, 0)]: 'eomuk', [at(1, 1)]: 'kkochi' }), un).steps;   // diagonal
  const c = S.plan(board({ [at(4, 0)]: 'eomuk', [at(0, 1)]: 'kkochi' }), un).steps;   // row wrap
  const d = S.plan(board({ [at(2, 1)]: 'banjuk', [at(2, 2)]: 'pat' }), un).steps;
  check('R1', '재료는 상하좌우로 붙어 있어야 요리가 된다 (대각선·줄 넘김 안 됨)', a.length === 1 && a[0].r === 'eomukbar' && !b.length && !c.length && d.length === 1 && d[0].r === 'bungeo', `붙음 ${a.length}, 대각 ${b.length}, 줄넘김 ${c.length}`);
}
{ // R2 chains: tteok+eomuk+sauce → 떡볶이, then 떡볶이 + adjacent egg → 계란 떡볶이; three-input recipes take any connected shape
  const un = ['eomukbar', 'tteokbar', 'tteokbokki', 'eggbokki'];
  const P = S.plan(board({ [at(1, 1)]: 'tteok', [at(2, 1)]: 'eomuk', [at(2, 2)]: 'sauce', [at(3, 1)]: 'egg' }), un);
  const P2 = S.plan(board({ [at(1, 1)]: 'tteok', [at(2, 1)]: 'eomuk', [at(2, 2)]: 'sauce', [at(4, 3)]: 'egg' }), un);
  const left = P.board.filter(Boolean);
  check('R2', '연쇄 요리: 떡+어묵+고추장 → 떡볶이, 옆에 계란이 있으면 계란 떡볶이 (한 판에 두 단계)', P.steps.map(s => s.r).join() === 'tteokbokki,eggbokki' && left.join() === 'eggbokki' && P2.steps.map(s => s.r).join() === 'tteokbokki', P.steps.map(s => s.r).join('→'));
}
{ // R3 a dish a seated customer ordered is not cooked away into the next tier, unless there are more of it than orders
  const un = ['tteokbar', 'tteokbokki', 'eggbokki'];
  const cells = { [at(1, 1)]: 'tteok', [at(2, 1)]: 'eomuk', [at(2, 2)]: 'sauce', [at(3, 1)]: 'egg' };
  const st = stall(3, ['tteokbokki', 'pajeon', 'pajeon'], cells); S.cook(st);
  const sv = evs(st, 'serve'); const noOrder = S.plan(board(cells), un, {}).steps.map(s => s.r).join();
  check('R3', '손님이 주문한 요리는 다음 단계로 넘기지 않는다 (떡볶이 주문 → 떡볶이로 내줌)', sv.length === 1 && sv[0].r === 'tteokbokki' && noOrder === 'tteokbokki,eggbokki', `주문 없을 때 ${noOrder}`);
}
{ // R4 serve: ordered dish → reputation h and coins p; leftovers a menu uses go to the warming tray (cap), the rest sell for half
  const st = stall(1, ['tteokbar', 'tteokbokki', null], { [at(0, 0)]: 'tteok', [at(1, 0)]: 'kkochi', [at(0, 3)]: 'eomuk', [at(1, 3)]: 'kkochi', [at(3, 3)]: 'tteok', [at(4, 3)]: 'kkochi' });
  const h0 = st.heart, c0 = st.coins; S.cook(st);
  const sv = evs(st, 'serve'), wm = evs(st, 'warm'), sl = evs(st, 'sell');
  check('R4', '주문한 요리를 내면 ♥와 동전, 남은 요리는 메뉴에 쓰이면 보온대(2칸)로, 아니면 반값에 팔림', sv.length === 1 && sv[0].r === 'tteokbar' && st.heart - h0 === R.tteokbar.h && wm.length === 2 && st.warm.length === 2 && sl.length === 0 && st.coins - c0 === R.tteokbar.p,
    `serve ${sv.map(e => e.r)}, warm ${st.warm}, sell ${sl.map(e => e.r)}`);
  // the next customer for a warm dish is served from the tray, and an unused leftover sells
  const st2 = stall(1, ['eomukbar'], { [at(0, 0)]: 'banjuk', [at(1, 0)]: 'pat' }); st2.warm = ['eomukbar']; const c1 = st2.coins; S.cook(st2);
  const s2 = evs(st2, 'serve'), sl2 = evs(st2, 'sell');
  check('R5', '보온대의 요리로 나중 손님을 받고, 오늘 메뉴에 안 쓰이는 요리(붕어빵, 하굣길)는 반값(올림)에 팔린다', s2.length === 1 && s2[0].from === 'warm' && sl2.length === 1 && sl2[0].r === 'bungeo' && st2.coins - c1 === R.eomukbar.p + Math.ceil(R.bungeo.p / 2), `${s2.map(e => e.from)}, sell ${sl2.map(e => e.r + ' ' + e.coins)}`);
}
{ // R6 patience: every cook a waiting customer loses one patience; at 0 the customer leaves and reputation drops by leaveH
  const st = stall(0, ['eomukbar', 'bungeo'], {}); st.seats[0].pat = 1; st.seats[1].pat = 3; const h0 = st.heart; S.cook(st);
  const lv = evs(st, 'leave');
  check('R6', '기다림: 요리할 때마다 인내 1 감소, 0이면 떠나고 ♥ -1 (떠난 이유 기록)', lv.length === 1 && lv[0].r === 'eomukbar' && st.heart - h0 === -C.leaveH && st.eveLog.left.eomukbar === 1 && st.seats.filter(Boolean).some(c => c.order === 'bungeo' && c.pat === 2), `heart ${st.heart - h0}`);
}
{ // R7 lamps: an evening below its target puts out a lantern; the last lantern out ends the run; finishing the last evening wins
  const st = S.create(5); S.begin(st); let lost = 0;
  while (st.phase !== 'over' && st.phase !== 'won') {
    if (st.phase === 'ready') S.spin(st, { auto: true }); else if (st.phase === 'tool') S.cook(st); else if (st.phase === 'pick') S.skip(st);
    else if (st.phase === 'result') { if (!st.result.pass) lost++; S.next(st); } else if (st.phase === 'shop') S.leaveShop(st); else if (st.phase === 'intro') S.begin(st);
    st.events.length = 0;
  }
  const st2 = stall(5, [], {}); st2.phase = 'result'; st2.result = { out: false, last: true, pass: true }; S.next(st2);
  check('R7', '목표 ♥에 못 미친 저녁마다 등불 하나가 꺼지고, 3개 다 꺼지면 끝, 마지막 저녁을 마치면 승리', st.phase === 'over' && lost === C.lamps && st.lamps === 0 && st2.phase === 'won', `꺼진 저녁 ${lost}, 끝난 저녁 ${st.eve + 1}`);
}
// ---------------- tools ----------------
{ // R8 tongs swap two neighbouring cells (charges), re-roll redraws one column; neither works without charges
  const st = stall(1, ['tteokbar'], { [at(0, 0)]: 'tteok', [at(2, 0)]: 'kkochi' });
  const noT = S.swap(st, at(1, 0), at(2, 0)); st.tools.tongs = 2;
  const far = S.swap(st, at(0, 0), at(2, 0)), ok = S.swap(st, at(1, 0), at(2, 0));
  st.tools.respin = 1; const before = st.board.slice(); const rr = S.respin(st, 4), rr2 = S.respin(st, 4);
  const changedOnly4 = before.every((x, i) => i % W === 4 || x === st.board[i]) && [0, 1, 2, 3].every(r => st.board[r * W + 4]);
  S.cook(st);
  check('R8', '집게는 이웃한 두 칸만 바꾸고(횟수 소모), 다시 담기는 한 줄만 새로 돌림, 횟수 없으면 안 됨', !noT && !far && ok && st.tools.tongs === 1 && rr && !rr2 && changedOnly4 && evs(st, 'serve').some(e => e.r === 'tteokbar'), `swap ${noT}/${far}/${ok}, respin ${rr}/${rr2}`);
}
{ // R9 spin with tools stops in the tool phase; without tools it cooks right away
  const st = S.create(2); S.begin(st); S.spin(st); const auto = st.phase;
  const st2 = S.create(2); S.begin(st2); st2.tools.tongs = 1; S.spin(st2); const held = st2.phase; S.cook(st2);
  check('R9', '도구가 있으면 돌린 뒤 멈춰서 손볼 수 있고, 없으면 바로 요리', auto === 'pick' && held === 'tool' && st2.phase === 'pick', `${auto}/${held}`);
}
// ---------------- picks ----------------
{ // R10 pick 1 of 3: ingredient +3 copies, remove −3 (keeps minPool), fire doubles a dish's reputation, skip +2 coins
  const st = S.create(3); S.begin(st); S.spin(st); const o = st.offers; const k = o[0].id, p0 = st.pool[k];
  const okIng = o.length === 3 && o.every(x => x.k === 'ing') && S.pick(st, 0) && st.pool[k] === p0 + C.pickAdd && st.phase === 'ready';
  st.phase = 'pick'; st.offers = [{ k: 'util', id: 'remove' }]; const e0 = st.pool.eomuk; const okRem = S.pick(st, 0, 'eomuk') && st.pool.eomuk === e0 - C.removeN;
  st.phase = 'pick'; st.offers = [{ k: 'util', id: 'fire', r: 'eomukbar' }]; S.pick(st, 0); const c0 = st.coins;
  st.phase = 'pick'; st.offers = [{ k: 'ing', id: 'pat', n: 3 }]; S.skip(st); const okSkip = st.coins - c0 === C.skipCoins;
  const st2 = stall(0, ['eomukbar'], { [at(0, 0)]: 'eomuk', [at(1, 0)]: 'kkochi' }); st2.fire = { eomukbar: 1 }; const h0 = st2.heart; S.cook(st2);
  const small = S.create(3); S.begin(small); small.ings.forEach((x, i) => { small.pool[x] = i < 2 ? 2 : 1; }); small.phase = 'pick'; small.offers = [{ k: 'util', id: 'remove' }]; const noRem = !S.pick(small, 0, 'eomuk');
  check('R10', '고르기: 재료 +3, 재료 빼기 -3(바구니 최소 6), 센 불은 그 요리 ♥ 2배, 넘기면 동전 +2', okIng && okRem && okSkip && st2.heart - h0 === 2 * R.eomukbar.h && noRem, `ing ${okIng} remove ${okRem} skip ${okSkip} fire ${st2.heart - h0} min ${noRem}`);
}
{ // R11 offers widen: first evening ingredients only, tool cards from the second evening; first customers order the simple dishes
  const st = S.create(4); S.begin(st); const first = st.seats.map(c => c.order).join(); S.spin(st, { auto: true });
  const e0 = st.offers.every(o => o.k === 'ing');
  const s1 = stall(1, null, null, 4); s1.phase = 'ready'; s1.events.length = 0; S.spin(s1, { auto: true }); const util = s1.offers.some(o => o.k === 'util');
  check('R11', '첫 손님 둘은 어묵꼬치·붕어빵, 첫 저녁은 재료 카드만, 둘째 저녁부터 도구 카드', first === 'eomukbar,bungeo' && e0 && util && s1.offers.length === 3, `첫 주문 ${first}`);
}
// ---------------- between evenings ----------------
{ // R12 shop: the night halves every ingredient (rounded up), tomorrow's ingredients and recipes come in, two free clean-ups keep 1, goods cost coins
  const st = S.create(6); S.begin(st); st.pool.eomuk = 7; st.pool.pat = 4;
  st.phase = 'result'; st.result = { out: false, last: false, pass: true }; S.next(st);
  const halved = st.pool.eomuk === 4 && st.pool.pat === 2, stocked = st.pool.tteok === 4 && st.unlocked.includes('tteokbokki') && evs(st, 'stock').some(e => e.ing.includes('tteok')) && evs(st, 'tier').some(e => e.tier === 2);
  const t1 = S.trim(st, 'tteok'), t2 = S.trim(st, 'eomuk'), t3 = S.trim(st, 'kkochi');
  st.coins = 100; const o = st.shopOffers; const i = o.findIndex(x => x.id !== 'remove');
  const b1 = S.buy(st, i, 'pat'), b2 = S.buy(st, i, 'pat');
  st.coins = 0; const j = o.findIndex((x, k) => k !== i); const b3 = S.buy(st, j, 'pat');
  const left = S.leaveShop(st);
  check('R12', '장보기: 재료 반으로(올림), 내일 재료·레시피 입고, 무료 정리 2번(1개 남김), 동전으로 구입(한 번씩), 나가면 바로 장사', halved && stocked && t1 && t2 && !t3 && st.pool.tteok >= 1 && b1 && !b2 && !b3 && left && st.phase === 'ready' && st.eve === 1,
    `halved ${halved} stocked ${stocked} trims ${t1}/${t2}/${t3} buy ${b1}/${b2}/${b3}`);
}
{ // R13 "아무거나" customers take the cheapest dish (after ordered customers), from the second evening
  const st = stall(1, ['any', 'tteokbokki'], { [at(0, 0)]: 'tteok', [at(1, 0)]: 'eomuk', [at(2, 0)]: 'sauce', [at(0, 3)]: 'tteok', [at(1, 3)]: 'kkochi' }); S.cook(st);
  const sv = evs(st, 'serve'); const a = sv.find(e => e.any), t = sv.find(e => e.r === 'tteokbokki' && !e.any);
  check('R13', '"아무거나" 손님은 주문 손님 다음에 가장 싼 요리를 받는다 (♥ 1)', a && a.r === 'tteokbar' && a.h === C.anyH && t, sv.map(e => (e.any ? 'any:' : '') + e.r).join());
}
{ // R14 save/load: the state is JSON; a reloaded game continues exactly like the original
  const a = S.create(11), bA = S.makeBot('smart', 11);
  const stepBot = (st, bot) => { if (st.phase === 'intro') S.begin(st); else if (st.phase === 'ready') S.spin(st); else if (st.phase === 'tool') { const x = bot.tool(st); if (x && x.t === 'swap') S.swap(st, x.a, x.b); else if (x && x.t === 'respin') S.respin(st, x.col); else S.cook(st); } else if (st.phase === 'pick') { const p = bot.pick(st); if (!p || !S.pick(st, p[0], p[1])) S.skip(st); } else if (st.phase === 'result') S.next(st); else if (st.phase === 'shop') { const k = bot.trim(st); if (!(k && S.trim(st, k))) { const b = bot.shop(st); if (!b || !S.buy(st, b[0], b[1])) S.leaveShop(st); } } st.events.length = 0; };
  for (let i = 0; i < 60; i++) stepBot(a, bA);
  const b = S.fromSave(JSON.parse(JSON.stringify(S.toSave(a)))), bB = S.makeBot('smart', 11);
  for (let i = 0; i < 200; i++) { stepBot(a, bA); stepBot(b, bB); }
  check('R14', '저장/불러오기: JSON 상태로 저장하고, 불러온 판은 원래 판과 똑같이 이어진다', JSON.stringify(S.toSave(a)) === JSON.stringify(S.toSave(b)) && S.fromSave({ v: 0 }) === null, `phase ${a.phase} eve ${a.eve}`);
}
// ---------------- balance and choices ----------------
const seeds = Array.from({ length: quick ? 30 : 120 }, (_, i) => i + 1);
{ // P1 smart beats random clearly
  const sm = seeds.filter(s => S.runBot('smart', s).phase === 'won').length, rd = seeds.filter(s => S.runBot('random', s).phase === 'won').length;
  check('P1', '잘 고르는 봇은 무작위 봇을 크게 이긴다 (무작위는 대개 실패)', sm >= seeds.length * 0.85 && rd <= seeds.length * 0.3, `smart ${sm}/${seeds.length}, random ${rd}/${seeds.length}`);
}
const hs = seeds.map(s => runHuman(s)), hr = seeds.map(s => runHuman(s, { pick: 'random' }));
{ // P2 novice run length and first cook + serve
  const m = med(hs.map(r => r.min)), f = hs.filter(r => r.firstServe <= 60).length;
  check('P2', '초보 모델 한 판 중앙값 9.5–12.5분, 첫 요리+손님 받기 60초 안 (95% 이상)', m >= 9.5 && m <= 12.5 && f >= seeds.length * 0.95, `median ${m.toFixed(2)} min, first ≤60 s ${f}/${seeds.length}, median first ${med(hs.map(r => r.firstServe)).toFixed(0)} s`);
}
{ // P3 novice can lose, wins about half to three quarters; losses have a reason (the evening and what was missing)
  const w = hs.filter(r => r.won).length / hs.length, reasons = hs.filter(r => !r.won).every(r => r.fail && r.fail.heart < r.fail.target);
  check('P3', '초보 승률 50–75%, 진 판은 모두 목표 ♥ 부족(어느 저녁, 몇 ♥ 모자람)으로 설명됨', w >= 0.5 && w <= 0.75 && reasons, `novice win ${(w * 100).toFixed(0)}%`);
}
{ // P4 random picks lose more, and are behind already in the first five minutes
  const wn = hs.filter(r => r.won).length, wr = hr.filter(r => r.won).length, a5 = med(hs.map(r => r.at5.rep)), r5 = med(hr.map(r => r.at5.rep));
  check('P4', '무작위로 고르면 초보보다 덜 이기고, 첫 5분 ♥부터 뒤처진다', wr < wn * 0.7 && r5 < a5, `win novice ${wn} vs random picks ${wr}; ♥ at 5 min ${a5} vs ${r5}`);
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
