/* Pure rules: no DOM, no three.js. Runs in the page (window.SIM) and in node (module.exports).
   Axes: x right on screen, y up, z toward the camera (away is -z; the camera never yaws or rolls).
   Frame: y is height in a frame falling at CFG.fallFriend, so a calm friend hangs still and v is the relative speed.
   Every gameplay number lives in CFG and follows design.md. */
(function (root) {
'use strict';
const CFG = {
  fallFriend: 50, dive: 22, fallSpread: 44, tiltMax: 75,
  accDive: 20, accBrake: 14, accSide: 28, heavy: .015, tiltT: .10, poseT: .10,
  dragDead: 12, dragPx: 78,
  catchSide: 4, catchY: 6, vCatch: 12, vEasy: 14, window: [0, .56, .56, .5, .5, .54, .5], easyN: 2, pullT: .35,
  bumpR: 2.5, bumpUp: 10, bumpSide: 6, stun: .7, bumpPush: 5, assistR: 5, assist: 3,
  perfect: .10, pushV: 6, pushK: 1.6,                      /* let go right at the hoop: friends shove me on the next press */
  /* a friend I went past never stays above or beside me: it shoots down and waits below again */ turn: { drag: .25, keep: 60, aim: 40, left: 8, side: 8, wait: .25, idle: .6, round: 100, slow: .62 }, dart: { within: 13, at: 3.5, side: -2, wait: .6, T: 1, down: 32, round: 2.5 }, edge: 26, edgeMax: 30, edgeAcc: 24,
  hexX: 3.0, hexZ: 2.6, tall: 2.4, offT: .12, keep: 1,     /* keep: the promised place only changes for one that is 1 m closer */
  hitStop: .08, hitStopK: .25, hoopR: 3.5,
  kinds: { umbrella: { brake: 4, max: 16 }, big: { dive: 3.5, max: 14, flee: 10, far: 70, near: 26 }, dog: { side: 4, max: 16, acc: 6, r: 5, T: 6.3 }, octo: { reach: 1.5, max: 3 } }, umbrellaUp: 4,
  deploy: 1000, bedUp: 1500, bedT: 2.2, easyBeds: 2, easy: { reach: 1, v: 14, slack: 1.6 },
  helpT: 20, helpY: 25, helpSide: 6, slowHoop: [.4, .5], slowBump: [.5, .5],
  slack: .8, wob: .5, focus: 380, frame: 45,
  J: { 1: { alt: 5000, goal: 4, sky: 4 }, 2: { alt: 11000, goal: 14, sky: 16 }, 3: { alt: 8400, goal: 0, sky: 15 }, 4: { alt: 6840, goal: 12, sky: 16 }, 5: { alt: 13500, goal: 5, fill: 14 }, 6: { alt: 7000, goal: 0, sky: 29 } },
  J2: { rounds: 6, pairY: 50, pairGap: 11, firstGap: 7, pairSide: 13 },
  /* two rivers of lanterns rise past me, always: flow is their speed when I am calm in the frame, give how much of my own diving they do not follow. With every lantern lit the swarms grow (n + more) and come faster (1 + fast). body, lamp, dot: how large I and a lantern are in the picture; close: no lantern shines this near to the eye */
  J3: { wide: 7.5, goal: 480, each: 68, n: 9, more: 3, fast: .6, lanes: 2, second: .6, first: 50, later: 14, ahead: 92, early: 42, behind: 90, clear: 2, avoid: 60, soft: .5, softTill: .3, help: 52, helpEvery: 4.5, dry: 2.8, few: 20, span: 20, flow: 10.5, give: .3, body: 1.2, lamp: .8, dot: .6, close: 8, past: 22, depth: 20, gap: 2, high: 8400, low: 3200, calm: 17, apart: [13, 26], ball: 3.5, ballAt: 5.5, ballEvery: .2, ballBand: 4, seats: 3, push: 4, pushT: .33, pushRest: .5, look: 30 },
  J4: { first: 500, gap: 480, sheets: 13, last: 6, more: 3, round: 1, long: 3.2, longK: 1.35, longMax: 13, seats: 2, own: 2.6, ownAt: [3, 6, 9], apart: [18, 26], sure: 3.5, lose: 2 },
  J5: { first: .7, next: 1.8, learn: 10, below: 2300, again: 1400, need: [5, 7, 8, 8, 9], star: 1.95, starK: .43, group: 2, spare: .9, least: 2, wider: 1.3,  slide: 1.4, down: [40, 78], side: [7, 14], round: 1.9, long: 2.8, longK: 1.0, three: 2.8, threeK: .75, maxPieces: 8, near: 15 },
  J6: { near: 360, again: 420, off: [8, 13], own: 2.6, wider: 1, size: 1.9, lines: 2, down: [50, 75], first: [32, 42], steps: 5, side: [8, 14], rest: 1, every: 18, helpT: 12, sooner: 6, patient: 6, want: 30, long: 1.7, round: 1.45 },
  grace: { from: 60, to: 200, hold: .5, drop: 2.6 },       /* the hole never takes a friend away from me while the sign is yellow */
  /* missed twice: the friend swims to me. share: how much of my own fall and rise it goes along with (what is left between us is slower, so yellow lasts longer) */
  swim: { after: 2, tries: 2, side: 6, near: 2.5, share: .5, k: .6, up: 5, down: 9, gate: 1.5, above: 5, below: -5 },
  drawIn: { from: 220, r: 2.5, v: .5 },
  tell: { after: .35, early: 14, far: 8, low: -6 },       /* why a friend was missed: said when I did not press again */
  rush: { see: 2, to: 130, k: 4, v: 60, still: .4, slow: 5, last: 6, k2: 4, v2: 120 }, /* everybody is here: the next cloud comes up quickly instead of a wait. And once I hang right above the hole, the rest of the way is short too */
  fov: 60,
  cam: { far: 64, near: 42, hFar: 40, hNear: 8, hole: 78, fest: 50, festAnchor: .34, festMin: 56, still: 54, anchor: .32, holeAnchor: .36, degps: 15, distK: 2.6, min: 18, max: 60, holeMin: 42, holeMax: 66, holeTop: .09, holeFar: 76, holeSide: .12, holeDist: .25, holeEdge: 1.5, edge: 2.2, under: .27, above: 34, aboveAnchor: .5, side: .18, dist: .6, keepX: .8, keepTop: .62, keepCard: .37, keepLow: .82, friendX: .5, friendL: .66, friendCard: .36, shift: .28, shiftX: .9, edgeX: .74, zoom: 46 },
};
const V = { sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }), add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }), mul: (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k }), dot: (a, b) => a.x * b.x + a.y * b.y + a.z * b.z, len: a => Math.hypot(a.x, a.y, a.z) };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), DEG = Math.PI / 180, TAU = Math.PI * 2;
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ease = (tau, dt) => 1 - Math.exp(-dt / tau), toward = (v, to, d) => v < to ? Math.min(to, v + d) : Math.max(to, v - d);
const P0 = () => ({ x: 0, y: 0, z: 0 });

/* ================================================================ the star: a hexagonal grid, me in (0,0) */
const cellOff = ([q, r]) => ({ x: CFG.hexX * (q + r / 2), y: 0, z: -CFG.hexZ * r });
const NB = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], key = c => c[0] + ',' + c[1], plus = (a, b) => [a[0] + b[0], a[1] + b[1]];
const count = s => s.members.length, weight = n => 1 / (1 + CFG.heavy * (n - 1));
function shape(s) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const m of s.members) { a = Math.min(a, m.off.x); b = Math.max(b, m.off.x); c = Math.min(c, m.off.z); d = Math.max(d, m.off.z); } return { mid: { x: (a + b) / 2, y: 0, z: (c + d) / 2 }, w: Math.max(b - a, d - c) + CFG.tall }; }
const taken = s => { const u = new Set(s.members.map(m => key(m.cell))); for (const f of s.friends) if (f.pull >= 0) for (const c of f.cells) u.add(key(plus(c, f.cell))); return u; };
function openCells(s, used = taken(s)) { const out = new Map(); for (const k of used) { const m = k.split(',').map(Number); for (const n of NB) { const c = plus(m, n); if (!used.has(key(c))) out.set(key(c), c); } } return [...out.values()]; }
/* every way a group can be fitted to the star without turning it */
function places(s, cells) { const used = taken(s), seen = new Set(), out = []; for (const o of openCells(s, used)) for (const k of cells) { const c = [o[0] - k[0], o[1] - k[1]], id = key(c); if (seen.has(id)) continue; seen.add(id); if (!cells.some(q => used.has(key(plus(q, c))))) out.push(c); } return out; }
/* the shortest shift wins; a promise already shown (f.pv) is kept unless another place is 1 m closer */
function bestCell(s, f, at = s.p) { const fp = f.p || f, cells = f.cells || [[0, 0]]; let b = null, bd = 1e9, pv = 1e9; const near = c => { const w = cellOff(c); return Math.hypot(fp.x - at.x - w.x, fp.z - at.z - w.z); };
  for (const c of places(s, cells)) { const d = near(c); if (d < bd) { bd = d; b = c; } if (f.pv && f.pv[0] === c[0] && f.pv[1] === c[1]) pv = d; }
  return pv <= bd + CFG.keep ? f.pv : b; }
/* jump 5: whoever comes by himself never takes a place outside the hole: the nearest of the good ones */
function cleanCell(s, f, at = s.p) { const q = curSheet(s), h = q && q.holes[0]; if (!h) return bestCell(s, f, at); const me = cellsOf(s), k = me.map(key).join(' ') + '/' + q.k + '.' + h.R + (s.easy ? '!' : ''); if (f.ck !== k) { f.ck = k; f.cm = new Map(); f.c0 = fitOf(s, h).n; } const near = c => { const w = cellOff(c); return Math.hypot(f.p.x - at.x - w.x, f.p.z - at.z - w.z); }, L = places(s, f.cells).map(c => ({ c, d: near(c) })).sort((a, b) => a.d - b.d); let b = null, bn = 99;
  for (const { c } of L) { let n = f.cm.get(key(c)); if (n === undefined) f.cm.set(key(c), n = bestFit(me.concat(f.cells.map(z => plus(z, c))), h, slack(s)).n); if (n <= f.c0) return c; if (n < bn) { bn = n; b = c; } } return b; }
function flood(cells) { const left = new Map(cells.map(m => [key(m.cell || m), m])), out = []; const go = m => { const g = [], st = [m]; left.delete(key(m.cell || m)); while (st.length) { const q = st.pop(); g.push(q); for (const n of NB) { const k = key(plus(q.cell || q, n)), x = left.get(k); if (x) { left.delete(k); st.push(x); } } } return g; }; while (left.size) out.push(go(left.values().next().value)); return out; }
function roundCells(n) { const a = [[0, 0]], u = new Set(['0,0']); while (a.length < n) { let b = null, bd = 1e9; for (const m of a) for (const d of NB) { const c = plus(m, d); if (u.has(key(c))) continue; const o = cellOff(c), l = o.x * o.x + o.z * o.z + (c[0] * .01 + c[1] * .003); if (l < bd) { bd = l; b = c; } } a.push(b); u.add(key(b)); } return a; }

/* friends' gifts while they hold on */
function gifts(s) { const n = { umbrella: 0, big: 0, dog: 0, octo: 0 }, K = CFG.kinds; for (const m of s.members) if (n[s.kind[m.who]] !== undefined) n[s.kind[m.who]]++;
  s.gift = { brake: CFG.accBrake + Math.min(K.umbrella.max, K.umbrella.brake * n.umbrella), dive: CFG.dive + Math.min(K.big.max, K.big.dive * n.big), side: Math.min(K.dog.max, K.dog.side * n.dog), acc: CFG.accSide + K.dog.acc * n.dog, reach: CFG.catchSide + Math.min(K.octo.max, K.octo.reach * n.octo), n }; }
const reach = s => s.gift.reach + (s.easy ? CFG.easy.reach : 0), slack = s => s.easy ? CFG.easy.slack : CFG.slack;
/* how hard a touch may be (CFG.window by jump, in seconds). Faster falls and shorter stops would squeeze the moment to let go, so the hands get better with them: it always lasts at least CFG.window */
const vCatch = s => Math.max(s.easy || (s.jump === 1 && count(s) <= CFG.easyN) ? CFG.vEasy : CFG.vCatch, Math.sqrt(Math.max(0, 2 * s.gift.brake * weight(count(s)) * (CFG.window[s.jump] * s.gift.dive - 3.5))));

/* ================================================================ building a jump */
let uid = 1000;
function group(s, o) { const f = { id: uid++, kind: o.kind || 'plain', home: { x: o.x, y: o.y, z: o.z }, p: { x: o.x, y: o.y, z: o.z }, v: P0(), spin: 0, kx: 0, kz: 0, come: false, vy: 0, pull: -1, ph: o.ph || 0, cells: o.cells || [[0, 0]], whos: o.whos, pair: o.pair || 0, calm: !!o.calm, pv: null, born: s.t, line: o.line || 0 };
  if (f.whos.length === 1) s.kind[f.whos[0]] = f.kind; if (f.kind === 'dog' && !f.calm) { const K = CFG.kinds.dog; f.p.x += K.r * Math.sin(f.ph); f.p.z += K.r * Math.cos(f.ph); } s.friends.push(f); return f; }
