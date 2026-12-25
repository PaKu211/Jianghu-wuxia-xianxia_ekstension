#!/usr/bin/env python3
"""Actual extension JS, Chromium mock host, no native certification."""
import hashlib,pathlib,subprocess
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
js=subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],text=True)
html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(ROOT/'src/ui/style.css').read_text()+'</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"m92-test",chat:[],async generateRaw(){throw Error("UNEXPECTED_MODEL_CALL")}};</script><script>'+js+'</script></body></html>'
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850});page.set_default_timeout(15000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
  page.set_content('<!doctype html><html><body></body></html>');page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});let id=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> (++id).toString(16).padStart(20,'0')+'123456789abc'});}''')
  page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').click();page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')")
  page.locator('#jh-create').click()
  def rev(n): page.wait_for_function("n=>document.querySelector('.jh-hud-time')?.textContent.endsWith('Rev '+n)",arg=n)
  def output(text): page.wait_for_function("t=>document.querySelector('#jh-gm-output').textContent.includes(t)",arg=text)
  def ready(): page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled")
  def job(kind):
   page.locator('#jh-contract-panel').evaluate('(e)=>e.open=true');page.locator(f'button[data-contract="market-assistance"][data-kind="{kind}"]').click();ready();output(kind)
  rev(0);page.locator('#jh-scene-sheet').evaluate('(e)=>e.open=true');page.locator('#jh-life-enable').click();rev(1)
  page.locator('#jh-contract-panel').evaluate('(e)=>e.open=true');assert page.locator('button[data-contract="market-assistance"][data-kind="CONTRACT_ACCEPT"]').is_disabled()
  page.locator('#jh-npc-panel').evaluate('(e)=>e.open=true');page.locator('#jh-local-roster button[data-npc="Ferry Captain Yoon"]').click();rev(2)
  job('CONTRACT_ACCEPT');rev(2);page.locator('#jh-gm-cancel').click();rev(2)
  job('CONTRACT_ACCEPT');page.locator('#jh-gm-confirm').click();output('Committed:');rev(3)
  job('CONTRACT_FULFILL');page.locator('#jh-gm-confirm').click();output('Committed:');rev(4)
  job('CONTRACT_CLAIM');page.locator('#jh-gm-confirm').click();output('Committed:');rev(5)
  page.locator('#jh-contract-panel').evaluate('(e)=>e.open=true');assert 'Local job earnings: 6 Spirit Stones' in page.locator('#jh-contract-options').inner_text();assert '256' in page.locator('#jianghu-state').inner_text();assert page.locator('button[data-contract="market-assistance"][data-kind="CONTRACT_ACCEPT"]').is_disabled()
  page.locator('#jh-verify').evaluate('(e)=>e.closest("details").open=true');page.locator('#jh-verify').click();page.wait_for_function("document.getElementById('jianghu-status').textContent.toLowerCase().includes('verified')")
  assert not errors,errors;print(f'PASS M93-{width}: reviewed accept, cancel, fulfill, pay, cooldown, replay',flush=True);page.close()
 browser.close()
