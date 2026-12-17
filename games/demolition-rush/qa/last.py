"""Last-stage and replay test from a seeded local save."""
from touch import Hand, sync_playwright,url
import os
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--disable-gpu'])
    page=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
    page.set_default_timeout(6000)
    page.goto(url)
    page.evaluate("localStorage.setItem('coha.demolition.v1',JSON.stringify({v:1,cleared:23,level:24,money:0}))")
    page.reload()
    page.locator('#start').tap()
    h=Hand(page)
    for a,pwr in [(73,.78),(17,.9)]:
        page.wait_for_selector('#upgrades button:enabled')
        h.shot(a,pwr)
    page.wait_for_selector('#result')
    page.wait_for_timeout(450)
    h.snap('15-final')
    print(page.locator('#result').inner_text(),flush=True)
    assert '전체 철거 완료' in page.locator('#heading').inner_text()
    assert page.locator('#money').inner_text()=='140'
    page.locator('#next').tap()
    h.shot(18)
    page.wait_for_selector('#result')
    page.wait_for_timeout(450)
    h.snap('16-replay')
    print(page.locator('#result').inner_text())
    assert page.locator('#money').inner_text()=='140'
    browser.close()
