// Human-like novice model (D-013 style) for mudflat-dig. Runs the game's own simulation (extracted from index.html) in Node.
// Usage: node test/human.js [seeds=20] [outJson]      env FIRST=1 seed offset, VERBOSE=1
// Model ("human") — what a first-time phone player sees and does, no perfect information:
//  - Sees only signs on screen: up to 15 m ahead and 5 m behind, within 7.5 m sideways of the camera.
//  - Knows what a sign is only after catching that species once (the "새 생물" card). Unknown "?" signs are
//    tried out of curiosity (40%). Learns a lock only after walking to it and reading the message.
//  - Reads the goal line (missing species of the next tool): with probability q picks the nearest sign of a species it
//    needs (q = 0.55, +0.05 per tide up to 0.8 = learning), with 0.5 it also counts the granny's order species,
//    otherwise it taps the nearest known sign (or one of the 3 nearest).
//    When no needed sign is on screen, the game's edge arrow points at the nearest one; it follows it with probability q.
//  - Reaction delays: 0.6–1.6 s between actions.
//  - Joystick (the sim's pilot, human mode): aims up to ~±20° off and re-aims every 0.4–0.9 s, eases off near the sign,
//    lets go 0.08–0.3 s late (overshoot) and re-aims when nothing starts; digging starts by itself while standing still.
//  - Grab (flick when it pops): reacts in 0.5–1.3 s, fumbles 8% (a miss only costs time).
//  - Tide: goes home when the basket is full (after 1 s), when the warning shows (reacts in 1–2.5 s), but ignores the
//    warning 25% of the time and gets swept. Goes out again only if ≥ 8 m of flat is left.
//  - Stall: reads 8 s on the first two visits, then 4–6 s, +1.5 s per purchase. Buys the goal tool when it can,
//    otherwise each other affordable tool with probability 0.6.
//  - Overhead: title + first tip 8 s.
// Reports per seed: total minutes, max gap between meaningful steps (buy, a tool becomes affordable, first catch of a
// species, new flat revealed, granny's order done, one species of the next must-have tool complete, golden clam), and the median over seeds.
const { load } = require('./load-sim');
const S = load(), C = S.CFG, fs = require('fs');
const N = +(process.argv[2] || 20), OUT = process.argv[3], FIRST = +(process.env.FIRST || 1);
const hyp = Math.hypot;
function runHuman(seed) {
  const st = S.create(seed), R = S.rng(seed * 7919 + 5), rr = (a, b) => a + R() * (b - a);
  const know = {}, lockKnown = {}; const pl = S.makePilot(true, S.rng(seed * 131 + 9)); let wait = 8, visits = 0, shopT = -1, popT = null, popMiss = false, homeAt = null, ignoreWarn = false, warnSeen = false;
  const marks = [0], log = []; let orderTide = -1;
  const mark = (t, what) => { marks.push(t); if (process.env.VERBOSE) log.push(Math.round(t) + ' ' + what); };
  const visible = s => { const dz = s.z - st.p.z; return dz < 15 && dz > -5 && Math.abs(s.x - st.p.x * 0.75) < 7.5; };
  while (!st.complete && st.t < 2400) {
    const t = st.t;
    if (st.phase === 'shop') {
      if (shopT < 0) { visits++; shopT = t + (visits <= 2 ? 8 : rr(4, 6)); }
      if (t >= shopT) {
        const g = S.goal(st); let pick = null;
        if (g.id !== 'golden' && S.canBuy(st, g.id)) pick = g.id; else for (const id of C.upOrder) if (S.canBuy(st, id) && R() < 0.6) { pick = id; break; }
        if (pick) { S.buy(st, pick); shopT = t + 1.5; }
        else { shopT = -1; const left = S.waterZ(st); let go = !st.tideOver && left > 8; if (g.id === 'golden') { const gs = st.spots.find(q => q.kind === 'golden' && q.st === 'sign'); go = go && !!gs && left > C.golden.z + 4; } if (go) S.leaveShop(st); else S.nextTide(st); wait = t + rr(0.6, 1.6); }
      }
    } else if (st.phase === 'flat') {
      if (st.pop) { if (popT == null) { popT = t + rr(0.5, 1.3); popMiss = R() < 0.08; } if (t >= popT) { if (!popMiss) S.grab(st); popT = null; } }
      else { popT = null;
        const a = st.act;
        if (!a && !st.swept && !pl.tgt && t >= wait) {
          const wz = S.waterZ(st), out = st.p.z >= 0;
          const warn = out && st.tt > C.tide.still - 1 && wz - st.p.z < C.tide.warn;
          if (warn && !warnSeen) { warnSeen = true; ignoreWarn = R() < 0.25; homeAt = t + rr(1, 2.5); }
          if (!warn) warnSeen = false;
          if (out && st.bN >= S.cap(st)) { if (homeAt == null) homeAt = t + 1; }
          if (homeAt != null && t >= homeAt && (!ignoreWarn || st.bN >= S.cap(st))) { S.aim(pl, null); S.goShore(st); homeAt = null; wait = t + 0.3; }
          else if (homeAt == null || ignoreWarn) {
            wait = t + rr(0.6, 1.6);
            const g = S.goal(st), need = g.id === 'golden' ? {} : S.missing(st, g.id, true), q = Math.min(0.8, 0.55 + 0.05 * (st.tide - 1));
            const cand = st.spots.filter(s => s.st === 'sign' && visible(s) && s.z < wz - 1.5 && !(lockKnown[s.kind] && !S.needOK(st, s.kind)) && !(C.kinds[s.kind].salt && know[s.kind] && st.salt <= 0));
            const golden = st.spots.find(s => s.kind === 'golden' && s.st === 'sign');
            const near = arr => arr.slice().sort((x, y) => hyp(x.x - st.p.x, x.z - st.p.z) - hyp(y.x - st.p.x, y.z - st.p.z));
            const arrow = () => { const ws = st.spots.filter(s => s.st === 'sign' && know[s.kind] && need[s.kind] && S.needOK(st, s.kind) && s.z < wz - 3 && !(C.kinds[s.kind].salt && st.salt <= 0)); return ws.length ? near(ws)[0] : null; };
            let pick = null;
            if (golden && S.needOK(st, 'golden') && golden.z < wz - 1) pick = golden;
            else if (cand.length) {
              const r = R();
              const wanted = cand.filter(s => know[s.kind] && (need[s.kind] || (st.order && !st.order.done && st.order.kind === s.kind && R() < 0.5)));
              const unknown = cand.filter(s => !know[s.kind]);
              if (unknown.length && R() < 0.4) pick = near(unknown)[0];
              else if (wanted.length && r < q) pick = near(wanted)[0];
              else if (r < q && arrow()) pick = arrow();   // follows the edge arrow to the nearest needed sign off screen
              else { const k = near(cand.filter(s => know[s.kind] || unknown.length === cand.length)); pick = k.length ? k[Math.floor(R() * Math.min(3, k.length))] : null; }
            }
            if (pick) S.aim(pl, pick);
            else if (out && (st.bN > 0 || wz - st.p.z < 8)) S.goShore(st);
            else if (wz - st.p.z > 8) S.aim(pl, { x: st.p.x + rr(-3, 3), z: Math.min(wz - 3, st.p.z + 8) });
            else if (!out) { /* waiting on the beach for nothing: go to the stall */ S.goShore(st); }
          }
        }
      }
    }
    if (st.phase === 'flat') {
      // a warning while the thumb is still on the stick: let go and head home (same reaction as above)
      if (pl.tgt && st.p.z >= 0 && homeAt != null && t >= homeAt && (!ignoreWarn || st.bN >= S.cap(st))) { S.aim(pl, null); S.goShore(st); homeAt = null; }
      S.pilotStep(st, pl);
    }
    S.step(st, C.dt);
    for (const e of st.events) {
      if (e.type === 'catch') { if (e.first) mark(st.t, 'new ' + e.kind); know[e.kind] = true; }
      if (e.type === 'locked') lockKnown[e.kind] = true;
      if (e.type === 'buy') mark(st.t, 'buy ' + e.id + e.lvl);
      if (e.type === 'afford') mark(st.t, 'afford ' + e.id);
      if (e.type === 'orderDone' && orderTide !== st.tide) { orderTide = st.tide; mark(st.t, 'order ' + e.kind); }   // an order counts at most once per tide
      if (e.type === 'needMet') mark(st.t, 'met ' + e.kind);
      if (e.type === 'tideStart' && e.reveal) mark(st.t, 'reveal ' + e.tide);
      if (e.type === 'golden') mark(st.t, 'golden');
      if (e.type === 'shop') { homeAt = null; ignoreWarn = false; }
    }
    st.events.length = 0;
    // a player stuck on the beach with nothing to do presses "다음 물때"
    if (st.phase === 'flat' && st.p.z < 0 && st.tideOver) S.goShore(st);
  }
  const total = st.t + 8; marks.push(st.t); marks.sort((a, b) => a - b);
  let gap = 0, at = 0; for (let i = 1; i < marks.length; i++) if (marks[i] - marks[i - 1] > gap) { gap = marks[i] - marks[i - 1]; at = marks[i - 1]; }
  return { seed, done: st.complete, min: +(total / 60).toFixed(2), gap: +gap.toFixed(1), gapAt: Math.round(at), tides: st.tide, swept: st.stats.swept, missed: st.stats.missed, buys: st.stats.buys.length, orders: st.stats.orders.length, log };
}
if (require.main === module) {
  const rows = []; for (let s = FIRST; s < FIRST + N; s++) { const r = runHuman(s); rows.push(r); console.log(`seed ${s}: ${r.done ? 'done' : 'NOT DONE'} ${r.min} min, tides ${r.tides}, max gap ${r.gap}s (at ${r.gapAt}s), swept ${r.swept}, missed grabs ${r.missed}, buys ${r.buys}, orders ${r.orders}`); if (process.env.VERBOSE) console.log('  ' + r.log.join(' | ')); }
  const mins = rows.map(r => r.min).sort((a, b) => a - b), med = +(N % 2 ? mins[N >> 1] : (mins[N / 2 - 1] + mins[N / 2]) / 2).toFixed(2);
  const gapOK = rows.filter(r => r.gap <= 45).length;
  console.log(`human novice: median ${med} min (range ${mins[0]}–${mins[N - 1]}), done ${rows.filter(r => r.done).length}/${N}, max gap ≤45 s in ${gapOK}/${N} seeds (worst ${Math.max(...rows.map(r => r.gap))} s)`);
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ median: med, gapOK, rows }, null, 1));
  process.exit(med >= 9.5 && med <= 12.5 && gapOK >= 18 && rows.every(r => r.done) ? 0 : 1);
}
module.exports = { runHuman, S };
