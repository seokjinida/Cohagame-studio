// Human-like novice model (D-013 style) for night-market. Runs the game's own simulation (extracted from index.html) in Node.
// Usage: node test/human.js [seeds=20] [outJson]      env FIRST=1 seed offset, VERBOSE=1, PICK=random (random picks, rest novice)
// What a first-time phone player sees and does:
//  - Title 6 s. First evening card 5–9 s. Between evenings the shop shows tomorrow's menu: reads it 6–11 s, opens the recipe
//    book when new dishes come (45%) for 4–8 s; now and then (6% of picks) checks the book again 3–5 s.
//  - Spin: reaction 0.6–1.4 s before the tap, then the reels and the cooking play out (CFG.anim, the same timings as the screen).
//  - Tool phase (holding tongs / re-roll): looks at the board 1.5–3.5 s. Notices a swap that completes an order with
//    probability 0.45 (+0.05 per evening, up to 0.7) and does it (1.5–2.5 s per tool); re-rolls a column when nothing an order
//    wants is cooking (40%). Then taps 요리.
//  - Pick 1 of 3: thinks 5–9 s for the first 4 picks, then 2.5–6 s. With probability q (0.5 + 0.05 per evening, up to 0.8) it
//    picks with intent: an ingredient of a dish the customers on screen are ordering (or of tonight's popular dishes), the one it
//    has fewest of; a remove card on an ingredient no one is asking for. Otherwise a random card (remove: a random ingredient).
//    5% of the time it skips.
//  - Result card 3–5 s. Shop: two free basket clean-ups (75% each, an ingredient tomorrow's menu does not use 80%), buys an affordable item it likes with 60% (at most 2).
// Strict meaningful steps (gaps.js): serve (a customer served, once per cook), recipe (a recipe first made), type (a new
// ingredient or tool type acquired), clear (an evening cleared), tier (a new recipe tier opened).
const { load } = require('./load-sim');
const S = load(), C = S.CFG, fs = require('fs');
const N = +(process.argv[2] || 20), OUT = process.argv[3], FIRST = +(process.env.FIRST || 1);
function animOf(evs) {   // seconds the screen spends showing these events
  const A = C.anim; let t = 0;
  for (const e of evs) {
    if (e.type === 'spin') t += A.spin + A.stopGap * (C.W - 1) + A.settle;
    else if (e.type === 'respin') t += 0.7;
    else if (e.type === 'swap') t += 0.3;
    else if (e.type === 'cook') t += A.cookStep;
    else if (e.type === 'serve') t += A.serve;
    else if (e.type === 'leave') t += A.leave;
    else if (e.type === 'arrive') t += A.arrive;
    else if (e.type === 'sell' || e.type === 'warm') t += 0.12;
  }
  return t;
}
function needed(st) {   // leaf ingredients of what the customers on screen order (+ tonight's popular dishes, weaker)
  const n = {}, menu = S.menuOf(st);
  const add = (r, w) => { for (const x of C.rec[r].in) { if (C.rec[x]) add(x, w); else n[x] = (n[x] || 0) + w; } };
  if (st.phase !== 'shop') for (const c of st.seats) if (c && C.rec[c.order]) add(c.order, 2);
  for (const r in menu) add(r, 1);
  return n;
}
function runHuman(seed, opt) {
  opt = opt || {};
  const st = S.create(seed); if (opt.noFail) st.noFail = true; const R = S.rng(seed * 7919 + 5), rr = (a, b) => a + R() * (b - a), bot = S.makeBot('smart', seed);
  const pickKind = opt.pick || process.env.PICK || 'novice';
  let t = 6, picks = 0, firstServe = null, firstCook = null, rep = 0, at5 = null;
  const log = [], marks = [];
  const mark = (what) => { marks.push(t); log.push(Math.round(t) + ' ' + what); };
  const handle = () => {
    let anyServe = false;
    for (const e of st.events) {
      if (e.type === 'cook') { if (firstCook == null) firstCook = t; if (e.first) mark('recipe ' + e.r); }
      if (e.type === 'serve') { anyServe = true; rep += e.h; if (firstServe == null) firstServe = t; }
      if (e.type === 'leave') rep -= e.h;
      if (e.type === 'stock') { for (const k of e.ing) mark('type ' + k); }
      if (e.type === 'tier' && e.tier > 1) mark('tier ' + e.tier);
      if ((e.type === 'pick' || e.type === 'buy') && e.first && e.o.k === 'util') mark('type ' + e.o.id);
      if (e.type === 'eveEnd' && e.pass) mark('clear ' + st.eve);
    }
    if (anyServe) mark('serve');
    if (opt.dbg) opt.dbg(st, t, st.events);
    const a = animOf(st.events); st.events.length = 0; return a;
  };
  handle();
  for (let g = 0; g < 3000; g++) {
    const ph = st.phase, E = C.eve[st.eve];
    if (ph === 'intro') {
      t += rr(5, 9);   // the first evening's card (later evenings start from the shop, which shows tomorrow's menu)
      S.begin(st); t += handle();
    } else if (ph === 'ready') {
      t += rr(0.6, 1.4); S.spin(st); t += handle();
    } else if (ph === 'tool') {
      t += rr(1.5, 3.5);
      const pSee = Math.min(0.7, 0.45 + 0.05 * st.eve);
      for (let k = 0; k < 4; k++) {
        const a = bot.tool(st);
        if (!a) break;
        if (a.t === 'swap' && R() < pSee) { S.swap(st, a.a, a.b); t += rr(1.5, 2.5) + handle(); continue; }
        if (a.t === 'respin' && R() < 0.4) { S.respin(st, a.col); t += rr(1.5, 2.5) + handle(); continue; }
        break;
      }
      t += 0.4; S.cook(st); t += handle();
    } else if (ph === 'pick') {
      t += picks < 4 ? rr(5, 9) : rr(2.5, 6); picks++;
      if (R() < 0.06) t += rr(3, 5);
      const q = Math.min(opt.qMax || 0.85, (opt.q0 || 0.65) + 0.05 * st.eve);
      let ch = null;
      if (pickKind === 'smart') { ch = bot.pick(st); }
      else if (pickKind === 'random') { const i = Math.floor(R() * st.offers.length), o = st.offers[i]; const ks = st.ings.filter(k => st.pool[k] > 0); ch = [i, o.id === 'remove' ? ks[Math.floor(R() * ks.length)] : null]; }
      else if (R() < 0.05) ch = null;
      else if (R() < q) {
        const need = needed(st), ings = st.offers.map((o, i) => [o, i]).filter(([o]) => o.k === 'ing' && need[o.id]);
        if (ings.length) { ings.sort((a, b) => st.pool[a[0].id] / need[a[0].id] - st.pool[b[0].id] / need[b[0].id]); ch = [ings[0][1], null]; }
        else {
          const u = st.offers.findIndex(o => o.k === 'util');
          if (u >= 0) { const o = st.offers[u]; let arg = null; if (o.id === 'remove') { const ks = st.ings.filter(k => st.pool[k] > 0 && !need[k]); arg = ks.length ? ks[Math.floor(R() * ks.length)] : null; } ch = arg || o.id !== 'remove' ? [u, arg] : [Math.floor(R() * st.offers.length), null]; }
          else ch = [Math.floor(R() * st.offers.length), null];
        }
      } else { const i = Math.floor(R() * st.offers.length), o = st.offers[i]; const ks = st.ings.filter(k => st.pool[k] > 0); ch = [i, o.id === 'remove' ? ks[Math.floor(R() * ks.length)] : null]; }
      if (ch && st.offers[ch[0]] && st.offers[ch[0]].id === 'remove' && !ch[1]) { const ks = st.ings.filter(k => st.pool[k] > 0); ch[1] = ks[Math.floor(R() * ks.length)]; }
      if (!ch || !S.pick(st, ch[0], ch[1])) S.skip(st);
      t += 0.3 + handle();
    } else if (ph === 'result') {
      t += rr(3, 5); S.next(st); t += handle();
    } else if (ph === 'shop') {
      t += rr(6, 11);   // reads tomorrow's menu (new dishes with their recipes) and the goods
      if (C.eve[st.eve + 1] && C.eve[st.eve + 1].rec.length && R() < 0.45) t += rr(4, 8);   // checks the recipe book
      for (let k = 0; k < 2; k++) {   // basket clean-up: drops an ingredient tomorrow's menu does not use (it reads the menu preview)
        if (R() > 0.75 || !(st.trims > 0)) break;
        const need = needed(st), ks = st.ings.filter(x => st.pool[x] > 0), un = ks.filter(x => !need[x]);
        const un2 = un.filter(x => st.pool[x] > 1), un3 = un2.length ? un2 : un; const k2 = un3.length && R() < 0.8 ? un3.sort((a, b) => st.pool[b] - st.pool[a])[0] : ks[Math.floor(R() * ks.length)];
        if (pickKind === 'smart') { const a = bot.trim(st); if (a) S.trim(st, a); } else if (pickKind === 'random') { if (R() < 0.5) S.trim(st, ks[Math.floor(R() * ks.length)]); } else S.trim(st, k2);
        t += rr(1, 2) + handle();
      }
      for (let k = 0; k < 2; k++) {
        const aff = st.shopOffers.map((o, i) => i).filter(i => !st.bought[i] && st.coins >= st.shopOffers[i].cost);
        if (!aff.length || R() > 0.6) break;
        const i = aff[Math.floor(R() * aff.length)], o = st.shopOffers[i]; let arg = null;
        if (o.id === 'remove') { const need = needed(st), ks = st.ings.filter(k => st.pool[k] > 0 && !need[k]); arg = ks.length ? ks[Math.floor(R() * ks.length)] : st.ings[0]; }
        S.buy(st, i, arg); t += rr(1, 2) + handle();
      }
      S.leaveShop(st); t += handle();
    } else break;
    if (t >= 300 && !at5) at5 = { eve: st.eve, rep, served: st.log.servedN, left: st.log.leftN, cleared: st.log.eve.filter(e => e.pass).length };
  }
  const won = st.phase === 'won';
  const cleared = st.log.eve.filter(e => e.pass).length;
  return { seed, won, cleared, at5: at5 || { eve: st.eve, rep, served: st.log.servedN, left: st.log.leftN, cleared }, lamps: st.lamps, phase: st.phase, min: +(t / 60).toFixed(2), firstServe, firstCook, log, served: st.log.servedN, left: st.log.leftN, fail: st.result && !st.result.pass ? st.result : null, eves: st.log.eve.map(e => e.heart + '/' + e.target).join(' ') };
}
function gapOf(r) {   // strict gap: largest time without a meaningful step, each step kind counted once per moment
  const m = [6]; for (const l of r.log) m.push(+l.split(' ')[0]); m.push(r.min * 60); m.sort((a, b) => a - b);
  let g = 0, at = 0; for (let i = 1; i < m.length; i++) if (m[i] - m[i - 1] > g) { g = m[i] - m[i - 1]; at = m[i - 1]; } return { g, at };
}
if (require.main === module) {
  const rows = []; for (let s = FIRST; s < FIRST + N; s++) { const r = runHuman(s); rows.push(r); const gp = gapOf(r); console.log(`seed ${s}: ${r.won ? 'WON ' : 'lost'} ${r.min} min, cleared ${r.cleared}, first serve ${r.firstServe.toFixed(0)}s, served ${r.served}, left ${r.left}, gap ${gp.g.toFixed(0)}s @${gp.at.toFixed(0)}  [${r.eves}]`); if (process.env.VERBOSE) console.log('  ' + r.log.join(' | ')); }
  const mins = rows.map(r => r.min).sort((a, b) => a - b), med = +(N % 2 ? mins[N >> 1] : (mins[N / 2 - 1] + mins[N / 2]) / 2).toFixed(2);
  console.log(`human novice: median ${med} min (range ${mins[0]}–${mins[N - 1]}), won ${rows.filter(r => r.won).length}/${N}, first serve ≤60 s in ${rows.filter(r => r.firstServe <= 60).length}/${N}`);
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ median: med, rows }, null, 1));
}
module.exports = { runHuman, gapOf, S };
