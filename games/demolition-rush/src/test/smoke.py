from pathlib import Path
from playwright.sync_api import sync_playwright
from os import getenv
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
    p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    errors=[]
    p.on('pageerror', lambda e:errors.append(str(e)))
    p.goto((Path(__file__).resolve().parents[1]/'index.html').as_uri())
    p.screenshot(path='/tmp/iron-title.png')
    p.click('#start')
    p.screenshot(path='/tmp/iron-play.png')
    p.mouse.move(82,568);p.mouse.down();p.mouse.move(12,590);p.mouse.up()
    p.wait_for_timeout(3500)
    print(errors,p.locator('body').inner_text())
    assert not errors and p.locator('#heading').inner_text()=='철거 완료'
    b.close()
