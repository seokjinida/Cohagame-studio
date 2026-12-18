// End-to-end test on emulated touch phones (390x844 and 360x640, Playwright + SwiftShader).
// Every action is a real CDP touch event; __qa only sets up situations (position, bag, presets) and reads state.
// Usage: LIBS=/path/to/node_modules node test/e2e.js [screenshotDir]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'alley-cats-2-shots');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
function check(id, name, ok, detail) { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + '.png') });
const st = page => page.evaluate(() => __qa.state());
const ui = page => page.evaluate(() => __qa.ui());
async function until(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await page.evaluate(fn, arg); if (v) return v; await sleep(40); } return null; }
async function waitFeel(page, type, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const f = (await page.evaluate(() => __qa.feel())).find(e => e.type === type && e.frame); if (f) return f; await sleep(20); } return null; }
const fdesc = f => f ? `lat ${f.lat.toFixed(1)}ms, fx[${[...new Set(f.fx)].join(',')}], snd[${[...new Set(f.snd)].join(',')}], vib ${f.vib.length}` : 'no event';
const feelOK = (f, fx) => !!f && f.lat < 100 && (!fx || f.fx.includes(fx)) && (f.snd.length > 0 || f.vib.length > 0);
let AX = 195, AY = 640; const JR = 46;
async function steer(page, x, z, r = 0.4, ms = 15000) {
  await H.touch(page, 'touchStart', AX, AY); const t0 = Date.now(); let d = 99;
  while (Date.now() - t0 < ms) {
    const q = await page.evaluate(([x, z]) => { const s = __qa.state(), a = __qa.screenOf(s.p.x, s.p.z), b = __qa.screenOf(x, z); return { d: Math.hypot(x - s.p.x, z - s.p.z), dx: b.x - a.x, dy: b.y - a.y }; }, [x, z]);
    d = q.d; if (d < r) break;
    const L = Math.hypot(q.dx, q.dy) || 1, k = Math.min(1, Math.max(0.5, d / 1.2)); await H.touch(page, 'touchMove', AX + q.dx / L * JR * k, AY + q.dy / L * JR * k); await sleep(30);
  }
  await H.touch(page, 'touchEnd'); await sleep(150); return d;
}
// the hideout sheet shows one slot at a time: tap that slot's tab first (like a player)
async function showTab(page, id) {
  const slot = await page.evaluate(id => { const F = __qa.sim.CFG.furn[id]; return F ? F.slot : null; }, id); if (!slot) return;
  const u = await ui(page); if (!u.tab || u.tab === slot) return; const t = u.tabs.find(x => x.id === slot); if (t) { await H.tap(page, t.cx, t.cy); await sleep(200); }
}
async function tapCard(page, id) { await showTab(page, id); if (await page.evaluate(id => { const b = document.querySelector(`#sheet [data-id="${id}"]`); if (b) b.scrollIntoView({ block: 'nearest' }); return !!b; }, id)) await sleep(150); const c = (await ui(page)).cards.find(c => c.id === id); if (!c) return null; await H.tap(page, c.cx, c.cy); await sleep(150); return c; }
const noHide = () => { const s = __qa.st; for (const id in s.cats) if (s.cats[id].st === 'hide') s.cats[id].st = 'later'; };

