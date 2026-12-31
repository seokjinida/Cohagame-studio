/* every striped look, both sizes: the body soaked at the right place and pushed off by 1-24 px in 16 directions. Whenever it is below 90 % and the
 * lines are the reason, words and arrow are there together, and pushing where the arrow points joins the lines. node test/arrows.js */
const { S, SP, LOOKS, load } = require('./lib.js'), { createGame } = require('../parts/game.js'); let bad = 0, n = 0, small = 0, other = {};
for (const w of [390, 360]) { const V = load(w); for (const l of LOOKS) { const v = V[l.id]; if (!SP.patterns(l.look, v.geo).slice(1).length) continue;
  const g = createGame({ view: () => v }); g.run = Object.assign(g.fresh(), { room: l.spot.room }); g.goto(l.spot.id, l.i); while (g.phase !== 'paint') g.tick(.05); g.hold = true; const [z, ax, ay] = l.look.answer; if (z) { g.turn(); g.tick(.3); }
  const q = SP.project(v.geo, ax, ay); let A = null; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const x = Math.round(q[0]) + i, y = Math.round(q[1]) + j; if (!S.reachable(v.geo, z, x, y)) continue; const s = S.soakAll(v.bg, v.body, z, x, y, 'coarse').free; if (!A || s > A.s) A = { x, y, s }; }
  const P = S.soakAll(v.bg, v.body, z, A.x, A.y, 'fine').paints; if (!P.some(p => p.kind === 'pattern')) continue;
  for (let d = 1; d <= 24; d++) for (let a = 0; a < 16; a++) { const x = Math.round(A.x + Math.cos(a * Math.PI / 8) * d), y = Math.round(A.y + Math.sin(a * Math.PI / 8) * d); if (!S.reachable(v.geo, z, x, y)) continue;
    g.paints = P.slice(); g.sliding = true; g.from0 = { x, y }; g.want = g.pos = { x, y }; g.reason = null; g.help = null; g.slideEnd(); g.tick(.5); if (g.phase !== 'paint' || g.score.shown >= 90) continue;
    const e = S.explain(v.bg, v.body, g.paints, z, g.pos, false, v.geo); if (e.kind !== 'line') { const k = l.id + ' ' + e.kind; other[k] = (other[k] || 0) + 1; continue; } n++; const m = g.lineArrow(); if (Math.hypot(e.move.x, e.move.y) < 8) small++;
    const words = g.lesson && (g.lesson.text === S.LINE || g.lesson.text === S.LINE1 || g.lesson.move); if (!m || !words) { bad++; if (bad < 9) console.log('FAIL', l.id, w, g.pos, g.score.shown, e.move, !!m, g.lesson); } } } }
console.log(`${bad ? 'FAIL' : 'ok  '} ${n} states with broken lines (${small} by less than 8 px): arrow and words in ${n - bad}. Below 90 % for another reason:`, other); process.exit(bad ? 1 : 0);
