/* blend-in: pure rules (no DOM, no three). Runs in the browser and in Node.
 * Coordinates are CSS px inside the scene area (0,0 = its top left, y down). */
(function (root) {
'use strict';

const CFG = {
  pass: 90,                           // %
  dFull: 4, dZero: 12,                // OKLab x100 distance: full score / zero
  // tap or drag (px, s): a press that stays within `tap` soaks. A quick poke may roll a little further, a slow push is a drag a little sooner.
  tap: 10, tapQuick: 12, quickS: 0.12, tapSlow: 8, slowS: 0.35, fine: 3, bodyPad: 6, rubber: 4, catchUp: 0.07,
  magnet: 8, magnetPattern: 10, helpSnap: 10,    // px; with the rubber no release ever moves the body more than 14 px
  help: 25, helpTries: 2, single: 0.85,             // s without passing, or tries at wrong places after being seen, before one right place is dotted; share of a part that counts as one single colour (gift)
  slam: 0.12, tSlam: 0.12, tVanish: 0.25,       // "착": furthest pull (H), its time, time until the body is gone
  tSoak: 0.18, tTurn: 0.18,
  step: 2.2, steps: 8, sockSteps: 3,  // s per footprint; footprints
  tArrive: 1.35, tKnock: 1.0, tPass: 2.15, tSeen: 1.6, tAgain: 1.2, tCaught: 1.9, tRobbed: 0.8, tEat: 1.85, tPraise: 0.8, tChange: 1.8, tFull: 2.6, tDoor: 2.0, tFirst: 0.9, tXray: 1.0,
  lineSay: 0.4, edge: 6, holdOut: 0.3,     // s at rest with broken stripes before the words and the arrow; px beyond the picture's edge before it is said; how far (H) the finger may be past the arm's reach before the body stops following
  hint: 8, hintFirst: 3,              // s without progress; the very first lesson helps sooner
  settleIn: 0.3, mash: 0.5,           // s: a new screen takes no choice this long; taps closer together than this belong to one run of taps
  frameW: 2.05, frameH: 2.4, reach: 1.05, bodyRatio: 0.83, bodyHMax: 200,   // in H
  seam1: 0.30, seam2: 0.70,
  merge: 4,                           // OKLab: what counts as one colour behind a part
  slideWhite: 0.30, slideStripe: 0.80, slideSoaked: 0.55, restWhite: 0.62,                     // opacity
  white: [251, 248, 242]
};

/* ---------- colour ---------- */
const LIN = new Float64Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function lin(v) { if (v <= 0) return 0; if (v >= 255) return 1; const i = v | 0; return LIN[i] + (LIN[Math.min(255, i + 1)] - LIN[i]) * (v - i); }
/* OKLab x100, so plain euclidean distance is the d of the design */
function lab(r, g, b, out, o) {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  out = out || [0, 0, 0]; o = o || 0;
  out[o] = 100 * (0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s);
  out[o + 1] = 100 * (1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s);
  out[o + 2] = 100 * (0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s);
  return out;
}
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
function hex(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }

/* ---------- body: one mapping (u -1..1, v 0..1) gives outline, mesh and mask ---------- */
const WAIST = [[0.25, 0.5], [0.36, 0.480], [0.47, 0.440], [0.58, 0.434], [0.70, 0.456], [0.81, 0.484], [0.88, 0.484]];
const DOME = 0.055;
function halfW(v) {
  let w;
  if (v < DOME) w = 0;
  else if (v < 0.25) w = 0.5 * Math.pow(Math.max(0, 1 - Math.pow((0.25 - v) / (0.25 - DOME), 2.7)), 1 / 2.7);
  else if (v < 0.88) {
    let i = 0; while (v > WAIST[i + 1][0]) i++;
    const a = WAIST[i], b = WAIST[i + 1]; let t = (v - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t);
    w = a[1] + (b[1] - a[1]) * t;
  } else { const t = (v - 0.88) / 0.12; w = 0.26 + 0.224 * Math.pow(Math.max(0, 1 - Math.pow(t, 2.6)), 1 / 2.6); }
  const horn = v < 0.12 ? 0.010 + 0.085 * Math.pow(v / 0.09, 0.8) : 0;
  return Math.max(w, horn);
}
function mapUV(u, v, W, H) {           // px from the body centre, y down
  const lean = v < DOME + 0.02 ? 0.030 * (1 - v / (DOME + 0.02)) : 0;
  const x = (lean + u * halfW(v)) * W;
  const k = v < 0.88 ? 0 : (v - 0.88) / 0.12;
  const notch = 0.030 * Math.exp(-Math.pow(u / 0.15, 2)) * k * k;
  return [x, (v - notch - 0.5) * H];
}
const ROWS = (() => {
  const r = []; for (let i = 0; i < 10; i++) r.push(DOME * i / 10);
  for (let i = 0; i < 16; i++) r.push(DOME + (0.25 - DOME) * Math.pow(i / 16, 2));
  for (let i = 0; i < 30; i++) r.push(0.25 + 0.63 * i / 30);
  for (let i = 0; i <= 14; i++) r.push(0.88 + 0.12 * Math.sin(i / 14 * Math.PI / 2));
  return r;
})();
function outline(W, H) {
  const p = [];
  for (const v of ROWS) p.push(mapUV(1, v, W, H));
  for (let i = 1; i < 40; i++) p.push(mapUV(1 - i / 20, 1, W, H));
  for (let i = ROWS.length - 1; i >= 0; i--) p.push(mapUV(-1, ROWS[i], W, H));
  return p;
}
function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
/* pose 0 = standing, 1 = lying (turned 90 degrees clockwise: head to the right). Body-local px, standing frame. */
const toScreen = (pose, x, y) => pose ? [-y, x] : [x, y];     // standing frame -> screen offset
const toBody = (pose, x, y) => pose ? [y, -x] : [x, y];       // screen offset -> standing frame
function makeBody(H) {
  const W = Math.round(H * CFG.bodyRatio), poly = outline(W, H);
  const body = { H, W, poly };
  const part = y => { const v = y / H + 0.5; return v < CFG.seam1 ? 0 : v < CFG.seam2 ? 1 : 2; };
  // cells every 2px at pixel centres; the outermost cell (antialiased) is dropped
  const nx = Math.ceil(W / 4) + 2, ny = Math.ceil(H / 4) + 2, on = {}, key = (i, j) => (i + 500) * 1000 + j + 500;
  for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) if (inside(poly, i * 2 + 0.5, j * 2 + 0.5)) on[key(i, j)] = 1;
  const L = { fine: [], mid: [], coarse: [] };
  for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) {
    if (!on[key(i, j)] || !on[key(i + 1, j)] || !on[key(i - 1, j)] || !on[key(i, j + 1)] || !on[key(i, j - 1)]) continue;
    const c = [i * 2, j * 2, part(j * 2 + 0.5)]; L.fine.push(c); if (!(i & 1) && !(j & 1)) L.mid.push(c); if (!(i % 3) && !(j % 3)) L.coarse.push(c);
  }
  const pack = (l, pose) => { const a = [0, 0, 0]; for (const c of l) a[c[2]]++; const q = l.map(c => pose ? [-c[1] - 1, c[0], c[2]] : c); return { n: l.length, x: Int16Array.from(q, c => c[0]), y: Int16Array.from(q, c => c[1]), p: Uint8Array.from(q, c => c[2]), area: a, pose }; };
  body.cells = [0, 1].map(p => ({ fine: pack(L.fine, p), mid: pack(L.mid, p), coarse: pack(L.coarse, p) }));
  // rows of the mask per pose and part, for fast sums: [part, y, x0, x1]
  body.runs = [0, 1].map(p => { const c = body.cells[p].fine, m = {}; for (let i = 0; i < c.n; i++) { const k = c.y[i] + '|' + c.p[i]; (m[k] = m[k] || []).push(c.x[i]); } const out = []; for (const k in m) { const [y, q] = k.split('|').map(Number), xs = m[k].sort((a, b) => a - b); let s = xs[0]; for (let i = 1; i <= xs.length; i++) if (xs[i] !== xs[i - 1] + 2) { out.push([q, y, s, xs[i - 1] + 1]); s = xs[i]; } } const area = [0, 0, 0]; out.forEach(r => { area[r[0]] += r[3] - r[2] + 1; }); return { list: Int16Array.from(out.flat()), n: out.length, area }; });
  body.share = body.cells[0].fine.area.map(a => a / L.fine.length);
  body.contains = (x, y, pose) => { const q = toBody(pose, x, y); return inside(poly, q[0], q[1]); };
  /* the part under a finger; `pad` px around the outline still count as the body */
  body.partAt = (x, y, pose, pad) => { const q = toBody(pose, x, y); if (inside(poly, q[0], q[1])) return part(q[1]); if (pad) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; if (inside(poly, q[0] + Math.cos(a) * pad, q[1] + Math.sin(a) * pad)) return part(q[1]); } return -1; };
  return body;
}

