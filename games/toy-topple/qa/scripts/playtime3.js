// QA first-time playtime estimate (explicit novice model) from measured data.
// Usage: node playtime3.js <r0.json (±1.5° run, direct+expert)> <nov.json (±3°/±0.10 expert run)> <settle.json>
// Model (first full run, clear only, no star replays):
//  - L1–2: attempts with the direct-aim policy (measured success), shots = measured.
//  - L3–13: NAIVE failed attempts first (direct aim at robots, measured 0% from L3; all ammo used):
//      1 on levels with a tip, 2 on tipless chapter finals (4, 7, 10, 13).
//    Then IDEA attempts (knows the intended idea, hand error ±3° / ±0.10): success p = measured novice-expert rate,
//    expected idea attempts = 1/p; failed idea attempts use all ammo, the successful one the measured mean shots.
//  - Shot time = aim AIM s + watch: mid-attempt shot min(settle, 3.5) s, last shot of a failed attempt the full settle
//    (game waits for sleep or 6 s) + 2.0 s fail effect/panel delay; winning shot + 2.0 s slow-mo/clear effect.
//  - Each attempt + 1.3 s intro + 3 s result panel/buttons. First view of each level + READ s (tip, structure).
//  - Title 5 s + map/shop 30 s.
// QUICK variant: aim 4 s, read 2 s, naive attempts only on tipless finals (1), idea attempts use the ±1.5° expert rate.
const fs = require('fs');
const [r0, nov, settle] = process.argv.slice(2, 5).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
function est(quick) {
  const AIM = quick ? 4 : 5, READ = quick ? 2 : 4; let total = 35; const rows = [];
  for (let L = 1; L <= 13; L++) {
    const R = r0[L], ammo = R.ammo.reduce((a, x) => a + x[1], 0), S = settle[L];
    const sSol = S.sol, sDir = S.direct, watch = s => Math.min(s, 3.5);
    let t = READ, att = 0;
    const attempt = (nShots, settles, won) => { // fractional nShots: the extra fraction counts as a partial mid-attempt shot
      const k = Math.max(1, Math.floor(nShots)), fr = nShots - k; let x = 1.3 + 3;
      for (let i = 0; i < k; i++) { const s = settles[Math.min(i, settles.length - 1)]; x += AIM + (i < k - 1 ? watch(s) : s + 2.0); }
      return x + fr * (AIM + watch(settles[0])); };
    if (L <= 2) { const d = R.direct; const p = d.win / d.n, sh = mean(d.shots); const n = 1 / p; t += (n - 1) * attempt(ammo, [sDir], false) + attempt(sh, sSol, true); att = n; }
    else {
      const naive = quick ? ([4, 7, 10, 13].includes(L) ? 1 : 0) : ([4, 7, 10, 13].includes(L) ? 2 : 1);
      t += naive * attempt(ammo, [sDir], false);
      const E = quick ? R.expert : nov[L].expert; const p = E.win / E.n, sh = mean(E.shots);
      const n = 1 / p; t += (n - 1) * attempt(ammo, sSol, false) + attempt(sh, sSol, true);
      att = naive + n;
    }
    rows.push([L, +att.toFixed(2), Math.round(t)]); total += t;
  }
  return { rows, totalSec: Math.round(total), min: +(total / 60).toFixed(1) };
}
const a = est(false), b = est(true);
console.log('novice', JSON.stringify(a));
console.log('quick', JSON.stringify(b));
