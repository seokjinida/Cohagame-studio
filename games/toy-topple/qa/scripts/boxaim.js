// QA: "aim at the red fire box" policy for L12, L13, L15 (obvious weak point), uniform jitter yaw ±1.5°, power ±0.05.
const { open } = require('./h.js');
(async () => {
  const { browser, page } = await open({ instrument: true }); page.setDefaultTimeout(0);
  const r = await page.evaluate(() => {
    const T = __tt, out = {};
    let seed = 99; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const tot = () => Object.values(T.state().ammo).reduce((a, b) => a + b, 0);
    function aimAt(p) { const m = T.muzzle(); const yaw = Math.atan2(p.x - m.x, m.z - p.z) * 180 / Math.PI; let best = null;
      for (let q = 0; q <= 1.0001; q += 0.02) { const pv = T.preview(yaw, q); if (!pv.hit) continue; const d = Math.hypot(pv.hit.x - p.x, pv.hit.y - p.y, pv.hit.z - p.z); if (!best || d < best.d) best = { d, q }; }
      return best ? [yaw, best.q] : null; }
    for (const L of [12, 13]) {
      let win = 0, w1 = 0, n = 60;
      for (let k = 0; k < n; k++) {
        T.load(L); T.hold(true); let st = T.state();
        while (!st.won && tot() > 0) {
          const boxes = globalThis.__qaWorld.bodies.filter(b => b.ud && b.ud.kind === 'block' && b.ud.m === 'fire' && !b.ud.dead);
          let tgt = boxes.sort((a, b) => Math.abs(a.position.x) - Math.abs(b.position.x))[0];
          let a = tgt ? aimAt(tgt.position) : null; if (!a) a = [0, 0.3];
          T.fire(a[0] + (rnd() * 2 - 1) * 1.5, Math.min(1, Math.max(0, a[1] + (rnd() * 2 - 1) * 0.05))); st = T.simulate(tot() === 0 ? 11 : 7);
        }
        if (st.won) { win++; if (st.shots === 1) w1++; }
      }
      out[L] = { n, win, oneShot: w1 };
    }
    return out;
  });
  console.log(JSON.stringify(r)); await browser.close();
})();
