from pathlib import Path
p=Path(__file__).resolve().parent
s=(p/'shell.html').read_text()
for f in ['../../_common/meta.js','sim.js','progress.js','../art/arena.js','../art/top.js','../art/flight.js','main.js']:
 s+='<script>\n'+(p/f).read_text()+'\n</script>\n'
(p/'index.html').write_text(s+'</body></html>')
