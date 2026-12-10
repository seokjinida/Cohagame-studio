// Loads the pure simulation (GameMeta + LDSim) from index.html into Node, no browser needed.
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = path.resolve(__dirname, '..', 'index.html');
function block(html, id) { const m = html.match(new RegExp('<script id="' + id + '">\\n([\\s\\S]*?)</script>')); if (!m) throw new Error('block ' + id + ' not found'); return m[1]; }
function load() {
  const html = fs.readFileSync(SRC, 'utf8');
  const ctx = { console, Math, JSON, Object, Array, Error, Set, Map, Float32Array, Int32Array, Infinity, isFinite, setTimeout };
  ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(block(html, 'gm-meta'), ctx); vm.runInContext(block(html, 'ld-sim'), ctx);
  return ctx.LDSim;
}
module.exports = { load, block, SRC };
