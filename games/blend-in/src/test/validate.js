/* the 8 background rules on the real render (run bake.js first) */
const { S, load } = require('./lib.js'); let bad = 0;
const ok = (c, name, v) => { if (!c) bad++; console.log(`  ${c ? 'ok  ' : 'FAIL'} ${name}: ${v}`); };
for (const w of [390, 360]) { const all = load(w);
  for (const id in all) { const { spot, bg, body, geo } = all[id], look = spot.looks[0], H = body.H; console.log(`${id} @${w}`);
    const one = !!spot.whole, colours = { K1: 1, L2: 2, C4: 2, L6: 3, S5: 3 }[id], r = geo.range, start = { x: 0, y: 0 };
    const pal = S.palette(bg, body, geo, start, 10, 1.5), n = pal.length, c = body.mid;
    // per offset: score of every paint on every part
    let best = { v: -1 }, single = { v: -1 }, two = { v: -1 }, atStart = 0;
    const visit = (x, y) => {
      const t = pal.map(p => [0, 1, 2].map(q => S.partSum(bg, c, q, p.paint, geo.bx + x, geo.by + y) / c.n * 100));
      for (let i = 0; i < n; i++) { const s = t[i][0] + t[i][1] + t[i][2]; if (s > single.v) single = { v: s, x, y, i }; }
      const k = [0, 1, 2].map(q => { let b = 0; for (let i = 1; i < n; i++) if (t[i][q] > t[b][q]) b = i; return b; });
      const v3 = k.reduce((a, b, q) => a + t[b][q], 0); if (!x && !y) atStart = v3;
      let v2 = -1; for (let i = 0; i < n; i++) for (let j = i; j < n; j++) { const s = [0, 1, 2].reduce((a, q) => a + Math.max(t[i][q], t[j][q]), 0); if (s > v2) v2 = s; }
      if (v2 > two.v) two = { v: v2, x, y }; const m = one ? 0 : colours === 2 ? v2 : v3; if (m > best.v) best = { v: m, x, y };
    };
    const xs = [], ys = []; for (let x = r.x0; x <= r.x1; x += 6) xs.push(x); for (let y = r.y0; y <= r.y1; y += 6) ys.push(y); xs.push(0, r.x1); ys.push(0, r.y1);
    for (const y of ys) for (const x of xs) visit(x, y); const b0 = best; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const q = S.clampOff(r, b0.x + i, b0.y + j); visit(q.x, q.y); }
    if (one) best = single;
    ok(best.v >= 97, '1 best possible >= 97', `${best.v.toFixed(1)} at ${best.x},${best.y} (${n} colours)`);
    if (!one) { ok(atStart <= 82, '2 best at the start without sliding <= 82', atStart.toFixed(1)); ok(single.v <= 78, '3 one colour anywhere <= 78', single.v.toFixed(1)); if (colours === 3) ok(two.v <= 78, '3 two colours anywhere <= 78', two.v.toFixed(1)); }
    // 4: neighbours behind the body, distractors, white
    const A = look.answer, off = { x: Math.round(A.shift[0] * H), y: -Math.round(A.shift[1] * H) }, SP = require('../parts/spots.js');
    const ans = A.pick.map(p => { const q = SP.project(geo, p[0], p[1], 0); return S.pickAt(bg, q[0], q[1]); });
    const labs = p => p.kind === 'solid' ? [p.lab] : [0, p.nx >> 1].map(i => [...p.tileLab.slice(i * 3, i * 3 + 3)]); let dmin = 99, wmin = 99;
    const uniq = ans.filter((p, i) => ans.findIndex(q => q.kind === p.kind && (p.kind === 'pattern' || S.dist(p.lab, q.lab) < 2)) === i);
    uniq.forEach((p, i) => { uniq.forEach((q, j) => { if (j > i) for (const a of labs(p)) for (const b of labs(q)) dmin = Math.min(dmin, S.dist(a, b)); }); if (p.kind === 'solid') wmin = Math.min(wmin, S.dist(p.lab, S.WHITE.lab)); else dmin = Math.min(dmin, S.dist(...labs(p))); });
    ok(dmin >= 14, '4 answer colours apart >= 14', dmin === 99 ? 'only one' : dmin.toFixed(1)); ok(wmin >= 14, '4 white body vs solids >= 14', wmin.toFixed(1));
    // 5: a 40x40 patch of each answer colour outside the body, at the start and at the answer
    for (const [nm, o] of [['start', start], ['answer', off]]) for (const p of uniq) { let hit = 0; for (let y = 4; y < bg.h - 48 && !hit; y += 4) for (let x = 0; x <= bg.w - 40 && !hit; x += 4) { let good = true; for (let j = 0; j <= 40 && good; j += 8) for (let i = 0; i <= 39 && good; i += 8) { const X = Math.min(x + i, bg.w - 1), Y = y + j, k = Y * bg.w + X; if (body.contains(X - geo.bx - o.x, Y - geo.by - o.y)) good = false; else if (p.kind === 'pattern') good = bg.pat[k] === p.id; else good = S.dist(p.lab, [bg.lab[k * 3], bg.lab[k * 3 + 1], bg.lab[k * 3 + 2]]) <= 4; } if (good) hit = 1; } if (!hit) ok(false, `5 40px patch of ${p.kind} ${p.rgb ? p.rgb.map(Math.round) : ''} at ${nm}`, 'none'); }
    ok(true, '5 checked', uniq.length + ' colours x start/answer');
    // 6: shading inside one face behind the body at the answer (5th..95th percentile away from edges)
    let worst = 0; for (let q = 0; q < 3; q++) { if (ans[q].kind !== 'solid') continue; let l0 = 999, l1 = -999; for (let i = 0; i < c.n; i++) { if (c.p[i] !== q) continue; const yy = c.y[i] / H + .5; if (Math.min(Math.abs(yy - .3), Math.abs(yy - .7)) * H < 8) continue; const o = ((geo.by + off.y + c.y[i]) * bg.w + geo.bx + off.x + c.x[i]) * 3, d = bg.lab[o]; l0 = Math.min(l0, d); l1 = Math.max(l1, d); } worst = Math.max(worst, l1 - l0); }
    ok(worst <= 6, '6 shading within a face <= 6', worst.toFixed(1));
    if (id === 'S5') { const x = geo.bx + off.x, a = labs(ans[0])[0], b = labs(ans[1])[0]; let k = 0; for (let y = geo.by + off.y - Math.round(.2 * H) - 20; y < geo.by + off.y - Math.round(.2 * H) + 20; y++) { const o = (y * bg.w + x) * 3, v = [bg.lab[o], bg.lab[o + 1], bg.lab[o + 2]]; if (S.dist(v, a) > 3 && S.dist(v, b) > 3) k++; } ok(k <= 12, '6 light edge width <= 12px', k + 'px'); }
    // 7: measured stripe spacing against the declared period, over the body width
    const p = bg.patterns[1]; if (p) { const y = geo.by + off.y - Math.round(.35 * H), e = []; for (let x = 2; x < bg.w - 2; x++) { const o = (y * bg.w + x) * 3; const l = bg.lab[o + 1] - 5, m = bg.lab[o - 2] - 5; if ((l > 0) !== (m > 0)) e.push(x - m / (m - l)); } let err = 0; for (let i = 0; i + 2 < e.length; i++) err = Math.max(err, Math.abs(e[i + 2] - e[i] - p.px)); ok(err <= 2 && e.length > 5, '7 stripe spacing error <= 2px', `${err.toFixed(2)} (period ${p.px.toFixed(1)}px, ${e.length} edges)`); ok(p.px >= 72, '  period >= 72px', p.px.toFixed(1)); }
    // 8: no object stands in front of the body plane inside the slide range
    const k = require('../parts/spots.js').EYE.d, s = geo.s; const x0 = (geo.bx + r.x0 - body.W / 2 - geo.cx) / s, x1 = (geo.bx + r.x1 + body.W / 2 - geo.cx) / s, y1 = (geo.cy - geo.by - r.y0 + H / 2) / s, y0 = (geo.cy - geo.by - r.y1 - H / 2) / s;
    const cover = spot.set.filter(q => { if (q.t === 'floor' || q.tex) return false; const z = q.at[2]; if (z < .05) return false; const g = k / (k - z), X = q.at[0] * g, Y = 2.2 + (q.at[1] - 2.2) * g, hw = (q.size ? q.size[0] / 2 : Math.max(q.r || 0, q.r1 || 0)) * g, hh = (q.size ? q.size[1] / 2 : (q.h || q.r * 2) / 2) * g; return X + hw > x0 + .06 && X - hw < x1 - .06 && Y + hh > y0 && Y - hh < y1; });
    ok(!cover.length, '8 nothing in front of the body', cover.length ? JSON.stringify(cover) : 'clear');
  } }
console.log(bad ? `\n${bad} FAILED` : '\nall passed'); process.exit(bad ? 1 : 0);
