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
  for (let i = 1; i <= e; i++) { st.phase = 'result'; st.result = { out: false, last: false }; S.next(st); if (st.shopOffers.length) st.bought = { none: 1 }; S.leaveShop(st); }   // a bare stall: no good applied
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
  const st = stall(3, ['tteokbokki', 'eomuktang', 'eomuktang'], cells); S.cook(st);
  const sv = evs(st, 'serve'); const noOrder = S.plan(board(cells), un, {}).steps.map(s => s.r).join();
  check('R3', '손님이 주문한 요리는 다음 단계로 넘기지 않는다 (떡볶이 주문 → 떡볶이로 내줌)', sv.length === 1 && sv[0].r === 'tteokbokki' && noOrder === 'tteokbokki,eggbokki', `주문 없을 때 ${noOrder}`);
}
{ // R4 serve: ordered dish → ♥ h; only tonight's dishes (the recipe strip) cook; leftovers stay warm on the griddle up to 2, the rest are cleared with a visible reason; raw ingredients clear
  const st = stall(1, ['tteokbar', null, null], { [at(0, 0)]: 'tteok', [at(1, 0)]: 'kkochi', [at(0, 3)]: 'banjuk', [at(1, 3)]: 'pat', [at(3, 3)]: 'tteok', [at(4, 3)]: 'kkochi', [at(3, 0)]: 'tteok', [at(4, 0)]: 'kkochi', [at(0, 2)]: 'tteok', [at(1, 2)]: 'kkochi', [at(2, 1)]: 'egg' });
  const h0 = st.heart; S.cook(st);
  const sv = evs(st, 'serve'), kp = evs(st, 'keep'), sl = evs(st, 'sell'), left = st.board.filter(Boolean), cooked = evs(st, 'cook').map(e => e.r);
  check('R4', '오늘 메뉴(위 메뉴판)의 요리만 된다. 주문한 요리를 내면 ♥, 남은 요리는 2개까지 철판에 남고 넘치면 치움(보이는 이유와 함께), 재료는 치움', sv.length === 1 && sv[0].r === 'tteokbar' && st.heart - h0 === R.tteokbar.h && !cooked.includes('bungeo') && kp.length === 2 && sl.length === 1 && sl[0].why === 'cap' && sl[0].novel && left.length === 2 && kp[0].novel,
    `cooked ${cooked}, serve ${sv.map(e => e.r)}, keep ${kp.map(e => e.r)}, sell ${sl.map(e => e.r + '/' + e.why)}, left ${left}`);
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
    else if (st.phase === 'result') { if (!st.result.pass) lost++; S.next(st); } else if (st.phase === 'shop') { if (st.shopOffers.length) S.buy(st, 0); S.leaveShop(st); } else if (st.phase === 'intro') S.begin(st);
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
{ // R9 the first spin of the run only cooks (the scripted board serves both first customers); from the second spin every spin stops for the swap, and the swap can change what cooks
  const st = S.create(2); S.begin(st); S.spin(st); const ph1 = st.phase, sv1 = evs(st, 'serve').map(e => e.r).sort().join(); st.events.length = 0;
  S.spin(st); const ph2 = st.phase, sw = st.swaps, fix = S.bestSwap(st), base = S.plan(st.board, st.unlocked, S.wanted(st)).steps.map(x => x.r).join();
  let changed = 0; for (let s = 1; s <= 40; s++) { const x = S.create(s); for (let i = 0; i < 4; i++) { if (x.phase === 'intro') S.begin(x); if (x.phase === 'tool') S.cook(x); if (x.phase === 'pick') S.skip(x); if (x.phase === 'ready') S.spin(x); x.events.length = 0; } if (x.phase !== 'tool') continue; const b = S.bestSwap(x); if (b) { const v0 = S.boardValue(x, x.board); S.swap(x, b.a, b.b); if (S.boardValue(x, x.board) > v0) changed++; } }
  check('R9', '첫 판은 돌리면 바로 요리돼 첫 손님 둘에게 나간다. 둘째 판부터는 늘 멈춰서 한 번 바꿀 수 있고(둘째 판은 바꾸면 주문 요리가 되는 판), 바꿔서 더 좋아지는 판이 많다', ph1 !== 'tool' && sv1 === 'bungeo,eomukbar' && ph2 === 'tool' && sw === 1 && base === 'bungeo' && fix && changed >= 10, `first ${ph1} ${sv1}; second ${ph2} swaps ${sw} cooks ${base}; better swaps ${changed}/40`);
}
// ---------------- picks ----------------
{ // R10 pick 1 of 3: ingredient +3, a dish set (+2 each of a 2-ingredient dish), fire doubles a dish's reputation, skip gives nothing
  const st = S.create(3); S.begin(st); for (let i = 0; i < 3; i++) { S.spin(st, { auto: true }); st.events.length = 0; } const o = st.offers; const k = o[0].id, p0 = st.pool[k];
  const okIng = o.length === 3 && o[0].k === 'ing' && S.pick(st, 0) && st.pool[k] === p0 + C.pickAdd && st.phase === 'ready';
  st.phase = 'pick'; st.offers = [{ k: 'set', r: 'eomukbar', add: { eomuk: 2, kkochi: 2 } }]; const e0 = st.pool.eomuk, k0 = st.pool.kkochi; const okSet = S.pick(st, 0) && st.pool.eomuk === e0 + 2 && st.pool.kkochi === k0 + 2;
  st.phase = 'pick'; st.offers = [{ k: 'util', id: 'fire', r: 'eomukbar' }]; S.pick(st, 0);
  st.phase = 'pick'; st.offers = [{ k: 'ing', id: 'pat', n: 3 }]; const p0s = JSON.stringify(st.pool); S.skip(st); const okSkip = JSON.stringify(st.pool) === p0s && st.phase === 'ready';
  const st2 = stall(0, ['eomukbar'], { [at(0, 0)]: 'eomuk', [at(1, 0)]: 'kkochi' }); st2.fire = { eomukbar: 1 }; const h0 = st2.heart; S.cook(st2);
  check('R10', '고르기: 재료 +3, 요리 세트(그 요리 한 접시에 드는 재료), 센 불은 그 요리 ♥ 2배, 넘기면 아무것도 받지 않음', okIng && okSet && okSkip && st2.heart - h0 === 2 * R.eomukbar.h, `ing ${okIng} set ${okSet} skip ${okSkip} fire ${st2.heart - h0}`);
}
{ // R11 the first evening opens one thing per spin: spin 1 cooks, spin 2 the swap, the pick after spin 3; picks: ingredient, ingredient, set until tools open (evening 4), then ingredient, set, tool
  const st = S.create(4); S.begin(st); const first = st.seats.map(c => c.order).join(), ph = [];
  for (let i = 0; i < 3; i++) { if (st.phase === 'ready') S.spin(st); ph.push(st.phase); if (st.phase === 'tool') { S.cook(st); ph.push(st.phase); } st.events.length = 0; }
  const e0 = st.offers.map(o => o.k).join();
  const s2 = stall(2, null, null, 4); s2.phase = 'ready'; s2.events.length = 0; S.spin(s2, { auto: true }); const e2 = s2.offers.map(o => o.k).join();
  const s3 = stall(3, null, null, 4); s3.phase = 'ready'; s3.events.length = 0; S.spin(s3, { auto: true }); const e3 = s3.offers.map(o => o.k).join();
  check('R11', '첫 손님 둘은 어묵꼬치·붕어빵. 첫 밤: 1판 바로 요리 → 2판부터 바꾸기 → 3판 뒤 첫 고르기(재료·재료·세트). 셋째 밤까지 재료·재료·세트, 넷째 밤부터 재료·세트·도구',
    first === 'eomukbar,bungeo' && ph.join() === 'ready,tool,ready,tool,pick' && e0 === 'ing,ing,set' && e2 === 'ing,ing,set' && e3 === 'ing,set,util', `첫 주문 ${first}; ${ph.join('→')}; ${e0} / ${e2} / ${e3}`);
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
{ // R18 the goal met ends every evening at once (as the last one); the spins left are not dropped to 0, nobody is warned of a last spin
  const st = stall(1, ['tteokbar', 'eomukbar', null], { [at(0, 0)]: 'tteok', [at(1, 0)]: 'kkochi' }); st.seats[1].pat = 2; st.heart = C.eve[1].target - 1; st.spinsLeft = 5; S.cook(st);
  const w = evs(st, 'wait');
  check('R18', '목표를 채우면 그 판으로 그 밤이 바로 끝난다(통과, 남은 판은 그대로 4, 카드 없음). 남은 손님에게 "마지막" 경고는 없다', st.phase === 'result' && st.result.pass && st.result.auto && st.result.closed === 4 && st.spinsLeft === 4 && w.length === 1 && w[0].end && !w[0].novel && typeof S.close === 'undefined',
    `phase ${st.phase} closed ${st.result && st.result.closed} spinsLeft ${st.spinsLeft} wait ${JSON.stringify(w)}`);
  const s2 = stall(1, ['eomukbar', 'eomukbar', null], {}); s2.seats[0].pat = 2; s2.seats[1].pat = 3; s2.spinsLeft = 1; S.cook(s2); const w2 = evs(s2, 'wait');
  check('R18b', '밤의 마지막 판 뒤에는 인내 1인 손님에게도 "마지막 ♥-1"을 띄우지 않는다(그런 판이 더 없으므로). 아무것도 못 만든 판은 empty 이벤트', w2.length === 2 && w2.every(e => e.end) && evs(s2, 'empty').length === 1, JSON.stringify(w2));
}
{ // R21 the goal met is a pass for good: a guest who leaves afterwards cannot undo it
  const st = stall(1, ['tteokbar', 'eomukbar', null], { [at(0, 0)]: 'tteok', [at(1, 0)]: 'kkochi' }); st.seats[1].pat = 1; st.heart = C.eve[1].target - 1; st.spinsLeft = 1; S.cook(st);
  check('R21', '목표를 채우면 그 밤은 통과로 굳는다 (그 뒤 손님이 떠나 ♥가 목표 아래로 내려가도)', st.phase === 'result' && st.result.pass && st.heart === C.eve[1].target - 1 && evs(st, 'goal').length === 1 && evs(st, 'leave').length === 1, `heart ${st.heart}/${C.eve[1].target} pass ${st.result && st.result.pass}`);
}
{ // R20 no coins anywhere: serving and clearing pay nothing but ♥; before the last evening its card offers three goods, one taken free
  const b = stall(4, ['hotteok', null, null, null], { [at(0, 0)]: 'banjuk', [at(1, 0)]: 'honey' }); S.cook(b);
  const noCoin = !('coins' in b) && evs(b, 'serve').every(e => !('coins' in e)) && typeof S.coinsOn === 'undefined' && C.coinFrom === undefined && C.shop === undefined;
  const s5 = stall(4, [], {}); s5.phase = 'result'; s5.result = { out: false, last: false, pass: true }; S.next(s5); const refused = !S.leaveShop(s5) && s5.phase === 'shop';
  const o = s5.shopOffers, t0 = Object.assign({}, s5.tools), a = S.buy(s5, 0), one = Object.keys(s5.bought).join(), sw = S.buy(s5, 1), two = Object.keys(s5.bought).join();
  const undone = o[0].id === 'tongs' || o[0].id === 'respin' ? s5.tools[o[0].id] === t0[o[0].id] || o[1].id === o[0].id : o[0].id === 'fire' ? !s5.fire[o[0].r] || (o[1].id === 'fire' && o[1].r === o[0].r) : !s5[o[0].id];
  check('R20', '엽전은 없다(요리를 내면 ♥만). 마지막 밤 앞 카드에 물건 3개, 고르기 전에는 시작할 수 없고, 하나를 무료로 고르고 다른 것을 누르면 바뀐다(먼저 고른 것은 돌려놓음)', noCoin && refused && o.length === 3 && a && one === '0' && sw && two === '1' && undone && S.leaveShop(s5) && s5.eve === 5,
    `goods ${o.map(x => x.id + (x.r ? ':' + x.r : ''))}, taken ${one} → ${two}, undone ${undone}`);
}
{ // R19 cards and goods serve tonight: set cards and 센 불 only for dishes that cook tonight (the recipe strip)
  let bad = 0, n = 0;
  for (let seed = 1; seed <= 40; seed++) for (const e of [1, 2, 3, 4, 5]) { const st = stall(e, null, null, seed); st.phase = 'ready'; st.events.length = 0; S.spin(st, { auto: true }); const ck = S.cookable(st), menu = C.eve[e].menu;
    for (const o of st.offers) { n++; if (o.k === 'set' && !ck.includes(o.r)) bad++; if (o.id === 'fire' && !menu[o.r]) bad++; } }
  check('R19', '세트 카드와 센 불은 오늘 되는 요리(위 메뉴판)만 나온다', bad === 0 && n > 100, `${bad} of ${n} cards off tonight's menu`);
}
{ // R22 cooking follows what the player sees: of all the ways to cook the board, the one the waiting customers give the most ♥ for
  // (a customer on the last spin who would leave counts its ♥-1 too). The two boards from the third blind review (qa/ux-3.md):
  const rows = (...r) => r.flatMap(x => x.split(' ')), cust = (st, o) => { st.seats = o.map((x, i) => ({ id: 950 + i, look: 0, order: x, pat: 3, max: 3 })); };
  // shot 08 (evening 3): the 떡꼬치 a customer waits for is not cooked on into 양념 떡꼬치 that nobody would get
  const a = stall(2); a.board = rows('sauce kkochi tteok kkochi sauce', 'kkochi kkochi kkochi tteok pa', 'kkochi kkochi eomuk kkochi sauce', 'sauce sauce tteokbar kkochi pat'); cust(a, ['tteokbar', 'yangnyeom', 'tteokbar', 'yangnyeom']);
  const pa = S.planOf(a); S.cook(a); const sa = evs(a, 'serve').map(e => e.r).sort().join();
  check('R22', '리뷰 08: 손님이 기다리는 떡꼬치를 손님 없는 양념 떡꼬치로 넘기지 않는다 (♥가 가장 많은 쪽으로 요리)', pa.value === 5 && sa === 'tteokbar,yangnyeom,yangnyeom', `plan ♥${pa.value}, served ${sa}`);
  // shot 14 (evening 6): touching 계란 떡볶이 and 어묵탕 groups make 포차 한상 for the customer who ordered it
  const b = stall(5); b.board = rows('eomuk pa banjuk tteok eomuk', 'pa banjuk eomuk egg sauce', 'eomuk sauce eomuk pa eomuk', 'eomuk honey banjuk tteok pa'); cust(b, ['eggbokki', 'eomuktang', 'eomuktang', 'pocha']);
  const pb = S.planOf(b); S.cook(b); const sb = evs(b, 'serve').map(e => e.r);
  check('R23', '리뷰 14: 붙어 있는 계란 떡볶이 + 어묵탕 묶음은 포차 한상이 되어 주문한 손님에게 나간다', sb.includes('pocha') && pb.value >= 7, `plan ♥${pb.value}, cooked ${evs(b, 'cook').map(e => e.r)}, served ${sb}`);
  // on random boards the chosen plan never gives less ♥ than the old cook-everything-upward plan, and the search never gives up
  let worse = 0, n = 0; const c0 = S.planStat.capped;
  for (let seed = 1; seed <= 300; seed++) { const st = stall(1 + seed % 5, null, null, seed); st.phase = 'ready'; st.events.length = 0; S.spin(st); if (st.phase !== 'tool') continue; n++;
    const cv = S.custValues(st.seats, st.fire, C.leaveH), val = P => { const left = P.board.slice(); let v = 0; for (const c of cv) { const k = left.indexOf(c.r); if (k >= 0) { left[k] = null; v += c.v; } } return v; };
    if (S.planOf(st).value < val(S.plan(st.board, S.cookable(st), S.wanted(st))) - 1e-9) worse++; }
  check('R24', '어느 판이든 고른 요리법의 ♥는 옛 방식(무조건 위 단계로)보다 적지 않고, 찾기가 중간에 끊기지 않는다', worse === 0 && n > 100 && S.planStat.capped === c0, `${worse} of ${n} boards worse; capped ${S.planStat.capped - c0}`);
}
{ // R25 undo: before 요리!, the last swap can be taken back for free (the same two tiles, or 되돌리기); a respin cannot be undone
  const st = stall(1); st.phase = 'ready'; st.events.length = 0; S.spin(st); st.tools.tongs = 1;
  let i = 0, j = 1; while (i < 19 && (i % 5 === 4 || st.board[i] === st.board[i + 1])) i++; j = i + 1;
  const b0 = st.board.join(); S.swap(st, i, j); const used = st.swaps === 0 && st.tools.tongs === 1 && S.canUndo(st, i, j) && S.canUndo(st, j, i);
  S.swap(st, j, i); const back = st.board.join() === b0 && st.swaps === 1 && st.tools.tongs === 1 && evs(st, 'swap').pop().undo === true && !S.canUndo(st, i, j);
  S.swap(st, i, j); S.swap(st, i, j); S.swap(st, i, j); const again = st.swaps === 0 && st.tools.tongs === 1;   // swap, undo, swap: still one swap used
  st.tools.respin = 1; S.respin(st, 4); const noUndo = !st.undo.length && !S.canUndo(st, i, j);
  check('R25', '요리! 전에는 방금 바꾼 두 칸을 무료로 되돌린다 (바꾸기 횟수도 돌아옴). 세로줄 다시 돌리기는 되돌릴 수 없다', used && back && again && noUndo, `used ${used} back ${back} again ${again} respin ${noUndo}`);
}
{ // R26 no dead boards: after a spin at least one dish cooks, or one swap makes one; a board without is redrawn quietly
  let dead = 0, n = 0, red = 0, spins = 0;   // (evenings 2-6: the first evening's first spins are scripted)
  for (let seed = 1; seed <= 200; seed++) { const st = stall(1 + seed % 5, null, null, seed); st.phase = 'ready'; st.events.length = 0; S.spin(st); n++; if (!S.alive(st, st.board, true)) dead++; red += st.log.redraw; spins += st.log.spins; }
  check('R26', '돌린 뒤 판에는 언제나 바로 되거나 한 번 바꾸면 되는 요리가 있다 (없으면 조용히 다시 뽑음)', dead === 0, `${dead}/${n} dead; redrawn ${red} of ${spins} spins`);
}
{ // R27 센 불 lasts tonight only; set cards give what the dish needs (모둠꼬치: 꼬치 2); offers carry only what tonight's menu uses
  const st = stall(3); st.phase = 'pick'; st.offers = [{ k: 'util', id: 'fire', r: 'tteokbar' }]; S.pick(st, 0); const on = !!st.fire.tteokbar;
  st.phase = 'result'; st.result = { out: false, last: false, pass: true }; S.next(st); const off = !Object.keys(st.fire).length;
  const L = S.leaves('modum');
  let badIng = 0, nIng = 0; for (let seed = 1; seed <= 40; seed++) for (const e of [0, 1, 2, 3, 4, 5]) { const s2 = stall(e, null, null, seed); s2.phase = 'ready'; s2.events.length = 0; S.spin(s2, { auto: true }); const use = S.usesOn(e); for (const o of s2.offers || []) if (o.k === 'ing') { nIng++; if (!use[o.id]) badIng++; } }
  check('R27', '센 불은 오늘 밤만 (다음 밤에는 꺼짐). 세트는 그 요리에 실제로 드는 만큼(모둠꼬치 꼬치 2). 재료 카드는 오늘 메뉴에 쓰는 재료만', on && off && L.kkochi === 2 && L.eomuk === 1 && L.tteok === 1 && badIng === 0 && nIng > 50, `fire ${on}/${off}; 모둠꼬치 ${JSON.stringify(L)}; ${badIng} of ${nIng} ingredient cards unused tonight`);
}
{ // R28 the last evening ends at the goal: no more cards or spins, a win; and after the last spin of any evening no card comes
  const st = stall(5, ['pocha', null, null, null], { [at(2, 1)]: 'eggbokki', [at(3, 1)]: 'eomuk', [at(4, 1)]: 'pa' }); st.heart = C.eve[5].target - R.pocha.h; st.spinsLeft = 4; S.cook(st);
  const fin = st.phase === 'result' && st.result.pass && st.result.auto && st.result.closed === 3 && !(st.offers || []).length;
  const s2 = stall(2, ['tteokbar', null, null], {}); s2.spinsLeft = 1; S.cook(s2); const noCard = s2.phase === 'result';
  check('R28', '마지막 밤은 목표를 채우면 바로 끝(승리, 쓸모없는 카드 없음). 어느 밤이든 마지막 판 뒤에는 카드가 나오지 않는다', fin && noCard, `phase ${st.phase} auto ${st.result && st.result.auto} closed ${st.result && st.result.closed}; last spin → ${s2.phase}`);
}
{ // R29 no drought: an ingredient a waiting order needs is never missing two spins in a row (while the basket has it), and after a
  // spin it was missing from, one of the next cards supplies it
  let two = 0, need = 0, miss = 0, noCard = 0, fixed = 0;
  for (let seed = 1; seed <= 40; seed++) { const r = runHuman(seed, { noFail: true }); const g = r.st.log; need += g.need || 0; miss += g.miss1 || 0; two += g.miss2 || 0; noCard += g.offNo || 0; fixed += g.fixed || 0; }
  check('R29', '기다리는 주문에 필요한 재료는 두 판 연속 빠지지 않고(바구니에 있으면), 빠진 판 다음 카드 중 하나는 그 재료를 준다', two === 0 && noCard === 0 && need > 1000,
    `${miss} misses of ${need} (spin, needed ingredient) pairs, ${two} twice in a row, ${noCard} without a card; ${fixed} silent fixes in 40 runs`);
}
{ // R30 leftovers: first what a waiting customer ordered, then what cooks into an ordered dish, then the higher ♥; a kept dish is
  // ordered more often (keptW)
  const st = stall(4, ['modum', null, null, null], { [at(0, 0)]: 'banjuk', [at(1, 0)]: 'honey', [at(0, 2)]: 'tteok', [at(1, 2)]: 'kkochi', [at(3, 3)]: 'banjuk', [at(4, 3)]: 'honey' });
  st.seats[0].pat = 3; S.cook(st); const kept = evs(st, 'keep').map(e => e.r).sort().join();
  const s2 = stall(4, [null, null, null, null], { [at(0, 0)]: 'hotteok' }); for (const k in s2.pool) s2.pool[k] = 4; let hot = 0, n = 0;
  for (let i = 0; i < 600; i++) { n++; if (S.orderPick(s2) === 'hotteok') hot++; }
  const s3 = stall(4, [null, null, null, null], {}); for (const k in s3.pool) s3.pool[k] = 4; let hot0 = 0;
  for (let i = 0; i < 600; i++) if (S.orderPick(s3) === 'hotteok') hot0++;
  check('R30', '남는 요리는 기다리는 주문으로 이어지는 것(모둠꼬치 손님 → 떡꼬치)이 먼저, 그다음 ♥가 큰 것. 철판에 남은 요리는 다음 주문으로 더 자주 나온다', kept.includes('tteokbar') && hot > hot0 * 1.6,
    `kept ${kept}; 호떡 orders with a warm 호떡 ${hot}/${n} vs ${hot0}/${n}`);
}
{ // R31 센 불 can make a dish worth more than the dish it becomes: the plan still gives the customers the most ♥ (no upgrade that loses ♥)
  const st = stall(5, ['eggbokki', 'pocha', null, null], { [at(0, 1)]: 'eggbokki', [at(1, 1)]: 'eomuk', [at(2, 1)]: 'pa' }); st.fire = { eggbokki: 1 };
  const P = S.planOf(st); S.cook(st); const sv = evs(st, 'serve').map(e => e.r).join();
  check('R31', '센 불로 계란 떡볶이(♥6)가 포차 한상(♥5)보다 비싸면, 계란 떡볶이를 그대로 손님에게 낸다', sv === 'eggbokki' && P.value >= 6, `plan ♥${P.value}, served ${sv}`);
}
{ // R32 a chained dish needs only one touching group holding all it is made from: 떡·어묵·고추장 touching only through the 계란 between
  // them make 계란 떡볶이 (review 5, shot 911); the same for every chained recipe, also without a customer (the leftover pass)
  const st = stall(3, ['eggbokki', null, null, null], { [at(1, 0)]: 'tteok', [at(0, 1)]: 'eomuk', [at(1, 1)]: 'egg', [at(2, 1)]: 'sauce' });
  const P = S.planOf(st), g = P.groups.find(x => x.r === 'eggbokki');
  const s2 = stall(3, [null, null, null, null], { [at(1, 0)]: 'tteok', [at(0, 1)]: 'eomuk', [at(1, 1)]: 'egg', [at(2, 1)]: 'sauce' }); const P2 = S.planOf(s2);
  // 모둠꼬치: 어묵·꼬치·떡·꼬치 in a row where the two 꼬치 are not next to their partners (어묵 꼬치 꼬치 떡 → 꼬치 next to 어묵, the other next to 떡: also fine)
  const s3 = stall(4, ['modum', null, null, null], { [at(0, 0)]: 'kkochi', [at(1, 0)]: 'eomuk', [at(2, 0)]: 'tteok', [at(3, 0)]: 'kkochi' }); const P3 = S.planOf(s3);
  // 양념 떡꼬치 from 떡·고추장·꼬치 where 떡 and 꼬치 touch only through the 고추장
  const s4 = stall(2, ['yangnyeom', null, null, null], { [at(0, 0)]: 'tteok', [at(1, 0)]: 'sauce', [at(2, 0)]: 'kkochi' }); const P4 = S.planOf(s4);
  // 포차 한상 from seven loose cells
  const s5 = stall(5, ['pocha', null, null, null], { [at(1, 0)]: 'tteok', [at(0, 1)]: 'eomuk', [at(1, 1)]: 'egg', [at(2, 1)]: 'sauce', [at(1, 2)]: 'eomuk', [at(1, 3)]: 'pa' }); const P5 = S.planOf(s5);
  check('R32', '요리로 만드는 요리는 필요한 재료가 모두 한 덩어리로 이어져 있으면 된다(가운데 계란을 거쳐서만 이어진 떡·어묵·고추장 + 계란 → 계란 떡볶이, 주문이 없어도). 모둠꼬치·양념 떡꼬치·포차 한상도 같다',
    !!g && g.served && g.mask === ((1 << at(1, 0)) | (1 << at(0, 1)) | (1 << at(1, 1)) | (1 << at(2, 1))) && P2.groups.some(x => x.r === 'eggbokki') && P3.groups.some(x => x.r === 'modum' && x.served) && P4.groups.some(x => x.r === 'yangnyeom' && x.served) && P5.groups.some(x => x.r === 'pocha' && x.served),
    `eggbokki ${!!g} / no order ${P2.groups.map(x => x.r)} / modum ${P3.groups.map(x => x.r)} / yangnyeom ${P4.groups.map(x => x.r)} / pocha ${P5.groups.map(x => x.r)}`);
}
// ---------------- between evenings ----------------
{ // R12 between evenings: the night halves every ingredient (rounded up), the next evening's ingredients and recipes come in; goods (one free) only before evening 6
  const st = S.create(6); S.begin(st); st.pool.eomuk = 7; st.pool.pat = 4;
  st.phase = 'result'; st.result = { out: false, last: false, pass: true }; S.next(st);
  const halved = st.pool.eomuk === 4 && st.pool.pat === 2, stocked = st.pool.tteok === C.eve[1].add.tteok && st.unlocked.includes('tteokbokki') && evs(st, 'stock').some(e => e.ing.includes('tteok')) && evs(st, 'tier').some(e => e.tier === 2);
  const noShop = st.shopOffers.length === 0; const left = S.leaveShop(st) && st.phase === 'ready' && st.eve === 1;
  const s3 = stall(3, [], {}); s3.phase = 'result'; s3.result = { out: false, last: false, pass: true }; S.next(s3); const noShop5 = s3.phase === 'shop' && s3.shopOffers.length === 0;
  const s4 = stall(4, [], {}); s4.phase = 'result'; s4.result = { out: false, last: false, pass: true }; S.next(s4);
  const o = s4.shopOffers, b1 = S.buy(s4, 0), b2 = S.buy(s4, 0), b3 = Object.keys(s4.bought).length === 1;
  check('R12', '밤 사이: 재료 반으로(올림), 다음 밤 재료·레시피 입고, 다섯째 밤 앞까지 물건 없음. 여섯째 밤 앞 카드에 물건 3개 중 하나(같은 것을 또 누르면 그대로). 바구니 정리는 없음', halved && stocked && noShop && noShop5 && left && o.length === 3 && b1 && !b2 && b3 && typeof S.trim === 'undefined',
    `halved ${halved} stocked ${stocked} noShop ${noShop}/${noShop5} buy ${b1}/${b2}/${b3}`);
}
{ // R13 at most one new rule per evening: three-ingredient dishes open on evening 2, dishes made from dishes on 3, tool cards on 4, nothing new but two dishes on 5, the 4th tier on 6
  const firstEve = f => C.eve.findIndex(E => E.rec.some(f)), rules = C.eve.map(E => E.rule);
  const three = firstEve(r => R[r].in.length === 3 && R[r].in.every(x => !R[x])), chain = firstEve(r => R[r].in.some(x => R[x])), t4 = firstEve(r => R[r].tier === 4);
  const tools = C.eve.findIndex(E => E.util.some(u => u === 'tongs' || u === 'respin' || u === 'fire'));
  check('R13', '새 규칙은 밤마다 많아야 하나: 둘째 밤 재료 세 개 요리, 셋째 밤 요리로 만드는 요리, 넷째 밤 도구 카드, 다섯째 밤은 새 요리 둘만, 여섯째 밤 4단계', new Set(rules).size === 6 && rules[4] === 'menu' && three === 1 && chain === 2 && tools === 3 && t4 === 5 && C.eve[4].rec.length === 2, `${rules.join(',')}; three ${three} chain ${chain} tools ${tools} tier4 ${t4}`);
}
{ // R17 slow playback: in the first three spins and for anything new (a first dish, the first kept or sold dish, the first customer leaving) only those events are slow; the rest is fast
  const st = S.create(8); S.begin(st); const slow = []; let n = 0;
  while (st.phase !== 'result' && n < 40) { const e0 = st.events.length; if (st.phase === 'ready') S.spin(st); else if (st.phase === 'tool') S.cook(st); else if (st.phase === 'pick') S.skip(st); const ev2 = st.events.slice(e0); if (ev2.some(e => e.type === 'cook' || e.type === 'serve')) slow.push(ev2.some(e => e.slow) ? (ev2.some(e => e.first || e.novel) ? 'N' : 'S') : 'f'); st.events.length = 0; n++; }
  const t1 = S.animTime([{ type: 'cook', slow: true }, { type: 'serve', slow: true }]), t2 = S.animTime([{ type: 'cook' }, { type: 'serve' }]);
  check('R17', '첫 세 판과 처음 생기는 일만 천천히(자막), 그 뒤는 빠르게', slow.slice(0, 3).every(x => x !== 'f') && slow.slice(3).every(x => x !== 'S') && t1 > t2 * 2, `${slow.join('')} (S 첫 판, N 새로운 일, f 빠름); ${t1.toFixed(2)} s vs ${t2.toFixed(2)} s`);
}
{ // R14 save/load: the state is JSON; a reloaded game continues exactly like the original
  const a = S.create(11), bA = S.makeBot('smart', 11);
  const stepBot = (st, bot) => { if (st.phase === 'intro') S.begin(st); else if (st.phase === 'ready') S.spin(st); else if (st.phase === 'tool') { const x = bot.tool(st); if (x && x.t === 'swap') S.swap(st, x.a, x.b); else if (x && x.t === 'respin') S.respin(st, x.col); else S.cook(st); } else if (st.phase === 'pick') { const p = bot.pick(st); if (!p || !S.pick(st, p[0], p[1])) S.skip(st); } else if (st.phase === 'result') S.next(st); else if (st.phase === 'shop') { const b = bot.shop(st); if (!b || !S.buy(st, b[0], b[1])) S.leaveShop(st); } st.events.length = 0; };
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
  check('P3', '초보 승률 60–75%, 진 판은 모두 목표 ♥ 부족(어느 저녁, 몇 ♥ 모자람)으로 설명됨', w >= 0.6 && w <= 0.75 && reasons, `novice win ${(w * 100).toFixed(0)}%`);
}
const passBy = rows => C.eve.map((_, i) => { const r = rows.filter(x => x.eveLog.some(e => e.eve === i)); return r.length ? r.filter(x => x.eveLog.find(e => e.eve === i).pass).length / r.length : 0; });
{ // P4 random picks lose more, and are behind in the first five minutes and in every evening after the first
  const wn = hs.filter(r => r.won).length, wr = hr.filter(r => r.won).length, a5 = med(hs.map(r => r.at5.rep)), r5 = med(hr.map(r => r.at5.rep));
  // per evening without survivorship: every run plays all six evenings (no lantern goes out), so each evening compares the same seeds
  const nf = (o) => seeds.map(s => runHuman(s, Object.assign({ noFail: true }, o))), pn = passBy(nf({})), pr = passBy(nf({ pick: 'random' }));
  const lower = [1, 2, 4].every(i => pn[i] >= pr[i] + 0.1);
  check('P4', '무작위로 고르면 초보보다 덜 이기고(0.9배 미만), 모두 여섯 밤을 다 하게 했을 때 둘째·셋째·다섯째 밤 통과율이 10%p 이상 낮다 (넷째·여섯째 밤은 기록만: 오늘 쓰는 카드만 나와 무작위도 쓸모 있음)', wr < wn * 0.9 && lower,
    `win novice ${wn} vs random picks ${wr}; ♥ at 5 min ${a5} vs ${r5}; pass (all six evenings) ${pn.map(x => Math.round(x * 100)).join('/')} vs ${pr.map(x => Math.round(x * 100)).join('/')}`);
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
{ // P7 the first evenings teach: spinning and cooking only (no swap, every pick skipped) usually fails evening 2, the novice usually passes it
  const hc = seeds.map(s => runHuman(s, { pick: 'skip', swap: 'none', untilEve: 1, noFail: true })), e2 = rows => rows.filter(r => (r.eveLog.find(e => e.eve === 1) || {}).pass).length / rows.length;
  const pc = e2(hc), pn = e2(hs);
  check('P7', '돌리기·요리만 하는 플레이(바꾸기 없음, 고르기 모두 넘김)는 둘째 밤을 대개 못 넘기고, 초보는 대개 넘긴다', pc < 0.5 && pn >= 0.82 && pn <= 0.92, `evening 2 pass: careless ${Math.round(pc * 100)}%, novice ${Math.round(pn * 100)}%`);
}
{ // P10 picks matter: never picking (swaps as the novice) passes evening 2 at most about 60% and is far behind on 3-6; with every
  // evening played the novice's curve falls, and evening 6 is not easier than 4 and 5
  const all6 = o => passBy(seeds.map(s => runHuman(s, Object.assign({ noFail: true }, o)))), pv = all6({ pick: 'skip' }), pn = all6({});
  check('P10', '고르기를 모두 넘기면(바꾸기는 초보처럼) 둘째 밤 통과 60% 이하, 셋째~여섯째 밤은 초보보다 30%p 넘게 낮다. 여섯 밤을 다 하면 초보 통과율이 밤마다 내려가고 여섯째 밤이 넷째·다섯째보다 쉽지 않다',
    pv[1] <= 0.62 && [2, 3, 4, 5].every(i => pv[i] <= pn[i] - 0.3) && [1, 2, 3, 4].every(i => pn[i] >= pn[i + 1] - 0.02) && pn[5] <= Math.min(pn[3], pn[4]) + 0.02,
    `never picks ${pv.map(x => Math.round(x * 100)).join('/')} vs novice ${pn.map(x => Math.round(x * 100)).join('/')}`);
}
{ // P8 a falling curve: evening 2 is passed more often than 3, and 3 more often than 4; on evening 3 the target is rarely out of reach early
  const pn = passBy(hs); let out = 0, gains = [];
  const e3 = seeds.map(s => { const ss = []; let last = null; runHuman(s, { untilEve: 2, dbg: st => { if (st.eve !== 2 || !['ready', 'pick', 'result'].includes(st.phase)) return; if (last && st.spinsLeft < last.sl) gains.push(st.heart - last.h); last = { h: st.heart, sl: st.spinsLeft }; ss.push(last); } }); return ss; });
  const g90 = gains.sort((a, b) => a - b)[Math.floor(0.9 * (gains.length - 1))], T = C.eve[2].target;
  for (const ss of e3) if (ss.some(x => x.sl >= 3 && x.h < T && (T - x.h) / x.sl > g90)) out++;
  check('P8', '통과율이 둘째 > 셋째 > 넷째 밤으로 내려가고, 셋째 밤에 판이 3개 이상 남았는데 목표가 닿지 않는 판(남은 판마다 상위 10% ♥가 필요)은 10% 이하', pn[1] > pn[2] && pn[2] > pn[3] && out <= seeds.length * 0.1,
    `pass ${pn.map(x => Math.round(x * 100)).join('/')}; evening 3 out of reach with 3+ spins left ${out}/${seeds.length} (♥ per spin p90 ${g90})`);
}
{ // P9 playback length: outside the first three spins nothing new plays longer than 6 s, and an ordinary cook ends within cookCap
  let slowMax = 0, fastMax = 0;
  for (const s of seeds.slice(0, 40)) runHuman(s, { dbg: (st, t, evs) => { if (!evs.some(e => e.type === 'cook' || e.type === 'serve') || (st.eve === 0 && S.eveSpin(st) <= 3)) return; const sp = S.animSplit(evs), a = sp.slow + sp.fast * sp.f; if (sp.slow) slowMax = Math.max(slowMax, a); else fastMax = Math.max(fastMax, a); } });
  check('P9', `첫 세 판 밖에서 새로운 일이 있는 연출은 6초 안, 보통 연출은 ${C.anim.cookCap}초 안`, slowMax <= 6 && fastMax <= C.anim.cookCap + 1e-9, `slow max ${slowMax.toFixed(1)} s, fast max ${fastMax.toFixed(2)} s`);
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1));
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
