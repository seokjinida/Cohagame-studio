// QA sim checks for alley-cats (Node, no browser). Usage: node games/alley-cats/qa/tools/simcheck.js
// 1) reachability of every item spawn, stash and gift spot  2) "✕ badge on the card the goal line asks for" frequency in
// human-bot runs  3) first-minute readability: what the cards show at the first pad visit  4) dead-ends under random play.
const H = require('path').resolve(__dirname, '../../src/test') + '/';
const HM = require(H + 'human.js'), S = HM.S, C = S.CFG, hyp = Math.hypot;
// human.js calls S.step(st, dt) every tick; wrap it so a check can look at the state the bot sees.
const step0 = S.step; let hook = null; S.step = (st, dt) => { if (hook) hook(st); return step0(st, dt); };
const runHuman = (seed, opt) => { hook = opt && opt.check || null; try { return HM.runHuman(seed); } finally { hook = null; } };
// 1. reachability (no collisions in the sim: the player moves in a box x0..x1, z0..zMax)
const R = C.pickR, bad = [];
const zTop = C.z1;
for (const s of C.spawns) { const dx = Math.max(0, Math.abs(s[1]) - C.x1), dz = Math.max(0, C.z0 - s[2], s[2] - zTop); if (hyp(dx, dz) >= R) bad.push('spawn ' + s); }
for (const k in C.stashes) { const s = C.stashes[k]; const x = s.x != null ? s.x : s[0], z = s.z != null ? s.z : s[1]; const dx = Math.max(0, Math.abs(x) - C.x1), dz = Math.max(0, C.z0 - z, z - zTop); if (!(hyp(dx, dz) < R + 0.6)) bad.push('stash ' + k + ' ' + JSON.stringify(s)); }
// an item in area a must be within pickR of the walkable box while only areas <= a are open (gate a closes at gates[a].z - 0.45)
for (const s of C.spawns) { const a = S.areaOf(s[2]); if (a < C.gates.length && s[2] - (C.gates[a].z - 0.45) >= R) bad.push('spawn beyond its own gate ' + s); }
console.log('1. reach: spawns ' + C.spawns.length + ', stashes ' + Object.keys(C.stashes).length + ', problems: ' + (bad.length ? bad.join('; ') : 'none'));
// 2. goal-line vs ✕ conflict, sampled every 0.5 s of sim time on human runs: player at the goal pad, goal says build g.next,
//    and that card would show ✕ for some cat (hint.blocks) and no ♥.
let samples = 0, conflict = 0, seedsWith = 0; const ex = [], eps = new Set();
for (let seed = 1; seed <= 20; seed++) {
  let any = false;
  const r = runHuman(seed, { check: (st) => {
    const g = S.goal(st); if (!g || st.atPad !== g.pad || !g.next || g.remove) return; const pad = st.pads[g.pad]; if (!S.padOpen(st, pad)) return;
    samples++; const h = S.hint(st, pad, g.next);
    if (h.blocks.length && !h.comes) { conflict++; any = true; const key = seed + pad.id + pad.stack.map(x => x.f) + g.next; if (!eps.has(key)) { eps.add(key); ex.push(`seed ${seed} t${st.t.toFixed(0)} goal ${g.cat}: build ${g.next} @${pad.id} stack[${pad.stack.map(x => x.f)}] card shows ✕ ${h.blocks[0]}`); } }
  } });
  if (any) seedsWith++;
}
console.log(`2. goal vs ✕: tick samples at goal pad ${samples}, conflict ticks ${conflict}, distinct episodes ${eps.size}, seeds with a conflict ${seedsWith}/20` + (samples ? '' : ' (hook not wired: see note)'));
ex.forEach(e => console.log('   ' + e));
// 3. first pad visit, seeds 1-20: which cards and badges a novice sees
const first = {};
for (let seed = 1; seed <= 20; seed++) {
  runHuman(seed, { check: (st) => { if (first[seed] || st.atPad == null) return; const pad = st.pads[st.atPad]; if (!S.padOpen(st, pad)) return;
    first[seed] = `t${st.t.toFixed(0)} bag ${JSON.stringify(Object.fromEntries(Object.entries(st.bag).filter(([, v]) => v)))} cards: ` + C.furnOrder.filter(f => S.known(st, f)).map(f => { const h = S.hint(st, pad, f); return f + (S.hasFor(st, f) ? '' : '(x)') + (h.comes ? ' ♥' + h.comes : h.blocks.length ? ' ✕' + h.blocks[0] : h.helps.length ? ' ♡' + h.helps[0] : ''); }).join(', '); } });
}
console.log('3. first pad visit:'); for (const k in first) console.log('   seed ' + k + ' ' + first[k]);
// 4. toast pile-ups: events that each raise a toast (new item [+ "새 조합" 0.35 s later], first furniture, stash, wish, boss
//    condition) from human runs; count moments where more than 3 toasts would be alive at once (oldest is removed early)
//    and the share of toasts that are wish reactions.
{
  let drops = 0, total = 0, wish = 0, games = 0, worst = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const r = HM.runHuman(seed); games++;
    const ts = []; for (const l of r.log) { if (/^\s/.test(l)) continue; const [t, w] = l.split(' '); const life = w === 'item' ? 2.2 : w === 'stash' ? 2.4 : w === 'furn' ? 1.8 : w.startsWith('boss') ? 2.0 : w === 'wish' ? 1.8 : 0; if (!life) continue; ts.push([+t, life, w]); if (w === 'item' && r.log.length) ts.push([+t + 0.35, 2.2, 'combo']); if (w === 'wish') wish++; }
    ts.sort((a, b) => a[0] - b[0]); total += ts.length;
    const alive = [];
    for (const [t, life] of ts) { for (let i = alive.length - 1; i >= 0; i--) if (alive[i] <= t) alive.splice(i, 1); if (alive.length >= 3) { alive.sort((a, b) => a - b); alive.shift(); drops++; } alive.push(t + life); worst = Math.max(worst, alive.length); }
  }
  console.log(`4. toasts: ${(total / games).toFixed(1)}/game (wish ${(wish / games).toFixed(1)}), cut short by the 3-toast cap ${(drops / games).toFixed(1)}/game (log times are whole seconds, so this is approximate)`);
}
