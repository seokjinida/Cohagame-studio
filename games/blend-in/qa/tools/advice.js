/* 화면이 다음 할 일을 바르게 말하는지 모든 눈길에서 센다(브라우저 없이 game.js로). node advice.js 390|360 [눈길 이름,..]   BLEND_SRC, BLEND_TMP(bake.js 결과)
 * 눈길마다 갈 수 있는 자리(12px 간격, 맞는 자리 둘레 8px은 1px 간격)에서 세 칸을 톡한 뒤와, 맞는 자리에서 톡하고 밀어 어긋난 뒤를 본다.
 * 말 없음: 세 칸이 다 스몄는데 90% 미만이고 화면에 글이 없음(초록이 아닐 때의 글은 이유 > 안내 순, main.js의 hud와 같은 조건)
 * 헛톡: 말대로 톡했는데 그 칸이 그대로이고 같은 말이 다시 나옴 */
const path = require('path'), SRC = process.env.BLEND_SRC || path.join(__dirname, '../../src'), { S, SP, LOOKS, load } = require(SRC + '/test/lib.js'), { createGame } = require(SRC + '/parts/game.js');
const [W = '390', only] = process.argv.slice(2), V = load(+W), tot = {}, ex = {}, add = (k, id, e) => { tot[k] = tot[k] || {}; tot[k][id] = (tot[k][id] || 0) + 1; ex[k] = ex[k] || []; if (ex[k].filter(q => q.startsWith(id)).length < 2) ex[k].push(id + ' ' + e); };
const hint = g => g.score.shown >= 90 ? '' : g.reason && !g.help ? g.reason.text : g.lesson && g.lesson.text || '';
for (const l of LOOKS) { if (only && !only.split(',').includes(l.id)) continue; const v = V[l.id], T = l.spot.teach;
  const fresh = (x, y, z) => { const g = createGame({ view: () => v }); g.run = Object.assign(g.fresh(), { room: l.spot.room, feast: l.spot.feast ? l.i : 0 }); g.goto(l.spot.id, l.i); while (g.phase !== 'paint') g.tick(.05); g.hold = true; if (z) { g.turn(); g.tick(.3); } if (x !== undefined) { g.pos = { x, y }; } return g; };
  const seen = g => { g.free = true; g.reason = { kind: 'x' }; g.sliding = true; g.from0 = g.want = { x: g.pos.x, y: g.pos.y }; g.slideEnd({ x: g.pos.x, y: g.pos.y }); const e = S.explain(v.bg, v.body, g.paints, g.pose, g.pos, !!T); g.reason = g.score.shown >= 90 ? null : e; g.tick(.01); };
  // 말대로만 한다. 톡, 돌리기, 화살표대로 밀기. 몇 번 만에 90%가 되는지
  const obey = (g, tag, at) => { let last = ''; for (let k = 0; k < 14; k++) { if (g.score.shown >= 90) { add(`${tag}: 말대로 해서 통과`, l.id, ''); tot.max = tot.max || {}; tot.max[tag] = Math.max(tot.max[tag] || 0, k); return; } const h = hint(g), R = !g.help && g.reason, L = g.lesson; if (!h) { add(`${tag}: 말 없음`, l.id, at + ' ' + g.score.shown + '%'); return; }
      const tap = q => { const was = JSON.stringify([g.paints[q] && [g.paints[q].lab, g.paints[q].id, g.paints[q].dx, g.paints[q].dy, g.paints[q].at]]), v0 = g.score.shown; g.soak(q); g.tick(.01); if (was === JSON.stringify([g.paints[q] && [g.paints[q].lab, g.paints[q].id, g.paints[q].dx, g.paints[q].dy, g.paints[q].at]]) && hint(g) === h) { add(`${tag}: 헛톡을 되풀이시킴`, l.id, `${at} ${v0}% "${h}"`); return true; } };
      if (R && R.kind !== 'place') { if (tap(R.part)) return; continue; }
      if (L && L.type === 'tap') { if (tap(L.part)) return; continue; }
      const m = L && (L.type === 'slide' || L.type === 'toward') ? L.move : L && L.type === 'place' ? { x: g.help.x - g.pos.x, y: g.help.y - g.pos.y } : null;
      if (m) { const p = g.pos, was = [p.x, p.y].join(); g.slide(p.x + m.x, p.y + m.y); g.slideEnd(); g.tick(.01); if (g.pos.x + ',' + g.pos.y === was) { add(`${tag}: 화살표대로 밀어도 그대로`, l.id, `${at} ${g.score.shown}% "${h}" ${JSON.stringify(m)}`); return; } continue; }
      if (L && L.type === 'turn') { g.turn(); g.tick(.3); continue; }
      add(`${tag}: "옮겨요"인데 화살표가 없음`, l.id, `${at} ${g.score.shown}% "${h}"`); return; }
    add(`${tag}: 14번 안에 못 끝냄`, l.id, `${at} ${g.score.shown}% "${hint(g)}"`); };
  const [az, ax, ay] = l.look.answer, A = SP.project(v.geo, ax, ay), pts = []; for (const z of l.spot.turn ? [0, 1] : [0]) for (let y = 0; y < v.bg.h; y++) for (let x = 0; x < v.bg.w; x++) { const near = z === az && Math.hypot(x - A[0], y - A[1]) <= 8; if (!near && (x % 12 || y % 12)) continue; if (S.reachable(v.geo, z, x, y)) pts.push([z, x, y, near]); }
  let P = null; for (const [z, x, y, near] of pts) { if (!near) continue; const f = S.soakAll(v.bg, v.body, z, x, y, 'mid').free - Math.hypot(x - A[0], y - A[1]) * .05; if (!P || f > P.f) P = { f, z, x, y }; }
  for (const [z, x, y, near] of pts) { const at = `(${x},${y},${z})${near ? ' 맞는 자리 ' + Math.round(Math.hypot(x - P.x, y - P.y)) + 'px' : ''}`; let g = fresh(x, y, z); for (const q of [0, 1, 2]) g.soak(q); g.tick(.01); add('본 상태', l.id, ''); if (g.score.shown >= 90) { add('톡 세 번으로 통과', l.id, ''); continue; }
    if (near) add('맞는 자리 8px 안에서 다 스며도 90% 미만', l.id, at + ' ' + g.score.shown + '%');
    if (!hint(g)) { add('들키기 전: 다 스몄는데 말 없음', l.id, at + ' ' + g.score.shown + '%'); if (g.score.shown >= 85) add('들키기 전: 85~89%인데 말 없음', l.id, at + ' ' + g.score.shown + '%'); } else if (T) obey(g, '배우는 자리', at);
    g = fresh(x, y, z); for (const q of [0, 1, 2]) g.soak(q); seen(g); if (!hint(g)) add('들킨 뒤: 말 없음', l.id, at); if (near || (x + y) % 24 === 0) obey(g, '들킨 뒤', at); }
  // 맞는 자리에서 스민 뒤 밀림
  for (let d = 1; d <= 40; d += d < 24 ? 1 : 4) for (let a = 0; a < 16; a++) { const g = fresh(P.x, P.y, P.z); for (const q of [0, 1, 2]) g.soak(q); const x = P.x + Math.cos(a * Math.PI / 8) * d, y = P.y + Math.sin(a * Math.PI / 8) * d; g.slide(x, y); g.slideEnd(); g.tick(.01); if (g.score.shown >= 90) continue; const at = `${d}px ${a}`; add('밀려서 90% 미만', l.id, ''); if (!T && !hint(g)) add('밀림, 들키기 전: 말 없음', l.id, at + ' ' + g.score.shown + '%'); seen(g); obey(g, '밀린 뒤 들킴', at); }
  // 점선 자리와 그 둘레 2px
  { const g0 = fresh(P.x, P.y, P.z); g0.free = true; g0.reason = { kind: 'place', text: 'x' }; const far = pts.find(p => p[0] === P.z && Math.hypot(p[1] - P.x, p[2] - P.y) > 40); g0.pos = { x: far[1], y: far[2] }; g0.stuck = 99; for (const q of [0, 1, 2]) g0.soak(q); g0.stuck = 99; g0.tick(.05); const H = g0.help; if (!H) add('점선이 안 뜸', l.id, ''); else for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { if (Math.hypot(i, j) >= 3 || !S.reachable(v.geo, H.pose, H.x + i, H.y + j)) continue; const g = fresh(H.x + i, H.y + j, H.pose); g.free = true; g.help = H; g.reason = { kind: 'place', text: 'x' }; g.sliding = true; g.from0 = { x: g.pos.x, y: g.pos.y }; g.slideEnd({ x: g.pos.x, y: g.pos.y }); g.tick(.01); obey(g, '점선 자리', `${i},${j}`); } }
}
console.log(W); for (const [k, o] of Object.entries(tot)) { if (k === 'max') { console.log('가장 많이 걸린 번수', JSON.stringify(o)); continue; } console.log(`${k}: ${Object.values(o).reduce((a, b) => a + b, 0)}` + (/통과$|본 상태|미만$/.test(k) && !/8px/.test(k) ? '' : ' ' + JSON.stringify(o) + '\n    ' + ex[k].slice(0, 14).join('\n    '))); }
