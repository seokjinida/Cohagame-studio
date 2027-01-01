/* node test/jumps.js 3|5 [runs] [what] : bots with human errors on the cloud sheets (3) and the lightning (5) */
const S = require('../parts/sim.js'), B = require('./bot.js'), { CFG, V } = S, dt = 1 / 60;
const med = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : NaN, avg = a => a.reduce((x, y) => x + y, 0) / (a.length || 1), pc = (a, b) => (a / (b || 1) * 100).toFixed(0) + '%';
const gauss = r => () => { let a = 0; for (let i = 0; i < 12; i++) a += r(); return a - 6; };
const SKILL = { good: { delay: .3, off: .8, redo: .25, ang: 8, look: .4, see: 1 }, new: { delay: .4, off: 1.8, redo: .45, ang: 18, look: .9, see: .8 } };
/* ---- jump 3 ---- */
const W = h => h.seats.length, cost = h => h.fit.n;
const CHOOSE = { easiest: h => -cost(h) * 10 + W(h), crowd: h => W(h) * 10 - cost(h), net: h => W(h) - cost(h) * 1.01 + h.fit.slack * .01, round: h => h.type === 'round' || h.type === 'ample' ? 1 : 0, long: h => h.type === 'longX' || h.type === 'longZ' ? 1 : 0, near: null, random: null };
function sheets(seed, o) {
  const s = S.create(seed, { jump: 3, variant: o.variant, start: o.start }), K = SKILL[o.skill || 'new'], r = S.rng(seed * 77 + 3), g = gauss(r), q = []; let sh = null, pick = null, bx = 0, bz = 0, think = 0, inp = { hold: false, x: 0, z: 0 }, busy = 0, seen = 0, ready = [], settle = -1, picks = [], wait = 0; const feel = 1 + g() * .15;
  while (s.state === 'fall' && s.t < 200) {
    const c = S.curSheet(s), H = c ? s.p.y - S.sheetY(s, c) : 999; q.push(S.glide(s)); while (q.length > K.delay / dt) q.shift();
    if (c !== sh) { sh = c; pick = null; if (settle >= 0) ready.push(settle); settle = -1; }
    if (c && H < CFG.J3.see) seen += dt;
    if (c && !pick && H < CFG.J3.see) { wait += dt; if (wait > K.look) { wait = 0; const fn = o.choose === 'mix' ? (r() < .6 ? CHOOSE.easiest : CHOOSE.crowd) : CHOOSE[o.choose]; const hs = c.holes.slice();
      if (o.choose === 'near') hs.sort((a, b) => Math.hypot(a.x - s.p.x, a.z - s.p.z) - Math.hypot(b.x - s.p.x, b.z - s.p.z)); else if (o.choose === 'random') hs.sort(() => r() - .5); else { const k = new Map(hs.map(h => [h, fn(h) + (r() > K.see ? g() * 2 : 0)])); hs.sort((a, b) => k.get(b) - k.get(a)); }
      pick = hs[0]; picks.push(c.holes.indexOf(pick)); bx = g() * K.off; bz = g() * K.off; pick.by = o.choose; c.best = Math.min(...c.holes.map(cost)); } }
    /* sees the shadow late, but knows roughly how far the own hand has moved it since */
    const far = () => { const now = S.glide(s), e = { x: q[0].x + (now.x - q[0].x) * feel, z: q[0].z + (now.z - q[0].z) * feel }, f = pick.type === 'ample' && !o.fitAll ? { x: 0, z: 0 } : pick.fit, near = Math.min(1, .35 + H / 150); return [pick.x + f.x + bx * near - e.x, pick.z + f.z + bz * near - e.z]; };
    if (inp.hold && pick) { const [dx, dz] = far(); if (dx * inp.x + dz * inp.z < .3) { inp = { hold: false, x: 0, z: 0 }; think = K.redo * .6; } }
    if ((think -= dt) <= 0) { think = K.redo; inp = { hold: false, x: 0, z: 0 };
      if (pick) { const [dx, dz] = far(), l = Math.hypot(dx, dz); if (l > 1.3) { const a = Math.atan2(dz, dx) + g() * K.ang / 57.3, m = S.clamp(l / 9, .2, 1); inp = { hold: true, x: Math.cos(a) * m, z: Math.sin(a) * m }; if (l > 3) settle = -1; } else if (settle < 0) settle = H; } }
    if (inp.hold) busy += dt; S.step(s, inp, dt); s.ev.length = 0;
  }
  return { s, busy, seen, ready, picks };
}
function row3(name, N, o) { let ok = 0; const n = [], t = [], lost = [], got = [], busy = [], zero = [], gap = [], ready = [], types = {}, beds = [];
  for (let i = 0; i < N; i++) { const x = sheets(i + 1, o), L = x.s.stats.log; if (x.s.state === 'won' && !x.s.stats.beds) ok++; beds.push(x.s.stats.beds || 0); n.push(S.count(x.s) - 1); t.push(x.s.t); L.forEach((q, j) => { lost.push(q.lost); got.push(q.got); zero.push(q.got ? 0 : 1); types[q.type] = (types[q.type] || 0) + 1; if (j) gap.push(q.t - L[j - 1].t); }); busy.push(x.busy / x.s.t); ready.push(...x.ready); }
  console.log(name.padEnd(34), 'goal in 7 sheets', pc(ok, N), ' friends', med(n), ' time', med(t).toFixed(0), ' lost/sheet', avg(lost).toFixed(2), ' got/sheet', avg(got).toFixed(2), ' missed the hole', pc(avg(zero), 1), ' steering', pc(avg(busy), 1), ' gap', Math.min(...gap).toFixed(1) + '-' + Math.max(...gap).toFixed(1), ' lined up', med(ready).toFixed(0) + 'm before', JSON.stringify(types)); }
