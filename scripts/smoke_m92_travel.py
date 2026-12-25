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
  def plan(loc):
   page.locator('#jh-map-panel').evaluate('(e)=>e.open=true');page.locator(f'button[data-transit="{loc}"]').click();ready();output('TRAVEL_LOCATION')
  rev(0);plan('Spirit Herb Market');rev(0);page.locator('#jh-gm-cancel').click();rev(0)
  plan('Spirit Herb Market');page.locator('#jh-gm-confirm').click();output('Committed:');rev(1)
  assert 'Spirit Herb Market' in page.locator('#jianghu-state').inner_text();assert '240' in page.locator('#jianghu-state').inner_text()
  page.locator('#jh-local-roster').evaluate('(e)=>e.closest("details").open=true');assert 'Noh Su-Ah' in page.locator('#jh-local-roster').text_content(),page.locator('#jh-local-roster').text_content()
  plan('Amber Brew Village');page.locator('#jh-gm-confirm').click();output('Committed:');rev(2);assert 'Amber Brew Village' in page.locator('#jianghu-state').inner_text();assert '230' in page.locator('#jianghu-state').inner_text()
  page.locator('#jh-verify').evaluate('(e)=>e.closest("details").open=true');page.locator('#jh-verify').click();page.wait_for_function("document.getElementById('jianghu-status').textContent.toLowerCase().includes('verified')")
  assert not errors,errors;print(f'PASS M92-{width}: transit review, cancellation, fare, arrival, local roster, return and replay',flush=True);page.close()
 browser.close()
