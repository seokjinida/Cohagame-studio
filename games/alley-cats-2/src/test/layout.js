// Layout checks on small phones with real CDP touch (QA B-04/B-05/B-06/B-07): HUD, worker sheet, hideout sheet tabs.
// Saves fix-*.jpg screenshots (360x640, 390x844) to [dir] (default games/alley-cats-2/art/shots).
// Usage: LIBS=/path/to/node_modules node test/layout.js [dir]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(__dirname, '..', '..', 'art', 'shots');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
function check(id, name, ok, detail) { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ui = page => page.evaluate(() => __qa.ui());
const shot = (page, name, save) => save ? page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 70 }) : null;
// cards fully inside the scrolling card area
const fullCards = page => page.evaluate(() => { const r = document.getElementById('cards').getBoundingClientRect(); return [...document.querySelectorAll('#cards .card')].filter(c => { const b = c.getBoundingClientRect(); return b.top >= r.top - 1 && b.bottom <= r.bottom + 1; }).map(c => c.dataset.id || ''); });
// text boxes that overlap each other inside a card (badges over names or numbers)
const badgeOverlaps = page => page.evaluate(() => { let n = 0; const ov = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  for (const c of document.querySelectorAll('#cards .card')) { const parts = [...c.querySelectorAll(':scope > b, :scope > .cs, :scope > .tr, :scope > .bd, :scope > .hearts')].map(e => e.getBoundingClientRect()).filter(r => r.width > 0);
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (ov(parts[i], parts[j])) n++; }
  const m = document.getElementById('more'); if (m.classList.contains('on')) { const mr = m.getBoundingClientRect(); for (const c of document.querySelectorAll('#cards .card')) { const b = c.getBoundingClientRect(); if (ov(b, mr)) n++; } }
  return n; });
