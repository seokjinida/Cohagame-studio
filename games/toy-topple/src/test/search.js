// Brute-force shot search per level using the debug hook (window.__tt).
// Greedy, shot by shot: scan a yaw/power grid for every ammo type, smooth the score
// over neighbouring cells (prefer robust aims, physics is chaotic), keep the best.
// Grid is on integer-px drags: yaw step 1° (4px), power step 1/30 (5px).
// Usage: LIBS=... node test/search.js [levels e.g. 1,2,3] → prints one JSON line per level.
const { open } = require('./harness');
(async () => {
  const levels = (process.argv[2] || '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15').split(',').map(Number);
  const { browser, page, errors } = await open();
  page.setDefaultTimeout(0);
  for (const L of levels) {
    const res = await page.evaluate((L) => {
      const T = window.__tt;
      T.save.upgrades.scope = T.save.upgrades.powder = T.save.upgrades.spare = 0;
      const lv = T.LEVELS[L - 1];
      const types = [...new Set(lv.ammo.map(a => a[0]))];
      const yaws = []; for (let y = -24; y <= 24; y += 1) yaws.push(y);
      const pows = []; for (let k = 0; k <= 30; k++) pows.push(+(k / 30).toFixed(4));
      function run(seq) {
        T.load(L); T.hold(true);
        let st;
        for (let i = 0; i < seq.length; i++) {
          const s = seq[i];
          if (!T.fire(s[0], s[1], s[2])) return null;
          st = T.simulate(i === seq.length - 1 ? 9 : 7);
          if (st.won) break;
        }
        st = T.state();
        return { won: st.won, def: st.robots.filter(r => r.defeated).length, broken: st.blocks - st.blocksAlive };
      }
      const seq = [];
      for (let k = 0; k < lv.s[0]; k++) {
        let best = null;
        for (const t of types) {
          const used = seq.filter(s => s[2] === t).length;
          if (used >= lv.ammo.find(a => a[0] === t)[1]) continue;
          const grid = yaws.map(y => pows.map(p => { const r = run([...seq, [y, p, t]]); return r ? (r.won ? 100 : 0) + r.def * 10 + r.broken * 0.1 : -1; }));
          for (let i = 0; i < yaws.length; i++) for (let j = 0; j < pows.length; j++) {
            let sm = 0, n = 0;
            for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) { const g = grid[i + di] && grid[i + di][j + dj]; if (g !== undefined) { sm += g; n++; } }
            const score = grid[i][j] + 2 * sm / n;
            if (!best || score > best.score) best = { score, raw: grid[i][j], shot: [yaws[i], pows[j], t] };
          }
        }
        if (!best) break;
        seq.push(best.shot);
        if (best.raw >= 100) return { level: L, won: true, seq, shots: seq.length, s3: lv.s[0] };
      }
      return { level: L, won: false, seq, s3: lv.s[0], last: run(seq) };
    }, L);
    console.log(JSON.stringify(res));
  }
  if (errors.length) console.log('errors', errors.slice(0, 5));
  await browser.close();
})();
