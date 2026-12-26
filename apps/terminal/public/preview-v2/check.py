"""Run with python check.py. Requires Playwright and Chromium."""
import os,time,json
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv("CHROME") or None,args=['--no-sandbox'])
 t=b.new_page(viewport={'width':390,'height':844},has_touch=True)
 errors=[]
 t.on("pageerror",lambda e:errors.append(str(e)))
 start=time.monotonic()
 t.goto(Path(__file__).with_name('index.html').resolve().as_uri())
 t.wait_for_selector('#plot polyline',timeout=4000)
 elapsed=time.monotonic()-start
 print('Local chart ready (ms)',round(1000*elapsed))
 assert elapsed<4
 assert t.evaluate('document.querySelectorAll(".asset").length===7')
 t.wait_for_timeout(800)
 for w in [320,375,390,440,768,1024,1440]:
  t.set_viewport_size({'width':w,'height':880});t.wait_for_timeout(130)
  print(w,t.evaluate('document.body.scrollWidth'))
  if os.getenv('CAPTURE') and w in (390,1440):t.screenshot(path='screen'+str(w)+'.png',full_page=True)
  assert t.evaluate('document.documentElement.scrollWidth <= innerWidth')
  assert t.evaluate('document.querySelectorAll(".papers a")[0].offsetTop===document.querySelectorAll(".papers a")[1].offsetTop')
  assert t.evaluate('[...document.images].every(x=>x.naturalWidth>0)')
  assert t.evaluate('[...document.querySelectorAll(".asset")].every(e=>e.scrollWidth<=e.clientWidth+1)')
 t.set_viewport_size({'width':390,'height':844})
 t.set_default_timeout(3000)
 t.tap('#find');t.fill('dialog input','BTC');t.tap('#hits button')
 assert 'BTC' in t.inner_text('#symbol')
 t.tap('[data-r="5"]'); t.tap('#expand'); t.tap('#expand')
 t.tap('#again');t.tap('#again');t.wait_for_timeout(820);assert t.text_content('#score')=='72'
 t.tap('#why');t.tap('#close')
 t.tap('[data-page="research"]');t.tap('[data-page="home"]')
 t.tap('#settings');t.tap('#pause');t.tap('#replay')
 t.emulate_media(reduced_motion='reduce')
 t.tap('#replay');assert t.text_content('#score')=='72'
 t.route('**/api/**',lambda r:r.fulfill(json={},status=503))
 t.tap('#feed');t.wait_for_selector('#notice:not(:empty)')
 assert t.inner_text('#price')=='—' and t.text_content('#score')=='—'
 t.unroute('**/api/**')
 now=int(time.time())
 t.route('**/api/**',lambda r:r.fulfill(json={'score':{'composite':43}} if 'risk-signals' in r.request.url else {'items':[{'symbol':'QQQ','as_of':now,'previous':20,'samples':[19,21,22]},{'symbol':'BTC-USD','as_of':now,'previous':99,'points':[{'time':now-60,'close':101},{'time':now,'close':102}]}]}))
 t.tap('#feed');t.wait_for_function("document.getElementById('price').textContent==='102.00'")
 assert t.text_content('#score')=='43'
 t.locator('.asset').nth(1).tap();assert t.inner_text('#price')=='22.00'
 t.tap('#demo');assert 'הדגמה' in t.inner_text('#status')
 assert not errors,errors
 print('PASS')
