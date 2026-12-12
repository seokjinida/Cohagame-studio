// Loads the pure simulation (GameMeta + MDSim) from index.html into Node, no browser needed.
const fs = require('fs'), path = require('path'), vm = require('vm');
function html() { return fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8'); }
function grab(id) { const m = html().match(new RegExp('<script id="' + id + '">\\n?([\\s\\S]*?)</script>')); if (!m) throw new Error('block ' + id + ' not found'); return m[1]; }
function load() {
  const ctx = { console, Math, JSON, Object, Array, Error, Map, Set, Uint8Array, Int8Array, Int16Array, Int32Array, Float32Array };
  ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(grab('gm-meta'), ctx); vm.runInContext(grab('md-sim'), ctx);
  return ctx.MDSim;
}
module.exports = { load, grab };