/* ---- jump 5 ---- */
const moveAt = (s, f, c) => { const o = S.cellOff(c); return { id: f.id, real: f, v: f.v, cells: [[0, 0]], p: { x: f.p.x - o.x, y: f.p.y, z: f.p.z - o.z } }; };
function widthWith(s, f, c) { const pts = [...s.members.map(m => m.cell), ...f.cells.map(q => [q[0] + c[0], q[1] + c[1]])].map(S.cellOff); let w = 0; for (const a of pts) for (const b of pts) w = Math.max(w, Math.hypot(a.x - b.x, a.z - b.z)); return w; }
function places(s, f) { const used = new Set(s.members.map(m => m.cell.join())), out = new Map(); for (const o of S.openCells(s)) for (const k of f.cells) { const c = [o[0] - k[0], o[1] - k[1]]; if (!f.cells.some(q => used.has((q[0] + c[0]) + ',' + (q[1] + c[1])))) out.set(c.join(), c); } return [...out.values()]; }
function storm(seed, o) {
  const s = S.create(seed, { jump: 5, variant: o.variant || 'design' }), c = S.camCreate(), K = SKILL[o.skill || 'new'], r = S.rng(seed * 53 + 9), g = gauss(r), b = B.make(seed, o.skill === 'good' ? { look: .4 } : { delay: .4, sizeErr: .3, pxErr: 12, feelErr: .25, motor: .1, look: .9 }); let cur = null, cell = null, t9 = 0, order = [], dodge = null, seeB = 0, hist = [], stable = [0, 0, 0, 0], widths = [], first = 0, reached = 0;
  while (s.state === 'fall' && s.t < 130) {
    const fr = s.friends.filter(f => !f.held && !f.fly && f.pull < 0); if (!fr.includes(cur)) cur = null;
    if (!cur && fr.length && !s.friends.some(f => f.pull >= 0 && !f.held)) { const d = f => Math.hypot(f.p.x - s.p.x, f.p.z - s.p.z) + .5 * Math.abs(f.p.y - s.p.y); cur = fr.sort((x, y) => o.order === 'big' ? y.cells.length - x.cells.length || d(x) - d(y) : o.order === 'small' ? x.cells.length - y.cells.length || d(x) - d(y) : d(x) - d(y))[0]; cell = null; order.push(cur.cells.length); }
    let a = { hold: false, x: 0, z: 0 }, T = null;
    if (cur) { if (!cell) { const ps = places(s, cur); cell = o.face === 'round' ? ps.sort((x, y) => widthWith(s, cur, x) - widthWith(s, cur, y))[0] : o.face === 'long' ? ps.sort((x, y) => widthWith(s, cur, y) - widthWith(s, cur, x))[0] : S.bestCell(s, cur); } T = moveAt(s, cur, cell); }
    S.camStep(c, s, cur, 'C', B.W / B.H, dt); a = b.act(s, c, T, s.t, dt);
    if (cur) { hist.push([s.t, cur.id, (S.bestCell(s, cur, { ...s.p, ...S.glide(s) }) || []).join()]); }
    if (s.bolt && o.dodge !== false) { if (dodge === null) { dodge = r() < .15 ? 9 : .7 * Math.exp(.3 * g()); seeB = s.t; } if (s.t - s.bolt.t0 > dodge) { const hits = (x, z) => s.members.filter(m => m.who && Math.hypot(s.p.x + m.off.x + x - s.bolt.x, s.p.z + m.off.z + z - s.bolt.z) <= CFG.J5.r + .6).length, gl = S.glide(s); if (hits(gl.x - s.p.x, gl.z - s.p.z)) { let best = null, bn = 99; for (let i = 0; i < 8; i++) { const an = i * .785, n = hits(Math.cos(an) * 5, Math.sin(an) * 5) + r() * .1; if (n < bn) { bn = n; best = an; } } a = { hold: true, x: Math.cos(best + g() * .2), z: Math.sin(best + g() * .2) }; } } } else if (!s.bolt) dodge = null;
    S.step(s, a, dt); for (const e of s.ev.splice(0)) if (e.k === 'catch') { widths.push(S.shape(s).w); if (!first) first = s.t; const last = hist.filter(h => h[1] === e.id), f = s.members.length, fin = last.length && last[last.length - 1][2]; const te = last.length && last[last.length - 1][0]; for (const [i, back] of [[0, .5], [1, 1.5]]) { const h = last.filter(h => h[0] <= te - back).pop(); if (h) { stable[i * 2]++; if (h[2] === fin) stable[i * 2 + 1]++; } } hist = []; }
    if (!t9 && s.boltT !== -1 && S.count(s) > CFG.J5.goal) { t9 = s.t; if (o.stopAt9) S.finish(s); }
  }
  return { s, t9, order: order.join(''), stable, w: S.shape(s).w, widths, first };
}
function row5(name, N, o) { let win = 0, all = 0, hits = 0, bolts = 0, lost = 0, bumps = 0; const t9 = [], ta = [], ord = {}, w = [], st = [0, 0, 0, 0], first = [];
  for (let i = 0; i < N; i++) { const x = storm(i + 1, o); if (x.t9) { win++; t9.push(x.t9); } if (S.count(x.s) === 12) { all++; ta.push(x.s.t); } hits += x.s.stats.hits || 0; bolts += x.s.stats.bolts || 0; lost += x.s.stats.boltLost || 0; bumps += x.s.stats.bumps; ord[x.order.slice(0, 4)] = (ord[x.order.slice(0, 4)] || 0) + 1; w.push(x.w); x.stable.forEach((v, j) => st[j] += v); first.push(x.first); }
  console.log(name.padEnd(30), '9 friends', pc(win, N), 'at', med(t9).toFixed(0) + 's', ' all 11', pc(all, N), 'at', med(ta).toFixed(0) + 's', ' first', med(first).toFixed(1), ' bumps', (bumps / N).toFixed(1), ' bolts', (bolts / N).toFixed(1), 'hit', pc(hits, bolts), 'people lost/hit', (lost / (hits || 1)).toFixed(1), ' width', med(w).toFixed(0), ' place foretold .5s', pc(st[1], st[0]), '1.5s', pc(st[3], st[2]), ' orders', Object.keys(ord).length, JSON.stringify(Object.entries(ord).sort((a, b) => b[1] - a[1]).slice(0, 4))); }