/* ---------- background: {w,h,rgb:Uint8,lab:Float32,pat:Uint8,patterns:[null,{axis,px,py,ox,oy}]} ---------- */
function makeBg(w, h, rgb, pat, patterns, later) { const bg = { w, h, rgb, lab: new Float32Array(w * h * 3), pat, patterns }; if (!later) bgRows(bg, 0, h); return bg; }
function bgRows(bg, y0, y1) {            // neighbours are mostly equal: reuse the last conversion
  const { w, rgb, lab: L } = bg, t = [0, 0, 0]; let pk = -1;
  for (let i = y0 * w; i < y1 * w; i++) {
    const o = i * 3, k = (rgb[o] << 16) | (rgb[o + 1] << 8) | rgb[o + 2]; if (k !== pk) { lab(rgb[o], rgb[o + 1], rgb[o + 2], t, 0); pk = k; } L[o] = t[0]; L[o + 1] = t[1]; L[o + 2] = t[2];
  }
}

/* ---------- soaking: the widest single colour (or pattern) right behind a part ---------- */
function solid(r, g, b) { return { kind: 'solid', rgb: [r, g, b], lab: lab(r, g, b), px: 1e6, py: 1e6, nx: 1, ny: 1, tile: Float32Array.from([r, g, b]), tileLab: Float32Array.from(lab(r, g, b)) }; }
/* groups the given pixels: patterned pixels by pattern (both colours together), the rest by colour. Widest first; `of[i]` = group of pixel i */
function groups(bg, px) {
  const cl = [], of = new Int16Array(px.length).fill(-1), L = bg.lab;
  const run = learn => { for (let i = 0; i < px.length; i++) {
    const k = px[i]; if (k < 0) continue; const id = bg.pat[k], a = L[k * 3], b = L[k * 3 + 1], c = L[k * 3 + 2]; let hit = -1, hd = CFG.merge;
    for (let j = 0; j < cl.length; j++) { const q = cl[j]; if (id || q.id) { if (q.id === id) { hit = j; break; } continue; } const d = Math.hypot(q.l[0] - a, q.l[1] - b, q.l[2] - c); if (d < hd) { hd = d; hit = j; } }
    if (hit < 0) { if (!learn) continue; hit = cl.push({ id, l: [a, b, c], n: 0, m: 0, s: [0, 0, 0] }) - 1; }
    const q = cl[hit]; if (learn) { q.m++; const w = 1 / Math.min(q.m, 60); q.l[0] += (a - q.l[0]) * w; q.l[1] += (b - q.l[1]) * w; q.l[2] += (c - q.l[2]) * w; } else { q.n++; of[i] = hit; q.s[0] += bg.rgb[k * 3]; q.s[1] += bg.rgb[k * 3 + 1]; q.s[2] += bg.rgb[k * 3 + 2]; }
  } };
  run(true); run(false); return { cl, of };
}
const pixels = (bg, cells, part, x, y) => { const px = []; for (let i = 0; i < cells.n; i++) if (part < 0 || cells.p[i] === part) { const X = x + cells.x[i], Y = y + cells.y[i]; px.push(X < 0 || Y < 0 || X >= bg.w || Y >= bg.h ? -1 : Y * bg.w + X); } return px; };
/* {paint, kinds: clearly different colours behind the part, rest: cells (index among the part's cells) the paint does not cover} */
function soak(bg, body, pose, x, y, part, grain) {
  const cells = body.cells[pose][grain || 'mid'], px = pixels(bg, cells, part, x, y), { cl, of } = groups(bg, px); if (!cl.length) return { paint: WHITE, kinds: 1, rest: [] };
  let b = 0; for (let j = 1; j < cl.length; j++) if (cl[j].n > cl[b].n) b = j;
  const o = toScreen(pose, 0, PARTMID[part] * body.H), mid = px.indexOf(Math.round(y + o[1]) * bg.w + Math.round(x + o[0])); if (mid >= 0 && of[mid] >= 0 && cl[of[mid]].n === cl[b].n) b = of[mid];
  const q = cl[b]; let paint;
  if (q.id) { let sx = 0, sy = 0, n = 0; px.forEach((k, i) => { if (of[i] === b) { sx += k % bg.w; sy += Math.floor(k / bg.w); n++; } }); paint = cutTile(bg, q.id, Math.round(sx / n), Math.round(sy / n)); }
  else paint = solid(q.s[0] / q.n, q.s[1] / q.n, q.s[2] / q.n);
  return { paint: stamp(paint, pose), kinds: cl.filter(c => c.n > px.length * .07).length, share: q.n / px.length, rest: of.reduce((a, j, i) => (j !== b && a.push(i), a), []) };
}
const PARTMID = [-0.35, 0, 0.35];
/* all three parts soaked right here: the paints, the real value, and the value if every stripe were joined up */
function soakAll(bg, body, pose, x, y, grain) {
  const s = [0, 1, 2].map(q => soak(bg, body, pose, x, y, q, grain)), cells = body.cells[pose][grain || 'mid']; let free = 0;
  const parts = s.map((k, q) => k.paint.kind === 'solid' ? partSum(bg, cells, q, k.paint, x, y) / cells.area[q] : k.share); parts.forEach((v, q) => { free += v * body.share[q]; });
  return { soaks: s, paints: s.map(k => k.paint), free: free * 100, parts: parts.map(v => v * 100) };
}
/* exactly one period of the pattern, whose origin will sit on the body centre */
function cutTile(bg, id, x, y) {
  const p = bg.patterns[id], ax = p.axis !== 'y', ay = p.axis !== 'x';
  const nx = ax ? Math.round(p.px * 2) : 1, ny = ay ? Math.round(p.py * 2) : 1;
  const tile = new Float32Array(nx * ny * 3), tl = new Float32Array(nx * ny * 3);
  const near = (o, per, n, j, at) => { const b = o + (j + 0.5) / n * per; return [b + Math.round((at - b) / per) * per, per]; };
  const ok = (X, Y) => X >= 1 && Y >= 1 && X < bg.w - 2 && Y < bg.h - 2 && bg.pat[Math.floor(Y) * bg.w + Math.floor(X)] === id;
  const cand = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const [bx, PX] = ax ? near(p.ox, p.px, nx, i, x) : [x + 0.5, 0], [by, PY] = ay ? near(p.oy, p.py, ny, j, y) : [y + 0.5, 0];
    let X = bx, Y = by, f = false;
    for (const b of ay ? cand : [0]) { for (const a of ax ? cand : [0]) if (ok(bx + a * PX, by + b * PY)) { X = bx + a * PX; Y = by + b * PY; f = true; break; } if (f) break; }
    // bilinear between pixel centres
    const fx = Math.min(bg.w - 2, Math.max(0, X - 0.5)), fy = Math.min(bg.h - 2, Math.max(0, Y - 0.5)), x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, o = (j * nx + i) * 3;
    for (let c = 0; c < 3; c++) {
      const q = (a, b) => bg.rgb[((y0 + b) * bg.w + x0 + a) * 3 + c];
      tile[o + c] = (q(0, 0) * (1 - tx) + q(1, 0) * tx) * (1 - ty) + (q(0, 1) * (1 - tx) + q(1, 1) * tx) * ty;
    }
    lab(tile[o], tile[o + 1], tile[o + 2], tl, o);
  }
  return { kind: 'pattern', id, axis: p.axis, px: ax ? p.px : 1e6, py: ay ? p.py : 1e6, nx, ny, tile, tileLab: tl };
}
const WHITE = solid(CFG.white[0], CFG.white[1], CFG.white[2]);
function mod(a, n) { return ((a % n) + n) % n; }
/* a pattern keeps the screen direction it had when it was applied, and turns with the body afterwards */
function stamp(p, pose) { return p.kind === 'solid' ? p : Object.assign({}, p, { at: pose, src: p.src || p }); }
/* index of a paint's colour; x,y = screen offset from the body centre while the body is in `pose` */
function tileAt(p, x, y, pose) {
  if (p.kind === 'solid') return 0;
  x += 0.5; y += 0.5;
  if (p.at !== undefined && p.at !== pose) { const t = pose ? y : -y; y = pose ? -x : x; x = t; }
  const i = p.nx === 1 ? 0 : Math.floor(mod(x, p.px) / p.px * p.nx) % p.nx;
  const j = p.ny === 1 ? 0 : Math.floor(mod(y, p.py) / p.py * p.ny) % p.ny;
  return (j * p.nx + i) * 3;
}

