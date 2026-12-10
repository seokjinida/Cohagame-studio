// QA fix check (f16e945) B-13: are scope Lv1 "!" marks accurate? For solution shots and random shots on every level,
// compare the number of "!" shown for that aim with the robots that actually woke within 3.5 s of the shot (first shot only).
// Usage: LIBS=... node scope4.js [randomPerLevel]
const { open } = require('./h.js');
const fs = require('fs');
const SOL = JSON.parse(fs.readFileSync(require('path').resolve(__dirname, '../../src/test/solutions.json'), 'utf8'));
const NR = +(process.argv[2] || 12);
(async () => { const { browser, page, errors } = await open();
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tot = { exact: 0, n: 0, falsePos: 0, missed: 0, markedShots: 0 };
  for (let L = 1; L <= 13; L++) {
    const shots = [SOL[L][0].slice(0, 2)]; for (let i = 0; i < NR; i++) shots.push([+(rnd() * 50 - 25).toFixed(2), +rnd().toFixed(3)]);
    const rows = [];
    for (const [y, p] of shots) {
      const r = await page.evaluate(([L, y, p, t]) => { __tt.save.upgrades.scope = 1; __tt.load(L); __tt.hold(true);
        const sv = __tt.scopeView(y, p); __tt.fire(y, p, t); const s = __tt.simulate(3.5);
        const woke = s.robots.filter(r => r.state !== 'sleep' || r.defeated).length; return { excl: sv.excl, woke }; }, [L, y, p, SOL[L][0][2]]);
      rows.push([r.excl, r.woke]); tot.n++; if (r.excl === r.woke) tot.exact++; if (r.excl > r.woke) tot.falsePos += r.excl - r.woke; if (r.woke > r.excl) tot.missed += r.woke - r.excl; if (r.excl) tot.markedShots++;
    }
    console.log('L' + L, JSON.stringify({ sol: rows[0], rand: rows.slice(1).map(x => x.join('/')).join(' ') }));
  }
  console.log('total', JSON.stringify(tot), 'errors', errors.length);
  await browser.close(); })();
