from playwright.sync_api import sync_playwright
from pathlib import Path
import os
game=Path(__file__).resolve().parents[1]/'src/index.html'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 p.set_default_timeout(30000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda e:print(e.text[:300]) if e.type=='error' else None)
 p.route('**/three.module.min.js',lambda route:route.fulfill(path=Path(os.getenv('LIBS','/tmp/browser/node_modules'))/'three/build/three.module.min.js',content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'}))
 def snap(n):p.screenshot(path='/tmp/tide'+n+'.jpg',quality=91);print(n,p.locator('body').inner_text()[:180],errors)
 def tap(id):p.locator('#'+id).tap()
 def bounds():
  assert p.evaluate("""()=>[...document.querySelectorAll('button,main')].filter(el=>el.getClientRects().length).every(el=>{let r=el.getBoundingClientRect();return r.left>=-.1&&r.top>=-.1&&r.right<=innerWidth+.1&&r.bottom<=innerHeight+.1})""")
 p.goto(game.as_uri());p.wait_for_selector('#boot',state='hidden');snap('home');bounds()
 tap('shop');snap('shop');bounds();tap('back');tap('map');bounds();tap('back');tap('start');snap('aim')
 p.touchscreen.tap(195,360);p.wait_for_timeout(700);snap('hit')
 p.wait_for_function("document.querySelector('#objective').textContent.includes('2/6')")
 p.wait_for_function("!document.querySelector('#tip').textContent.includes('포격 중')");tap('pause');bounds();tap('resume')
 for w,h in [(320,568),(412,910),(844,390),(390,844)]:
  p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(200);bounds()
 snap('after');assert not errors
 b.close()
