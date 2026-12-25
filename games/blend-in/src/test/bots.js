/* first looks of every player on every spot from room 2 on: real rules (game.js), baked real backgrounds. Lesson spots are timed (30 s) here, as the design asks.
 * node test/bots.js [seeds=120] [player]    each player runs in its own process */
const { S, SP, load } = require('./lib.js'), { createGame } = require('../parts/game.js'), { PLAYERS, rng } = require('./players.js'), CFG = S.CFG;
const N = +process.argv[2] || 120, ONLY = process.argv[3], IDS = ['L1', 'L2', 'L4', 'C1', 'C5', 'S1', 'S5'], HARD = ['L4', 'C5', 'S5'], NAMES = Object.keys(PLAYERS), pc = v => (v * 100).toFixed(1) + '%';
if (process.env.CLOCK) SP.SPOTS.forEach(s => { if (s.clock) s.clock = +process.env.CLOCK; });
function play(V, seed, name) {
  const human = /novice|slow|quick|noTurn/.test(name), spot = Object.assign({}, V.spot); if (!human) spot.teach = null; if (!human || name === 'noTurn') spot.clock = spot.clock || 30;
  const looks = [], r = rng(seed * 97 + spot.id.charCodeAt(0) * 7 + spot.id.charCodeAt(1)); let T = 0;
  const g = createGame({ spots: [spot], view: () => V, blind: !human, on: (t, d) => { if (t === 'verdict') looks.push({ pass: d, shown: g.score.shown, t: T, knock: g.knock }); } });
  g.start(); const step = dt => { g.tick(dt); T += dt; }; while (g.phase === 'arrive') step(.05); const t0 = T;
  const st = { V, r, g, looks, slides: 0, paints: 0, turns: 0, wait: s => { const n = looks.length; for (let t = 0; t < s && g.phase === 'paint'; t += .05) step(.05); return looks.length === n && g.phase === 'paint'; }, ice: () => { g.ice(); }, alive: () => g.phase === 'paint' && !looks.length && T < 200 };
  PLAYERS[name](st); while (!looks.length && g.phase === 'gaze') step(.05);
  return { pass: !!(looks[0] && looks[0].pass), shown: looks[0] ? looks[0].shown : 0, t: looks[0] ? looks[0].t - t0 : NaN, turns: st.turns, slides: st.slides, reason: g.reason && g.reason.kind };
}
if (ONLY) { const views = load(390), out = {}; for (const id of IDS) { const V = views[id]; V.solver = S.makeSolver(V.bg, V.body, V.geo, !!V.spot.turn); if (ONLY !== 'waiting') V.solver.step(); out[id] = []; for (let s = 1; s <= N; s++) out[id].push(play(V, s, ONLY)); } process.send(out); process.exit(0); }
const { fork } = require('child_process'), med = a => a.sort((x, y) => x - y)[a.length >> 1]; let bad = 0;
Promise.all(NAMES.map(b => new Promise(ok => fork(__filename, [N, b]).on('message', m => ok([b, m]))))).then(all => {
  const R = Object.fromEntries(all), rate = (n, id) => R[n][id].filter(q => q.pass).length / N, avg = (n, l = IDS) => l.reduce((a, id) => a + rate(n, id), 0) / l.length, ok = (c, n, v) => { if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}: ${v}`); };
  console.log(`first looks passed, ${N} seeds\n` + 'player'.padEnd(11) + IDS.map(i => i.padStart(7)).join('') + '   mean'); for (const n of NAMES) console.log(n.padEnd(11) + IDS.map(id => (rate(n, id) * 100).toFixed(1).padStart(7)).join('') + (avg(n) * 100).toFixed(1).padStart(7));
  console.log('novice: median s to the first verdict ' + IDS.map(id => `${id} ${med(R.novice[id].map(q => q.t)).toFixed(0)}`).join('  ')); const why = {}; HARD.forEach(id => R.novice[id].forEach(q => { if (q.reason) { why[id] = why[id] || {}; why[id][q.reason] = (why[id][q.reason] || 0) + 1; } })); console.log('novice: reasons when seen ' + JSON.stringify(why));
  ok(avg('random') <= .05, 'random: mean <= 5%', pc(avg('random'))); ok(IDS.filter(i => HARD.includes(i)).every(id => rate('random', id) <= .15), 'random: no other spot above 15%', HARD.map(id => id + ' ' + pc(rate('random', id))).join(' ')); ok(IDS.every(id => rate('random', id) <= .15), 'random: lesson spots above 15% (timed only for this test)', IDS.filter(id => rate('random', id) > .15).map(id => id + ' ' + pc(rate('random', id))).join(' ') || 'none');
  ok(rate('novice', 'L4') >= .45 && rate('novice', 'L4') <= .80, 'novice: L4 45-80%', pc(rate('novice', 'L4'))); for (const id of ['C5', 'S5']) ok(rate('novice', id) >= .35 && rate('novice', id) <= .55, `novice: ${id} 35-55%`, pc(rate('novice', id)));
  ok(avg('oneColour') === 0, 'one colour: 0%', pc(avg('oneColour'))); ok(avg('noSearch', IDS.slice(1)) === 0, 'no searching: 0% except L1', pc(avg('noSearch', IDS.slice(1)))); ok(avg('noTurn', ['C1', 'C5', 'S5']) === 0, 'never turning: 0% on C1 C5 S5', pc(avg('noTurn', ['C1', 'C5', 'S5'])));
  ok(avg('meterOnly') <= avg('novice') / 2, 'meter only <= half of the novice', `${pc(avg('meterOnly'))} vs ${pc(avg('novice'))}`); ok(avg('skilled') >= .95, 'skilled >= 95%', pc(avg('skilled'))); ok(avg('waiting') === 0, 'waiting: 0%', pc(avg('waiting')));
  process.exit(bad ? 1 : 0);
});
