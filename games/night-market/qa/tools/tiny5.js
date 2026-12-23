// QA: DOM text under 13 px that is visible, per screen (title, cards, sheets, book, basket), at one size.
const H = require('../../src/test/harness'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const [W, Hh] = [+process.argv[2] || 360, +process.argv[3] || 640];
(async () => {
  const { page, browser } = await H.open({ viewport: { width: W, height: Hh } });
  const tiny = () => page.evaluate(() => { const o = {}; for (const e of document.querySelectorAll('body *')) { if (!e.childNodes.length || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue; const r = e.getBoundingClientRect(); if (!r.width || e.offsetParent === null) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue; let p = e, hid = false; while (p) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden') { hid = true; break; } p = p.parentElement; } if (hid) continue; const fs = parseFloat(cs.fontSize); if (fs < 13) { const t = e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30); o[fs + 'px'] = o[fs + 'px'] || []; if (o[fs + 'px'].length < 8 && !o[fs + 'px'].includes(t)) o[fs + 'px'].push(t); } } return o; });
  const out = {};
  out.title = await tiny();
  for (const [k, pre, fn] of [['pick-eve1', 'pick'], ['tools-pick', 'tools'], ['result', 'result'], ['market2', 'market2'], ['market4', 'market4'], ['market6', 'market6'], ['end', 'end']]) {
    await page.evaluate(([s, p]) => __qa.reset(s, p, { noTips: true }), [81, pre]); await sleep(600);
    if (pre === 'tools') { await page.evaluate(() => { const st = __qa.st; st.eve = 3; }); }
    out[k] = await tiny();
  }
  // book and basket
  await page.evaluate(() => __qa.reset(82, 'late', { noTips: true })); await sleep(400);
  let r = await page.evaluate(() => { const b = document.getElementById('bBook').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }); await H.tap(page, r[0], r[1], 30); await sleep(600); out.book = await tiny(); await page.screenshot({ path: `/tmp/claude-0/s/179477471352/scratchpad/${W}-book.png` });
  console.log(JSON.stringify(out, null, 0));
  await browser.close();
})();
