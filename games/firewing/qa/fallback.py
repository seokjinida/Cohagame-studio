from playwright.sync_api import sync_playwright
from pathlib import Path
import os
game=Path(__file__).resolve().parents[1]/'src/index.html'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--disable-gpu'])
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 p.set_default_timeout(30000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda e:print(e.text[:300]) if e.type in ('warning','error') else None)
 p.route('**/three.module.min.js',lambda route:route.abort())
 def snap(n):p.screenshot(path='/tmp/wing'+n+'.jpg',quality=91);print(n,p.locator('body').inner_text()[:180],errors)
 def tap(id):p.locator('#'+id).tap()
 def bounds():
  assert p.evaluate("""()=>[...document.querySelectorAll('button,main')].filter(el=>el.getClientRects().length).every(el=>{let r=el.getBoundingClientRect();return r.left>=-.1&&r.top>=-.1&&r.right<=innerWidth+.1&&r.bottom<=innerHeight+.1})""")
 p.goto(game.as_uri());p.wait_for_selector('#load',state='hidden')
 tap('start')
 def move(keys,ms):
  for k in keys:p.keyboard.down(k)
  p.wait_for_timeout(ms)
  for k in keys:p.keyboard.up(k)
 move('w',900)
 p.wait_for_function("document.querySelector('#target').innerText.includes('2곳')",timeout=5500)
 move('wa',900);p.wait_for_function("document.querySelector('#target').innerText.includes('1곳')",timeout=5500)
 move('wd',800);move('d',335)
 p.wait_for_function("document.querySelector('#target').innerText.includes('착륙')",timeout=5500)
 move('s',2180);move('d',670);p.wait_for_selector('#next',timeout=5500)
 print('win',p.locator('#box').inner_text());tap('back');p.reload();p.wait_for_selector('#load',state='hidden')
 assert '산장 구조' in p.locator('#mission').inner_text()
 assert '45' in p.locator('#cash').inner_text();assert not errors
 b.close()
