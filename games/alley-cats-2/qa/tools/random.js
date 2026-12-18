// QA: how far does the random bot get, and which cats/types does it miss? Usage: node games/alley-cats-2/qa/tools/random.js [seeds=10]
const H = require('path').resolve(__dirname, '../../src/test') + '/';
const { S } = require(H + 'human.js'); const C = S.CFG;
const N = +(process.argv[2] || 10), at = [180, 300, 600, 1200], miss = {}, res = { random: {}, smart: {} };
for (const prof of ['random', 'smart']) for (let seed = 1; seed <= N; seed++) {
  const got = {}; let done = null;
  S.runBot(prof, seed, 1200, st => { for (const t of at) if (got[t] == null && st.t >= t) got[t] = S.housed(st); if (st.complete && done == null) done = st.t; });
  for (const t of at) (res[prof][t] = res[prof][t] || []).push(got[t] == null ? 14 : got[t]);
  (res[prof].done = res[prof].done || []).push(done == null ? '-' : Math.round(done));
  if (prof === 'random') { const st = S.runBot('random', seed, 600); for (const id of C.catOrder) if (!['home', 'guide', 'back'].includes(st.cats[id].st)) miss[id] = (miss[id] || 0) + 1; }
}
const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
for (const p in res) console.log(p, at.map(t => `${t}s: median ${med(res[p][t])} cats`).join(', '), 'done at', res[p].done.join(','));
console.log('random bot: cats not housed at 600 s (count over seeds):', JSON.stringify(miss));
console.log('cat order / wants:', C.catOrder.map(id => id + ':' + Object.keys(C.cats[id].want || {}).join('+')).join(' '));
// human novice for comparison (same seeds)
{ const HM = require(H + 'human.js'); const c = { 180: [], 300: [], 600: [] };
  for (let seed = 1; seed <= N; seed++) { const r = HM.runHuman(seed); const ts = r.log.filter(l => / cat /.test(' ' + l.split(' ').slice(1).join(' ') + ' ') && l.split(' ')[1] === 'cat').map(l => +l.split(' ')[0] + 8); for (const t in c) c[t].push(ts.filter(x => x <= +t).length); }
  console.log('human novice', Object.keys(c).map(t => `${t}s: median ${med(c[t])} cats`).join(', ')); }