const used = s => new Set([...s.members.map(m => m.who), ...s.friends.flatMap(f => f.whos), ...s.stuck, ...s.sheets.flatMap(q => q.done ? [] : q.holes.flatMap(h => h.seats.map(z => z.who))), ...s.wait.flatMap(w => w.whos), ...s.sat.map(z => z.who)]);
const ORDER = [1, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 2, 3, 4];
const fresh = (s, kind) => { const u = used(s), w = ORDER.find(i => !u.has(i)); if (kind && w) s.kind[w] = kind; return w; };
/* carry: [{who, kind, cell}] from the jump before, without me */
function create(jump, seed, carry = [], opt = {}) {
  const s = { seed, jump, t: 0, alt: CFG.J[jump].alt, state: 'fall', p: P0(), v: { x: 0, y: 6, z: 0 }, tx: 0, tz: 0, open: 1, hold: false, stun: 0, stop: 0, kind: {}, octo: !!opt.octo,
    members: [{ who: 0, cell: [0, 0], off: P0() }], friends: [], sheets: [], stuck: [], wait: [], ev: [], r: rng(seed * 991 + jump * 77), stage: 0, next: 0, beds: 0, easy: false, lastGot: 0, row: 0, slow: 0, slowK: 1, perfect: 0, boost: false, push: false, hoopAt: -9, cur: 0,
    taps: 0, finger: false, over: 0, lit: 0, swarms: [], lanes: [], sat: [], free: 0, passed: 0, keep: -9, red: null, sure: null, miss: null,
    stats: { bumps: 0, catches: [], presses: 0, sheets: [], beds: 0, perfect: 0, rounds: [] } };
  for (const c of carry) { s.members.push({ who: c.who, cell: c.cell.slice(), off: cellOff(c.cell) }); s.kind[c.who] = c.kind || 'plain'; }
  s.goal = CFG.J[jump].goal; gifts(s); if (jump === 5) while (count(s) - 1 < CFG.J[5].fill) { const c = openCells(s).sort((a, b) => dist0(a) - dist0(b))[0], w = fresh(s, 'plain'); s.members.push({ who: w, cell: c, off: cellOff(c) }); s.kind[w] = 'plain'; }
  if (jump === 4) sheet4(s); if (jump === 5) { s.boltAt = CFG.J5.first; s.types = null; } if (jump === 6) wave6(s);
  if (jump < 3) script(s); if (jump === 3) rivers(s); return s;
}
const dist0 = c => { const o = cellOff(c); return o.x * o.x + o.z * o.z + c[0] * .01; };
const carryOf = s => s.members.slice(1).map(m => ({ who: m.who, kind: s.kind[m.who] || 'plain', cell: m.cell.slice() }));

/* jumps 1 and 2: who comes next */
function at(s, dx, dy, dz) { const c = { x: clamp(s.p.x + dx, -24, 24), y: s.p.y + dy, z: clamp(s.p.z + dz, -24, 24) }; return c; }
const inside = (s, a, l) => { let x = Math.cos(a) * l, z = Math.sin(a) * l; if (Math.abs(s.p.x + x) > 22) x = -x; if (Math.abs(s.p.z + z) > 22) z = -z; return [x, z]; };
function script(s) {
  const r = s.r, k = s.stage++;
  if (s.jump === 1) { const L = [[0, -45, 0], [12, -60, 0], [-16, -90, -10], [0, -70, -14]][k]; if (!L) return; group(s, { ...at(s, L[0], L[1], L[2]), whos: [k + 1] }); return; }
  if (k < 3) { const kind = ['umbrella', 'big', 'dog'][k], [x, z] = inside(s, r() * TAU, [4, 3, 8][k]); group(s, { ...at(s, x, [-60, -40, -55][k], z), kind, whos: [fresh(s, kind)], ph: r() * TAU }); return; }
  if (k < 3 + CFG.J2.rounds) { /* two pairs at one height: one stands left-right, the other front-back */
    const K = CFG.J2, kinds = (s.pairKinds = s.pairKinds || shuffle(shuffle(s.octo ? ['umbrella', 'big', 'dog', 'octo'] : ['umbrella', 'big', 'dog'], r).slice(0, 3), r)); let a = r() * TAU, c; for (let i = 0; i < 12; i++) { c = [0, Math.PI].map(d => [s.p.x + Math.cos(a + d) * K.pairSide, s.p.z + Math.sin(a + d) * K.pairSide]); if (c.every(q => Math.hypot(...q) < 23)) break; if (i === 10) { c = c.map(q => { const l = Math.hypot(...q), m = Math.min(1, 21 / l); return [q[0] * m, q[1] * m]; }); break; } a += .52; }
    const swap = r() < .5 ? 1 : 0, pick = [0, 1].map(i => { const q = kinds[(k - 3 + i) % 3]; return [q, q]; }); /* both friends of a pair are of one kind, so choosing a pair is choosing a gift */
    if (k === 3) { const [x, z] = inside(s, a, 4); c = [[x, z]]; } /* the first pair is alone, close together and side by side: between them both are in reach */
    c.forEach((q, i) => { const wide = k === 3 || (i + swap) % 2 === 0; let G = k === 3 ? K.firstGap : K.pairGap; const two = G => [-1, 1].map(d => ({ id: -1, pull: -1, pair: -1 - G, cells: [[0, 0]], p: { x: q[0] + (wide ? d * G / 2 : 0), y: 0, z: q[1] + (wide ? 0 : d * G / 2) } })); while (G > K.firstGap && !pairSpot({ ...s, friends: two(G), spotK: '' }, two(G)[0])) G--; /* never a pair that cannot be held at once */ [-1, 1].forEach((d, j) => group(s, { x: q[0] + (wide ? d * G / 2 : 0), y: s.p.y - K.pairY, z: q[1] + (wide ? 0 : d * G / 2), kind: pick[i][j], whos: [fresh(s, pick[i][j])], pair: k * 10 + i, calm: true })); });
  }
}

/* ================================================================ jump 3: paper lanterns and balloons. Two rivers of lanterns come up from below and pass; whoever of the star comes near lights them.
   A river is a chain of pieces. Each piece winds sideways while it goes down, so following it with the finger lights most of it */
const PATHS = { row: u => [24 * u, 0], wave: u => [24 * u, 6.5 * Math.sin(u * TAU)], ring: u => [6.5 * Math.sin(u * 5.6), 6.5 - 6.5 * Math.cos(u * 5.6)], vee: u => [20 * u, 13 * (1 - Math.abs(2 * u - 1))], fan: u => [11 * u, 0] }, SWARMS = Object.keys(PATHS);
/* a river is two strings of lanterns side by side: a small star covers one of them, a wide one both */
const beside = (type, i, n) => type === 'fan' ? [-8, 0, 8][i % 3] : (i % 2 ? CFG.J3.wide : -CFG.J3.wide);
/* the first rivers bend gently: whoever is new keeps up with them */
const bend = s => { const K = CFG.J3; return Math.min(1, K.soft + (1 - K.soft) * part3(s) / K.softTill); };
function swarm(s, lane, type, a, flip) { const K = CFG.J3, c = Math.cos(a), d = Math.sin(a), n = K.n + Math.round(K.more * part3(s)), D = type === 'fan' ? 16 : K.depth, k = bend(s), P = PATHS[type], at = (u, w) => { const p = P(u), e = P(Math.min(1, u + .02)), b = P(Math.min(1, u + .02) - .02), l = Math.hypot(e[0] - b[0], e[1] - b[1]) || 1, x = p[0] - (e[1] - b[1]) / l * w, z = (p[1] + (e[0] - b[0]) / l * w) * flip; return { x: lane.x + (x * c - z * d) * k, z: lane.z + (x * d + z * c) * k }; };
  const q = { id: uid++, type, y: lane.y, depth: D, born: s.t, lamps: Array.from({ length: n }, (_, i) => { const u = type === 'fan' ? Math.floor(i / 3) / Math.floor((n - 1) / 3) : i / (n - 1); return { ...at(u, beside(type, i, n)), dy: -D * u, lit: 0 }; }), balls: [], end: at(1, 0) }; q.at = at; return q; }
const lonely = s => { const K = CFG.J3; s.litLog = (s.litLog || []).filter(q => s.t - q[0] < K.span); return (s.litLog.length ? s.t - s.litLog[s.litLog.length - 1][0] : s.t) > K.dry || (s.t > K.span && s.litLog.reduce((a, q) => a + q[1], 0) < K.few); };
function river(s, lane) { /* the next piece of a river: inside the calm air, not where the other river goes, and never straight through me: whoever only waits lights few */ const K = CFG.J3, from = s.p.y - lane.y, early = Math.min(K.early, from / 2), r = s.r, mid = V.add(s.p, shape(s).mid), eye = s.eye && s.eye.y > s.p.y + 12 ? s.eye : { x: mid.x, y: s.p.y + 51, z: mid.z + 23 }, wide = K.clear + .35 * shape(s).w, on = l => [40, 28, 16, 4, -8].some(H => { const g = seen({ eye, p: s.p }, l, s.p.y - H); return Math.hypot(g.x - mid.x, g.z - mid.z) < wide; }), far3 = [0, .5, 1].map(u => from - early * u), body = shape(s).w / 2, /* far away a lantern is seen below us in the picture, never behind us, and two seconds pass before the first hand reaches it */ hid = l => { const g = seen({ eye, p: s.p }, l, s.p.y - from); return g.z - mid.z < body * .8 + 2 || far3.some(H => { const g = seen({ eye, p: s.p }, l, s.p.y - H); return Math.hypot(g.x - mid.x, g.z - mid.z) < body + 1.5; }); }, other = s.lanes.find(l => l !== lane), types = shuffle(SWARMS, r).filter(t => t !== lane.was), come = lonely(s); let b = null; if (come) { lane.x = mid.x + (r() - .5) * 10; lane.z = mid.z + r() * 8; } /* nothing lit for a while: the river comes to me */
  for (let i = 0; i < 40; i++) { const q = swarm(s, lane, types[i % 3], r() * TAU, r() < .5 ? -1 : 1), far = Math.max(...q.lamps.map(l => Math.hypot(l.x, l.z))), o = other ? Math.hypot(q.end.x - other.x, q.end.z - other.z) : 20, v = q.lamps.filter(hid).length / q.lamps.length * K.behind + (come ? -q.lamps.filter(on).length / q.lamps.length * K.avoid : Math.max(0, far - K.calm - 3) * 3 + Math.max(0, Math.hypot(q.end.x, q.end.z) - K.calm) * 2 + Math.max(0, K.apart[0] - o) + Math.max(0, o - K.apart[1]) + q.lamps.filter(on).length / q.lamps.length * K.avoid + r() * 2); if (!b || v < b.v) b = { v, q }; }
  const q = b.q; lane.n++; lane.was = q.type; if (lane.n > 2 && r() < K.ballEvery) { const u = .35 + .3 * r(), side = r() < .5 ? -1 : 1, p = q.at(u, side * (q.type === 'fan' ? 0 : K.ballAt)); q.balls.push({ x: p.x, z: p.z, dy: -q.depth * u, r: K.ball, hit: -9 }); } delete q.at; lane.x = q.end.x; lane.z = q.end.z; lane.y -= q.depth + K.gap; s.swarms.push(q); }