/* ---------- where the body may go: within reach of the snack and inside the frame ---------- */
/* geo: {H, fx, fy (frame origin in the scene, px), snack:{x,y}, R, start:{x,y}} */
function bounds(geo, pose) {
  const w = CFG.bodyRatio / 2 * geo.H, h = geo.H / 2, a = pose ? h : w, b = pose ? w : h;
  return { x0: Math.ceil(geo.fx + a), x1: Math.floor(geo.fx + CFG.frameW * geo.H - a), y0: Math.ceil(geo.fy + b), y1: Math.floor(geo.fy + CFG.frameH * geo.H - b) };
}
function clampPos(geo, pose, x, y) {
  const b = bounds(geo, pose), S = geo.snack;
  let tied = false;
  for (let i = 0; i < 14; i++) {
    x = Math.min(b.x1, Math.max(b.x0, x)); y = Math.min(b.y1, Math.max(b.y0, y));
    const d = Math.hypot(x - S.x, y - S.y); if (d <= geo.R) break; tied = true;
    x = S.x + (x - S.x) * geo.R / d; y = S.y + (y - S.y) * geo.R / d;
  }
  const rx = Math.min(b.x1, Math.max(b.x0, Math.round(x))), ry = Math.min(b.y1, Math.max(b.y0, Math.round(y)));
  return { x: rx, y: ry, tied };
}
function reachable(geo, pose, x, y) { const b = bounds(geo, pose); return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && Math.hypot(x - geo.snack.x, y - geo.snack.y) <= geo.R + 1; }

