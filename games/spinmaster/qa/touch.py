from playwright.sync_api import sync_playwright
from pathlib import Path
import os
game=Path(__file__).resolve().parents[1]/'src/index.html'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 p.set_default_timeout(90000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda e:print(e.text[:300]) if e.type in ('warning','error') else None)
 p.route('**/three.module.min.js',lambda route:route.fulfill(path=Path(os.getenv('LIBS','/tmp/browser/node_modules'))/'three/build/three.module.min.js',content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'}))
 def snap(n):p.screenshot(path='/tmp/master'+n+'.jpg',quality=91);print(n,p.locator('body').inner_text()[:180],errors)
 def tap(id):p.locator('#'+id).tap()
 def bounds():
  assert p.evaluate("""()=>[...document.querySelectorAll('button,main')].filter(el=>el.getClientRects().length).every(el=>{let r=el.getBoundingClientRect();return r.left>=-.1&&r.top>=-.1&&r.right<=innerWidth+.1&&r.bottom<=innerHeight+.1})""")
 p.goto(game.as_uri());p.wait_for_selector('#train')
 assert p.evaluate("!!document.getElementById('world').getContext('webgl2')")
 snap('battle');bounds()
 p.touchscreen.tap(180,290)
 p.locator('[data-k="0"]').tap()
 assert 'Lv.2' in p.locator('#tools').inner_text()
 tap('gear');snap('gear');bounds();tap('skin');tap('done')
 tap('menu')
 p.add_init_script("""(()=>{const d=JSON.parse(localStorage.getItem('koha-spinmaster-1'));Object.assign(d,{record:45,stage:46,stamp:Date.now()-3600000,gold:4500,levels:[48,48,15],bag:Array.from({length:5},()=>[0,0,3,0,0,0]),book:[2,2,2,2,2]});localStorage.setItem('koha-spinmaster-1',JSON.stringify(d))})()""")
 p.reload();p.wait_for_selector('#back');assert '방치 보상' in p.inner_text('#box');snap('away');tap('back')
 tap('gear');tap('merge');snap('myth');bounds();tap('done')
 tap('skill');p.locator('[data-s="0"]').tap();p.locator('[data-s="1"]').tap();snap('skills');tap('back')
 tap('challenge');tap('raid');snap('raid');tap('menu')
 for w,h in [(320,568),(412,910),(844,390),(390,844)]:
  p.set_viewport_size(dict(width=w,height=h))
  p.wait_for_function('''()=>{const b=document.querySelector("main").getBoundingClientRect();return Math.abs(b.width-Math.min(innerWidth,innerHeight*360/700))<1}''')
  bounds()
 assert not errors,errors
 b.close()
