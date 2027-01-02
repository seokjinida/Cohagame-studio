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
 def snap(n):p.screenshot(path='/tmp/forge'+n+'.jpg',quality=91);print(n,p.locator('body').inner_text()[:180],errors)
 def tap(id):p.locator('#'+id).tap()
 def bounds():
  assert p.evaluate("""()=>[...document.querySelectorAll('button,main')].filter(el=>el.getClientRects().length).every(el=>{let r=el.getBoundingClientRect();return r.left>=-.1&&r.top>=-.1&&r.right<=innerWidth+.1&&r.bottom<=innerHeight+.1})""")
 p.add_init_script("""let timer=0;window.requestAnimationFrame=f=>{window.renderStep=()=>f(timer+=60)}""")
 p.add_init_script("""const z=Number(sessionStorage.getItem('zone'));if(z)localStorage.setItem('koha-spinforge',JSON.stringify({v:1,zone:z,atk:z*2,cap:2,worker:1,stamp:Date.now()}))""")
 p.goto(game.as_uri());p.wait_for_function('!!window.renderStep',polling=100)
 p.evaluate("renderStep()");snap('base')
 for z,tag in [(1,'forest'),(2,'canyon'),(3,'mine')]:
  p.evaluate("z=>sessionStorage.setItem('zone',z)",z)
  p.reload();p.wait_for_function('!!window.renderStep',polling=100)
  p.evaluate("""zone=>{renderStep();if(zone>1)document.querySelector('#home').click();window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp'}));for(let i=0;i<13;i++)renderStep()}""",z)
  snap(tag)
  assert ['비취숲','황혼 협곡','별빛 광산'][z-1] in p.inner_text('#loc')
 assert not errors,errors
 b.close()
