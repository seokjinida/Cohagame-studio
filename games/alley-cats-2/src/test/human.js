// Human-like novice model (D-013 style) for alley-cats-2. Runs the game's own simulation (extracted from index.html) in Node.
// Usage: node test/human.js [seeds=20] [outJson]      env FIRST=1 seed offset, VERBOSE=1, TRACE=1
// What a first-time phone player sees and does (no perfect information):
//  - Title + first tip: 8 s. Reaction delay 0.6–1.6 s between decisions.
//  - Follows the goal line with probability q (0.55 at the start, +0.03 per cat housed, up to 0.85). Otherwise it is distracted:
//    walks to one of the 3 nearest items it can see (9 m), wanders a few metres, or (≥3 items in the bag, 25%) walks to a pad
//    it can see and puts a random piece it can make on it.
//  - The goal line shows the cat's taste (icons), not the recipe. For each new goal cat the model works it out by itself with
//    probability u (0.6, +0.03 per cat housed, up to 0.85). If not, its first piece on that cat's pad is a wrong guess (a random
//    piece it can make): the game then turns the hint on (next step line + arrow) and from then on it follows the hint.
//    The first cat (tutorial line) and any cat whose hint is on are always understood.
//  - While the hint is on for the goal cat (after a wrong piece, a piece taken off, or 25 s without a step of its plan) it follows
//    the goal 15 points more often (the hint line and the edge arrow say exactly what to do).
//  - At a pad / workbench / hiding cat it reads the sheet: 4 s the first 3 times, then 1.5–3.5 s.
//  - Play mini-game: starts after 0.4–0.9 s, fills the heart at 0.2–0.3 per second (about 4 s).
//  - Workers: once a slot is open and a working cat is free, opens the worker panel (HUD button), reads 3–5 s and gives it the job
//    (70% per decision); 30% of those cats get petted (2–5 s hold) the next time it happens to stand at their home.
//  - Joystick (sim pilot, human mode): aims up to ~±20° off, re-aims every 0.4–0.9 s, lets go 0.08–0.3 s late.
//  - Stash shown: goes to pick it up (80% per decision, for 40 s). A shy cat: notices in 1–2.5 s and walks off 3–4 m.
//  - Stops to watch a cat walk over (70%, up to 12 s), watches it settle (3–5 s), reads new item / piece notes (1–2 s), a newly
//    peeking cat (1.5–3 s), a new taste type or worker slot banner (2–3 s).
// Log kinds: cat, furn (first piece/toy/snack of a kind), type (taste type opened), slot (worker slot), gate, stash, boss-<k>
// (strict, see gaps.js) and, not strict: item, come, heart, wish, relax.
const { load } = require('./load-sim');
const S = load(), C = S.CFG, fs = require('fs');
const N = +(process.argv[2] || 20), OUT = process.argv[3], FIRST = +(process.env.FIRST || 1);
const hyp = Math.hypot;
function runHuman(seed, opt) {
  opt = opt || {};
  const st = S.create(seed), R = S.rng(seed * 7919 + 5), rr = (a, b) => a + R() * (b - a);
  const pl = S.makePilot(true, S.rng(seed * 131 + 9));
  let own = false, wait = 8, lootUntil = 0, job = null, visits = 0, readKey = null, readUntil = null, task = null, shyAt = null, petUntil = 0, petCat = null, playRate = 0, playAt = 0;
  const seen = {}, understood = {}, petLater = {}, marks = [0], log = [];
  const mark = (t, what) => { marks.push(t); log.push(Math.round(t) + ' ' + what); };
  const q = () => Math.min(0.85, 0.55 + 0.03 * S.housed(st));
  const u = () => Math.min(0.85, 0.6 + 0.03 * S.housed(st));
  const visible = o => hyp(o.x - st.p.x, o.z - st.p.z) < 9 && o.z > st.p.z - 4;
  const here = T => st.at && ((T.pad && st.at.k === 'pad' && st.at.id === T.pad.i && T.type !== 'item') || (T.spot && st.at.k === 'spot' && st.at.id === T.spot) || ((T.type === 'play' || T.type === 'snack') && st.at.k === 'cat' && st.at.id === T.cat));
  const knows = id => S.housed(st) === 0 || S.hintOn(st, id) || understood[id] === true;
  while (!st.complete && st.t < 2400) {
    const t = st.t;
    const shyCat = Object.values(st.cats).find(c => c.shy);
    if (shyCat && shyAt == null) shyAt = t + rr(1, 2.5);
    if (!shyCat) shyAt = null;
    if (st.play) { if (t >= playAt) S.playInput(st, playRate * C.dt); }
    else if (petCat) { if (t < petUntil && S.pet(st, petCat, C.dt) !== false) {} else { petCat = null; wait = t + rr(0.3, 0.8); } }
    else if (readUntil != null) {   // standing at something, reading the sheet
      if (!st.at) readUntil = null;
      else if (t >= readUntil) {
        readUntil = null; let did = false;
        const at = st.at; let J = job; job = null;
        if (!J && R() < q()) { const T = S.smartTarget(st); if (T && here(T)) J = T; }   // the next step is right here: does it too
        if (J && J.type !== 'item' && J.type !== 'wait') {
          let T = J;
          if (T.type === 'place' && T.cat && !knows(T.cat) && understood[T.cat] === false) {   // a wrong guess on this cat's pad
            const pad = T.pad, mk = C.furnOrder.filter(f => S.known(st, f) && S.hasFor(st, f) && S.slotState(pad, f) === 'ok' && f !== T.f);
            understood[T.cat] = true; if (mk.length) T = { type: 'place', pad, f: mk[Math.floor(R() * mk.length)] };
          }
          if (T.type === 'play') { if (S.startPlay(st, T.cat) === 'ok') { playRate = rr(0.2, 0.3); playAt = t + rr(0.4, 0.9); did = true; } }
          else did = S.doTask(st, T);
          if (opt.trace) log.push('  do ' + T.type + ' ' + (T.f || T.cat || '') + (T.pad ? '@' + T.pad.id : '') + ' -> ' + did);
        } else if (at.k === 'pad' && st.pads[at.id].cat && petLater[st.pads[at.id].cat]) { petCat = st.pads[at.id].cat; delete petLater[petCat]; petUntil = t + rr(2, 5); did = true;
        } else if (own && at.k === 'pad' && S.padOpen(st, st.pads[at.id])) {
          // came here on its own: maybe experiments with a piece
          const pad = st.pads[at.id], mk = C.furnOrder.filter(f => S.known(st, f) && S.hasFor(st, f) && S.slotState(pad, f) === 'ok');
          own = false;
          if (mk.length && R() < 0.6) { S.place(st, pad.i, mk[Math.floor(R() * mk.length)]); did = true; if (opt.trace) log.push('  random piece @' + pad.id); }
        }
        if (did && !st.play && !petCat) readUntil = t + rr(0.8, 1.6);
        if (readUntil == null) wait = t + rr(0.3, 0.8);
      }
    } else if (shyCat && shyAt != null && t >= shyAt && !pl.tgt) {
      const pad = st.pads[shyCat.pad]; S.aim(pl, { x: Math.max(-2, Math.min(2, pad.x * 0.2)), z: Math.max(1, Math.min(S.zMax(st), pad.z + (pad.z > st.p.z ? -3.5 : 3.5))), r: 0.6, ok: 2 }); task = { type: 'move' }; shyAt = 1e9;
    } else if (!pl.tgt && t >= wait) {
      wait = t + rr(0.6, 1.6); task = null; job = null; own = false;
      const look = C.catOrder.find(id => !seen[id] && st.cats[id].st === 'hide' && C.cats[id].area <= st.area && hyp(st.cats[id].x - st.p.x, st.cats[id].z - st.p.z) < 12);
      const loot = st.items.filter(it => it.src === 'stash' && S.areaOf(it.z) <= st.area);
      const fw = S.freeWorker(st), g0 = S.goal(st);
      if (loot.length && t < lootUntil && R() < 0.8) { S.aim(pl, S.itemTarget(S.nearest(st, loot))); task = { type: 'item' }; }
      else if (fw && R() < 0.7) { S.aim(pl, null); S.assign(st, fw); wait = t + rr(3, 5); if (R() < 0.3) petLater[fw] = true; }   // worker panel: opens it, reads, taps
      else if (look && R() < 0.4) { seen[look] = true; const c = st.cats[look]; S.aim(pl, { x: c.x * 0.6, z: c.z, r: 0.8, ok: 2.5 }); task = { type: 'move' }; }
      else if (R() < q() + (g0 && S.hintOn(st, g0.cat) && S.housed(st) > 0 ? 0.15 : 0)) {   // a hint line + arrow on screen: follows it more often
        const T = S.smartTarget(st);
        if (T && T.cat && understood[T.cat] == null && S.housed(st) > 0) understood[T.cat] = R() < u();
        if (T && T.type === 'assign') { S.assign(st, T.cat); wait = t + rr(3, 5); }
        else if (T) { job = T; S.aimTask(st, pl, T); task = T; }
      } else {
        let bagN = 0; for (const k of C.itemOrder) bagN += st.bag[k];
        const open = st.pads.filter(p => S.padOpen(st, p) && visible(p));
        const its = st.items.filter(it => S.areaOf(it.z) <= st.area && visible(it)).sort((a, b) => hyp(a.x - st.p.x, a.z - st.p.z) - hyp(b.x - st.p.x, b.z - st.p.z));
        if (bagN >= 3 && open.length && R() < 0.25) { S.aim(pl, S.padTarget(open[Math.floor(R() * open.length)])); task = { type: 'pad' }; own = true; }
        else if (its.length && R() < 0.75) { S.aim(pl, S.itemTarget(its[Math.floor(R() * Math.min(3, its.length))])); task = { type: 'item' }; }
        else { S.aim(pl, { x: Math.max(-5, Math.min(5, st.p.x + rr(-3, 3))), z: Math.max(1, Math.min(S.zMax(st) - 0.5, st.p.z + rr(-3, 4))), r: 0.6, ok: 2 }); task = { type: 'move' }; }
      }
    }
    if (opt.dbg) opt.dbg(st, pl, task);
    const r = S.pilotStep(st, pl);
    if (r === 'done' && task) { S.setStick(st, 0, 0); readKey = null; task = null; }
    S.step(st, C.dt);
    if (st.at && readUntil == null && !pl.tgt && !st.play && !petCat) {
      const key = st.at.k + st.at.id + JSON.stringify(st.bag) + (st.at.k === 'pad' ? S.piecesOf(st.pads[st.at.id]).join() : '');
      if (key !== readKey) { readKey = key; visits++; readUntil = st.t + (visits <= 3 ? 4 : rr(1.5, 3.5)); }
    }
    for (const e of st.events) {
      if (e.type === 'newItem') mark(st.t, 'item ' + e.kind);
      if (e.type === 'newFurn') mark(st.t, 'furn ' + e.f);
      if (e.type === 'arrive') { mark(st.t, 'cat ' + e.cat); if (!st.complete) { S.aim(pl, null); task = null; job = null; readUntil = null; wait = st.t + rr(3, 5); } }
      if (e.type === 'come' && R() < 0.7) { S.aim(pl, null); task = null; job = null; readUntil = null; wait = Math.max(wait, st.t + 12); }
      if ((e.type === 'newItem' || e.type === 'newFurn') && st.t > 1) wait = Math.max(wait, st.t + rr(1, 2));
      if (e.type === 'appear' && st.t > 1) wait = Math.max(wait, st.t + rr(1.5, 3));
      if (e.type === 'type' || e.type === 'slot') wait = Math.max(wait, st.t + rr(2, 3));
      if (e.type === 'unlock') mark(st.t, 'gate ' + e.area);
      if (e.type === 'type') mark(st.t, 'type ' + e.k);
      if (e.type === 'slot') mark(st.t, 'slot ' + e.n);
      if (e.type === 'stash') { mark(st.t, 'stash ' + e.stash); lootUntil = st.t + 40; }
      if (e.type === 'gmet') mark(st.t, 'boss-' + e.k);
      if (e.type === 'come') mark(st.t, 'come ' + e.cat);
      if (e.type === 'heart') mark(st.t, 'heart ' + e.cat + '.' + e.k);
      if (e.type === 'wish') mark(st.t, 'wish ' + e.cat + '.' + e.k);
      if (e.type === 'relax') mark(st.t, 'relax ' + e.cat + '.' + e.k);
      if (opt.trace && (e.type === 'place' || e.type === 'take')) log.push('  ' + Math.round(st.t) + ' ' + e.type + ' ' + e.f + '@' + st.pads[e.pad].id);
    }
    st.events.length = 0;
  }
  const total = st.t + 8; marks.push(st.t); marks.sort((a, b) => a - b);
  let gap = 0, at = 0; for (let i = 1; i < marks.length; i++) if (marks[i] - marks[i - 1] > gap) { gap = marks[i] - marks[i - 1]; at = marks[i - 1]; }
  const first = st.stats.cats.length ? st.stats.cats[0][1] + 8 : 1e9;
  return { seed, done: st.complete, min: +(total / 60).toFixed(2), gap: +gap.toFixed(1), gapAt: Math.round(at), firstCat: first, cats: st.stats.cats.length, crafts: st.stats.crafts, takes: st.stats.takes, work: st.stats.work, pets: st.stats.pets, log };
}
if (require.main === module) {
  const rows = []; for (let s = FIRST; s < FIRST + N; s++) { const r = runHuman(s, { trace: !!process.env.TRACE }); rows.push(r); console.log(`seed ${s}: ${r.done ? 'done' : 'NOT DONE'} ${r.min} min, first cat ${r.firstCat.toFixed(0)}s, cats ${r.cats}, crafts ${r.crafts}, takes ${r.takes}, worker items ${r.work}, pets ${r.pets}`); if (process.env.VERBOSE) console.log('  ' + r.log.join(' | ')); }
  const mins = rows.map(r => r.min).sort((a, b) => a - b), med = +(N % 2 ? mins[N >> 1] : (mins[N / 2 - 1] + mins[N / 2]) / 2).toFixed(2);
  const firstOK = rows.filter(r => r.firstCat <= 60).length;
  console.log(`human novice: median ${med} min (range ${mins[0]}–${mins[N - 1]}), done ${rows.filter(r => r.done).length}/${N}, first cat ≤60 s in ${firstOK}/${N}`);
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ median: med, firstOK, rows }, null, 1));
  process.exit(med >= 9.5 && med <= 12.5 && rows.every(r => r.done) ? 0 : 1);
}
module.exports = { runHuman, S };
