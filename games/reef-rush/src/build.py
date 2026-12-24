from pathlib import Path
from base64 import b64encode
p=Path(__file__).resolve().parent
s=(p/'shell.html').read_text()
for path in ['../../_common/meta.js','sim.js','../art/sea.js','main.js']:
 s+='<script>\n'+(p/path).read_text()+'\n</script>\n'
(p/'index.html').write_text(s.replace('@@shot@@',b64encode((p/'cannon.mp3').read_bytes()).decode())+'</body></html>')
