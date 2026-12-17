from pathlib import Path
src=Path(__file__).resolve().parents[1]
target=src/'index.html'
html=target.read_text()
for key, path in [('art','../art/scene.js'),('physics','test/physics.js'),('meta','../../_common/meta.js')]:
    i=html.index(f'<script id="{key}">')+len(f'<script id="{key}">')
    html=html[:i]+'\n'+(src/path).read_bytes().decode('utf8')+'\n'+html[html.index('</script>',i):]
target.write_text(html)