function rivers(s) { const K = CFG.J3, a = s.r() * TAU; s.swarms = []; s.lanes = []; for (let i = 0; i < K.lanes; i++) s.lanes.push({ x: clamp(s.p.x, -12, 12) + (i ? 15 * Math.cos(a) : 0), z: clamp(s.p.z, -12, 12) + (i ? 15 * Math.sin(a) : -4), y: s.p.y - K.first - (i ? K.later : 0), n: 0 }); stream(s, 0); }
/* everything hangs in its place and rises past me at nearly the same speed, whatever I do: there is no height to hit and nothing to wait for */
/* nothing lit for a while: a river of its own starts much nearer, still two seconds away from the first hand, and the great one goes on from its end */
function rescue(s) { const K = CFG.J3, l = s.lanes[0]; if (s.t < 2 || s.t < (s.helpAt || 0) || !lonely(s)) return; s.helpAt = s.t + K.helpEvery; const h = { x: l.x, z: l.z, y: s.p.y - K.help, n: 0, was: l.was }; river(s, h); l.x = h.x; l.z = h.z; l.was = h.was; }
function stream(s, dt) { const K = CFG.J3, d = (flow3(s) + (1 - K.give) * s.v.y) * dt; for (const q of s.swarms) q.y += d; for (const l of s.lanes) l.y += d; s.swarms = s.swarms.filter(q => q.y - q.depth < s.p.y + K.past); if (s.state === 'fall') rescue(s); if (s.state === 'fall') s.lanes.forEach((l, i) => { if (i && part3(s) < K.second) { l.y = Math.min(l.y, s.p.y - K.ahead); return; } /* the second river comes for the finish */ while (l.y > s.p.y - K.ahead) river(s, l); }); }
const live3 = s => s.swarms, dark = q => q.lamps.filter(l => !l.lit), part3 = s => Math.min(1, s.lit / CFG.J3.goal), flow3 = s => CFG.J3.flow * (1 + CFG.J3.fast * part3(s));
/* where I am t seconds after letting go now */
function drift(s, t) { const a = s.gift.acc * weight(count(s)), h = Math.hypot(s.v.x, s.v.z), u = Math.min(t, h / a), k = h ? (u - a * u * u / (2 * h)) : 0; return { x: s.p.x + s.v.x * k, z: s.p.z + s.v.z * k }; }
const until = (s, y, band) => Math.max(0, (s.p.y - y - band) / (flow3(s) - CFG.J3.give * s.v.y));
/* a lantern shines as soon as it touches one of us in the picture, however far below or above it is. seen: the place at my own height that the eye sees behind or in front of the lantern, and how large things look there */
function seen(s, l, y) { const e = s.eye, k = (e.y - s.p.y) / (e.y - y); return { x: e.x + (l.x - e.x) * k, z: e.z + (l.z - e.z) * k, k }; }
const touches3 = (s, l, y) => { const e = s.eye, K = CFG.J3; if (!e || e.y < s.p.y + 12 || y > e.y - K.close) return false; const g = seen(s, l, y), R = K.body + Math.max(K.dot, K.lamp * g.k); return s.members.some(m => Math.hypot(s.p.x + m.off.x - g.x, s.p.z + m.off.z - g.z) <= R); };
const inB = (s, m, b) => Math.hypot(s.p.x + m.off.x - b.x, s.p.z + m.off.z - b.z);
/* friends the next balloons would take if I let go now */
function sitting(s) { const K = CFG.J3, out = new Set(); if (s.jump !== 3) return out; for (const q of s.swarms) for (const b of q.balls) { const y = q.y + b.dy; if (y > s.p.y + K.ballBand || y < s.p.y - K.look) continue; const t = until(s, y, K.ballBand), g = drift(s, t), e = drift(s, t + 2 * K.ballBand / flow3(s)); s.members.filter(m => segD(b.x, b.z, [g.x + m.off.x, g.z + m.off.z, e.x + m.off.x, e.z + m.off.z]) < b.r).sort((a, c) => inB(s, a, b) - inB(s, c, b)).slice(0, roomOn(s, b)).forEach(m => out.add(key(m.cell))); } return out; }
/* people who let go leave; whoever lost the last hand closes up at the nearest open place */
function closeUp(s, out) { /* whoever is on the way is nobody's hand yet */ const P = s.friends.filter(f => f.pull >= 0).map(f => [f, f.pull]).sort((a, b) => b[1] - a[1]); for (const [f] of P) f.pull = -1; s.members = s.members.filter(m => !out.includes(m)); const isl = flood(s.members), mine = isl.find(g => g.some(m => !m.who)); s.members = [mine.find(m => !m.who), ...mine.filter(m => m.who)]; for (const g of isl) if (g !== mine) for (const m of g.sort((a, b) => dist0(a.cell) - dist0(b.cell))) { m.cell = bestCell(s, { x: s.p.x + m.off.x, z: s.p.z + m.off.z }); s.members.push(m); }
  /* whoever is on the way gets a new place, one after the other, so that nobody reaches for a place that moves */ for (const [f, p] of P) { f.pv = null; f.cell = bestCell(s, f); f.pull = p; } }
/* a balloon has room for a few; the rest pass over it */
const roomOn = (s, b) => CFG.J3.seats - s.sat.filter(z => z.b === b).length;
function festival(s) { const K = CFG.J3; if (s.lit >= K.goal) { if (!s.friends.length) finish(s); return; }
  for (const q of s.swarms) { if (s.t >= s.free) for (const b of q.balls) { const y = q.y + b.dy; if (Math.abs(s.p.y - y) > K.ballBand) continue; const hit = s.members.filter(m => inB(s, m, b) < b.r).sort((a, c) => inB(s, a, b) - inB(s, c, b)).slice(0, roomOn(s, b)); if (!hit.length) continue; b.hit = s.t;
      if (hit.some(m => !m.who)) { /* a balloon gives under me and slides me off; nobody is lost */ let dx = s.p.x - b.x, dz = s.p.z - b.z, l = Math.hypot(dx, dz); if (l < .2) { dx = 1; dz = 0; l = 1; } const v = K.push / K.pushT; s.v = { x: dx / l * v, y: 4, z: dz / l * v }; s.stun = K.pushT; s.free = s.t + K.pushT + K.pushRest; s.tx = s.tz = 0; s.stats.soft = (s.stats.soft || 0) + 1; s.ev.push({ k: 'soft', at: { x: b.x, y, z: b.z } }); break; }
      for (const m of hit) s.sat.push({ who: m.who, b, x: s.p.x + m.off.x, z: s.p.z + m.off.z, t: s.t }); closeUp(s, hit); gifts(s); s.stats.sat = (s.stats.sat || 0) + hit.length; s.ev.push({ k: 'sit', whos: hit.map(m => m.who), at: { x: b.x, y, z: b.z } }); }
    if (s.t - q.born < .3 && s.t > 1) continue; /* still growing out of the haze */ const now = q.lamps.filter(l => !l.lit && touches3(s, l, q.y + l.dy)); if (!now.length) continue; const was = s.lit; for (const l of now) l.lit = s.t; s.lit += now.length; (s.litLog = s.litLog || []).push([s.t, now.length]); s.lastGot = s.t; s.ev.push({ k: 'lamp', n: now.length, all: s.lit, at: { x: now[0].x, y: q.y + now[0].dy, z: now[0].z } });
    if ((s.lit / K.each | 0) > (was / K.each | 0)) hopIn(s, now[0]); if (s.lit >= K.goal) { for (const o of s.swarms) for (const l of o.lamps) if (!l.lit) l.lit = s.t; return; } } }
/* every few lanterns a new friend jumps in from a balloon, and everybody who sat down comes back along */
function hopIn(s, l) { const who = fresh(s, 'plain'), back = s.sat.splice(0), room = CFG.J[3].sky - friendsOf(s) - back.length, b = s.swarms.flatMap(q => q.balls).sort((a, c) => Math.hypot(a.x - s.p.x, a.z - s.p.z) - Math.hypot(c.x - s.p.x, c.z - s.p.z))[0] || l; if (room > 0) back.push({ who, x: b.x, z: b.z }); else s.boost = true;
  s.stats.rounds.push({ t: s.t, n: count(s), back: back.length }); back.forEach(z => { const f = group(s, { x: z.x, y: s.p.y, z: z.z, whos: [z.who], kind: s.kind[z.who] || 'plain' }); f.p = { x: clamp(z.x, s.p.x - 14, s.p.x + 14), y: s.p.y + 5, z: clamp(z.z, s.p.z - 14, s.p.z + 14) }; f.v = { ...s.v }; f.seat = true; beginPull(s, f, 0); });
  s.ev.push({ k: 'join', n: s.stats.rounds.length, back: back.length, gold: room <= 0, at: { x: b.x, y: s.p.y + 3, z: b.z } }); }

/* ================================================================ holes in the clouds */
/* a hole is a set of thick strokes: a person is through when closer than R (+ slack) to one of them */
const segD = (x, z, g) => { const ax = g[2] - g[0], az = g[3] - g[1], l = ax * ax + az * az, u = l ? clamp(((x - g[0]) * ax + (z - g[1]) * az) / l, 0, 1) : 0; return Math.hypot(x - g[0] - ax * u, z - g[1] - az * u); };
const holeD = (h, x, z) => { let d = 1e9; for (const g of h.segs) { const e = segD(x - h.x, z - h.z, g); if (e < d) d = e; } return d - h.R; };
/* along the hands: one stroke from everybody to somebody nearer to me */
const outlineSegs = cells => { const left = new Map(cells.map(c => [key(c), c])), out = [], st = [cells[0]]; left.delete(key(cells[0])); while (st.length) { const c = st.shift(), a = cellOff(c); for (const n of NB) { const k = key(plus(c, n)), d = left.get(k); if (d) { const b = cellOff(d); left.delete(k); st.push(d); out.push([a.x, a.z, b.x, b.z]); } } } if (!out.length) out.push([0, 0, 0, 0]); return out; };
const HOLE = { round: R => ({ R, segs: [[0, 0, 0, 0]] }), longX: (R, L) => ({ R, segs: [[-L, 0, L, 0]] }), longZ: (R, L) => ({ R, segs: [[0, -L, 0, L]] }), three: (R, L) => ({ R, segs: [[1, 0], [-1, 1], [0, -1]].map(c => { const o = cellOff(c), k = L / Math.hypot(o.x, o.z); return [0, 0, o.x * k, o.z * k]; }) }), star: (R, L) => ({ R, segs: [0, 1, 2].map(i => { const a = i * Math.PI / 3; return [-Math.cos(a) * L, -Math.sin(a) * L, Math.cos(a) * L, Math.sin(a) * L]; }) }) };
/* where the star (or any cells) fits best, with me inside in any case: fewest left outside, then most room. x,z = my own place from the hole's middle */
function bestFit(cells, h, sl = CFG.slack) {
  const pts = cells.map(c => { const o = cellOff(c); return [o.x, o.z]; }), mine = cells.some(c => !c[0] && !c[1]); let mx = 0, mz = 0; for (const p of pts) { mx += p[0] / pts.length; mz += p[1] / pts.length; }
  let b = { n: 99, room: -99, x: 0, z: 0 }; const o = { x: 0, z: 0, R: h.R, segs: h.segs };
  const test = (x, z) => { let n = 0, w = 1e9; if (mine && holeD(o, x, z) > sl - .2) return; for (const p of pts) { const d = sl - holeD(o, x + p[0], z + p[1]); if (d < 0) { if (++n > b.n) return; } if (d < w) w = d; } if (n < b.n || (n === b.n && w > b.room + 1e-6)) b = { n, room: w, x, z }; };
  test(0, 0); const spread = Math.max(4, ...pts.map(p => Math.hypot(p[0] - mx, p[1] - mz))); for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) test(-mx + i * spread / 6, -mz + j * spread / 6);
  for (const d of [1.2, .5, .2]) for (let k = 0; k < 2; k++) { const c = b; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) test(c.x + i * d, c.z + j * d); }
  return b;
}
const cellsOf = s => s.members.map(m => m.cell);
/* jump 5: how many friends would pass the hole now, aimed as well as can be */ const passable = s => { const q = curSheet(s); return s.jump === 5 && q && s.goal ? Math.max(0, count(s) - 1 - fitOf(s, q.holes[0]).n) : count(s) - 1; };
const fitOf = (s, h) => { const k = s.members.map(m => key(m.cell)).join('|') + (s.easy ? '!' : ''); if (h.fk !== k) { h.fk = k; h.ff = bestFit(cellsOf(s), h, slack(s)); } return h.ff; };
const outside = (s, q, p) => s.members.filter(m => !q.holes.some(h => holeD(h, p.x + m.off.x, p.z + m.off.z) <= slack(s)));
/* whoever hangs over the edge of the hole if I let go now: seen from the place where I will be when the cloud comes */
const landing = s => drift(s, Math.max(0, toSheet(s)) / Math.max(20, CFG.fallFriend - s.v.y));
const reds = s => { const q = curSheet(s); return q ? outside(s, q, landing(s)) : []; };
const curSheet = s => s.sheets.find(q => !q.done) || null, sheetY = (s, q) => q.alt - s.alt, toSheet = s => { const q = curSheet(s); return q ? s.p.y - sheetY(s, q) : 1e9; };
const addSheet = (s, alt, holes) => { const q = { k: s.sheets.length, alt, holes, done: false, born: s.t }; holes.forEach(h => { h.seats = h.seats || []; }); s.sheets.push(q); return q; };
const gapOf = (a, b) => { let d = 1e9; for (const g of a.segs) for (let i = 0; i <= 8; i++) d = Math.min(d, holeD(b, a.x + g[0] + (g[2] - g[0]) * i / 8, a.z + g[1] + (g[3] - g[1]) * i / 8)); return d - a.R; };
function twoSpots(r, a, b, lo, hi) { let best = null; for (let i = 0; i < 40; i++) { const w = r() * TAU, d = (lo + (hi - lo) * r()) / 2, cx = (r() - .5) * 6, cz = (r() - .5) * 6; a.x = cx + Math.cos(w) * d; a.z = cz + Math.sin(w) * d; b.x = cx - Math.cos(w) * d; b.z = cz - Math.sin(w) * d; const g = gapOf(a, b); if (!best || g > best[0]) best = [g, a.x, a.z, b.x, b.z]; if (g > 2.5) return; } [, a.x, a.z, b.x, b.z] = best; if (best[0] < 1) { const k = 1 + (1 - best[0]) / Math.hypot(a.x - b.x, a.z - b.z); a.x *= k; a.z *= k; b.x *= k; b.z *= k; } }
function rim(h, a) { let l = 0; while (holeD(h, h.x + Math.cos(a) * l, h.z + Math.sin(a) * l) < .9 && l < 40) l += .2; return { x: h.x + Math.cos(a) * l, z: h.z + Math.sin(a) * l }; }

