/* opens the built page at 390x844 with real touch through CDP */
const path = require('path'); let pw; for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) try { pw = require(p); break; } catch (e) {}
module.exports = async (query = '', dpr = 1) => {
  const b = await pw.chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true }), p = await ctx.newPage(), bad = [];
  p.on('pageerror', e => bad.push('' + e)); p.on('console', m => m.type() === 'error' && bad.push(m.text())); p.on('request', r => !r.url().startsWith('file:') && !r.url().startsWith('data:') && !r.url().startsWith('blob:') && bad.push('request ' + r.url()));
  await p.goto('file://' + path.join(__dirname, '../index.html') + query); await p.evaluate(() => T.pause());
  const cdp = await ctx.newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  let on = false;
  return { b, p, bad, down: (x, y) => { on = true; return touch('touchStart', x, y); }, move: (x, y) => touch('touchMove', x, y), up: () => { if (on) { on = false; return touch('touchEnd'); } } };
};
