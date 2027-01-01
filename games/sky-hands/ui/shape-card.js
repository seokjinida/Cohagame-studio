/* 모양 그림 견본. 화면과 떨어진 순수 함수라 engineer가 그대로 가져다 쓸 수 있다. 단위 m, 칸은 [q, r]. 수치는 flow.md 4절. 구멍 이름은 sim.js와 같다: round longX longZ three, 점프 6은 star dragon dragonTall. */
const Shape = (() => {
  const C = { navy: '#1E2A5A', cloud: '#DCE4F7', ok: '#FFD21F', bad: '#F0322B' }, REACH = .8, DRAW = 1.9;
  const pos = ([q, r]) => [3 * (q + r / 2), -2.6 * r]; /* 화면 y는 아래가 +. 위 = 멀리 */
  const capsule = (x1, y1, x2, y2, rad) => ({ x1, y1, x2, y2, rad });
  const hole = (type, n) => type === 'round' ? [capsule(0, 0, 0, 0, 1.5 * Math.sqrt(n) + 1.9)]
    : type === 'longX' ? [capsule(-(n - 1), 0, n - 1, 0, 2.8)] : type === 'longZ' ? [capsule(0, -(n - 1), 0, n - 1, 2.8)]
    : type === 'three' ? [[1, 0], [-1, 1], [0, -1]].map(c => { const p = pos(c), k = .75 * (n - 1) / Math.hypot(...p); return capsule(0, 0, p[0] * k, p[1] * k, 2.7); })
    : type === 'star' ? [0, 60, 120].map(a => { const c = 17 * Math.cos(a * Math.PI / 180), s = 17 * Math.sin(a * Math.PI / 180); return capsule(-c, -s, c, s, 2.4); })
    : type === 'dragonTall' ? [capsule(0, -18, 0, 18, 4.6)] : [capsule(-18, 0, 18, 0, 4.6)];
  const out = (H, x, y) => Math.min(...H.map(h => { const dx = h.x2 - h.x1, dy = h.y2 - h.y1, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - h.x1) * dx + (y - h.y1) * dy) / l)) : 0; return Math.hypot(x - h.x1 - t * dx, y - h.y1 - t * dy) - h.rad; }));
  /* 가장 많이 들어가는 자리. 같으면 지난 자리(prev)에서 가까운 곳, 처음이면 구멍 가운데에 가까운 곳 */
  function fit(H, cells, prev) {
    const P = cells.map(pos), mx = P.reduce((a, p) => a + p[0], 0) / P.length, my = P.reduce((a, p) => a + p[1], 0) / P.length; let best = null;
    for (let x = -24; x <= 24; x += .5) for (let y = -24; y <= 24; y += .5) { let n = 0; for (const p of P) if (out(H, p[0] - mx + x, p[1] - my + y) <= REACH) n++;
      const sx = x - mx, sy = y - my, d = prev ? Math.hypot(sx - prev[0], sy - prev[1]) : Math.hypot(x, y), s = n * 1000 - d; if (!best || s > best.s) best = { s, n, at: [sx, sy] }; }
    return best;
  }
  /* o: type, n(구멍 크기를 정하는 사람 수), me(대형 칸들, [0,0]이 나), add(지금 떼면 붙을 칸들), prev, w, h(px) */
  function card(o) {
    const W = o.w || 160, T = o.h || 116, H = hole(o.type, o.n || 15), me = o.me, add = o.add || [], all = me.concat(add), f = fit(H, all, o.prev), now = add.length ? fit(H, me, o.prev) : f;
    const at = c => { const p = pos(c); return [p[0] + f.at[0], p[1] + f.at[1]]; }, bad = c => { const p = at(c); return out(H, p[0], p[1]) > REACH; };
    let ex = 0, ey = 0; for (const h of H) { const e = h.rad + DRAW + (o.type === 'round' ? 2.4 : 0); ex = Math.max(ex, Math.abs(h.x1) + e, Math.abs(h.x2) + e); ey = Math.max(ey, Math.abs(h.y1) + e, Math.abs(h.y2) + e); }
    for (const c of all) { const p = at(c); ex = Math.max(ex, Math.abs(p[0]) + 1.9); ey = Math.max(ey, Math.abs(p[1]) + 1.9); }
    const k = Math.min((W / 2 - 6) / ex, (T / 2 - 6) / ey, 6), X = v => (W / 2 + v * k).toFixed(1), Y = v => (T / 2 + v * k).toFixed(1), rd = Math.min(8, k * 1.36), nb = [[1, 0], [0, 1], [-1, 1]];
    const lost = all.filter(bad).length, before = all.length ? me.length - now.n : 0, worse = lost > before, line = add.length ? (worse ? C.bad : C.ok) : '#fff';
    let s = `<svg class="card" width="${W}" height="${T}" viewBox="0 0 ${W} ${T}" data-lost="${lost}" data-k="${k.toFixed(2)}"><rect x=".75" y=".75" width="${W - 1.5}" height="${T - 1.5}" rx="17" fill="${line}" stroke="${C.navy}" stroke-width="1.5"/><rect x="5" y="5" width="${W - 10}" height="${T - 10}" rx="13" fill="${C.cloud}"/>`;
    for (const h of H) s += `<path d="M${X(h.x1)} ${Y(h.y1)}L${+X(h.x2) + .01} ${Y(h.y2)}" stroke="${C.navy}" stroke-width="${2 * (h.rad + DRAW) * k}" stroke-linecap="round"/>`;
    const link = (L, col) => { const on = new Set(L.map(String)); for (const c of L) for (const d of nb) { const e = [c[0] + d[0], c[1] + d[1]]; if (on.has(String(e)) && !bad(c) && !bad(e)) { const a = at(c), b = at(e); s += `<path d="M${X(a[0])} ${Y(a[1])}L${X(b[0])} ${Y(b[1])}" stroke="${col}" stroke-width="${rd * .8}"/>`; } } };
    link(me, '#fff'); link(add, C.ok);
    const dot = (c, y) => { const p = at(c), x = +X(p[0]), z = +Y(p[1]), w = rd * (y ? 1.12 : 1); if (bad(c)) { const a = Math.max(3.2, rd * .9); return `<g ${y ? 'class="pulse"' : ''}><circle cx="${x}" cy="${z}" r="${a * 1.55}" fill="${y ? C.ok : '#fff'}"/><path d="M${x - a * .8} ${z - a * .8}l${a * 1.6} ${a * 1.6}m0 ${-a * 1.6}l${-a * 1.6} ${a * 1.6}" stroke="${C.bad}" stroke-width="${Math.max(2.2, a * .62)}" stroke-linecap="round"/></g>`; }
      return `<g ${y ? 'class="pulse"' : ''}><circle cx="${x}" cy="${z}" r="${w}" fill="${y ? C.ok : '#fff'}"/>${!y && c[0] === 0 && c[1] === 0 ? `<circle cx="${x}" cy="${z}" r="${rd * .52}" fill="${C.navy}"/>` : ''}</g>`; };
    for (const c of me) s += dot(c, 0); for (const c of add) s += dot(c, 1);
    return s + '</svg>';
  }
  return { card, fit, hole, pos, C };
})();
if (typeof module !== 'undefined') module.exports = Shape;
