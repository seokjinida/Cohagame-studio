// End-to-end test on an emulated 390x844 touch phone (Playwright + SwiftShader).
// Every action is a real CDP touch event; __qa only sets up situations (position, bag) and reads state.
// Controls: one-thumb floating joystick (drag anywhere), walk over items to pick up, stop on a hideout spot = work sheet, tap a card in place.
// Usage: LIBS=/path/to/node_modules node test/e2e.js [screenshotDir]
const fs = require('fs'), path = require('path');
const H = require('./harness');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'alley-cats-shots');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
function check(id, name, ok, detail) { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${name}${detail ? ' — ' + detail : ''}`); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + '.png') });
const st = page => page.evaluate(() => __qa.state());
const ui = page => page.evaluate(() => __qa.ui());
async function until(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await page.evaluate(fn, arg); if (v) return v; await sleep(40); } return null; }
async function waitFeel(page, type, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const f = (await page.evaluate(() => __qa.feel())).find(e => e.type === type && e.frame); if (f) return f; await sleep(20); } return null; }
const fdesc = f => f ? `lat ${f.lat.toFixed(1)}ms (input queue ${f.q.toFixed(0)}ms, next frame ${f.frameLat.toFixed(0)}ms), fx[${[...new Set(f.fx)].join(',')}], snd[${[...new Set(f.snd)].join(',')}], vib ${f.vib.length}` : 'no event';
const feelOK = (f, fx) => !!f && f.lat < 100 && (!fx || f.fx.includes(fx)) && (f.snd.length > 0 || f.vib.length > 0);
// the thumb: press below the player and steer toward a world point (closed loop on screen positions), lift within r metres
const AX = 195, AY = 640, JR = 46;
async function steer(page, x, z, r = 0.4, ms = 15000) {
  await H.touch(page, 'touchStart', AX, AY); const t0 = Date.now(); let d = 99;
  while (Date.now() - t0 < ms) {
    const q = await page.evaluate(([x, z]) => { const s = __qa.state(), a = __qa.screenOf(s.p.x, s.p.z), b = __qa.screenOf(x, z); return { d: Math.hypot(x - s.p.x, z - s.p.z), dx: b.x - a.x, dy: b.y - a.y }; }, [x, z]);
    d = q.d; if (d < r) break;
    const L = Math.hypot(q.dx, q.dy) || 1, k = Math.min(1, Math.max(0.5, d / 1.2)); await H.touch(page, 'touchMove', AX + q.dx / L * JR * k, AY + q.dy / L * JR * k); await sleep(30);
  }
  await H.touch(page, 'touchEnd'); await sleep(120); return d;
}
async function tapCard(page, id) { if (await page.evaluate(id => { const b = document.querySelector(`#sheet [data-id="${id}"]`); if (b) b.scrollIntoView({ block: 'nearest' }); return !!b; }, id)) await sleep(120); const c = (await ui(page)).cards.find(c => c.id === id); if (!c) return null; await H.tap(page, c.cx, c.cy); await sleep(150); return c; }

(async () => {
  const meta = fs.readFileSync(path.resolve(__dirname, '../../../_common/meta.js'), 'utf8');
  const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
  const m = html.match(/<script id="gm-meta">\n([\s\S]*?)<\/script>/);
  check('E0', '메타 블록이 _common/meta.js와 바이트 단위로 같음, three@0.170.0 jsDelivr importmap', !!m && m[1] === meta && html.includes('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js'));

  const { browser, page, errors } = await H.open({ vibrateLog: true });
  await sleep(500); await shot(page, '01-title');
  const u0 = await ui(page);
  // E1 start: tap anywhere on the title
  await H.tap(page, 195, 500); await sleep(300); const u1 = await ui(page);
  check('E1', '타이틀 → 화면 탭으로 시작, HUD와 목표 줄이 보인다', u0.title && !u1.title && u1.started && /꼬물이|할미/.test(u1.goal), `목표 "${u1.goal}"`);
  await page.evaluate(() => __qa.reset(2, null, { noTips: true })); await sleep(300);

  // E2 joystick: press = immediate ring, drag = walk up the alley, lift = stop
  await page.evaluate(() => __qa.clearFeel());
  const s0 = await st(page);
  await H.touch(page, 'touchStart', 195, 600); const fPress = await waitFeel(page, 'stick', 1000);
  for (let i = 1; i <= 5; i++) { await H.touch(page, 'touchMove', 195, 600 - i * 10); await sleep(16); }
  const fGo = await waitFeel(page, 'stickGo', 1000);
  await sleep(1200); const s1 = await st(page); const uj = await ui(page); await shot(page, '02-joystick');
  await H.touch(page, 'touchEnd'); await sleep(200); const s2 = await st(page); await sleep(300); const s3 = await st(page);
  check('E2', '조이스틱: 누르면 100ms 안에 받침이 뜨고 소리, 위로 끌면 골목 안쪽(+z)으로 걷고, 떼면 바로 멈춘다', feelOK(fPress, 'joy') && feelOK(fGo, 'knob') && uj.joy && s1.p.z > s0.p.z + 1.5 && Math.abs(s3.p.z - s2.p.z) < 0.05,
    `누름 ${fdesc(fPress)} / 걷기 시작 ${fdesc(fGo)} / z ${s0.p.z.toFixed(2)}→${s1.p.z.toFixed(2)}, 뗀 뒤 이동 ${Math.abs(s3.p.z - s2.p.z).toFixed(3)}m`);

  // E3 picking up: steer over the nearest box
  await page.evaluate(() => __qa.clearFeel());
  const box = (await page.evaluate(() => __qa.items())).filter(i => i.kind === 'box').sort((a, b) => a.z - b.z)[0];
  const bag0 = (await st(page)).bag.box;
  await steer(page, box.x, box.z, 0.3);
  const fPick = await waitFeel(page, 'pick', 2000); const bag1 = (await st(page)).bag.box; await shot(page, '03-pick');
  check('E3', '물건 위를 지나가면 줍는다: 100ms 안에 날아가는 효과, 소리·진동, 가방 칩 +1', feelOK(fPick, 'fly') && bag1 === bag0 + 1, `${fdesc(fPick)}, 박스 ${bag0}→${bag1}`);

  // E4 stop on a hideout spot → work sheet; tap a card → piece drops on the stack
  await page.evaluate(() => { __qa.give({ box: 2, blanket: 4, yarn: 1, cap: 2 }); const p = __qa.st.pads[0]; __qa.setPos(p.x - 1.8, p.z - 1.2); __qa.clearFeel(); });
  await sleep(700);
  const P0 = await page.evaluate(() => { const p = __qa.st.pads[0]; return { x: p.x, z: p.z }; });
  await steer(page, P0.x - 0.2, P0.z - 0.2, 0.5);
  const fStop = await waitFeel(page, 'padStop', 1500); await sleep(400); const u4 = await ui(page); await shot(page, '04-sheet');
  check('E4', '아지트 자리에서 손을 떼면 100ms 안에 작업 시트가 올라오고(카드 2열, 높이 68px 이상) 소리가 난다', feelOK(fStop, 'sheet') && u4.sheetOpen && u4.cards.length >= 4 && u4.cards.every(c => c.h >= 68), `${fdesc(fStop)}, 카드 ${u4.cards.length}장, 최소 높이 ${Math.min(...u4.cards.map(c => c.h)).toFixed(0)}px`);
  await page.evaluate(() => __qa.clearFeel());
  await page.evaluate(() => __qa.setTimeScale(0.15)); const c1 = await tapCard(page, 'cushion'); const fCraft = await waitFeel(page, 'craft', 1000);
  const u5a = await ui(page); await page.evaluate(() => __qa.setTimeScale(1)); await shot(page, '05-drop'); await sleep(500); const s5 = await st(page); const u5 = await ui(page);
  check('E5', '카드 탭(제자리) → 100ms 안에 반응·소리·진동, 가구가 위에서 떨어져 쌓이고 재료가 빠진다', feelOK(fCraft, 'drop') && s5.pads[0].stack.join() === 'cushion' && s5.bag.blanket === 2 && u5a.stackY[0][0] > 0.05,
    `${fdesc(fCraft)}, 쌓인 것 ${s5.pads[0].stack}, 떨어지는 높이 ${u5a.stackY[0]}`);
  // wobble: toy then cushion on top = wobbly; the stack sways and settles; "흔들" badge was on the card
  await tapCard(page, 'toy'); await sleep(400); const uw = await ui(page); const badge = uw.cards.find(c => c.id === 'cushion');
  await page.evaluate(() => __qa.clearFeel()); await tapCard(page, 'cushion'); await sleep(250); const sw1 = await st(page); const rw1 = (await ui(page)).stackRot[0]; await shot(page, '06-wobble');
  await sleep(1600); const sw2 = await st(page);
  check('E6', '넓은 걸 좁은 것 위에 얹으면 카드에 "흔들" 배지, 탑이 출렁이고(회전 > 0) 1.5초 뒤 스프링이 멈추며 흔들흔들 꼬리표가 남는다', /흔들/.test(badge ? badge.text : '') && sw1.pads[0].info.wobbly && Math.max(...rw1.map(Math.abs)) > 0.005 && Math.abs(sw2.pads[0].wob) < 0.01,
    `배지 "${badge && badge.text}", 회전 ${rw1}, 1.6초 뒤 기울기 ${sw2.pads[0].wob}`);
  // remove top: in place tap on "맨 위 내리기"
  await page.evaluate(() => __qa.clearFeel()); await tapCard(page, 'rm'); const fRm = await waitFeel(page, 'remove', 1000); await sleep(200); const s7 = await st(page);
  check('E7', '"맨 위 내리기" 탭 → 100ms 안에 반응, 맨 위가 내려가고 재료가 돌아오며 흔들흔들이 사라진다', feelOK(fRm, 'remove') && s7.pads[0].stack.join() === 'cushion,toy' && !s7.pads[0].info.wobbly && s7.bag.blanket === 2, `${fdesc(fRm)}, 남은 것 ${s7.pads[0].stack}`);
  // can't craft: a dim card shakes, nothing is used
  await page.evaluate(() => { __qa.give({ box: 0 }); __qa.clearFeel(); }); const bagB = (await st(page)).bag;
  await tapCard(page, 'boxhouse'); const fNo = await waitFeel(page, 'cantCraft', 1000); const bagA = (await st(page)).bag;
  check('E8', '재료가 부족한 카드 탭 → 100ms 안에 흔들림과 "툭" 소리, 아무것도 쓰지 않는다', feelOK(fNo, 'shake') && JSON.stringify(bagA) === JSON.stringify(bagB), fdesc(fNo));
  // B-15: a drag that starts on a card walks (past 12 px) and never presses the card; so does one from the sheet's empty part
  await page.evaluate(() => { const p = __qa.st.pads[0]; __qa.setPos(p.x - 0.75, p.z - 0.3); }); await sleep(600);   // beside the stack (it is solid)
  const cd = (await ui(page)).cards.find(c => c.id !== 'rm'); const p8 = (await st(page)).p; const n8 = (await st(page)).pads[0].stack.length;
  await H.drag(page, cd.cx, cd.cy, cd.cx, cd.cy - 90, 6, 16, true); await sleep(500); await H.touch(page, 'touchEnd'); await sleep(200); const p9 = (await st(page)).p, n9 = (await st(page)).pads[0].stack.length;
  await page.evaluate(() => { const p = __qa.st.pads[0]; __qa.setPos(p.x - 0.75, p.z - 0.3); }); await sleep(900);
  const sr = (await ui(page)).sheetRect, info = await page.evaluate(() => { const r = document.getElementById('padInfo').getBoundingClientRect(); return { x: r.right - 10, y: r.top - 4 }; });
  const p10 = (await st(page)).p; await H.drag(page, info.x, info.y, info.x - 20, info.y - 90, 6, 16, true); const joy = (await ui(page)).joy; await sleep(500); await H.touch(page, 'touchEnd'); await sleep(200); const p11 = (await st(page)).p;
  const d9 = Math.hypot(p9.x - p8.x, p9.z - p8.z), d11 = Math.hypot(p11.x - p10.x, p11.z - p10.z);
  check('E9', '카드에서 시작한 끌기(12px 넘게)는 걷고 카드는 눌리지 않는다. 시트 빈 곳에서 시작한 끌기도 조이스틱이 된다', d9 > 0.4 && n9 === n8 && d11 > 0.4 && joy, `카드에서 ${d9.toFixed(2)}m(쌓인 수 ${n8}→${n9}), 시트 빈 곳에서 ${d11.toFixed(2)}m, 받침 ${joy}, 시트 위 끝 ${Math.round(sr.y)}`);
  await page.evaluate(() => { const p = __qa.st.pads[0]; __qa.setPos(p.x - 0.75, p.z - 0.3); }); await sleep(900);

  // E10 the cat comes when the player steps away (two cushions on the spot = granny)
  await page.evaluate(() => { __qa.give({ blanket: 4 }); }); await tapCard(page, 'rm'); await sleep(200); await tapCard(page, 'cushion'); await sleep(300);
  const coming = await until(page, () => { const s = __qa.state(); return s.pads[0].coming; }, 3000);
  await H.drag(page, 195, 300, 195, 240, 6, 16, true); await until(page, () => { const s = __qa.state(), p = __qa.st.pads[0]; return Math.hypot(s.p.x - p.x, s.p.z - p.z) > 3.2; }, 6000); await H.touch(page, 'touchEnd');
  const arrived = await until(page, () => { const s = __qa.state(); return s.pads[0].cat; }, 20000); await sleep(400); const u10 = await ui(page); await shot(page, '07-new-friend');
  check('E10', '조건을 채우면 고양이가 오기 시작하고, 플레이어가 비켜 주면 아지트 맨 위에 앉고 "새 친구" 카드가 뜬다', !!coming && arrived === coming && /새 친구/.test(u10.card || u10.banner || ''), `오는 고양이 ${coming}, 도착 ${arrived}, 카드 "${(u10.card || '').slice(0, 20)}"`);

  // E11 save on every meaningful action → reload continues
  const before = await st(page);
  await page.reload(); await page.waitForFunction(() => window.__acReady === true, null, { timeout: 30000 }); await sleep(400);
  const u11 = await ui(page); const rec = await page.evaluate(() => document.getElementById('rec').textContent);
  await H.tap(page, 195, 500); await sleep(300); const after = await st(page);
  check('E11', '저장 후 새로고침: 타이틀에 "이어서 하기", 시작하면 가방·아지트·고양이가 그대로', u11.title && /이어서/.test(rec) && after.housed === before.housed && after.pads[0].cat === before.pads[0].cat && after.bag.cap === before.bag.cap, `"${rec.replace(/\n/g, ' ')}", 고양이 ${before.housed}→${after.housed}`);

  // E16 reload while a cat is on its way (B-03): standing on the spot keeps it waiting; after reload it still comes and moves in
  await page.evaluate(() => { __qa.give({ box: 2 }); const p = __qa.st.pads[2]; __qa.setPos(p.x, p.z); }); await sleep(800);
  await tapCard(page, 'boxhouse'); const c16 = await until(page, () => __qa.state().pads[2].coming, 3000); await sleep(300);
  await page.reload(); await page.waitForFunction(() => window.__acReady === true, null, { timeout: 30000 }); await sleep(400);
  await H.tap(page, 195, 500); await sleep(300); const back16 = await page.evaluate(() => __qa.state().pads[2].coming);
  await page.evaluate(() => __qa.setPos(0, 0.6)); const a16 = await until(page, () => __qa.state().pads[2].cat, 20000);
  check('E16', '고양이가 오는 중에 새로고침해도, 시작하면 다시 오고 비켜 주면 이사 온다', !!c16 && back16 === c16 && a16 === c16, `오던 고양이 ${c16}, 새로고침 뒤 ${back16}, 도착 ${a16}`);

  // E17 (B-01, B-02) with everything found: "맨 위 내리기" is always on screen without scrolling, and the stack stands above the sheet
  await page.evaluate(() => { __qa.reset(3, 'rich', { noTips: true }); __qa.quiet(); const s = __qa.st; for (const id in s.cats) if (s.cats[id].st === 'hide') s.cats[id].st = 'later'; const p = s.pads[1]; __qa.setPos(p.x + 0.3, p.z - 0.2); }); await sleep(1200);   // nobody comes: the sheet stays full
  for (const f of ['boxhouse', 'cushion', 'step']) { await tapCard(page, f); await sleep(500); }
  await sleep(1200); const u17 = await ui(page), rm17 = u17.cards.find(c => c.id === 'rm'), ps17 = await page.evaluate(() => __qa.padScreen(1)); await shot(page, '10-sheet-stack');
  const more17 = await page.evaluate(() => { const c = document.getElementById('cards'); return { scroll: c.scrollHeight > c.clientHeight + 4, hint: document.getElementById('more').classList.contains('on') }; });
  check('E17', '물건을 다 찾아도 "맨 위 내리기"가 스크롤 없이 화면 안에 있고, 카드가 넘치면 "더 있어요" 표시, 쌓은 탑(바닥~꼭대기)이 시트 위에 보인다',
    !!rm17 && rm17.y >= u17.sheetRect.y && rm17.y + rm17.h <= 844 && (!more17.scroll || more17.hint) && ps17.base[1] < u17.sheetRect.y && ps17.top[1] > 90,
    `내리기 y ${rm17 && Math.round(rm17.y)}~${rm17 && Math.round(rm17.y + rm17.h)}, 시트 위 끝 ${Math.round(u17.sheetRect.y)}, 탑 바닥 y ${ps17.base[1]}·꼭대기 y ${ps17.top[1]} (${ps17.topH.toFixed(2)}m), 스크롤 ${more17.scroll}/표시 ${more17.hint}`);

  // E18 (B-13) 360x640, everything found: at least 4 cards fully visible; the "more" button (tap) shows the rest
  await page.setViewportSize({ width: 360, height: 640 }); await sleep(400);
  await page.evaluate(() => { __qa.reset(3, 'rich', { noTips: true }); __qa.quiet(); const s = __qa.st; for (const id in s.cats) if (s.cats[id].st === 'hide') s.cats[id].st = 'later'; const p = s.pads[1]; __qa.setPos(p.x + 0.75, p.z - 0.3); }); await sleep(1200);
  await tapCard(page, 'boxhouse'); await sleep(900);
  const vis = async () => page.evaluate(() => { const r = document.getElementById('cards').getBoundingClientRect(); return [...document.querySelectorAll('#cards .card')].filter(c => { const b = c.getBoundingClientRect(); return b.top >= r.top - 1 && b.bottom <= r.bottom + 1; }).map(c => c.dataset.id); });
  const v1 = await vis(), more = await page.evaluate(() => { const m = document.getElementById('more'); const r = m.getBoundingClientRect(); return m.classList.contains('on') ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; });
  let v2 = []; if (more) { await H.tap(page, more.x, more.y); await sleep(300); v2 = await vis(); }
  const minFont = await page.evaluate(() => Math.min(...[...document.querySelectorAll('#cards .card b, #cards .card .cs span, #cards .card .tr span')].map(e => parseFloat(getComputedStyle(e).fontSize))));
  await shot(page, '11-cards-360'); const all = new Set(v1.concat(v2));
  check('E18', '360x640에서 물건을 다 찾아도 카드 4장 이상이 온전히 보이고, "더 보기" 탭으로 나머지가 보인다(글자 13px 이상)', v1.length >= 4 && all.size >= 8 && minFont >= 13, `처음 ${v1.length}장, 더 보기 뒤 합 ${all.size}장, 최소 글자 ${minFont}px`);
  await page.setViewportSize({ width: 390, height: 844 }); await sleep(400);

  // E12 landscape: rotate overlay and the clock stops
  const t0 = (await st(page)).t; await page.setViewportSize({ width: 844, height: 390 }); await sleep(800);
  const rot = await page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display !== 'none'); const t1 = (await st(page)).t; await shot(page, '08-landscape');
  await page.setViewportSize({ width: 390, height: 844 }); await sleep(400);
  check('E12', '가로 화면이면 "세로로 돌려 주세요"가 덮고 시간이 멈춘다', rot && t1 - t0 < 0.3, `시간 ${t0.toFixed(2)}→${t1.toFixed(2)}`);

  // E13 the whole game to the end (smart bot driving the sim at 10x), then the done screen with album
  await page.evaluate(() => { __qa.reset(6, null, { noTips: true, live: false }); __qa.runBot('smart', 3000, 6); });
  for (let i = 0; i < 300; i++) { const done = await page.evaluate(() => { for (let k = 0; k < 10; k++) __qa.tick(30); return __qa.state().complete; }); if (done) break; }
  await page.evaluate(() => __qa.live(true)); await sleep(5500); const u13 = await ui(page); const s13 = await st(page); await shot(page, '09-done');
  check('E13', '대장 고양이가 오면 완료 화면(걸린 시간, 도감 20칸)', s13.complete && u13.done && (await page.evaluate(() => document.querySelectorAll('#album > div').length)) === 20, `완료 ${s13.complete} at ${Math.round(s13.endT)}s`);
  const fps = (await st(page)).fps;
  check('E14', '콘솔 오류 0', errors.length === 0, errors.slice(0, 3).join(' | ') + ` (SwiftShader fps ${fps})`);
  await browser.close();

  // E15 CDN blocked → error screen with reload button
  const b2 = await H.open({ blockCdn: true }); await sleep(2500);
  const err = await b2.page.evaluate(() => !document.getElementById('err').classList.contains('hidden'));
  check('E15', 'three.js를 못 불러오면 오류 화면과 "다시 불러오기"가 뜬다', err);
  await b2.browser.close();
  console.log(fails ? `${fails} FAIL` : 'ALL PASS', '· shots in', OUT);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
