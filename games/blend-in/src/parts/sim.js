/* blend-in: pure rules (no DOM, no three). Runs in the browser and in Node.
 * Coordinates are CSS px inside the scene area (0,0 = its top left, y down). */
(function (root) {
'use strict';

const CFG = {
  pass: 90, gold: 97,                 // %
  dFull: 4, dZero: 12,                // OKLab x100 distance: full score / zero
  magnet: 10, magnetPattern: 12,      // px
  stepS: 2.5, stepsGlasses: 14,       // s: one footprint; footsteps after being seen
  tArrive: 1.2, tGlance: 2.0, tGaze: 2.8, tSeen: 2.5, tGazeAgain: 1.5, tKnock: 1.0, tEat: 2.0, tCaught: 2.0, tXray: 1.0, tTurn: 0.18,
  hintAgain: 8,                       // s without progress
  frameW: 2.05, frameH: 2.4, reach: 1.05, bodyRatio: 0.83, bodyHMin: 162, bodyHMax: 200,   // in H
  seam1: 0.30, seam2: 0.70,
  pickR: 10, pickMerge: 4,            // px, OKLab
  tapSlop: 10, rubber: 12,            // px
  dropLift: 48, dropLiftOnBody: 14,   // px the carried drop floats above the finger
  dragAlpha: 0.55, dragAlphaBare: 0.30, restAlphaBare: 0.62,   // see-through body: painted parts / white parts while sliding / white parts at rest once it has been slid
  freeFails: 2,                       // after this many in a row there is no time limit and a fitting place is shown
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
  body.partAt = (x, y, pose) => { const q = toBody(pose, x, y); return inside(poly, q[0], q[1]) ? part(q[1]) : -1; };
  return body;
}

/* ---------- background: {w,h,rgb:Uint8,lab:Float32,pat:Uint8,patterns:[null,{axis,px,py,ox,oy}]} ---------- */
function makeBg(w, h, rgb, pat, patterns) {
  const L = new Float32Array(w * h * 3); let pk = -1; const t = [0, 0, 0];
  for (let i = 0; i < w * h; i++) {     // neighbours are mostly equal: reuse the last conversion
    const o = i * 3, k = (rgb[o] << 16) | (rgb[o + 1] << 8) | rgb[o + 2];
    if (k !== pk) { lab(rgb[o], rgb[o + 1], rgb[o + 2], t, 0); pk = k; }
    L[o] = t[0]; L[o + 1] = t[1]; L[o + 2] = t[2];
  }
  return { w, h, rgb, lab: L, pat, patterns };
}

/* ---------- picking a colour ---------- */
const DISC = (() => { const a = [], R = CFG.pickR; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= R * R) a.push([x, y, x * x + y * y]); return a.sort((p, q) => p[2] - q[2]); })();
function solid(r, g, b) { return { kind: 'solid', rgb: [r, g, b], lab: lab(r, g, b), px: 1e6, py: 1e6, nx: 1, ny: 1, tile: Float32Array.from([r, g, b]), tileLab: Float32Array.from(lab(r, g, b)) }; }
function pickAt(bg, x, y) {
  x = Math.floor(x); y = Math.floor(y);
  let n = 0; const pc = {};
  for (const d of DISC) { const X = x + d[0], Y = y + d[1]; if (X < 0 || Y < 0 || X >= bg.w || Y >= bg.h) continue; n++; const id = bg.pat[Y * bg.w + X]; if (id) pc[id] = (pc[id] || 0) + 1; }
  for (const id in pc) if (pc[id] * 2 > n) return cutTile(bg, +id, x, y);
  const cl = [];
  for (const d of DISC) {
    const X = x + d[0], Y = y + d[1]; if (X < 0 || Y < 0 || X >= bg.w || Y >= bg.h) continue;
    const o = (Y * bg.w + X) * 3, a = bg.lab[o], b = bg.lab[o + 1], c = bg.lab[o + 2];
    let hit = null;
    for (const k of cl) if (Math.hypot(k.l[0] - a, k.l[1] - b, k.l[2] - c) < CFG.pickMerge) { hit = k; break; }
    if (!hit) cl.push(hit = { l: [a, b, c], n: 0, s: [0, 0, 0] });
    hit.n++; hit.s[0] += bg.rgb[o]; hit.s[1] += bg.rgb[o + 1]; hit.s[2] += bg.rgb[o + 2];
  }
  let best = cl[0]; for (const k of cl) if (k.n > best.n) best = k;
  return solid(best.s[0] / best.n, best.s[1] / best.n, best.s[2] / best.n);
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
function magnet(bg, body, paints, pose, geo, pos) {
  const c = clampPos(geo, pose, pos.x, pos.y); if (!paints.some(Boolean)) return { x: c.x, y: c.y };
  const R = paints.some(p => p && p.kind === 'pattern') ? CFG.magnetPattern : CFG.magnet;
  let best = null;
  const at = (dx, dy, grain) => {
    if (dx * dx + dy * dy > R * R || !reachable(geo, pose, c.x + dx, c.y + dy)) return;
    const v = painted(bg, body, paints, pose, c.x + dx, c.y + dy, grain) - Math.hypot(dx, dy) * 0.02;
    if (!best || v > best.v) best = { v, dx, dy };
  };
  for (let dy = -R; dy <= R; dy += 2) for (let dx = -R; dx <= R; dx += 2) at(dx, dy, 'coarse');
  if (!best) return { x: c.x, y: c.y };
  const b = best; best = null;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) at(b.dx + i, b.dy + j, 'mid');
  return painted(bg, body, paints, pose, c.x + best.dx, c.y + best.dy, 'fine') > painted(bg, body, paints, pose, c.x, c.y, 'fine') ? { x: c.x + best.dx, y: c.y + best.dy } : { x: c.x, y: c.y };
}
/* a place in this pose where the paint, exactly as it is, passes: the nearest one, or the best one if none passes */
function bestShift(bg, body, paints, pose, geo, from) {
  const b = bounds(geo, pose), list = [], val = (x, y, g) => measure(bg, body, paints, pose, x, y, g).value;
  for (let y = b.y0; y <= b.y1; y += 7) for (let x = b.x0; x <= b.x1; x += 7) if (reachable(geo, pose, x, y)) list.push({ v: val(x, y, 'coarse'), x, y });
  list.sort((p, q) => q.v - p.v); const peaks = [];
  for (const c of list) { if (peaks.length >= 5 || c.v < list[0].v - 25) break; if (peaks.every(p => Math.hypot(p.x - c.x, p.y - c.y) > 24)) peaks.push(c); }
  const near = c => from ? Math.hypot(c.x - from.x, c.y - from.y) : 0;
  for (const c of peaks) for (const st of [4, 2, 1]) { let m = null; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = c.x + i * st, y = c.y + j * st; if (!reachable(geo, pose, x, y)) continue; const v = val(x, y, st > 1 ? 'coarse' : 'mid'), w = v - near({ x, y }) * 0.03; if (!m || w > m.w) m = { w, x, y }; } if (m) { c.x = m.x; c.y = m.y; } }
  for (const c of peaks) c.v = val(c.x, c.y);
  const good = peaks.filter(c => c.v >= CFG.pass).sort((p, q) => near(p) - near(q));
  return good[0] || peaks.sort((p, q) => q.v - p.v)[0];
}

