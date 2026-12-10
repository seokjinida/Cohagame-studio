// B-03 re-check: spill rate per full carry with and without straw shoes, QA drivers, supply topped up. Usage: node shoes.js [min=10] [seeds=4]
const { S, C, routeTest } = require('./drivers');
const MIN = +process.argv[2] || 10, SEEDS = +process.argv[3] || 4;
const sellAll = st => st.lanes.forEach((l, i) => { if (l.display > 10) { l.cash += l.display * C.items[C.stall.lanes[i].item].value; l.display = 0; } });
const feedKiln = st => { while (st.kiln.inQ.length < 12) st.kiln.inQ.push('rawBowl'); sellAll(st); };
const lane = i => ({ zone: [C.stall.lanes[i].x, C.stall.dropZ] });
const routes = {
  'pot rack6 rope0': { preset: 'bench', upg: { rack: 1, rope: 0 }, src: { zone: C.wheels.potWheel.zone }, dst: lane(0), feed: sellAll },
  'bowl rack9 rope1': { preset: 'all', upg: { rack: 2, rope: 1 }, src: { zone: C.kiln.outZone }, dst: lane(1), feed: feedKiln },
};
for (const [nm, cfg] of Object.entries(routes)) for (const shoes of [0, 1, 3]) {
  const row = [];
  for (const sty of ['careless', 'novice', 'careful']) { let full = 0, spf = 0, leg = 0;
    for (let k = 1; k <= SEEDS; k++) { const r = routeTest(Object.assign({ style: sty, seed: k, minutes: MIN }, cfg, { upg: Object.assign({}, cfg.upg, { shoes }) })); full += r.full; spf += r.spillRateFull * r.full; leg += r.legSec; }
    row.push(`${sty} ${(spf / Math.max(1, full) * 100).toFixed(0)}% (${full}c, leg ${(leg / SEEDS).toFixed(2)}s)`); }
  console.log(`${nm} shoes${shoes}:`.padEnd(26), row.join('  '));
}
