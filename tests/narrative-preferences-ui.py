#!/usr/bin/env python3
"""Offline mock SillyTavern, actual UI and narrator projection; no live model."""
from pathlib import Path
import hashlib,json,os,subprocess
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node','scripts/build_inline_host_fixture.cjs'],cwd=ROOT,text=True)
html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(ROOT/'src/ui/style.css').read_text()+'</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"style-fixture",chat:[]};</script><script>'+script+'</script></body></html>'
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=b.new_page(viewport={'width':width,'height':850});page.set_default_timeout(30000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaHex',lambda hexstr:hashlib.sha256(bytes.fromhex(hexstr)).hexdigest())
  page.set_content('<html><body></body></html>');page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>{const h=await window.__shaHex(Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join(''));return Uint8Array.from(h.match(/../g),x=>parseInt(x,16)).buffer;}}});Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')});}''')
  page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').click();page.locator('#jh-create').click();page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 0')")
  page.locator('#jh-config-panel').evaluate('(e)=>e.open=true');page.locator('#jh-injection').check();page.locator('#jh-token-budget').select_option('600')
  def prompt():
   return page.evaluate('''async()=>{const messages=[{role:'user',content:'I look around'}];await window.jianghuGenerateInterceptor(messages,4096,()=>{},'normal');return await window.__JH_HOST_OUT(messages);}''')
  default=prompt();assert len(default)==2,default;assert 'Style preference:' not in default[0]['content'];before=page.locator('#jianghu-state').inner_text()
  for key,value in [('tone','lyrical'),('focus','character'),('pacing','slow'),('latitude','player')]:page.locator('#jh-style-'+key).select_option(value)
  page.locator('#jh-preview-context').click();page.wait_for_function("document.getElementById('jh-prompt-preview').textContent.includes('Style preference: lyrical, character moments, unhurried, player-led')")
  styled=prompt();assert len(styled)==2 and 'Style preference: lyrical, character moments, unhurried, player-led' in styled[0]['content'];assert page.locator('#jianghu-state').inner_text()==before
  for key in ('tone','focus','pacing','latitude'):page.locator('#jh-style-'+key).select_option('default')
  assert prompt()==default;assert page.locator('#jianghu-state').inner_text()==before;assert not errors,errors
  overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2');assert not overflow
  rows.append({'viewport':width,'defaultRestored':True,'stateUnchanged':True,'styleInInjectedPrompt':True,'overflow':overflow,'pageErrors':errors});page.close()
 b.close()
print(json.dumps({'suite':'NARRATIVE_PREFERENCES_MOCK_HOST','pass':True,'results':rows},indent=2))
