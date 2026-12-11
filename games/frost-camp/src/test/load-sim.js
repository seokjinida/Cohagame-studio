// Loads the pure simulation (GameMeta + FCSim) from index.html into Node, no browser needed.
const fs = require('fs'), path = require('path'), vm = require('vm');
function html() { return fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8'); }
function grab(id) { const m = html().match(new RegExp('<script id="' + id + '">\\n?([\\s\\S]*?)</script>')); if (!m) throw new Error('block ' + id + ' not found'); return m[1]; }
function load() {
  const ctx = { console, Math, JSON, Object, Array, Error, setTimeout };
  ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(grab('gm-meta'), ctx); vm.runInContext(grab('fc-sim'), ctx);
  return ctx.FCSim;
}
module.exports = { load, grab };
