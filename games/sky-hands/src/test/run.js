/* node test/run.js [jumps] [cams|player|lazy] : screen-only bot, compares cameras and distance aids */
const B = require('./bot.js'), S = require('../parts/sim.js'), N = +process.argv[2] || 120, what = process.argv[3] || 'all';
const med = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : NaN, avg = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
function row(name, o) {
  let win = 0, bumps = 0, caught = 0, clean = 0, try1 = 0; const first = [], gaps = [], wt = [], pr = [], ey = [], eh = [], off = [];
  for (let i = 0; i < N; i++) { const { s, errs } = B.play(i % 40, { ...o, salt: i / 40 | 0 }), c = s.stats.catches;
    caught += c.length; bumps += s.stats.bumps; pr.push(s.stats.presses / s.t * 10);
    if (s.state === 'won') { win++; wt.push(s.t); if (!s.stats.bumps) clean++; } if (c[0]) first.push(c[0].t); c.forEach((k, j) => j && gaps.push(k.t - c[j - 1].t));
    for (const e of errs) { ey.push(e[0]); eh.push(e[1]); off.push(e[2]); } }
  console.log(name.padEnd(36), 'all three', (win / N * 100).toFixed(0) + '%', ' caught', (caught / N).toFixed(2), ' grab rate', (caught / (caught + bumps) * 100).toFixed(0) + '%', ' first', med(first).toFixed(1), ' next', med(gaps).toFixed(1), ' done', med(wt).toFixed(1),
    ' no-bump jumps', (clean / N * 100).toFixed(0) + '%', ' press/10s', avg(pr).toFixed(1), ' err height/side', med(ey).toFixed(1), med(eh).toFixed(1), ' offscreen', (avg(off) * 100).toFixed(0) + '%');
}
const aid = (g, h, c) => ({ guide: !!g, hoop: !!h, cue: !!c });
if (require.main === module) {
  if (what !== 'lazy' && what !== 'player') for (const cam of (process.argv[4] || 'ABC')) for (const a of [[0, 0, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0], [1, 1, 0], [1, 0, 1], [1, 1, 1]]) row(`${cam} column+shadow${a[0]} hoop${a[1]} sign${a[2]}`, { cam, ...aid(...a) });
  if (what === 'player' || what === 'all') for (const cam of 'ABC') { row(cam + ' first-timer, no aids', { cam, ...aid(0, 0, 0), delay: .4, sizeErr: .3, pxErr: 12, feelErr: .35, motor: .1 }); row(cam + ' first-timer, all aids', { cam, delay: .4, sizeErr: .3, pxErr: 12, feelErr: .35, motor: .1 }); }
  if (what === 'lazy' || what === 'all') {
    const aim = T => s => { const d = V(T.p, s.p), h = Math.hypot(d.x, d.z) || 1, m = Math.min(1, h / 12); return [d.x / h * m, d.z / h * m]; }, V = S.V.sub;
    const P = h => (s, c, T, t) => { const [x, z] = aim(T)(s); return { hold: h(s, T, t), x, z }; };
    row('never touch', { policy: () => ({ hold: false, x: 0, z: 0 }) });
    row('always held, aims', { policy: P(() => true) });
    row('tap .3/.3, aims', { policy: P((s, T, t) => t % .6 < .3) });
    row('tap .3/.6, aims', { policy: P((s, T, t) => t % .9 < .3) });
    row('hold 2 s, rest 1 s, aims', { policy: P((s, T, t) => t % 3 < 2) });
  }
}
module.exports = { row };
