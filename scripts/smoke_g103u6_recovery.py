#!/usr/bin/env python3
"""Actual extension UI and storage repair in a mock ST host, no network."""
import hashlib,json,os,pathlib,subprocess,base64
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
fixture=subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],text=True)
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850});page.set_default_timeout(60000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda v:list(hashlib.sha256(base64.b64decode(v)).digest()))
  page.set_content('<html></html>');page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(btoa(Array.from({length:Math.ceil(buf.byteLength/16384)},(_,i)=>String.fromCharCode(...new Uint8Array(buf).subarray(i*16384,(i+1)*16384))).join('')))).buffer}});let i=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> (++i).toString(16).padStart(20,'0')+'123456789abc'});}''')
  page.set_content('<html><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"u6-repair",chat:[]};</script><script>'+fixture+'</script></body></html>',wait_until='domcontentloaded')
  page.locator('#jianghu-launcher').click();page.wait_for_function("document.querySelector('#jianghu-host').textContent.includes('sillytavern')")
  page.locator('#jh-create').click();page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('Rev 0')")
  for rev in (1,2):
   page.locator('#jh-actions button[data-kind="WAIT"]').click();page.wait_for_function("n=>document.querySelector('#jianghu-state').textContent.includes('Rev '+n)",arg=rev)
  evidence=page.evaluate('''()=>{const t=__JH_ST_CONTEXT.chatMetadata['jianghu.engine.v1'];const k=Object.keys(t).find(k=>k.startsWith('index/branch-main/')&&t[k].revision===1);const old=t[k];delete t[k];return {k,old,head:t['head/branch-main']};}''')
  page.locator('#jh-config-panel').evaluate('(e)=>e.open=true');page.locator('#jh-recover-index').click();page.wait_for_function("document.querySelector('#jianghu-status').textContent.includes('Index recovery verified: 1 restored, revision 2')")
  actual=page.evaluate('''k=>{const t=__JH_ST_CONTEXT.chatMetadata['jianghu.engine.v1'];return {index:t[k],head:t['head/branch-main']};}''',evidence['k']);assert actual=={'index':evidence['old'],'head':evidence['head']},actual
  page.locator('#jh-verify').click();page.wait_for_function("document.querySelector('#jianghu-status').textContent.includes('Replay verified, revision 2')")
  page.locator('#jh-actions button[data-kind="WAIT"]').click();page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('Rev 3')")
  assert not errors,errors;print(json.dumps({'width':width,'index_restored':True,'head_unchanged':True,'replay_verified':True,'continued_revision':3}),flush=True);page.close()
 browser.close()
