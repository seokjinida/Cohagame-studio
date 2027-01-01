/* opens the built page with real touch through CDP. open(query, {w,h,dpr,init}). Served from this computer over http: with file:// the test browser sometimes loses the whole localStorage on reload */
const path = require('path'); let pw; for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) try { pw = require(p); break; } catch (e) {}
module.exports = async (query = '?test=1', o = {}) => {
  const srv = require('http').createServer((q, a) => { a.setHeader('content-type', 'text/html; charset=utf-8'); q.url.startsWith('/?') || q.url === '/' ? a.end(require('fs').readFileSync(path.join(__dirname, '../index.html'))) : (a.statusCode = 204, a.end()); }); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const home = `http://127.0.0.1:${srv.address().port}/`;
  const b = await pw.chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: o.dpr || 1, hasTouch: true, isMobile: true }); if (o.init) await ctx.addInitScript(o.init); const p = await ctx.newPage(), bad = [];
  p.on('pageerror', e => bad.push(String(e.stack || e).slice(0, 600))); p.on('console', m => m.type() === 'error' && bad.push(m.text())); p.on('request', r => !/^(data|blob):/.test(r.url()) && !(r.url().startsWith(home + '?') || r.url() === home + 'favicon.ico') && bad.push('request ' + r.url()));
  const url = home + query; await p.goto(url); const cdp = await ctx.newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] }); let on = false;
  b.on('disconnected', () => { srv.close(); srv.closeAllConnections && srv.closeAllConnections(); });
  const T = { b, p, bad, url, ctx, down: (x, y) => { on = true; return touch('touchStart', x, y); }, move: (x, y) => touch('touchMove', x, y), up: () => { if (on) { on = false; return touch('touchEnd'); } }, wait: ms => new Promise(r => setTimeout(r, ms)),
    async tap(sel) { const r = typeof sel === 'string' ? await p.locator(sel).first().boundingBox() : sel; if (!r) throw new Error('no ' + sel); await T.down(r.x + r.width / 2, r.y + r.height / 2); await T.wait(40); await T.up(); await T.wait(60); }, shot: f => p.screenshot({ path: path.join(process.env.SHOTS || path.join(__dirname, 'shots'), f), type: 'jpeg', quality: 82 }) };
  return T;
};
