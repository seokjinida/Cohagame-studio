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
 # Replay the QA controller against the actual simulator, render checkpoints.
 p.add_init_script("""let clock=0; window.requestAnimationFrame=f=>window.frameStep=()=>f(clock+=50)""")
 p.goto(game.as_uri());p.wait_for_function('!!window.frameStep',polling=100)
 p.evaluate("""()=>{
 const create=newEat;newEat=(...args)=>window.match=create(...args)
 document.querySelector('#start').click()
 window.frameStep()
 }""")
 logic=(game.parents[1]/'qa/sim.cjs').read_text()
 bot=logic[logic.index('  const live='):logic.index('  assert(r.energy')]
 p.evaluate("""()=>{ const r=window.match,h=r.hero,d=b=>Math.hypot(h.x-b.x,h.z-b.z);let solo=0
 window.advance=()=>{"""+bot+"""}
 while(!r.boss&&r.phase==='run'){advance();r.events.length=0}
 if(!r.boss) throw Error('boss not reached')
 while(r.phase==='run'&&Math.hypot(r.hero.x-r.boss.x,r.hero.z-r.boss.z)>7){advance();r.events.length=0}
 window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp'}));frameStep();window.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowUp'}))
 }""")
 snap('boss')
 p.evaluate("""()=>{const r=window.match;while(r.phase==='run'){advance();r.events.length=0}
 if(r.phase!=='win')throw Error('loss')
 for(let i=0;i<22;i++)frameStep()}""")
 snap('clear')
 assert p.evaluate("JSON.parse(localStorage.getItem('koha-spineater')).next===2")
 assert not errors,errors
 b.close()
