/* bots on L2, L6, C4, S5 with the real rules (game.js) and the baked real backgrounds.
 * node test/bots.js [seeds=120]   Every spot is played alone from its start until it is eaten or 5 minutes pass.
 * Each bot runs in its own process. */
const { S, SP, load, rng } = require('./lib.js'), { createGame } = require('../parts/game.js'), CFG = S.CFG;
const N = +process.argv[2] || 120, views = load(390), IDS = ['L2', 'L6', 'C4', 'S5'], CAP = 300, ONLY = process.argv[3];
if (process.env.STEPS) CFG.steps = +process.env.STEPS;
const DECOY = { L2: .05, L6: .20, C4: .05, S5: .20 };

function play(id, seed, bot, blind) {
  const r = rng(seed * 97 + id.charCodeAt(0) * 7 + id.charCodeAt(1)), V = views[id], spot = { ...V.spot }; if (blind) spot.teach = null;       // lessons stop the clock; a bot that ignores them gets no free time
  const g = createGame({ spots: [spot], view: () => V, blind, on: (t, d) => { if (t === 'verdict') looks.push({ pass: d, shown: g.score.shown, by: g.knock ? 'clock' : 'ice' }); } }), looks = [];
  g.start(); let T = 0; const st = { V, r, g, slides: 0, paints: 0 };
  const step = dt => { g.tick(dt); T += dt; };
  while (g.phase === 'arrive') step(.05);
  st.wait = s => { const n = looks.length; for (let t = 0; t < s && g.phase === 'paint'; t += .05) step(.05); while (g.phase !== 'paint' && g.phase !== 'eat' && g.phase !== 'done') step(.05); return looks.length === n && g.phase === 'paint'; };
  st.paint = (x, y, part) => { g.pick(x, y); st.paints++; const c = g.centre(); return g.apply(part, c.x, c.y); };
  st.slide = (x, y) => { g.slide(x, y); g.slideEnd(); st.slides++; };
  st.ice = () => { g.ice(); st.wait(.1); };
  st.ok = () => g.score.shown >= CFG.pass; st.alive = () => g.phase === 'paint' && T < CAP; st.looks = looks; st.time = () => T;
  bot(st); return { looks, pass: looks.some(l => l.pass), T, slides: st.slides, paints: st.paints, pieces: g.pieces };
}
const PAL = {}; for (const id of IDS) { const v = views[id]; PAL[id] = S.palette(v.bg, v.body, v.geo, { x: 0, y: 0 }, 12, 3); }
/* a visible point whose colour suits this part here (what the eye sees right beside the part) */
const GRID = {};
function beside(st, part) {
  const { V, g } = st, c = g.centre(), H = V.body.H, yc = [-.35, 0, .35][part] * H, id = g.spot.id;
  if (!GRID[id]) { GRID[id] = []; for (let y = 14; y < V.bg.h - 40; y += 10) for (let x = 14; x < V.bg.w - 14; x += 10) { const p = S.pickAt(V.bg, x, y), k = PAL[id].findIndex(q => q.paint.kind === p.kind && (p.kind === 'pattern' || S.dist(q.paint.lab, p.lab) < 3)); GRID[id].push({ x, y, k }); } }
  const val = PAL[id].map(q => S.partSum(V.bg, V.body.coarse, part, q.paint, c.x, c.y));
  let best = null; for (const { x, y, k } of GRID[id]) { if (k < 0) continue; const v = val[k] - Math.hypot(x - c.x, y - c.y - yc) * .15; if (best && v <= best.v || V.body.contains(x - c.x, y - c.y) || V.body.contains(x - c.x + 14, y - c.y) || V.body.contains(x - c.x - 14, y - c.y)) continue; best = { v, x, y }; }
  return best;
}
const press = (st, p, s) => { const { r, V, g } = st, c = g.centre(); for (let k = 0; k < 9; k++) { const x = p.x + r.n() * s, y = p.y + r.n() * s; if (x > 2 && y > 2 && x < V.bg.w - 2 && y < V.bg.h - 2 && !V.body.contains(x - c.x, y - c.y)) return [x, y]; } return [p.x, p.y]; };

