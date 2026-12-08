#!/usr/bin/env python3
"""Actual extension JS, Chromium mock host, no native certification."""
import hashlib,pathlib,subprocess
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
js=subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],text=True)
html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(ROOT/'src/ui/style.css').read_text()+'</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"m94-test",chat:[],async generateRaw(){throw Error("UNEXPECTED_MODEL_CALL")}};</script><script>'+js+'</script></body></html>'
quest='Breakthrough - Foundation Establishment'
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850});page.set_default_timeout(15000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
  page.set_content('<!doctype html><html><body></body></html>');page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});let id=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> (++id).toString(16).padStart(20,'0')+'123456789abc'});}''')
  page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').click();page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')")
  page.locator('#jh-create').click()
  def rev(n): page.wait_for_function("n=>document.querySelector('.jh-hud-time')?.textContent.endsWith('Rev '+n)",arg=n)
  def open_(id): page.locator(id).evaluate('(e)=>e.open=true')
  def review(input):
   open_('#jh-gm-panel');page.locator('#jh-gm-input').fill(input);page.locator('#jh-gm-propose').click();page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled")
  rev(0);open_('#jh-source-panel');page.locator('#jh-source-start').select_option('Reborn in the Gorge');page.locator('#jh-source-skills').fill('Qi Circulation');page.locator('#jh-source-attach').click();rev(1)
  page.locator('#jh-source-quest').select_option(quest);page.locator('#jh-source-track').click();rev(2)
  assert 'TRACKED' in page.locator('#jh-canon-quest-status').inner_text();page.locator('#jh-canon-quest-accept').click();page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled");rev(2);page.locator('#jh-gm-confirm').click();rev(3)
  assert 'PREPARE' in page.locator('#jh-canon-quest-status').inner_text();review('breakthrough');page.locator('#jh-gm-confirm').click();rev(4);assert any(x in page.locator('#jh-canon-quest-status').inner_text() for x in ['COMPLETED','OPEN_MERIDIANS'])
  open_('#jh-scene-sheet');page.locator('#jh-life-enable').click();rev(5);open_('#jh-public-events');page.locator('#jh-events-enable').click();rev(6);review('wait 600 ticks');page.locator('#jh-gm-confirm').click();rev(7)
  assert 'Seasonal Festival: 3 occurrence(s)' in page.locator('#jh-events-view').inner_text();assert 'Bounty Offered: 1 occurrence(s)' in page.locator('#jh-events-view').inner_text()
  page.locator('#jh-verify').evaluate('(e)=>e.closest("details").open=true');page.locator('#jh-verify').click();page.wait_for_function("document.getElementById('jianghu-status').textContent.toLowerCase().includes('verified')")
  assert not errors,errors;print(f'PASS M94-{width}: tracked quest, review, actual breakthrough, public events, replay',flush=True);page.close()
  page=browser.new_page(viewport={'width':width,'height':850});page.set_default_timeout(15000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
  page.set_content('<!doctype html><html><body></body></html>');page.evaluate("""()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});let id=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> (++id).toString(16).padStart(20,'0')+'123456789abc'});}""")
  page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').click();page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')");page.locator('#jh-create').click();rev(0)
  open_('#jh-source-panel');page.locator('#jh-source-start').select_option('Fish and Fire');page.locator('#jh-source-attach').click();rev(1)
  page.locator('#jh-source-quest').select_option('Spirit Brewing - The First Ferment');page.locator('#jh-source-track').click();rev(2)
  assert page.locator('#jh-narrative-attest').is_disabled();page.locator('#jh-narrative-note').fill('Reviewed the narrative scene');assert page.locator('#jh-narrative-attest').is_disabled();page.locator('#jh-narrative-confirm').check();page.locator('#jh-narrative-attest').click();rev(3)
  assert 'PLAYER ATTESTED' in page.locator('#jh-narrative-status').inner_text();assert 'Reviewed the narrative scene' in page.locator('#jh-narrative-status').inner_text()
  assert page.locator('#jh-narrative-retract').is_disabled();page.locator('#jh-narrative-confirm').check();page.locator('#jh-narrative-retract').click();rev(4);assert 'Not adjudicated' in page.locator('#jh-narrative-status').inner_text()
  page.locator('#jh-verify').evaluate('(e)=>e.closest("details").open=true');page.locator('#jh-verify').click();page.wait_for_function("document.getElementById('jianghu-status').textContent.toLowerCase().includes('verified')")
  assert not errors,errors;print(f'PASS M94 narrative-{width}: track, explicit consent, attest, retract, replay',flush=True);page.close()
 browser.close()
