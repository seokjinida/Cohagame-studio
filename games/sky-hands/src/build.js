/* node build.js : joins everything into index.html (single file, no external requests). The art kit and the common meta module are read from their own folders, byte for byte. */
const fs = require('fs'), path = require('path'), R = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
let out = R('parts/shell.html');
for (const f of ['parts/three.iife.min.js', '../../_common/meta.js', '../art/skylook.js', 'parts/sim.js', 'parts/save.js', 'parts/look.js', 'parts/audio.js', 'parts/ui.js', 'parts/main.js']) out += `<script>\n${R(f)}\n</script>\n`;
fs.writeFileSync(path.join(__dirname, 'index.html'), out + '</body>\n</html>\n'); console.log('index.html', (Buffer.byteLength(out) / 1024 | 0) + ' KB');