/* the design's novice; uses the picture and the on-screen guidance only */
const novice = pace => st => {
  const { r, g, V } = st, f = pace * r.log(1, .13), id = g.spot.id, gold = r() < .2;
  let blind = false, first = true;
  const paintPart = part => {
    if (!st.wait(3.0 * f * r.log(1, .25))) return false;
    const p = beside(st, part); let [x, y] = press(st, p, 9), to = part;
    if (r() < .06) to = (part + 1 + (r() * 2 | 0)) % 3;
    if (r() < DECOY[id]) { const q = PAL[id][r() * PAL[id].length | 0]; x = q.x; y = q.y; if (V.body.contains(x - g.centre().x, y - g.centre().y)) [x, y] = [p.x, p.y]; st.paint(x, y, to); if (!st.wait(1.5 * f)) return false; if (st.ok()) return true; [x, y] = press(st, beside(st, part), 9); st.paint(x, y, part); return true; }
    st.paint(x, y, to); if (to !== part && !st.ok()) { if (!st.wait(1.5 * f)) return false; st.paint(...press(st, beside(st, part), 9), part); } return true;
  };
  const finish = () => { if (!st.wait(1.2 * r.log(1, .4) * f + (gold ? 4 : 0))) return; if (st.ok()) { st.ice(); } };
  st.wait(4.0 * f * r.log(1, .3) + (V.spot.teach ? 4 : 0));
  while (st.alive()) {
    if (st.ok()) { finish(); continue; }
    const R = g.reason;
    if (R && !blind) {
      if (!st.wait(5.5 * f * r.log(1, .25) * (first ? 1 : .6))) { first = true; continue; } first = false; if (r() < .1) { blind = true; continue; }
      const q = g.reason; if (!q) continue;
      if (q.arrow) st.slide(g.off.x + q.arrow.x + r.n() * 7, g.off.y + q.arrow.y + r.n() * 7); else if (q.ring) st.paint(...press(st, q.ring, 6), q.part); continue;
    }
    const bare = g.paints.findIndex(p => !p); if (bare >= 0) { paintPart(bare); continue; }
    // all painted and still showing: a border is off, or a colour is
    if (!st.wait(2.0 * f * r.log(1, .4))) continue;
    if (r() < .15) { paintPart(r() * 3 | 0); continue; }
    if (!st.wait(2.2 * f)) continue;
    const s = S.bestShift(V.bg, V.body, g.paints, V.geo, g.off);
    if (s.v >= CFG.pass) st.slide(s.x + r.n() * 7, s.y + r.n() * 7);
    else {                               // no place fits these paints: try somewhere that looks tidier, then repaint what is off
      let b = null; for (let y = V.geo.range.y0; y <= V.geo.range.y1; y += 6) { const q = S.bestPaintAt(V.bg, V.body, PAL[id], V.geo, g.off.x, y, V.body.coarse).v + r.n() * 14; if (!b || q > b.q) b = { q, y }; }
      st.slide(g.off.x + r.n() * 7, b.y + r.n() * 7);
      for (let k = 0; k < 3 && st.alive() && !st.ok(); k++) { let w = 0; g.score.parts.forEach((p, i) => { if (p < g.score.parts[w]) w = i; }); if (g.score.parts[w] > 80) break; if (!paintPart(w)) break; }
    }
    blind = false;
  }
};
const any = st => { const { V, r, g } = st, c = g.centre(); for (;;) { const x = 4 + r() * (V.bg.w - 8), y = 4 + r() * (V.bg.h - 8); if (!V.body.contains(x - c.x, y - c.y)) return [x, y]; } };
const place = st => { const { V, r } = st, q = V.geo.range; return [q.x0 + r() * (q.x1 - q.x0), q.y0 + r() * (q.y1 - q.y0)]; };
const BOTS = {
  novice: novice(1), slow: novice(1.15), quick: novice(.8),
  random: st => { while (st.alive()) { if (!st.wait(2)) continue; const [x, y] = any(st); st.paint(x, y, st.r() * 3 | 0); st.slide(...place(st)); if (st.ok()) st.ice(); } },
  oneColour: st => { st.wait(3); while (st.alive() && st.looks.length < 3) { const p = beside(st, st.r() * 3 | 0); for (let q = 0; q < 3; q++) st.paint(p.x, p.y, q); if (st.ok()) st.ice(); if (st.g.fails >= CFG.freeFails && st.time() > 120) break; st.wait(4); } },
  noSlide: st => { while (st.alive()) { for (let q = 0; q < 3 && st.wait(1.5); q++) { const p = beside(st, q); st.paint(p.x, p.y, q); } if (st.ok()) st.ice(); if (st.time() > 120) break; } },
  meterOnly: st => { while (st.alive()) { if (!st.wait(1.5)) continue; const { g } = st, v = g.score.value, P = g.paints.slice(), o = g.off; if (st.r() < .5) st.paint(...any(st), st.r() * 3 | 0); else st.slide(...place(st)); if (g.score.value <= v) { g.paints = P; g.off = o; g.slide(o.x, o.y); } if (st.ok()) st.ice(); } },
  skilled: st => { const { g, V, r } = st, A = V.spot.looks[0].answer, H = V.body.H; while (st.alive()) { if (!st.wait(1.2)) continue; const o = { x: A.shift[0] * H, y: -A.shift[1] * H }; st.slide(o.x + r.n() * 4, o.y + r.n() * 4); for (let q = 0; q < 3 && st.wait(.9); q++) { const p = SP.project(V.geo, ...A.pick[q], 0); st.paint(...press(st, { x: p[0], y: p[1] }, 4), q); } if (!st.ok()) { st.wait(.8); st.slide(g.off.x + r.n() * 4, g.off.y + r.n() * 4); } if (st.ok()) st.ice(); } },
  waiting: st => { while (st.alive() && st.time() < 200) st.wait(5); }
};
const pc = (a, b) => b ? (a / b * 100).toFixed(1) + '%' : '-', lines = [], med = a => a.length ? a.sort((x, y) => x - y)[a.length >> 1] : NaN, out = {};
function run(name) { out[name] = { l: 0, p: 0, f: 0, n: 0, c: 0 }; const row = [];
  for (const id of IDS) { const R = []; for (let s = 1; s <= N; s++) R.push(play(id, s, BOTS[name], !/novice|slow|quick/.test(name)));
    const l = R.reduce((a, q) => a + q.looks.length, 0), p = R.filter(q => q.pass).length, f = R.filter(q => q.looks[0] && q.looks[0].pass).length; Object.assign(out[name], { l: out[name].l + l, p: out[name].p + p, f: out[name].f + f, n: out[name].n + R.length }); out[name].c += R.reduce((a, q) => a + q.looks.filter(k => !k.pass).length, 0) / R.length;
    row.push(`${id} first ${pc(f, R.length)} looks ${pc(p, l)} eaten ${pc(p, R.length)} med ${med(R.filter(q => q.pass).map(q => q.T)).toFixed(0)}s`); }
  const o = out[name]; lines.push(name.padEnd(10) + ` first look ${pc(o.f, o.n)} | per look ${pc(o.p, o.l)} | seen per 4 spots ${o.c.toFixed(2)}`); row.forEach(q => lines.push('            ' + q)); }
