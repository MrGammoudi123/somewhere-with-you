import os
from playwright.sync_api import sync_playwright
from pathlib import Path
url=Path('m016-out/rehearsal-preview/index.html').resolve().as_uri()
def launch(p):
 return p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--disable-gpu','--disable-webgl'])
def load(b,w,h):
 page=b.new_page(viewport=dict(width=w,height=h),has_touch=True)
 page.on("pageerror",lambda e:print('ERROR',str(e)[:250],flush=True))
 page.on('console',lambda m:print(m.text[:140],flush=True) if m.type=='error' else None)
 page.goto(url)
 page.wait_for_selector('#world[data-frame]',timeout=30000)
 page.wait_for_timeout(800)
 print(page.locator('#world').get_attribute('data-position'),flush=True)
 return page
os.makedirs('m016-qa',exist_ok=True)
with sync_playwright() as pl:
 b=launch(pl)
 for w,h in [(390,844),(844,390),(1366,768)]:
  page=load(b,w,h)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.locator('#pause').click()
  page.locator('select').select_option('Idle')
  page.locator('#pause').click()
  stage=page.locator('#world')
  def pos():return stage.get_attribute('data-position')
  def snap(s):
   page.wait_for_timeout(220)
   page.screenshot(path=f'm016-qa/{w}-{s}.png')
  for zoom in ['normal','close']:
   if zoom=='close':page.click('#zoom');page.wait_for_timeout(250)
   start=pos()
   for name in ['Original','M015','M016']:
    page.get_by_role('button',name=name,exact=True).tap()
    snap(zoom+'-'+name)
    assert pos()==start,(pos(),start)
   assert page.evaluate('''()=>[...document.querySelectorAll('button,select')].every(el=>{const r=el.getBoundingClientRect();return r.height>=44&&r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight})''')
  page.click('#zoom');page.wait_for_timeout(200)
  page.click('#wave');page.wait_for_timeout(300);assert stage.get_attribute('data-frame').startswith('wave')
  page.click('#hug');page.wait_for_timeout(300);assert stage.get_attribute('data-frame') in ('snuggle','hug')
  snap('hug')
  page.locator('select').select_option('Idle')
  for d in ['Left','Back','Right','Front']:
   page.click('#face');page.wait_for_timeout(120)
   assert page.locator('#face').inner_text()==d
  page.locator('select').select_option('Run')
  page.wait_for_timeout(450)
  page.click('#pause');page.wait_for_timeout(120);one=stage.get_attribute('data-frame');page.wait_for_timeout(230)
  assert stage.get_attribute('data-frame')==one
  page.click('#pause');page.wait_for_timeout(170)
  old=pos()
  page.touchscreen.tap(w//2,300 if w==390 else h//2+60)
  page.wait_for_timeout(800)
  assert pos()!=old,(old,pos())
  page.click('#replay');page.wait_for_timeout(450)
  assert pos().startswith("472,134,")
  assert not errors,errors
  print(w,h,'passed',flush=True);page.close()
