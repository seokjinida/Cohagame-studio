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
{ // R4 serve: ordered dish → reputation h and coins p; leftovers tonight's menu uses stay warm on the griddle (cap 2), others sell for half, raw ingredients clear
  const st = stall(1, ['tteokbar', null, null], { [at(0, 0)]: 'tteok', [at(1, 0)]: 'kkochi', [at(0, 3)]: 'eomuk', [at(1, 3)]: 'kkochi', [at(3, 3)]: 'tteok', [at(4, 3)]: 'kkochi', [at(2, 2)]: 'pat' });
  const h0 = st.heart, c0 = st.coins; S.cook(st);
  const sv = evs(st, 'serve'), kp = evs(st, 'keep'), sl = evs(st, 'sell'), left = st.board.filter(Boolean);
  check('R4', '주문한 요리를 내면 ♥와 동전, 남은 요리는 오늘 메뉴에 쓰이면 철판에 남고(2개까지), 아니면 반값, 재료는 치움', sv.length === 1 && sv[0].r === 'tteokbar' && st.heart - h0 === R.tteokbar.h && kp.length === 1 && kp[0].r === 'tteokbar' && sl.length === 1 && sl[0].r === 'eomukbar' && left.join() === 'tteokbar' && st.coins - c0 === R.tteokbar.p + Math.ceil(R.eomukbar.p / 2),
    `serve ${sv.map(e => e.r)}, keep ${kp.map(e => e.r)}, sell ${sl.map(e => e.r)}, left ${left}`);
  // a kept dish does not spin: it stays on its cell and serves the next customer who orders it
  const cell = st.board.indexOf('tteokbar'); st.seats = [{ id: 1, look: 0, order: 'tteokbar', pat: 3, max: 3 }, null, null]; st.phase = 'ready'; st.events.length = 0;
  S.spin(st); const stay = st.board[cell] === 'tteokbar' && st.events.find(e => e.type === 'spin').keep.includes(cell); S.cook(st);
  check('R5', '철판에 남긴 요리는 다음 돌리기에 그 자리에 있고, 다음 손님에게 나간다', stay && evs(st, 'serve').some(e => e.r === 'tteokbar' && e.id === 1), `cell ${cell}`);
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
{ // R8 every spin: one free swap of two neighbouring cells, then tongs; re-roll redraws one column (kept dishes stay)
  const st = stall(1, ['tteokbar'], { [at(0, 0)]: 'tteok', [at(2, 0)]: 'kkochi', [at(4, 1)]: 'tteokbar', [at(3, 2)]: 'pat' }); st.swaps = 1;
  const far = S.swap(st, at(0, 0), at(2, 0)), ok = S.swap(st, at(1, 0), at(2, 0)), none = S.swap(st, at(2, 0), at(3, 0));
  st.tools.tongs = 1; const ok2 = S.swap(st, at(3, 2), at(3, 3));
  st.tools.respin = 1; const before = st.board.slice(); const rr = S.respin(st, 4), rr2 = S.respin(st, 4);
  const changedOnly4 = before.every((x, i) => i % W === 4 || x === st.board[i]) && st.board[at(4, 1)] === 'tteokbar';
  S.cook(st);
  check('R8', '돌릴 때마다 이웃한 두 칸 바꾸기 1번 무료, 그다음은 집게, 다시 담기는 한 줄만(남긴 요리는 그대로)', !far && ok && !none && ok2 && st.tools.tongs === 0 && rr && !rr2 && changedOnly4 && evs(st, 'serve').some(e => e.r === 'tteokbar'), `swap ${far}/${ok}/${none}/${ok2}, respin ${rr}/${rr2}`);
}
{ // R9 every spin stops for the swap; the swap can change what cooks
  const st = S.create(2); S.begin(st); S.spin(st); const ph = st.phase, sw = st.swaps;
  let changed = 0, tried = 0; for (let s = 1; s <= 40; s++) { const x = S.create(s); S.begin(x); S.spin(x); const b = S.bestSwap(x); if (b) { tried++; const v0 = S.boardValue(x, x.board); S.swap(x, b.a, b.b); if (S.boardValue(x, x.board) > v0) changed++; } }
  check('R9', '돌린 뒤 늘 멈춰서 한 번 바꿀 수 있고, 첫 판 40번 중 바꿔서 더 좋아지는 판이 있다', ph === 'tool' && sw === 1 && changed >= 10, `좋아지는 바꾸기 ${changed}/40`);
}
// ---------------- picks ----------------
{ // R10 pick 1 of 3: ingredient +3, a dish set (+2 each of a 2-ingredient dish), fire doubles a dish's reputation, skip +2 coins
  const st = S.create(3); S.begin(st); S.spin(st, { auto: true }); const o = st.offers; const k = o[0].id, p0 = st.pool[k];
  const okIng = o.length === 3 && o[0].k === 'ing' && S.pick(st, 0) && st.pool[k] === p0 + C.pickAdd && st.phase === 'ready';
  st.phase = 'pick'; st.offers = [{ k: 'set', r: 'eomukbar', add: { eomuk: 2, kkochi: 2 } }]; const e0 = st.pool.eomuk, k0 = st.pool.kkochi; const okSet = S.pick(st, 0) && st.pool.eomuk === e0 + 2 && st.pool.kkochi === k0 + 2;
  st.phase = 'pick'; st.offers = [{ k: 'util', id: 'fire', r: 'eomukbar' }]; S.pick(st, 0); const c0 = st.coins;
  st.phase = 'pick'; st.offers = [{ k: 'ing', id: 'pat', n: 3 }]; S.skip(st); const okSkip = st.coins - c0 === C.skipCoins;
  const st2 = stall(0, ['eomukbar'], { [at(0, 0)]: 'eomuk', [at(1, 0)]: 'kkochi' }); st2.fire = { eomukbar: 1 }; const h0 = st2.heart; S.cook(st2);
  check('R10', '고르기: 재료 +3, 요리 세트(그 요리 재료 +2씩), 센 불은 그 요리 ♥ 2배, 넘기면 엽전 +2', okIng && okSet && okSkip && st2.heart - h0 === 2 * R.eomukbar.h, `ing ${okIng} set ${okSet} skip ${okSkip} fire ${st2.heart - h0}`);
}
{ // R11 offers: first night ingredient, ingredient, set; from the second night ingredient, set, tool; the first customers order the simple dishes
  const st = S.create(4); S.begin(st); const first = st.seats.map(c => c.order).join(); S.spin(st, { auto: true });
  const e0 = st.offers.map(o => o.k).join();
  const s1 = stall(1, null, null, 4); s1.phase = 'ready'; s1.events.length = 0; S.spin(s1, { auto: true }); const e1 = s1.offers.map(o => o.k).join();
  check('R11', '첫 손님 둘은 어묵꼬치·붕어빵, 첫 밤 카드는 재료·재료·세트, 둘째 밤부터 재료·세트·도구', first === 'eomukbar,bungeo' && e0 === 'ing,ing,set' && e1 === 'ing,set,util', `첫 주문 ${first}; ${e0} / ${e1}`);
}
{ // R15 orders follow the basket: a dish whose ingredient is missing is not ordered; a half-made stretch dish (part kept on the griddle) is
  const st = stall(1, [null, null, null], {}); st.pool.sauce = 0; const seen = {};
  for (let i = 0; i < 300; i++) { const o = S.orderPick(st); seen[o] = (seen[o] || 0) + 1; }
  const st6 = stall(5, [null, null, null, null], { [at(2, 1)]: 'eggbokki' }); for (const k in st6.pool) st6.pool[k] = 1; const seen6 = {};
  for (let i = 0; i < 300; i++) { const o = S.orderPick(st6); seen6[o] = (seen6[o] || 0) + 1; }
  check('R15', '손님 주문은 바구니로 만들 수 있는 요리만 (고추장이 없으면 떡볶이·양념 떡꼬치 주문 없음), 반쯤 만든 요리(철판에 계란 떡볶이)가 있으면 포차 한상 주문', !seen.tteokbokki && !seen.yangnyeom && seen.tteokbar > 0 && seen6.pocha > 0, `${JSON.stringify(seen)} / ${JSON.stringify(seen6)}`);
}
{ // R16 the top tier: a kept 계란 떡볶이 + a fresh 어묵탕 next to it → 포차 한상, served to the regular who ordered it
  const st = stall(5, ['pocha', 'eomuktang', null, null], { [at(2, 1)]: 'eggbokki', [at(3, 1)]: 'eomuk', [at(4, 1)]: 'pa' }); S.cook(st);
  const ck = evs(st, 'cook').map(e => e.r).join(), sv = evs(st, 'serve');
  check('R16', '4단계: 철판에 남긴 계란 떡볶이 옆에서 어묵탕이 되면 포차 한상, 단골에게 ♥5', ck === 'eomuktang,pocha' && sv.length === 1 && sv[0].r === 'pocha' && sv[0].h === R.pocha.h, `${ck}; ${sv.map(e => e.r)}`);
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
const passBy = rows => C.eve.map((_, i) => { const r = rows.filter(x => x.eveLog.some(e => e.eve === i)); return r.length ? r.filter(x => x.eveLog.find(e => e.eve === i).pass).length / r.length : 0; });
{ // P4 random picks lose more, and are behind in the first five minutes and in every evening after the first
  const wn = hs.filter(r => r.won).length, wr = hr.filter(r => r.won).length, a5 = med(hs.map(r => r.at5.rep)), r5 = med(hr.map(r => r.at5.rep));
  const pn = passBy(hs), pr = passBy(hr), every = [1, 2, 3, 4, 5].every(i => pn[i] > pr[i] + 0.1);
  check('P4', '무작위로 고르면 초보보다 덜 이기고, 첫 5분 ♥와 둘째~여섯째 밤 통과율 모두 뒤처진다', wr < wn * 0.7 && r5 < a5 && every, `win novice ${wn} vs random picks ${wr}; ♥ at 5 min ${a5} vs ${r5}; pass ${pn.map(x => Math.round(x * 100)).join('/')} vs ${pr.map(x => Math.round(x * 100)).join('/')}`);
}
{ // P5 the swap matters: random swaps lose much more than the novice's swaps
  const hw = seeds.map(s => runHuman(s, { swap: 'random' })), wn = hs.filter(r => r.won).length, ww = hw.filter(r => r.won).length;
  const sw = hs.reduce((a, r) => a + r.dec.swap, 0), mins = hs.reduce((a, r) => a + r.min, 0);
  check('P5', '바꾸기가 결과를 바꾼다: 무작위로 바꾸면 초보보다 덜 이긴다', ww < wn * 0.7, `win novice ${wn} vs random swaps ${ww}; novice swaps ${(sw / mins).toFixed(1)}/min`);
}
{ // P6 the top tier is reached: most novice runs that reach the last evening make 포차 한상
  const r6 = hs.filter(r => r.eveLog.length >= 6), p4 = r6.filter(r => r.made.pocha).length;
  check('P6', '마지막 밤까지 간 초보 판의 절반 넘게 4단계 포차 한상을 만든다', p4 > r6.length * 0.5, `${p4}/${r6.length}`);
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