if (ONLY) { run(ONLY); process.send({ out: out[ONLY], lines }); process.exit(0); }
const { fork } = require('child_process');
Promise.all(Object.keys(BOTS).map(b => new Promise(ok => fork(__filename, [N, b]).on('message', m => { out[b] = m.out; ok(m.lines); })))).then(all => { all.forEach(l => console.log(l.join('\n'))); limits(); });
function limits() {
const rate = n => out[n].p / Math.max(1, out[n].l), first = n => out[n].f / out[n].n; let bad = 0; const lim = (n, c, v) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n + ': ' + v); };
console.log('\nlimits of the design');
lim('novice eats every spot (100%)', out.novice.p === out.novice.n, pc(out.novice.p, out.novice.n));
lim('random: passed looks <= 5% (first looks)', first('random') <= .05, pc(out.random.f, out.random.n)); lim('random: passed looks <= 5% (all looks)', rate('random') <= .05, pc(out.random.p, out.random.l));
lim('one colour fails on >= 90% of the spots', out.oneColour.p <= .1 * out.oneColour.n, pc(out.oneColour.n - out.oneColour.p, out.oneColour.n)); lim('no sliding: 0%', out.noSlide.p === 0, pc(out.noSlide.p, out.noSlide.n));
lim('meter only: first looks <= half of the novice', first('meterOnly') <= first('novice') / 2, `${pc(out.meterOnly.f, out.meterOnly.n)} vs ${pc(out.novice.f, out.novice.n)}`); lim('meter only: all looks <= half of the novice', rate('meterOnly') <= rate('novice') / 2, `${pc(out.meterOnly.p, out.meterOnly.l)} vs ${pc(out.novice.p, out.novice.l)}`);
lim('skilled: >= 95%', rate('skilled') >= .95, pc(out.skilled.p, out.skilled.l)); lim('waiting: 0%', out.waiting.p === 0, pc(out.waiting.p, out.waiting.n));
process.exit(bad ? 1 : 0);
}