/* ---------- the solver: which places can work at all, with any colours one can pick ---------- */
function palette(bg, step, merge) {
  const out = [];
  for (let y = 12; y < bg.h - 12; y += step) for (let x = 12; x < bg.w - 12; x += step) {
    const p = pickAt(bg, x, y), same = out.find(o => o.paint.kind === p.kind && (p.kind === 'pattern' ? cloth(bg, o.paint.id, p.id) : dist(o.paint.lab, p.lab) < merge));
    if (same) same.n++; else out.push({ paint: p, x, y, n: 1 });
  }
  return out.sort((a, b) => b.n - a.n).filter(o => o.n > 2).slice(0, 18);
}
function makeSolver(bg, body, geo, turn) {
  const s = { places: null }, poses = turn ? [0, 1] : [0]; let pal = null, pre = null;
  const w = bg.w, h = bg.h, f2 = CFG.dFull ** 2, z2 = CFG.dZero ** 2;
  const prefix = p => { const a = new Float32Array((w + 1) * h), [l0, l1, l2] = p.lab, L = bg.lab; for (let y = 0; y < h; y++) { let t = 0; for (let x = 0, o = y * w * 3; x < w; x++, o += 3) { const q = (L[o] - l0) ** 2 + (L[o + 1] - l1) ** 2 + (L[o + 2] - l2) ** 2; t += q <= f2 ? 1 : q >= z2 ? 0 : cellScore(Math.sqrt(q)); a[y * (w + 1) + x + 1] = t; } } return a; };
  /* % each paint would give each part here */
  s.table = (pose, x, y, grain) => pal.map((p, k) => {
    const r = body.runs[pose], t = [0, 0, 0], l = r.list, a = pre[k];
    if (!a) { const c = body.cells[pose][grain || 'coarse'], q = stamp(p.paint, pose); return [0, 1, 2].map(i => partSum(bg, c, i, q, x, y) / c.area[i] * 100); }
    for (let i = 0; i < l.length; i += 4) { const o = (y + l[i + 1]) * (w + 1) + x; if (y + l[i + 1] < h && y + l[i + 1] >= 0) t[l[i]] += a[o + l[i + 3] + 1] - a[o + l[i + 2]]; }
    return t.map((v, i) => v / r.area[i] * 100);
  });
  s.best = (pose, x, y, grain) => { s.prepare(); const t = s.table(pose, x, y, grain), pick = [0, 1, 2].map(q => { let b = 0; for (let k = 1; k < t.length; k++) if (t[k][q] > t[b][q]) b = k; return b; }), parts = pick.map((k, q) => t[k][q]); return { v: parts.reduce((a, p, q) => a + p * body.share[q], 0), pick, parts }; };
  function* prep() { if (pre && pre.length === pal.length) return; if (!pal) { pal = s.pal = palette(bg, 12, 3); pre = []; yield; } while (pre.length < pal.length) { const p = pal[pre.length].paint; pre.push(p.kind === 'solid' ? prefix(p) : null); yield; } }
  s.prepare = () => { for (const _ of prep()); };
  function* work() {
    yield* prep(); const found = [];
    for (const pose of poses) {
      const b = bounds(geo, pose), list = [];
      for (let y = b.y0; y <= b.y1; y += 7) { for (let x = b.x0; x <= b.x1; x += 7) if (reachable(geo, pose, x, y)) { const q = s.best(pose, x, y); if (q.v > 62) list.push({ v: q.v, x, y, pose }); } yield; }
      list.sort((p, q) => q.v - p.v); const peaks = [];
      for (const c of list) if (peaks.every(p => Math.hypot(p.x - c.x, p.y - c.y) > geo.H * 0.10) && peaks.length < 16) peaks.push(c);
      for (const c of peaks) {
        for (const st of [5, 3, 2, 1, 1]) { let m = null; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = c.x + i * st, y = c.y + j * st; if (!reachable(geo, pose, x, y)) continue; const v = s.best(pose, x, y, st > 1 ? 'coarse' : 'mid').v - (i || j ? 0.05 : 0); if (!m || v > m.v) m = { v, x, y }; } c.x = m.x; c.y = m.y; c.v = m.v; }
        const q = s.best(pose, c.x, c.y, 'fine'); c.v = q.v; c.pick = q.pick; c.parts = q.parts; yield;
      }
      peaks.sort((p, q) => q.v - p.v); for (const c of peaks) if (!found.some(f => f.pose === c.pose && Math.hypot(f.x - c.x, f.y - c.y) < geo.H * 0.09)) found.push(c);
    }
    s.places = found.sort((p, q) => q.v - p.v); s.fits = found.filter(f => f.v >= CFG.pass);
  }
  const gen = work();
  s.step = ms => { if (s.places) return true; const t = Date.now(); while (!s.places) { gen.next(); if (ms !== undefined && Date.now() - t >= ms) break; } return !!s.places; };
  s.nearest = (pose, x, y) => { s.step(); let b = null, bd = 1e9; for (const f of s.fits) { const d = Math.hypot(f.x - x, f.y - y) + (f.pose !== pose ? geo.H * 0.15 : 0); if (d < bd) { bd = d; b = f; } }
    if (b && b.pose === pose) for (const c of [{ x, y: b.y }, { x: b.x, y }]) if (reachable(geo, pose, c.x, c.y) && s.best(pose, c.x, c.y, 'fine').v >= Math.max(CFG.pass + 1, Math.min(b.v, CFG.gold) - 0.5)) return Object.assign({}, b, c);   // one straight move is easier to show
    return b; };
  return s;
}

