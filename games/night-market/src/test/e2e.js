// End-to-end test on emulated touch phones (390x844 and 360x640, Playwright + SwiftShader).
// Every action is a real CDP touch event; __qa only sets up situations (presets, a chosen offer) and reads state.
// Usage: LIBS=/path/to/node_modules node test/e2e.js [screenshotDir]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'night-market-shots');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
function check(id, name, ok, detail) { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + '.png') });
const st = page => page.evaluate(() => __qa.state());
const ui = page => page.evaluate(() => __qa.ui());
async function until(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await page.evaluate(fn, arg); if (v) return v; await sleep(40); } return null; }
const idle = (page, ms = 20000) => until(page, () => __qa.idle(), ms);
async function lastFeel(page, type, ms = 1500) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const f = (await page.evaluate(() => __qa.feel())).filter(e => e.type === type && e.frame).pop(); if (f) return f; await sleep(20); } return null; }
const fdesc = f => f ? `lat ${f.lat.toFixed(1)} ms, frame ${f.frameLat.toFixed(0)} ms, fx[${[...new Set(f.fx)].join(',')}], snd[${[...new Set(f.snd)].join(',')}], vib ${f.vib.length}` : 'no event';
const feelOK = f => !!f && f.lat < 100 && f.frameLat < 100 && (f.snd.length > 0 || f.vib.length > 0);
// tap the centre of a DOM element (viewport coordinates) with a real touch
async function tapEl(page, sel, hold) { const r = await page.evaluate(s => { const e = typeof s === 'string' ? document.querySelector(s) : null; if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel); if (!r) throw new Error('no element ' + sel); await H.tap(page, r.x, r.y, hold || 40); await sleep(60); }
async function tapRect(page, r) { const o = await page.evaluate(() => { const b = document.getElementById('frame').getBoundingClientRect(); return { x: b.left, y: b.top }; }); await H.tap(page, o.x + r.cx, o.y + r.cy, 40); await sleep(60); }
async function tapCell(page, i) { const u = await ui(page); await tapRect(page, u.cells[i]); }
async function play(page, opt) {   // spin → (cook) → pick card 0, all by touch, until the predicate holds
  for (let k = 0; k < (opt.max || 12); k++) {
    await idle(page); const s = await st(page);
    if (opt.done(s)) return s;
    if (s.phase === 'ready' || s.phase === 'tool') { await tapEl(page, '#bSpin'); await idle(page); }
    else if (s.phase === 'pick') { await until(page, () => __qa.ui().sheet, 3000); await tapEl(page, '#cards .card[data-i="' + (opt.card || 0) + '"]'); }
    else break;
  }
  return st(page);
}

async function phone(browser, W, Hh) {
  const tag = `${W}x${Hh}`;
  const { page, errors, context } = await H.open({ browser, viewport: { width: W, height: Hh }, vibrateLog: true });
  // ---- title → first evening card → open the stall ----
  let u = await ui(page);
  check(`T1-${tag}`, '처음 화면: 제목, 장사 시작 버튼', u.title && await page.evaluate(() => !document.getElementById('bNew').classList.contains('hidden')));
  await shot(page, `e2e-${tag}-01-title`);
  await tapEl(page, '#bNew'); await sleep(250);
  u = await ui(page);
  check(`T2-${tag}`, '장사 시작 → 첫 밤 카드(오늘 메뉴와 조합식)', u.modal === 'intro' && await page.evaluate(() => document.querySelectorAll('#modal .row').length === 2));
  await shot(page, `e2e-${tag}-02-intro`);
  const t0 = Date.now();
  await tapEl(page, '#modal [data-act="open"]'); await idle(page); await sleep(300);
  let s = await st(page); u = await ui(page);
  check(`T3-${tag}`, '첫 밤 열림: 손님 2명이 주문 말풍선과 함께 앉고, 돌리기 안내가 뜬다', s.phase === 'ready' && s.seats.filter(Boolean).length === 2 && !!u.coach && u.spinLabel.includes('돌리기'), `coach "${u.coach}"`);
  await shot(page, `e2e-${tag}-03-open`);
  // ---- first spin: feedback under 100 ms, reels stop, cooking, serving ----
  await page.evaluate(() => __qa.clearFeel());
  await tapEl(page, '#bSpin');
  const f = await lastFeel(page, 'spin');
  check(`F1-${tag}`, '돌리기 터치 반응 100ms 안 (눌림, 소리, 진동, 다음 프레임)', feelOK(f) && f.fx.includes('button') && f.snd.includes('spin'), fdesc(f));
  await sleep(450); await shot(page, `e2e-${tag}-04-spinning`);
  await idle(page); u = await ui(page); const h1 = await page.evaluate(() => __qa.hint());
  const av1 = (await page.evaluate(() => __qa.hintAt())).avail;
  check(`T3b-${tag}`, '첫 판 바꾸기 안내: 쓸모 있는 바꾸기가 있으면 반짝이는 두 칸(이웃)과 함께, 없으면 바꾸는 법만', h1 ? !!u.coach && u.coach.includes('반짝이는') && (Math.abs(h1.a - h1.b) === 5 || Math.abs(h1.a - h1.b) === 1) : !av1 && !!u.coach && u.coach.includes('두 칸'), h1 ? `cells ${h1.a},${h1.b}: "${u.coach}"` : `no useful swap on this board: "${u.coach}"`);
  s = await play(page, { done: x => x.served > 0 && Object.keys(x.made).length > 0, max: 8 });
  const firstSec = (Date.now() - t0) / 1000;
  check(`T4-${tag}`, '첫 요리 + 첫 손님 받기 (터치만으로, 60초 안)', s.served > 0 && Object.keys(s.made).length > 0 && firstSec < 60, `${firstSec.toFixed(1)} s, made ${Object.keys(s.made)}, ♥ ${s.heart}`);
  const fe = (await page.evaluate(() => __qa.feel())).filter(e => e.type === 'spin');
  // ---- pick sheet ----
  await idle(page); s = await st(page);
  if (s.phase !== 'pick') s = await play(page, { done: x => x.phase === 'pick', max: 3 });
  await until(page, () => __qa.ui().sheet, 3000); await sleep(300); u = await ui(page);
  check(`P1-${tag}`, '돌린 뒤 재료 하나 고르기 시트 (카드 3장, 넘기기)', u.sheet && u.cards.length === 3 && u.skip.w > 0);
  await shot(page, `e2e-${tag}-05-pick`);
  const pool0 = s.pool, off = s.offers[1];
  await page.evaluate(() => __qa.clearFeel());
  await tapEl(page, '#cards .card[data-i="1"]'); await sleep(250);
  const fp = await lastFeel(page, 'pick'); s = await st(page);
  check(`P2-${tag}`, '카드를 누르면 바구니에 +3, 시트가 닫힘 (반응 100ms 안)', s.phase === 'ready' && s.pool[off.id] === pool0[off.id] + 3 && feelOK(fp) && !(await ui(page)).sheet, `${off.id} ${pool0[off.id]}→${s.pool[off.id]}; ${fdesc(fp)}`);
  // skip
  s = await play(page, { done: x => x.phase === 'pick' || x.phase === 'result', max: 2 });
  if (s.phase === 'pick') { await until(page, () => __qa.ui().sheet, 3000); const c0 = s.coins; await tapEl(page, '#bSkip'); await sleep(150); s = await st(page); check(`P3-${tag}`, '넘기기: 엽전 +2', s.phase === 'ready' && s.coins === c0 + 2, `${c0}→${s.coins}`); }
  else check(`P3-${tag}`, '넘기기: 엽전 +2', false, 'no pick phase');
  // ---- save / reload in the middle of the run ----
  s = await st(page); const before = JSON.stringify([s.phase, s.eve, s.heart, s.coins, s.spinNo, s.pool]);
  await page.reload(); await page.waitForFunction(() => window.__nmReady === true);
  check(`S1-${tag}`, '새로 고침 후 처음 화면에 "이어서 하기"', await page.evaluate(() => !document.getElementById('bContinue').classList.contains('hidden')));
  await tapEl(page, '#bContinue'); await sleep(300); s = await st(page);
  check(`S2-${tag}`, '이어서 하기: 같은 판, 같은 상태로 돌아옴', JSON.stringify([s.phase, s.eve, s.heart, s.coins, s.spinNo, s.pool]) === before, before);
  // ---- every spin: the free swap (tap two neighbouring cells), then tongs; re-roll one column; cook ----
  await page.evaluate(() => __qa.reset(5, 'tools', { noTips: true })); await idle(page);
  await tapEl(page, '#bSpin'); await idle(page); s = await st(page); u = await ui(page);
  check(`U1-${tag}`, '돌린 뒤 멈춤: 버튼이 "요리!", 바꾸기 횟수(무료 1 + 집게 2)와 다시 담기 버튼', s.phase === 'tool' && u.spinLabel.includes('요리') && u.tools.length === 2 && s.swaps === 1, `${u.spinLabel}, swaps ${s.swaps} tongs ${s.tools.tongs}`);
  await shot(page, `e2e-${tag}-06-tool`);
  const pairOf = b0 => { for (let i = 0; i < 20; i++) for (const j of [i + 1, i + 5]) if (j < 20 && (j !== i + 1 || i % 5 < 4) && b0[i] !== b0[j]) return [i, j]; return null; };
  let b0 = s.board, pair = pairOf(b0);
  await tapCell(page, pair[0]); await tapCell(page, pair[1]); await idle(page); s = await st(page);
  check(`U2-${tag}`, '이웃한 두 칸을 차례로 누르면 자리가 바뀜 (무료 바꾸기 먼저, 집게는 그대로)', s.board[pair[0]] === b0[pair[1]] && s.board[pair[1]] === b0[pair[0]] && s.swaps === 0 && s.tools.tongs === 2, `cells ${pair}`);
  b0 = s.board; pair = pairOf(b0); await tapCell(page, pair[0]); await tapCell(page, pair[1]); await idle(page); s = await st(page);
  check(`U2b-${tag}`, '무료 바꾸기 다음은 집게 횟수를 씀', s.board[pair[0]] === b0[pair[1]] && s.tools.tongs === 1);
  await tapEl(page, '.tool[data-t="respin"]'); await tapCell(page, 2); await idle(page); const s2 = await st(page);
  check(`U3-${tag}`, '다시 담기: 버튼을 누르고 줄을 누르면 그 줄만 새로 돌림 (횟수 -1)', s2.tools.respin === 1 && s2.board.every((x, i) => i % 5 === 2 || x === s.board[i]));
  await tapEl(page, '#bSpin'); await idle(page); s = await st(page);
  check(`U4-${tag}`, '"요리!"를 누르면 요리하고 손님에게 냄', s.phase === 'pick' || s.phase === 'result', s.phase);
  // no tools: the free swap cooks right away
  await page.evaluate(() => __qa.reset(4, 'pick', { noTips: true })); await idle(page); await until(page, () => __qa.ui().sheet, 3000); await sleep(300);
  await tapEl(page, '#cards .card[data-i="0"]'); await sleep(150); await tapEl(page, '#bSpin'); await idle(page); s = await st(page);
  pair = pairOf(s.board); const sp0 = s.spinNo; await tapCell(page, pair[0]); await tapCell(page, pair[1]); await idle(page); s = await st(page);
  check(`U5-${tag}`, '도구가 없으면 한 번 바꾸자마자 요리가 된다', s.spinNo === sp0 && (s.phase === 'pick' || s.phase === 'result'), s.phase);
  // a dish set card
  await page.evaluate(() => __qa.reset(5, 'pick', { noTips: true })); await idle(page); await until(page, () => __qa.ui().sheet, 3000); await sleep(300);
  s = await st(page); const si = s.offers.findIndex(o => o.k === 'set'), so = s.offers[si];
  await tapEl(page, `#cards .card[data-i="${si}"]`); await sleep(200); const s3 = await st(page);
  check(`U6-${tag}`, '세트 카드: 그 요리의 재료가 한꺼번에 바구니로', si >= 0 && Object.keys(so.add).every(k => s3.pool[k] === s.pool[k] + so.add[k]) && s3.phase === 'ready', so ? `${so.r} ${JSON.stringify(so.add)}` : 'no set');
  // the recipe book can be opened from the pick sheet
  await page.evaluate(() => __qa.reset(5, 'pick', { noTips: true })); await idle(page); await until(page, () => __qa.ui().sheet, 3000); await sleep(300);
  await tapEl(page, '#bBook3'); await sleep(250); u = await ui(page);
  check(`U7-${tag}`, '고르는 중에도 시트의 레시피 버튼으로 수첩을 본다', u.modal === 'book');
  await sleep(300); await tapEl(page, '#modal [data-act="close"]'); await sleep(150);
  // idle hint: about 6 s in the swap phase without a touch pulses one useful swap, once per spin
  await page.evaluate(() => __qa.reset(5, 'tools', { noTips: true })); await idle(page); await sleep(400);
  for (let k = 0; k < 3 && (await st(page)).phase !== 'tool'; k++) { await tapEl(page, '#bSpin'); await idle(page); }
  const hA = await page.evaluate(() => [__qa.hint(), __qa.hintAt().idle]);
  await page.evaluate(() => __qa.speed(4)); const hB = await until(page, () => __qa.hint(), 4000); const tB = await page.evaluate(() => __qa.hintAt().idle);
  await page.evaluate(() => __qa.speed(1));
  check(`U8-${tag}`, '바꾸기 단계에서 약 6초 동안 손대지 않으면 쓸모 있는 바꾸기 하나가 반짝임 (처음엔 없음)', !hA[0] && !!hB && tB >= 6, hB ? `idle ${tB.toFixed(1)} s, cells ${hB.a},${hB.b}, order ${hB.order}` : 'no hint ' + JSON.stringify(await page.evaluate(() => [__qa.hintAt(), __qa.state().phase])));
  if (hB) {
    s = await st(page); const bb = s.board; await tapCell(page, hB.a); const keep = await page.evaluate(() => !!__qa.hint()); await tapCell(page, hB.b); await idle(page); s = await st(page);
    await page.evaluate(() => __qa.speed(4)); await sleep(2200); const again = await page.evaluate(() => __qa.hint()); await page.evaluate(() => __qa.speed(1));
    check(`U9-${tag}`, '반짝이는 두 칸을 누르면 바뀌고, 같은 판에는 다시 뜨지 않음', keep && s.board[hB.a] === bb[hB.b] && s.board[hB.b] === bb[hB.a] && !again && s.phase === 'tool', `phase ${s.phase}, again ${!!again}`);
  }
  // ---- result → shop: clean-up, buy, start the next evening ----
  await page.evaluate(() => __qa.reset(9, 'result', { noTips: true })); await sleep(300);
  u = await ui(page); s = await st(page);
  check(`R1-${tag}`, '밤 마감 카드: 평판/목표, 떠난 손님과 이유', u.modal === 'result' && /♥ \d+ \/ \d+/.test(await page.evaluate(() => document.getElementById('mbody').textContent)));
  await shot(page, `e2e-${tag}-07-result`);
  await tapEl(page, '#modal [data-act="next"]'); await sleep(300); u = await ui(page); s = await st(page);
  check(`R2-${tag}`, '다음 → 장보기 (내일 메뉴, 들여온 재료, 바구니 정리, 가게 물건)', u.modal === 'shop' && s.phase === 'shop');
  await shot(page, `e2e-${tag}-08-shop`);
  const tk = Object.keys(s.pool).find(k => s.pool[k] >= 3);
  await tapEl(page, `#modal [data-trim="${tk}"]`); await sleep(150); let s4 = await st(page);
  check(`R3-${tag}`, '바구니 정리: 누르면 그 재료 1개만 남김', s4.pool[tk] === 1, `${tk} ${s.pool[tk]}→${s4.pool[tk]}`);
  await page.evaluate(() => { __qa.st.coins = 99; }); await tapEl(page, '#modal [data-buy="0"]'); await sleep(150); s4 = await st(page);
  check(`R4-${tag}`, '가게 물건 사기: 엽전이 줄고 "샀어요"', s4.coins < 99 && await page.evaluate(() => document.querySelector('#modal [data-buy="0"]').textContent.includes('샀어요')), `coins ${s4.coins}`);
  const e0 = s4.eve; await tapEl(page, '#modal [data-act="start"]'); await idle(page); s4 = await st(page);
  check(`R5-${tag}`, '장사 시작 → 다음 밤, 손님이 앉음', s4.eve === e0 + 1 && s4.phase === 'ready' && s4.seats.some(Boolean), `eve ${s4.eve}`);
  await shot(page, `e2e-${tag}-09-next`);
  // ---- book, basket ----
  await tapEl(page, '#bBook'); await sleep(250); u = await ui(page);
  const nb = await page.evaluate(() => document.querySelectorAll('#modal .row').length);
  check(`B1-${tag}`, '레시피 수첩: 12가지 (모르는 요리는 잠김)', u.modal === 'book' && nb === 12, `${nb} rows, modal ${u.modal}`);
  await shot(page, `e2e-${tag}-10-book`);
  await tapEl(page, '#modal [data-act="close"]'); await sleep(150);
  await tapEl(page, '#bBasket'); await sleep(250); u = await ui(page);
  check(`B2-${tag}`, '바구니: 재료별 개수와 쓰이는 요리', u.modal === 'basket');
  await tapEl(page, '#modal [data-act="close"]'); await sleep(150);
  // ---- tap an order bubble → its recipe ----
  u = await ui(page); const seat = u.seats.find(Boolean);
  await tapRect(page, { cx: seat.bx, cy: seat.by }); await sleep(150); u = await ui(page);
  check(`B3-${tag}`, '주문 말풍선을 누르면 그 요리의 조합식', !!u.tip, u.tip);
  // ---- end screen ----
  await page.evaluate(() => __qa.reset(9, 'end', { noTips: true })); await sleep(300); u = await ui(page);
  check(`E1-${tag}`, '끝 화면: 넘긴 밤, 손님 수, 못 채운 밤, 다시 하기', u.modal === 'end' && u.acts.some(a => a.act === 'again'));
  await shot(page, `e2e-${tag}-11-end`);
  await tapEl(page, '#modal [data-act="again"]'); await sleep(300); u = await ui(page); s = await st(page);
  check(`E2-${tag}`, '다시 하기 → 새 판 첫 밤 카드', u.modal === 'intro' && s.eve === 0 && s.spinNo === 0);
  // ---- latency of every touched control ----
  const all = (await page.evaluate(() => __qa.feel())).filter(x => x.frame);
  const slow = all.filter(x => x.lat >= 100 || x.frameLat >= 100);
  check(`F2-${tag}`, '모든 터치 반응 100ms 안', slow.length === 0 && fe.every(feelOK), `${all.length} touches, max lat ${Math.max(...all.map(x => x.lat)).toFixed(1)} ms, max frame ${Math.max(...all.map(x => x.frameLat)).toFixed(0)} ms`);
  const vib = await page.evaluate(() => window.__vib.length);
  check(`F3-${tag}`, '진동 호출 (지원 기기)', vib > 5, `${vib} calls`);
  // ---- rotate ----
  await page.setViewportSize({ width: Hh, height: W }); await sleep(250);
  check(`O1-${tag}`, '가로로 돌리면 세로 안내', await page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display !== 'none'));
  await shot(page, `e2e-${tag}-12-rotate`);
  await page.setViewportSize({ width: W, height: Hh });
  check(`C1-${tag}`, '콘솔 오류 0', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

(async () => {
  const browser = await H.launch();
  await phone(browser, 390, 844);
  await phone(browser, 360, 640);
  // no storage (private mode): the game still runs, nothing crashes
  const { page, errors, context } = await H.open({ browser, noStorage: true });
  await tapEl(page, '#bNew'); await sleep(200); await tapEl(page, '#modal [data-act="open"]'); await idle(page);
  await tapEl(page, '#bSpin'); await idle(page); const s = await st(page);
  check('N1', '저장소가 막혀도 실행되고 플레이 가능, 오류 없음', s.spinNo === 1 && errors.length === 0, errors.slice(0, 2).join(' | '));
  await context.close();
  // the boot guard shows an error screen instead of a blank page when the script fails
  const bad = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8').replace('buildSprites();\ndocument', 'buildSprites(); undefinedFn();\ndocument');
  const o = await H.open({ browser, html: bad, noWait: true }); await sleep(800);
  const errInfo = await o.page.evaluate(() => ({ on: !document.getElementById('err').classList.contains('hidden'), text: document.getElementById('err').innerText, open: document.getElementById('errMore').open }));
  check('N2', '스크립트 오류 시 빈 화면 대신 쉬운 안내와 다시 불러오기 (개발 메시지는 "자세히" 안에 접힘)', errInfo.on && !/TypeError|undefined|is not/.test(errInfo.text) && !errInfo.open, errInfo.text.replace(/\s+/g, ' ').slice(0, 80));
  await o.context.close();
  await browser.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
