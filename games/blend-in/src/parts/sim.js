/* blend-in: pure rules (no DOM, no three). Runs in the browser and in Node.
 * Coordinates are CSS px inside the scene area (0,0 = its top left, y down). */
(function (root) {
'use strict';

const CFG = {
  pass: 85, gold: 95,                 // %
  dFull: 4, dZero: 12,                // OKLab x100 distance: full score / zero
  magnet: 6, magnetPattern: 9,        // px
  steps: 21, stepsGlasses: 12,        // s
  tArrive: 1.2, tGaze: 2.5, tGazeAgain: 1.5, tKnock: 1.0, tEat: 2.0, tCaught: 2.0, tXray: 1.0,
  hintAgain: 8,                       // s without progress
  bodyH: 230, bodyHMin: 210, bodyHMax: 250, bodyRatio: 190 / 230,
  seam1: 0.30, seam2: 0.70,
  pickR: 10, pickMerge: 4,            // px, OKLab
  tapSlop: 10, rubber: 12,            // px
  dropLift: 48, dropLiftOnBody: 22,   // px the carried drop floats above the finger
  freeFails: 2,                       // after this many in a row there is no time limit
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
function makeBody(H) {
  const W = Math.round(H * CFG.bodyRatio), poly = outline(W, H);
  const body = { H, W, poly };
  const part = y => { const v = y / H + 0.5; return v < CFG.seam1 ? 0 : v < CFG.seam2 ? 1 : 2; };
  // cells every 2px at pixel centres; the outermost cell (antialiased) is dropped
  const nx = Math.ceil(W / 4) + 2, ny = Math.ceil(H / 4) + 2, on = {};
  const key = (i, j) => (i + 500) * 1000 + j + 500;
  for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) if (inside(poly, i * 2 + 0.5, j * 2 + 0.5)) on[key(i, j)] = 1;
  const X = [], Y = [], P = [], X4 = [], Y4 = [], P4 = [], X8 = [], Y8 = [], P8 = [];
  const area = [0, 0, 0];
  for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) {
    if (!on[key(i, j)] || !on[key(i + 1, j)] || !on[key(i - 1, j)] || !on[key(i, j + 1)] || !on[key(i, j - 1)]) continue;
    const y = j * 2 + 0.5, q = part(y); X.push(i * 2); Y.push(j * 2); P.push(q); area[q]++;
    if (!(i & 1) && !(j & 1)) { X4.push(i * 2); Y4.push(j * 2); P4.push(q); }
    if (!(i % 3) && !(j % 3)) { X8.push(i * 2); Y8.push(j * 2); P8.push(q); }
  }
  const pack = (x, y, p) => { const a = [0, 0, 0]; for (const q of p) a[q]++; return { n: x.length, x: Int16Array.from(x), y: Int16Array.from(y), p: Uint8Array.from(p), area: a }; };
  body.fine = pack(X, Y, P); body.mid = pack(X4, Y4, P4); body.coarse = pack(X8, Y8, P8);
  body.share = area.map(a => a / X.length);
  body.contains = (x, y) => inside(poly, x, y);
  body.partAt = (x, y) => inside(poly, x, y) ? part(y) : -1;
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
/* index of a paint's colour at body-local px */
function tileAt(p, x, y) {
  if (p.kind === 'solid') return 0;
  const i = p.nx === 1 ? 0 : Math.floor(mod(x + 0.5, p.px) / p.px * p.nx) % p.nx;
  const j = p.ny === 1 ? 0 : Math.floor(mod(y + 0.5, p.py) / p.py * p.ny) % p.ny;
  return (j * p.nx + i) * 3;
}

/* ---------- the measure ---------- */
function cellScore(d) { return d <= CFG.dFull ? 1 : d >= CFG.dZero ? 0 : (CFG.dZero - d) / (CFG.dZero - CFG.dFull); }
/* sum of scores for one part painted with p, body centre at (bx,by) */
function partSum(bg, cells, part, p, bx, by) {
  const { n, x, y, p: P } = cells, L = bg.lab, w = bg.w, h = bg.h, T = p.tileLab, flat = p.kind === 'solid';
  const f2 = CFG.dFull * CFG.dFull, z2 = CFG.dZero * CFG.dZero, inv = 1 / (CFG.dZero - CFG.dFull);
  let a = T[0], b = T[1], c = T[2], s = 0;
  for (let i = 0; i < n; i++) {
    if (P[i] !== part) continue;
    const X = bx + x[i], Y = by + y[i];
    if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
    if (!flat) { const k = tileAt(p, x[i], y[i]); a = T[k]; b = T[k + 1]; c = T[k + 2]; }
    const o = (Y * w + X) * 3, d0 = L[o] - a, d1 = L[o + 1] - b, d2 = L[o + 2] - c, q = d0 * d0 + d1 * d1 + d2 * d2;
    if (q <= f2) s++; else if (q < z2) s += (CFG.dZero - Math.sqrt(q)) * inv;
  }
  return s;
}
/* paints: [head, belly, feet], null = still white */
function measure(bg, body, paints, bx, by, cells) {
  cells = cells || body.fine; bx = Math.round(bx); by = Math.round(by);
  const sums = [0, 1, 2].map(q => partSum(bg, cells, q, paints[q] || WHITE, bx, by));
  const v = (sums[0] + sums[1] + sums[2]) / cells.n * 100;
  return { value: v, shown: Math.floor(v + 1e-6), parts: sums.map((s, i) => s / cells.area[i] * 100), lost: sums.map((s, i) => cells.area[i] - s) };
}
function clampOff(range, x, y) { return { x: Math.min(range.x1, Math.max(range.x0, x)), y: Math.min(range.y1, Math.max(range.y0, y)) }; }
/* spot geometry handed to the searches: {bx,by (start centre), range:{x0,x1,y0,y1} px} */
function magnet(bg, body, paints, geo, off) {
  const R = paints.some(p => p && p.kind === 'pattern') ? CFG.magnetPattern : CFG.magnet;
  const c = clampOff(geo.range, Math.round(off.x), Math.round(off.y));
  let best = null;
  const at = (dx, dy, cells) => {
    if (dx * dx + dy * dy > R * R) return; const q = clampOff(geo.range, c.x + dx, c.y + dy);
    const v = measure(bg, body, paints, geo.bx + q.x, geo.by + q.y, cells).value - Math.hypot(dx, dy) * 0.02;
    if (!best || v > best.v) best = { v, x: q.x, y: q.y, dx, dy };
  };
  for (let dy = -R + R % 2; dy <= R; dy += 2) for (let dx = -R + R % 2; dx <= R; dx += 2) at(dx, dy, body.coarse);
  const b = best; best = null;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) at(b.dx + i, b.dy + j, body.mid);
  const now = measure(bg, body, paints, geo.bx + c.x, geo.by + c.y).value, then = measure(bg, body, paints, geo.bx + best.x, geo.by + best.y).value;
  return then > now ? { x: best.x, y: best.y } : c;
}
/* best place for the paint as it is, anywhere in the slide range; the nearest one when several are as good */
function bestShift(bg, body, paints, geo, from) {
  const r = geo.range; let best = null;
  const at = (x, y, cells) => { const v = measure(bg, body, paints, geo.bx + x, geo.by + y, cells).value - (from ? Math.hypot(x - from.x, y - from.y) * 0.06 : 0); if (!best || v > best.v) best = { v, x, y }; };
  for (let y = r.y0; y <= r.y1; y += 7) for (let x = r.x0; x <= r.x1; x += 7) at(x, y, body.coarse);
  for (const st of [4, 2, 1]) {
    const c = best; best = null;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = clampOff(r, c.x + i * st, c.y + j * st); at(q.x, q.y, body.mid); }
  }
  best.v = measure(bg, body, paints, geo.bx + best.x, geo.by + best.y).value;
  return best;
}
/* every different colour one can pick on screen: [{paint,x,y}] */
function palette(bg, body, geo, off, step, merge) {
  const out = [], cx = geo.bx + off.x, cy = geo.by + off.y;
  for (let y = 12; y < bg.h - 12; y += step) for (let x = 12; x < bg.w - 12; x += step) {
    if (body.contains(x - cx, y - cy)) continue;
    const p = pickAt(bg, x, y);
    const same = out.find(o => o.paint.kind === p.kind && (p.kind === 'pattern' ? o.paint.id === p.id : dist(o.paint.lab, p.lab) < merge));
    if (same) { same.n++; continue; }
    out.push({ paint: p, x, y, n: 1 });
  }
  return out;
}
/* for a list of offsets: best score with free choice of paint per part */
function bestPaintAt(bg, body, pal, geo, x, y, cells) {
  let s = 0; const pick = [];
  for (let q = 0; q < 3; q++) { let b = -1, bi = 0; pal.forEach((p, i) => { const v = partSum(bg, cells, q, p.paint, geo.bx + x, geo.by + y); if (v > b) { b = v; bi = i; } }); s += b; pick.push(bi); }
  return { v: s / cells.n * 100, pick };
}

