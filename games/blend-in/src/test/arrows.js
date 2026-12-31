/* every striped look, both sizes: the body soaked at the right place, pushed off by 1-24 px in 16 directions and let go. Stripes soak exactly as they are,
 * so whenever it is below 90 % because the lines are off, the reason names that part, and doing what it says ("tap") always sets the part right,
 * without a try in vain; pushing back to where it was does as well. node test/arrows.js */
const { S, SP, LOOKS, load } = require('./lib.js'), { createGame } = require('../parts/game.js'), NAME = ['머리', '배', '발'], bad = [], other = {}, taps = {}, seen = {}; let n = 0;
for (const w of [390, 360]) { const V = load(w); for (const l of LOOKS) { const v = V[l.id]; if (!SP.patterns(l.look, v.geo).slice(1).length) continue;
  const g = createGame({ view: () => v }); g.run = Object.assign(g.fresh(), { room: l.spot.room }); g.goto(l.spot.id, l.i); while (g.phase !== 'paint') g.tick(.05); g.hold = true; const [z, ax, ay] = l.look.answer; if (z) { g.turn(); g.tick(.3); }
  const q = SP.project(v.geo, ax, ay); let A = null; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const x = Math.round(q[0]) + i, y = Math.round(q[1]) + j; if (!S.reachable(v.geo, z, x, y)) continue; const s = S.soakAll(v.bg, v.body, z, x, y, 'coarse').free; if (!A || s > A.s) A = { x, y, s }; }
  const P = S.soakAll(v.bg, v.body, z, A.x, A.y, 'fine').paints; if (!P.some(p => p.kind === 'pattern')) continue; seen[l.id] = seen[l.id] || 0;
  for (let d = 1; d <= 24; d++) for (let a = 0; a < 16; a++) { const x = Math.round(A.x + Math.cos(a * Math.PI / 8) * d), y = Math.round(A.y + Math.sin(a * Math.PI / 8) * d), no = t => bad.push(`${l.id} @${w} ${d} px, ${a}: ${t}`); if (!S.reachable(v.geo, z, x, y)) continue;
    g.paints = P.slice(); g.sliding = true; g.from0 = { x, y }; g.want = g.pos = { x, y }; g.help = null; g.free = true; g.reason = { kind: 'colour', part: 0 }; g.slideEnd(); g.tick(.1); if (g.phase !== 'paint' || g.score.shown >= 90) continue;
    const e = g.reason; if (e.kind !== 'line') { const k = l.id + ' ' + e.kind; other[k] = (other[k] || 0) + 1; continue; } n++; seen[l.id]++; if (e.text !== NAME[e.part] + ' 줄이 어긋났어요 · 톡!') no(e.text);
    const at = g.pos, had = g.paints.slice(), was = g.score.parts[e.part]; let k = 0; g.soak(e.part); if (!g.settledAt(e.part) || g.score.parts[e.part] < was) no('a tap does not set it right: ' + was + ' > ' + g.score.parts[e.part]);
    for (k = 1; k < 4 && g.reason && g.reason.kind !== 'place'; k++) { if (g.settledAt(g.reason.part)) no('told to tap in vain'); g.soak(g.reason.part); } const free = S.measure(v.bg, v.body, S.soakAll(v.bg, v.body, z, at.x, at.y, 'fine').paints, z, at.x, at.y).value; if (free >= 90 && g.score.shown < 90) no('not hidden after ' + k + ' taps: ' + g.score.shown); taps[k] = (taps[k] || 0) + 1;
    g.paints = had; g.pos = { x: A.x, y: A.y }; if (S.measure(v.bg, v.body, had, z, A.x, A.y).value < S.measure(v.bg, v.body, P, z, A.x, A.y).value - .1) no('pushing it back does not join the lines');
  } } }
if (Object.values(seen).some(v => !v) || !Object.keys(seen).length) bad.push('a striped look without one state to test ' + JSON.stringify(seen));
console.log(`${bad.length ? 'FAIL' : 'ok  '} ${n} states with lines that are off`, seen, 'taps until done', taps, 'below 90 % for another reason first', other, bad.slice(0, 12)); process.exit(bad.length ? 1 : 0);
