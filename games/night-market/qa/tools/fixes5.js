// QA (59b58bc): the ux-5 fixes one by one, by real CDP touch, at one size (argv). Boards are set up through __qa.st + sync(),
// everything after that is touch: preview, 요리!, swap, ↶, 다시 담기, the last-evening card.
// Usage: LIBS=... node fixes5.js <w> <h> <dir>
const H = require('../../src/test/harness');
const fs = require('fs'), path = require('path');
const [W, Hh, DIR] = [+process.argv[2] || 390, +process.argv[3] || 844, process.argv[4] || '/tmp/qa5f'];
fs.mkdirSync(DIR, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const res = []; const ok = (c, name, d) => { res.push({ ok: !!c, name, d }); console.log(`${c ? 'PASS' : 'FAIL'} [${W}x${Hh}] ${name}${d ? ' — ' + (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); };
(async () => {
  const browser = await H.launch();
  const fresh = async () => { const o = await H.open({ browser, viewport: { width: W, height: Hh } }); return o; };
  let { page, errors, context } = await fresh();
  const shot = n => page.screenshot({ path: path.join(DIR, `${W}x${Hh}-${n}.png`) });
  const tap = (x, y) => H.tap(page, x, y, 30);
  const ui = () => page.evaluate(() => __qa.ui());
  const idle = async () => { for (let k = 0; k < 800; k++) { if (await page.evaluate(() => __qa.idle())) return; await sleep(15); } };
  const tapSel = async s => { const r = await page.evaluate(s => { const e = document.querySelector(s); if (!e || e.offsetParent === null) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, s); if (r) await tap(r.x, r.y); return r; };
  // a tool-phase board on a preset evening, with given customers
  const setup = async (pre, seed, board, orders, extra) => page.evaluate(([pre, seed, board, orders, extra]) => {
    __qa.reset(seed, pre, { noTips: true }); const st = __qa.st, S = __qa.sim;
    if (st.phase === 'ready') { /* fill directly */ }
    st.board = board.slice(); st.phase = 'tool'; st.swaps = 1; st.undo = [];
    const proto = st.seats.find(Boolean) || { id: 1, order: 'eomukbar', pat: 4, max: 4 };
    st.seats = orders.map((o, i) => o && Object.assign({}, proto, { id: 900 + i, order: o.r, pat: o.pat || 3, max: o.max || 4 }));
    Object.assign(st, extra || {}); __qa.sync(); return { eve: st.eve, phase: st.phase };
  }, [pre, seed, board, orders, extra]);
  const fill = (n, map, filler) => { const b = []; for (let i = 0; i < 20; i++) b.push(map[i] || filler[i % filler.length]); return b; };
  const cookAndWatch = async (shotName, every) => {   // tap 요리! and sample pops / warm line / screenshots during the playback
    const u = await ui(); const pops = new Set(); let warmDuring = []; let k = 0;
    await tap(u.spin.cx, u.spin.cy);
    for (let t = 0; t < 600; t++) { const s = await page.evaluate(() => ({ idle: __qa.idle(), pops: __qa.pops(), warm: __qa.ui().warmText, vis: getComputedStyle(document.getElementById('warmLbl')).visibility, banner: __qa.ui().banner }));
      s.pops.forEach(p => pops.add(p)); if (s.banner) pops.add('BANNER ' + s.banner.replace(/\s+/g, ' ')); if (!s.idle && /남은 요리/.test(s.warm) && s.vis !== 'hidden') warmDuring.push(s.warm);
      if (shotName && every && t % every === 0 && k < 6) { await shot(`${shotName}-${k++}`); }
      if (s.idle && t > 3) break; await sleep(20); }
    return { pops: [...pops], warmDuring };
  };
  // ---------- 1. four connected ingredients joined only through the egg → 계란 떡볶이 (last evening preset: eggbokki on the menu)
  {
    const b = fill(20, { 2: 'tteok', 6: 'eomuk', 7: 'egg', 8: 'sauce' }, ['pat', 'banjuk', 'honey']);
    const s = await setup('late', 7, b, [{ r: 'eggbokki' }, { r: 'eomuktang' }]);
    await sleep(300); const m = await page.evaluate(() => __qa.marks()); await shot('chain-eggbokki-preview');
    ok(m.list.length === 1 && m.list[0].r === 'eggbokki' && m.list[0].mask === ((1 << 2) | (1 << 6) | (1 << 7) | (1 << 8)), 'loose 4 cells (떡·어묵·고추장 only touching through 계란) preview = 계란 떡볶이 on those 4 cells', { eve: s.eve, list: m.list });
    const h0 = await page.evaluate(() => __qa.st.heart); const w = await cookAndWatch('chain-eggbokki-cook', 12);
    const h1 = await page.evaluate(() => ({ heart: __qa.st.heart, made: __qa.st.made }));
    ok(h1.heart - h0 === 3, '요리! serves 계란 떡볶이 (♥+3)', { dh: h1.heart - h0, pops: w.pops });
  }
  // yangnyeom: 떡 and 꼬치 touch only through 고추장 (evening 3 via the "tools" preset)
  {
    const b = fill(20, { 1: 'tteok', 6: 'sauce', 11: 'kkochi' }, ['pat', 'banjuk', 'egg']);
    const s = await setup('tools', 7, b, [{ r: 'yangnyeom' }, { r: 'eomuktang' }]);
    await sleep(300); const m = await page.evaluate(() => __qa.marks()); await shot('chain-yangnyeom-preview');
    ok(m.list.length === 1 && m.list[0].r === 'yangnyeom', 'loose 3 cells (떡-고추장-꼬치 in a line) preview = 양념 떡꼬치', { eve: s.eve, list: m.list });
    const h0 = await page.evaluate(() => __qa.st.heart); await cookAndWatch(); const h1 = await page.evaluate(() => __qa.st.heart);
    ok(h1 - h0 === 2, '요리! serves 양념 떡꼬치 (♥+2)', h1 - h0);
  }
  // pocha on six loose cells
  {
    const b = fill(20, { 1: 'tteok', 5: 'eomuk', 6: 'egg', 7: 'sauce', 11: 'eomuk', 12: 'pa' }, ['pat', 'banjuk', 'honey']);
    await setup('late', 9, b, [{ r: 'pocha' }]); await sleep(300); const m = await page.evaluate(() => __qa.marks()); await shot('chain-pocha-preview');
    ok(m.list.length === 1 && m.list[0].r === 'pocha', 'six connected cells (계란 in the middle) preview = 포차 한상', m.list);
    const h0 = await page.evaluate(() => __qa.st.heart); const w = await cookAndWatch(); const h1 = await page.evaluate(() => __qa.st.heart);
    ok(h1 - h0 === 5, '요리! serves 포차 한상 (♥+5)', { dh: h1 - h0, pops: w.pops.slice(0, 6) });
  }
  // ---------- 2. dimmed cells (evening 6: 반죽·팥·꿀·꼬치 unused) and their tip; usable ingredients never dimmed
  {
    const b = fill(20, { 0: 'tteok', 1: 'eomuk', 2: 'sauce', 3: 'egg', 4: 'pa' }, ['banjuk', 'pat', 'honey', 'kkochi']);
    await setup('late', 11, b, [{ r: 'eomuktang' }]); await sleep(300);
    const d = await page.evaluate(() => __qa.drawn().map(x => x && { s: x.s, off: x.off })); await shot('dim-eve6');
    const use = await page.evaluate(() => __qa.sim.usesOn(__qa.st.eve));
    ok(d.every((x, i) => !x || !!x.off === !use[x.s]), 'drawn dim flag = ingredient not used by tonight\'s strip (evening 6)', d.map(x => x && (x.s + (x.off ? '*' : ''))).join(' '));
    const u = await ui(); await tap(u.cells[7].cx, u.cells[7].cy); await sleep(200); const t1 = (await ui()).tip; await shot('dim-tip');
    await tap(u.cells[7].cx, u.cells[7].cy); await sleep(150);
    await tap(u.cells[0].cx, u.cells[0].cy); await sleep(200); const t2 = (await ui()).tip;
    ok(/오늘 메뉴에 안 써요/.test(t1 || '') && !/오늘 메뉴에 안 써요/.test(t2 || ''), 'tapping a dimmed cell says "오늘 메뉴에 안 써요"; a used one does not', { t1, t2 });
    // with no swap left the same tap shows the tip
    await page.evaluate(() => { __qa.st.swaps = 0; __qa.st.tools.tongs = 0; __qa.st.undo = []; __qa.sync(); }); await sleep(200);
    await tap(u.cells[9].cx, u.cells[9].cy); await sleep(200); const t3 = (await ui()).tip; await shot('dim-tip-noswap');
    ok(/오늘 메뉴에 안 써요/.test(t3 || ''), 'with no swap left, tapping a dimmed cell says "오늘 메뉴에 안 써요"', t3);
    // a tap on a dimmed cell in the tool phase also selects it for a swap? (selection is shown) — record
    const sel = (await ui()).sel; ok(true, 'selection after tapping a used cell (info)', String(sel));
  }
  // ---------- 3. empty cook
  {
    const b = fill(20, {}, ['banjuk', 'pat', 'honey', 'kkochi']);
    await setup('late', 13, b, [{ r: 'eomuktang' }, { r: 'pocha' }]); await sleep(200);
    const w = await cookAndWatch('empty-cook', 8);
    ok(w.pops.some(p => /이번 판은 만든 요리가 없어요/.test(p)), 'a cook that makes and serves nothing says "이번 판은 만든 요리가 없어요"', w.pops);
  }
  // ---------- 4. leftovers: three dishes nobody ordered → two stay, "남은 요리 k/2" matches the board, hidden during the cook
  {
    const b = fill(20, { 0: 'eomuk', 1: 'pa', 3: 'eomuk', 4: 'pa', 10: 'eomuk', 15: 'pa', 12: 'tteok', 13: 'eomuk', 14: 'sauce' }, ['banjuk', 'pat', 'honey', 'kkochi']);
    await setup('late', 15, b, [{ r: 'pocha', pat: 3 }], { seen: Object.assign({}, { keep: 1, serve: 1, sell_cap: 1 }) });
    await page.evaluate(() => { __qa.st.seen = Object.assign(__qa.st.seen || {}, { keep: 1, serve: 1, sell_cap: 1, leave: 1, last: 1 }); __qa.sync(); });
    await sleep(200); const w = await cookAndWatch('leftover-cook', 10); await sleep(300);
    const s = await page.evaluate(() => ({ warm: __qa.ui().warmText, vis: getComputedStyle(document.getElementById('warmLbl')).visibility, board: __qa.st.board, dishes: __qa.st.board.filter(x => x && __qa.sim.CFG.rec[x]).length, drawnDishes: __qa.drawn().filter(x => x && __qa.sim.CFG.rec[x.s]).length, phase: __qa.st.phase }));
    await shot('leftover-after');
    ok(w.warmDuring.length === 0, '"남은 요리" hidden while the cook plays', w.warmDuring.slice(0, 3));
    ok(new RegExp(`남은 요리 ${s.dishes}/2`).test(s.warm) && s.dishes === s.drawnDishes, `after the cook "남은 요리 k/2" = dishes on the board`, { warm: s.warm, dishes: s.dishes, drawn: s.drawnDishes, phase: s.phase });
    ok(w.pops.some(p => /2개까지만 남아요/.test(p)), 'overflow cleared with "2개까지만 남아요"', w.pops);
    // and in the pick sheet, are the kept dishes still visible above the sheet?
    const geo = await page.evaluate(() => { const u = __qa.ui(); const kept = []; for (let i = 0; i < 20; i++) if (__qa.st.board[i]) kept.push(u.cells[i]); return { sheetTop: u.sheet ? u.sheetRect.y : null, kept: kept.map(c => ({ y: c.y, h: c.h })) }; });
    ok(!geo.sheetTop || geo.kept.every(c => c.y + c.h <= geo.sheetTop + 1), 'kept dishes are not under the pick sheet', geo);
    await sleep(500); await shot('leftover-pick-sheet');
  }
  // ---------- 5. "마지막 ♥-1": a customer with 1 spin of patience and spins to come; none after the evening's last cook
  {
    const b = fill(20, { 0: 'eomuk', 1: 'pa' }, ['banjuk', 'pat', 'honey', 'kkochi']);
    await setup('late', 17, b, [{ r: 'pocha', pat: 1 }, { r: 'eomuktang', pat: 2 }, { r: 'eggbokki', pat: 2 }], { spinsLeft: 3 });
    await page.evaluate(() => { __qa.st.seen = Object.assign(__qa.st.seen || {}, { keep: 1, serve: 1, leave: 1, last: 1 }); __qa.sync(); });
    await sleep(300); let u = await ui(); await shot('last-flag-before');
    ok(u.seats.filter(Boolean).map(s => s.last).join() === 'true,false,false', '"마지막 ♥-1" on the customer with 1 spin left only', u.seats.map(s => s && s.last));
    const w = await cookAndWatch('leave', 6); u = await ui();
    ok(w.pops.some(p => /떠났어요/.test(p) || /-1/.test(p)), 'the customer leaves with a message', w.pops);
    const pats = await page.evaluate(() => __qa.st.seats.map(c => c && c.pat));
    ok(u.seats.every((s, i) => !s || s.last === (pats[i] <= 1)), 'after the cook: flagged exactly the customers with 1 spin of patience left (spins still to come)', { flags: u.seats.map(s => s && s.last), pats });
    // the evening's last spin: the same customers, spinsLeft 1 → after the cook nobody is flagged (result card)
    const b2 = fill(20, {}, ['banjuk', 'pat', 'honey', 'kkochi']);
    await setup('late', 19, b2, [{ r: 'pocha', pat: 2 }, { r: 'eomuktang', pat: 2 }], { spinsLeft: 1 });
    await sleep(200); await cookAndWatch(); await sleep(600); u = await ui();
    const st = await page.evaluate(() => ({ phase: __qa.st.phase, seats: __qa.st.seats.map(c => c && c.pat) }));
    await shot('last-spin-result');
    ok(u.seats.filter(Boolean).every(s => !s.last), 'after the evening\'s last cook no "마지막 ♥-1" (patience 1 left but no spin to come)', { seats: u.seats.map(s => s && s.last), st });
    // the goal-reaching cook: customers at patience 2 → 1 are not flagged either
    await setup('late', 21, fill(20, { 0: 'eomuk', 1: 'pa' }, ['banjuk', 'pat', 'honey', 'kkochi']), [{ r: 'eomuktang', pat: 3 }, { r: 'pocha', pat: 2 }], { spinsLeft: 5 });
    await page.evaluate(() => { const st = __qa.st; st.heart = __qa.sim.CFG.eve[st.eve].target - 1; __qa.sync(); });
    const w2 = await cookAndWatch('goal', 10); await sleep(400); u = await ui();
    const r = await page.evaluate(() => ({ phase: __qa.st.phase, spinsLeft: __qa.st.spinsLeft, result: __qa.st.result, hud: __qa.ui().hudText, body: document.getElementById('mbody').innerText.replace(/\s+/g, ' ') }));
    await shot('goal-result');
    ok(w2.pops.some(p => /BANNER.*목표 달성/.test(p)), 'goal banner "목표 달성! ♥ n / 목표" plays', w2.pops.filter(p => /BANNER/.test(p)));
    ok(r.phase === 'result' && r.result.auto && r.spinsLeft === 4 && /남은 판 ?4/.test(r.hud), 'the evening ends at the goal; 남은 판 shows 4 (not 0)', { phase: r.phase, spinsLeft: r.spinsLeft, hud: r.hud });
    ok(/목표 달성! 여섯 밤 장사를 모두 마쳤어요/.test(r.body), 'last-evening result card text', r.body.slice(0, 160));
    ok(u.seats.filter(Boolean).every(s => !s.last), 'no "마지막 ♥-1" after the goal-reaching cook', u.seats.map(s => s && s.last));
  }
  // ---------- 6. undo chip, 다시 담기 makes it go with a message, 요리! makes it go
  {
    await page.evaluate(() => { __qa.reset(23, 'tools', { noTips: true }); });
    await sleep(300); let u = await ui(); await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(200);
    const st = await page.evaluate(() => ({ phase: __qa.st.phase, board: __qa.st.board.slice(), swaps: __qa.sim.swapsLeft(__qa.st), tools: Object.assign({}, __qa.st.tools) }));
    let p = null; for (let i = 0; i < 19 && !p; i++) if (i % 5 < 4 && st.board[i] !== st.board[i + 1]) p = [i, i + 1];
    u = await ui(); await tap(u.cells[p[0]].cx, u.cells[p[0]].cy); await sleep(150); await tap(u.cells[p[1]].cx, u.cells[p[1]].cy); await idle(); await sleep(150);
    const chip = await page.evaluate(() => __qa.undoChip()); const sw1 = await page.evaluate(() => __qa.sim.swapsLeft(__qa.st)); await shot('undo-chip');
    ok(!!chip && sw1 === st.swaps - 1, 'after a swap the ↶ chip shows and one swap is spent', { chip, before: st.swaps, after: sw1 });
    if (chip) { await tap(chip.x, chip.y); await idle(); await sleep(150); }
    const s2 = await page.evaluate(() => ({ board: __qa.st.board.slice(), swaps: __qa.sim.swapsLeft(__qa.st), chip: __qa.undoChip() }));
    ok(s2.board.join() === st.board.join() && s2.swaps === st.swaps && !s2.chip, '↶ restores the board and the swap, chip gone', { swaps: s2.swaps });
    // swap again, then 다시 담기: chip fades on 다시, goes with a message when a column is re-rolled
    await tap(u.cells[p[0]].cx, u.cells[p[0]].cy); await sleep(150); await tap(u.cells[p[1]].cx, u.cells[p[1]].cy); await idle(); await sleep(150);
    await tapSel('.tool[data-t="respin"]'); await sleep(250); await shot('undo-chip-respin-mode');
    const col = (p[0] + 2) % 5; u = await ui(); const pops = new Set();
    await tap(u.cells[10 + col].cx, u.cells[10 + col].cy); for (let k = 0; k < 120; k++) { (await page.evaluate(() => __qa.pops())).forEach(x => pops.add(x)); if (k === 8) await shot('undo-gone-msg'); await sleep(20); }
    const s3 = await page.evaluate(() => ({ chip: __qa.undoChip(), undo: (__qa.st.undo || []).length }));
    ok(!s3.chip && [...pops].some(x => /다시 담기를 써서 되돌리기는 사라졌어요/.test(x)), 're-rolling a column removes ↶ with "다시 담기를 써서 되돌리기는 사라졌어요"', { pops: [...pops], s3 });
    // 요리! after a swap: no undo afterwards
    await idle(); const st4 = await page.evaluate(() => ({ phase: __qa.st.phase, swaps: __qa.sim.swapsLeft(__qa.st), board: __qa.st.board.slice() }));
    if (st4.phase === 'tool' && st4.swaps > 0) { let q = null; for (let i = 0; i < 19 && !q; i++) if (i % 5 < 4 && st4.board[i] !== st4.board[i + 1]) q = [i, i + 1]; await tap(u.cells[q[0]].cx, u.cells[q[0]].cy); await sleep(150); await tap(u.cells[q[1]].cx, u.cells[q[1]].cy); await idle(); }
    await cookAndWatch(); const s5 = await page.evaluate(() => ({ chip: __qa.undoChip(), undo: (__qa.st.undo || []).length, phase: __qa.st.phase }));
    ok(!s5.chip, 'after 요리! there is no ↶', s5);
    // a far cell refuses with "붙어 있는 칸만 바꿀 수 있어요"
  }
  // ---------- 7. evening cards: spins and goal line on each market card; the last-evening card blocks 장사 시작 until a good is picked
  for (const k of [2, 3, 4, 5, 6]) {
    await page.evaluate(k => { __qa.reset(31, 'market' + k, { noTips: true }); }, k); await sleep(500);
    const t = await page.evaluate(() => ({ body: document.getElementById('mbody').innerText.replace(/\s+/g, ' '), eve: __qa.st.eve, C: __qa.sim.CFG.eve.map(e => [e.spins, e.target]) }));
    const e = t.C[k - 1], m = new RegExp(`${e[0]}판 안에 ♥ ?${e[1]}`).test(t.body);
    await shot(`market${k}`);
    ok(m, `evening ${k} card shows "${e[0]}판 안에 ♥${e[1]}"`, t.body.slice(0, 90));
    if (k === 6) {
      const a = await page.evaluate(() => { const b = document.querySelector('#modal [data-act="start"]'); const cs = getComputedStyle(b); return { dis: b.disabled, cls: b.className, op: cs.opacity, bg: cs.backgroundColor }; });
      await tapSel('#modal [data-act="start"]'); await sleep(120); await shot('market6-blocked');
      const b = await page.evaluate(() => ({ phase: __qa.st.phase, pick: document.getElementById('pickSec').className, col: getComputedStyle(document.getElementById('pickSec')).color }));
      ok(b.phase === 'shop', 'tapping 장사 시작 before picking does not start', { a, b });
      await sleep(1000);
      const offers = await page.evaluate(() => __qa.st.shopOffers.map(o => o.id + (o.r ? ':' + o.r : '')));
      await tapSel('#modal [data-buy="0"]'); await sleep(300); const c1 = await page.evaluate(() => Object.keys(__qa.st.bought));
      await tapSel('#modal [data-buy="2"]'); await sleep(300); const c2 = await page.evaluate(() => ({ b: Object.keys(__qa.st.bought), pills: [...document.querySelectorAll('#modal [data-buy]')].map(x => x.innerText.replace(/\s+/g, ' ')), start: (() => { const b = document.querySelector('#modal [data-act="start"]'); return { dis: b.disabled, op: getComputedStyle(b).opacity }; })() }));
      await shot('market6-picked');
      ok(c1.length === 1 && c2.b.length === 1 && c2.b[0] !== c1[0], 'one tap picks, another tap switches (one good only)', { offers, c1, c2 });
      await tapSel('#modal [data-act="start"]'); await sleep(400); const ph = await page.evaluate(() => __qa.st.phase);
      ok(ph !== 'shop', 'after picking, 장사 시작 starts', ph);
    }
  }
  // the first evening card: goal line
  await page.evaluate(() => { localStorage.clear(); }); await page.reload(); await page.waitForFunction(() => window.__nmReady === true);
  await tapSel('#bNew'); await sleep(500); const fc = await page.evaluate(() => document.getElementById('mbody').innerText.replace(/\s+/g, ' ')); await shot('first-card');
  ok(/♥ ?9/.test(fc) && /등불/.test(fc), 'first evening card: goal ♥9 and the lamp line', fc);
  ok(errors.length === 0, 'no console errors', errors.slice(0, 3));
  fs.writeFileSync(path.join(DIR, `fixes-${W}x${Hh}.json`), JSON.stringify(res, null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