function sheet4(s) {
  const K = CFG.J4, r = s.r, k = s.sheets.length, kind4 = s.beds || (k >= K.sheets - K.last && friendsOf(s) <= s.goal), /* few are left and the end is near: the cloud is kind */ n = count(s), m = Math.max(5, n + 1), L = Math.min(K.longMax, K.longK * (m - 1)), mk = t => ({ type: t, ...(t === 'round' ? HOLE.round(1.5 * Math.sqrt(m) + K.round) : HOLE[t](K.long, L)) }); let all = shuffle(['round', 'longX', 'longZ'], r).map(mk); const was = s.stats.sheets.length ? s.stats.sheets[s.stats.sheets.length - 1].type : ''; if (all.some(h => h.type === was)) all = all.filter(h => h.type !== was); /* never the same kind of hole twice running */ else if (k) { /* the best and the worst of the three */ const f = h => bestFit(cellsOf(s), h, slack(s)).n; all.sort((a, b) => f(a) - f(b)); all = shuffle([all[0], all[2]], r); }
  const holes = all.slice(0, 2);
  if (K.ownAt.includes(k)) holes[r() * 2 | 0] = { type: 'own', R: K.own, segs: outlineSegs(cellsOf(s)) };
  const ws = holes.map(h => h.type === 'round' ? [1] : h.type === 'own' ? [] : Array(K.seats).fill(1)), sizes = holes.map(h => bestFit(cellsOf(s), h, slack(s)).n);
  { /* one of the two always suits my star (fully: the first one, and every one after a landing on the cloud bed; otherwise at most two hang over the edge), the other is as tight as it comes: reading the holes is worth it */ const e = sizes[0] <= sizes[1] ? 0 : 1; for (let i = 0; i < 60; i++) { const n = bestFit(cellsOf(s), holes[e], slack(s)).n; if (!n || (k && !kind4 && i >= K.sure / .25 && n <= K.lose)) break; holes[e].R += .25; } }
  twoSpots(r, holes[0], holes[1], ...K.apart); const q = addSheet(s, (k ? s.sheets[k - 1].alt : s.alt + s.p.y) - (k ? K.gap : K.first), holes); holes.forEach(h => { h.seats = []; });
  let room = CFG.J[4].sky - (count(s) - 1) - s.stuck.length; const order = shuffle([0, 1], r);
  for (const i of order) { const h = holes[i], a0 = h.type === 'longX' ? 0 : h.type === 'longZ' ? Math.PI / 2 : r() * TAU; ws[i].forEach((_, j) => { if (room <= 0) return; room--; const kind = (k + 1) % 3 === 0 && j === 0 && h.type !== 'round' ? shuffle(s.octo ? ['umbrella', 'big', 'dog', 'octo'] : ['umbrella', 'big', 'dog'], r)[0] : 'plain', who = fresh(s, kind); h.seats.push({ who, ...rim(h, a0 + j * Math.PI) }); }); }
  const e = holes.slice().sort((a, b) => bestFit(cellsOf(s), a, slack(s)).n - bestFit(cellsOf(s), b, slack(s)).n)[0], o = holes.find(h => h !== e), lg = holes.filter(h => h.type[0] === 'l');
  /* friends who were snagged wait in turns at the long hole and at the one that suits my star, so neither always staying round nor always playing safe brings everybody back */
  s.stuck.splice(0).forEach((who, i) => { const g = i % 2 || kind4 ? e : lg.length === 1 ? lg[0] : o; g.seats.push({ who, back: true, ...rim(g, .9 + i * 1.1) }); });
}

/* jump 5: the star is torn into groups of neighbours */
function pieces(s) { const r = s.r, left = s.members.slice(1), n = left.length, want = Math.max(1, Math.round(n / CFG.J5.group)), out = [], sizes = [], most = s.passed > 1 ? 4 : 2 /* the first clouds are for learning */; let rest = n; for (let i = want; i > 0; i--) { const k = clamp(Math.round(rest / i + (r() - .5)), i === 1 ? rest : 2, most); sizes.push(Math.min(rest, k)); rest -= sizes[sizes.length - 1]; }
  const free = new Map(left.map(m => [key(m.cell), m])), deg = m => NB.filter(d => free.has(key(plus(m.cell, d)))).length;
  for (const size of sizes) { if (!free.size) break; const list = [...free.values()].sort((a, b) => deg(a) - deg(b) || dist0(b.cell) - dist0(a.cell)), g = [list[0]]; free.delete(key(g[0].cell)); while (g.length < size) { const near = [...free.values()].filter(m => g.some(q => NB.some(d => key(plus(q.cell, d)) === key(m.cell)))); if (!near.length) break; near.sort((a, b) => deg(a) - deg(b) || r() - .5); g.push(near[0]); free.delete(key(near[0].cell)); } out.push(g); }
  while (free.size) { const m = free.values().next().value; free.delete(key(m.cell)); const t = out.filter(g => g.length < most && g.some(q => NB.some(d => key(plus(q.cell, d)) === key(m.cell)))).sort((a, b) => a.length - b.length)[0]; if (t) t.push(m); else out.push([m]); }
  return out.map(g => ({ whos: g.map(m => m.who), cells: g.map(m => [m.cell[0] - g[0].cell[0], m.cell[1] - g[0].cell[1]]), from: V.add(s.p, g[0].off) })); }
function scatter(s, list, T) { const K = CFG.J5, r = s.r, a0 = r() * TAU, n = list.length, ys = shuffle(list.map((_, i) => i), r);
  list.forEach((g, i) => { const a = a0 + i * TAU / n + (r() - .5) * .5, l = K.side[0] + (K.side[1] - K.side[0]) * r(); let y = K.down[0] + (K.down[1] - K.down[0]) * (ys[i] + r()) / n; y = Math.max(y, l < K.near ? Math.sqrt(K.near * K.near - l * l) + 1 : 0); const c = g.cells.reduce((m, q) => { const o = cellOff(q); return { x: m.x + o.x / g.cells.length, z: m.z + o.z / g.cells.length }; }, { x: 0, z: 0 });
    const b = { x: clamp(s.p.x * .5 + Math.cos(a) * l, -22, 22) - c.x, y: -y, z: clamp(s.p.z * .5 + Math.sin(a) * l, -22, 22) - c.z }, from = g.from || V.add(s.p, { x: b.x * 1.6, y: 30, z: b.z * 1.6 }), f = group(s, { ...from, cells: g.cells, whos: g.whos, kind: g.whos.length === 1 ? s.kind[g.whos[0]] : 'plain', calm: true }); f.fly = { a: from, b, low: true, t: 0, T }; }); }
/* friends who come back one by one, or two by two when there would be too many groups */
function singles(s, one, have) { const out = []; while (one.length) { if (have + out.length + one.length > CFG.J5.maxPieces && one.length > 1) out.push({ whos: one.splice(0, 2), cells: [[0, 0], NB[s.r() * 3 | 0]] }); else out.push({ whos: [one.shift()], cells: [[0, 0]] }); } return out; }
function strike(s) { const K = CFG.J5, r = s.r, one = s.stuck.splice(0); s.goal = K.need[s.passed]; /* everybody is back for every cloud */ const N = count(s) + one.length + s.wait.reduce((a, w) => a + w.whos.length, 0);
  if (!s.types) { const [a, b] = shuffle(['longX', 'longZ'], r); s.types = ['round', a, ...shuffle([b, 'three'], r), 'star']; } /* the first cross comes in a long hole, where it is plain to see which side is right */ /* the first hole is wide enough for any way of joining: nobody gets a cross there */
  const h = { ...hole5(s.types[s.passed % s.types.length], N), ...(s.passed ? {} : { R: K.learn }) }, a = r() * TAU, l = 3 + r() * 5; h.x = Math.cos(a) * l; h.z = Math.sin(a) * l; let list = pieces(s); list.push(...s.wait.splice(0), ...singles(s, one, list.length));
  s.members = [s.members[0]]; gifts(s); s.v = { x: 0, y: 0, z: 0 }; s.cur = 0; scatter(s, list, K.slide); addSheet(s, s.alt + s.p.y - K.below, [h]); s.stats.rounds.push({ type: h.type, pieces: list.length, N, t: s.t, cloud: s.passed, need: s.goal }); s.lastGot = s.t; s.boost = false; s.ev.push({ k: 'bolt', n: list.length }); }
const hole5 = (t, N) => { const K = CFG.J5; return { type: t, x: 0, z: 0, ...(t === 'round' ? HOLE.round(1.5 * Math.sqrt(N) + K.round) : t === 'star' ? HOLE.star(K.star, K.starK * (N - 1)) : t === 'three' ? HOLE.three(K.three, K.threeK * (N - 1)) : HOLE[t](K.long, K.longK * (N - 1))) }; };

/* jump 6: lines of friends, and when we are enough a cloud comes up at once with one great hole: exactly our own shape */
function sheet6(s) { const K = CFG.J6, a = s.r() * TAU, l = K.off[0] + (K.off[1] - K.off[0]) * s.r(), m = shape(s).mid; for (const f of s.friends) if (f.pull < 0 && !f.leave) { f.leave = .01; s.lines.push(f.whos); } /* they come again later */ const x = s.p.x + m.x + Math.cos(a) * l, z = s.p.z + m.z + Math.sin(a) * l, k = Math.min(1, 16 / Math.hypot(x, z)); addSheet(s, s.alt + s.p.y - K.near, [{ type: 'own', R: K.own, segs: outlineSegs(cellsOf(s)), x: x * k - m.x, z: z * k - m.z }]); s.miss = null; s.ev.push({ k: 'ours' }); }
/* how many of us the next own hole waits for */
const step6 = s => s.steps && s.steps.length ? s.steps[0] : CFG.J6.want;
/* how long the star is for its width */
function slim(cells) { const P = cells.map(cellOff); let long = 0, short = 1e9; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 12, e = P.map(p => p.x * Math.cos(a) + p.z * Math.sin(a)), l = Math.max(...e) - Math.min(...e) + CFG.tall; long = Math.max(long, l); short = Math.min(short, l); } return long / short; }
function wave6(s) { const K = CFG.J6, r = s.r, w = s.stage++; if (!s.lines) { const u = used(s), left = shuffle(ORDER.filter(i => !u.has(i)), r), n = Math.max(1, Math.round(left.length / K.size)); s.lines = []; for (let i = 0; i < n; i++) s.lines.push(left.splice(0, Math.ceil(left.length / (n - i)))); s.lines = shuffle(s.lines, r); const c0 = count(s), m = Math.max(1, Math.min(K.steps, Math.round((K.want - c0) / 3.5))); /* our own shape comes up three times on the way to 25 */ s.steps = Array.from({ length: m }, (_, i) => Math.round(c0 + (K.want - c0) * (i + 1) / m)); }
  const ds = shuffle([0, 1, 2], r), a0 = r() * TAU; for (let i = 0; i < K.lines; i++) { const whos = s.lines.shift(); if (!whos) continue; const Y = w ? K.down : K.first; const d = NB[ds[i]], n = whos.length, c0 = -(n - 1) / 2, o = cellOff(d), a = a0 + i * Math.PI + (r() - .5) * .6, l = K.side[0] + (K.side[1] - K.side[0]) * r();
    const x = clamp(s.p.x * .6 + Math.cos(a) * l, -20, 20) + c0 * o.x, z = clamp(s.p.z * .6 + Math.sin(a) * l, -20, 20) + c0 * o.z; whos.forEach(q => { if (!s.kind[q]) s.kind[q] = 'plain'; (s.waveOf = s.waveOf || {})[q] = w + 1; }); group(s, { x, y: s.p.y - Y[0] - (Y[1] - Y[0]) * r(), z, cells: whos.map((_, j) => [d[0] * j, d[1] * j]), whos, kind: n === 1 ? s.kind[whos[0]] : 'plain', calm: true, line: w + 1 }); }
  s.waveAt = s.t; s.ev.push({ k: 'wave', w }); }

