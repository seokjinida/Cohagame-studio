from pathlib import Path
p=Path(__file__).resolve().parent
out=(p/'shell.html').read_text()
for name in ['../../_common/meta.js','sim.js','../art/world.js','../art/cars.js','../ui/fx.js','../ui/action.js','../ui/tuning.js']:
 out+='<script>\n'+(p/name).read_text()+'\n</script>\n'
out+='<script type="module">\n'+(p/'main.js').read_text()+'\n</script></body></html>'
(p/'index.html').write_text(out)
