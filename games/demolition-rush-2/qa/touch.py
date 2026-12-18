from playwright.sync_api import sync_playwright
import math, os, json, time
from pathlib import Path
root=Path(__file__).resolve().parent
url=(root.parent/'src/index.html').as_uri()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv("CHROME","/tmp/chromium"),args=['--disable-gpu','--no-sandbox'])
    p=b.new_page(viewport={'width':960,'height':480},is_mobile=True,has_touch=True)
    p.set_default_timeout(7000)
    err=[]
    p.on("pageerror",lambda e:err.append(str(e)))
    p.add_init_script('''window.calls=[];for(const C of [OscillatorNode,AudioBufferSourceNode]){const orig=C.prototype.start;C.prototype.start=function(...args){calls.push(performance.now());return orig.apply(this,args)}}
    const vib=navigator.vibrate?.bind(navigator);navigator.vibrate=(arg)=>{calls.push(["buzz",arg]);return vib?.(arg)};''')
    c=p.context.new_cdp_session(p)
    def send(kind,pos=None):
        points=[{'x':pos[0],'y':pos[1],'id':0}] if pos else []
        c.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':points})
    def tap(item):p.locator('#'+item).tap()
    def txt(item):return p.locator('#'+item).inner_text()
    def snap(name):p.screenshot(path=root/(name+'.jpg'),quality=74)
    def pull(a,power=1):
        r=math.radians(a)
        x,y=412,238
        def point(x,y):
            w,h=p.viewport_size.values()
            k=min(max(w,h)/960,min(w,h)/480)
            dx=(x-480)*k
            dy=(y-240)*k
            return (w/2-dy,h/2+dx) if h>w else (w/2+dx,h/2+dy)
        send('Start',point(x,y))
        for f in (.3,.6,1):send('Move',point(x-135*power*f*math.cos(r),y+135*power*f*math.sin(r)))
    def shot(a,power=1):
        pull(a,power)
        send('End')
    def ready():p.wait_for_selector('#hud:not([hidden]) #iron:enabled')
    def modal():
        p.wait_for_selector('#modal')
        print(txt('modal'),flush=True)
    p.goto(url)
    print("start",err,flush=True)
    snap('00-title')
    tap('start')
    ready()
    snap('01-ready')
    pull(6)
    p.wait_for_timeout(60)
    snap('02-aim')
    send('End')
    p.wait_for_timeout(120)
    snap('03-launch')
    p.wait_for_timeout(340)
    snap('04-hit')
    p.wait_for_timeout(230)
    snap('05-chain')
    p.wait_for_timeout(300)
    snap('06-collapse')
    modal()
    snap('07-clear')
    print(p.evaluate('[calls.length,calls[0],calls.at(-1),calls.filter(Array.isArray)]'),flush=True)
    assert txt('stars')=='★★★'
    tap('next')
    p.reload()
    tap('start')
    ready()
    print(txt('stage'),flush=True)
    assert '02' in txt('stage')
    tap('blast')
    pull(8)
    p.wait_for_timeout(55)
    snap('08-meta')
    send('Cancel')
    assert '4' in txt('shots')
    shot(0,.28)
    ready()
    assert p.locator('#blast').is_disabled()
    tap('drill')
    shot(0,.28)
    ready()
    assert p.locator('#drill').is_disabled()
    snap('09-spent')
    for j in range(2):
        shot(0,.28)
        if j==0:ready()
    modal()
    assert txt('headline')=='잔탄 소진'
    snap('10-fail')
    tap('again')
    ready()
    assert '4' in txt('shots') and not p.locator('#drill').is_disabled() and not p.locator('#blast').is_disabled()
    snap('11-retry')
    tap('menu')
    p.locator('#grid button').first.tap()
    p.set_viewport_size({'width':390,'height':844})
    p.wait_for_timeout(170)
    for j in range(3):
        shot(0,.28)
        ready()
    pull(6)
    p.wait_for_timeout(55)
    snap('12-portrait')
    send('End')
    modal()
    assert txt('stars')=='★☆☆'
    snap('13-last')
    assert p.evaluate("JSON.parse(localStorage.getItem('rush-port-2')).stars[0]")==3
    p.set_viewport_size({'width':960,'height':480})
    p.evaluate("localStorage.setItem('rush-port-2',JSON.stringify({level:11,stars:[3],v:1,audio:true}))")
    p.reload()
    tap('start')
    ready()
    for kind,a,force in json.loads((root/'routes.json').read_text())[11]:
        tap(kind)
        shot(a,force)
        p.wait_for_selector('#modal:not([hidden]),#hud:not([hidden]) #iron:enabled')
        if p.locator('#modal').is_visible():break
    modal()
    assert '부두 철거 완료' in txt('headline')
    snap('14-final')
    print('pass',err,flush=True)
    assert not err
    b.close()
