#!/usr/bin/env python3
"""Mock ST browser acceptance: session generation, scope changes and listener lifecycle."""
import hashlib,json,os,pathlib,subprocess
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
fixture=subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],text=True)
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda v:list(hashlib.sha256(bytes(v)).digest()))
  page.set_content('<html></html>');page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')});}''')
  page.set_content('<html><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"session-a",chat:[]};</script><script>'+fixture+'</script></body></html>',wait_until='domcontentloaded')
  page.locator('#jianghu-launcher').wait_for();count=page.evaluate('window.__JH_HOST_LISTENER_COUNT()');assert count==8,count
  page.locator('#jianghu-launcher').click();page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')")
  page.locator('#jh-create').click();page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 0')",timeout=30000)
  page.evaluate('''()=>{window.__oldMeta=window.__JH_ST_CONTEXT.chatMetadata;const orig=crypto.subtle.digest;crypto.subtle.digest=async(...args)=>{if(window.__holdDigest){window.__holdDigest=false;window.__digestEntered=true;await new Promise(r=>window.__releaseDigest=r);}return orig(...args);};window.__holdDigest=true;document.getElementById('jh-verify').click();}''')
  page.wait_for_function('window.__digestEntered===true')
  page.evaluate('''()=>{Object.assign(window.__JH_ST_CONTEXT,{chatId:'session-b',chatMetadata:{},chat:[]});window.__JH_HOST_EMIT('CHAT_CHANGED');}''')
  page.wait_for_function("document.getElementById('jh-diagnostics').textContent.includes('No active campaign')")
  page.evaluate('window.__releaseDigest()');page.wait_for_timeout(250)
  assert 'Replay verified' not in page.locator('#jianghu-status').text_content()
  page.wait_for_function("!document.getElementById('jh-create').disabled")
  page.locator('#jh-create').click();page.wait_for_function("document.getElementById('jh-diagnostics').textContent.includes('session-b')",timeout=30000)
  page.evaluate('''()=>{Object.assign(window.__JH_ST_CONTEXT,{chatId:'session-a',chatMetadata:window.__oldMeta,chat:[]});window.__JH_HOST_EMIT('CHAT_CHANGED');}''')
  page.wait_for_function("document.getElementById('jh-diagnostics').textContent.includes('session-a')",timeout=30000)
  assert page.evaluate('window.__JH_HOST_LISTENER_COUNT()')==count
  assert page.evaluate('window.__JH_ENTRY.deactivate()') is True
  assert page.evaluate('window.__JH_HOST_LISTENER_COUNT()')==0
  page.evaluate('window.__JH_ENTRY.activate()');assert page.evaluate('window.__JH_HOST_LISTENER_COUNT()')==count
  page.locator('#jianghu-launcher').click();page.wait_for_function("document.getElementById('jh-diagnostics').textContent.includes('session-a')",timeout=30000)
  assert not errors,errors
  print(json.dumps({'width':width,'listeners':count,'old_verify_status_suppressed':True,'chat_isolation':True,'deactivate_reactivate':True}),flush=True);page.close()
 browser.close()
