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
 def snap(n):p.screenshot(path='/tmp/v2ring'+n+'.jpg',quality=91);print(n,p.locator('body').inner_text()[:180],errors)
 def tap(id):p.locator('#'+id).tap()
 def bounds():
  assert p.evaluate("""()=>[...document.querySelectorAll('button,main')].filter(el=>el.getClientRects().length).every(el=>{let r=el.getBoundingClientRect();return r.left>=-.1&&r.top>=-.1&&r.right<=innerWidth+.1&&r.bottom<=innerHeight+.1})""")
 p.goto(game.as_uri());p.wait_for_selector('#start')
 assert p.evaluate("!!document.getElementById('world').getContext('webgl2')")
 snap('home');tap('start')
 s=p.context.new_cdp_session(p)
 def touch(kind,y=0):
  s.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[dict(x=195,y=y,id=0)] if kind!='End' else []))
 touch('Start',620);touch('Move',510);touch('End')
 p.wait_for_function("document.querySelector('#status').innerText.includes('1 / 1')")
 snap('break');p.wait_for_selector('#next');snap('win');tap('dock');bounds();snap('shop')
 p.locator('[data-k=power]').tap();tap('custom');p.locator('[data-part="1"]').tap();snap('parts');bounds();tap('equip')
 p.reload();p.wait_for_selector('#start')
 assert p.evaluate("JSON.parse(localStorage.getItem('koha-ringrush')).blade===1")
 p.evaluate("""()=>localStorage.setItem('koha-ringrush',JSON.stringify({v:1,next:11,mod:2,power:2,grip:1,gold:100,sound:false}))""")
 p.reload();p.wait_for_selector('#start');tap('cup');snap('cup');tap('enter');snap('fight');bounds();tap('pause');tap('back')
 tap('shop');tap('custom');p.locator('[data-tab="2"]').tap();p.locator('[data-part="2"]').tap();tap('equip')
 assert p.evaluate("JSON.parse(localStorage.getItem('koha-ringrush')).tip===2")
 assert not errors,errors
 b.close()
