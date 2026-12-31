/* the players of design.md ("봇 검증"). They run in Node on the baked backgrounds (bots.js) and inside the real page (pace.js).
 * st: { g, V: {bg, body, geo, solver, start}, r (random), wait(s) -> still painting?, alive() } */
(function (root) {
'use strict';
const S = root.BlendSim || require('../parts/sim.js'), CFG = S.CFG;
function rng(seed) { let a = seed * 0x9E3779B1 >>> 0; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; r.n = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r()); r.log = (m, s) => m * Math.exp(s * r.n()); return r; }
const ok = st => st.g.score.shown >= CFG.pass, H = st => st.V.body.H;
const slide = (st, x, y) => { st.g.slide(x, y); st.g.slideEnd(); st.slides++; }, soak3 = st => { for (let q = 0; q < 3; q++) st.g.soak(q); }, turn = st => { st.g.turn(); st.turns = (st.turns || 0) + 1; };
const worst = g => g.score.lost.indexOf(Math.max(...g.score.lost));

/* the "sharp eyes" gift: parts over one single colour glitter while the body is pushed. An assumption, not a measurement of people: 8 slides of 10 the
 * player heeds it, feels about within .07 H of a likely place, and as long as not all three parts glitter keeps the finger down and goes on to the next one. */
const glitter = (st, p) => { const { g, r } = st, R = H(st) * .07; let b = null; for (let k = 0; k < 14; k++) { const x = p.x + (k ? (r() * 2 - 1) * R : 0), y = p.y + (k ? (r() * 2 - 1) * R : 0); g.slide(x, y); const n = g.clear ? g.clear.filter(Boolean).length : 0; if (!b || n > b.n) b = { n, x, y }; if (n === 3) break; } g.slide(b.x, b.y); return b.n; };
/* o: pace; eye = how far off a guess at a place is (%p); here = how often the first try is where it stands; poses: which ways round it knows */
const novice = (o = {}) => st => {
  const { r, g, V } = st, f = (st.person || 1) * (o.pace || 1), eye = o.eye || 12, T = g.spot.teach, poses = o.poses || [0, 1], tried = [], w = (m, s) => st.wait(r.log(m, s || .3) * f), aim = (p, s) => slide(st, p.x + r.n() * s * H(st), p.y + r.n() * s * H(st));
  V.solver.step(); if (!w(4.0) || T && !st.wait((3 + r()) * f)) return;
  const rank = () => V.solver.places.filter(p => p.v >= 62 && poses.includes(p.pose) && !(tried.includes(p) && r() < .8)).map(p => ({ p, v: p.v + r.n() * eye })).sort((a, b) => b.v - a.v).map(q => q.p);
  const near = (x, y, z) => V.solver.places.find(p => p.pose === z && Math.hypot(p.x - x, p.y - y) < H(st) * .12), nearest = () => { const p = near(g.pos.x, g.pos.y, g.pose); return p && p.v >= 88 ? p : null; };
  const go = (p, s) => { if (p.pose !== g.pose) { if (!w(1.6, .2)) return; turn(st); if (g.help && !st.blindHelp) return; } if (Math.hypot(p.x - g.pos.x, p.y - g.pos.y) > 6) { if (!w(2.2, .2)) return; aim(p, s || .037); } return true; };
  let plan = null, cur = null, fresh = true;                 // fresh: at a new place, not soaked here yet
  if (T || r() < (o.here === undefined ? .12 : o.here)) { cur = { x: g.pos.x, y: g.pos.y, pose: g.pose, stay: true }; if (T === 'turn') { if (!w(1.6, .2)) return; turn(st); } if (T === 'slide') { const p = V.solver.places[0]; if (!go(p)) return; cur = p; } }
  if (!poses.includes(0) && g.pose === 0) { if (!w(1.6, .2)) return; turn(st); }
  const gold = r() < .2, last = { n: 0 };
  while (st.alive()) {
    if (ok(st)) { if (w(1.1, .4) && (!gold || g.score.shown >= 97 || st.wait(2.5 * f)) && ok(st)) st.ice(); continue; }
    if (g.help && !st.blindHelp) { if (last.h !== g.help) { last.h = g.help; if (!w(1.5)) continue; } if (g.pose !== g.help.pose) { if (!w(1.2, .2)) continue; turn(st); } if (Math.hypot(g.pos.x - g.help.x, g.pos.y - g.help.y) >= 3) { if (!w(1.8, .2)) continue; aim(g.help, .04); continue; } if (!w(1.6, .25)) continue; soak3(st); continue; }          // the dotted place: turn, push there, tap the three parts
    const R = g.reason;
    if (R && R !== last.r) { last.r = R; if (!w(2.6)) continue; plan = null; if (R.kind === 'place' && !nearest()) { if (cur) tried.push(cur); cur = null; } if (g.help && !st.blindHelp) continue; }
    const A = R && R.kind === 'place' && !g.help && !st.blindHelp && g.lesson;                  // the arrow (or the glowing turn button) after being seen: 8 of 10 times it is followed
    if (!cur && A && (A.type === 'toward' || A.type === 'turn') && r() < .8) {
      if (A.type === 'turn') { if (!w(1.4, .2)) continue; turn(st); continue; }
      const m = A.move, side = Math.abs(m.y) > Math.abs(m.x) ? [0, Math.sign(m.y)] : [Math.sign(m.x), 0], q = rank().filter(p => p.pose === g.pose && (p.x - g.pos.x) * side[0] + (p.y - g.pos.y) * side[1] > .06 * H(st)).slice(0, 4).sort((a, b) => Math.hypot(a.x - g.pos.x, a.y - g.pos.y) - Math.hypot(b.x - g.pos.x, b.y - g.pos.y))[0];   // it only shows the side: the nearest likely place there
      if (!w(2.0, .25)) continue; if (q) { aim(q, .037); cur = q; } else { aim({ x: g.pos.x + side[0] * .2 * H(st), y: g.pos.y + side[1] * .2 * H(st) }, .03); cur = { x: g.pos.x, y: g.pos.y, pose: g.pose }; } fresh = true; last.n = 0; continue;
    }
    if (!cur) { if (!plan || !plan.length) { plan = rank(); if (!plan.length) { tried.length = 0; plan = rank(); if (!plan.length) { st.wait(1); continue; } } } if (g.run.gifts.includes('keen') && r() < .8) {
        const z = plan[0].pose, l = plan.filter(p => p.pose === z); if (z !== g.pose) { if (!w(1.6, .2)) continue; turn(st); if (g.help && !st.blindHelp) continue; } if (!w(2.2, .2)) continue; let hit = null; st.slides++;
        for (const p of l) { if (g.help && !st.blindHelp) break; plan.splice(plan.indexOf(p), 1); const e = .037 * H(st), n = glitter(st, { x: p.x + r.n() * e, y: p.y + r.n() * e }); if (!w(1.3, .25)) break; if (n === 3) { hit = p; break; } tried.push(p); } if (g.phase !== 'paint') continue; g.slideEnd(); if (!hit) continue; cur = hit; fresh = true; last.n = 0; continue;
      }
      const p = plan.shift(); if (!go(p)) continue; cur = p; fresh = true; last.n = 0; }
    if (fresh) { if (!w(2.1, .25)) continue; soak3(st); fresh = false; continue; }
    const p = nearest();
    if (p && last.n < 5) {                                  // right place, a little off
      last.n++; if (!w(1.3, .4) || !st.wait(1.7 * f)) continue; aim(p, .025);
      if (ok(st) || g.help && !st.blindHelp) continue; const free = S.soakAll(V.bg, V.body, g.pose, g.pos.x, g.pos.y).soaks[worst(g)].share, own = g.score.parts[worst(g)]; if (r() < .3 || free > own + 12) { if (st.wait(1.2 * f)) g.soak(worst(g)); } continue;
    }
    if (!w(1.6, .4)) continue; tried.push(cur); cur = null; if (R && tried.length % 3 === 0) plan = null;       // after a few misses, looks at the whole picture again
  }
};
const place = st => { const { V, r, g } = st, b = S.bounds(V.geo, g.pose); for (;;) { const x = b.x0 + r() * (b.x1 - b.x0), y = b.y0 + r() * (b.y1 - b.y0); if (S.reachable(V.geo, g.pose, x, y)) return [x, y]; } };
const PLAYERS = {
  novice: novice(), keen: novice({ eye: 10 }), clumsy: novice({ eye: 15, here: .25 }), oneStance: novice({ poses: [0] }), alwaysLying: novice({ poses: [1] }),
  random: st => { while (st.alive()) { if (!st.wait(3)) continue; if (st.g.spot.turn && st.r() < .25) turn(st); slide(st, ...place(st)); soak3(st); if (ok(st)) st.ice(); } },
  stay: st => { if (!st.wait(2)) return; soak3(st); if (ok(st)) st.ice(); if (!st.g.spot.turn || !st.wait(2)) { while (st.alive()) st.wait(5); return; } turn(st); if (!st.wait(1)) return; if (ok(st)) st.ice(); soak3(st); if (ok(st)) st.ice(); while (st.alive()) st.wait(5); },
  meterOnly: st => { while (st.alive()) { if (!st.wait(3)) continue; const { g } = st, v = g.score.value, P = g.paints.slice(), o = g.pos, z = g.pose; if (g.spot.turn && st.r() < .25) turn(st); slide(st, ...place(st)); soak3(st); if (g.score.value <= v) { g.paints = P; g.pose = z; g.slide(o.x, o.y); g.sliding = false; } if (ok(st)) st.ice(); } },
  skilled: st => { const { g, V, r } = st, f = st.person || 1, p = V.solver.places[0], s = .02 * H(st); st.wait(2.2 * r.log(1, .2) * f); while (st.alive()) { if (g.pose !== p.pose) { turn(st); if (!st.wait(.7 * f)) return; } slide(st, p.x + r.n() * s, p.y + r.n() * s); if (!st.wait(1.2 * f)) return; soak3(st); if (!st.wait(.9 * f)) return; for (let k = 0; k < 4 && !ok(st); k++) { slide(st, p.x + r.n() * s, p.y + r.n() * s); if (!st.wait(.8 * f)) return; if (k === 2) soak3(st); } if (ok(st)) st.ice(); } },
  /* seen at every single snack: the belly must still fill up */
  unlucky: st => { const { g, V } = st, p = V.solver.places[0]; while (st.alive()) { if (!g.free && !g.spot.teach) { st.wait(1); continue; } if (!st.wait(6)) return; if (g.pose !== p.pose) { turn(st); st.wait(.5); } g.slide(p.x, p.y); g.slideEnd(); soak3(st); g.slide(p.x, p.y); g.slideEnd(); if (ok(st)) st.ice(); } },
  waiting: st => { while (st.alive()) st.wait(5); }
};
/* one whole run. tick(dt) moves the game; returns what happened with the times */
function wholeRun(g, seed, who, tick, view) {
  const r = rng(seed * 131 + 7), person = r.log(1, .13), log = [], play = PLAYERS[who || 'novice'], dt = .05; let cur = null; const limit = 3000, step = () => { const p = g.phase, l = g.spot && g.spot.id + g.look; tick(dt); if (g.phase !== p) log.push([+g.run.time.toFixed(2), g.phase, g.spot ? g.spot.id : '', g.look, g.score.shown, g.run.room]); };
  const st = { g, r, person, slides: 0, get V() { return view(g); }, ice: () => { const s = g.spot; g.ice(); log.push([+g.run.time.toFixed(2), 'gaze', s.id, g.look, g.score.shown, g.run.room]); }, wait: s => { for (let t = 0; t < s && g.phase === 'paint'; t += dt) step(); return g.phase === 'paint'; }, alive: () => g.phase === 'paint' && g.spot.id + g.look === cur && g.run.time < limit };
  g.start(); let next = 0;
  while (g.phase !== 'done' && g.run.time < limit) {
    if (g.phase === 'paint') { cur = g.spot.id + g.look; play(st); continue; }
    if (g.phase === 'room') { const l = g.left(), S0 = root.BlendSpots || require('../parts/spots.js'), t = r.log(3.2, .3) * person; for (let q = 0; q < t; q += dt) step(); const wt = l.map(id => [0, 1.1, 1.1, .9][S0.spot(id).value]); let k = r() * wt.reduce((a, b) => a + b, 0), i = 0; while (i < l.length - 1 && (k -= wt[i]) > 0) i++; g.choose(l[i]); log.push([+g.run.time.toFixed(2), 'arrive', l[i], 0, 0, g.run.room]); continue; }
    if (g.phase === 'gift') { const t = 3 * person; for (let q = 0; q < t; q += dt) step(); const o = g.offers(); g.gift(st.gift && o.includes(st.gift) ? st.gift : o[r() * o.length | 0]); log.push([+g.run.time.toFixed(2), g.phase, '', 0, 0, g.run.room]); continue; }
    step();
  }
  return { log, done: g.phase === 'done', time: g.run.time, seen: g.run.seen, refilled: g.run.refilled, slides: st.slides, got: g.run.got, gifts: g.run.gifts };
}
root.BlendPlayers = { PLAYERS, rng, wholeRun };
if (typeof module !== 'undefined' && module.exports) module.exports = root.BlendPlayers;
})(typeof globalThis !== 'undefined' ? globalThis : this);