/* ---------- why was it seen ---------- */
const NAME = ['머리', '배', '발'], OBJ = ['머리를', '배를', '발을'], SUBJ = ['머리가', '배가', '발이'];
/* geo + off as above; whole = first room, one colour for the whole body */
function explain(bg, body, paints, geo, off, whole) {
  const m = measure(bg, body, paints, geo.bx + off.x, geo.by + off.y);
  let part = 0; for (let i = 1; i < 3; i++) if (m.lost[i] > m.lost[part]) part = i;
  if (paints.every(p => !p)) part = 0;
  const r = { part, whole: !!whole, value: m.value, kind: '', text: '', arrow: null, ring: null };
  const cx = geo.bx + off.x, cy = geo.by + off.y;
  const ring = () => {                   // where on screen is the colour that fits this part best
    let best = null;
    for (let y = 24; y < bg.h - 48; y += 12) for (let x = 24; x < bg.w - 24; x += 12) {
      let near = false; for (const [a, b] of [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22]]) if (body.contains(x + a - cx, y + b - cy)) near = true;
      if (near) continue;
      const p = pickAt(bg, x, y); let v = 0;
      if (whole) for (let q = 0; q < 3; q++) v += partSum(bg, body.coarse, q, p, cx, cy); else v = partSum(bg, body.coarse, part, p, cx, cy);
      v -= Math.hypot(x - cx, y - (cy + [-0.35, 0, 0.35][part] * body.H)) * 0.05;
      if (!best || v > best.v) best = { v, x, y };
    }
    return best && { x: best.x, y: best.y };
  };
  if (!paints[part]) { r.kind = 'bare'; r.text = (whole ? '몸을' : OBJ[part]) + ' 안 칠했어요'; r.ring = ring(); return r; }
  const s = bestShift(bg, body, paints, geo, off);
  if (s.v >= CFG.pass) {
    const pat = paints.some(p => p && p.kind === 'pattern');
    r.kind = pat ? 'shiftPattern' : 'shift'; r.arrow = { x: s.x - off.x, y: s.y - off.y };
    r.text = (pat ? '줄이' : '경계가') + ' 어긋났어요 · 몸을 밀어 맞춰요'; return r;
  }
  if (!whole) {                          // no paint at all can work here: say so instead of naming a colour
    const pal = palette(bg, body, geo, off, 24, 5), here = bestPaintAt(bg, body, pal, geo, off.x, off.y, body.coarse);
    if (here.v < CFG.pass) {
      let b = null; const g = geo.range;
      for (let y = g.y0; y <= g.y1; y += 8) for (let x = g.x0; x <= g.x1; x += 12) { const q = bestPaintAt(bg, body, pal, geo, x, y, body.coarse); const v = q.v - Math.hypot(x - off.x, y - off.y) * 0.02; if (!b || v > b.v) b = { v, x, y, pick: q.pick }; }
      if (b && b.v >= CFG.pass - 3) {
        // the straddling part is the one that even its best colour leaves showing
        let w = 0, wl = -1; for (let q = 0; q < 3; q++) { const l = body.coarse.area[q] - partSum(bg, body.coarse, q, pal[here.pick[q]].paint, cx, cy); if (l > wl) { wl = l; w = q; } }
        r.part = w; r.kind = 'split'; r.arrow = { x: b.x - off.x, y: b.y - off.y };
        r.text = NAME[w] + ' 뒤에 색이 둘이에요 · 몸을 밀어요'; return r;
      }
    }
  }
  let np = 0, n = 0; const mean = [0, 0, 0], c = body.mid;
  for (let i = 0; i < c.n; i++) if (c.p[i] === part || whole) { const o = Math.round(cy + c.y[i]) * bg.w + Math.round(cx + c.x[i]); n++; if (bg.pat[o]) np++; for (let k = 0; k < 3; k++) mean[k] += bg.lab[o * 3 + k]; }
  r.ring = ring();
  const who = whole ? '몸이' : SUBJ[part], p = paints[part];
  if (np * 2 > n && p.kind === 'solid') { r.kind = 'solidOnPattern'; r.text = (whole ? '몸' : NAME[part]) + ' 뒤는 줄무늬예요'; return r; }
  if (p.kind === 'solid') {
    const dl = p.lab[0] - mean[0] / n, dab = Math.hypot(p.lab[1] - mean[1] / n, p.lab[2] - mean[2] / n);
    if (dab < 4 && Math.abs(dl) > 4) { r.kind = 'light'; r.text = who + ' 뒤보다 ' + (dl < 0 ? '어두워요' : '밝아요'); return r; }
  }
  r.kind = 'colour'; r.text = who + ' 뒤와 다른 색이에요';
  return r;
}

const api = { CFG, lab, dist, hex, mapUV, halfW, ROWS, makeBody, makeBg, pickAt, solid, WHITE, tileAt, measure, partSum, cellScore, clampOff, magnet, bestShift, palette, bestPaintAt, explain, inside };
root.BlendSim = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
