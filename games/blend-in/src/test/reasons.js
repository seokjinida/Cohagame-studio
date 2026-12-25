/* is the reason after being seen TRUE? random wrong states on every spot, each claim checked against the picture by other means;
 * then only the guidance is followed until the body passes. (run bake.js first) */
const { S, load } = require('./lib.js'), { rng } = require('./players.js'), { fork } = require('child_process'), CFG = S.CFG, N = +process.argv[2] || 150;
if (process.argv[3]) {
  const V = load(390)[process.argv[3]], { spot, bg, body, geo } = V, s = S.makeSolver(bg, body, geo, !!spot.turn), r = rng(5 + spot.id.charCodeAt(1)); s.step(); const kinds = {}, bad = [], moves = [], pal = s.pal.map(p => p.paint);
  const colours = (pose, x, y, q) => { const c = body.cells[pose].fine, a = c.area[q]; return pal.map(p => S.partSum(bg, c, q, S.stamp(p, pose), x, y) / a * 100); };
  const vis = (pose, at) => { const l = []; for (let y = 24; y < bg.h - 28; y += 12) for (let x = 22; x < bg.w - 22; x += 12) { if ([[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22]].some(([a, b]) => body.contains(x + a - at.x, y + b - at.y, pose))) continue; const p = S.pickAt(bg, x, y); if (!l.some(q => q.kind === p.kind && (p.kind === 'pattern' ? q.id === p.id : S.dist(q.lab, p.lab) < 2))) l.push(p); } return l; };   // colours one can still reach
  for (let i = 0; i < N; i++) {
    // states a player really leaves: near a likely place or anywhere, with colours that fit there, some wrong, some missing, some turned after painting
    let pose = spot.turn && r() < .5 ? 1 : 0, b = S.bounds(geo, pose), pos = S.clampPos(geo, pose, b.x0 + r() * (b.x1 - b.x0), b.y0 + r() * (b.y1 - b.y0)); if (r() < .6) { const p = s.places[r() * Math.min(8, s.places.length) | 0]; pose = p.pose; pos = S.clampPos(geo, pose, p.x + r.n() * 25, p.y + r.n() * 25); }
    let paints = s.best(pose, pos.x, pos.y).pick.map(k => S.stamp(pal[k], pose)); if (r() < .5) paints[r() * 3 | 0] = S.stamp(pal[r() * pal.length | 0], pose); if (r() < .2) paints[r() * 3 | 0] = null; if (spot.turn && r() < .15) { pose = 1 - pose; pos = S.clampPos(geo, pose, pos.x, pos.y); } if (spot.whole) paints = paints.map(() => paints[0]);
    if (S.measure(bg, body, paints, pose, pos.x, pos.y).shown >= CFG.pass) continue;
    let n = 0; for (; n < 12; n++) {
      const m = S.measure(bg, body, paints, pose, pos.x, pos.y); if (m.shown >= CFG.pass) break; const R = S.explain(bg, body, paints, pose, geo, pos, s, spot.whole), P = R.part, fail = t => bad.push(`${R.kind}: ${t} | "${R.text}" pose ${pose} at ${pos.x},${pos.y} parts ${m.parts.map(Math.round)}`); if (!n) kinds[R.kind] = (kinds[R.kind] || 0) + 1;
      const top = Math.max(...m.lost); if (!/place/.test(R.kind) && !spot.whole && m.lost[P] < top - 1) fail('not the part that shows most');
      if ((R.kind === 'bare') !== !paints[P] && R.kind !== 'place' && !/shift/.test(R.kind)) fail('bare or not');
      const back = S.behind(bg, body, pose, pos.x, pos.y, spot.whole ? -1 : P);
      if (/shift/.test(R.kind)) { const t = R.target; if (t.pose !== pose || S.measure(bg, body, paints, pose, t.x, t.y).shown < CFG.pass || !S.reachable(geo, pose, t.x, t.y)) fail('the arrow does not lead to a pass'); if (/줄/.test(R.text) !== paints.some(p => p && p.kind === 'pattern')) fail('line or border'); }
      if (R.kind === 'place') { const h = [0, 1, 2].reduce((a, q) => a + Math.max(...colours(pose, pos.x, pos.y, q)) * body.share[q], 0); if (h >= CFG.pass + .2) fail(`colours could pass here (${h.toFixed(1)})`); const t = R.target; if (s.best(t.pose, t.x, t.y, 'fine').v < CFG.pass || !S.reachable(geo, t.pose, t.x, t.y)) fail('the place shown does not work'); if (R.turn !== (t.pose !== pose) || /돌/.test(R.text) !== R.turn) fail('turn'); if (Math.hypot(t.x - pos.x, t.y - pos.y) < 12 && !R.turn) fail('it is already there'); if (/색이/.test(R.text) && back.kinds < 2) fail('only one colour behind'); if (!R.arrow && !R.turn) fail('no way shown'); }
      if (R.kind === 'solidOnPattern' && !(back.id && paints[P].kind === 'solid')) fail('no pattern there'); if (R.kind === 'patternOnSolid' && !(!back.id && paints[P].kind === 'pattern')) fail('there is one');
      if (R.kind === 'light') { const d = paints[P].lab[0] - back.mean[0]; if (/밝/.test(R.text) !== d > 0) fail('lighter or darker'); }
      // now do what it says
      if (R.ring) { if (body.contains(R.ring.x - pos.x, R.ring.y - pos.y, pose)) fail('the ring is hidden behind the body'); const p = S.stamp(S.pickAt(bg, R.ring.x, R.ring.y), pose); if (R.whole) paints = [p, p, p]; else { const c = body.cells[pose].fine, v = S.partSum(bg, c, P, p, pos.x, pos.y) / c.area[P] * 100, best = Math.max(...vis(pose, pos).map(p => S.partSum(bg, c, P, S.stamp(p, pose), pos.x, pos.y) / c.area[P] * 100)); if (v < best - 8) fail(`the ringed colour gives ${v.toFixed(0)}, ${best.toFixed(0)} is possible`); paints[P] = p; } }
      else if (R.target) { pose = R.target.pose; pos = S.magnet(bg, body, paints, pose, geo, { x: R.target.x + r.n() * 5, y: R.target.y + r.n() * 5 }); }
      else if (R.arrow) pos = S.magnet(bg, body, paints, pose, geo, { x: pos.x + R.arrow.x, y: pos.y + R.arrow.y }); else { fail('says nothing to do'); break; }
    }
    if (n >= 12) bad.push(`guidance goes round in circles, ends ${S.measure(bg, body, paints, pose, pos.x, pos.y).shown}%`); moves.push(n);
  }
  process.send({ id: spot.id, kinds, bad, moves }); process.exit(0);
}
const ids = require('./lib.js').SP.SPOTS.map(s => s.id), all = {}; let failed = 0;
Promise.all(ids.map(id => new Promise(ok => fork(__filename, [N, id]).on('message', ok)))).then(R => {
  for (const { id, kinds, bad, moves } of R) { for (const k in kinds) all[k] = (all[k] || 0) + kinds[k]; const m = moves.slice().sort((a, b) => a - b); if (bad.length) failed++; console.log(`${bad.length ? 'FAIL' : 'ok  '} ${id}: ${moves.length} wrong states, ${bad.length} false claims, moves to pass by guidance only: median ${m[m.length >> 1]}, most ${m[m.length - 1]}`); const g = {}; bad.forEach(b => { const k = b.split('|')[0].replace(/[\d.]+/g, '#'); (g[k] = g[k] || []).push(b); }); for (const k in g) console.log(`     ${g[k].length}x ${g[k][0]}`); }
  console.log('first reasons given:', JSON.stringify(all)); process.exit(failed ? 1 : 0);
});
