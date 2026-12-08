#!/usr/bin/env python3
"""Real extension source in Chromium mock; no native/provider certification."""
import hashlib,pathlib,subprocess
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
js=subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],text=True)
html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(ROOT/'src/ui/style.css').read_text()+'</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"m83-test",chat:[],async generateRaw(){throw Error("UNEXPECTED_MODEL_CALL")}};</script><script>'+js+'</script></body></html>'
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850});page.set_default_timeout(20000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
  page.set_content('<!doctype html><html><body></body></html>');page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});let id=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> (++id).toString(16).padStart(20,'0')+'123456789abc'});}''')
  page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').click();page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')")
  page.locator('#jh-create').click();
  def rev(n):
   try:page.wait_for_function("n=>document.querySelector('.jh-hud-time')?.textContent.endsWith('Rev '+n)",arg=n)
   except Exception:print('DEBUG',page.locator('#jianghu-status').inner_text(),errors,flush=True);raise
  rev(0);page.locator('#jh-scene-sheet').evaluate('(e)=>e.open=true');page.locator('#jh-life-enable').click();rev(1)
  assert 'Ferry Captain Yoon' in page.locator('#jh-life-view').inner_text();assert not page.locator('#jh-life-enable').is_enabled()
  page.locator('#jh-life-npc').select_option('Ferry Captain Yoon');page.locator('#jh-life-observe').click();rev(2);assert 'Observed t0' in page.locator('#jh-life-view').inner_text()
  page.locator('#jh-npc-panel').evaluate('(e)=>e.open=true');page.locator('#jh-local-roster button[data-npc="Ferry Captain Yoon"]').click();rev(3)
  page.locator('#jh-social-panel').evaluate('(e)=>e.open=true');page.locator('#jh-social-recipient').select_option('Ferry Captain Yoon');page.locator('#jh-social-approach').click();rev(4);assert 'familiarity 1/25' in page.locator('#jh-life-view').inner_text()
  page.locator('#jh-verify').evaluate('(e)=>e.closest("details").open=true');page.locator('#jh-verify').click();page.wait_for_function("document.getElementById('jianghu-status').textContent.toLowerCase().includes('verified')")
  assert not errors,errors;print(f'PASS M83-{width}: activation, observation, encounter, familiarity, replay; mock host',flush=True);page.close()
 browser.close()
