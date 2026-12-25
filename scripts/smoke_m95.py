#!/usr/bin/env python3
"""Real extension source in Chromium mock; no native/provider certification."""
import hashlib,pathlib,subprocess,os
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
js=subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],text=True)
html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(ROOT/'src/ui/style.css').read_text()+'</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"m95-test",chat:[],async generateRaw(){throw Error("UNEXPECTED_MODEL_CALL")}};</script><script>'+js+'</script></body></html>'
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [int(w) for w in os.environ.get("JH_WIDTHS","390,1280").split(",")]:
  page=browser.new_page(viewport={'width':width,'height':850});page.set_default_timeout(20000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
  page.set_content('<!doctype html><html><body></body></html>');page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});let id=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> (++id).toString(16).padStart(20,'0')+'123456789abc'});}''')
  page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').click();page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')")
  page.locator('#jh-create').click();
  def rev(n):
   try:page.wait_for_function("n=>document.querySelector('.jh-hud-time')?.textContent.endsWith('Rev '+n)",arg=n)
   except Exception:print('DEBUG',page.locator('#jianghu-status').inner_text(),errors,flush=True);raise
  rev(0);n=0
  def click(id):
   global n
   page.locator(id).click();n+=1;rev(n)
  def wait(ticks):
   global n
   page.locator('#jh-gm-panel').evaluate('(e)=>e.open=true');page.locator('#jh-gm-input').fill(f'wait {ticks} ticks');page.locator('#jh-gm-propose').click();page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled");click('#jh-gm-confirm')
  def present():
   for _ in range(32):
    if page.locator('#jh-life-npc option[value="Ferry Captain Yoon"]').count():return
    wait(1)
   raise AssertionError('NPC not present in 32 ticks')
  page.locator('#jh-scene-sheet').evaluate('(e)=>e.open=true');click('#jh-life-enable');click('#jh-rel-enable')
  present();page.locator('#jh-npc-panel').evaluate('(e)=>e.open=true');click('#jh-local-roster button[data-npc="Ferry Captain Yoon"]')
  present();page.locator('#jh-life-npc').select_option('Ferry Captain Yoon');click('#jh-rel-request');assert 'PENDING' in page.locator('#jh-rel-view').inner_text();wait(4);assert 'DECLINED' in page.locator('#jh-rel-view').inner_text();wait(8)
  page.locator('#jh-social-panel').evaluate('(e)=>e.open=true')
  for _ in range(4):
   present();page.locator('#jh-social-recipient').select_option('Ferry Captain Yoon');click('#jh-social-approach');wait(4)
  present();page.locator('#jh-life-npc').select_option('Ferry Captain Yoon');click('#jh-rel-request');wait(4);assert 'INVITED' in page.locator('#jh-rel-view').inner_text()
  present();page.locator('#jh-life-npc').select_option('Ferry Captain Yoon');click('#jh-rel-keep');assert 'KEPT; reliability 2' in page.locator('#jh-rel-view').inner_text()
  page.locator('#jh-verify').evaluate('(e)=>e.closest("details").open=true');page.locator('#jh-verify').click();page.wait_for_function("document.getElementById('jianghu-status').textContent.toLowerCase().includes('verified')")
  assert not errors,errors;print(f'PASS M95-{width}: manual activation, decline, familiarity, invitation, keep, replay; mock host',flush=True);page.close()
 browser.close()