(async () => {
  const browser = await H.launch();
  for (const vp of [{ width: 360, height: 640 }, { width: 375, height: 667 }, { width: 390, height: 844 }]) {
    const tag = vp.width + 'x' + vp.height, save = vp.width !== 375, lim = vp.height <= 700 ? 0.5 : 0.46;
    const { page, errors } = await H.open({ browser, viewport: vp });
    await H.tap(page, vp.width / 2, vp.height * 0.6); await sleep(300);
    // HUD: every area, worker button shown (preset mid has a worker slot)
    const hud = [];
    for (const [pre, z] of [['mid', 3], ['mid', 15], ['late', 30]]) {
      await page.evaluate(([p, z]) => { __qa.reset(5, p, { noTips: true }); __qa.quiet(); __qa.setPos(0, z); }, [pre, z]); await sleep(700);
      hud.push(await page.evaluate(() => { const R = id => document.getElementById(id).getBoundingClientRect(); const pan = R('areaPan'), wk = R('wkBtn'), cat = R('catN'), nm = R('areaName'), el = document.getElementById('areaName');
        return { area: el.textContent, gapPanWk: Math.round(wk.left - pan.right), catIn: cat.right <= pan.right - 4 && cat.left >= nm.right, nameCut: el.scrollWidth > el.clientWidth + 1, wkW: Math.round(wk.width) }; }));
      if (z === 15) await shot(page, `fix-hud-${tag}`, save);
    }
    check(`L1-${tag}`, 'HUD: 구역 이름·고양이 수·일꾼 칸이 겹치지 않는다 (세 구역)', hud.every(h => h.gapPanWk >= 0 && h.catIn && !h.nameCut), hud.map(h => `${h.area} 간격 ${h.gapPanWk}px${h.nameCut ? ' 잘림' : ''}${h.catIn ? '' : ' 수 겹침'}`).join(', '));
    // worker sheet: preset mid, HUD button → the first assignable cat card is fully visible and a tap assigns it; the rest scroll
    await page.evaluate(() => { __qa.reset(5, 'mid', { noTips: true }); __qa.quiet(); __qa.setPos(0, 3); }); await sleep(700);
    let u = await ui(page); await H.tap(page, u.wkBtn.cx, u.wkBtn.cy); await sleep(500); u = await ui(page);
    const full = await fullCards(page), cats = u.cards.filter(c => c.id && c.id.startsWith('cat:'));
    const first = cats.find(c => full.includes(c.id)); await shot(page, `fix-workers-${tag}`, save);
    let assigned = null; if (first) { await H.tap(page, first.cx, first.cy); await sleep(400); assigned = (await page.evaluate(() => __qa.state())).workers[0]; }
    // a finger swipe up on the list scrolls it (it does not walk) when there is more to see
    const sc = await page.evaluate(() => { const c = document.getElementById('cards'), r = c.getBoundingClientRect(); return { need: c.scrollHeight > c.clientHeight + 4, x: r.left + r.width / 2, y0: r.bottom - 8, y1: r.top + 8, p: __qa.state().p }; });
    let swipe = 'n/a';
    if (sc.need) { await H.drag(page, sc.x, sc.y0, sc.x, sc.y1, 8, 16); await sleep(500); const a = await page.evaluate(() => ({ top: document.getElementById('cards').scrollTop, p: __qa.state().p })); swipe = a.top > 10 && Math.hypot(a.p.x - sc.p.x, a.p.z - sc.p.z) < 0.05 ? 'ok' : `top ${a.top}`; }
    const reach = await page.evaluate(() => { const c = document.getElementById('cards'); c.scrollTop = c.scrollHeight; return new Promise(r => setTimeout(() => { const R = c.getBoundingClientRect(); const all = [...c.querySelectorAll('.card')]; const last = all[all.length - 1].getBoundingClientRect(); r(last.bottom <= R.bottom + 1 && last.top >= R.top - 1); }, 150)); });
    const ov2 = await badgeOverlaps(page);
    check(`L2-${tag}`, '일꾼 시트: 맡길 고양이 카드가 온전히 보이고 탭하면 맡겨진다, 나머지는 스크롤로 닿는다, 시트 높이 한도', !!first && assigned === first.id.slice(4) && reach && (swipe === 'ok' || swipe === 'n/a') && u.sheetRect.h <= vp.height * lim + 1 && ov2 === 0,
      `보이는 고양이 ${cats.filter(c => full.includes(c.id)).length}/${cats.length}, 맡김 ${assigned}, 끝까지 스크롤 ${reach}, 손가락 스크롤 ${swipe}, 시트 ${(u.sheetRect.h / vp.height).toFixed(2)}, 겹침 ${ov2}`);
    // hideout sheet: everything found, base placed → every slot tab shows all its cards without "more"
    await page.evaluate(() => { __qa.reset(3, 'rich', { noTips: true }); __qa.quiet(); const s = __qa.st; for (const id in s.cats) if (s.cats[id].st === 'hide') s.cats[id].st = 'later'; const p = s.pads[1]; __qa.setPos(p.x + 0.65, p.z - 0.45); }); await sleep(1200);
    u = await ui(page);
    const res = []; let ovN = 0, placed = 0;
    for (const t of ['base', 'pillar', 'top', 'side']) {
      u = await ui(page); const tb = u.tabs.find(x => x.id === t); if (!tb) { res.push(t + ':탭 없음'); continue; }
      await H.tap(page, tb.cx, tb.cy); await sleep(350); u = await ui(page);
      const ids = u.cards.filter(c => c.id && c.id !== 'rm').map(c => c.id), f = await fullCards(page);
      res.push(`${t} ${ids.filter(i => f.includes(i)).length}/${ids.length}${u.more ? ' 더보기' : ''}`);
      ovN += await badgeOverlaps(page);
      if (ids.some(i => !f.includes(i)) || u.more) res.push('!');
      const c = u.cards.find(c => c.can && c.id !== 'rm'); if (c) { await H.tap(page, c.cx, c.cy); await sleep(400); placed++; }   // build something in this slot
      if (t === 'side') await shot(page, `fix-hideout-${tag}`, save);
    }
    u = await ui(page); const ps = await page.evaluate(() => __qa.padScreen(1));
    check(`L3-${tag}`, '아지트 시트: 칸 탭(바닥·기둥·꼭대기·옆)마다 카드가 모두 온전히 보이고 "더 보기"가 없다, 배지가 글자를 덮지 않는다, 시트 높이 한도, 아지트는 시트 위', !res.includes('!') && res.length === 4 && ovN === 0 && placed >= 3 && u.sheetRect.h <= vp.height * lim + 1 && ps.base[1] < u.sheetRect.y,
      `${res.join(', ')}, 조립 ${placed}, 배지 겹침 ${ovN}, 시트 ${(u.sheetRect.h / vp.height).toFixed(2)}`);
    // first move-in with tips on: the shy tip must not cover a wish bubble, the card or the banner
    await page.evaluate(() => { localStorage.clear(); __qa.reset(4, null, {}); __qa.give({ box: 2 }); const p = __qa.st.pads[0]; __qa.setPos(p.x - 0.65, p.z - 0.45); }); await sleep(900);
    u = await ui(page); const bh = u.cards.find(c => c.id === 'boxhouse'); if (bh) await H.tap(page, bh.cx, bh.cy);
    let tipSeen = 0, tipHits = 0;
    for (let i = 0; i < 40; i++) { const r = await page.evaluate(() => { const t = document.getElementById('tip'); if (t.classList.contains('hidden') || getComputedStyle(t).opacity < 0.5) return null; const a = t.getBoundingClientRect(); const ov = b => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const obs = [...document.querySelectorAll('.wl')].filter(e => e.style.display !== 'none' && e.firstChild && /wish/.test(e.firstChild.className)).map(e => e.firstChild.getBoundingClientRect()).concat(['card', 'banner'].map(id => document.getElementById(id)).filter(e => !e.classList.contains('hidden')).map(e => e.getBoundingClientRect()));
      return { n: obs.filter(ov).length, text: t.textContent.slice(0, 20) }; });
      if (r) { tipSeen++; if (r.n) tipHits++; } if (i === 12) await shot(page, `fix-tip-${tag}`, save); await sleep(100); }
    check(`L5-${tag}`, '첫 입주 때 팁이 고양이 바람 말풍선·카드·배너를 덮지 않는다', tipSeen > 0 && tipHits === 0, `팁 보인 프레임 ${tipSeen}, 겹침 ${tipHits}`);
    check(`L4-${tag}`, '콘솔 오류 0', errors.length === 0, errors.slice(0, 2).join(' | ') || 'none');
    await page.context().close();
  }
  await browser.close();
  console.log(fails ? `${fails} FAIL` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
