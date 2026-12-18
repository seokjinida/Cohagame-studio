from pathlib import Path
d=Path(__file__).resolve().parent
src=(d/'shell.html').read_text()
for path in ['../../_common/meta.js','../art/scene.js','../ui/fx.js','../levels.js','physics.js','game.js']:
 src+='<script>\n'+(d/path).read_bytes().decode()+'\n</script>\n'
(d/'index.html').write_text(src+'</body></html>\n')