/* ================================================================ motion */
/* one rule for me, for the signs' look ahead, and for the bots' own feel */
function motion(v, hold, tx, tz, n, dt, G, push = 1) {
  const k = weight(n), l = Math.min(1, Math.hypot(tx, tz)), phi = CFG.tiltMax * DEG * l, h = hold ? (CFG.dive * Math.sin(phi) + G.side * l) / (l || 1) : 0, vy = hold ? -G.dive * Math.cos(phi) : CFG.fallFriend - CFG.fallSpread;
  v.y = toward(v.y, vy, (vy < v.y ? CFG.accDive * push : G.brake) * k * dt);
  const dx = h * tx - v.x, dz = h * tz - v.z, d = Math.hypot(dx, dz), a = Math.min(1, G.acc * k * dt / (d || 1)); v.x += dx * a; v.z += dz * a;
}
function friendMove(f, s, dt) {
  const o = f.p;
  if (f.fly) { const y = f.fly; y.t = Math.min(1, y.t + dt / y.T); const e = y.t * y.t * (3 - 2 * y.t), b = y.rel ? V.add(s.p, y.b) : y.low ? { ...y.b, y: s.p.y + y.b.y } : y.b; f.p = V.add(V.mul(y.a, 1 - e), V.mul(b, e)); if (y.arc) { const k = Math.sin(Math.PI * e); f.p.x += y.arc[0] * k; f.p.z += y.arc[1] * k; } f.home = { ...f.p }; if (y.t >= 1) { f.fly = null; f.kindOff = false; } f.v = P0(); return; }
  if (f.leave) { f.leave += dt; f.home = { ...f.home, y: f.home.y + 30 * dt * Math.min(1, f.leave) }; f.p = { ...f.home }; return; }
  f.beside = o.y - s.p.y > CFG.dart.side && !f.swim && f.spin <= 0 && s.stun <= 0 ? (f.beside || 0) + dt : 0;
  if ((o.y - s.p.y > CFG.dart.at && f.spin <= 0 && s.stun <= 0) || f.beside > CFG.dart.wait) return dart(s, f);
  if (f.swim && f.spin <= 0) { const K = CFG.swim, long = s.jump === 6 ? Math.max(0, (f.swimT = (f.swimT || 0) + dt) - CFG.J6.patient) : 0, share = Math.min(1, K.share + long * .06), /* last jump: who has been swimming for long keeps up with me even while I dive */ [x, z] = nearPair(s, f, s.p), l = Math.hypot(x, z), v = l > K.near ? Math.min(K.side, (l - K.near) * 2) / l : 0, H = s.p.y - o.y, vy = share * s.v.y + clamp(K.k * H, -K.down, K.up); f.home = { x: f.home.x - x * v * dt, y: f.home.y + vy * dt, z: f.home.z - z * v * dt }; f.p = { ...f.home }; if (dt > 0) f.v = V.mul(V.sub(f.p, o), 1 / dt); return; }
  const K = CFG.kinds, H = s.p.y - f.home.y; let dx = 0, dz = 0, vy = 0; f.home = { ...f.home };
  if (f.spin > 0) { f.spin -= dt; f.home.x += f.kx * dt; f.home.z += f.kz * dt; }
  if (!f.calm) { if (f.kind === 'umbrella') vy = CFG.umbrellaUp; if (f.kind === 'big') { /* heavy: falls fast, and opens his arms when I come near. From then on he is like everybody else */ if (H > 0 && H < K.big.near && s.hold) f.near = true; f.bv = f.near ? toward(f.bv || 0, 0, CFG.accBrake * dt) : H > K.big.far ? 0 : -(s.gift.dive - K.big.flee); vy = f.bv; } if (f.kind === 'dog') { const a = s.t * TAU / K.dog.T + f.ph; dx = K.dog.r * Math.sin(a); dz = K.dog.r * Math.cos(a); } }
  /* there is a cross on him and I go round: he sinks along for a while, so that there is time for it. Not any more once I let go */ if (s.hold && !s.probe && s.cross && s.cross.id === f.id && H > 0 && H < 45 && (f.wait5 = (f.wait5 || 0) + dt) < 7) vy += CFG.turn.slow * s.v.y;
  f.home.y += vy * dt; f.p = { x: f.home.x + dx, y: f.home.y, z: f.home.z + dz }; if (dt > 0) f.v = V.mul(V.sub(f.p, o), 1 / dt);
}
/* gone past: down again, round the star and not through it. Both friends of a pair go together */
function dart(s, f) { const K = CFG.dart, go = f.pair ? s.friends.filter(o => o.pair === f.pair && o.pull < 0 && !o.leave && !o.fly && o.spin <= 0) : [f]; if (s.over === f.id) { s.over = 0; missed(s, f); }
  const [nx, nz] = nearPair(s, f, glide(s)), nl = Math.hypot(nx, nz), near1 = nl > K.within ? [nx * (1 - K.within / nl), nz * (1 - K.within / nl)] : [0, 0]; /* never further to the side than I can reach on the way down */
  const R = shape(s).w / 2 + K.round; for (const o of go) { const x = o.p.x - s.p.x, z = o.p.z - s.p.z, l = Math.hypot(x, z), k = Math.max(0, R - l), a = l > .5 ? [x / l * k, z / l * k] : [k, 0]; o.fly = { a: { ...o.p }, b: { x: clamp(o.p.x - near1[0], -22, 22), y: -K.down, z: clamp(o.p.z - near1[1], -22, 22) }, low: true, arc: a, t: 0, T: K.T }; o.come = false; o.vy = 0; o.v = P0(); } if (!s.probe) s.ev.push({ k: 'dart', id: f.id }); }
/* this friend was missed: too early, too far, bumped, or flown past */
function missed(s, f) { const K = CFG.swim; if (s.probe || f.pull >= 0 || f.leave || s.t - (f.missAt === undefined ? -9 : f.missAt) < K.gate) return; f.missAt = s.t; f.missed = (f.missed || 0) + 1; if (f.missed < K.after || f.swim) return; f.swim = true; f.taps = s.taps; f.calm = true; f.come = false; f.vy = 0; f.home = { ...f.p }; s.ev.push({ k: 'swim', id: f.id }); }
/* do the star and a group touch, and how? every pair of people counts */
function sideGap(s, f, at = s.p) { let d = 1e9; for (const q of f.cells) { const o = cellOff(q), x = f.p.x + o.x - at.x, z = f.p.z + o.z - at.z; for (const m of s.members) { const h = Math.hypot(x - m.off.x, z - m.off.z); if (h < d) d = h; } } return d; }
/* only open arms hold on: flying past with arms folded never picks anybody up. A friend who swam to me takes my hand in any case, once I have pressed again since (whoever never lets go gets nobody) */
function touch(s, f) { const dy = f.p.y - s.p.y; if (Math.abs(dy) > CFG.catchY) return ''; const rel = V.len(V.sub(s.v, f.v)), vc = vCatch(s), side = sideGap(s, f); if (rel <= vc) return side <= reach(s) && (!s.hold || (f.swim && (s.taps > f.taps || f.swimT > CFG.J6.patient + 4))) ? 'catch' : ''; return Math.hypot(side, dy) <= CFG.bumpR ? 'bump' : ''; }
/* what happens to this friend if I let go right now: the real step is run ahead on a copy, so the sign cannot disagree with the rule. Everybody else around is in the copy too: when another one takes my hand first, it runs on, to see whether this one is caught as well */
function letGo(s, f) {
  if (f.fly || f.leave || f.spin > 0 || s.stun > 0) return '';
  const copy = o => ({ ...o, fly: o.fly ? { ...o.fly } : null }), g = copy(f), sheet = curSheet(s), K = CFG.grace, t0 = s.t, q = { ...s, v: { ...s.v }, probe: true, members: s.members.map(m => ({ ...m })), kind: { ...s.kind }, friends: s.friends.filter(o => o === f || (o.pull < 0 && !o.leave && Math.abs(o.p.y - f.p.y) < 50)).map(o => o === f ? g : copy(o)), ev: [], sheets: [], stats: { bumps: 0, catches: [], presses: 0 } }, up = g.p.y > s.p.y, n = (up ? 360 : 180) + Math.ceil((Math.max(0, s.slow) + Math.max(0, s.stop)) * 60); let other = 0;
  for (let i = 0; i < n; i++) { step(q, { hold: false, x: 0, z: 0 }, 1 / 60); if (s.jump > 4 && sheet) { /* too late: the hole counts before the hands meet */ const h = q.alt + q.p.y - sheet.alt; if (h <= CFG.focus && !(q.t - t0 < K.drop - .05 && h > CFG.focus - K.to)) return ''; }
    if (g.fly) return ''; /* gone past */
    for (const e of q.ev.splice(0)) if (e.k === 'reach') { if (e.id === f.id) return 'catch'; other++; } else if (e.k === 'bump' && !other) return 'bump'; if (g.leave || (!up && q.v.y > g.v.y && q.p.y > g.p.y + CFG.catchY + 1)) return ''; if (up && q.p.y > g.p.y + CFG.catchY + 1) return '';
    if (s.jump === 6 && count(q) >= step6(s) && !q.friends.some(o => o.pull >= 0)) return ''; /* enough hands: the rest fly on */
    if (s.jump < 3 && q.alt + q.p.y <= CFG.deploy && !q.friends.some(o => o.pull >= 0)) return ''; /* the jump is over first */ }
  return '';
}
const glide = s => { const k = 2 * s.gift.acc * weight(count(s)), h = Math.hypot(s.v.x, s.v.z); return { x: s.p.x + s.v.x * h / k, z: s.p.z + s.v.z * h / k }; };
function hoop(s, f) { const v = f.v.y - s.v.y; return s.hold && s.p.y > f.p.y && v > vCatch(s) ? (v * v - 4) / (2 * s.gift.brake * weight(count(s))) + 2 : 0; }
/* far, over (my shadow is in the circle), open (let go now: a catch), late (even letting go now: a bump). Worked out once per instant */
function sign(s, f) { if (f.sgT === s.t && !s.probe) return f.sg; const r = letGo(s, f), g = glide(s); f.sgT = s.t; return f.sg = r === 'bump' ? 'late' : r === 'catch' ? 'open' : sideGap(s, f, g) <= reach(s) ? 'over' : 'far'; }

function beginPull(s, f, rel) {
  f.pv = !s.probe && s.jump === 5 && !s.passed ? cleanCell(s, f) : !s.probe && s.jump === 5 && !(s.sure && s.sure.id === f.id && s.t - s.sure.t < 6 && !f.swim) ? cleanCell(s, f) : bestCell(s, f); f.cell = f.pv; f.pull = 0; f.from = V.sub(f.p, s.p); f.rel = rel; f.gold = !s.probe && s.perfect === f.id; s.miss = null; s.perfect = 0; s.ev.push({ k: 'reach', id: f.id });
  if (f.gold) { s.boost = true; s.stats.perfect++; } s.row = 0; s.slow = 0;
  if (f.pair) { for (const o of s.friends) if (o.pair && o.pair !== f.pair && o.pull < 0 && !o.leave) o.leave = .01; }
}
function endPull(s, f) {
  f.cells.forEach((q, i) => s.members.push({ who: f.whos[i], cell: plus(q, f.cell), off: V.add(cellOff(q), V.sub(f.p, s.p)) })); s.friends = s.friends.filter(g => g !== f); gifts(s); s.stop = CFG.hitStop; s.lastGot = s.t;
  s.stats.catches.push({ t: s.t, rel: f.rel, n: f.cells.length, line: f.line }); s.ev.push({ k: 'catch', whos: f.whos, kind: f.kind, n: count(s), add: f.cells.length, gold: f.gold, at: { ...f.p } });
}
function bump(s, f, rel) {
  let b = null, bd = 1e9; for (const q of f.cells) { const o = cellOff(q); for (const m of s.members) { const x = s.p.x + m.off.x - f.p.x - o.x, z = s.p.z + m.off.z - f.p.z - o.z, l = Math.hypot(x, z); if (l < bd) { bd = l; b = [x, z, f.p.x + o.x, f.p.z + o.z]; } } }
  let [dx, dz] = b, h = Math.hypot(dx, dz); if (h < .2) { dx = f.id % 2 ? 1 : -1; dz = .3; h = Math.hypot(dx, dz); } dx /= h; dz /= h;
  s.v = { x: dx * CFG.bumpSide, y: CFG.bumpUp * (s.p.y >= f.p.y ? 1 : -1), z: dz * CFG.bumpSide }; s.stun = CFG.stun; s.stop = .06; s.stats.bumps++; s.row++; s.boost = s.push = false; s.perfect = 0;
  f.spin = CFG.stun; f.kx = -dx * CFG.bumpPush / CFG.stun; f.kz = -dz * CFG.bumpPush / CFG.stun; missed(s, f); s.ev.push({ k: 'bump', id: f.id, rel, at: { x: b[2], y: (s.p.y + f.p.y) / 2, z: b[3] }, hoop: hoop({ ...s, hold: true, v: { x: 0, y: -rel, z: 0 } }, f) });
}

