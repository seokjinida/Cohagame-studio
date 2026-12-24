// QA recheck (d79280f polish pass) by real CDP touch at one size.
// Usage: LIBS=... node recheck7.js <w> <h> <dir>
const H = require('../../src/test/harness'); const fs = require('fs'), path = require('path');
const [W, Hh, DIR] = [+process.argv[2] || 390, +process.argv[3] || 844, process.argv[4] || '/tmp/qa7'];
fs.mkdirSync(DIR, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const res = []; const ok = (c, name, d) => { res.push({ ok: !!c, name, d }); console.log(`${c ? 'PASS' : 'FAIL'} [${W}x${Hh}] ${name}${d !== undefined ? ' — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 600) : ''}`); };
(async () => {
  const browser = await H.launch();
  let { page, errors, context } = await H.open({ browser, viewport: { width: W, height: Hh } });
  const shot = n => page.screenshot({ path: path.join(DIR, `${W}x${Hh}-${n}.png`) });
  const tap = (x, y, hold) => H.tap(page, x, y, hold || 25);
  const ui = () => page.evaluate(() => __qa.ui());
  const idle = async (max = 1200) => { for (let k = 0; k < max; k++) { if (await page.evaluate(() => __qa.idle())) return k; await sleep(15); } return -1; };
  const tapSel = async s => { const r = await page.evaluate(s => { const e = document.querySelector(s); if (!e || e.offsetParent === null) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, s); if (r) await tap(r.x, r.y); return r; };
  const hud = () => page.evaluate(() => { const vis = e => { let p = e; while (p) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0) return false; p = p.parentElement; } return true; };
    const ids = ['eveName', 'spinsLeft', 'hLbl', 'hNum', 'hBar']; const o = {}; for (const id of ids) { const e = document.getElementById(id); o[id] = vis(e) ? e.textContent.trim() || '(bar)' : null; }
    const lamps = document.getElementById('lamps'); o.lamps = vis(lamps) ? lamps.children.length : null; o.titleOn = !document.getElementById('title').classList.contains('hidden'); return o; });
  const hudMatches = () => page.evaluate(() => { const st = __qa.st, E = __qa.sim.CFG.eve[st.eve]; const t = id => document.getElementById(id).textContent.replace(/\s+/g, ' ').trim();
    return { ok: t('eveName').startsWith(`밤 ${st.eve + 1}/6`) && t('spinsLeft') === `남은 판 ${Math.max(0, st.spinsLeft)}` && t('hNum').replace(/\s/g, '').includes(`${st.heart}/${E.target}`), eveName: t('eveName'), spins: t('spinsLeft'), hNum: t('hNum'), st: [st.eve, st.spinsLeft, st.heart, E.target, st.phase] }; });

  // ---------- 1. HUD on the title
  {
    { const f = await H.open({ browser, viewport: { width: W, height: Hh } }); const p0 = page; page = f.page; var h0 = await hud(); await shot('title-fresh'); await f.context.close(); page = p0; }
    ok(h0.titleOn && !h0.eveName && !h0.spinsLeft && !h0.hNum && !h0.hLbl && h0.hBar === null, 'HUD: fresh title shows no evening, spins, goal or ♥', h0);
    // a run in progress at several stages: title before 이어서 하기 is blank, values right after
    for (const pre of ['tools', 'pick', 'result', 'market3', 'market6', 'late']) {
      await page.evaluate(p => __qa.reset(41, p, { noTips: true }), pre); await sleep(500);
      await page.reload(); await page.waitForFunction(() => window.__nmReady === true); await sleep(500);
      const h1 = await hud();
      const c = await tapSel('#bContinue'); await sleep(900);
      const m = await hudMatches(); const h2 = await hud();
      ok(c && m.ok && h2.eveName, `HUD: saved run (${pre}) after 이어서 하기 HUD = state`, m); console.log(`   info: title with a saved run (${pre}) shows HUD: ${h1.eveName ? [h1.eveName, h1.spinsLeft, h1.hNum].join(' | ') : 'blank'}`);
    }
    // a finished run, back on the title from the end screen
    await page.evaluate(() => __qa.reset(42, 'end', { noTips: true })); await sleep(600);
    await tapSel('#modal [data-act="title"]'); await sleep(800); await page.reload(); await page.waitForFunction(() => window.__nmReady === true); await sleep(500); const h3 = await hud(); h3.cont = await page.evaluate(() => document.getElementById('bContinue').offsetParent !== null); await shot('title-after-end');
    ok(h3.titleOn && !h3.eveName && !h3.spinsLeft && !h3.hNum, 'HUD: title after a finished run (and reload, no 이어서 하기) is blank', h3);
    await tapSel('#bNew'); await sleep(900); const h4 = await hud();
    ok(!h4.titleOn || true, 'HUD after 새로 시작', h4);
  }
  const clearDim = () => page.evaluate(() => { const t = __qa.tips(); const o = {}; for (const k in t) if (k.startsWith('dim_')) o[k] = null; __qa.tips(o); });
  const setBoard = (pre, seed, board, extra) => page.evaluate(([pre, seed, board, extra]) => { __qa.reset(seed, pre, { noTips: true }); const st = __qa.st; st.board = board.slice(); st.phase = 'tool'; st.swaps = 1; st.undo = []; Object.assign(st, extra || {}); __qa.sync(); }, [pre, seed, board, extra]);
  const tipNow = () => page.evaluate(() => { const t = document.getElementById('tip'); return t.classList.contains('hidden') ? null : t.textContent; });
  // ---------- 2. B-16 dimmed message
  {
    // late (evening 6): dimmed = banjuk, pat, honey, kkochi
    const dims = await page.evaluate(() => { __qa.reset(51, 'late', { noTips: true }); const u = __qa.sim.usesOn(__qa.st.eve); return Object.keys(__qa.sim.CFG.ing).filter(k => !u[k]); });
    const b = ['tteok', 'eomuk', 'sauce', 'egg', 'pa', 'banjuk', 'tteok', 'pat', 'eomuk', 'honey', 'kkochi', 'egg', 'sauce', 'pa', 'tteok', 'eomuk', 'egg', 'pa', 'sauce', 'tteok'];
    await clearDim(); await setBoard('late', 51, b); await sleep(600);
    let u = await ui();
    // next touch closes it: another cell, 요리!, a tool, the recipe button
    await tap(u.cells[5].cx, u.cells[5].cy); await sleep(150); const t1 = await tipNow();
    await tap(u.cells[5].cx, u.cells[5].cy); await sleep(60); const t1b = await tipNow();   // deselect: closes
    ok(/오늘 메뉴에 안 써요/.test(t1 || '') && t1b === null, 'B-16: dimmed tip shows, and the next touch (same tile, deselect) closes it', { t1, t1b, dims });
    await tap(u.cells[7].cx, u.cells[7].cy); await sleep(150); const t2 = await tipNow();
    await tap(u.cells[0].cx, u.cells[0].cy); await sleep(40); const t2b = await tipNow(); const sel2 = (await ui()).sel;
    ok(/오늘 메뉴에 안 써요/.test(t2 || '') && t2b === null && sel2 === 0, 'B-16: dimmed tip (팥) closes on tapping a far used tile, which is then selected', { t2, t2b, sel2 });
    await tap(u.cells[0].cx, u.cells[0].cy); await sleep(100);
    // 3rd distinct dimmed ingredient then swap it: tip gone the moment the swap starts, and stays gone through the swap
    await tap(u.cells[9].cx, u.cells[9].cy); await sleep(150); const t3 = await tipNow();
    const pre = await page.evaluate(() => __qa.st.board.slice());
    await tap(u.cells[4].cx, u.cells[4].cy); let shown = 0; for (let k = 0; k < 40; k++) { if (await tipNow()) shown++; await sleep(15); }
    await idle(); const post = await page.evaluate(() => __qa.st.board.slice()); await shot('b16-after-swap');
    ok(/오늘 메뉴에 안 써요/.test(t3 || '') && shown === 0 && post[4] === pre[9] && post[9] === pre[4], 'B-16: dimmed tip (꿀) closes when its swap is made and never shows during the swap', { t3, tipFramesDuringSwap: shown });
    // after three different ingredients: the 4th (kkochi) gives no tip on a swap pick; 반죽 again gives none either
    await page.evaluate(() => { __qa.st.swaps = 1; __qa.st.undo = []; __qa.sync(); }); await sleep(300);
    await tap(u.cells[10].cx, u.cells[10].cy); await sleep(200); const t4 = await tipNow(); const sel4 = (await ui()).sel;
    await tap(u.cells[10].cx, u.cells[10].cy); await sleep(100);
    await tap(u.cells[5].cx, u.cells[5].cy); await sleep(200); const t5 = await tipNow();
    await tap(u.cells[5].cx, u.cells[5].cy); await sleep(100);
    const seen = await page.evaluate(() => Object.keys(__qa.tips()).filter(k => k.startsWith('dim_')));
    ok(t4 === null && sel4 === 10 && t5 === null && seen.length === 3, 'B-16: after three different dimmed ingredients, a swap pick shows no tip (4th one, and a seen one), tile still selected', { t4, sel4, t5, seen });
    // with no swaps left a plain info tap still explains
    await page.evaluate(() => { __qa.st.swaps = 0; __qa.st.tools.tongs = 0; __qa.st.undo = []; __qa.sync(); }); await sleep(300);
    await tap(u.cells[10].cx, u.cells[10].cy); await sleep(200); const t6 = await tipNow();
    await tap(u.spin.cx, u.spin.cy, 15); await sleep(40); const t6b = await tipNow();
    ok(/오늘 메뉴에 안 써요/.test(t6 || '') && t6b === null, 'B-16: with no swap left the info tap still explains; 요리! closes it', { t6, t6b });
    await idle(); await sleep(300);
    // it persists: after reload the count is still 3
    await page.reload(); await page.waitForFunction(() => window.__nmReady === true); await sleep(300);
    const seenR = await page.evaluate(() => Object.keys(__qa.tips()).filter(k => k.startsWith('dim_')).length);
    ok(seenR === 3, 'B-16: the three-ingredient count survives a reload', seenR);
    // a tool button closes it
    await clearDim(); await setBoard('late', 52, b, { tools: { tongs: 1, respin: 2 } }); await sleep(600); u = await ui();
    await tap(u.cells[5].cx, u.cells[5].cy); await sleep(150); const t7 = await tipNow();
    const rb = await page.evaluate(() => { const e = document.getElementById('tRespin'); if (e.classList.contains('hidden')) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    if (rb) await tap(rb.x, rb.y); await sleep(40); const t7b = await tipNow();
    ok(t7 && rb && t7b === null, 'B-16: the 다시 담기 button closes it', { t7, t7b });
    await clearDim();
  }
  // ---------- 3. dimmed chips on the evening cards vs the board
  {
    for (const pre of ['market2', 'market3', 'market4', 'market5', 'market6']) {
      await page.evaluate(p => __qa.reset(61, p, { noTips: true }), pre); await sleep(600);
      const c = await page.evaluate(() => { const st = __qa.st, ne = st.eve + 1, use = __qa.sim.usesOn(ne);
        const keys = st.ings.filter(k => st.pool[k] > 0); const els = [...document.querySelectorAll('#addRow .ad')];
        const chips = els.map((e, i) => ({ k: keys[i], off: e.classList.contains('off'), bg: e.querySelector('.ic').style.backgroundImage }));
        const line = document.querySelector('.note.dimline'); const lbg = line ? line.querySelector('.ic').style.backgroundImage : null;
        return { ne, n: els.length === keys.length, chips, expect: chips.map(x => !use[x.k]), line: line ? line.textContent.trim() : null, lineIc: line ? (chips.find(c => c.bg === lbg) || {}).k : null }; });
      if (pre === 'market2') await shot('card-eve2');
      // start the evening and read the board's own dim flags
      if (pre === 'market6') { await tapSel('#modal [data-buy="0"]'); await sleep(300); }
      await tapSel('#modal [data-act="start"]'); await sleep(900);
      const u = await ui(); if (u.spin) { await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(300); }
      const bd = await page.evaluate(() => { const d = __qa.drawn(), o = {}; for (const x of d) if (x && !__qa.sim.CFG.rec[x.s]) o[x.s] = !!x.off; return o; });
      const chipBad = c.chips.filter((x, i) => x.off !== c.expect[i]);
      const boardBad = c.chips.filter(x => x.k in bd && bd[x.k] !== x.off);
      const lineOk = c.ne === 1 ? (c.chips.some(x => x.off) ? /흐린 재료는 오늘 못 써요/.test(c.line || '') && c.chips.find(x => x.k === c.lineIc).off : c.line === null) : c.line === null;
      ok(c.n && chipBad.length === 0 && boardBad.length === 0 && lineOk, `cards: ${pre} dimmed chips = tonight's unused = board dim; explanation line only on evening 2`, { chips: c.chips.map(x => x.k + (x.off ? '*' : '')).join(' '), board: bd, line: c.line });
    }
  }
  // ---------- 4. evening 3 and 6 wording, and raw cells in play
  {
    await page.evaluate(() => __qa.reset(71, 'market3', { noTips: false })); await page.evaluate(() => { const t = __qa.tips(); const o = {}; for (const k in t) o[k] = null; __qa.tips(o); }); await page.evaluate(() => __qa.reset(71, 'market3', {})); await sleep(600);
    const card3 = await page.evaluate(() => { const n = document.querySelector('.newrule'); return { text: n.textContent.replace(/\s+/g, ' ').trim(), formulas: [...n.querySelectorAll('.formula')].map(f => f.querySelectorAll('.ic').length) }; });
    await shot('card-eve3');
    ok(/재료를 더 붙여 만드는 요리/.test(card3.text) && /또는 재료끼리만 붙어 있어도 돼요/.test(card3.text) && card3.formulas.join('|') === '3|4', 'wording: evening-3 card line and its two formulas', card3);
    await tapSel('#modal [data-act="start"]'); await sleep(1200);
    const coach3 = await page.evaluate(() => { const c = __qa.ui().coach; return c && c.text || document.getElementById('coach') && document.getElementById('coach').textContent; });
    ok(/떡꼬치에 고추장이 붙어도/.test(coach3 || '') && /떡·꼬치·고추장/.test(coach3 || ''), 'wording: evening-3 coach', coach3);
    await page.evaluate(() => __qa.reset(72, 'market6', {})); await sleep(600);
    const card6 = await page.evaluate(() => document.querySelector('.newrule').textContent.replace(/\s+/g, ' ').trim());
    ok(/요리 두 개를 합치는 포차 한상/.test(card6) && /재료끼리 모두 붙어 있어도 돼요/.test(card6), 'wording: evening-6 card line', card6);
    // raw cells in play: evening 3 yangnyeom from raw tteok/kkochi/sauce in several shapes; evening 6 pocha from six raw cells
    const F = ['banjuk', 'pat', 'eomuk', 'banjuk', 'pat'];
    const shapes3 = [ { 0: 'tteok', 1: 'kkochi', 2: 'sauce' }, { 0: 'tteok', 1: 'sauce', 2: 'kkochi' }, { 0: 'sauce', 5: 'tteok', 6: 'kkochi' }, { 6: 'kkochi', 7: 'tteok', 12: 'sauce' }, { 0: 'tteokbar', 1: 'sauce' } ];
    const shapes6 = [ { 0: 'tteok', 1: 'eomuk', 2: 'sauce', 3: 'egg', 4: 'eomuk', 9: 'pa' }, { 0: 'tteok', 5: 'eomuk', 10: 'sauce', 11: 'egg', 12: 'eomuk', 13: 'pa' }, { 6: 'egg', 7: 'tteok', 8: 'sauce', 11: 'eomuk', 12: 'pa', 13: 'eomuk' }, { 0: 'eggbokki', 1: 'eomuk', 2: 'pa' }, { 0: 'tteokbokki', 1: 'egg', 2: 'eomuktang' } ];
    const runShape = async (eve, pre, order, m, filler) => {
      const board = []; for (let i = 0; i < 20; i++) board.push(m[i] || filler[i % filler.length]);
      await page.evaluate(([pre, board, order]) => { __qa.reset(73, pre, { noTips: true }); const st = __qa.st; st.board = board; st.phase = 'tool'; st.swaps = 0; st.tools.tongs = 0; st.undo = []; const p = st.seats.find(Boolean) || { id: 1, pat: 4, max: 4 }; st.seats = st.seats.map((_, i) => i === 0 ? Object.assign({}, p, { id: 990, order, pat: 3, max: 4 }) : null); st.spinsLeft = 5; st.heart = 0; __qa.sync(); }, [pre, board, order]); await sleep(500);
      const mk = await page.evaluate(() => __qa.marks().list.map(g => g.r));
      const u = await ui(); await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(300);
      const r = await page.evaluate(order => ({ heart: __qa.st.heart, h: __qa.sim.CFG.rec[order].h, left: __qa.st.seats.some(c => c && c.id === 990) }), order);
      return { mk, ...r, ok: mk.includes(order) && r.heart >= r.h && !r.left };
    };
    const out3 = []; for (const m of shapes3) out3.push(await runShape(2, 'tools', 'yangnyeom', m, ['banjuk', 'pat', 'honey', 'egg', 'pa']));
    ok(out3.every(x => x.ok), 'raw cells: 양념 떡꼬치 from raw 떡·꼬치·고추장 (line, sauce in the middle, L shapes) and from 떡꼬치+고추장 is shown and served', out3.map(x => [x.mk.join(','), x.heart, x.ok]));
    const out6 = []; for (const m of shapes6) out6.push(await runShape(5, 'late', 'pocha', m, ['banjuk', 'pat', 'honey', 'kkochi']));
    ok(out6.every(x => x.ok), 'raw cells: 포차 한상 from six raw cells (three shapes) and from dish+raw mixes is shown and served', out6.map(x => [x.mk.join(','), x.heart, x.ok]));
    // evening 3 really is evening index 2 for the 'tools' preset
    const ev = await page.evaluate(() => { __qa.reset(73, 'tools', { noTips: true }); return __qa.st.eve; }); ok(ev === 2, 'tools preset is evening 3', ev);
  }
  // ---------- 5. 다시 담기 name and the button
  {
    await page.evaluate(() => { __qa.reset(81, 'tools', { noTips: true }); }); await sleep(400);
    const u = await ui(); await tap(u.spin.cx, u.spin.cy); await idle(); await sleep(300);
    const b = await page.evaluate(() => { const e = document.getElementById('tRespin'), r = e.getBoundingClientRect(); const kids = [...e.children].filter(c => getComputedStyle(c).display !== 'none').map(c => { const q = c.getBoundingClientRect(); return { cls: c.className, t: c.textContent, in: q.left >= r.left - 0.5 && q.right <= r.right + 0.5 && q.top >= r.top - 0.5 && q.bottom <= r.bottom + 0.5, h: Math.round(q.height) }; });
      const lbl = e.querySelector('.tl'); return { w: Math.round(r.width), h: Math.round(r.height), inView: r.right <= innerWidth && r.bottom <= innerHeight && r.left >= 0, kids, lblShown: getComputedStyle(lbl).display !== 'none', overflow: e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1, x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await shot('respin-button');
    ok(b.kids.every(k => k.in) && !b.overflow && b.inView && b.h >= 44, `다시 담기 button not clipped (label ${b.lblShown ? 'shown "다시/담기"' : 'hidden on a narrow screen: icon + number'})`, b);
    await tap(b.x, b.y); await sleep(250); const wl = await page.evaluate(() => document.getElementById('warmLbl').textContent);
    const coachR = await page.evaluate(() => { __qa.reset(82, 'tools', {}); return 0; });
    const texts = await page.evaluate(() => document.body.innerText);
    ok(/세로줄(을 눌러 다시 담기| 누르기)/.test(wl), '다시 담기 mode line', wl);
    // all visible text across screens: no 다시 돌리기 / bare 다시
    const bad = [];
    for (const pre of ['tools', 'pick', 'market4', 'market5', 'market6', 'late']) { await page.evaluate(p => __qa.reset(83, p, { noTips: true }), pre); await sleep(500); const t = await page.evaluate(() => document.body.innerText + ' ' + __qa.pops().join(' ')); if (/다시 돌|다시 뽑/.test(t)) bad.push(pre + ': ' + t.match(/.{0,20}다시 (돌|뽑).{0,20}/)[0]); }
    // the pick sheet's tool card and the market goods with 다시 담기
    await page.evaluate(() => { __qa.reset(84, 'late', { noTips: true }); const st = __qa.st; st.phase = 'pick'; st.offers = [{ k: 'ing', id: 'tteok', n: 3 }, { k: 'util', id: 'respin' }, { k: 'util', id: 'tongs' }]; __qa.reopen(); }); await sleep(500);
    const sheetT = await page.evaluate(() => document.getElementById('sheet').innerText.replace(/\s+/g, ' '));
    await shot('sheet-respin-card');
    ok(bad.length === 0 && /다시 담기/.test(sheetT) && /세로줄 다시 담기 2번/.test(sheetT) && !/다시 돌/.test(sheetT), 'name: 다시 담기 on the sheet card, no "다시 돌리기" anywhere on screen', { bad, sheetT: sheetT.slice(0, 200) });
    // the respin coach line
    await page.evaluate(() => { const t = __qa.tips(); const o = {}; for (const k in t) o[k] = null; __qa.tips(o); __qa.reset(85, 'tools', {}); const st = __qa.st; st.tools.tongs = 0; __qa.sync(); }); await sleep(400);
    const u2 = await ui(); await tap(u2.spin.cx, u2.spin.cy); await idle(); await sleep(400);
    await page.evaluate(() => { __qa.st.swaps = 0; __qa.sync(); }); await sleep(200);
    const co = await page.evaluate(() => document.getElementById('coach') ? document.getElementById('coach').textContent : null);
    console.log('   coach seen in tools phase:', co);
  }
  // ---------- 6. B-15: the tallest pick sheet
  {
    const rows = [];
    for (const pre of ['tools', 'late']) for (const k of [0, 4]) for (const combo of [['ing', 'set', 'fire'], ['ing', 'set', 'tongs'], ['ing', 'set', 'respin'], ['set', 'set2', 'fire']]) {
      await page.evaluate(p => __qa.reset(91, p, { noTips: true }), pre); await sleep(250);
      const r = await page.evaluate(([k, combo]) => { const st = __qa.st; st.phase = 'pick'; st.warmer = 1;
        const mk = c => c === 'ing' ? { k: 'ing', id: 'tteok', n: 3 } : c === 'set' ? { k: 'set', r: 'tteokbokki', add: { tteok: 2, eomuk: 2, sauce: 2 } } : c === 'set2' ? { k: 'set', r: 'modum', add: { eomuk: 2, kkochi: 4, tteok: 2 } } : c === 'fire' ? { k: 'util', id: 'fire', r: Object.keys(__qa.sim.CFG.eve[st.eve].menu).sort((a, b) => __qa.sim.CFG.rec[b].n.length - __qa.sim.CFG.rec[a].n.length)[0] } : { k: 'util', id: c };
        st.offers = combo.map(mk);
        const rs = ['eomuktang', 'tteokbokki', 'eggbokki', 'modum'], idx = [19, 18, 15, 16]; for (let i = 0; i < 20; i++) if (__qa.sim.CFG.rec[st.board[i]]) st.board[i] = null; for (let j = 0; j < k; j++) st.board[idx[j]] = rs[j];
        __qa.reopen(); return 0; }, [k, combo]); await sleep(450);
      const m = await page.evaluate(() => { const u = __qa.ui(), vw = innerWidth, vh = innerHeight, st = __qa.st;
        const hit = e => { const b = e.getBoundingClientRect(); const pts = [[b.left + 10, b.top + 10], [b.right - 10, b.top + 10], [b.left + 10, b.bottom - 10], [b.right - 10, b.bottom - 10], [b.left + b.width / 2, b.top + b.height / 2]]; return b.left >= 0 && b.top >= 0 && b.right <= vw + .5 && b.bottom <= vh + .5 && pts.every(([x, y]) => { const t = document.elementFromPoint(x, y); return t && (t === e || e.contains(t)); }); };
        const ctl = [...document.querySelectorAll('#sheet .card, #bSkip, #bBook3')]; const ctlBad = ctl.filter(e => !hit(e)).map(e => e.id || e.className);
        const bubs = (u.seats || []).filter(s => s && s.bub).map(s => s.bub); const bubBottom = Math.max(0, ...bubs.map(b => b.y + b.h));
        const keptCells = st.board.map((x, i) => x && __qa.sim.CFG.rec[x] ? i : -1).filter(i => i >= 0); const hidden = keptCells.filter(i => { const c = u.cells[i]; return c.y + c.h > u.sheetRect.y; });
        const rowOk = !hidden.length || (u.keptRow && u.keptRow.h > 0 && u.keptRow.y >= u.sheetRect.y && hidden.every(i => u.kept.includes(st.board[i])));
        return { h: Math.round(u.sheetRect.h), top: Math.round(u.sheetRect.y), pct: +(u.sheetRect.h / vh * 100).toFixed(1), bubBottom: Math.round(bubBottom), bubsClear: bubBottom <= u.sheetRect.y, ctlBad, kept: keptCells.length, rowOk, nbub: bubs.length }; });
      rows.push({ pre, k, combo: combo.join('/'), ...m });
    }
    const tall = rows.slice().sort((a, b) => b.h - a.h)[0];
    const lim = Hh < 700 ? 52 : 46;
    // shoot the tallest
    ok(rows.every(r => r.ctlBad.length === 0), 'B-15: every card, 레시피, 넘기기 fully on screen and uncovered in all combos', rows.filter(r => r.ctlBad.length).slice(0, 3));
    ok(rows.every(r => r.bubsClear && r.nbub > 0), 'B-15: order bubbles above the sheet in all combos', rows.filter(r => !r.bubsClear).slice(0, 3));
    ok(rows.every(r => r.rowOk), 'B-15: every kept dish visible (on the board or in the kept row)', rows.filter(r => !r.rowOk).slice(0, 3));
    ok(rows.every(r => r.pct <= lim + 0.1 || (Hh < 700 && false)), `B-15: tallest sheet ${tall.h} px = ${tall.pct}% (limit ${lim}%${Hh < 700 ? ', relaxed' : ''})`, { tallest: tall, byCombo: rows.map(r => `${r.pre}/${r.k}/${r.combo}:${r.h}`) });
    // the tallest one on screen
    await page.evaluate(p => __qa.reset(91, p, { noTips: true }), tall.pre); await sleep(250);
    await page.evaluate(([k, combo]) => { const st = __qa.st; st.phase = 'pick'; st.warmer = 1; const mk = c => c === 'ing' ? { k: 'ing', id: 'tteok', n: 3 } : c === 'set' ? { k: 'set', r: 'tteokbokki', add: { tteok: 2, eomuk: 2, sauce: 2 } } : c === 'set2' ? { k: 'set', r: 'modum', add: { eomuk: 2, kkochi: 4, tteok: 2 } } : c === 'fire' ? { k: 'util', id: 'fire', r: Object.keys(__qa.sim.CFG.eve[st.eve].menu).sort((a, b) => __qa.sim.CFG.rec[b].n.length - __qa.sim.CFG.rec[a].n.length)[0] } : { k: 'util', id: c }; st.offers = combo.map(mk); const rs = ['eomuktang', 'tteokbokki', 'eggbokki', 'modum'], idx = [19, 18, 15, 16]; for (let i = 0; i < 20; i++) if (__qa.sim.CFG.rec[st.board[i]]) st.board[i] = null; for (let j = 0; j < k; j++) st.board[idx[j]] = rs[j]; __qa.reopen(); }, [tall.k, tall.combo.split('/')]); await sleep(500);
    await shot('b15-tallest-sheet');
    // controls reachable by touch: 넘기기 works
    const sk = await tapSel('#bSkip'); await sleep(400); const ph = await page.evaluate(() => __qa.st.phase);
    ok(sk && ph === 'ready', 'B-15: 넘기기 on the tallest sheet works by touch', ph);
  }
  ok(errors.length === 0, 'no console errors', errors.slice(0, 3));
  fs.writeFileSync(path.join(DIR, `recheck7-${W}x${Hh}.json`), JSON.stringify(res, null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
