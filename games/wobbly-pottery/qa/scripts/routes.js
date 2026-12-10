// Spill rate per full carry for QA's own drivers on three real routes. Supply is topped up and the stall is emptied
// (instant customers) so only driving is measured. Usage: node routes.js [minutes] [seeds]
const { S, C, routeTest } = require('./drivers');
const MIN = +process.argv[2] || 20, SEEDS = +process.argv[3] || 4;
const sellAll = st => st.lanes.forEach((l, i) => { if (l.display > 10) { l.cash += l.display * C.items[C.stall.lanes[i].item].value; l.display = 0; } });
const feedKiln = st => { while (st.kiln.inQ.length < 12) st.kiln.inQ.push('rawBowl'); sellAll(st); };
const feedGlaze = st => { while (st.glaze.inQ.length < 6) st.glaze.inQ.push('bisque'); sellAll(st); };
const feedPot = st => { st.wheels.potWheel.stock = Math.max(st.wheels.potWheel.stock, 0); sellAll(st); };
const lane = i => ({ zone: [C.stall.lanes[i].x, C.stall.dropZ] });
const R = {
  'pot  rack4  rope0 (first minute)': { preset: 'bench', upg: { rack: 0, rope: 0, shoes: 0 }, src: { zone: C.wheels.potWheel.zone }, dst: lane(0), feed: feedPot },
  'pot  rack6  rope0 (early game)':   { preset: 'bench', upg: { rack: 1, rope: 0, shoes: 0 }, src: { zone: C.wheels.potWheel.zone }, dst: lane(0), feed: feedPot },
  'bowl rack6  rope0':                { preset: 'all', upg: { rack: 1, rope: 0, shoes: 0 }, src: { zone: C.kiln.outZone }, dst: lane(1), feed: feedKiln },
  'bowl rack8  rope1 shoes1':         { preset: 'all', upg: { rack: 2, rope: 1, shoes: 1 }, src: { zone: C.kiln.outZone }, dst: lane(1), feed: feedKiln },
  'bowl rack10 rope2':                { preset: 'all', upg: { rack: 3, rope: 2, shoes: 0 }, src: { zone: C.kiln.outZone }, dst: lane(1), feed: feedKiln },
  'jar  rack10 rope2':                { preset: 'all', upg: { rack: 3, rope: 2, shoes: 0 }, src: { zone: C.glaze.outZone }, dst: lane(2), feed: feedGlaze },
  'jar  rack12 rope3 shoes2':         { preset: 'all', upg: { rack: 4, rope: 3, shoes: 2 }, src: { zone: C.glaze.outZone }, dst: lane(2), feed: feedGlaze },
};
const styles = (process.argv[4] || 'careless,beeline,careful,novice,slow,low2').split(',');
const out = {};
for (const [name, cfg] of Object.entries(R)) {
  const row = {};
  for (const s of styles) {
    let full = 0, spf = 0, earned = 0, leg = 0, reasons = {};
    for (let k = 1; k <= SEEDS; k++) { const r = routeTest(Object.assign({ style: s, seed: k, minutes: MIN }, cfg)); full += r.full; spf += r.spillRateFull * r.full; earned += r.earnedPerMin; leg += r.legSec; for (const q in r.reasons) reasons[q] = (reasons[q] || 0) + r.reasons[q]; }
    row[s] = { spill: +(spf / Math.max(1, full)).toFixed(3), full, perMin: Math.round(earned / SEEDS), leg: +(leg / SEEDS).toFixed(2), reasons };
  }
  out[name] = row;
  console.log(name.padEnd(36) + styles.map(s => `${s}:${(row[s].spill * 100).toFixed(1)}% (${row[s].full}c, ${row[s].perMin}/m, ${row[s].leg}s)`).join('  '));
}
require('fs').writeFileSync(process.argv[5] || '/dev/null', JSON.stringify(out, null, 1));