/* ---------- the measure ---------- */
function cellScore(d) { return d <= CFG.dFull ? 1 : d >= CFG.dZero ? 0 : (CFG.dZero - d) / (CFG.dZero - CFG.dFull); }
/* sum of scores for one part painted with p, body centre at (bx,by); cells carry their pose */
function partSum(bg, cells, part, p, bx, by) {
  const { n, x, y, p: P, pose } = cells, L = bg.lab, w = bg.w, h = bg.h, T = p.tileLab, flat = p.kind === 'solid';
  const f2 = CFG.dFull * CFG.dFull, z2 = CFG.dZero * CFG.dZero, inv = 1 / (CFG.dZero - CFG.dFull);
  let a = T[0], b = T[1], c = T[2], s = 0;
  for (let i = 0; i < n; i++) {
    if (P[i] !== part) continue;
    const X = bx + x[i], Y = by + y[i];
    if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
    if (!flat) { const k = tileAt(p, x[i], y[i], pose); a = T[k]; b = T[k + 1]; c = T[k + 2]; }
    const o = (Y * w + X) * 3, d0 = L[o] - a, d1 = L[o + 1] - b, d2 = L[o + 2] - c, q = d0 * d0 + d1 * d1 + d2 * d2;
    if (q <= f2) s++; else if (q < z2) s += (CFG.dZero - Math.sqrt(q)) * inv;
  }
  return s;
}
/* paints: [head, belly, feet], null = still white */
function measure(bg, body, paints, pose, x, y, grain) {
  const cells = body.cells[pose][grain || 'fine'];
  const sums = [0, 1, 2].map(q => partSum(bg, cells, q, paints[q] || WHITE, x, y));
  const v = (sums[0] + sums[1] + sums[2]) / cells.n * 100;
  return { value: v, shown: Math.floor(v + 1e-6), parts: sums.map((s, i) => s / cells.area[i] * 100), lost: sums.map((s, i) => cells.area[i] - s) };
}
/* score over the painted parts only */
function painted(bg, body, paints, pose, x, y, grain) {
  const cells = body.cells[pose][grain]; let s = 0, n = 0;
  for (let q = 0; q < 3; q++) if (paints[q]) { s += partSum(bg, cells, q, paints[q], x, y); n += cells.area[q]; }
  return n ? s / n * 100 : 0;
}
/* most: a short drag is never undone (half its length at most) */
function magnet(bg, body, paints, pose, geo, pos, most) {
  const c = clampPos(geo, pose, pos.x, pos.y); if (!paints.some(Boolean) || most < 1) return { x: c.x, y: c.y };
  const R = Math.min(most === undefined ? 99 : most, paints.some(p => p && p.kind === 'pattern') ? CFG.magnetPattern : CFG.magnet);
  let best = null;
  const at = (dx, dy, grain) => {
    if (dx * dx + dy * dy > R * R || !reachable(geo, pose, c.x + dx, c.y + dy)) return;
    const v = painted(bg, body, paints, pose, c.x + dx, c.y + dy, grain) - Math.hypot(dx, dy) * 0.02;
    if (!best || v > best.v) best = { v, dx, dy };
  };
  const E = Math.floor(R / 2) * 2; for (let dy = -E; dy <= E; dy += 2) for (let dx = -E; dx <= E; dx += 2) at(dx, dy, 'coarse');
  if (!best) return { x: c.x, y: c.y };
  const b = best; best = null;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) at(b.dx + i, b.dy + j, 'mid');
  return painted(bg, body, paints, pose, c.x + best.dx, c.y + best.dy, 'fine') > painted(bg, body, paints, pose, c.x, c.y, 'fine') ? { x: c.x + best.dx, y: c.y + best.dy } : { x: c.x, y: c.y };
}
/* "착": the best place for the body exactly as it is painted, not further than CFG.slam */
function slam(bg, body, paints, pose, geo, pos) {
  const R = Math.floor(CFG.slam * geo.H), val = (x, y, g) => measure(bg, body, paints, pose, x, y, g).value - Math.hypot(x - pos.x, y - pos.y) * .02; let b = { x: pos.x, y: pos.y, v: val(pos.x, pos.y, 'coarse') };
  const go = (cx, cy, r, st, g) => { let m = null; for (let j = -r; j <= r; j += st) for (let i = -r; i <= r; i += st) { const x = cx + i, y = cy + j; if ((x - pos.x) ** 2 + (y - pos.y) ** 2 > R * R || !reachable(geo, pose, x, y) && (i || j)) continue; const v = val(x, y, g); if (!m || v > m.v) m = { v, x, y }; } return m || b; };
  b = go(pos.x, pos.y, R - R % 4, 4, 'coarse'); b = go(b.x, b.y, 2, 2, 'mid'); b = go(b.x, b.y, 1, 1, 'mid');
  return measure(bg, body, paints, pose, b.x, b.y).value >= measure(bg, body, paints, pose, pos.x, pos.y).value ? { x: b.x, y: b.y } : { x: pos.x, y: pos.y };
}

