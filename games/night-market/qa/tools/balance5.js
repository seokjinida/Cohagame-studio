// QA balance on seeds the builder did not use (default 1001-1240). Policies via human.js options; per-evening pass among
// runs that reached the evening, and with noFail (all six evenings played). Usage: node balance5.js [from] [n]
const T = require('path').resolve(__dirname, '../../src/test') + '/';
const HM = require(T + 'human.js'), S = HM.S, C = S.CFG;
const A = +(process.argv[2] || 1001), N = +(process.argv[3] || 240);
const seeds = Array.from({ length: N }, (_, i) => A + i);
const P = process.env.ONLY === 'smartpick' ? { 'smart picks (novice swaps)': { pick: 'smart' } } : { novice: {}, 'never pick (novice swaps)': { pick: 'skip' }, 'random picks': { pick: 'random' }, 'random swaps': { swap: 'random' }, 'no swaps': { swap: 'none' }, 'spin+cook only': { pick: 'skip', swap: 'none' }, 'smart both': { pick: 'smart', swap: 'smart' } };
const med = a => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2; };
for (const [k, o] of Object.entries(P)) {
  const rows = seeds.map(s => HM.runHuman(s, o));
  const reach = C.eve.map((_, i) => { const r = rows.filter(x => x.eveLog.some(e => e.eve === i)); return r.length ? Math.round(100 * r.filter(x => x.eveLog.find(e => e.eve === i).pass).length / r.length) + '%(' + r.length + ')' : '-'; }).join(' ');
  const nf = seeds.map(s => HM.runHuman(s, Object.assign({ noFail: true }, o)));
  const all = C.eve.map((_, i) => Math.round(100 * nf.filter(x => (x.eveLog.find(e => e.eve === i) || {}).pass).length / nf.length) + '%').join(' ');
  const r6 = rows.filter(r => r.eveLog.length >= 6);
  console.log(`${k.padEnd(26)} won ${rows.filter(r => r.won).length}/${N} med ${med(rows.map(r => r.min)).toFixed(2)} | reached: ${reach} | noFail: ${all} | pocha ${r6.filter(r => r.made.pocha).length}/${r6.length}`);
}