module.exports = { sheets, storm, moveAt };
if (require.main === module) { const [, , j = '3', n = '60', what = 'all'] = process.argv, N = +n;
  if (j === '3') for (const variant of what === 'all' ? ['design', 'fixed'] : [what]) { console.log('--', variant); for (const c of ['easiest', 'crowd', 'net', 'mix', 'random', ...(variant === 'fixed' ? ['round', 'long'] : [])]) row3(c + ' (new player)', N, { variant, choose: c }); row3('net (practised)', N, { variant, choose: 'net', skill: 'good' });
    /* does my shape change my way? same sheets, different starting star */
    let same = 0, all = 0, diff = 0; for (let i = 1; i <= N; i++) { const a = sheets(i, { variant, choose: 'net', skill: 'good', start: 'line' }), b = sheets(i, { variant, choose: 'net', skill: 'good', start: 'round' }); for (let k = 0; k < 7; k++) { all++; if (a.picks[k] !== b.picks[k]) diff++; } } console.log('   line start vs round start: different hole', pc(diff, all)); }
  else { for (const [n, o] of [['nearest, new', {}], ['big first, new', { order: 'big' }], ['small first, new', { order: 'small' }], ['nearest, keeps round', { face: 'round' }], ['nearest, makes long', { face: 'long' }], ['nearest, ignores lightning', { dodge: false }], ['long, ignores lightning', { face: 'long', dodge: false }], ['nearest, practised', { skill: 'good' }]].slice(...(what[0] === 'a' ? [0, 4] : what[0] === 'b' ? [4, 8] : [0, 8]))) row5(n, N, { variant: what.includes('hot') ? 'hot' : 'design', ...o }); } }