/* ---------- why was it seen: the first of the four that is true ---------- */
const LINE = '줄이 어긋났어요 · 밀어서 이어요', LINE1 = '줄무늬는 몸 한가운데부터 스며요 · 밀어서 이어요', NEWS = '새 물건이 놓였어요 · 다시 숨어요', SUBJ = ['머리가', '배가', '발이'], NAME = ['머리', '배', '발'];
const cloth = (bg, a, b) => a === b || !!(a && b && bg.patterns[a].name && bg.patterns[a].name === bg.patterns[b].name);   // the same cloth hanging in two places
/* how far the lines of a striped part are from the lines behind it (px, the short way round) */
function lineOff(bg, paint, pose, x, y, id) { const q = bg.patterns[id], near = (d, per) => d - Math.round(d / per) * per; return { x: q.axis !== 'y' ? near(q.ox - x, q.px) : 0, y: q.axis !== 'x' ? near(q.oy - y, q.py) : 0 }; }
/* two parts with stripes of different cloths: is there no push within reach that joins both? Then only another place helps */
function clash(bg, body, paints, pose, pos, geo) {
  const l = [0, 1, 2].filter(q => paints[q] && paints[q].kind === 'pattern').map(q => ({ a: paints[q], b: soak(bg, body, pose, pos.x, pos.y, q, 'coarse').paint })).filter(o => o.b.kind === 'pattern' && cloth(bg, o.a.id, o.b.id) && o.a.at === o.b.at);
  if (l.length < 2) return false; const near = (x, y) => l.every(o => { const f = lineOff(bg, o.a, pose, x, y, o.b.id); return Math.hypot(f.x, f.y) < 4; }), cut = v => Math.abs(v) >= 1e5 ? 0 : v;
  return !l.some(o => { const f = lineOff(bg, o.a, pose, pos.x, pos.y, o.b.id), P = bg.patterns[o.b.id]; return [0, -1, 1].some(k => { const x = pos.x + f.x + k * (P.axis === 'y' ? 0 : cut(P.px)), y = pos.y + f.y + k * (P.axis === 'x' ? 0 : cut(P.py)); return near(x, y) && (!geo || reachable(geo, pose, Math.round(x), Math.round(y))); }); });
}
/* a striped part whose lines do not meet the lines behind it: {part, x, y} = the shortest push within reach that joins them, or null */
function broken(bg, body, paints, pose, pos, geo) {
  if (geo && clash(bg, body, paints, pose, pos, geo)) return null;
  for (let q = 0; q < 3; q++) { const a = paints[q]; if (!a || a.kind !== 'pattern') continue; const b = soak(bg, body, pose, pos.x, pos.y, q, 'coarse').paint; if (b.kind !== 'pattern' || !cloth(bg, a.id, b.id) || a.at !== b.at) continue; const o = lineOff(bg, a, pose, pos.x, pos.y, b.id); if (Math.hypot(o.x, o.y) < 1) continue; const P = bg.patterns[b.id], cut = v => Math.abs(v) >= 1e5 ? 0 : v, to = [0, -1, 1].map(k => ({ part: q, x: o.x + k * (P.axis === 'y' ? 0 : cut(P.px)), y: o.y + k * (P.axis === 'x' ? 0 : cut(P.py)) })).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)); return geo && to.find(t => reachable(geo, pose, Math.round(pos.x + t.x), Math.round(pos.y + t.y))) || to[0]; }
  return null;
}
/* soaking this part again would change nothing: it already has what is behind it */
function settled(bg, body, paints, pose, pos, q) { const a = paints[q]; if (!a) return false; const b = soak(bg, body, pose, pos.x, pos.y, q, 'coarse').paint; return a.kind === b.kind && (a.kind === 'pattern' ? cloth(bg, a.id, b.id) && a.at === b.at : dist(a.lab, b.lab) <= CFG.dFull); }
/* bare: all parts that are still white. placeFirst: in a lesson the place comes before the white
 * {kind: place|white|colour|line, part, text, rest: cells of the part no single colour can cover, move: only for `line`} */
