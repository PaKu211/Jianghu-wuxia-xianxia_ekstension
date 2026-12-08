#!/usr/bin/env python3
"""Actual DOM controls, scoped collision, disabled delegated dispatch and lifecycle."""
import hashlib,json,pathlib,subprocess
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
fixture=subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],text=True)
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda v:list(hashlib.sha256(bytes(v)).digest()))
  page.set_content('<html></html>');page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')});}''')
  page.set_content('<html><body><div id="foreign"><button id="jh-create">Host create</button><textarea id="jh-gm-input">host text</textarea><button id="jh-gift-stones">Host gift</button></div><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"controls-a",chat:[]};</script><script>'+fixture+'</script></body></html>',wait_until='domcontentloaded')
  page.locator('#jianghu-launcher').wait_for();page.locator('#jianghu-launcher').click();panel=page.locator('#jianghu-panel');page.wait_for_function("document.querySelector('#jianghu-panel #jianghu-host').textContent.includes('sillytavern')")
  page.locator('#foreign #jh-create').click();page.wait_for_timeout(150);assert 'Rev 0' not in panel.locator('#jianghu-state').text_content()
  panel.locator('#jh-create').click();page.wait_for_function("document.querySelector('#jianghu-panel #jianghu-state').textContent.includes('Rev 0')",timeout=30000)
  assert not page.locator('#foreign #jh-gift-stones').is_disabled()
  page.evaluate('''()=>{const b=document.querySelector('#jianghu-panel #jh-actions button[data-kind="WAIT"]');b.disabled=true;b.dispatchEvent(new MouseEvent('click',{bubbles:true}));b.firstChild.dispatchEvent(new Event('click',{bubbles:true}));b.disabled=false;const bad=document.createElement('button');bad.dataset.kind='WAIT';bad.dataset.payload='invalid json';document.querySelector('#jianghu-panel #jh-actions').append(bad);bad.click();bad.remove();}''')
  page.wait_for_timeout(200);assert 'Rev 0' in panel.locator('#jianghu-state').text_content()
  panel.locator('#jh-actions button[data-kind="WAIT"]').click();page.wait_for_function("document.querySelector('#jianghu-panel #jianghu-state').textContent.includes('Rev 1')",timeout=30000)
  assert page.locator('#foreign #jh-gm-input').input_value()=='host text';assert not page.locator('#foreign #jh-gift-stones').is_disabled()
  assert page.evaluate('window.__JH_ENTRY.deactivate()') is True;assert page.locator('#jianghu-panel').count()==0;assert page.locator('#foreign #jh-create').count()==1
  page.evaluate('window.__JH_ENTRY.activate()');page.locator('#jianghu-launcher').click();page.wait_for_function("document.querySelector('#jianghu-panel #jianghu-state').textContent.includes('Rev 1')",timeout=30000)
  assert not errors,errors
  print(json.dumps({'width':width,'host_collision_isolated':True,'disabled_and_malformed_delegation':True,'manual_commit':True,'reactivation':True}),flush=True);page.close()
 browser.close()