/* ---------- why was it seen ---------- */
const NAME = ['머리', '배', '발'], OBJ = ['머리를', '배를', '발을'], SUBJ = ['머리가', '배가', '발이'];
const cloth = (bg, a, b) => a === b || !!(a && b && bg.patterns[a].name && bg.patterns[a].name === bg.patterns[b].name);   // the same cloth hanging in two places
/* what lies behind one part: pattern id (0 = none), mean colour, number of clearly different colours */
function behind(bg, body, pose, x, y, part) {
  const c = body.cells[pose].mid, ids = {}, m = [0, 0, 0], cl = []; let n = 0;
  for (let i = 0; i < c.n; i++) if (part < 0 || c.p[i] === part) {
    const X = x + c.x[i], Y = y + c.y[i]; if (X < 0 || Y < 0 || X >= bg.w || Y >= bg.h) continue;
    const k = Y * bg.w + X, id = bg.pat[k], l = [bg.lab[k * 3], bg.lab[k * 3 + 1], bg.lab[k * 3 + 2]]; n++; ids[id] = (ids[id] || 0) + 1; for (let j = 0; j < 3; j++) m[j] += l[j];
    let hit = cl.find(q => id ? q.id === id : !q.id && dist(q.l, l) < 8); if (!hit) cl.push(hit = { id, l, n: 0 }); hit.n++;
  }
  let id = 0; for (const k in ids) if (ids[k] * 2 > n) id = +k;
  return { id, mean: m.map(v => v / n), kinds: cl.filter(q => q.n > n * 0.07).length };
}
/* the visible place whose colour suits this part best (part < 0: the whole body) */
function ringFor(bg, body, pose, x, y, part, geo) {
  let best = null; const cells = body.cells[pose].coarse, c = toScreen(pose, 0, part < 0 ? 0 : [-0.35, 0, 0.35][part] * body.H), seen = [];
  for (let Y = Math.max(20, geo.fy + 8 - 60); Y < bg.h - 26; Y += 12) for (let X = 20; X < bg.w - 20; X += 12) {
    let near = false; for (const [a, b] of [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]]) if (body.contains(X + a - x, Y + b - y, pose)) near = true; if (near) continue;
    const p = pickAt(bg, X, Y); let e = seen.find(q => q.p.kind === p.kind && (p.kind === 'pattern' ? q.p.id === p.id : dist(q.p.lab, p.lab) < 1.5));
    if (!e) { const q = stamp(p, pose); let v = 0, n = 0; for (let k = 0; k < 3; k++) if (part < 0 || k === part) { v += partSum(bg, cells, k, q, x, y); n += cells.area[k]; } seen.push(e = { p, v: v / n * 100 }); }
    // a comfortable patch: the same colour all around the point
    let room = 0; if (e.v > 40) for (const [a, b] of [[14, 0], [-14, 0], [0, 14], [0, -14]]) { const k = (Y + b) * bg.w + X + a; if (p.kind === 'pattern' ? bg.pat[k] === p.id : dist(p.lab, [bg.lab[k * 3], bg.lab[k * 3 + 1], bg.lab[k * 3 + 2]]) < 4) room++; }
    const v = e.v + room * 2 - Math.hypot(X - x - c[0], Y - y - c[1]) * 0.012; if (!best || v > best.v) best = { v, x: X, y: Y, score: e.v };
  }
  return best && { x: best.x, y: best.y, score: best.score };
}
/* pos = body centre. whole = first room, one colour for the whole body.
 * returns {part, kind, text, arrow (px, towards a place that works), turn (that place needs the other pose), ring, target} */
