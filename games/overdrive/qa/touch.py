"""Run CHROME=/tmp/chromium LIBS=/tmp/browser/node_modules python touch.py"""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,hashlib
root=Path(__file__).resolve().parent
game=root.parent/'src/index.html'
three=Path(os.getenv('LIBS','/tmp/browser/node_modules'))/'three/build'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    err=[]
    p.set_default_timeout(15000)
    p.on('pageerror',lambda e:err.append(str(e)))
    p.on('console',lambda m: print(m.text[:160]) if m.type=='error' else None)
    p.route('**/three.module*.js*',lambda r:r.fulfill(path=three/'three.module.min.js',content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'}))
    p.add_init_script('''window.sounds=[];window.buzz=[];for(const cls of [AudioBufferSourceNode,OscillatorNode]){const orig=cls.prototype.start;cls.prototype.start=function(...args){sounds.push(performance.now());return orig.apply(this,args)}}
    const vibrate=navigator.vibrate?.bind(navigator);navigator.vibrate=(x)=>{buzz.push(x);return vibrate?.(x)}
    ''')
    s=p.context.new_cdp_session(p)
    def touch(kind,x=0,y=0):
        s.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[dict(x=x,y=y,id=0)] if kind!='End' else []))
    def snap(name):
        p.screenshot(path=root/(name+'.jpg'),quality=80)
    def tap(id):p.locator('#'+id).tap()
    def txt():return p.locator("body").inner_text().replace('\n',' ')
    def bounds():
        clipped=p.evaluate('''()=>[...document.querySelectorAll('#game,button')].filter(e=>e.getClientRects().length).map(e=>{let r=e.getBoundingClientRect();return [e.id,Math.max(-r.top,-r.left,r.right-visualViewport.width,r.bottom-visualViewport.height)]}).filter(x=>x[1]>.5)''')
        assert not clipped,clipped
    assert (root.parent/'src/sim.js').read_bytes() in game.read_bytes()
    assert (root.parents[1]/'_common/meta.js').read_bytes() in game.read_bytes()
    print(hashlib.sha256(game.read_bytes()).hexdigest())
    p.goto(game.as_uri())
    p.wait_for_selector('#start:visible')
    p.wait_for_selector('#loading',state='hidden')
    print(txt(),err)
    bounds()
    snap('01-title')
    tap('mapBtn');bounds();tap('back')
    for w,h in [(360,657),(320,570),(412,915),(390,844)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(150)
        bounds()
    tap('start')
    print(txt(),err)
    p.wait_for_function("Number(document.querySelector('#count').dataset.value?.split(':')[0])>=1")
    snap('02-after')
    print(txt(),err)
    p.wait_for_function("Number(document.querySelector('#count').dataset.value?.split(':')[0])>=3")
    snap('03-boost')
    p.wait_for_function("Number(document.querySelector('#count').dataset.value?.split(':')[0])>=4")
    snap('04-truck')
    print(txt(),p.evaluate('[sounds.length,buzz]'),err)
    touch("Start",137,600);touch("Move",237,600)
    p.wait_for_timeout(350)
    snap('05-drag')
    touch('End')
    tap('pause')
    print(txt(),err)
    bounds()
    assert not err
    b.close()
