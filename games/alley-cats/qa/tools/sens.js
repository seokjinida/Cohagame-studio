// Sensitivity of the novice model to information the game no longer shows (QA, re-verify 2).
// human.js still reads S.hint().helps (the old "♡ closer" badge) at every pad visit, but the game stopped drawing ♡ badges
// (1b393aa); a player can only infer it from the new trait chips on cards + the wish bubble. Wrapping S.hint (the bot's copy
// only; the sim's own goal/whoComes call the inner function) lets us see how much that perfect inference is worth.
// Usage: node games/alley-cats/qa/tools/sens.js [mode=none|half] [batches]
const H = require('path').resolve(__dirname, '../../src/test') + '/';
const HM = require(H + 'human.js'), S = HM.S;
const mode = process.argv[2] || 'none';
const spec = (process.argv[3] || '1-20,21-40,41-60,61-80,81-100,101-120').split(',').map(s => s.split('-').map(Number));
const hint0 = S.hint; let r = 12345; const rnd = () => (r = (r * 1103515245 + 12345) % 2147483648) / 2147483648;
S.hint = (st, pad, f) => { const h = hint0(st, pad, f); if (mode === 'none' || (mode === 'half' && rnd() < 0.5)) h.helps = []; return h; };
for (const [a, b] of spec) {
  const rows = []; for (let s = a; s <= b; s++) rows.push(HM.runHuman(s));
  const m = rows.map(x => x.min).sort((x, y) => x - y), n = m.length, med = n % 2 ? m[n >> 1] : (m[n / 2 - 1] + m[n / 2]) / 2;
  console.log(`${mode} seeds ${a}-${b}: median ${med.toFixed(2)} (${m[0]}-${m[n - 1]}), done ${rows.filter(x => x.done).length}/${n}, first cat<=60 ${rows.filter(x => x.firstCat <= 60).length}/${n}`);
}
