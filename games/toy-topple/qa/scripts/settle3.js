// QA playtime input: seconds from a shot until everything is still (all dynamic bodies asleep, no live ball), cap 6 s,
// for the recorded solution shots and for one direct-aim (robot) shot per level. Logic time via __tt.simulate (= game time).
// Usage: LIBS=... node settle3.js <out.json>
const { open } = require('./h.js');
const fs = require('fs');
const SOL = JSON.parse(fs.readFileSync(require('path').resolve(__dirname, '../../src/test/solutions.json'), 'utf8'));
(async () => {
  const { browser, page } = await open(); page.setDefaultTimeout(0);
  const out = await page.evaluate((SOL) => {
    const T = __tt, r = {};
    const still = () => { const s = T.state(); return s.sleeping === s.dyn && T.balls().length === 0; };
    const settle = () => { let t = 0; T.simulate(0.3); t = 0.3; while (t < 6 && !still() && !T.state().won) { T.simulate(0.1); t += 0.1; } return +t.toFixed(1); };
    for (let L = 1; L <= 13; L++) {
      T.load(L); T.hold(true); const sol = [];
      for (const s of SOL[L]) { T.fire(s[0], s[1], s[2]); sol.push(settle()); if (T.state().won) break; }
      T.load(L); T.hold(true); const rb = T.state().robots[0].p, m = T.muzzle();
      const yaw = Math.atan2(rb[0] - m.x, m.z - rb[2]) * 180 / Math.PI; T.fire(yaw, 0.4); const direct = settle();
      r[L] = { sol, direct };
    }
    return r;
  }, SOL);
  fs.writeFileSync(process.argv[2] || '/tmp/claude-0/s/179477471352/scratchpad/qa3/settle.json', JSON.stringify(out));
  console.log(JSON.stringify(out));
  await browser.close();
})();
