// Human-like novice model (D-013 style) for alley-cats. Runs the game's own simulation (extracted from index.html) in Node.
// Usage: node test/human.js [seeds=20] [outJson]      env FIRST=1 seed offset, VERBOSE=1
// Model — what a first-time phone player sees and does, no perfect information:
//  - Title + first tip: 8 s. Reaction delay 0.6–1.6 s between decisions.
//  - Follows the game's suggestion (goal line / edge arrow: the next cat, its next piece and the items it still needs)
//    with probability q (0.5 at the start, +0.04 per cat that moved in, up to 0.8). Otherwise it is distracted: walks to one of
//    the 3 nearest items it can see (within 9 m), or wanders a few metres, or (with ≥3 items in the bag, 30%) tries a pad.
//  - Notices a hiding cat's wish bubble only within 7 m; walks over to look at a cat it has not seen yet (40%, when one is in view).
//  - At a pad it reads the cards: 4 s the first 3 times, then 1.5–3.5 s. Takes a "♥" card it can make (90%); otherwise the
//    a "♡" card (brings some cat closer, 75%); the suggested piece if this is the suggested pad (q); otherwise experiments
//    with a random piece it can make (20%).
//    When the panel says a cat is put off by something on the pad, it takes the top piece down (70%); it follows the goal
//    line's "take the top down" (85%) before anything else on that pad, and does not put back a piece it took down from the
//    same pad within 90 s on its own (memory; a ♥ card or the goal line's piece it does take).
//  - Joystick (the sim's pilot, human mode): aims up to ~±20° off, re-aims every 0.4–0.9 s, lets go 0.08–0.3 s late.
//  - When a cat shows a stash (sparkles + meow), goes to pick it up (80% per decision, for 40 s).
//  - Stops to watch a cat sneak over to its new hideout (70%, until it is in), then watches it settle in (3–5 s, thumb off);
//    reads the new-item / new-furniture note (1–2 s) and reads a newly peeking cat's wish (1.5–3 s).
//  - A shy cat waiting for it to step away: notices in 1–2.5 s and walks off 3–4 m.
// Meaningful steps (gap metric): first of each item, first of each furniture, a cat moves in, a gate opens, a stash is shown,
// one of the boss's conditions met, the boss. Cat gifts do not count.
const { load } = require('./load-sim');
const S = load(), C = S.CFG, fs = require('fs');
const N = +(process.argv[2] || 20), OUT = process.argv[3], FIRST = +(process.env.FIRST || 1);
const hyp = Math.hypot;
function runHuman(seed, opt) {
  opt = opt || {};
  const st = S.create(seed), R = S.rng(seed * 7919 + 5), rr = (a, b) => a + R() * (b - a);
  const pl = S.makePilot(true, S.rng(seed * 131 + 9)); let wait = 8, lootUntil = 0, padJob = null, padVisits = 0, readKey = null, task = null, shyAt = null, readUntil = null;
  const seen = {}, memo = {}, marks = [0], log = [], hintPads = new Set();   // the game shows ♥/✕ only for the first cat or after a failed try at that pad
  const mark = (t, what) => { marks.push(t); log.push(Math.round(t) + ' ' + what); };
  const q = () => Math.min(0.8, 0.5 + 0.04 * S.housed(st));
  const visible = o => hyp(o.x - st.p.x, o.z - st.p.z) < 9 && o.z > st.p.z - 4;
  while (!st.complete && st.t < 2400) {
    const t = st.t;
    for (const id of C.catOrder) { const c = st.cats[id]; if (c.st === 'hide' && C.cats[id].area <= st.area && hyp(c.x - st.p.x, c.z - st.p.z) < 7) seen[id] = true; }
    const shyCat = Object.values(st.cats).find(c => c.shy);
    if (shyCat && shyAt == null) shyAt = t + rr(1, 2.5);
    if (!shyCat) shyAt = null;
    if (readUntil != null) {   // standing at a pad reading the cards
      if (st.atPad == null) readUntil = null;
      else if (t >= readUntil) {
        readUntil = null; const pad = st.pads[st.atPad];
        if (S.padOpen(st, pad)) {
          const tabu = memo[pad.i] || (memo[pad.i] = { placed: -1e9, removed: {} });
          const mkAll = C.furnOrder.filter(f => S.known(st, f) && S.hasFor(st, f) && pad.stack.length < S.maxOf(pad)), mk = mkAll.filter(f => !(t - (tabu.removed[f] || -1e9) < 90));
          const canRemove = why => pad.stack.length && (why || t - tabu.placed > 25);
          const place = (f, why) => { if (opt.trace) log.push('  ' + why + ' g=' + (g && g.cat + '@' + g.pad)); S.craft(st, pad.i, f); tabu.placed = t; }, takeDown = why => { if (opt.trace) log.push('  ' + why + ' g=' + (g && g.cat + '@' + g.pad) + ' ' + pad.stack.map(x => x.f)); tabu.removed[pad.stack[pad.stack.length - 1].f] = t; S.removeTop(st, pad.i); };
          const hintOn = S.housed(st) === 0 || hintPads.has(pad.i), hearts = hintOn ? mkAll.filter(f => S.hint(st, pad, f).comes) : [];
          const g = S.goal(st), goalHere0 = g && g.pad === pad.i, off = S.putOff(st, pad).filter(o => !goalHere0 || o.id === g.cat), helps = mk.filter(f => S.hint(st, pad, f).helps.length);
          let did = false;
          const goalHere = g && g.pad === pad.i;
          const job = padJob && padJob.pad === pad ? padJob : null; padJob = null;
          if (hearts.length && R() < 0.9) { place(hearts[0], 'heart'); did = true; }
          else if (job && job.type === 'remove' && pad.stack.length && R() < 0.9) { takeDown('job'); did = true; }
          else if (job && job.type === 'craft' && mkAll.includes(job.f) && R() < 0.9) { place(job.f, 'job'); did = true; }
          else if (goalHere && g.remove && pad.stack.length && R() < 0.85) { takeDown('goalrm'); did = true; }
          else if (off.length && canRemove(true) && R() < (tabu.digging ? 0.9 : 0.7)) { takeDown('off:' + off.map(o => o.id + '/' + o.hated).join(',')); tabu.digging = true; did = true; }
          else if (goalHere && g.next && mkAll.includes(g.next) && R() < q()) { place(g.next, 'goal'); did = true; }
          else if (helps.length && !off.length && !(goalHere && g.remove) && R() < 0.75) { place(helps.find(f => g && S.hint(st, pad, f).helps.includes(g.cat)) || helps[0], 'helps'); did = true; }
          else if (mk.length && !off.length && !(goalHere && g.remove) && R() < 0.2) { place(mk[Math.floor(R() * mk.length)], 'random'); did = true; }
          if (!off.length) tabu.digging = false;
          if (did) readUntil = t + rr(0.8, 1.6);   // looks at the result, maybe does more
        }
        if (readUntil == null) wait = t + rr(0.3, 0.8);
      }
    } else if (shyCat && shyAt != null && t >= shyAt && !pl.tgt) {
      const pad = st.pads[shyCat.pad]; S.aim(pl, { x: Math.max(-2, Math.min(2, pad.x * 0.2)), z: Math.max(1, Math.min(S.zMax(st), pad.z + (pad.z > st.p.z ? -3.5 : 3.5))), r: 0.6, ok: 2 }); task = { type: 'move' }; shyAt = 1e9;
    } else if (!pl.tgt && t >= wait) {
      wait = t + rr(0.6, 1.6); task = null;
      const look = C.catOrder.find(id => !seen[id] && st.cats[id].st === 'hide' && C.cats[id].area <= st.area && hyp(st.cats[id].x - st.p.x, st.cats[id].z - st.p.z) < 12);
      const loot = st.items.filter(it => it.src === 'stash' && S.areaOf(it.z) <= st.area);
      if (loot.length && t < lootUntil && R() < 0.8) { S.aim(pl, S.itemTarget(S.nearest(st, loot))); task = { type: 'item' }; }
      else if (look && R() < 0.4) { const c = st.cats[look]; S.aim(pl, { x: c.x * 0.7, z: c.z, r: 0.8, ok: 2.5 }); task = { type: 'move' }; }
      else if (R() < q()) {
        const T = S.smartTarget(st);
        if (T && T.type === 'item') { S.aim(pl, S.itemTarget(T.it)); task = T; }
        else if (T && (T.type === 'craft' || T.type === 'remove')) { S.aim(pl, S.padTarget(T.pad)); task = { type: 'pad' }; padJob = T; }
        else if (T && T.type === 'wait') { S.aim(pl, { x: T.x, z: T.z, r: 0.6, ok: 2 }); task = T; }
      } else {
        let bagN = 0; for (const k in st.bag) bagN += st.bag[k];
        const open = st.pads.filter(p => S.padOpen(st, p) && visible(p));
        const its = st.items.filter(it => S.areaOf(it.z) <= st.area && visible(it)).sort((a, b) => hyp(a.x - st.p.x, a.z - st.p.z) - hyp(b.x - st.p.x, b.z - st.p.z));
        if (bagN >= 3 && open.length && R() < 0.3) { S.aim(pl, S.padTarget(open[Math.floor(R() * open.length)])); task = { type: 'pad' }; }
        else if (its.length && R() < 0.75) { S.aim(pl, S.itemTarget(its[Math.floor(R() * Math.min(3, its.length))])); task = { type: 'item' }; }
        else { S.aim(pl, { x: Math.max(-5, Math.min(5, st.p.x + rr(-3, 3))), z: Math.max(1, Math.min(S.zMax(st) - 0.5, st.p.z + rr(-3, 4))), r: 0.6, ok: 2 }); task = { type: 'move' }; }
      }
    }
    if (typeof opt.dbg === 'function') opt.dbg(st, pl, task);
    else if (opt.dbg && Math.round(t * 30) % 300 === 0) console.log(t.toFixed(0), st.p.x.toFixed(1), st.p.z.toFixed(1), JSON.stringify(st.bag), st.atPad, readUntil, pl.tgt && JSON.stringify(pl.tgt), task && task.type, st.pads.slice(0,2).map(p=>p.stack.map(x=>x.f)+":"+p.coming));
    const r = S.pilotStep(st, pl);
    if (r === 'done' && task && task.type === 'pad') { task = null; readKey = null; S.setStick(st, 0, 0); }
    S.step(st, C.dt);
    const key = st.atPad == null ? null : st.atPad + JSON.stringify(st.bag) + st.pads[st.atPad].stack.length;
    if (st.atPad != null && readUntil == null && !pl.tgt && S.padOpen(st, st.pads[st.atPad]) && key !== readKey) { readKey = key; padVisits++; readUntil = st.t + (padVisits <= 3 ? 4 : rr(1.5, 3.5)); }
    for (const e of st.events) {
      if (e.type === 'newItem') mark(st.t, 'item ' + e.kind);
      if (e.type === 'newFurn') mark(st.t, 'furn ' + e.f);
      if (e.type === 'arrive') { mark(st.t, 'cat ' + e.cat); if (!st.complete) { S.aim(pl, null); task = null; wait = st.t + rr(3, 5); } }   // watches the cat settle in + the "새 친구" card
      if (e.type === 'come' && R() < 0.7) { S.aim(pl, null); task = null; wait = Math.max(wait, st.t + 12); }   // stops to watch the cat sneak over (until it is in, at most 12 s)
      if ((e.type === 'newItem' || e.type === 'newFurn') && st.t > 1) wait = Math.max(wait, st.t + rr(1, 2));   // reads the "새 물건 / 새 가구" note
      if (e.type === 'appear' && st.t > 1) wait = Math.max(wait, st.t + rr(1.5, 3));   // a new cat peeks out: reads its wish bubble
      if (e.type === 'unlock') mark(st.t, 'gate ' + e.area);
      if (e.type === 'stash') { mark(st.t, 'stash ' + e.stash); lootUntil = st.t + 40; }   // the cat sits by its stash and meows: goes to pick it up
      if (e.type === 'gmet') mark(st.t, 'boss-' + e.k);
      if (e.type === 'wish') mark(st.t, 'wish ' + e.cat + '.' + e.k);
      if (e.type === 'come') mark(st.t, 'come ' + e.cat);
      if (e.type === 'remove' || (e.type === 'place' && S.putOff(st, st.pads[e.pad]).length)) hintPads.add(e.pad);
      if (opt.trace && (e.type === 'place' || e.type === 'remove')) log.push(Math.round(st.t) + ' ' + e.type + ' ' + e.f + '@' + st.pads[e.pad].id);
    }
    st.events.length = 0;
  }
  const total = st.t + 8; marks.push(st.t); marks.sort((a, b) => a - b);
  let gap = 0, at = 0; for (let i = 1; i < marks.length; i++) if (marks[i] - marks[i - 1] > gap) { gap = marks[i] - marks[i - 1]; at = marks[i - 1]; }
  const first = st.stats.cats.length ? st.stats.cats[0][1] + 8 : 1e9;
  return { seed, done: st.complete, min: +(total / 60).toFixed(2), gap: +gap.toFixed(1), gapAt: Math.round(at), firstCat: first, cats: st.stats.cats.length, at600: st.stats.cats.filter(c => c[1] + 8 <= 600).length, crafts: st.stats.crafts, removes: st.stats.removes, log };
}
if (require.main === module) {
  const rows = []; for (let s = FIRST; s < FIRST + N; s++) { const r = runHuman(s, { trace: !!process.env.TRACE }); rows.push(r); console.log(`seed ${s}: ${r.done ? 'done' : 'NOT DONE'} ${r.min} min, max gap ${r.gap}s (at ${r.gapAt}s), first cat ${r.firstCat.toFixed(0)}s, crafts ${r.crafts}, removes ${r.removes}`); if (process.env.VERBOSE) console.log('  ' + r.log.join(' | ')); }
  const mins = rows.map(r => r.min).sort((a, b) => a - b), med = +(N % 2 ? mins[N >> 1] : (mins[N / 2 - 1] + mins[N / 2]) / 2).toFixed(2);
  const gapOK = rows.filter(r => r.gap <= 45).length, firstOK = rows.filter(r => r.firstCat <= 60).length;
  console.log(`human novice: median ${med} min (range ${mins[0]}–${mins[N - 1]}), done ${rows.filter(r => r.done).length}/${N}, max gap ≤45 s in ${gapOK}/${N} seeds (worst ${Math.max(...rows.map(r => r.gap))} s), first cat ≤60 s in ${firstOK}/${N}`);
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ median: med, gapOK, firstOK, rows }, null, 1));
  process.exit(med >= 9.5 && med <= 12.5 && gapOK >= 18 && rows.every(r => r.done) ? 0 : 1);
}
module.exports = { runHuman, S };
