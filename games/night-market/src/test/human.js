// Human-like novice model (D-013 style) for night-market. Runs the game's own simulation (extracted from index.html) in Node.
// Usage: node test/human.js [seeds=20] [outJson]      env FIRST=1 seed offset, VERBOSE=1, PICK=random|smart, SWAP=random|smart
// What a first-time phone player sees and does:
//  - Title 6 s. First evening card (only the goal) 3–6 s. Reads the first-evening tips 1–2 s (spins 1–2) and the tip that names
//    each later evening's new rule 1.5–3 s. Between evenings the market card shows tomorrow (new rule, menu): reads it 6–11 s,
//    opens the recipe book when new dishes come (45%) for 4–8 s; now and then (6% of picks) checks the book again 3–5 s.
//  - When the goal is met with spins left, a card offers to close early: reads it 1.5–3 s, closes with probability 0.5 (closeP).
//  - Spin: reaction 0.6–1.4 s before the tap, then the reels play out (CFG.anim, the same timings as the screen).
//  - The first spin of the run only cooks. After every later spin (the free swap): looks at the board and the dotted preview
//    1.0–2.2 s. On the second spin the tip and two pulsing cells show the swap: reads 1.5–3 s and does it. Otherwise notices the
//    swap that makes an order with probability 0.5 (+0.05 per evening, up to 0.75) and does it (1.2–2.0 s, two taps); with tongs left it spends
//    them less readily (40%); re-rolls a column when nothing ordered cooks (40%). Otherwise taps 요리. The cooking that
//    follows plays out in at most CFG.anim.cookCap seconds, or slowly with captions for the first three spins and anything new
//    (S.animTime, the same timings as the screen).
//  - Pick 1 of 3: thinks 5–9 s for the first 4 picks, then 2.5–6 s. With probability q (0.65 + 0.05 per evening, up to 0.85)
//    picks with intent: the set of a dish a customer on screen orders (or is made into an order), else a set of tonight's
//    menu, fire on an ordered / menu dish, an ingredient the orders need that it has few of, else a tool. Otherwise a random
//    card. 5% of the time it skips.
//  - Result card 3–5 s. Shop (before evenings 5 and 6): two free basket clean-ups (75% each, an ingredient tomorrow's menu does not use 80%), buys an
//    affordable item with 60% (at most 2).
// Policies for comparisons: opt.pick 'random' (random card), 'skip' (skips every card, no shop), opt.swap 'random' (a random
// neighbouring swap every spin), 'none' (never swaps: spin and cook only),
// 'smart' (the game's smart bot). Everything else (timing, shop habits) stays the novice's.
// Strict meaningful steps (gaps.js): serve (customers served, once per cook), recipe (a recipe first made), type (a new
// ingredient or tool type acquired; the 4 starting ingredients do not count), clear (an evening cleared), tier (a new tier).
const { load } = require('./load-sim');
const S = load(), C = S.CFG, fs = require('fs');
const N = +(process.argv[2] || 20), OUT = process.argv[3], FIRST = +(process.env.FIRST || 1);
function animOf(evs) { return S.animTime(evs); }   // seconds the screen spends showing these events (the screen uses the same timings)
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
  const pickKind = opt.pick || process.env.PICK || 'novice', swapKind = opt.swap || process.env.SWAP || 'novice', rbot = S.makeBot('random', seed);
  const dec = { look: 0, swap: 0, changed: 0, respin: 0, pick: 0, shop: 0 };
  let closed = -1, t = 6, picks = 0, firstServe = null, firstCook = null, rep = 0, at5 = null;
  const log = [], marks = [];
  const mark = (what) => { marks.push(t); log.push(Math.round(t) + ' ' + what); };
  const handle = () => {
    let anyServe = false;
    for (const e of st.events) {
      if (e.type === 'cook') { if (firstCook == null) firstCook = t; if (e.first) mark('recipe ' + e.r); }
      if (e.type === 'serve') { anyServe = true; rep += e.h; if (firstServe == null) firstServe = t; }
      if (e.type === 'leave') rep -= e.h;
      if (e.type === 'stock' && e.eve > 0) { for (const k of e.ing) mark('type ' + k); }   // the 4 starting ingredients do not count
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
      t += rr(3, 6);   // the first evening's card: only the goal (later evenings start from the market card, which shows tomorrow)
      S.begin(st); t += handle();
    } else if (ph === 'ready') {
      if (S.canClose(st) && closed !== st.eve) {   // the goal is met: a card offers to close early
        closed = st.eve; t += rr(1.5, 3);
        if (R() < (opt.closeP != null ? opt.closeP : pickKind === 'novice' ? 0.5 : 0)) { S.close(st); t += handle(); continue; }
      }
      if (S.eveSpin(st) === 0 && st.eve > 0) t += rr(1.5, 3);   // reads the tip that names tonight's new rule
      if (st.eve === 0 && S.eveSpin(st) < 2) t += rr(1, 2);   // reads the first-evening tip
      t += rr(0.6, 1.4); S.spin(st); t += handle();
    } else if (ph === 'tool') {   // looks at the board and the dotted preview, maybe swaps, then cooks
      const tut = st.eve === 0 && S.eveSpin(st) === 1;   // the first swap: a tip and two pulsing cells show it
      const pSee = tut ? 1 : Math.min(0.75, 0.5 + 0.05 * st.eve);
      t += rr(1.0, 2.2) + (tut ? rr(1.5, 3) : 0); dec.look++;
      for (let k = 0; k < 4; k++) {
        let a = null;
        if (swapKind === 'none') a = null;
        else if (swapKind === 'random') { if (st.swaps > 0) a = rbot.tool(st); }
        else if (swapKind === 'smart') a = bot.tool(st);
        else { a = bot.tool(st); if (a && a.t === 'swap' && !(st.swaps > 0) && R() > 0.6) a = null; }   // spends tongs less readily than the free swap
        if (!a) break;
        if (a.t === 'swap' && opt.undo && swapKind === 'smart') {   // tries every pair on the board itself (swap, look, 되돌리기), keeps the best
          const v0 = S.planOf(st, st.board).value; let best = null, bv = v0;
          for (let i = 0; i < C.N; i++) for (const j of S.NB[i]) { if (j < i || st.board[i] === st.board[j] || !S.swap(st, i, j)) continue; const v = S.planOf(st, st.board).value; S.swap(st, i, j); if (v > bv) { bv = v; best = [i, j]; } }
          st.events.length = 0; dec.undo = (dec.undo || 0) + 1;
          if (!best) break; S.swap(st, best[0], best[1]); dec.swap++; t += rr(1.2, 2.0) + handle(); continue;
        }
        if (a.t === 'swap' && swapKind === 'novice' && opt.undo && R() >= pSee) {   // missed the good swap: tries a neighbouring pair, takes it back unless the yellow marks get better
          const v0 = S.planOf(st, st.board).value, b = rbot.tool(st);
          if (b && b.t === 'swap' && S.swap(st, b.a, b.b)) { t += rr(1.2, 2.0) + handle(); dec.swap++; if (!(S.planOf(st, st.board).value > v0)) { S.swap(st, b.a, b.b); dec.undo = (dec.undo || 0) + 1; t += rr(0.8, 1.4) + handle(); } continue; }
          break;
        }
        if (a.t === 'swap' && (swapKind !== 'novice' || R() < pSee)) {
          const v0 = S.boardValue(st, st.board); S.swap(st, a.a, a.b); const v1 = S.boardValue(st, st.board);
          dec.swap++; if (Math.abs(v1 - v0) > 0.5) dec.changed++; t += rr(1.2, 2.0) + handle(); continue;
        }
        if (a.t === 'respin' && (swapKind !== 'novice' || R() < 0.4)) { S.respin(st, a.col); dec.respin++; t += rr(1.2, 2.0) + handle(); continue; }
        break;
      }
      if (st.phase === 'tool') { t += 0.3; S.cook(st); t += handle(); }
    } else if (ph === 'pick') {
      t += picks < 4 ? rr(5, 9) : rr(2.5, 6); picks++; dec.pick++;
      if (R() < 0.06) t += rr(3, 5);
      const q = Math.min(opt.qMax || 0.85, (opt.q0 || 0.65) + 0.05 * st.eve);
      let ch = null;
      if (pickKind === 'skip') ch = null;
      else if (pickKind === 'smart') { ch = bot.pick(st); }
      else if (pickKind === 'random') ch = [Math.floor(R() * st.offers.length), null];
      else if (R() < 0.05) ch = null;
      else if (R() < q) {   // a card for what the customers on screen want (or tonight's menu)
        const need = needed(st), orders = st.seats.filter(Boolean).map(c => c.order), menu = S.menuOf(st);
        let bi = -1, bs = 0;
        st.offers.forEach((o, i) => {
          let sc = 0;
          if (o.k === 'set') sc = orders.includes(o.r) || S.parts(o.r).length && orders.some(x => C.rec[x] && S.parts(x).includes(o.r)) ? 3 : menu[o.r] ? 2 : 0.2;
          else if (o.k === 'ing') sc = need[o.id] ? 1 + need[o.id] / (st.pool[o.id] + 2) : 0.1;
          else if (o.id === 'fire') sc = orders.includes(o.r) || menu[o.r] ? 2.2 : 0.3;
          else sc = 1.1;
          if (sc > bs) { bs = sc; bi = i; }
        });
        ch = [bi, null];
      } else ch = [Math.floor(R() * st.offers.length), null];
      if (!ch || ch[0] < 0 || !S.pick(st, ch[0], ch[1])) S.skip(st);
      t += 0.3 + handle();
    } else if (ph === 'result') {
      t += rr(3, 5); S.next(st); t += handle();
    } else if (ph === 'shop') {
      t += rr(6, 11);   // reads tomorrow's menu (new dishes with their recipes) and the goods
      if (C.eve[st.eve + 1] && C.eve[st.eve + 1].rec.length && R() < 0.45) t += rr(4, 8);   // checks the recipe book
      for (let k = 0; k < 2; k++) {
        const aff = st.shopOffers.map((o, i) => i).filter(i => !st.bought[i] && st.coins >= st.shopOffers[i].cost);
        if (!aff.length || R() > 0.6 || pickKind === 'skip') break;
        const i = aff[Math.floor(R() * aff.length)], o = st.shopOffers[i]; let arg = null;
        if (o.id === 'remove') { const need = needed(st), ks = st.ings.filter(k => st.pool[k] > 0 && !need[k]); arg = ks.length ? ks[Math.floor(R() * ks.length)] : st.ings[0]; }
        S.buy(st, i, arg); dec.shop++; t += rr(1, 2) + handle();
      }
      S.leaveShop(st); t += handle();
    } else break;
    if (opt.untilEve != null && st.eve > opt.untilEve) break;   // tuning: stop after this evening
    if (t >= 300 && !at5) at5 = { eve: st.eve, rep, served: st.log.servedN, left: st.log.leftN, cleared: st.log.eve.filter(e => e.pass).length };
  }
  const won = st.phase === 'won';
  const cleared = st.log.eve.filter(e => e.pass).length;
  return { st, seed, won, cleared, at5: at5 || { eve: st.eve, rep, served: st.log.servedN, left: st.log.leftN, cleared }, lamps: st.lamps, phase: st.phase, min: +(t / 60).toFixed(2), firstServe, firstCook, log, served: st.log.servedN, left: st.log.leftN, dec, made: Object.assign({}, st.made), eveLog: st.log.eve.slice(), fail: st.result && !st.result.pass ? st.result : null, eves: st.log.eve.map(e => e.heart + '/' + e.target).join(' ') };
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
