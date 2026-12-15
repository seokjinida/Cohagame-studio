// 5th QA: robust.js output no longer carries ammo/shots; add them for playtime3.js.
// ammo from human.js output, winning shots = recorded solution length. Usage: node pt5adapt.js <robust.json> <human.json> <out.json>
const fs = require('fs'), [r, h, out] = process.argv.slice(2);
const R = JSON.parse(fs.readFileSync(r, 'utf8')), H = JSON.parse(fs.readFileSync(h, 'utf8'));
const SOL = JSON.parse(fs.readFileSync(require('path').resolve(__dirname, '../../src/test/solutions.json'), 'utf8'));
for (const L in R) { R[L].ammo = H[L].ammo; for (const k of ['direct', 'expert']) if (R[L][k]) R[L][k].shots = [SOL[L].length]; }
fs.writeFileSync(out, JSON.stringify(R));