function explain(bg, body, paints, pose, pos, placeFirst, geo) {
  const m = measure(bg, body, paints, pose, pos.x, pos.y), here = soakAll(bg, body, pose, pos.x, pos.y), r = { kind: '', part: 0, text: '', value: m.value, rest: null, move: null, bare: [0, 1, 2].filter(q => !paints[q]) };
  const place = () => {
    let w = 0, wl = -1; here.parts.forEach((v, q) => { const l = (100 - v) * body.share[q]; if (l > wl) { wl = l; w = q; } }); const k = here.soaks[w];
    r.kind = 'place'; r.part = w; r.rest = k.rest; r.text = NAME[w] + ' 뒤에 색이 ' + (k.kinds > 2 ? '여럿이에요' : '둘이에요') + ' · 몸을 옮겨요'; return r;
  };
  if (r.bare.length === 3 && !(placeFirst && here.free < CFG.pass)) { r.kind = 'white'; r.part = m.lost.indexOf(Math.max(...m.lost)); r.text = '온몸이 하얘요 · 하얀 칸을 눌러요'; return r; }
  if (here.free < CFG.pass) return place();
  const byLoss = (a, b) => m.lost[b] - m.lost[a];
  const wrong = [0, 1, 2].filter(q => { const a = paints[q], b = here.paints[q]; return !a || a.kind !== b.kind || (a.kind === 'pattern' ? !cloth(bg, a.id, b.id) || a.at !== b.at : dist(a.lab, b.lab) > CFG.dFull); }).sort(byLoss);                       // white or another colour than behind it: the part that is off the most comes first
  const lined = [0, 1, 2].filter(q => !wrong.includes(q) && paints[q].kind === 'pattern').sort(byLoss);
  if (!wrong.length && !lined.length) return place();
  if (wrong.length && !paints[wrong[0]]) { r.kind = 'white'; r.part = wrong[0]; r.text = SUBJ[wrong[0]] + ' 아직 하얘요 · 하얀 칸을 눌러요'; return r; }
  if (wrong.length) { r.kind = 'colour'; r.part = wrong[0]; r.text = NAME[r.part] + ' 색이 뒤와 달라요 · 톡!'; return r; }
  const off = lineOff(bg, paints[lined[0]], pose, pos.x, pos.y, here.paints[lined[0]].id); if (Math.hypot(off.x, off.y) < 1) return place();      // the lines are joined: what shows is a border
  if (clash(bg, body, paints, pose, pos, geo)) { r.kind = 'place'; r.part = lined[0]; r.rest = []; r.clash = true; r.text = '줄이 서로 안 맞아요 · 몸을 옮겨요'; return r; }
  r.kind = 'line'; r.part = lined[0]; r.text = LINE; r.move = off; return r;
}

const api = { CFG, LINE, LINE1, NEWS, lab, dist, hex, mapUV, halfW, ROWS, PARTMID, makeBody, makeBg, bgRows, groups, cutTile, solid, soak, soakAll, stamp, WHITE, tileAt, toScreen, toBody, bounds, clampPos, reachable, measure, partSum, cellScore, magnet, slam, cloth, clash, broken, settled, explain, inside };
root.BlendSim = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
