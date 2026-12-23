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
    await snap('pick');
    // ---- modals: result, shop, end, book, basket ----
    for (const [pre, name] of [['result', 'result'], ['shop', 'market'], ['market5', 'shop'], ['end', 'end']]) {
      await page.evaluate(p => __qa.reset(9, p, { noTips: true }), pre); await settle();
      u = await page.evaluate(() => __qa.ui());
      out(u.modal && inside(u.mboxRect, W, H) && u.acts.length > 0 && u.acts.filter(a => a.act).every(a => inside(a, W, H) && a.h >= 40), `${tag} ${name} card fits, buttons on screen and >= 40 px`, `${Math.round(u.mboxRect.h)} px tall, ${u.acts.length} buttons`);
      if (name === 'shop') {   // the card scrolls; every good and clean-up button can be scrolled into view and is not covered by the start button
        const reach = await page.evaluate(() => [...document.querySelectorAll('#modal [data-buy],#modal [data-trim]')].map(b => { b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { h: r.height, ok: !!e && b.contains(e) || e === b }; }));
        out(reach.length > 0 && reach.every(x => x.ok && x.h >= 36), `${tag} shop goods and clean-up buttons reachable by scrolling, not covered`, reach.map(x => (x.ok ? '' : 'X') + Math.round(x.h)).join(' '));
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
    await page.evaluate(() => { __qa.reset(1); }); await page.waitForTimeout(400);
    u = await page.evaluate(() => __qa.ui());
    if (u.modal) { await page.evaluate(() => { const c = document.querySelector('#modal [data-act]'); c && c.click(); }); await page.waitForTimeout(400); u = await page.evaluate(() => __qa.ui()); }
    out(!u.coach || (inside(u.coachRect, W, H) && !ov(u.coachRect, u.spin) && !ov(u.coachRect, u.hud)), `${tag} coach tip on screen, clear of spin button and HUD`, u.coach ? u.coach.slice(0, 30) : 'none');
    out(!u.coinsShown, `${tag} no coins on the HUD before the shop opens`);
    await snap('coach');
    // the first swap (spin 2): the tip names the pulsing cells and covers neither the orders nor the board
    for (let k = 0; k < 2; k++) { await page.evaluate(() => document.getElementById('bSpin').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await settle(); }
    u = await page.evaluate(() => __qa.ui()); const hint = await page.evaluate(() => __qa.hint());
    const cb = { x: u.cells[0].x, y: u.cells[0].y, w: u.cells[4].x + u.cells[4].w - u.cells[0].x, h: u.cells[19].y + u.cells[19].h - u.cells[0].y };
    out(!!hint && !!u.coach && !ov(u.coachRect, cb) && clearOfPeople(u), `${tag} first swap: tip clear of the board, the recipes, the orders and the customers' faces, two cells pulse`, u.coach ? u.coach.slice(0, 30) : 'none');
    await snap('swap-tip');
    // each later evening's first tip (its new rule) covers no customer, order or recipe
    for (const K of [2, 3, 4, 6]) {
      await page.evaluate(k => __qa.reset(7, 'market' + k), K); await page.waitForTimeout(500);
      await page.evaluate(() => { const c = document.querySelector('#modal [data-act="start"]'); c && c.click(); }); await page.waitForTimeout(500); await settle();
      u = await page.evaluate(() => __qa.ui());
      out(!!u.coach && inside(u.coachRect, W, H) && clearOfPeople(u) && !ov(u.coachRect, u.spin), `${tag} evening ${K}: the new-rule tip covers no customer, order or recipe`, u.coach ? u.coach.slice(0, 30) : 'none');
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
