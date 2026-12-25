/* node build.js : joins parts/ into index.html (single file, no external requests) */
const fs = require('fs'), path = require('path'), R = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let out = R('parts/shell.html');
for (const [id, f] of [['gm-meta', '../../_common/meta.js'], ['three', 'parts/three.iife.min.js'], ['sim', 'parts/sim.js'], ['look', 'parts/look.js'], ['spots', 'parts/spots.js'], ['game', 'parts/game.js'], ['audio', 'parts/audio.js'], ['main', 'parts/main.js']])
  out += `<script id="${id}">\n${R(f)}\n</script>\n`;
fs.writeFileSync(path.join(__dirname, 'index.html'), out + '</body>\n</html>\n');
console.log('index.html', (out.length / 1024 | 0) + ' KB');