/* ================================================================ one step. inp: {hold, x, z}: tilt as a world direction of length 0..1 */
function step(s, inp, dt) {
  s.t += dt; const real = dt;
  if (s.stop > 0) { s.stop -= dt; dt *= CFG.hitStopK; } else if (s.slow > 0) { s.slow -= dt; dt *= s.slowK; } /* in the copy of letGo too: smaller steps end a hair further off */
  if (s.state === 'bed') return bed(s, real);
  const hold = s.state === 'fall' && !!inp.hold && s.stun <= 0, T = s.probe ? null : target(s, s.cur), sheet = curSheet(s);
  if (!s.probe) { if (inp.hold && !s.finger) s.taps++; s.finger = !!inp.hold; } /* the finger itself: a bump does not count as letting go */
  if (!s.probe && s.state === 'fall') {
    const hp = T ? hoop(s, T) : 0, gap = T ? s.p.y - T.p.y - hp : 0;
    if (hold && !s.hold) { s.stats.presses++; s.tx = s.tz = 0; s.perfect = 0; s.hoopAt = -9; s.crossed = 0; if (s.boost) { s.boost = false; s.push = true; s.v.y = Math.min(s.v.y, -CFG.pushV); s.ev.push({ k: 'push' }); } }
    if (s.hold && hp && gap <= 0 && s.crossed !== T.id) { s.crossed = T.id; s.hoopAt = s.t; s.ev.push({ k: 'hoop' }); }
    if (s.hold && hp && gap <= Math.max(0, -s.v.y * .12) && s.slowFor !== T.id && ((s.jump === 1 && count(s) === 1 && !s.stats.catches.length) || s.row >= 2)) { const q = s.row >= 2 ? CFG.slowBump : CFG.slowHoop; s.slowK = q[0]; s.slow = q[1]; s.slowFor = T.id; }
    if (!hold && s.hold) { s.push = false; s.letAt = s.t; if (T && hp && ((s.crossed === T.id && s.t - s.hoopAt <= CFG.perfect) || (gap > 0 && gap <= (T.v.y - s.v.y) * CFG.perfect))) s.perfect = T.id;
      if (T) { const g = sign(s, T), H = s.p.y - T.p.y, sd = sideGap(s, T, glide(s)), R = reach(s), K = CFG.tell, mate = T.pair && s.friends.find(o => o !== T && o.pair === T.pair && o.pull < 0 && !o.leave); if (g === 'open' || (mate && sign(s, mate) === 'open')) { s.sure = { id: T.id, t: s.t }; s.keep = s.t + CFG.grace.drop; } else if (g !== 'late' && H > K.low) { /* always a reason. Only a near miss counts for the friend who comes by himself after two */ const why = sd > R ? 'far' : 'early', near = T.v.y - s.v.y > 6 && (sd > R ? H < hp + 4 && sd < R + K.far : H > hp && H < hp + K.early); s.miss = { id: T.id, why, near, t: s.t }; } } }
    if (hold) s.miss = null; if (s.miss && s.t - s.miss.t > CFG.tell.after) { const f = s.friends.find(f => f.id === s.miss.id && f.pull < 0 && !f.leave); if (f) { s.ev.push({ k: 'miss', why: s.miss.why, id: f.id }); s.stats.miss = (s.stats.miss || 0) + 1; if (s.miss.near) missed(s, f); } s.miss = null; }
    if (T && !T.fly) { const H = s.p.y - T.p.y; if (H > CFG.swim.above) s.over = T.id; else if (H < CFG.swim.below && s.over === T.id) { s.over = 0; missed(s, T); } }
    if (s.jump > 4 && sheet && T && hold) { const H = toSheet(s) - CFG.focus; if (H < CFG.grace.from && H > -CFG.grace.to && sign(s, T) === 'open') s.keep = s.t + CFG.grace.hold; }
  }
  s.hold = hold; s.stun = Math.max(0, s.stun - dt); s.open += ((hold ? 0 : 1) - s.open) * ease(CFG.poseT, dt);
  const k = ease(CFG.tiltT, dt); s.tx += ((hold ? inp.x : 0) - s.tx) * k; s.tz += ((hold ? inp.z : 0) - s.tz) * k;
  if (s.state === 'won') { s.v.y = toward(s.v.y, 0, 14 * dt); s.v.x = toward(s.v.x, 0, 20 * dt); s.v.z = toward(s.v.z, 0, 20 * dt); }
  else if (s.stun <= 0) { motion(s.v, hold, s.tx, s.tz, count(s), dt, s.gift, s.push ? CFG.pushK : 1); if (s.push && s.v.y <= -s.gift.dive * .99 * Math.cos(CFG.tiltMax * DEG * Math.min(1, Math.hypot(s.tx, s.tz)))) s.push = false; }
  let hx = 0, hz = 0; if (hold) { const g = glide(s); let dx = 0, dz = 0, lim = 0; if (T) { const sp = T.pair ? pairSpot(s, T) : null, c = sp ? [sp.me.x - g.x, sp.me.z - g.z] : nearPair(s, T, g); dx = c[0]; dz = c[1]; lim = reach(s) + CFG.assistR; } else if (sheet && focusHole(s)) { const h = holeFor(s, sheet, g), f = fitOf(s, h); dx = h.x + f.x - g.x; dz = h.z + f.z - g.z; lim = CFG.assistR; } const l = Math.hypot(dx, dz); if (l < lim && l > .3) { hx = dx / l * CFG.assist; hz = dz / l * CFG.assist; } }
  else if (sheet && !s.probe && s.stun <= 0 && toSheet(s) < (s.jump === 6 ? 400 : CFG.drawIn.from) && focusHole(s)) { /* the air over a hole draws a star that is nearly right a little further in */ const g = landing(s), h = holeFor(s, sheet, g), f = fitOf(s, h), dx = h.x + f.x - g.x, dz = h.z + f.z - g.z, l = Math.hypot(dx, dz); if (l < CFG.drawIn.r && l > .2) { hx = dx / l * CFG.drawIn.v; hz = dz / l * CFG.drawIn.v; } }
  s.p = V.add(s.p, V.mul({ x: s.v.x + hx, y: s.v.y, z: s.v.z + hz }, dt));
  const r = Math.hypot(s.p.x, s.p.z); s.gust = clamp((r - CFG.edge) / (CFG.edgeMax - CFG.edge), 0, 1); if (s.gust > 0) { const a = CFG.edgeAcc * s.gust * dt / r; s.v.x -= s.p.x * a; s.v.z -= s.p.z * a; if (r > CFG.edgeMax) { s.p.x *= CFG.edgeMax / r; s.p.z *= CFG.edgeMax / r; } }
  if (s.jump === 3) { /* no floor here: the land comes nearer with every lantern */ const a = CFG.J3.high + (CFG.J3.low - CFG.J3.high) * part3(s); s.alt += (a - s.p.y - s.alt) * ease(1.5, dt); } else s.alt -= CFG.fallFriend * dt;
  if (!s.probe) for (const m of s.members) { const o = cellOff(m.cell); if (Math.abs(m.off.x - o.x) + Math.abs(m.off.z - o.z) + Math.abs(m.off.y) > 1e-4) m.off = V.add(m.off, V.mul(V.sub(o, m.off), ease(CFG.offT, dt))); }
  for (const f of s.friends.slice()) { if (f.pull >= 0) { f.pull += dt / CFG.pullT; const u = Math.min(1, f.pull), e = u * u * (3 - 2 * u); f.p = V.add(s.p, V.add(V.mul(f.from, 1 - e), V.mul(cellOff(f.cell), e))); f.v = { ...s.v }; if (f.pull >= 1) endPull(s, f); } else friendMove(f, s, dt); }
  if (!s.probe) for (const f of s.friends) f.sgT = -1; /* everybody moved: a sign worked out before the move would be one picture old */
  if (!s.probe && s.jump === 3) stream(s, dt);
  if (s.state !== 'fall') return s;
  const shut = sheet && s.jump > 4 && holeNear(s);
  if (!shut) { const near = []; for (const f of s.friends) { if (f.pull >= 0 || f.fly || f.leave || f.spin > 0 || s.stun > 0) continue; const t = touch(s, f); if (t) near.push([t === 'catch' ? 0 : 1, sideGap(s, f), f, t]); }
    near.sort((a, b) => a[0] - b[0] || a[1] - b[1]); for (const [, , f, t] of near) { if (f.leave) continue; const rel = V.len(V.sub(s.v, f.v)); if (t === 'catch') beginPull(s, f, rel); else if (!near.some(q => q[3] === 'catch')) { bump(s, f, rel); break; } } }
  if (!s.probe && s.jump === 3) { if (!s.eyeSet) { /* without a page the camera runs along here, the same one */ s.cam = s.cam || camCreate(); camStep(s.cam, s, null, 390 / 844, dt, 'play'); s.eye = s.cam.pos; } festival(s); } if (s.state !== 'fall') return s;
  if (!s.probe && s.jump > 4 && sheet && !sheet.done && focusHole(s) && !s.friends.some(f => !f.leave)) { const K = CFG.rush, H = toSheet(s); if (H > K.to) sheet.alt += Math.min(H - K.to, ((H - K.to) * K.k + K.v) * dt); }
  if (!s.probe && sheet && !sheet.done && s.stun <= 0 && focusHole(s)) { const K = CFG.rush, H = toSheet(s), g = glide(s), h = holeFor(s, sheet, g), f = fitOf(s, h), red = reds(s), meIn = !red.some(m => !m.who); /* never while I hang beside the hole myself: I need the time to get there */ s.above = H > K.last && meIn && s.t > K.see && Math.hypot(s.v.x, s.v.z) < K.slow && (red.length <= f.n || (!hold && Math.hypot(h.x + f.x - g.x, h.z + f.z - g.z) < 1)) ? (s.above || 0) + dt : 0; if (s.above > K.still && !sheet.good) { sheet.good = true; if (s.jump === 4) s.ev.push({ k: 'good' }); } if (s.above > K.still) sheet.alt += Math.min(H - K.last, ((H - K.last) * K.k2 + K.v2) * dt); }
  if (!s.probe) { turnTo(s, dt, inp); const T1 = s.cur && s.friends.find(f => f.id === s.cur); if (T1 && T1.pull < 0 && s.jump > 1 && (s.tick = (s.tick || 0) + 1) % 3 === 0) T1.pv = s.jump === 5 && (T1.swim || !s.passed) ? cleanCell(s, T1, glide(s)) : bestCell(s, T1, glide(s)); s.cross = s.state === 'fall' && s.cur ? crossing(s, T1) : null; director(s); const q = s.state === 'fall' && s.jump > 3 ? curSheet(s) : null; s.red = q && toSheet(s) < 6 ? { q, who: new Set(reds(s).map(m => m.who)), all: new Set(s.members.map(m => m.who)) } : null; } return s;
}
/* offset from my shadow's nearest person to the group's nearest person */
function nearPair(s, f, g) { let b = [0, 0], d = 1e9; for (const q of f.cells) { const o = cellOff(q); for (const m of s.members) { const x = f.p.x + o.x - g.x - m.off.x, z = f.p.z + o.z - g.z - m.off.z, l = Math.hypot(x, z); if (l < d) { d = l; b = [x, z]; } } } return b; }
/* jump 2: the place for the middle of my star from which both friends of a pair are in reach, or null. Searched again only when my shape or the pair changes */
function pairSpot(s, f) { const o = f.pair && s.friends.find(g => g !== f && g.pair === f.pair && g.pull < 0 && !g.leave); if (!o) return null; const k = s.members.map(m => key(m.cell)).join(' ') + f.pair + (s.easy ? '!' : '') + [f, o].map(g => Math.round(g.p.x) + ',' + Math.round(g.p.z)).sort(); if (s.spotK === k) return s.spot; const mid = shape(s).mid, cx = (f.p.x + o.p.x) / 2 - mid.x, cz = (f.p.z + o.p.z) / 2 - mid.z, R = reach(s) - .5; let sx = 0, sz = 0, n = 0; for (let x = -7; x <= 7; x++) for (let z = -7; z <= 7; z++) { const p = { x: cx + x, y: 0, z: cz + z }; if (sideGap(s, f, p) <= R && sideGap(s, o, p) <= R) { sx += p.x; sz += p.z; n++; } } s.spotK = k; return s.spot = n ? { x: sx / n + mid.x, z: sz / n + mid.z, n, me: { x: sx / n, z: sz / n } } : null; }
const catchable = s => s.friends.filter(f => f.pull < 0 && !f.fly && !f.leave);
/* the hole is what matters now: always in jump 4, near the cloud or with nobody left to hold in 5 and 6 */
const holeNear = s => { const h = toSheet(s); return h <= CFG.focus && !(s.keep > s.t && h > CFG.focus - CFG.grace.to); };
function focusHole(s) { const q = curSheet(s); if (!q) return false; if (s.jump === 4) return true; if (holeNear(s)) return true; return !s.friends.some(f => !f.leave); }
const holeFor = (s, q, g) => { if (q.holes.length === 1) return q.holes[0]; const mid = shape(s).mid; return q.holes.slice().sort((a, b) => holeD(a, g.x + mid.x, g.z + mid.z) - holeD(b, g.x + mid.x, g.z + mid.z))[0]; };
/* once chosen a friend stays the one: until I hold him, go past him, or clearly head for somebody else */
function target(s, cur) { if (!s.probe && focusHole(s)) { s.cur = 0; return null; } const c = cur && s.friends.find(f => f.id === cur); if (c && c.pull < 0 && !c.fly && !c.leave) return c; const g = glide(s); let b = null, bs = 1e9; for (const f of s.friends) { if (f.pull >= 0 || f.fly || f.leave) continue; const q = sideGap(s, f, g) + .3 * Math.abs(s.p.y - f.p.y) + (f.p.y > s.p.y + 1 ? 40 : 0); /* somebody below me first */ if (q < bs) { bs = q; b = f; } } if (!s.probe) s.cur = b ? b.id : 0; return b; }

/* jump 5: would the friend I go for snag where he would hold now, although there is a place for him without a cross? Then {id, c: that place} */
function crossing(s, T) { const q = curSheet(s); if (s.jump !== 5 || !s.passed || !T || T.fly || !T.pv || !q || q.go) return null; if (s.cross && s.cross.id === T.id && s.cross.pv === key(T.pv) && s.cross.n === count(s) && (s.crossK = (s.crossK || 0) + 1) % 8) return s.cross; const n = c => bestFit(cellsOf(s).concat(T.cells.map(a => plus(a, c))), q.holes[0], slack(s)).n, now = n(T.pv); if (now <= fitOf(s, q.holes[0]).n) return null; const c = cleanCell(s, T); return n(c) < now ? { id: T.id, c, pv: key(T.pv), n: count(s) } : null; }
/* the friend my finger points at. way: how far the finger's direction is from the direction to a friend, 0..180; 0 as soon as he is in reach */
function off(s, f, g, x, z) { const [a, b] = nearPair(s, f, g), l = Math.hypot(a, b), m = Math.hypot(x, z); return l <= reach(s) ? 0 : Math.acos(clamp((a * x + b * z) / (l * m || 1), -1, 1)) / DEG; }
/* the ring moves on only when I drag away from my friend and towards another one. Once it was solid or yellow it stays until I hold him or am past him, or have clearly left him */
function turnTo(s, dt, inp) { const K = CFG.turn, T = s.cur && !focusHole(s) && s.hold ? target(s, s.cur) : null; /* never while I have let go and drift */ if (!T) { s.turn = 0; return; }
  const g = glide(s), R = reach(s), a = sideGap(s, T, g), drag = s.hold && Math.hypot(inp.x, inp.z) > K.drag; if (a <= R || sign(s, T) === 'open') s.lock = T.pair || T.id; const lock = s.lock === (T.pair || T.id); if (s.cross && s.cross.id === T.id && drag && a < R + 12) { const c = cellOff(s.cross.c), x = T.p.x - c.x - g.x, z = T.p.z - c.z - g.z; if ((x * inp.x + z * inp.z) / (Math.hypot(x, z) * Math.hypot(inp.x, inp.z) || 1) > Math.cos(K.round * DEG)) { s.turn = 0; return; } } /* on the way round him */
  if (a <= R || (lock && a < R + K.left) || (drag && off(s, T, g, inp.x, inp.z) < K.keep)) { s.turn = 0; return; }
  let b = null, bs = 1e9; for (const f of s.friends) { if (f === T || f.pull >= 0 || f.fly || f.leave || (T.pair && f.pair === T.pair)) continue; const q = sideGap(s, f, g), h = s.p.y - f.p.y; if (h < 2) continue; if (drag) { const w = off(s, f, g, inp.x, inp.z), v = q + .3 * h + w * .3; if (w < K.aim && v < bs) { bs = v; b = f; } } else if (q <= R && a > q + K.side && q + .3 * h < bs) { bs = q + .3 * h; b = f; } }
  s.turn = b ? (s.turn || 0) + dt : 0; if (s.turn > (drag ? K.wait : K.idle)) { s.cur = b.id; s.turn = 0; s.lock = 0; } }
