/* node test/shots.js OUTDIR A|B [off] : plays the fixed first jump with real touches, steering by the bot, and photographs the key moments */
const fs = require('fs'), S = require('../parts/sim.js'), B = require('./bot.js'), [, , OUT = 'test/shots', cam = 'A', off = '', seed = '0'] = process.argv;
(async () => { fs.mkdirSync(OUT, { recursive: true }); const P = await require('./page.js')(`?cam=${cam}&off=${off}&seed=${seed}`), tag = cam + (off ? '-no-' + off.replace(/,/g, '-') : '');
  const snap = async n => { await P.p.evaluate(() => { for (let i = 0; i < 8; i++) T.draw(1 / 30); }); await P.p.screenshot({ path: `${OUT}/${tag}-${n}.jpg`, type: 'jpeg', quality: 82 }); console.log(n); };
  const bot = B.make(+seed + 3, {}); let held = false, t = 0, done = {}; await P.p.evaluate(() => { T.run(20); }); await snap('0-start');
  const once = async (k, c) => { if (c && !done[k]) { done[k] = 1; await snap(k); } };
  await P.down(195, 560); held = true;
  for (let i = 0; i < 60 * 40; i += 3) {
    const st = await P.p.evaluate(() => { T.run(3); T.draw(.05); const q = T.target; return { s: JSON.parse(JSON.stringify(T.s)), c: T.c, id: q ? q.id : 0 }; }), { s, c } = st; t = s.t;
    const Tg = s.friends.find(f => f.id === st.id), n = s.stats.catches.length, H = Tg ? s.p.y - Tg.p.y : 0, sg = Tg ? S.sign(s, Tg) : '', hp = Tg ? S.hoop(s, Tg) : 0, pull = s.friends.find(f => f.pull > .3 && !f.held);
    await once('1-dive', n === 0 && s.hold && H < 36 && H > 30); await once('2-hoop', n === 0 && hp && H < hp + 2); await once('3-open', n === 0 && !s.hold && H < 13 && H > 6); await once('4-reach', pull && n === 0); await once('5-clap', n === 1); await once('6-side', n === 1 && s.hold && Math.hypot(s.tx, s.tz) > .4); await once('7-above', Tg && H < -4); await once('8-two', n === 2 && s.hold && H < 30); await once('9-late', sg === 'late');
    if (s.state !== 'fall') { await P.up(); await P.p.evaluate(() => T.run(40)); await snap('a-won'); await P.p.evaluate(() => T.run(150)); await snap('b-chute'); console.log(s.state, 't', t.toFixed(1), 'bumps', s.stats.bumps, 'catch', s.stats.catches.map(c => c.rel.toFixed(1)).join(' ')); break; }
    let a = { hold: false, x: 0, z: 0 }; for (let k = 0; k < 3; k++) a = bot.act(s, c, Tg, t - (2 - k) / 60, 1 / 60);
    if (a.hold && !held) { await P.down(195, 560); held = true; } if (!a.hold && held) { await P.up(); held = false; }
    if (held) { const l = Math.hypot(a.x, a.z), px = l > .02 ? S.CFG.dragDead + l * S.CFG.dragPx : 0; await P.move(195 + (l ? a.x / l * px : 0), 560 + (l ? a.z / l * px : 0)); }
  }
  /* a clean crash: a fresh jump, never letting go */
  if (held) await P.up(); await P.p.evaluate(s => T.restart(s), +seed); await P.down(195, 560); for (let i = 0; i < 400; i++) { const r = await P.p.evaluate(() => { T.run(1); const q = T.target; return [T.s.stats.bumps, q ? SIM.sign(T.s, q) : '', T.s.stun]; }); await once('9-late', r[1] === 'late'); if (r[0]) { await P.p.evaluate(() => { T.draw(.03); T.run(8); T.draw(.03); T.run(4); }); await snap('c-bump'); break; } } await P.up();
  console.log('errors', P.bad); await P.b.close(); })();
