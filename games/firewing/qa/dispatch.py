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
 p.on('console',lambda e:print(e.text[:300]) if e.type in ('warning','error') else None)
 p.route('**/three.module.min.js',lambda route:route.fulfill(path=Path(os.getenv('LIBS','/tmp/browser/node_modules'))/'three/build/three.module.min.js',content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'}))
 def snap(n):p.screenshot(path='/tmp/wing'+n+'.jpg',quality=91);print(n,p.locator('body').inner_text()[:180],errors)
 def tap(id):p.locator('#'+id).tap()
 def bounds():
  assert p.evaluate("""()=>[...document.querySelectorAll('button,main')].filter(el=>el.getClientRects().length).every(el=>{let r=el.getBoundingClientRect();return r.left>=-.1&&r.top>=-.1&&r.right<=innerWidth+.1&&r.bottom<=innerHeight+.1})""")
 p.goto(game.as_uri());p.wait_for_selector('#load',state='hidden')
 p.evaluate("""()=>localStorage.setItem('koha-firewing-1',JSON.stringify({v:1,stars:[3,3,3,3,3],next:6,gold:225,sound:false}))""")
 p.reload();p.wait_for_selector('#load',state='hidden');tap('fleet')
 def select(n):p.locator('[data-plane="'+str(n)+'"]').tap()
 select(2);assert p.locator('#pick').is_disabled();select(1);snap('swift');tap('pick')
 p.reload();p.wait_for_selector('#load',state='hidden');assert '스위프트' in p.inner_text('#fleet')
 p.evaluate("""()=>localStorage.setItem('koha-firewing-1',JSON.stringify({v:1,next:9,gold:225,sound:false}))""")
 p.reload();p.wait_for_selector('#load',state='hidden');tap('fleet');select(2);snap('titan');bounds();tap('pick');snap('base')
 tap('map');bounds();p.locator('[data-n="6"]').tap();tap('call');snap('radio');bounds();tap('rain')
 p.wait_for_function("document.querySelector('#target').textContent.includes('4곳')")
 tap('pause');tap('again');tap('call');tap('boost');snap('turbo');assert p.locator('#call').is_disabled();assert not errors
 b.close()