/* ================================================================ what happens next */
const friendsOf = s => count(s) - 1;
function finish(s) { if (s.state !== 'fall') return; s.state = 'won'; s.ev.push({ k: 'won' }); }
function toBed(s, why = 'low') { s.state = 'bed'; s.bedT = 0; s.beds++; s.stats.beds++; s.easy = s.beds >= CFG.easyBeds; s.hold = false; s.v = P0(); s.stun = 0; s.boost = false; s.miss = null; s.red = null; s.ev.push({ k: 'bed', why, left: s.jump === 6 ? CFG.J6.want - count(s) : s.goal - friendsOf(s) }); }
function bed(s, dt) { const a = s.bedT; s.bedT += dt; const u = Math.min(1, s.bedT / CFG.bedT); s.open += (1 - s.open) * ease(.1, dt); for (const m of s.members) { const o = cellOff(m.cell); m.off = V.add(m.off, V.mul(V.sub(o, m.off), ease(CFG.offT, dt))); }
  const lift = t => t < .25 ? 0 : 1 - (1 - (t - .25) / .75) ** 2, d = (lift(u) - lift(Math.min(1, a / CFG.bedT))) * CFG.bedUp; s.alt += d;
  if (u >= 1) { s.state = 'fall'; s.v = { x: 0, y: 6, z: 0 }; s.lastGot = s.t;
    if (s.jump === 6 && !s.again) { s.helped = s.stats.catches.length; s.lastGot = s.t - 4; } /* came down with too few: somebody swims to me soon */ if (s.jump < 3 || (s.jump === 6 && !s.again)) { s.friends = s.friends.filter(f => !f.leave); s.friends.forEach((f, i) => { const a = s.r() * TAU, l = f.pair ? 9 : 5; f.home = { x: clamp(s.p.x + Math.cos(a) * l, -24, 24), y: s.p.y - 30 - s.r() * 20, z: clamp(s.p.z + Math.sin(a) * l, -24, 24) }; f.p = { ...f.home }; f.come = false; f.vy = 0; f.spin = 0; }); }
    const q = s.again; s.again = null; /* the same cloud comes once more */
    if (s.jump === 4) { if (q) { q.done = false; q.tries = (q.tries || 0) + 1; q.alt = s.alt + s.p.y - CFG.J4.first; } else { s.extra = (s.extra || 0) + CFG.J4.more; const was = s.sheets.length; sheet4(s); s.sheets[was].alt = s.alt + s.p.y - CFG.J4.first; } }
    if (s.jump === 6 && q) { q.done = false; q.tries = (q.tries || 0) + 1; q.holes = q.holes.map(h => ({ ...h, R: h.R + CFG.J6.wider, fk: '' })); q.alt = s.alt + s.p.y - CFG.J6.again; }
    if (s.jump === 5 && q) { const five = s.jump === 5, K = five ? CFG.J5 : CFG.J6, list = s.wait.splice(0), N0 = count(s); list.push(...singles(s, s.stuck.splice(0), list.length)); scatter(s, list, CFG.J5.slide); q.done = q.go = false; q.tries = (q.tries || 0) + 1;
      for (const f of s.friends) { f.missed = CFG.swim.after - 1; if (q.tries >= CFG.swim.tries) { f.missed++; f.swim = true; f.taps = s.taps; } } if (five) { /* every time the hole is wider and one friend fewer is enough */ q.holes = q.holes.map(h => ({ ...h, R: h.R + K.wider, R0: h.R0 || h.R, was: h.R, fk: '' })); s.goal = Math.max(K.least, K.need[s.passed] - q.tries); s.ev.push({ k: 'again', tries: q.tries, need: s.goal }); }
      q.alt = s.alt + s.p.y - (list.length ? K.again : 500); if (five) s.stats.rounds.push({ type: q.holes[0].type, pieces: list.length, N: N0 + list.reduce((a, g) => a + g.whos.length, 0), t: s.t, cloud: s.passed, need: s.goal, again: true }); } }
  return s; }
function director(s) {
  const pulling = s.friends.some(f => f.pull >= 0), low = s.alt + s.p.y <= CFG.deploy && !(s.sure && s.t - s.sure.t < CFG.grace.drop && s.friends.some(f => f.id === s.sure.id && !f.fly && !f.leave)); /* never while a friend let go at yellow is on the way */ s.friends = s.friends.filter(f => !f.leave || f.leave < 2.5);
  if (s.jump < 3) {
    if (s.jump === 2 && !pulling && friendsOf(s) >= s.goal) return finish(s); const live = s.friends.filter(f => !f.leave); if (!live.length && !pulling) { const last = s.jump === 1 ? 4 : 3 + CFG.J2.rounds; if (s.stage >= last) return finish(s); script(s); }
    if (low && !pulling) { if (friendsOf(s) >= s.goal) finish(s); else toBed(s); }
  }
  const q = curSheet(s); if (q && s.p.y <= sheetY(s, q)) cross(s, q);
  if (s.state !== 'fall') return;
  if (s.jump === 4 && !curSheet(s) && !s.friends.some(f => f.pull >= 0)) { if (s.sheets.length < CFG.J4.sheets + (s.extra || 0)) sheet4(s); else if (friendsOf(s) >= s.goal) finish(s); else toBed(s); }
  if (s.jump === 5) { if (s.boltAt && s.t >= s.boltAt) { s.boltAt = 0; strike(s); }
    /* enough of us fit through the hole: nobody waits for the rest, they are back at the next lightning */ if (q && !q.done && !q.go && !pulling && s.friends.every(f => !f.fly) && count(s) - fitOf(s, q.holes[0]).n > s.goal) { const T = target(s, s.cur); if (!(s.sure && s.t - s.sure.t < (s.hold ? CFG.grace.drop : 6) && s.friends.some(f => f.id === s.sure.id && !f.leave)) && !(T && s.hold && sign(s, T) === 'open')) { q.go = true; /* and the hole opens a little, so that a small mistake in aiming costs nobody */ q.holes = q.holes.map(h => ({ ...h, R: h.R + CFG.J5.spare, fk: '' })); for (const f of s.friends) if (!f.leave) { s.wait.push({ whos: f.whos, cells: f.cells }); f.leave = .01; } s.ev.push({ k: 'go' }); } } }
  if (s.jump === 6 && !q && !pulling) { if (count(s) >= step6(s)) return sheet6(s); if (low) return toBed(s); }
  if (s.jump === 6 && !q && s.lines && s.lines.length) { const live = s.friends.filter(f => !f.leave).length; if (!live && !s.doneAt) s.doneAt = s.t; if (live) s.doneAt = 0; if ((s.doneAt && s.t - s.doneAt >= CFG.J6.rest) || (live < 3 && s.t - s.waveAt >= CFG.J6.every)) { s.doneAt = 0; wave6(s); } }
  if (s.jump !== 4 && s.jump !== 3 && s.t - s.lastGot > (s.jump === 6 ? CFG.J6.helpT - (s.helped === s.stats.catches.length ? CFG.J6.sooner : 0) : CFG.helpT) && !(q && holeNear(s))) { const f = catchable(s).filter(f => !f.swim).sort((a, b) => sideGap(s, a) + Math.abs(a.p.y - s.p.y) - sideGap(s, b) - Math.abs(b.p.y - s.p.y))[0]; if (s.sure && s.t - s.sure.t < 6) { const g = s.friends.find(o => o.id === s.sure.id); if (s.jump === 6 && g && !g.swim && !g.fly && s.t - s.lastGot > CFG.J6.helpT + 8) { g.missed = CFG.swim.after; g.swim = true; g.taps = s.taps; g.calm = true; g.come = false; g.vy = 0; g.home = { ...g.p }; s.lastGot = s.t; s.ev.push({ k: 'swim', id: g.id }); } return; } /* let go at yellow again and again, too short each time: this friend comes too, without being flown off */ if (f && s.t - s.lastGot < (s.jump === 6 ? CFG.J6.helpT + 4 : CFG.helpT + 8) && letGo(s, f) === 'catch') return; /* never swims off while the sign is yellow */ if (f) { const a = s.r() * TAU, l = CFG.helpSide * .8; f.fly = { a: { ...f.p }, b: { x: Math.cos(a) * l, y: -CFG.helpY, z: Math.sin(a) * l }, rel: true, t: 0, T: 1.4 }; f.come = false; f.vy = 0; f.calm = f.kind !== 'plain' ? true : f.calm; s.ev.push({ k: 'help' }); const n = s.stats.catches.length; if (s.helped === n) { f.fly.b.y = -10; /* helped once already and still no hand: now the friend comes to me */ f.missed = CFG.swim.after; f.swim = true; f.taps = s.taps; f.calm = true; s.ev.push({ k: 'swim', id: f.id }); } s.helped = n; } if (f || s.jump !== 6) s.lastGot = s.t; }
}
/* the moment the star meets a cloud. Whoever was red in the last picture is held back, always; and when that is me, I bounce and the same cloud comes again: nobody passes beside a hole */
function cross(s, q) { const last = s.red && s.red.q === q ? s.red : null;
  for (const f of s.friends.slice()) if (f.pull >= 0) { f.p = V.add(s.p, cellOff(f.cell)); endPull(s, f); } for (const m of s.members) m.off = cellOff(m.cell); s.stop = 0;
  q.done = true; const now = outside(s, q, s.p), all = s.members.filter(m => last && last.all.has(m.who) ? last.who.has(m.who) : now.includes(m)), me = s.jump === 6 ? all.length > 0 : all.includes(s.members[0]), out = s.jump === 6 ? [] : all.filter(m => m.who), h = holeFor(s, q, s.p);
  const N = count(s) + s.friends.reduce((a, f) => a + f.whos.length, 0); q.caught = out.map(m => ({ who: m.who, x: s.p.x + m.off.x, z: s.p.z + m.off.z })); q.pass = s.t; q.hole = h; q.me = me;
  if (out.length) { s.stuck.push(...out.map(m => m.who)); closeUp(s, out); } gifts(s); const few = s.jump === 5 && friendsOf(s) < s.goal, through = !me && !few, clean = through && !out.length && (s.jump !== 5 || !s.friends.some(f => !f.leave)); if (clean) s.boost = true;
  const seats = through ? h.seats : []; if (through) { seats.forEach(z => { const f = group(s, { x: z.x, y: s.p.y, z: z.z, whos: [z.who], kind: s.kind[z.who] || 'plain' }); f.p = { x: z.x, y: s.p.y, z: z.z }; f.seat = true; beginPull(s, f, 0); }); q.took = h; /* friends seated at a hole nobody used who had been caught before come back again */ for (const o of q.holes) if (o !== h) for (const z of o.seats) if (z.back) s.stuck.push(z.who); }
  s.lastGot = s.t; const rec = { k: q.k, type: h.type, lost: out.length, me, through, got: seats.length, n: count(s) + seats.length, N, t: s.t, clean, last: s.jump !== 6 || s.steps.length < 2, other: q.holes.filter(o => o !== h).map(o => o.type)[0] }; s.stats.sheets.push(rec); if (s.jump === 5 && through) s.passed++; s.ev.push({ ...rec, k: 'cloud', sheet: q });
  if (s.jump > 4) { for (const f of s.friends) if (!f.leave && f.pull < 0) s.wait.push({ whos: f.whos, cells: f.cells }); if (s.jump === 6 && !through) { /* lines still to come stay where they were */ } s.friends = s.friends.filter(f => f.pull >= 0); }
  if (s.jump === 5) Object.assign(s.stats.rounds[s.stats.rounds.length - 1], { passed: friendsOf(s), lost: out.length, me, ok: through, left: s.wait.reduce((a, w) => a + w.whos.length, 0), leftPieces: s.wait.length, t1: s.t });
  if (!through) { s.again = q; return toBed(s, me ? 'hole' : 'few'); }
  if (s.jump === 5) { if (s.passed < CFG.J5.need.length) { s.boltAt = s.t + CFG.J5.next; s.goal = CFG.J5.need[s.passed]; } else finish(s); }
  if (s.jump === 6) { s.through = count(s); s.steps.shift(); s.rest = []; if (s.steps.length) { s.wait = []; s.doneAt = s.t - CFG.J6.rest + .4; return; } const l = slim(cellsOf(s)); s.flower = l >= CFG.J6.long ? 'dragon' : l <= CFG.J6.round ? 'star' : ''; finish(s); } }

