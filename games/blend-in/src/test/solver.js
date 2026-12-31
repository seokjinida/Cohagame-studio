/* tests only (Node, and inside the page for pace.js): every place where the body fits when all three parts are soaked right there */
(function (root) {
'use strict';
const S = root.BlendSim || require('../parts/sim.js'), CFG = S.CFG;
function makeSolver(bg, body, geo, turn) {
  const s = { places: null }, poses = turn ? [0, 1] : [0], w = bg.w, h = bg.h, f2 = CFG.dFull ** 2, z2 = CFG.dZero ** 2;
  // all colours of the picture
  const px = []; for (let y = 3; y < h; y += 5) for (let x = 3; x < w; x += 5) px.push(y * w + x); const { cl } = S.groups(bg, px), pal = s.pal = [];
  for (const q of cl.filter(q => q.n > 4).sort((a, b) => b.n - a.n)) {
    if (q.id) { const k = px.filter(k => bg.pat[k] === q.id), m = k[k.length >> 1]; pal.push(S.cutTile(bg, q.id, m % w, m / w | 0)); }
    else { const p = S.solid(q.s[0] / q.n, q.s[1] / q.n, q.s[2] / q.n); if (!pal.some(o => o.kind === 'solid' && S.dist(o.lab, p.lab) < 2.5)) pal.push(p); }
    if (pal.length >= 22) break;
  }
  const sums = pal.map(p => { const a = new Float32Array((w + 1) * h), L = bg.lab; if (p.kind !== 'solid') { const o = bg.patterns[p.id], T = p.tileLab, put = S.stamp(p, 0, { x: o.axis !== 'y' ? o.ox : 0, y: o.axis !== 'x' ? o.oy : 0 }); for (let y = 0; y < h; y++) { let t = 0; for (let x = 0, k = y * w * 3; x < w; x++, k += 3) { const q = S.tileAt(put, x, y, 0); t += S.cellScore(Math.hypot(L[k] - T[q], L[k + 1] - T[q + 1], L[k + 2] - T[q + 2])); a[y * (w + 1) + x + 1] = t; } } return a; }
    const [l0, l1, l2] = p.lab; for (let y = 0; y < h; y++) { let t = 0; for (let x = 0, o = y * w * 3; x < w; x++, o += 3) { const q = (L[o] - l0) ** 2 + (L[o + 1] - l1) ** 2 + (L[o + 2] - l2) ** 2; t += q <= f2 ? 1 : q >= z2 ? 0 : S.cellScore(Math.sqrt(q)); a[y * (w + 1) + x + 1] = t; } } return a; });
  /* % each colour gives each part; stripes lie where they are in the picture, as soaking does */
  s.table = (pose, x, y) => pal.map((p, k) => {
    const r = body.runs[pose], t = [0, 0, 0], l = r.list, a = sums[k];
    for (let i = 0; i < l.length; i += 4) { const o = (y + l[i + 1]) * (w + 1) + x; if (y + l[i + 1] < h && y + l[i + 1] >= 0) t[l[i]] += a[o + l[i + 3] + 1] - a[o + l[i + 2]]; } return t.map((v, i) => v / r.area[i] * 100);
  });
  s.best = (pose, x, y) => { const t = s.table(pose, x, y), pick = [0, 1, 2].map(q => { let b = 0; for (let k = 1; k < t.length; k++) if (t[k][q] > t[b][q]) b = k; return b; }), parts = pick.map((k, q) => t[k][q]); return { v: parts.reduce((a, p, q) => a + p * body.share[q], 0), pick, parts }; };
  s.real = (pose, x, y) => { const k = S.soakAll(bg, body, pose, x, y, 'fine'); return Object.assign(S.measure(bg, body, k.paints, pose, x, y), { paints: k.paints }); };
  const find = () => {
    const found = [];
    for (const pose of poses) {
      const b = S.bounds(geo, pose), list = []; for (let y = b.y0; y <= b.y1; y += 5) for (let x = b.x0; x <= b.x1; x += 5) if (S.reachable(geo, pose, x, y)) { const q = s.best(pose, x, y); if (q.v > 55) list.push({ v: q.v, x, y, pose }); }
      list.sort((p, q) => q.v - p.v); const peaks = []; for (const c of list) if (peaks.length < 24 && peaks.every(p => Math.hypot(p.x - c.x, p.y - c.y) > geo.H * .08)) peaks.push(c);
      for (const c of peaks) { for (const st of [4, 2, 1, 1]) { let m = null; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = c.x + i * st, y = c.y + j * st; if (!S.reachable(geo, pose, x, y)) continue; const v = s.best(pose, x, y).v - (i || j ? .05 : 0); if (!m || v > m.v) m = { v, x, y }; } if (m) Object.assign(c, m); } c.v = s.real(pose, c.x, c.y).value; c.pick = s.best(pose, c.x, c.y).pick; }
      peaks.sort((p, q) => q.v - p.v); for (const c of peaks) if (!found.some(f => f.pose === c.pose && Math.hypot(f.x - c.x, f.y - c.y) < geo.H * .08)) found.push(c);
    }
    return found.sort((p, q) => q.v - p.v);
  };
  s.step = () => s.places || (s.places = find()); return s;
}
root.BlendSolver = { makeSolver };
if (typeof module !== 'undefined' && module.exports) module.exports = root.BlendSolver;
})(typeof globalThis !== 'undefined' ? globalThis : this);
