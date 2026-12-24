// Layout checks at 360x640, 375x667 and 390x844: nothing important overlaps, everything sits on screen, hit areas are big,
// the pick sheet stays <= 46% of the screen, modals fit. Screenshots go to SHOTS dir (default: scratch, not committed).
// Usage: LIBS=... node test/layout.js [shotDir]
const { open, launch } = require('./harness');
const SHOTS = process.argv[2] || null;
const VIEWS = [[360, 640], [375, 667], [390, 844]];
let fails = 0;
const out = (ok, name, d) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${d ? ' — ' + d : ''}`); };
const ov = (a, b, m = 0) => a && b && a.w > 0 && b.w > 0 && a.x < b.x + b.w - m && b.x < a.x + a.w - m && a.y < b.y + b.h - m && b.y < a.y + a.h - m;
// the coach must leave the people and what they want visible: faces (bust boxes), order bubbles and the recipe strip
const clearOfPeople = u => u.seats.filter(Boolean).every(s => !ov(u.coachRect, s.bub) && !ov(u.coachRect, { x: s.x - 40 * s.s, y: s.y - 96 * s.s, w: 80 * s.s, h: 96 * s.s })) && u.strip.every(r => !ov(u.coachRect, r));
// every coach tip: on screen, and clear of every control (cells, spin, book, basket, tool buttons), the HUD and the people; the button it
// explains (target) is visible, uncovered and pulses
const controls = u => [...u.cells, u.spin, u.book, u.basket, u.hud, ...u.tools];
const coachOK = (u, W, H, target, cues) => {
  if (!u.coach) return { ok: false, why: 'no tip' };
  const hit = controls(u).filter(r => ov(u.coachRect, r, 0.5));
  const t = target && u.tools.find(b => b.id === target) || (target === 'bSpin' ? u.spin : null);
  const ok = inside(u.coachRect, W, H) && !hit.length && clearOfPeople(u) && (!target || (!!t && cues.includes(target === 'bSpin' ? 'bSpin' : target === 'respin' ? 'tRespin' : 'tTongs')));
  return { ok, why: `"${u.coach.slice(0, 26)}" ${hit.length ? 'covers ' + hit.length + ' controls' : ''} cues ${cues}` };
};
const inside = (a, W, H, m = 0) => a.x >= -m && a.y >= -m && a.x + a.w <= W + m && a.y + a.h <= H + m;
(async () => {
  const browser = await launch();
  for (const [W, H] of VIEWS) {
    const tag = `${W}x${H}`;
    const { page, errors, context } = await open({ browser, viewport: { width: W, height: H } });
    const snap = async n => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/layout-${tag}-${n}.png` }); };
    const settle = async () => { await page.evaluate(() => __qa.speed(8)); await page.waitForFunction(() => __qa.idle(), null, { timeout: 20000 }); await page.waitForTimeout(350); await page.evaluate(() => __qa.speed(1)); };
    await snap('title');
    // ---- play screen with every control on (tools, warm tray, a full row of customers) ----
    await page.evaluate(() => { __qa.reset(5, 'late', { noTips: true }); const s = __qa.st; s.tools.tongs = 2; s.tools.respin = 2; s.warmer = 1; s.board[3] = 'eggbokki'; s.board[11] = 'eomuktang'; s.stool = 1;
      const R = __qa.sim.CFG.rec, menu = Object.keys(__qa.sim.CFG.eve[s.eve].menu); while (s.seats.length < 5) s.seats.push(null);
      const order = ['pocha', 'eggbokki', 'eomuktang', 'pocha', 'eggbokki']; s.seats = s.seats.map((c, i) => ({ id: 800 + i, look: i, order: order[i], pat: 2, max: 4 })); __qa.sync(); });
    await settle();
    let u = await page.evaluate(() => __qa.ui());
    const cellsBox = { x: u.cells[0].x, y: u.cells[0].y, w: u.cells[4].x + u.cells[4].w - u.cells[0].x, h: u.cells[19].y + u.cells[19].h - u.cells[0].y };
    const ctl = [u.spin, u.book, u.basket, ...u.tools];
    out(inside(u.hud, W, H) && inside(cellsBox, W, H) && ctl.every(r => inside(r, W, H)), `${tag} HUD, board, controls on screen`);
    out(!ov(u.hud, cellsBox) && ctl.every(r => !ov(r, cellsBox, 1)), `${tag} board clear of HUD and controls`);
    out(ctl.every((a, i) => ctl.every((b, j) => i >= j || !ov(a, b))), `${tag} controls do not overlap each other`, ctl.map(r => `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.w)}x${Math.round(r.h)}`).join(' | '));
    out(u.spin.w >= 72 && u.spin.cy > H * 0.72, `${tag} spin button big and in thumb reach`, `d ${Math.round(u.spin.w)}, cy ${Math.round(u.spin.cy)}/${H}`);
    out([u.book, u.basket, ...u.tools].every(r => r.w >= 44 && r.h >= 44), `${tag} side buttons >= 44 px`, [u.book, u.basket, ...u.tools].map(r => Math.round(r.w) + 'x' + Math.round(r.h)).join(' '));
    out(u.cells[0].w >= 48, `${tag} board cells >= 48 px`, `${Math.round(u.cells[0].w)}`);
    // customers: five seats (four + stool): bubbles on screen, apart, above the board, under the HUD
    u = await page.evaluate(() => __qa.ui());
    const bubCheck = (seats, label) => { const bub = seats.map(s => s.bub), strip = u.strip;
      out(bub.every(b => inside(b, W, H)) && bub.every(b => !ov(b, u.hud)) && bub.every(b => b.y + b.h + 9 <= cellsBox.y) && bub.every((a, i) => bub.every((b, j) => i >= j || !ov(a, b))) && seats.every(s => s.ic >= 30) && bub.every(b => strip.every(r => !ov(b, r))),
        `${tag} ${label}: order bubbles (dish >= 30 px, ♥) whole on screen, apart, under the recipe strip, above the board`, seats.map(s => `${s.order} ${Math.round(s.bub.x)}+${Math.round(s.bub.w)} ic ${s.ic}`).join(', '));
      out(strip.length >= 2 && strip.every(r => inside(r, W, H) && r.ic >= 20 && !ov(r, u.hud)) && strip.every((a, i) => strip.every((b, j) => i >= j || !ov(a, b))),
        `${tag} ${label}: tonight's recipes above the customers, every icon >= 20 px, on screen, apart`, strip.map(r => `${r.r} ic ${r.ic}`).join(', ')); };
    bubCheck(u.seats.filter(Boolean), '5 customers (pocha, eggbokki, eomuktang)');
    await page.evaluate(() => { const s = __qa.st; s.seats = ['pocha', 'eggbokki', 'tteokbokki', 'modum'].map((o, i) => ({ id: 810 + i, look: i, order: o, pat: 1 + i, max: 4 })); __qa.sync(); }); await settle();
    u = await page.evaluate(() => __qa.ui()); bubCheck(u.seats.filter(Boolean), '4 customers (tier 4, 3, three ingredients)');
    await snap('bubbles4');
    await snap('play');
    // ---- tool phase ----
    await page.evaluate(() => __qa.reset(5, 'tools', { noTips: true })); await settle();
    u = await page.evaluate(() => __qa.ui()); const sp = u.spin;
    await page.evaluate(() => { document.getElementById('bSpin').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
    await settle(); u = await page.evaluate(() => __qa.ui());
    out(u.tools.length === 2 && u.tools.every(r => inside(r, W, H) && !ov(r, sp)), `${tag} tool phase: tongs and re-roll buttons on screen`, u.spinLabel);
    out(u.warmText && inside(u.warmLbl, W, H) && u.tools.every(r => !ov(r, u.warmLbl)), `${tag} tool phase: the swap line is not covered by the tool buttons`, `"${u.warmText}" ${Math.round(u.warmLbl.x)}+${Math.round(u.warmLbl.w)} vs ${u.tools.map(r => Math.round(r.x)).join(',')}`);
    await snap('tool');
    // ---- pick sheet ----
    await page.evaluate(() => __qa.reset(5, 'pick', { noTips: true })); await settle();
    u = await page.evaluate(() => __qa.ui());
    out(u.sheet && u.sheetRect.h <= H * 0.46 + 0.5, `${tag} pick sheet <= 46% of screen`, `${Math.round(u.sheetRect.h)} px = ${(u.sheetRect.h / H * 100).toFixed(1)}%`);
    out(u.cards.length === 3 && u.cards.every(c => inside(c, W, H) && c.h >= 60 && c.w >= 80) && inside(u.skip, W, H) && u.skip.h >= 40, `${tag} three cards and skip on screen, big`, u.cards.map(c => Math.round(c.w) + 'x' + Math.round(c.h)).join(' '));
    out(u.cards.every((a, i) => u.cards.every((b, j) => i >= j || !ov(a, b))) && u.cards.every(c => !ov(c, u.skip)), `${tag} cards do not overlap`);
    const bubP = u.seats.filter(Boolean).map(s => s.bub);
    out(bubP.every(b => !ov(b, u.sheetRect)), `${tag} customers' orders stay visible above the sheet`);
    const bk = await page.evaluate(() => { const b = document.getElementById('bBook3').getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { ok: !!e && document.getElementById('bBook3').contains(e), h: b.height }; });
    out(bk.ok && bk.h >= 40, `${tag} recipe book reachable while the pick sheet is open`);
    // kept dishes: each one is either on a board cell the sheet leaves open, or named on the sheet's own row
    const dishes = await page.evaluate(() => { const st = __qa.st, rs = Object.keys(__qa.sim.CFG.rec); const ix = [st.board.length - 1, st.board.length - 2, 0]; ix.forEach((i, k) => { st.board[i] = rs[k]; }); __qa.reopen(); return ix.map(i => ({ i, r: st.board[i] })); });
    await settle(); u = await page.evaluate(() => __qa.ui());
    const hid = dishes.filter(d => ov(u.cells[d.i], u.sheetRect));
    out(dishes.every(d => !ov(u.cells[d.i], u.sheetRect) || (u.kept.includes(d.r) && inside(u.keptRow, W, H) && u.keptRow.h > 0)) && hid.length && inside(u.keptRow, W, H), `${tag} pick: every kept dish stays in view (board or the sheet's kept row)`, `${hid.length} under the sheet, row: ${u.kept.join(',')}`);
    out(bubP.every(b => !ov(b, u.sheetRect)) && u.sheetRect.h <= H * 0.46 + 0.5, `${tag} pick with kept row: orders still above the sheet, sheet <= 46%`, `${Math.round(u.sheetRect.h)} px`);
    await snap('pick');
    { // the tallest pick sheet: last evening, 센 불 + a four-ingredient set + four kept dishes on a big warmer
      await page.evaluate(() => { __qa.reset(5, 'late', { noTips: true }); const st = __qa.st; st.phase = 'pick';
        st.offers = [{ k: 'ing', id: 'egg', n: 3 }, { k: 'set', r: 'eggbokki', add: { tteok: 1, eomuk: 1, sauce: 1, egg: 1 } }, { k: 'util', id: 'fire', r: 'pocha' }];
        ['eggbokki', 'eomuktang', 'tteokbokki', 'pocha'].forEach((r, k) => { st.board[19 - k] = r; }); __qa.reopen(); });
      await settle(); u = await page.evaluate(() => __qa.ui());
      const lim = H < 700 ? 0.52 : 0.46, bubT = u.seats.filter(Boolean).map(s => s.bub);
      out(u.sheet && u.sheetRect.h <= H * lim + 0.5 && bubT.every(b => !ov(b, u.sheetRect)) && u.kept.length === 4 && inside(u.keptRow, W, H) && u.cards.every(c => inside(c, W, H)) && inside(u.skip, W, H), `${tag} tallest pick sheet (tool + set + 4 kept): <= ${lim * 100}%, orders, kept row, cards and skip in view`, `${Math.round(u.sheetRect.h)} px = ${(u.sheetRect.h / H * 100).toFixed(1)}%`);
      await snap('pick-tall');
    }
    { // new one-time tips: the first waiting-bar drop (a caption) and a kept dish a customer wants (a tip) cover no order, coach, HUD or button
      const seats5 = () => { const s = __qa.st; while (s.seats.length < 5) s.seats.push(null); s.stool = 1; const order = ['pocha', 'eggbokki', 'eomuktang', 'pocha', 'eggbokki']; s.seats = s.seats.map((c, i) => ({ id: 900 + i, look: i, order: order[i], pat: 4, max: 4 })); };
      await page.evaluate(f => { __qa.reset(5, 'late', { noTips: false }); __qa.tips({ waitBar: null, keptGo: 1, swap: 1, tongs: 1, respin: 1 }); const s = __qa.st; eval(f)(); s.phase = 'tool'; s.swaps = 0; s.tools.tongs = 0; s.tools.respin = 0;
        s.board = 'banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat'.split(' '); __qa.sync(); }, seats5.toString());
      await page.waitForTimeout(300); await page.evaluate(() => document.getElementById('bSpin').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
      let cap = null, uc = null; for (let k = 0; k < 160 && !cap; k++) { cap = (await page.evaluate(() => __qa.popRects())).find(p => p.text.includes('줄이 다 줄면')) || null; if (cap) uc = await page.evaluate(() => __qa.ui()); else await page.waitForTimeout(20); }
      const others = uc ? [...uc.seats.filter(Boolean).map(s => s.bub), uc.hud, ...(uc.coach ? [uc.coachRect] : []), uc.spin, uc.book, uc.basket, ...uc.tools] : [];
      const capsNow = uc ? (await page.evaluate(() => __qa.popRects())).filter(p => p !== null && !p.text.includes('줄이 다 줄면')) : [];
      out(!!cap && inside(cap, W, H) && others.every(r => !ov(cap, r)) && capsNow.every(r => !ov(cap, r)), `${tag} first waiting-bar tip: on screen, over no order, coach, HUD, button or other caption`, cap ? `${Math.round(cap.x)},${Math.round(cap.y)} ${Math.round(cap.w)}x${cap.h}` : 'not shown');
      if (cap) await snap('wait-tip');
      await page.evaluate(() => __qa.speed(8)); await page.waitForFunction(() => __qa.idle(), null, { timeout: 20000 }); await page.evaluate(() => __qa.speed(1));
      const kt = await page.evaluate(f => { __qa.reset(5, 'late', { noTips: false }); __qa.tips({ keptGo: null, waitBar: 1, swap: 1, tongs: 1, respin: 1 }); const s = __qa.st; eval(f)(); s.phase = 'tool'; s.swaps = 1; s.board[2] = 'pocha'; s.board[12] = 'eggbokki'; __qa.sync(); __qa.idleNow(); return null; }, seats5.toString());
      await page.waitForTimeout(250); const uk = await page.evaluate(() => __qa.ui()); const tipR = await page.evaluate(() => { const r = document.getElementById('tip').getBoundingClientRect(), f = document.getElementById('frame').getBoundingClientRect(); return { x: r.left - f.left, y: r.top - f.top, w: r.width, h: r.height }; });
      const others2 = [...uk.seats.filter(Boolean).map(s => s.bub), uk.hud, ...(uk.coach ? [uk.coachRect] : []), uk.spin, uk.book, uk.basket, ...uk.tools];
      out(!!uk.tip && uk.tip.includes('함께 나가요') && inside(tipR, W, H) && others2.every(r => !ov(tipR, r)), `${tag} kept-dish tip: on screen, over no order, coach, HUD or button`, uk.tip ? `${Math.round(tipR.x)},${Math.round(tipR.y)} ${Math.round(tipR.w)}x${Math.round(tipR.h)}` : 'not shown');
      await snap('kept-tip');
    }
    { // B-19: the tip of every cell (washed-out ingredients: the longest; a kept dish with its line) stays off the buttons, the guide line and the coach
      await page.evaluate(() => { __qa.reset(5, 'tools', { noTips: true }); const s = __qa.st; s.phase = 'tool'; s.swaps = 0; s.tools.tongs = 0; s.tools.respin = 1; s.undo = [];
        s.board = s.board.map((x, i) => (i % 2 ? 'banjuk' : 'pat')); __qa.sync(); });
      await settle();
      const hits = []; let worst = '';
      for (let i = 0; i < 20; i++) {
        if (i === 15) await page.evaluate(() => { const s = __qa.st; s.board[15] = s.seats.find(Boolean).order; __qa.sync(); });
        const r = await page.evaluate(i => { const u = __qa.ui(), q = u.cells[i], cv = document.getElementById('cv'), fr = document.getElementById('frame').getBoundingClientRect();
          cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: fr.left + q.cx, clientY: fr.top + q.cy }));
          const t = document.getElementById('tip'), b = t.getBoundingClientRect(), f = fr; const v = __qa.ui();
          return { shown: !t.classList.contains('hidden'), tip: { x: b.left - f.left, y: b.top - f.top, w: b.width, h: b.height }, ctl: [v.spin, v.book, v.basket, ...v.tools, ...(v.warmText ? [v.warmLbl] : []), ...(v.coach ? [v.coachRect] : [])], bub: v.seats.filter(Boolean).map(s => s.bub) }; }, i);
        if (!r.shown) { hits.push(`${i}:none`); continue; }
        const over = r.ctl.filter(c => c.w > 0 && ov(r.tip, c)).length + r.bub.filter(b => ov(r.tip, b)).length;
        if (over || !inside(r.tip, W, H)) hits.push(`${i}:${over}`);
        if (r.tip.h > (worst ? +worst.split('h')[1] : 0)) worst = `cell ${i} h${Math.round(r.tip.h)}`;
      }
      out(hits.length === 0, `${tag} cell tips of all 20 cells (washed-out and kept-dish ones too) cover no button, guide line, coach or order`, hits.join(' ') || worst);
      await page.evaluate(() => { const s = __qa.st; const i = 17; const cv = document.getElementById('cv'), fr = document.getElementById('frame').getBoundingClientRect(), q = __qa.ui().cells[i]; cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: fr.left + q.cx, clientY: fr.top + q.cy })); });
      await snap('cell-tip-low');
    }
    { // B-20: on the first evening-2 cook (the slow 떡 + 꼬치 → 떡꼬치 caption) with a waiting bar dropping, no two captions ever overlap
      await page.evaluate(() => { __qa.reset(5, 'market2', { noTips: false }); __qa.sim.leaveShop(__qa.st); __qa.st.events.length = 0; __qa.tips({ waitBar: null, keptGo: 1, swap: 1, tongs: 1, respin: 1 }); const s = __qa.st;
        s.phase = 'tool'; s.swaps = 0; s.undo = []; s.made = Object.assign({}, s.made); delete s.made.tteokbar;
        s.board = 'tteok kkochi pat tteok kkochi banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk pat banjuk'.split(' ');
        s.seats = ['tteokbokki', 'tteokbar', 'tteokbokki', 'tteokbar'].map((o, i) => ({ id: 970 + i, look: i, order: o, pat: 4, max: 4 })); __qa.sync(); });
      await page.waitForTimeout(300); await page.evaluate(() => document.getElementById('bSpin').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
      // a tap during the cook speeds the steps up x3 while captions keep their length (how a quick player meets it)
      await page.waitForTimeout(120); await page.evaluate(() => { const cv = document.getElementById('cv'), fr = document.getElementById('frame').getBoundingClientRect(); cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: fr.left + 6, clientY: fr.top + fr.height - 6 })); });
      let clash = '', sawCook = false, sawWait = false;
      for (let k = 0; k < 400; k++) {
        const r = await page.evaluate(() => ({ p: __qa.popRects().filter(p => p.h === 26), idle: __qa.idle() }));
        if (r.p.some(p => p.text.includes('→'))) sawCook = true; if (r.p.some(p => p.text.includes('줄이 다 줄면'))) sawWait = true;
        for (let a = 0; a < r.p.length && !clash; a++) for (let b = a + 1; b < r.p.length; b++) if (ov(r.p[a], r.p[b])) { clash = `${r.p[a].text} / ${r.p[b].text}`; break; }
        if (sawWait && r.idle && !r.p.length) break; await page.waitForTimeout(25);
      }
      out(sawCook && sawWait && !clash, `${tag} first evening-2 cook: the new-dish caption and the waiting-bar tip never overlap (the tip waits)`, clash || `cook caption ${sawCook}, wait tip ${sawWait}`);
      await page.evaluate(() => { __qa.speed(8); }); await page.waitForFunction(() => __qa.idle(), null, { timeout: 20000 }); await page.evaluate(() => __qa.speed(1));
    }
    // ---- modals: result, shop, end, book, basket ----
    for (const [pre, name] of [['result', 'result'], ['shop', 'market'], ['market5', 'market5'], ['market6', 'shop'], ['end', 'end']]) {
      await page.evaluate(p => __qa.reset(9, p, { noTips: true }), pre); await settle();
      u = await page.evaluate(() => __qa.ui());
      out(u.modal && inside(u.mboxRect, W, H) && u.acts.length > 0 && u.acts.filter(a => a.act).every(a => inside(a, W, H) && a.h >= 40), `${tag} ${name} card fits, buttons on screen and >= 40 px`, `${Math.round(u.mboxRect.h)} px tall, ${u.acts.length} buttons`);
      if (name === 'shop') {   // the card scrolls; every good can be scrolled into view and is not covered by the start button
        const reach = await page.evaluate(() => [...document.querySelectorAll('#modal [data-buy]')].map(b => { b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { h: r.height, ok: !!e && b.contains(e) || e === b }; }));
        out(reach.length > 0 && reach.every(x => x.ok && x.h >= 36), `${tag} shop goods reachable by scrolling, not covered`, reach.map(x => (x.ok ? '' : 'X') + Math.round(x.h)).join(' '));
        const cue = await page.evaluate(() => { const b = document.getElementById('mbody'); b.scrollTop = 0; b.dispatchEvent(new Event('scroll')); return { over: b.scrollHeight > b.clientHeight + 12, on: document.getElementById('mcue').classList.contains('on') }; });
        out(!cue.over || cue.on, `${tag} shop: when the card scrolls, a "more below" cue shows`, JSON.stringify(cue));
        const rows = await page.evaluate(() => [...document.querySelectorAll('#modal .row')].map(r => r.getBoundingClientRect().height));
        out(rows.every(h => h <= 60), `${tag} menu rows on one line`, rows.map(Math.round).join(' '));
      }
      await snap(name);
    }
    await page.evaluate(() => __qa.reset(5, 'late', { noTips: true })); await settle();
    for (const b of ['bBook', 'bBasket']) {
      await page.evaluate(id => document.getElementById(id).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), b); await page.waitForTimeout(300);
      u = await page.evaluate(() => __qa.ui());
      out(u.modal && inside(u.mboxRect, W, H) && u.acts.some(a => a.act && inside(a, W, H)), `${tag} ${b === 'bBook' ? 'recipe book' : 'basket'} fits with a close button`);
      await snap(b);
      await page.evaluate(() => { const c = document.querySelector('#modal [data-act]'); c && c.click(); }); await page.waitForTimeout(200);
    }
    // ---- coach tip on the first spin ----
    await page.evaluate(() => { __qa.reset(1); __qa.tips({ spin: 0, again: 0, swap: 0 }); }); await page.waitForTimeout(400);
    u = await page.evaluate(() => __qa.ui());
    if (u.modal) { await page.evaluate(() => { const c = document.querySelector('#modal [data-act]'); c && c.click(); }); await page.waitForTimeout(400); }
    await settle(); u = await page.evaluate(() => __qa.ui());
    let cc = coachOK(u, W, H, 'bSpin', await page.evaluate(() => __qa.cues()));
    out(cc.ok, `${tag} spin tip: on screen, covers no cell, button, HUD, recipe or customer; the spin button pulses`, cc.why);
    out(!/엽전/.test(u.hudText), `${tag} no coins on the HUD`);
    await snap('coach');
    await page.evaluate(() => document.getElementById('bSpin').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await settle();
    u = await page.evaluate(() => __qa.ui()); cc = coachOK(u, W, H, 'bSpin', await page.evaluate(() => __qa.cues()));
    out(cc.ok, `${tag} "again" tip: same`, cc.why);
    // the first swap (spin 2): the tip names the pulsing cells and covers neither the orders nor the board
    await page.evaluate(() => document.getElementById('bSpin').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await settle();
    u = await page.evaluate(() => __qa.ui()); const hint = await page.evaluate(() => __qa.hint());
    cc = coachOK(u, W, H, null, []);
    out(!!hint && cc.ok, `${tag} first swap: tip covers no cell, button, recipe, order or face; two cells pulse`, cc.why);
    await snap('swap-tip');
    // the tongs and 다시 tips: clear of every control, their own button pulses; tapping that button closes the tip
    const tapAt = async (i) => page.evaluate(i => { const u = __qa.ui(), c = u.cells[i], f = document.getElementById('frame').getBoundingClientRect(); document.getElementById('cv').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: f.left + c.cx, clientY: f.top + c.cy })); }, i);
    await page.evaluate(() => { __qa.reset(5, 'tools'); __qa.tips({ swap: 1, tongs: 0, respin: 1 }); }); await settle();
    await page.evaluate(() => document.getElementById('bSpin').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await settle();
    { const b = (await page.evaluate(() => __qa.state())).board; let pr = null; for (let i = 0; i < 20 && !pr; i++) for (const j of [i + 1, i + 5]) if (!pr && j < 20 && (j !== i + 1 || i % 5 < 4) && b[i] !== b[j]) pr = [i, j]; await tapAt(pr[0]); await tapAt(pr[1]); await settle(); }
    u = await page.evaluate(() => __qa.ui()); cc = coachOK(u, W, H, 'tongs', await page.evaluate(() => __qa.cues()));
    out(cc.ok, `${tag} tongs tip: covers no control or person, the 바꾸기 button pulses`, cc.why); await snap('tongs-tip');
    await page.evaluate(() => { __qa.reset(5, 'tools'); __qa.tips({ swap: 1, tongs: 1, respin: 0 }); }); await settle();
    await page.evaluate(() => document.getElementById('bSpin').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await settle();
    u = await page.evaluate(() => __qa.ui()); cc = coachOK(u, W, H, 'respin', await page.evaluate(() => __qa.cues()));
    out(cc.ok, `${tag} 다시 tip: covers no control or person, the 다시 button pulses`, cc.why); await snap('respin-tip');
    await page.evaluate(() => document.getElementById('tRespin').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await page.waitForTimeout(150);
    u = await page.evaluate(() => __qa.ui()); out(!u.coach, `${tag} 다시 tip closes when 다시 is tapped`, u.coach || '');
    // the first pick: the tip sits above the sheet, clear of the cards, the orders and the faces
    await page.evaluate(() => { __qa.reset(3, 'pick'); __qa.tips({ pick: 0 }); __qa.reopen(); }); await page.waitForTimeout(700);
    u = await page.evaluate(() => __qa.ui());
    out(!!u.coach && inside(u.coachRect, W, H) && !ov(u.coachRect, u.sheetRect) && clearOfPeople(u), `${tag} pick tip: above the sheet, clear of the orders, faces and recipes`, u.coach ? u.coach.slice(0, 26) : 'none');
    // each later evening's first tip (its new rule) covers no customer, order or recipe (evening 5 has no new rule)
    for (const K of [2, 3, 4, 6]) {
      await page.evaluate(k => __qa.reset(7, 'market' + k), K); await page.waitForTimeout(500);
      await page.evaluate(() => { const g = document.querySelector('#modal [data-buy="0"]'); if (g) g.click(); const c = document.querySelector('#modal [data-act="start"]'); c && c.click(); }); await page.waitForTimeout(500); await settle();
      u = await page.evaluate(() => __qa.ui()); cc = coachOK(u, W, H, null, []);
      out(cc.ok, `${tag} evening ${K}: the new-rule tip covers no control, customer, order or recipe`, cc.why);
      await snap('rule' + K);
    }
    // ---- rotate overlay ----
    await page.setViewportSize({ width: H, height: W }); await page.waitForTimeout(300);
    const rot = await page.evaluate(() => { const r = document.getElementById('rotate'); return r && getComputedStyle(r).display !== 'none'; });
    out(rot, `${tag} landscape shows the rotate overlay`);
    await snap('rotate');
    out(errors.length === 0, `${tag} 0 console errors`, errors.slice(0, 3).join(' | '));
    await context.close();
  }
  await browser.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
