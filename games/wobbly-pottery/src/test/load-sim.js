// Loads the pure simulation (GameMeta + WPSim) from index.html into Node, no browser needed.
const fs = require('fs'), path = require('path'), vm = require('vm');
function load() {
  const html = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');
  const grab = id => { const m = html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>')); if (!m) throw new Error('block ' + id + ' not found'); return m[1]; };
  const ctx = { console, Math, JSON, Object, Array, Error, setTimeout };
  ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(grab('gm-meta'), ctx); vm.runInContext(grab('wp-sim'), ctx);
  return ctx.WPSim;
}
module.exports = { load };
