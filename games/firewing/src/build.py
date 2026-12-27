from pathlib import Path
from base64 import b64encode
p=Path(__file__).resolve().parent
s=(p/'shell.html').read_text()
for f in ['../../_common/meta.js','sim.js','../art/terrain.js','../art/chopper.js','../art/flight.js','main.js']:
 s+='<script>\n'+(p/f).read_text()+'\n</script>\n'
(p/'index.html').write_text(s.replace('@@sound@@',b64encode((p/'rotor.mp3').read_bytes()).decode())+'</body></html>')