function explain(bg, body, paints, pose, geo, pos, solver, whole) {
  const m = measure(bg, body, paints, pose, pos.x, pos.y), r = { part: 0, whole: !!whole, value: m.value, kind: '', text: '', arrow: null, turn: false, ring: null, target: null };
  for (let i = 1; i < 3; i++) if (m.lost[i] > m.lost[r.part]) r.part = i;
  if (paints.every(p => !p)) r.part = 0;
  const P = r.part, ring = () => { r.ring = ringFor(bg, body, pose, pos.x, pos.y, whole ? -1 : P, geo); };
  const go = f => { r.target = { x: f.x, y: f.y, pose: f.pose === undefined ? pose : f.pose }; r.turn = r.target.pose !== pose; const d = { x: f.x - pos.x, y: f.y - pos.y }; if (Math.hypot(d.x, d.y) > 5) r.arrow = d; };
  if (!paints[P]) { r.kind = 'bare'; r.text = (whole ? '몸을' : OBJ[P]) + ' 안 칠했어요'; ring(); if (!whole) { const f = solver.nearest(pose, pos.x, pos.y); if (f && solver.best(pose, pos.x, pos.y).v < CFG.pass) r.target = { x: f.x, y: f.y, pose: f.pose }; } return r; }
  const pat = paints.some(p => p && p.kind === 'pattern'), s = bestShift(bg, body, paints, pose, geo, pos);
  if (s && s.v >= CFG.pass) { r.kind = pat ? 'shiftPattern' : 'shift'; go(s); r.text = (pat ? '줄이' : '경계가') + ' 어긋났어요 · 몸을 밀어 맞춰요'; return r; }
  if (!whole) {
    const here = solver.best(pose, pos.x, pos.y, 'fine');
    if (here.v < CFG.pass) {
      const f = solver.nearest(pose, pos.x, pos.y);
      if (f && (f.pose !== pose || Math.hypot(f.x - pos.x, f.y - pos.y) > CFG.magnetPattern + 2)) {   // a few px from a place that fits it is the colours that are wrong: the border comes last
        let w = 0, wl = -1; for (let q = 0; q < 3; q++) { const l = (100 - here.parts[q]) * body.share[q]; if (l > wl) { wl = l; w = q; } }   // the part no colour can hide here
        r.part = w; r.kind = 'place'; go(f); const k = behind(bg, body, pose, pos.x, pos.y, w).kinds, two = k > 2 ? '여럿이에요' : '둘이에요';
        r.text = k < 2 ? NAME[w] + ' 뒤와 안 맞는 자리예요 · ' + (r.turn ? '돌려서 옮겨요' : '몸을 옮겨요') : NAME[w] + ' 뒤에 색이 ' + two + ' · ' + (!r.turn ? '딱 맞는 자리로 가요' : r.arrow && Math.hypot(r.arrow.x, r.arrow.y) > 24 ? '돌려서 맞는 자리로 가요' : '돌리면 맞아요'); return r;
      }
    }
  }
  const B = behind(bg, body, pose, pos.x, pos.y, whole ? -1 : P), p = paints[P], who = whole ? '몸이' : SUBJ[P], nm = whole ? '몸' : NAME[P];
  if (B.id && p.kind === 'pattern' && cloth(bg, p.id, B.id)) {
    if (p.at !== pose) { r.kind = 'patternTurned'; r.text = nm + '의 줄 방향이 달라요 · 다시 집어 발라요'; ring(); return r; }
    const q = bg.patterns[B.id], near = (d, per) => d - Math.round(d / per) * per; r.kind = 'patternOff'; r.text = nm + '의 줄이 어긋났어요 · 몸을 밀어 이어요';
    r.arrow = { x: q.axis !== 'y' ? near(q.ox - pos.x, q.px) : 0, y: q.axis !== 'x' ? near(q.oy - pos.y, q.py) : 0 }; if (Math.hypot(r.arrow.x, r.arrow.y) > 3) return r; r.arrow = null;
  }
  ring();
  if (B.id && p.kind === 'pattern') { r.kind = 'otherPattern'; r.text = nm + ' 뒤는 다른 줄무늬예요'; return r; }
  if (B.id) { r.kind = 'solidOnPattern'; r.text = nm + ' 뒤는 줄무늬예요'; return r; }
  if (p.kind === 'pattern') { r.kind = 'patternOnSolid'; r.text = nm + ' 뒤에는 줄이 없어요'; return r; }
  const dl = p.lab[0] - B.mean[0], dab = Math.hypot(p.lab[1] - B.mean[1], p.lab[2] - B.mean[2]);
  if (dab < 4 && Math.abs(dl) > 4) { r.kind = 'light'; r.text = who + ' 뒤보다 ' + (dl < 0 ? '어두워요' : '밝아요'); return r; }
  r.kind = 'colour'; r.text = who + ' 뒤와 다른 색이에요'; return r;
}

const api = { CFG, lab, dist, hex, mapUV, halfW, ROWS, makeBody, makeBg, pickAt, solid, stamp, WHITE, tileAt, toScreen, toBody, bounds, clampPos, reachable, measure, partSum, cellScore, magnet, bestShift, palette, makeSolver, behind, ringFor, explain, inside };
root.BlendSim = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
