/* node build.js : joins parts/ into index.html (single file, no external requests) */
const fs = require('fs'), path = require('path'), R = f => fs.readFileSync(path.join(__dirname, 'parts', f), 'utf8');
let out = R('shell.html');
for (const f of ['three.iife.min.js', 'sim.js', 'look.js', 'audio.js', 'main.js']) out += `<script>\n${R(f)}\n</script>\n`;
fs.writeFileSync(path.join(__dirname, 'index.html'), out + '</body>\n</html>\n'); console.log('index.html', (out.length / 1024 | 0) + ' KB');
