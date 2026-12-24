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
  // ---- title → first evening card (only the goal) → open the stall ----
  let u = await ui(page);
  check(`T1-${tag}`, '처음 화면: 제목, 장사 시작 버튼', u.title && await page.evaluate(() => !document.getElementById('bNew').classList.contains('hidden')));
  { const hv = await page.evaluate(() => { const h = document.getElementById('hMain'); return { vis: getComputedStyle(h.firstElementChild).visibility, txt: h.innerText.trim() }; });
    check(`T1h-${tag}`, '처음 화면 뒤 HUD에는 틀린 숫자(예전 목표 0/5)가 보이지 않음', hv.vis === 'hidden' && !/0\/5/.test(hv.txt), JSON.stringify(hv)); }
  await shot(page, `e2e-${tag}-01-title`);
  await tapEl(page, '#bNew'); await sleep(250);
  u = await ui(page);
  const intro = await page.evaluate(() => ({ goal: !!document.querySelector('#modal .goal'), para: document.querySelectorAll('#modal .reason, #modal .row').length, text: document.getElementById('mbody').innerText.replace(/\s+/g, ' ').trim() }));
  check(`T2-${tag}`, '첫 밤 카드: 목표 한 줄(♥ 5개)과, 처음 보이는 등불이 무엇인지(기회 3번, 다 꺼지면 끝)만', u.modal === 'intro' && intro.goal && intro.para === 0 && /기회 3번/.test(intro.text) && /다 꺼지면/.test(intro.text) && intro.text.length < 80, intro.text);
  await shot(page, `e2e-${tag}-02-intro`);
  const t0 = Date.now();
  await tapEl(page, '#modal [data-act="open"]'); await idle(page); await sleep(300);
  let s = await st(page); u = await ui(page);
  check(`T3-${tag}`, '첫 밤 열림: 손님 2명(말풍선에 요리와 재료), 돌리기 안내', s.phase === 'ready' && s.seats.filter(Boolean).length === 2 && !!u.coach && u.coach.includes('돌리기'), `coach "${u.coach}"`);
  await shot(page, `e2e-${tag}-03-open`);
  // ---- spin 1: spin and cook only, slowly, with captions ----
  await page.evaluate(() => __qa.clearFeel());
  await tapEl(page, '#bSpin');
  const f = await lastFeel(page, 'spin');
  check(`F1-${tag}`, '돌리기 터치 반응 100ms 안 (눌림, 소리, 진동, 다음 프레임)', feelOK(f) && f.fx.includes('button') && f.snd.includes('spin'), fdesc(f));
  await sleep(450); await shot(page, `e2e-${tag}-04-spinning`);
  const cap = await until(page, () => __qa.pops().find(t => t.includes('→')), 6000);
  await shot(page, `e2e-${tag}-04b-cook-caption`);
  const sawTool = await page.evaluate(() => __qa.state().phase === 'tool');
  await idle(page); s = await st(page); u = await ui(page);
  const firstSec = (Date.now() - t0) / 1000;
  check(`T4-${tag}`, '첫 판: 바꾸기 없이 바로 요리, "재료 + 재료 → 요리" 자막, 두 손님이 받아 ♥ 2 (60초 안)', !sawTool && !!cap && s.served === 2 && s.heart === 2 && firstSec < 60, `"${cap}", served ${s.served}, ♥ ${s.heart}, ${firstSec.toFixed(1)} s`);
  check(`T5-${tag}`, '첫 판 뒤: 고르기 없이 다시 돌리기 안내', s.phase === 'ready' && !u.sheet && !!u.coach && u.coach.includes('돌리기'), `phase ${s.phase}, coach "${u.coach}"`);
  const fe = (await page.evaluate(() => __qa.feel())).filter(e => e.type === 'spin');
  // ---- spin 2: the swap opens, the two cells to swap pulse ----
  await tapEl(page, '#bSpin'); await idle(page); s = await st(page); u = await ui(page);
  const h1 = await page.evaluate(() => __qa.hint());
  check(`T6-${tag}`, '둘째 판: 바꾸기가 열리고, 바꿀 두 칸이 반짝이며 안내', s.phase === 'tool' && !!h1 && !!u.coach && u.coach.includes('빛나는') && (Math.abs(h1.a - h1.b) === 5 || Math.abs(h1.a - h1.b) === 1), h1 ? `cells ${h1.a},${h1.b}: "${u.coach}"` : 'no hint');
  await shot(page, `e2e-${tag}-05-swap`);
  const bs0 = (await st(page)).board; const sw = bs0.slice(); [sw[h1.a], sw[h1.b]] = [bs0[h1.b], bs0[h1.a]];
  await tapCell(page, h1.a); await tapCell(page, h1.b); await sleep(330);
  const dr = await page.evaluate(() => __qa.drawn()), seen = [h1.a, h1.b].every(i => dr[i] && dr[i].s === sw[i] && Math.abs(dr[i].size - dr[i].full) < 0.6 && dr[i].a > 0.99);
  await shot(page, `e2e-${tag}-05b-swapped`);
  check(`W1-${tag}`, '바꾼 두 칸이 바뀐 자리에 그대로 보인 뒤 요리가 시작된다 (재료가 먼저 사라지지 않음)', seen, JSON.stringify([h1.a, h1.b].map(i => dr[i] && [dr[i].s, sw[i], +dr[i].size.toFixed(1), +dr[i].full.toFixed(1)])));
  await idle(page); s = await st(page); const waits = s.phase === 'tool' && await page.evaluate(() => document.getElementById('bSpin').classList.contains('pulse'));
  await tapEl(page, '#bSpin'); await idle(page); s = await st(page);
  check(`T7-${tag}`, '반짝이는 두 칸을 누르면 바뀌고, 요리는 빛나는 "요리!"를 누를 때 (♥ 4)', waits && s.served === 4 && s.phase === 'ready', `waited ${waits}, served ${s.served}, ♥ ${s.heart}, ${s.phase}`);
  // ---- spin 3: then the pick opens ----
  await page.evaluate(() => { window.__capSeen = []; window.__capAtOpen = null; const sh = document.getElementById('sheet');
    const tick = () => { const p = __qa.pops().filter(t => t.includes('개까지')); p.forEach(t => { if (!__capSeen.includes(t)) __capSeen.push(t); }); if (sh.classList.contains('on') && __capAtOpen === null) __capAtOpen = p; else requestAnimationFrame(tick); }; tick(); });
  s = await play(page, { done: x => x.phase === 'pick', max: 3 });
  await until(page, () => __qa.ui().sheet, 5000); await sleep(300); u = await ui(page);
  const cap6 = await page.evaluate(() => ({ seen: __capSeen, atOpen: __capAtOpen }));
  check(`P0-${tag}`, '첫 고르기: "남은 요리는 2개까지…" 자막이 다 보인 뒤에 고르기 시트가 열림 (시트·안내에 가리지 않음)', Array.isArray(cap6.atOpen) && cap6.atOpen.length === 0, JSON.stringify(cap6));
  const skipTxt = await page.evaluate(() => document.getElementById('bSkip').innerText.trim());
  check(`P1-${tag}`, '셋째 판 뒤 처음으로 재료 고르기 (카드 3장: 재료·재료·세트, 넘기기), 고르기 안내', u.sheet && u.cards.length === 3 && u.skip.w > 0 && s.offers.map(o => o.k).join() === 'ing,ing,set' && !!u.coach && u.coach.includes('바구니') && skipTxt === '넘기기', `spin ${s.spinNo}, ${s.offers.map(o => o.k)}, skip "${skipTxt}"`);
  await shot(page, `e2e-${tag}-06-pick`);
  const pool0 = s.pool, off = s.offers[1];
  await page.evaluate(() => __qa.clearFeel());
  await tapEl(page, '#cards .card[data-i="1"]'); await sleep(250);
  const fp = await lastFeel(page, 'pick'); s = await st(page);
  check(`P2-${tag}`, '카드를 누르면 바구니에 +3, 시트가 닫힘 (반응 100ms 안)', s.phase === 'ready' && s.pool[off.id] === pool0[off.id] + 3 && feelOK(fp) && !(await ui(page)).sheet, `${off.id} ${pool0[off.id]}→${s.pool[off.id]}; ${fdesc(fp)}`);
  // skip
  s = await play(page, { done: x => x.phase === 'pick' || x.phase === 'result', max: 4 });
  if (s.phase === 'pick') { await until(page, () => __qa.ui().sheet, 3000); await tapEl(page, '#bSkip'); await sleep(150); s = await st(page); check(`P3-${tag}`, '넘기기: 고르지 않고 다음 판', s.phase === 'ready'); }
  else check(`P3-${tag}`, '넘기기: 고르지 않고 다음 판', false, 'no pick phase');
  // ---- save / reload in the middle of the run ----
  s = await st(page); const before = JSON.stringify([s.phase, s.eve, s.heart, s.spinNo, s.pool]);
  await page.reload(); await page.waitForFunction(() => window.__nmReady === true);
  check(`S1-${tag}`, '새로 고침 후 처음 화면에 "이어서 하기"', await page.evaluate(() => !document.getElementById('bContinue').classList.contains('hidden')));
  await tapEl(page, '#bContinue'); await sleep(300); s = await st(page);
  check(`S2-${tag}`, '이어서 하기: 같은 판, 같은 상태로 돌아옴', JSON.stringify([s.phase, s.eve, s.heart, s.spinNo, s.pool]) === before, before);
  // ---- every spin: the free swap (tap two neighbouring cells), then tongs; re-roll one column; cook ----
  await page.evaluate(() => __qa.reset(5, 'tools', { noTips: true })); await idle(page);
  await tapEl(page, '#bSpin'); await idle(page); s = await st(page); u = await ui(page);
  check(`U1-${tag}`, '돌린 뒤 멈춤: 버튼이 "요리!", 바꾸기 횟수(무료 1 + 집게 2)와 다시 담기 버튼', s.phase === 'tool' && u.spinLabel.includes('요리') && u.tools.length === 2 && s.swaps === 1, `${u.spinLabel}, swaps ${s.swaps} tongs ${s.tools.tongs}`);
  await shot(page, `e2e-${tag}-06-tool`);
  const pairOf = b0 => { for (let i = 0; i < 20; i++) for (const j of [i + 1, i + 5]) if (j < 20 && (j !== i + 1 || i % 5 < 4) && b0[i] !== b0[j]) return [i, j]; return null; };
  let b0 = s.board, pair = pairOf(b0);
  await tapCell(page, pair[0]); await tapCell(page, pair[1]); await idle(page); s = await st(page);
  check(`U2-${tag}`, '이웃한 두 칸을 차례로 누르면 자리가 바뀜 (무료 바꾸기 먼저, 집게는 그대로)', s.board[pair[0]] === b0[pair[1]] && s.board[pair[1]] === b0[pair[0]] && s.swaps === 0 && s.tools.tongs === 2, `cells ${pair}`);
  // the swapped pair stays linked and 되돌리기 shows; it swaps back for free (the swap count comes back too)
  const chip = await page.evaluate(() => __qa.undoChip()), first = pair;
  if (chip) await tapRect(page, { cx: chip.x, cy: chip.y }); await idle(page); s = await st(page);
  check(`U2u-${tag}`, '바꾼 두 칸 사이에 되돌리기 단추가 보이고, 누르면 무료로 원래대로 (바꾸기 횟수도 돌아옴, 단추는 사라짐)', !!chip && s.board.join() === b0.join() && s.swaps === 1 && s.tools.tongs === 2 && !(await page.evaluate(() => __qa.undoChip())), JSON.stringify(chip));
  { // ↶ tapped straight after a swap, while the swap is still moving, still undoes it
    const bq = (await st(page)).board.slice(), pq = pairOf(bq); await tapCell(page, pq[0]); await tapCell(page, pq[1]);
    const ch = await page.evaluate(() => __qa.undoChip()), wasBusy = (await ui(page)).busy; if (ch) await tapRect(page, { cx: ch.x, cy: ch.y }); await idle(page); s = await st(page);
    check(`U2q-${tag}`, '바꾸자마자(움직이는 중) 되돌리기를 눌러도 되돌아감', !!ch && wasBusy && s.board.join() === bq.join() && s.swaps === 1, `busy ${wasBusy}`);
  }
  await tapCell(page, first[0]); await tapCell(page, first[1]); await idle(page); s = await st(page);
  b0 = s.board; pair = (() => { for (let i = 0; i < 20; i++) for (const j of [i + 1, i + 5]) if (j < 20 && (j !== i + 1 || i % 5 < 4) && b0[i] !== b0[j] && !(i === first[0] && j === first[1])) return [i, j]; })();
  await tapCell(page, pair[0]); await tapCell(page, pair[1]); await idle(page); s = await st(page);
  check(`U2b-${tag}`, '무료 바꾸기 다음은 집게 횟수를 씀', s.board[pair[0]] === b0[pair[1]] && s.tools.tongs === 1, `pair ${pair}`);
  await tapEl(page, '.tool[data-t="respin"]'); await tapCell(page, 2); await idle(page); const s2 = await st(page);
  check(`U3-${tag}`, '다시 담기: 버튼을 누르고 줄을 누르면 그 줄만 새로 돌림 (횟수 -1)', s2.tools.respin === 1 && s2.board.every((x, i) => i % 5 === 2 || x === s.board[i]));
  await tapCell(page, 4); await idle(page); const s2b = await st(page);
  check(`U3b-${tag}`, '다시 담기는 줄 하나를 돌리면 끝난다(다음 칸 누름은 다른 줄을 돌리지 않음)', s2b.tools.respin === 1 && s2b.board.every((x, i) => i % 5 !== 4 || x === s2.board[i]), `respin ${s2b.tools.respin}`);
  await tapEl(page, '#bSpin'); await idle(page); s = await st(page);
  check(`U4-${tag}`, '"요리!"를 누르면 요리하고 손님에게 냄', s.phase === 'pick' || s.phase === 'result', s.phase);
  // no swap left: the cooking still waits for 요리! (which pulses), so the player sees the preview after the swap
  await page.evaluate(() => __qa.reset(4, 'pick', { noTips: true })); await idle(page); await until(page, () => __qa.ui().sheet, 3000); await sleep(300);
  await tapEl(page, '#cards .card[data-i="0"]'); await sleep(450);
  await tapEl(page, '#bSpin'); await idle(page); s = await st(page);
  pair = pairOf(s.board); const sp0 = s.spinNo; await tapCell(page, pair[0]); await tapCell(page, pair[1]); await idle(page); await sleep(400); s = await st(page);
  const u5 = { phase: s.phase, pulse: await page.evaluate(() => document.getElementById('bSpin').classList.contains('pulse')), lbl: (await ui(page)).warmText };
  await tapEl(page, '#bSpin'); await idle(page); s = await st(page);
  check(`U5-${tag}`, '바꾸기를 다 써도 요리는 저절로 시작되지 않고, 빛나는 "요리!"를 누르면 된다', u5.phase === 'tool' && u5.pulse && s.spinNo === sp0 && (s.phase === 'pick' || s.phase === 'result'), JSON.stringify(u5) + ' → ' + s.phase);
  // a tap on a cell that is not next to the selected one: nothing swaps, and the reason shows every time
  await page.evaluate(() => __qa.reset(5, 'tools', { noTips: true })); await idle(page); await tapEl(page, '#bSpin'); await idle(page);
  const nb0 = (await st(page)).board; const far = [];
  for (let k = 0; k < 2; k++) { await tapCell(page, 0); await sleep(80); await tapCell(page, 12); await sleep(120); far.push((await page.evaluate(() => __qa.pops())).filter(t => t.includes('붙어 있는 칸만')).length); await tapCell(page, 12); await sleep(1700); }   // the far cell became the selection; tapping it again clears it
  const nb1 = (await st(page)).board, dr2 = await page.evaluate(() => __qa.drawn()); await shot(page, `e2e-${tag}-06b-far`);
  check(`W2-${tag}`, '떨어진 칸을 누르면 바뀌지 않고, 그때마다 "붙어 있는 칸만 바꿀 수 있어요", 누른 칸이 새로 골라진다', JSON.stringify(nb0) === JSON.stringify(nb1) && far.every(n => n >= 1) && (await st(page)).swaps === 1, `messages ${far}`);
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
  // play on by touch until a swap phase where some swap serves a waiting customer (the hint never points at anything else)
  for (let k = 0; k < 24; k++) {
    const ph = (await st(page)).phase, av = await page.evaluate(() => __qa.hintAt().avail);
    if (ph === 'tool' && av) break;
    if (ph === 'pick') { await until(page, () => __qa.ui().sheet, 3000); await sleep(300); await tapEl(page, '#bSkip'); }
    else await tapEl(page, '#bSpin');
    await idle(page); await sleep(100);
  }
  const hA = await page.evaluate(() => [__qa.hint(), __qa.hintAt().idle]);
  await page.evaluate(() => __qa.speed(4)); const hB = await until(page, () => __qa.hint(), 4000); const tB = await page.evaluate(() => __qa.hintAt().idle);
  await page.evaluate(() => __qa.speed(1));
  check(`U8-${tag}`, '바꾸기 단계에서 약 6초 동안 손대지 않으면 쓸모 있는 바꾸기 하나가 반짝임 (처음엔 없음)', !hA[0] && !!hB && tB >= 6, hB ? `idle ${tB.toFixed(1)} s, cells ${hB.a},${hB.b}, order ${hB.order}` : 'no hint ' + JSON.stringify(await page.evaluate(() => [__qa.hintAt(), __qa.state().phase])));
  if (hB) {
    s = await st(page); const bb = s.board; await tapCell(page, hB.a); const keep = await page.evaluate(() => !!__qa.hint()); await tapCell(page, hB.b); await idle(page); s = await st(page);
    await page.evaluate(() => __qa.speed(4)); await sleep(2200); const again = await page.evaluate(() => __qa.hint()); await page.evaluate(() => __qa.speed(1));
    check(`U9-${tag}`, '반짝이는 두 칸을 누르면 바뀌고, 같은 판에는 다시 뜨지 않음', keep && s.board[hB.a] === bb[hB.b] && s.board[hB.b] === bb[hB.a] && !again && s.phase === 'tool', `phase ${s.phase}, again ${!!again}`);
  }
  // ---- the goal met ends the evening at once (every evening): the win shows on the stall, then the result card; 남은 판 is not zeroed ----
  await page.evaluate(() => __qa.reset(5, 'tools', { noTips: true })); await idle(page); await sleep(300);
  let banner = null, seenGoalCard = false, left0 = null, hudLeft = null;
  for (let k = 0; k < 8 && (await st(page)).phase !== 'result'; k++) {
    const s0 = await st(page);
    if (s0.phase === 'pick') { await until(page, () => __qa.ui().sheet, 3000); await tapEl(page, '#bSkip'); await sleep(200); continue; }
    if (s0.phase === 'ready') { await page.evaluate(() => { __qa.st.heart = __qa.sim.CFG.eve[__qa.st.eve].target - 1; }); await tapEl(page, '#bSpin'); await idle(page); continue; }
    if (s0.phase === 'tool') { await tapEl(page, '#bSpin');
      for (let t = 0; t < 600; t++) { const u = await ui(page); if (u.modal === 'goal') seenGoalCard = true; if (u.banner && /목표 달성/.test(u.banner)) { banner = u.banner; left0 = (await st(page)).spinsLeft; hudLeft = (u.hudText.match(/남은 판 (\d+)/) || [])[1]; await shot(page, `e2e-${tag}-06c-goal`); break; } if (u.modal === 'result' || (await st(page)).phase === 'pick') break; await sleep(25); }
      await idle(page); }
  }
  await until(page, () => __qa.ui().modal === 'result', 6000);
  const rtxt = await page.evaluate(() => document.getElementById('mbody').innerText);
  check(`G1-${tag}`, '목표를 채우면 그 판으로 밤이 끝난다: 철판 위에 "목표 달성! ♥n / 목표"가 먼저 보이고 마감 카드. 더 하기/마치기 카드는 없고, 남은 판은 0으로 바뀌지 않는다', !!banner && !seenGoalCard && left0 > 0 && +hudLeft === left0 && (await ui(page)).modal === 'result' && /목표 달성/.test(rtxt), `${banner} left ${left0} hud ${hudLeft} / ${rtxt.replace(/\s+/g, ' ').slice(0, 60)}`);
  // ---- leftovers: two stay warm, the rest leave the board visibly every time; the last spin of a waiting customer says what leaving costs ----
  await page.evaluate(() => { __qa.reset(5, 'tools', { noTips: true }); const s = __qa.st; s.seen = { keep: 1 }; s.phase = 'tool'; s.swaps = 0; s.tools.tongs = 0; s.tools.respin = 0;
    s.board = new Array(20).fill(null); for (const [a, b] of [[0, 1], [3, 4], [10, 11], [13, 14]]) { s.board[a] = 'tteok'; s.board[b] = 'kkochi'; }
    s.seats = [{ id: 801, look: 1, order: 'yangnyeom', pat: 2, max: 4 }, null, null, null]; __qa.sync(); });
  await sleep(300); const popLog = []; await tapEl(page, '#bSpin');
  const lblLog = []; for (let k = 0; k < 400 && !(await page.evaluate(() => __qa.idle() && __qa.st.phase !== 'tool')); k++) { popLog.push(await page.evaluate(() => __qa.pops())); lblLog.push(await page.evaluate(() => ({ t: __qa.ui().warmText, n: __qa.drawn().filter(d => d && __qa.sim.CFG.rec[d.s]).length }))); await sleep(40); }
  const soldN = popLog.map(p => p.filter(t => t === '2개까지만 남아요').length), sold = soldN.reduce((n, c, i) => n + Math.max(0, c - (soldN[i - 1] || 0)), 0), why = popLog.flat().find(t => t.includes('개까지')), warn = popLog.flat().find(t => t.includes('♥-1'));
  check(`K1-${tag}`, '남은 요리는 2개까지 남고, 넘친 요리는 매번 "2개까지만 남아요"와 함께 철판을 떠남(처음엔 이유도). 마지막 판 손님은 "떠나면 ♥-1"', sold >= 2 && !!why && !!warn && (await st(page)).board.filter(Boolean).length === 2, `sold pops ${sold}, "${why}", "${warn}"`);
  { await sleep(300); const lbl = (await ui(page)).warmText, dishes = await page.evaluate(() => __qa.drawn().filter(d => d && __qa.sim.CFG.rec[d.s]).length);
    const during = lblLog.filter(x => /남은 요리/.test(x.t) && x.t !== `남은 요리 ${x.n}/2`).length;
    check(`K2-${tag}`, '"남은 요리 k/2"는 보일 때마다 k = 그 순간 철판에 보이는 요리 수(요리 중에는 숨김), 끝나면 다시 보임', during === 0 && lbl === `남은 요리 ${dishes}/2`, `wrong samples ${during}, after "${lbl}", dishes drawn ${dishes}`); }
  // ---- a tap during a long playback plays the rest faster ----
  await page.evaluate(() => { __qa.reset(5, 'tools', { noTips: true }); const s = __qa.st; s.seen = { keep: 1, sell_cap: 1, serve: 1 }; s.phase = 'tool'; s.swaps = 0; s.tools.tongs = 0; s.tools.respin = 0;
    s.board = new Array(20).fill(null); for (const [a, b] of [[0, 1], [3, 4], [10, 11], [13, 14], [15, 16]]) { s.board[a] = 'tteok'; s.board[b] = 'kkochi'; } __qa.sync(); });
  await sleep(200); let th = Date.now(); await tapEl(page, '#bSpin'); await sleep(120); const hu0 = await page.evaluate(() => __qa.hurry()); await tapCell(page, 7); const hu1 = await page.evaluate(() => __qa.hurry());
  await until(page, () => __qa.idle(), 8000); th = (Date.now() - th) / 1000;
  check(`A1-${tag}`, '연출 중에 화면을 누르면 남은 연출이 세 배 빨리 끝난다', hu0 === 1 && hu1 === 3 && (await st(page)).phase !== 'tool', `hurry ${hu0}→${hu1}, ${th.toFixed(2)} s`);
  // ---- the tip about 다시 does not cover it, and closes when it is tapped ----
  await page.evaluate(() => { __qa.reset(5, 'tools'); __qa.tips({ swap: 1, tongs: 1, respin: 0 }); }); await idle(page);
  await tapEl(page, '#bSpin'); await idle(page); await sleep(200); u = await ui(page);
  const rb = u.tools.find(t => t.id === 'respin'), cr = u.coachRect, cues = await page.evaluate(() => __qa.cues());
  const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const coachTxt = u.coach; await tapEl(page, '.tool[data-t="respin"]'); await sleep(150); u = await ui(page);
  check(`C2-${tag}`, '"다시" 안내는 다시 버튼과 다른 버튼을 가리지 않고 그 버튼을 빛나게 하며, 버튼을 누르면 닫힌다', !!coachTxt && coachTxt.includes('다시') && !!rb && !over(cr, rb) && !over(cr, u.spin) && cues.includes('tRespin') && !u.coach, `"${coachTxt}" cues ${cues} after tap "${u.coach}"`);
  // ---- result → the card of the evening about to start (one new rule), before the last evening three goods (one free), start ----
  await page.evaluate(() => __qa.reset(9, 'result', { noTips: true })); await sleep(300);
  u = await ui(page); s = await st(page);
  check(`R1-${tag}`, '밤 마감 카드: ♥/목표, 떠난 손님과 이유', u.modal === 'result' && /♥ \d+ \/ \d+/.test(await page.evaluate(() => document.getElementById('mbody').textContent)));
  await shot(page, `e2e-${tag}-07-result`);
  const words = () => page.evaluate(() => { const t = document.getElementById('modal').innerText; return { today: /오늘 메뉴/.test(t) && /오늘 바구니/.test(t), tomorrow: /내일/.test(t), coin: /엽전/.test(t), sum: /\d+\s*\+\s*\d+/.test([...document.querySelectorAll('#addRow .ad')].map(a => a.innerText).join(' ')) }; });
  await tapEl(page, '#modal [data-act="next"]'); await sleep(300); u = await ui(page); s = await st(page);
  const mk = await page.evaluate(() => ({ rule: (document.querySelector('#modal .newrule') || {}).innerText || '', goods: document.querySelectorAll('#modal [data-buy]').length, newMark: document.querySelectorAll('#addRow .ad.new small').length }));
  const w2 = await words();
  check(`R2-${tag}`, '밤 준비 카드: 새로 배울 것 하나(재료 세 개 요리), "오늘 메뉴", "오늘 바구니"(합계만, 새로 들어온 재료는 "새로" 표시, "4 +2" 같은 덧셈 없음). 물건·엽전·"내일"은 없음', u.modal === 'shop' && s.phase === 'shop' && /세 개/.test(mk.rule) && mk.goods === 0 && mk.newMark > 0 && w2.today && !w2.tomorrow && !w2.coin && !w2.sum, mk.rule.replace(/\s+/g, ' ') + ' ' + JSON.stringify(w2));
  await shot(page, `e2e-${tag}-08-market`);
  await page.evaluate(() => __qa.reset(9, 'market5', { noTips: true })); await sleep(400);
  const m5 = await page.evaluate(() => ({ rule: !!document.querySelector('#modal .newrule'), goods: document.querySelectorAll('#modal [data-buy]').length })), w5 = await words();
  await page.evaluate(() => __qa.reset(9, 'market6', { noTips: true })); await sleep(400);
  const m6 = await page.evaluate(() => ({ head: [...document.querySelectorAll('#modal .sec')].map(e => e.innerText), goods: document.querySelectorAll('#modal [data-buy]').length, last: (document.querySelector('#modal .lastline') || {}).innerText || '' })), w6 = await words();
  check(`R3-${tag}`, '다섯째 밤 앞: 새 규칙 상자 없음, 물건 없음. 마지막 밤 앞: "하나 고르세요"와 물건 3개, 목표를 못 채우면 등불이 꺼지고 남은 등불이 별이라는 한 줄. 어디에도 엽전·"내일" 없음', !m5.rule && m5.goods === 0 && m6.goods === 3 && m6.head.some(h => h.includes('하나 고르세요')) && /목표를 못 채운 밤에 등불 하나/.test(m6.last) && /남은 등불/.test(m6.last) && !w5.coin && !w6.coin && !w5.tomorrow && !w6.tomorrow, JSON.stringify([m5, m6]));
  await shot(page, `e2e-${tag}-08b-shop`); let s4;
  { const off = await page.evaluate(() => document.querySelector('#modal [data-act="start"]').classList.contains('off')); await tapEl(page, '#modal [data-act="start"]'); await sleep(250);
    const after = await page.evaluate(() => ({ phase: __qa.st.phase, nudge: document.getElementById('pickSec').classList.contains('nudge') }));
    check(`R3b-${tag}`, '마지막 밤 앞: 아무것도 고르지 않으면 "장사 시작"은 흐리고, 눌러도 시작하지 않고 "하나 고르세요"를 흔든다', off && after.phase === 'shop' && after.nudge, JSON.stringify([off, after])); }
  await page.evaluate(() => { __qa.reset(9, 'market6', { noTips: true }); const s = __qa.st; s.shopOffers = [{ k: 'util', id: 'fire', r: 'eggbokki' }, { k: 'util', id: 'tongs' }, { k: 'util', id: 'stool' }]; s.bought = {}; __qa.reopen(); }); await sleep(450);
  const h0 = await page.evaluate(() => { const row = [...document.querySelectorAll('#modal .row')].find(r => r.textContent.includes('계란 떡볶이')); return row.querySelector('.h').textContent; });
  await tapEl(page, '#modal [data-buy="0"]'); await sleep(200); s4 = await st(page);
  const g1 = await page.evaluate(() => ({ t: document.querySelector('#modal [data-buy="0"]').textContent, h: [...document.querySelectorAll('#modal .row')].find(r => r.textContent.includes('계란 떡볶이')).querySelector('.h').textContent }));
  check(`R4-${tag}`, '물건은 한 번 눌러 무료로 고름("골랐어요"). 센 불을 고르면 같은 카드의 오늘 메뉴 ♥가 바로 두 배', g1.t.includes('골랐어요') && h0 === '♥3' && g1.h === '♥6' && (await page.evaluate(() => !!__qa.st.fire.eggbokki)), JSON.stringify([h0, g1]));
  await tapEl(page, '#modal [data-buy="1"]'); await sleep(200);
  const g2 = await page.evaluate(() => ({ b: Object.keys(__qa.st.bought).join(), fire: !!__qa.st.fire.eggbokki, tongs: __qa.st.tools.tongs, h: [...document.querySelectorAll('#modal .row')].find(r => r.textContent.includes('계란 떡볶이')).querySelector('.h').textContent }));
  check(`R4a-${tag}`, '다른 물건을 누르면 고른 것이 바뀐다(먼저 고른 센 불은 꺼지고 메뉴 ♥도 돌아감)', g2.b === '1' && !g2.fire && g2.h === '♥3', JSON.stringify(g2));
  { const pr = await page.evaluate(() => [...document.querySelectorAll('#modal .gd .pr')].map(e => ({ t: e.textContent.trim(), h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).fontSize) * 1.6 })));
    check(`R4b-${tag}`, '고르지 않은 물건의 단추는 짧은 "바꾸기"이고 한 줄로 보임', pr.some(p => p.t === '바꾸기') && pr.every(p => p.h <= p.lh + 8), JSON.stringify(pr.map(p => p.t + ':' + Math.round(p.h)))); }
  // the menu of every market card is exactly the recipe strip of that evening; 센 불 shows the doubled ♥
  const menus = []; for (const K of [2, 3, 4, 5, 6]) { await page.evaluate(k => { __qa.reset(9, 'market' + k, { noTips: true }); }, K); await sleep(250); menus.push(await page.evaluate(k => { const card = [...document.querySelectorAll('#modal .row b')].map(b => b.textContent); return { k, card, strip: __qa.chain(k - 1) }; }, K)); }
  { // washed-out basket chips on the evening cards; the one line only on the evening-2 card; the evening-3 card shows raw cells work
    const cards = []; for (const K of [2, 3, 4, 5, 6]) { await page.evaluate(k => { __qa.reset(9, 'market' + k, { noTips: true }); }, K); await sleep(250);
      cards.push(await page.evaluate(k => { const u = __qa.sim.usesOn(k - 1), chips = [...document.querySelectorAll('#addRow .ad')]; const ids = chips.map(c => ({ off: c.classList.contains('off'), id: (c.querySelector('.ic').style.backgroundImage || '') }));
        const st = __qa.st, inPool = st.ings.filter(x => st.pool[x] > 0); const wrong = inPool.filter((x, i) => !!chips[i] && chips[i].classList.contains('off') === !!u[x]).length;
        return { k, wrong, off: ids.filter(x => x.off).length, line: !!document.querySelector('#modal .dimline'), lineTxt: (document.querySelector('#modal .dimline') || {}).innerText || '', rule: (document.querySelector('#modal .newrule') || {}).innerText || '', rawIcons: document.querySelectorAll('#modal .newrule .formula').length }; }, K)); }
    const c2 = cards[0];
    check(`R2d-${tag}`, '둘째 밤 카드: 오늘 메뉴에 안 쓰는 재료 칩은 철판처럼 흐리고, 한 줄 "흐린 재료는 오늘 못 써요". 그 뒤 카드도 칩은 흐리되 그 줄은 없음', cards.every(c => c.wrong === 0) && c2.off > 0 && c2.line && c2.lineTxt.includes('흐린 재료는 오늘 못 써요') && cards.slice(1).every(c => !c.line) && cards.slice(1).some(c => c.off > 0), cards.map(c => `${c.k}:off${c.off}${c.line ? '+line' : ''}`).join(' '));
    const c3 = cards[1];
    check(`R2c-${tag}`, '셋째 밤 카드: 떡꼬치 + 고추장과 함께 떡 + 꼬치 + 고추장 그림, "재료끼리만 붙어 있어도 돼요"', c3.rawIcons === 2 && c3.rule.includes('재료끼리'), c3.rule.replace(/\s+/g, ' '));
    const c6 = cards[4];
    check(`R2p-${tag}`, '마지막 밤 카드: 포차 한상도 재료끼리 모두 붙어 있어도 된다고 함', c6.rule.includes('재료끼리'), c6.rule.replace(/\s+/g, ' '));
  }
  { // the evening-4 card says what each tool does; 새로 marks only what was not in the basket before
    await page.evaluate(() => __qa.reset(9, 'market4', { noTips: true })); await sleep(250);
    const t4 = await page.evaluate(() => [...document.querySelectorAll('#modal .tools3 > span')].map(e => ({ n: e.querySelector('b').textContent, d: (e.querySelector('small') || {}).textContent || '' })));
    check(`R2t-${tag}`, '넷째 밤 카드: 도구 셋마다 이름 아래 짧은 효과(바꾸기 2번 더, 세로줄 다시 담기 2번, 오늘 밤 한 요리 ♥ 두 배)', t4.length === 3 && t4.every(t => t.d.length > 3) && t4[0].d.includes('바꾸기') && t4[1].d.includes('다시 담기') && t4[2].d.includes('♥'), JSON.stringify(t4));
    const nw = []; for (const K of [2, 3, 4, 5, 6]) { await page.evaluate(k => __qa.reset(9, 'market' + k, { noTips: true }), K); await sleep(200);
      nw.push(await page.evaluate(k => { const st = __qa.st, add = __qa.sim.CFG.eve[k - 1].add, chips = [...document.querySelectorAll('#addRow .ad')], ids = st.ings.filter(x => st.pool[x] > 0);
        return { k, bad: ids.filter((x, i) => chips[i].classList.contains('new') !== (!!add[x] && st.pool[x] === add[x])).length, marked: ids.filter((x, i) => chips[i].classList.contains('new')), topped: ids.filter(x => add[x] && st.pool[x] > add[x]) }; }, K)); }
    check(`R2n-${tag}`, '"새로"는 바구니에 없던 재료에만(이미 있던 재료에 더 들어온 것은 표시 없음)', nw.every(n => n.bad === 0) && nw.some(n => n.topped.length > 0), nw.map(n => `${n.k}:${n.marked.join('/')}${n.topped.length ? ' (topped ' + n.topped.join('/') + ')' : ''}`).join(' '));
  }
  { // ingredient pick cards show every dish on tonight's strip the ingredient ends up in (chained too)
    const uses = await page.evaluate(() => { __qa.reset(9, 'tools', { noTips: true }); const st = __qa.st; st.phase = 'pick'; st.offers = [{ k: 'ing', id: 'tteok', n: 3 }, { k: 'ing', id: 'kkochi', n: 3 }, { k: 'ing', id: 'sauce', n: 3 }]; __qa.reopen();
      return [...document.querySelectorAll('#cards .uses')].map(e => e.dataset.rs); });
    const uses5 = await page.evaluate(() => { __qa.reset(9, 'market5', { noTips: true }); __qa.sim.leaveShop(__qa.st); const st = __qa.st; st.phase = 'pick'; st.offers = [{ k: 'ing', id: 'eomuk', n: 3 }, { k: 'ing', id: 'tteok', n: 3 }, { k: 'ing', id: 'kkochi', n: 3 }]; __qa.reopen();
      return { eve: st.eve, u: [...document.querySelectorAll('#cards .uses')].map(e => e.dataset.rs) }; });
    await page.evaluate(() => __qa.reset(9, 'tools', { noTips: true }));
    check(`P4-${tag}`, '재료 카드의 작은 요리 그림 = 그 재료가 들어가는 오늘 메뉴판 요리 모두(셋째 밤 떡·꼬치에 양념 떡꼬치, 다섯째 밤 어묵에 모둠꼬치)', uses.every(u => u.split(',').includes('yangnyeom')) && uses5.u[0].split(',').includes('modum'), JSON.stringify([uses, uses5]));
  }
  { // one name for the tool: 다시 담기 (button, card, shop, coach)
    await page.evaluate(() => { __qa.reset(9, 'market6', { noTips: true }); const s = __qa.st; s.shopOffers = [{ k: 'util', id: 'respin' }, { k: 'util', id: 'tongs' }, { k: 'util', id: 'warmer' }]; __qa.reopen(); }); await sleep(250);
    const nm = await page.evaluate(() => ({ btn: document.querySelector('#tRespin .tl').innerHTML.replace(/<br>/g, ' '), shop: document.querySelector('#modal [data-buy="0"]').innerText }));
    check(`N2-${tag}`, '"다시 담기" 한 이름: 버튼과 카드 설명 모두 "다시 담기"("다시 돌리기"나 "다시"만 쓰지 않음)', nm.btn === '다시 담기' && !/다시 돌리기/.test(nm.shop) && /다시 담기/.test(nm.shop), JSON.stringify(nm).replace(/\n/g, ' '));
  }
  check(`M1-${tag}`, '밤 준비 카드의 메뉴 = 그 밤 장사 화면 위 메뉴판(필요한 요리 모두, 같은 순서. 여섯째 밤엔 떡볶이 포함)', menus.every(m => JSON.stringify(m.card) === JSON.stringify(m.strip)) && menus[4].card.includes('떡볶이'), menus.map(m => m.k + ':' + m.card.join('/')).join(' '));
  await page.evaluate(() => { __qa.reset(9, 'market6', { noTips: true }); __qa.st.fire = { eggbokki: 1 }; __qa.reopen(); }); await sleep(250);
  const fr = await page.evaluate(() => { const row = [...document.querySelectorAll('#modal .row')].find(r => r.textContent.includes('계란 떡볶이')); const h = row && row.querySelector('.h'); return h ? { t: h.textContent, fire: h.classList.contains('fire') } : null; });
  check(`H1-${tag}`, '센 불을 가진 요리는 준비 카드 메뉴에도 두 배 ♥ (계란 떡볶이 ♥3 → ♥6, 주황)', !!fr && fr.t === '♥6' && fr.fire, JSON.stringify(fr));
  await page.evaluate(() => { __qa.reset(9, 'market6', { noTips: true }); }); await sleep(450); await tapEl(page, '#modal [data-buy="0"]'); await sleep(150); s4 = await st(page);
  const e0 = s4.eve; await tapEl(page, '#modal [data-act="start"]'); await idle(page); s4 = await st(page);
  check(`R5-${tag}`, '장사 시작 → 다음 밤, 손님이 앉음', s4.eve === e0 + 1 && s4.phase === 'ready' && s4.seats.some(Boolean), `eve ${s4.eve}`);
  await shot(page, `e2e-${tag}-09-next`);
  { await page.evaluate(() => __qa.reset(9, 'tools', { noTips: true })); await sleep(300);
    const cards = await page.evaluate(() => { const s = __qa.st; s.phase = 'pick'; s.offers = [{ k: 'util', id: 'tongs' }, { k: 'util', id: 'respin' }, { k: 'ing', id: s.ings[0], n: 3 }]; __qa.reopen(); return new Promise(r => setTimeout(() => r([...document.querySelectorAll('#sheet .card')].map(c => c.innerText.replace(/\s+/g, ' '))), 400)); });
    check(`U3c-${tag}`, '집게·다시 담기 카드에 "쓸 때까지 남아요", 재료 카드에 "내일도 써요" 같은 꼬리표 없음', cards.length === 3 && cards[0].includes('쓸 때까지 남아요') && cards[1].includes('쓸 때까지 남아요') && !cards.some(c => c.includes('내일')), cards.join(' | '));
    await page.evaluate(() => __qa.reset(9, 'tools', { noTips: true })); await sleep(300);
  }
  { // touching groups never share a colour (four or five groups side by side)
    await page.evaluate(() => { __qa.reset(9, 'late', { noTips: true }); const s = __qa.st; s.phase = 'tool'; s.swaps = 1; s.board = 'eomuk pa eomuk pa eomuk pa eomuk pa eomuk pa eomuk pa eomuk pa eomuk pa eomuk pa eomuk pa'.split(' ');
      s.seats = [{ id: 1, look: 1, order: 'eomuktang', pat: 3, max: 4 }, { id: 2, look: 2, order: 'eomuktang', pat: 3, max: 4 }, null, null]; __qa.sync(); }); await sleep(400);
    const mk = await page.evaluate(() => __qa.marks()), NB = (i, j) => (Math.abs(i - j) === 1 && Math.floor(i / 5) === Math.floor(j / 5)) || Math.abs(i - j) === 5;
    const cells = m => [...Array(20).keys()].filter(i => m & (1 << i)); let clash = 0, pairs = 0;
    for (let a = 0; a < mk.list.length; a++) for (let b = a + 1; b < mk.list.length; b++) { const A = cells(mk.list[a].mask), B = cells(mk.list[b].mask); if (A.some(i => B.some(j => NB(i, j)))) { pairs++; if (mk.list[a].colour === mk.list[b].colour) clash++; } }
    check(`G2-${tag}`, '붙어 있는 요리 묶음은 서로 다른 색 테두리(노랑·분홍·초록·보라)', mk.groups >= 4 && pairs >= 4 && clash === 0, `${mk.groups} groups, ${pairs} touching pairs, ${clash} same colour`);
    await shot(page, `e2e-${tag}-10-groups`);
  }
  { // ingredients tonight's menu cannot use are washed out (recognisable); nothing that feeds a dish on the strip is
    await page.evaluate(() => { __qa.reset(9, 'tools', { noTips: true }); const s = __qa.st; s.phase = 'tool'; s.swaps = 1; s.board = 'banjuk pat eomuk pa tteok banjuk pat eomuk pa sauce banjuk pat eomuk pa tteok banjuk pat eomuk pa sauce'.split(' '); __qa.sync(); }); await sleep(400);
    const d = await page.evaluate(() => { const u = __qa.sim.usesOn(__qa.st.eve); return __qa.drawn().map((x, i) => x && { s: x.s, off: !!x.off, use: !!u[x.s], a: x.a }); });
    const wrong = d.filter(x => x && x.off === x.use);
    check(`D1-${tag}`, '오늘 메뉴가 못 쓰는 재료(셋째 밤의 반죽·팥)는 흐리게 덮이고, 메뉴판 요리에 드는 재료는 그대로(불투명도는 그대로라 알아볼 수 있음)', wrong.length === 0 && d.some(x => x && x.off) && d.every(x => !x || x.a === 1), `${wrong.length} wrong; off ${[...new Set(d.filter(x => x && x.off).map(x => x.s))]}`);
    await shot(page, `e2e-${tag}-10b-dim`);
    { // tapping a washed-out tile while swaps are left: it is picked up for a swap and says why it is washed out
      const di = d.findIndex(x => x && x.off); { const u0 = await ui(page); if (u0.mode === 'respin') await tapEl(page, '.tool[data-t="respin"]'); if (u0.sel >= 0) { await tapCell(page, u0.sel); await sleep(400); } }   // drop a re-roll mode or selection left over from the steps above
      const pre9 = await page.evaluate(() => { const u = __qa.ui(); return JSON.stringify({ busy: u.busy, sel: u.sel, modal: u.modal, sheet: u.sheet, mode: u.mode, ph: __qa.st.phase, sl: __qa.sim.swapsLeft(__qa.st), coach: u.coach, tip: u.tip }); });
      await tapCell(page, di); const u9 = await ui(page);
      const nb = [di + 1, di - 1, di + 5, di - 5].find(j => j >= 0 && j < 20 && (Math.abs(j - di) === 5 || Math.floor(j / 5) === Math.floor(di / 5))), b9 = (await st(page)).board.slice();
      await tapCell(page, nb); const tipAfter = (await ui(page)).tip; await idle(page); const b9b = (await st(page)).board;
      check(`D3-${tag}`, '흐린 재료 말풍선은 다음 칸을 누르는 순간 사라짐(바꾼 결과를 가리지 않음)', !!u9.tip && tipAfter === null, `after the next tap: ${tipAfter}`);
      { // after three different washed-out ingredients the reason no longer rides along a swap pick (an info tap still tells it)
        await page.evaluate(() => __qa.tips({ dim_x1: 1, dim_x2: 1, dim_x3: 1 })); const bd = (await st(page)).board, ui0 = await page.evaluate(() => __qa.sim.usesOn(__qa.st.eve)), recs = await page.evaluate(() => Object.keys(__qa.sim.CFG.rec));
        await page.evaluate(() => { __qa.st.swaps = 1; __qa.sync(); }); await sleep(150);
        const dj = bd.findIndex(x => x && !ui0[x] && !recs.includes(x)); await tapCell(page, dj); const uq = await ui(page); await tapCell(page, dj); await sleep(150);
        await page.evaluate(() => __qa.tips({ dim_x1: null, dim_x2: null, dim_x3: null }));
        check(`D4-${tag}`, '흐린 재료 이유는 서로 다른 재료 셋을 본 뒤로는 바꾸기 고르기 때 다시 뜨지 않음', uq.sel === dj && uq.tip === null, `sel ${uq.sel}, tip ${uq.tip}`);
      }
      check(`D2-${tag}`, '흐린 재료를 누르면 "오늘 메뉴에 안 써요"가 뜨고, 그 칸은 그대로 바꾸기에 쓸 수 있음', u9.sel === di && !!u9.tip && u9.tip.includes('오늘 메뉴에 안 써요') && b9b[di] === b9[nb] && b9b[nb] === b9[di], `sel ${u9.sel}, tip "${u9.tip}", cell ${di}->${nb}, before ${pre9}`);
    }
    { // a kept dish a waiting customer wants: a tap says it goes out with 요리!, and the first time it says so by itself
      await page.evaluate(() => { __qa.reset(9, 'tools', { noTips: false }); __qa.tips({ keptGo: null, waitBar: 1, swap: 1, tongs: 1, respin: 1 }); const s = __qa.st; s.phase = 'tool'; s.swaps = 1; s.board[7] = s.seats.find(Boolean).order; __qa.sync(); __qa.idleNow(); }); await sleep(300);
      const auto = (await ui(page)).tip; await page.evaluate(() => __qa.idleNow()); await sleep(100);
      const again = await page.evaluate(() => __qa.tips().keptGo);
      await page.evaluate(() => { const s = __qa.st; s.swaps = 0; s.tools.tongs = 0; s.undo = []; __qa.sync(); }); await sleep(200); await tapCell(page, 7); const tapTip = (await ui(page)).tip;
      check(`K3-${tag}`, '손님이 기다리는 요리가 철판에 남아 있으면 처음 한 번은 저절로, 그 뒤엔 누르면 "요리!를 누르면 함께 나가요"', !!auto && auto.includes('요리!를 누르면 함께 나가요') && again === 1 && !!tapTip && tapTip.includes('함께 나가요'), `auto "${auto}", tap "${tapTip}"`);
      await shot(page, `e2e-${tag}-10c-kept-go`);
    }
    { // B-18: the line only when 요리! would really serve the kept dish as itself (not cook it into a bigger dish)
      const caseOf = async (pre, kept, orders, other) => page.evaluate(([pre, kept, orders, other]) => {
        __qa.reset(9, pre, { noTips: false }); __qa.tips({ keptGo: null, waitBar: 1, swap: 1, tongs: 1, respin: 1 }); const s = __qa.st;
        s.phase = 'tool'; s.swaps = 0; s.tools.tongs = 0; s.tools.respin = 0; s.undo = [];
        s.board = s.board.map((x, i) => (i % 2 ? 'banjuk' : 'pat')); s.board[7] = kept[0]; s.board[8] = kept[1];
        s.seats = orders.map((o, i) => ({ id: 950 + i, look: i, order: o, pat: 3, max: 4 })); __qa.sync(); __qa.idleNow();
        return { auto: __qa.ui().tip, used: !!__qa.tips().keptGo };
      }, [pre, kept, orders, other]);
      const a6 = await caseOf('late', ['eggbokki', 'eomuktang'], ['eggbokki', 'pocha']); await sleep(100); await tapCell(page, 7); const t6 = (await ui(page)).tip;
      const a3 = await caseOf('tools', ['tteokbar', 'sauce'], ['tteokbar', 'yangnyeom']); await sleep(100); await tapCell(page, 7); const t3 = (await ui(page)).tip;
      const ok = await caseOf('tools', ['tteokbar', 'pat'], ['tteokbar', 'eomuktang']);
      check(`K4-${tag}`, '남은 요리가 더 큰 요리(포차 한상, 양념 떡꼬치)로 들어가면 "함께 나가요"가 저절로도 탭에도 안 뜨고 한 번짜리 안내도 남음. 그대로 나가는 경우엔 뜸', !a6.auto && !a6.used && !(t6 || '').includes('함께 나가요') && !a3.auto && !a3.used && !(t3 || '').includes('함께 나가요') && (ok.auto || '').includes('함께 나가요') && ok.used, JSON.stringify({ a6, t6, a3, t3, ok }));
    }
    { // the first time a waiting bar drops, one line says what it means (under the faces, over no order)
      await page.evaluate(() => { __qa.reset(9, 'tools', { noTips: false }); __qa.tips({ waitBar: null, keptGo: 1 }); const s = __qa.st; s.phase = 'tool'; s.swaps = 0; s.board = 'banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat'.split(' '); __qa.sync(); });
      await sleep(200); await tapEl(page, '#bSpin'); let seen = null, rects = null;
      for (let k = 0; k < 120 && !seen; k++) { const r = await page.evaluate(() => __qa.popRects()); const w = r.find(p => p.text.includes('줄이 다 줄면')); if (w) { seen = w; rects = await page.evaluate(() => __qa.ui().seats.filter(Boolean).map(s => s.bub)); } await sleep(25); }
      const ov = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      check(`W2-${tag}`, '줄이 처음 줄면 "줄이 다 줄면 손님이 떠나요 · ♥-1" 한 줄, 주문 말풍선은 가리지 않음', !!seen && rects.every(b => !ov(seen, b)), seen ? `${Math.round(seen.x)},${Math.round(seen.y)} ${Math.round(seen.w)}x${seen.h}` : 'none');
      await idle(page);
    }
    { // two quick swaps: the second pair tapped while the first swap still moves still swaps (R-06)
      await page.evaluate(() => { __qa.reset(9, 'tools', { noTips: true }); const s = __qa.st; s.phase = 'tool'; s.swaps = 1; s.tools.tongs = 2; s.board = 'banjuk pat eomuk pa tteok sauce kkochi egg pa tteok banjuk pat eomuk pa tteok sauce kkochi egg pa tteok'.split(' '); __qa.sync(); }); await sleep(300);
      const b0 = (await st(page)).board.slice(); await tapCell(page, 0); await tapCell(page, 1); const busy1 = (await ui(page)).busy; await tapCell(page, 10); await tapCell(page, 11); await idle(page);
      const b1 = (await st(page)).board, exp = b0.slice(); [exp[0], exp[1]] = [exp[1], exp[0]]; [exp[10], exp[11]] = [exp[11], exp[10]];
      check(`U2r-${tag}`, '바꾸는 움직임 중에 다음 두 칸을 눌러도 바뀜(두 번째 바꾸기가 사라지지 않음)', busy1 && b1.join() === exp.join(), `busy ${busy1}, ${b1.slice(0, 2)} ${b1.slice(10, 12)}`);
    }
    // a cook that makes nothing says so in one line
    await page.evaluate(() => { const s = __qa.st; s.board = 'banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat'.split(' '); s.swaps = 0; __qa.sync(); }); await sleep(200);
    await tapEl(page, '#bSpin'); const say = await until(page, () => __qa.pops().find(t => t.includes('만든 요리가 없어요')), 4000); await idle(page);
    check(`E1-${tag}`, '아무것도 못 만든 판은 "이번 판은 만든 요리가 없어요" 한 줄', !!say, String(say));
    // the evening's last cook: nobody is shown "마지막 ♥-1" (there is no spin left in which it could happen)
    await page.evaluate(() => { __qa.reset(9, 'tools', { noTips: true }); const s = __qa.st; s.phase = 'tool'; s.swaps = 0; s.spinsLeft = 1; s.board = new Array(20).fill('banjuk');
      s.seats = [{ id: 1, look: 1, order: 'yangnyeom', pat: 2, max: 4 }, { id: 2, look: 2, order: 'eomuktang', pat: 3, max: 4 }, null, null]; __qa.sync(); }); await sleep(300);
    await tapEl(page, '#bSpin'); let lastSeen = 0; for (let k = 0; k < 120 && !(await page.evaluate(() => __qa.ui().modal === 'result')); k++) { const u = await ui(page); lastSeen += u.seats.filter(x => x && x.last).length; if ((await page.evaluate(() => __qa.pops())).some(t => t.includes('못 받으면 떠나요'))) lastSeen += 100; await sleep(40); }
    check(`L2-${tag}`, '밤의 마지막 판 뒤에는 남은 손님에게 "마지막 ♥-1"이 뜨지 않는다', lastSeen === 0, `last marks ${lastSeen}`);
    await page.evaluate(() => { __qa.reset(9, 'tools', { noTips: true }); }); await sleep(300);
  }
  // ---- book, basket ----
  await tapEl(page, '#bBook'); await sleep(250); u = await ui(page);
  const nb = await page.evaluate(() => document.querySelectorAll('#modal .row').length);
  check(`B1-${tag}`, '레시피 수첩: 11가지 (모르는 요리는 잠김)', u.modal === 'book' && nb === 11, `${nb} rows, modal ${u.modal}`);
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
  const lampEnd = await page.evaluate(() => { __qa.st.phase = 'won'; __qa.st.lamps = 2; __qa.reopen(); return document.getElementById('mbody').innerText; });
  await page.evaluate(() => __qa.reset(9, 'result', { noTips: true })); await page.evaluate(() => { const s = __qa.st; s.lamps = 2; Object.assign(s.result, { pass: false, lamps: 2, out: false, heart: 10, target: 18 }); __qa.reopen(); }); await sleep(200);
  const lampFail = await page.evaluate(() => document.getElementById('mbody').innerText);
  check(`L1-${tag}`, '등불: 실패 카드에 "남은 등불 n개 · 다 꺼지면 장사 끝", 끝 화면에 "남은 등불 n개 = ★★"', /남은 등불 2개/.test(lampFail) && /다 꺼지면/.test(lampFail) && /남은 등불 2개 = ★★☆/.test(lampEnd), lampFail.replace(/\s+/g, ' ').slice(-50) + ' / ' + (lampEnd.match(/남은 등불[^\n]*/) || [''])[0]);
  await page.evaluate(() => __qa.reset(9, 'end', { noTips: true })); await sleep(300);
  await tapEl(page, '#modal [data-act="again"]'); await sleep(300); u = await ui(page); s = await st(page);
  check(`E2-${tag}`, '다시 하기 → 새 판 첫 밤 카드', u.modal === 'intro' && s.eve === 0 && s.spinNo === 0);
  // ---- latency of every touched control ----
  const all = (await page.evaluate(() => __qa.feel())).filter(x => x.frame);
  const slow = all.filter(x => x.lat >= 100 || x.frameLat >= 100);
  check(`F2-${tag}`, '모든 터치 반응 100ms 안', slow.length === 0 && fe.every(feelOK), `${all.length} touches, max lat ${Math.max(...all.map(x => x.lat)).toFixed(1)} ms, max frame ${Math.max(...all.map(x => x.frameLat)).toFixed(0)} ms`);
  const vib = await page.evaluate(() => window.__vib.length);
  check(`F3-${tag}`, '진동 호출 (지원 기기)', vib > 5, `${vib} calls`);
  { // B-17: the title after a finished run (and after a reload) shows no run's HUD or lamps
    await page.evaluate(() => __qa.reset(9, 'end', { noTips: true })); await sleep(300); await tapEl(page, '#modal [data-act="title"]'); await sleep(300);
    const hb = () => page.evaluate(() => ({ title: __qa.ui().title, blank: document.getElementById('hud').classList.contains('blank'), vis: [...document.querySelectorAll('#hud .pan > *')].map(e => getComputedStyle(e).visibility) }));
    const h1 = await hb(); await page.reload(); await sleep(800); const h2 = await hb();
    check(`T1e-${tag}`, '끝난 판 뒤 처음 화면(새로고침 뒤에도)에는 HUD·등불이 비어 있음', [h1, h2].every(h => h.title && h.blank && h.vis.every(v => v === 'hidden')), JSON.stringify([h1, h2]));
    await shot(page, `e2e-${tag}-11b-title-after-end`);
  }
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
  // a save from the previous rule order (run format v2): the run is dropped safely, the recipe book and records stay, a new run starts
  { const old = JSON.stringify({ v: 1, sound: true, best: 4, bestStars: 0, runs: 3, wins: 0, book: { eomukbar: 1, tteokbokki: 1 }, tips: { swap: 1, cook: 1 }, run: { v: 2, phase: 'tool', eve: 2, board: new Array(20).fill('eomuk'), seats: [], pool: {} } });
    const o = await H.open({ browser, init: `if (!sessionStorage.getItem('seeded')) { localStorage.setItem('night-market', ${JSON.stringify(old)}); sessionStorage.setItem('seeded', '1'); }` });
    const t = await o.page.evaluate(() => ({ cont: !document.getElementById('bContinue').classList.contains('hidden'), meta: document.getElementById('tMeta').textContent, sv: __qa.save() }));
    await tapEl(o.page, '#bNew'); await sleep(250); const m = (await ui(o.page)).modal;
    await tapEl(o.page, '#modal [data-act="open"]'); await idle(o.page); const u2 = await ui(o.page);
    check('N3', '이전 규칙의 저장(판 형식 v2): 이어서 하기 없이 새 판, 수첩·기록은 남고 첫 안내는 다시', !t.cont && t.sv.run === null && t.sv.book.tteokbokki === 1 && t.sv.best === 4 && m === 'intro' && !!u2.coach && o.errors.length === 0, `continue ${t.cont}, ${t.meta}, coach "${u2.coach}", errors ${o.errors.length}`);
    await o.context.close(); }
  // the boot guard shows an error screen instead of a blank page when the script fails
  const bad = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8').replace('buildSprites();\ndocument', 'buildSprites(); undefinedFn();\ndocument');
  const o = await H.open({ browser, html: bad, noWait: true }); await sleep(800);
  const errInfo = await o.page.evaluate(() => ({ on: !document.getElementById('err').classList.contains('hidden'), text: document.getElementById('err').innerText, open: document.getElementById('errMore').open }));
  check('N2', '스크립트 오류 시 빈 화면 대신 쉬운 안내와 다시 불러오기 (개발 메시지는 "자세히" 안에 접힘)', errInfo.on && !/TypeError|undefined|is not/.test(errInfo.text) && !errInfo.open, errInfo.text.replace(/\s+/g, ' ').slice(0, 80));
  await o.context.close();
  await browser.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
