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
 def snap(n):p.screenshot(path='/tmp/eat'+n+'.jpg',quality=91);print(n,p.locator('body').inner_text()[:180],errors)
 def tap(id):p.locator('#'+id).tap()
 def bounds():
  assert p.evaluate("""()=>[...document.querySelectorAll('button,main')].filter(el=>el.getClientRects().length).every(el=>{let r=el.getBoundingClientRect();return r.left>=-.1&&r.top>=-.1&&r.right<=innerWidth+.1&&r.bottom<=innerHeight+.1})""")
 p.goto(game.as_uri());p.wait_for_selector('#start');snap('home');bounds()
 assert p.evaluate("!!document.getElementById('world').getContext('webgl2')")
 tap('start');snap('begin')
 s=p.context.new_cdp_session(p)
 def touch(kind,y=0):
  s.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[dict(x=150,y=y,id=0)] if kind!='End' else []))
 touch('Start',625);touch('Move',515)
 p.wait_for_function("document.querySelector('#score').textContent.includes('격파 1')")
 touch('End');snap('hunt');tap('boost')
 p.wait_for_function("document.querySelector('#energy').textContent!=='100%'")
 tap('pause');bounds();tap('back');tap('shop');snap('shop');bounds();tap('back');tap('map');bounds()
 for w,h in [(320,568),(412,910),(844,390),(390,844)]:
  p.set_viewport_size(dict(width=w,height=h))
  p.wait_for_function('''()=>{const b=document.querySelector("main").getBoundingClientRect();return Math.abs(b.width-Math.min(innerWidth,innerHeight*360/660))<1&&Math.abs(b.left*2+b.width-innerWidth)<1&&Math.abs(b.top*2+b.height-innerHeight)<1}''')
  bounds()
 assert not errors,errors
 b.close()