/* ================================================================ the name of a shape, first match wins */
const SHAPES = ['starflower', 'dragonflower', 'ring', 'line', 'bloom', 'star', 'butterfly', 'train', 'starfish', 'bird', 'rocket', 'cloud'];
const SHAPE_NAME = { starflower: '별꽃', dragonflower: '용꽃', ring: '고리', line: '한 줄', bloom: '활짝 꽃', star: '별', butterfly: '나비', train: '기차', starfish: '불가사리', bird: '갈매기', rocket: '로켓', cloud: '뭉게구름' };
function shapeName(cells, flower) {
  if (flower === 'star') return 'starflower'; if (flower === 'dragon') return 'dragonflower'; const u = new Set(cells.map(key)), has = c => u.has(key(c)), pts = cells.map(cellOff);
  const qs = cells.map(c => c[0]), rs = cells.map(c => c[1]), q0 = Math.min(...qs) - 1, q1 = Math.max(...qs) + 1, r0 = Math.min(...rs) - 1, r1 = Math.max(...rs) + 1, out = new Set([key([q0, r0])]), st = [[q0, r0]]; while (st.length) { const c = st.pop(); for (const d of NB) { const n = plus(c, d); if (n[0] < q0 || n[0] > q1 || n[1] < r0 || n[1] > r1 || out.has(key(n)) || has(n)) continue; out.add(key(n)); st.push(n); } }
  if ((q1 - q0 + 1) * (r1 - r0 + 1) - out.size - cells.length > 0) return 'ring';
  if (cells.length >= 4 && [[1, 0], [0, 1], [-1, 1]].some(d => { const t = cells.map(c => d[0] ? (d[1] ? c[0] + c[1] : c[1]) : c[0]); return t.every(v => v === t[0]); })) return 'line';
  const hex = (a, b) => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[0] + a[1] - b[0] - b[1])) / 2;
  if (cells.some(c => NB.every(d => has(plus(c, d))) && cells.every(o => hex(c, o) <= 2))) return 'bloom';
  if (cells.some(c => { const arm = NB.map(d => has(plus(c, d)) && has(plus(c, plus(d, d)))); for (const a of [0, 1]) if (arm[a] && arm[a + 2] && arm[a + 4]) return true; return false; })) return 'star';
  const w = k => Math.max(...pts.map(p => p[k])) - Math.min(...pts.map(p => p[k])) + CFG.tall, mid = (Math.max(...pts.map(p => p.x)) + Math.min(...pts.map(p => p.x))) / 2;
  if (cells.length >= 6 && pts.every(p => pts.some(o => Math.abs(o.x - 2 * mid + p.x) < .1 && Math.abs(o.z - p.z) < .1))) return 'butterfly';
  let long = 0, short = 1e9; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 12, e = pts.map(p => p.x * Math.cos(a) + p.z * Math.sin(a)), l = Math.max(...e) - Math.min(...e) + CFG.tall; long = Math.max(long, l); short = Math.min(short, l); } if (long >= 2.3 * short) return 'train';
  /* what is left is told apart by its outline: three or more arms, wide, tall, and only then a cloud */
  if (cells.length > 5 && cells.filter(c => NB.filter(d => has(plus(c, d))).length === 1).length >= 3) return 'starfish'; const wide = w('x') / w('z'); return wide >= 1.25 ? 'bird' : wide <= .8 ? 'rocket' : 'cloud';
}

/* ================================================================ camera, pure too: the bots see exactly what the screen shows. Yaw and roll are always 0 */
const camCreate = () => ({ init: false, pitch: 42, dist: 18, anchor: .32, look: P0(), pos: P0() });
const basis = p => { const cp = Math.cos(p), sp = Math.sin(p); return { f: { x: 0, y: -sp, z: -cp }, r: { x: 1, y: 0, z: 0 }, u: { x: 0, y: cp, z: -sp } }; };
/* jump 4: where to look, and from how far, so that the frames of both holes and the friends on them are in the picture. When they do not all fit, the star comes first, then the hole I am going to, then the other one */
function bothHoles(s, me, aspect, from) {
  const K = CFG.cam, th = Math.tan(CFG.fov * DEG / 2), p = K.hole * DEG, sp = Math.sin(p), cp = Math.cos(p), q = curSheet(s), H = clamp(toSheet(s), 0, CFG.frame) /* where the frames of the holes are drawn */, near = holeFor(s, q, glide(s)), box = (P, h, m) => ({ h, a: Math.min(...P.map(v => v[0])) - m, b: Math.max(...P.map(v => v[0])) + m, c: Math.min(...P.map(v => v[1])) - m, d: Math.max(...P.map(v => v[1])) + m });
  const holes = q.holes.slice().sort((a, b) => (a === near) - (b === near)).map(h => { const e = box(h.segs.flatMap(g => [[h.x + g[0], h.z + g[1]], [h.x + g[2], h.z + g[3]]]), H, h.R + K.holeEdge); for (const t of h.seats) { e.a = Math.min(e.a, t.x - 1.2); e.b = Math.max(e.b, t.x + 1.2); e.c = Math.min(e.c, t.z - 1.2); e.d = Math.max(e.d, t.z + 1.2); } return e; }), all = [...holes, box(s.members.map(m => [s.p.x + m.off.x, s.p.z + m.off.z]), 0, K.edge)];
  const put = (v, lo, hi) => lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi); for (let dist = from; ; dist += 2) { dist = Math.min(dist, K.holeFar); 
    /* the places of my eye from which a box is in the picture, between the signs at the top and the lower edge */
    const at = k => all.map(e => { const h = e.h * k, D = dist + h * sp, w = th * aspect * D, up = (K.holeAnchor - K.holeTop) * 2 * th * D, dn = (.985 - K.holeAnchor) * 2 * th * D; return [e.b - w, e.a + w, (e.d * sp + h * cp - dn) / sp, (e.c * sp + h * cp + up) / sp]; }), solve = R => { let x = me.x, z = me.z; for (const r of R) { x = put(x, r[0], r[1]); z = put(z, r[2], r[3]); } return { x, z, dist, fits: R.every(r => x > r[0] - .01 && x < r[1] + .01 && z > r[2] - .01 && z < r[3] + .01) }; };
    /* far enough for the moment when I am at the hole, so that it does not pull back at the last second */ if (dist >= K.holeFar || solve(at(0)).fits) return solve(at(1)); } }
/* mode: play, door (horizon), bloom (from above), after (photo done, horizon) */
function camStep(c, s, T, aspect, dt, mode = 'play', still = false) {
  const K = CFG.cam, th = Math.tan(CFG.fov * DEG / 2), sh = shape(s), me = V.add(s.p, sh.mid), H = T ? s.p.y - T.p.y : 20, hole = !T && focusHole(s), fest = s.jump === 3; let look = me, pitch, dist, anchor = K.anchor, ks = K.side, kd = K.dist, rate = K.degps;
  if (s.stun > 0) ks *= .4; /* thrown back: stay with me */
  const above = T && !T.fly && H < -1; /* a friend I went past: stay with me, look a little flatter so that there is sky above */ dist = clamp(sh.w * K.distK, K.min, K.max);
  if (mode === 'glow') { /* the last scene of the lantern evening: up to the horizon */ pitch = 20; anchor = .62; dist = Math.max(20, (sh.w / 2 + 2) / (th * aspect)); rate = 60; kd = .5; } else if (mode === 'bloom') { pitch = 88; anchor = .46; dist = Math.max(16, (sh.w / 2 + 2) / (th * aspect) * 1.05); rate = 60; kd = .35; } else if (mode === 'door' || mode === 'after') { pitch = mode === 'door' ? 12 : 16; anchor = mode === 'door' ? .5 : .42; dist = mode === 'door' ? 12 + sh.w : Math.max(20, (sh.w / 2 + 2) / (th * aspect)); rate = 60; }
  else if (s.state === 'bed') { pitch = 42; } else if (above && !hole) { pitch = K.above; anchor = K.aboveAnchor; }
  else if (fest) { pitch = K.fest; anchor = K.festAnchor; dist = clamp(sh.w * K.distK, K.festMin, K.holeMax); }
  else if (hole) { pitch = K.hole; anchor = K.holeAnchor; if (s.jump === 4) { const v = bothHoles(s, me, aspect, Math.max(dist, K.holeMin)); dist = v.dist; look = { x: v.x, y: me.y, z: v.z }; if (s.stun <= 0) ks = K.holeSide; kd = K.holeDist; } else { const v = bothHoles(s, me, aspect, Math.max(dist, K.holeMin)); dist = v.dist; look = { x: v.x, y: me.y, z: v.z }; if (s.stun <= 0) ks = K.holeSide; kd = K.holeDist; } } else pitch = still ? K.still : K.near + (K.far - K.near) * clamp((H - K.hNear) / (K.hFar - K.hNear), 0, 1);
  if (mode === 'play' && count(s) > 3) { /* the whole star stays between the edges, and under the pictures at the top */ let a = 1e9, b = -1e9, n = 1e9; for (const m of s.members) { a = Math.min(a, m.off.x); b = Math.max(b, m.off.x); n = Math.min(n, m.off.z); }
    const hx = (b - a) / 2 + K.edge, sp = Math.sin(pitch * DEG), up = (sh.mid.z - n + 1.5) * sp; const need = hx / (th * aspect) + Math.cos(pitch * DEG) * (sh.w / 2 - 1); if (need > c.dist) kd = .3; dist = Math.max(dist, need); if (s.jump > 4 && !above) anchor = Math.max(anchor, Math.min(.46, K.under + up / (2 * th * dist))); }
  if (mode === 'play' && T && !T.fly && !hole && !fest && H > -2) { /* me and the friend I go for, with his ring, both fit across the picture */ const dx = Math.abs(T.p.x - s.p.x), need = Math.min(K.zoom, (dx + 3) / (2 * K.edgeX * th * aspect) - Math.max(0, H) * .35); dist = Math.max(dist, need); }
  if (!c.init) { c.pitch = pitch; c.dist = dist; c.look = { ...look }; c.anchor = anchor; c.init = true; }
  c.pitch += clamp((pitch - c.pitch) * ease(.35, dt), -rate * dt, rate * dt); c.dist += (dist - c.dist) * ease(kd, dt); c.anchor += (anchor - c.anchor) * ease(.3, dt); c.look = V.add(c.look, V.mul(V.sub(look, c.look), ease(ks, dt)));
  Object.assign(c, basis(c.pitch * DEG)); const d = c.dist * (1 - (c.punch || 0)); c.pos = V.add(V.sub(c.look, V.mul(c.f, d)), V.mul(c.u, -(1 - 2 * c.anchor) * th * d)); { /* the friend I go for hangs clear of the height bar, the pictures at the top and the edges, as far as a small shift can do it */ let fx = 0, fy = 0; if (mode === 'play' && T && !T.fly && !hole && !fest && H > 0) { const e = V.sub(T.p, c.pos), z = V.dot(e, c.f); if (z > 6) { const x = e.x / (z * th * aspect), y = V.dot(e, c.u) / (z * th), D = V.dot(V.sub(s.p, c.pos), c.f); fx = clamp(x - clamp(x, -K.friendL, K.friendX), -K.shiftX, K.shiftX) * D * th * aspect; fy = clamp(y - clamp(y, -.86, s.jump > 4 ? K.friendCard : .7), -K.shift, K.shift) * D * th; } } c.fx = (c.fx || 0) + (fx - (c.fx || 0)) * ease(.3, dt); c.fy = (c.fy || 0) + (fy - (c.fy || 0)) * ease(.3, dt); c.pos = V.add(c.pos, V.add({ x: c.fx, y: 0, z: 0 }, V.mul(c.u, c.fy))); }
  if (mode === 'play') { /* whatever happens, I am in the picture */ const d = V.sub(s.p, c.pos), z = Math.max(4, V.dot(d, c.f)), wx = z * th * aspect, wy = z * th, x = d.x, y = V.dot(d, c.u), top = s.jump > 4 ? K.keepCard : K.keepTop, ox = x - clamp(x, -wx * K.keepX, wx * K.keepX), oy = y - clamp(y, -wy * K.keepLow, wy * top); if (ox || oy) { const m = V.add({ x: ox, y: 0, z: 0 }, V.mul(c.u, oy)); c.look = V.add(c.look, m); c.pos = V.add(c.pos, m); } } return c;
}
function project(c, p, w, h) { const d = V.sub(p, c.pos), z = V.dot(d, c.f), k = h / 2 / Math.tan(CFG.fov * DEG / 2) / Math.max(.1, z); return { x: w / 2 + d.x * k, y: h / 2 - V.dot(d, c.u) * k, z, k }; }

const api = { CFG, V, rng, shuffle, ease, clamp, create, step, carryOf, finish, count, friendsOf, gifts, weight, motion, touch, sideGap, letGo, glide, hoop, sign, target, catchable, reach, vCatch, slack, nearPair, cellOff, NB, key, plus, places, bestCell, openCells, roundCells, flood, shape, HOLE, holeD, bestFit, fitOf, passable, crossing, step6, cellsOf, outside, curSheet, sheetY, toSheet, focusHole, holeFor, hole5, SWARMS, live3, dark, seen, touches3, flow3, part3, roomOn, sitting, drift, slim, cleanCell, until, landing, reds, holeNear, pairSpot, outlineSegs, shapeName, SHAPES, SHAPE_NAME, camCreate, camStep, project, basis };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SIM = api;
})(typeof window !== 'undefined' ? window : globalThis);
