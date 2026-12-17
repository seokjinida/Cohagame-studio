"""390x844 touch verification using real Chromium pointer dispatch."""
import math
from pathlib import Path
from playwright.sync_api import sync_playwright

base=Path(__file__).resolve().parent
url=(base.parent/"src"/"index.html").as_uri()

class Hand:
    def __init__(self,page):
        self.page=page
        self.session=page.context.new_cdp_session(page)

    def send(self,kind,*points):
        self.session.send('Input.dispatchTouchEvent',dict(type="touch"+kind,touchPoints=[dict(x=x,y=y,id=i) for i,(x,y) in enumerate(points)]))

    def pull(self,angle,power):
        a=math.radians(angle)
        self.send("Start",(82,568))
        for step in [.3,.6,1]:
            l=72*power*step
            self.send("Move",(82-l*math.cos(a),568+l*math.sin(a)))

    def shot(self,angle,power=.9):
        self.pull(angle,power)
        self.send("End")

    def snap(self,name):
        self.page.screenshot(path=base/(name+'.jpg'),quality=76)

def verify(page):
    events=[]
    page.on("pageerror",lambda err:events.append(str(err)))
    page.add_init_script("""window.logQA=[]; const old=OscillatorNode.prototype.start;
      OscillatorNode.prototype.start=function(...args){window.logQA.push(['audio',performance.now(),this.frequency.value]);return old.apply(this,args)};
      const vib=navigator.vibrate?.bind(navigator);
      navigator.vibrate=(arg)=>{window.logQA.push(['vibrate',performance.now(),arg]);return vib?.(arg)};""")
    hand=Hand(page)
    txt=lambda id:page.locator('#'+id).inner_text()
    start=lambda:page.locator('#start').tap()
    next_level=lambda:page.locator('#next').tap()
    def ready():
        page.wait_for_selector('#upgrades button:enabled',timeout=6000)
    def result():
        page.wait_for_selector('#result',timeout=6000)
        page.wait_for_timeout(400)
    def stored():
        return page.evaluate("JSON.parse(localStorage.getItem('coha.demolition.v1'))")
    page.goto(url)
    print("load",txt("start"),events,flush=True)
    assert not events
    page.wait_for_timeout(250)
    hand.snap('00-title')
    start()
    ready()
    hand.snap('01-ready')
    assert txt('shots').strip()=='철구 3'
    hand.pull(18,.9)
    page.wait_for_timeout(55)
    hand.snap('02-aim')
    hand.send("End")
    page.wait_for_timeout(120)
    hand.snap('03-release')
    page.wait_for_timeout(190)
    hand.snap('04-hit')
    hand.shot(18)
    hand.snap('05-chain')
    page.wait_for_timeout(420)
    hand.snap('06-fall')
    result()
    hand.snap('07-cleared')
    print("success",txt('detail'),stored(),page.evaluate('window.logQA'),flush=True)
    assert txt('stars')=='★★★' and stored()['money']==110
    next_level()
    ready()
    hand.snap('08-before')
    page.locator('#upgrades button').nth(0).tap()
    page.wait_for_timeout(200)
    hand.snap('09-bought')
    assert stored()['up']['size']==1 and stored()['money']==70
    page.reload()
    start()
    ready()
    assert txt('level')=='현장 2 / 24' and txt('money')=='70'
    hand.snap('10-restored')
    page.touchscreen.tap(82,568)
    hand.pull(18,.9)
    hand.send("Cancel")
    hand.send("Start",(82,568))
    hand.send("Start",(82,568),(131,570))
    hand.send("End")
    assert txt('shots').strip()=='철구 3'
    for n in range(3):
        hand.shot(-60)
        if n<2:ready()
    result()
    hand.snap('11-fail')
    assert '다 썼' in txt('heading') and '2동' in txt('detail')
    next_level()
    ready()
    hand.snap('12-retry')
    assert txt('shots').strip()=='철구 3' and txt('remaining')=='남은 2동'
    page.evaluate("localStorage.clear()")
    page.reload()
    start()
    ready()
    hand.shot(44)
    ready()
    hand.snap('13-facade')
    assert txt('remaining')=='남은 2동'
    hand.shot(-60)
    ready()
    hand.shot(18)
    result()
    hand.snap('14-last')
    assert txt('stars')=='★☆☆' and not events
    print('touch pass',events)

if __name__=='__main__':
    import os
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--disable-gpu'])
        page=b.new_page(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
        page.set_default_timeout(5000)
        verify(page)
        b.close()