(async () => {
  const meta = fs.readFileSync(path.resolve(__dirname, '../../../_common/meta.js'), 'utf8');
  const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
  const m = html.match(/<script id="gm-meta">\n([\s\S]*?)<\/script>/);
  check('E0', '메타 블록이 _common/meta.js와 바이트 단위로 같음, three@0.170.0 jsDelivr importmap', !!m && m[1] === meta && html.includes('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js'));

  const { browser, page, errors } = await H.open({ vibrateLog: true });
  await sleep(500); await shot(page, '01-title');
  const u0 = await ui(page);
  await H.tap(page, 195, 500); await sleep(400); const u1 = await ui(page), s1a = await st(page);
  check('E1', '타이틀 → 화면 탭으로 시작, 목표 줄에 첫 고양이의 바람과 튜토리얼 힌트가 보인다, 3D 초상화', u0.titleOn && !u1.titleOn && u1.started && /꼬물이의 바람/.test(u1.goal) && u1.goalHint && s1a.portraits, `"${u1.goal}"`);
  await page.evaluate(() => __qa.reset(2, null, { noTips: true })); await sleep(300);

  // E2 joystick
  await page.evaluate(() => __qa.clearFeel());
  const s0 = await st(page);
  await H.touch(page, 'touchStart', 195, 600); const fPress = await waitFeel(page, 'stick', 1000);
  for (let i = 1; i <= 5; i++) { await H.touch(page, 'touchMove', 195, 600 - i * 10); await sleep(16); }
  const fGo = await waitFeel(page, 'stickGo', 1000);
  await sleep(1200); const s1 = await st(page); const uj = await ui(page); await shot(page, '02-joystick');
  await H.touch(page, 'touchEnd'); await sleep(200); const s2 = await st(page); await sleep(300); const s3 = await st(page);
  check('E2', '조이스틱: 누르면 100ms 안에 받침과 소리, 위로 끌면 골목 안쪽으로 걷고, 떼면 멈춘다', feelOK(fPress, 'joy') && feelOK(fGo, 'knob') && uj.joy && s1.p.z > s0.p.z + 1.5 && Math.abs(s3.p.z - s2.p.z) < 0.05, `${fdesc(fPress)} / ${fdesc(fGo)} / z ${s0.p.z.toFixed(2)}→${s1.p.z.toFixed(2)}`);

  // E3 pick up
  await page.evaluate(() => __qa.clearFeel());
  const box = (await page.evaluate(() => __qa.items())).filter(i => i.kind === 'box').sort((a, b) => a.z - b.z)[0];
  const bag0 = (await st(page)).bag.box;
  await steer(page, box.x, box.z, 0.3);
  const fPick = await waitFeel(page, 'pick', 2000); const bag1 = (await st(page)).bag.box;
  check('E3', '물건 위를 지나가면 줍는다(100ms 안에 날아가는 효과·소리), 가방 +1', feelOK(fPick, 'fly') && bag1 === bag0 + 1, `${fdesc(fPick)}, 박스 ${bag0}→${bag1}`);

  // E4 stop on a pad → sheet; ≤ 46~50 % of the screen, the pad stays visible above it
  await page.evaluate(noHide);
  await page.evaluate(() => { __qa.give({ box: 4, blanket: 4, stick: 6, cap: 2, yarn: 2 }); const p = __qa.st.pads[3]; __qa.setPos(p.x - 1.8, p.z - 1.6); __qa.clearFeel(); }); await sleep(600);
  const P3 = await page.evaluate(() => { const p = __qa.st.pads[3]; return { x: p.x, z: p.z }; });
  await steer(page, P3.x - 0.1, P3.z - 0.6, 0.35);
  const fStop = await waitFeel(page, 'stop', 1500); await sleep(500); const u4 = await ui(page); await shot(page, '03-sheet');
  check('E4', '아지트 자리에서 멈추면 100ms 안에 시트(화면 50% 이하)가 오르고 칸 탭(바닥·기둥·꼭대기·옆)과 그 칸의 카드가 보인다', feelOK(fStop, 'sheet') && u4.sheet === 'pad' && u4.sheetRect.h <= 844 * 0.46 + 1 && u4.tabs.map(t => t.id).join() === 'base,pillar,top,side' && u4.tab === 'base' && u4.cards.length >= 3, `${fdesc(fStop)}, 시트 높이 ${Math.round(u4.sheetRect.h)}px, 탭 ${u4.tabs.map(t => t.id)} (${u4.tab}), 카드 ${u4.cards.length}장`);

  // E5 base → pillar ×2 → top → side: drop + squash, the tower grows, a pillar needs a base
  await page.evaluate(() => { __qa.clearFeel(); __qa.setTimeScale(0.15); });
  await tapCard(page, 'cushion'); const fPl = await waitFeel(page, 'place', 1000); await page.evaluate(() => __qa.setTimeScale(1)); await sleep(500);
  await tapCard(page, 'step'); await sleep(350); await tapCard(page, 'step'); await sleep(300); const sw = await st(page); const rw = (await ui(page)).towerRot[3]; await shot(page, '04-wobble');
  await tapCard(page, 'roof'); await sleep(300); await tapCard(page, 'yarnball'); await sleep(500);
  const s5 = await st(page), p5 = s5.pads[3], u5 = await ui(page);
  check('E5', '카드 탭: 바닥 → 기둥 2단(흔들) → 꼭대기 → 옆, 100ms 안에 반응·소리·진동, 떨어지며 조립된다', feelOK(fPl, 'drop') && p5.base === 'cushion' && p5.pil === 2 && p5.top === 'roof' && p5.sides.join() === 'yarnball' && sw.pads[3].info.wobbly && Math.abs(rw) > 0.003 && u5.padPieces[3].length === 5,
    `${fdesc(fPl)}, ${p5.base}+${p5.pil}단+${p5.top}+${p5.sides}, 흔들 ${sw.pads[3].info.wobbly} 회전 ${rw}`);
  // E6 one off ("하나 빼기") and a tap on a piece that is on → off; lack → shake
  await page.evaluate(() => __qa.clearFeel()); await tapCard(page, 'rm'); const fRm = await waitFeel(page, 'take', 1000); await sleep(200);
  await tapCard(page, 'roof'); await sleep(250); const s6 = await st(page);
  await page.evaluate(() => { __qa.give({ box: 0 }); __qa.clearFeel(); }); const bagB = (await st(page)).bag; await tapCard(page, 'boxhouse'); const fNo = await waitFeel(page, 'nope', 1000); const bagA = (await st(page)).bag;
  check('E6', '"하나 빼기"와 놓인 카드 탭은 빼서 재료로 돌려주고, 재료가 모자란 카드는 흔들리며 아무것도 쓰지 않는다', feelOK(fRm) && s6.pads[3].sides.length === 0 && !s6.pads[3].top && feelOK(fNo, 'shake') && JSON.stringify(bagA) === JSON.stringify(bagB), `${fdesc(fRm)} / ${fdesc(fNo)}`);
  // E7 a drag that starts on a card walks and never presses it; so does one from the sheet's empty part (B-15)
  await showTab(page, 'step'); const cd = (await ui(page)).cards.find(c => c.id === 'step'); const p8 = (await st(page)).p, n8 = (await st(page)).pads[3].pil;
  await H.drag(page, cd.cx, cd.cy, cd.cx, cd.cy - 90, 6, 16, true); await sleep(500); await H.touch(page, 'touchEnd'); await sleep(200); const p9 = (await st(page)).p, n9 = (await st(page)).pads[3].pil;
  await page.evaluate(() => { const p = __qa.st.pads[3]; __qa.setPos(p.x - 0.1, p.z - 0.6); }); await sleep(900);
  const info = await page.evaluate(() => { const r = document.getElementById('padInfo').getBoundingClientRect(); return { x: r.right - 10, y: r.top - 4 }; });
  const p10 = (await st(page)).p; await H.drag(page, info.x, info.y, info.x - 20, info.y - 90, 6, 16, true); const joy = (await ui(page)).joy; await sleep(500); await H.touch(page, 'touchEnd'); await sleep(200); const p11 = (await st(page)).p;
  const d9 = Math.hypot(p9.x - p8.x, p9.z - p8.z), d11 = Math.hypot(p11.x - p10.x, p11.z - p10.z);
  check('E7', '카드에서 시작한 끌기(12px 넘게)는 걷고 카드는 눌리지 않는다, 시트 빈 곳에서도 조이스틱', d9 > 0.4 && n9 === n8 && d11 > 0.4 && joy, `${d9.toFixed(2)}m (단 ${n8}→${n9}), ${d11.toFixed(2)}m`);

  // E8 a cat moves in: kitten wants box 2 → boxhouse on P1, step away
  await page.evaluate(() => { __qa.reset(4, null, { noTips: true }); __qa.give({ box: 2 }); const p = __qa.st.pads[0]; __qa.setPos(p.x - 0.65, p.z - 0.45); }); await sleep(900);
  await tapCard(page, 'boxhouse'); const coming = await until(page, () => __qa.state().pads[0].coming, 3000);
  await steer(page, 0, 4.2, 0.6);
  const arrived = await until(page, () => __qa.state().pads[0].cat, 20000); await sleep(500); const u8 = await ui(page); await shot(page, '05-new-friend');
  check('E8', '바람을 채우면 고양이가 오고, 비켜 주면 이사 와서 "새 친구" 카드(초상화·성격·일꾼 특기)가 뜬다', coming === 'kitten' && arrived === 'kitten' && /새 친구/.test(u8.card || ''), `"${(u8.card || '').slice(0, 40)}"`);

  // E9 petting: hold the pet card → purr, hearts, affection +1 per 1.1 s
  await page.evaluate(() => { const p = __qa.st.pads[0]; __qa.setPos(p.x - 0.65, p.z - 0.45); __qa.quiet(); }); await sleep(900);
  const pc = (await ui(page)).cards.find(c => c.id === 'pet'); const a0 = (await st(page)).aff.kitten;
  await H.touch(page, 'touchStart', pc.cx, pc.cy); await sleep(1200); const hold = (await ui(page)).petOn; await shot(page, '06-pet'); await sleep(1500); await H.touch(page, 'touchEnd'); await sleep(200);
  const a1 = (await st(page)).aff.kitten, vib = await page.evaluate(() => window.__vib.length);
  check('E9', '집에 있는 고양이 카드를 꾹 누르면 쓰다듬기(골골·하트·진동), 애정이 쌓인다', !!pc && hold && a1 >= a0 + 2 && vib > 0, `애정 ${a0}→${a1}`);

  // E10 workers: preset mid (4 cats, 1 slot) — HUD button opens the worker panel anywhere, tap a cat → it works, items arrive
  await page.evaluate(() => { __qa.reset(5, 'mid', { noTips: true }); __qa.quiet(); }); await sleep(700);
  const u10a = await ui(page); await H.tap(page, u10a.wkBtn.cx, u10a.wkBtn.cy); await sleep(400); const u10b = await ui(page); await shot(page, '07-workers');
  await tapCard(page, 'cat:kitten'); await sleep(300); const s10 = await st(page);
  await page.evaluate(() => { __qa.live(false); __qa.tick(45 * 30); __qa.live(true); }); const s10b = await st(page);
  check('E10', '일꾼: HUD 버튼으로 어디서나 일꾼 칸을 열고, 고양이를 누르면 맡겨져 물건을 가방에 물어 온다', u10a.wkVisible && u10b.sheet === 'work' && s10.workers[0] === 'kitten' && s10b.stats.work >= 1, `칸 ${s10.slots}, 일꾼 ${s10.workers}, 물어 온 것 ${s10b.stats.work}`);

  // E11 play mini-game: bangul wants a bell → stand at the hiding cat, tap "놀아 주기", flick up until the heart fills
  await page.evaluate(() => { const s = __qa.st; s.cats.climber.st = 'later'; __qa.give({ bell: 1 }); const c = s.cats.bangul; __qa.setPos(c.x - 1.1, c.z); }); await sleep(900);
  const u11a = await ui(page); await tapCard(page, 'play'); await sleep(400); const pl = (await st(page)).play;
  for (let i = 0; i < 14; i++) { await H.drag(page, 195, 560, 195, 420, 4, 12); await sleep(60); if (!(await st(page)).play) break; if (i === 3) await shot(page, '08-play'); }
  await sleep(300); const s11 = await st(page);
  check('E11', '놀이 취향: 숨은 고양이 앞에서 "놀아 주기" → 위로 튕기는 미니게임으로 마음(♥)이 열린다', u11a.sheet === 'cat' && !!pl && pl.toy === 'bell' && s11.heart.bangul.play && !s11.play, `시트 ${u11a.sheet}, 미니게임 ${pl && pl.toy}`);

  // E12 save → reload continues
  const before = await st(page);
  await page.reload(); await page.waitForFunction(() => window.__acReady === true, null, { timeout: 30000 }); await sleep(400);
  const rec = await page.evaluate(() => document.getElementById('rec').textContent);
  await H.tap(page, 195, 500); await sleep(300); const after = await st(page);
  check('E12', '저장 후 새로고침: "이어서 하기", 고양이·일꾼·마음이 그대로', /이어서/.test(rec) && after.housed === before.housed && after.workers[0] === before.workers[0] && after.heart.bangul.play, `고양이 ${before.housed}→${after.housed}, 일꾼 ${after.workers[0]}`);

  // E13 360x640, everything found: each slot tab shows all its cards (no "more"), text ≥13px, the hideout above the sheet
  await page.setViewportSize({ width: 360, height: 640 }); AY = 500; await sleep(400);
  await page.evaluate(() => { __qa.reset(3, 'rich', { noTips: true }); __qa.quiet(); const s = __qa.st; for (const id in s.cats) if (s.cats[id].st === 'hide') s.cats[id].st = 'later'; const p = s.pads[1]; __qa.setPos(p.x + 0.65, p.z - 0.45); }); await sleep(1200);
  await tapCard(page, 'boxhouse'); await sleep(400); await tapCard(page, 'step'); await sleep(900);
  const vis = async () => page.evaluate(() => { const r = document.getElementById('cards').getBoundingClientRect(); return [...document.querySelectorAll('#cards .card')].filter(c => { const b = c.getBoundingClientRect(); return b.top >= r.top - 1 && b.bottom <= r.bottom + 1; }).map(c => c.dataset.id); });
  const per = []; let allIn = true, anyMore = false, total = 0;
  for (const t of ['base', 'pillar', 'top', 'side']) { const tb = (await ui(page)).tabs.find(x => x.id === t); if (!tb) { allIn = false; continue; } await H.tap(page, tb.cx, tb.cy); await sleep(300); const u = await ui(page), ids = u.cards.map(c => c.id).filter(i => i && i !== 'rm'), v = await vis(); total += ids.length; per.push(`${t} ${ids.filter(i => v.includes(i)).length}/${ids.length}`); if (ids.some(i => !v.includes(i))) allIn = false; if (u.more) anyMore = true; if (t === 'side') await shot(page, '09-cards-360'); }
  const minFont = await page.evaluate(() => Math.min(...[...document.querySelectorAll('#cards .card b, #cards .card .cs span, #cards .card .tr span, #goal, .tag, .tab')].map(e => parseFloat(getComputedStyle(e).fontSize))));
  const u13 = await ui(page), ps = await page.evaluate(() => __qa.padScreen(1));
  check('E13', '360x640: 칸 탭마다 그 칸의 카드가 모두 온전히 보인다("더 보기" 없음), 글자 13px 이상, 아지트는 시트 위에 보인다', allIn && !anyMore && total >= 11 && minFont >= 13 && ps.base[1] < u13.sheetRect.y && u13.sheetRect.h <= 640 * 0.5 + 1, `${per.join(', ')}, 글자 ${minFont}px, 바닥 y ${ps.base[1]} < 시트 ${Math.round(u13.sheetRect.y)}`);
  await page.setViewportSize({ width: 390, height: 844 }); AY = 640; await sleep(400);

  // E14 landscape
  const t0 = (await st(page)).t; await page.setViewportSize({ width: 844, height: 390 }); await sleep(800);
  const rot = await page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display !== 'none'); const t1 = (await st(page)).t;
  await page.setViewportSize({ width: 390, height: 844 }); await sleep(400);
  check('E14', '가로 화면이면 "세로로 돌려 주세요"가 덮고 시간이 멈춘다', rot && t1 - t0 < 0.3, `시간 ${t0.toFixed(2)}→${t1.toFixed(2)}`);

  // E15 to the end (smart bot driving the sim), done screen with album (14) and personality on tap
  await page.evaluate(() => { __qa.reset(6, null, { noTips: true, live: false }); __qa.runBot('smart', 3000, 6); });
  for (let i = 0; i < 300; i++) { const done = await page.evaluate(() => { for (let k = 0; k < 10; k++) __qa.tick(30); return __qa.state().complete; }); if (done) break; }
  await page.evaluate(() => __qa.live(true)); await sleep(5500); const u15 = await ui(page); const s15 = await st(page);
  const al = await page.evaluate(() => document.querySelectorAll('#album > div').length);
  const a1d = await page.evaluate(() => { const r = document.querySelector('#album > div').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }); await H.tap(page, a1d.x, a1d.y); await sleep(200);
  const note = await page.evaluate(() => document.getElementById('albumNote').textContent); await shot(page, '10-done');
  check('E15', '대장 고양이가 오면 완료 화면(걸린 시간, 도감 14칸, 얼굴을 누르면 성격)', s15.complete && u15.done && al === 14 && /꼬물이/.test(note), `완료 ${Math.round(s15.endT)}초, "${note}"`);
  const q = await page.evaluate(() => __qa.quality());
  check('E16', '콘솔 오류 0, 화질 단계 동작', errors.length === 0 && !!q.tier, errors.slice(0, 3).join(' | ') + ` (SwiftShader fps ${s15.fps}, 화질 ${q.mode}/${q.tier})`);
  await browser.close();

  const b2 = await H.open({ blockCdn: true }); await sleep(2500);
  const err = await b2.page.evaluate(() => !document.getElementById('err').classList.contains('hidden'));
  check('E17', 'three.js를 못 불러오면 오류 화면과 "다시 불러오기"가 뜬다', err);
  await b2.browser.close();
  console.log(fails ? `${fails} FAIL` : 'ALL PASS', '· shots in', OUT);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
