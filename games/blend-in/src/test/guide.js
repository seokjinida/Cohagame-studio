/* whoever only does what the lesson says always gets through: the four lesson places, from any place and pose, with any part already soaked wrong.
 * Pushes land up to 7 px off, like a finger. node test/guide.js [tries=400] */
const { S, LOOKS, load } = require('./lib.js'), { rng } = require('./players.js'), { createGame } = require('../parts/game.js'), V = load(390), W = load(360), N = +process.argv[2] || 150; let bad = 0;
for (const [w, set] of [[390, V], [360, W]]) for (const l of LOOKS.filter(l => l.spot.teach)) {
  const v = set[l.id], r = rng(l.id.charCodeAt(0) + w), steps = []; let fail = 0, stuck = '', wrongTap = 0;
  for (let k = 0; k < N; k++) {
    const g = createGame({ view: () => v }); g.run = Object.assign(g.fresh(), { room: l.spot.room }); g.goto(l.id, 0); while (g.phase !== 'paint') g.tick(.05); g.hold = true;
    const push = (x, y) => { g.slide(x, y); g.slideEnd(); };
    if (k) { if (l.spot.turn && r() < .5) { g.turn(); g.tick(.2); } const b = S.bounds(v.geo, g.pose); let x, y; do { x = b.x0 + r() * (b.x1 - b.x0); y = b.y0 + r() * (b.y1 - b.y0); } while (!S.reachable(v.geo, g.pose, Math.round(x), Math.round(y))); push(x, y); for (let q = 0; q < 3; q++) if (r() < .3) g.soak(q); const c = S.bounds(v.geo, g.pose); if (r() < .5) push(c.x0 + r() * (c.x1 - c.x0), c.y0 + r() * (c.y1 - c.y0)); }
    let n = 0; const log = []; for (; n < 25 && !(g.score.shown >= 90); n++) {
      g.tick(.05); const L = g.lesson; if (!L) { log.push('none'); break; } log.push(L.type); if (L.type === 'tap') { if (S.soak(v.bg, v.body, g.pose, g.pos.x, g.pos.y, L.part).kinds > 1 && S.soakAll(v.bg, v.body, g.pose, g.pos.x, g.pos.y).free < 90) wrongTap++; g.soak(L.part); } else if (L.type === 'turn') { g.turn(); g.tick(.2); } else if (L.move) { const q = Math.min(1, Math.hypot(L.move.x, L.move.y) / 14); push(g.pos.x + L.move.x + (r() * 2 - 1) * 5 * q, g.pos.y + L.move.y + (r() * 2 - 1) * 5 * q); } else break;
    }
    if (g.score.shown < 90) { fail++; stuck = stuck || log.join(' ') + ' ' + g.score.shown + '%'; } else steps.push(n);
  }
  steps.sort((a, b) => a - b); if (fail || wrongTap) bad++; console.log(`${fail || wrongTap ? 'FAIL' : 'ok  '} ${l.id} @${w}: ${N - fail}/${N} hidden, steps median ${steps[steps.length >> 1]}, most ${steps[steps.length - 1]}; told to tap over several colours ${wrongTap}${stuck ? '; ' + stuck : ''}`);
}
process.exit(bad ? 1 : 0);
