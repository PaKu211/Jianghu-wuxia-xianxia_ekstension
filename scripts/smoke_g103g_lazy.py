#!/usr/bin/env python3
"""Actual extension modules through inline CommonJS browser mock, not native ESM timing."""
import hashlib,json,os,pathlib,subprocess,sys
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
BASE=pathlib.Path(sys.argv[1]).resolve() if len(sys.argv)>1 else None
OPTIONAL=['/src/ui/map.js','/src/world/browser.js','/src/host/preflight.js','/src/ai/gm-orchestrator.js']
def fixture(root):
 return subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],env={**os.environ,'JH_FIXTURE_ROOT':str(root)},text=True)
def run(browser,root,width,modern):
 page=browser.new_page(viewport={'width':width,'height':850});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.expose_function('__shaBytes',lambda values:list(hashlib.sha256(bytes(values)).digest()))
 page.set_content('<html></html>');page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')});}''')
 page.set_content('<html><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"lazy-test",chat:[]};</script><script>'+fixture(root)+'</script></body></html>',wait_until='domcontentloaded')
 page.locator('#jianghu-launcher').wait_for();startup=page.evaluate('window.__JH_MODULES()');nodes=page.locator('#jh-map-root *').count()
 if modern:
  assert not set(OPTIONAL)&set(startup),startup;assert nodes==0
  page.locator('#jianghu-launcher').click();page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')")
  page.locator('#jh-create').click();page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 0')",timeout=30000)
  assert not set(OPTIONAL)&set(page.evaluate('window.__JH_MODULES()'))
  page.locator('#jh-map-panel').evaluate('(e)=>e.open=true');page.wait_for_function("document.querySelectorAll('.jh-atlas-region').length===16",timeout=30000)
  assert page.locator('#jh-map-root .jh-map').count()==1
  assert '/src/ui/map.js' in page.evaluate('window.__JH_MODULES()')
  # A query invalidated while index is loading must not replace the current short query.
  page.evaluate('''()=>{const original=window.fetch;window.fetch=async(...args)=>{if(String(args[0]).includes('context-index.json')){window.__indexPending=true;await new Promise(r=>window.__indexResume=r);}return original(...args);};const input=document.getElementById('jh-search');input.value='Jade';input.dispatchEvent(new Event('input'));}''')
  page.wait_for_function('window.__indexPending===true');page.evaluate('''()=>{const input=document.getElementById('jh-search');input.value='J';input.dispatchEvent(new Event('input'));window.__indexResume();}''');page.wait_for_timeout(150)
  assert page.locator('#jh-world-results').text_content()=='Enter at least two characters.'
  page.evaluate('''()=>{const input=document.getElementById('jh-search');input.value='Jade';input.dispatchEvent(new Event('input'));}''');page.wait_for_function("document.querySelector('#jh-world-results details')!==null")
  page.locator('#jh-gm-panel').evaluate('(e)=>e.open=true');page.locator('#jh-gm-input').fill('wait 2 ticks');page.locator('#jh-gm-propose').click();page.wait_for_function("!document.getElementById('jh-gm-confirm').disabled",timeout=30000)
  page.locator('#jh-gm-confirm').click();page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 1')",timeout=30000)
  page.locator('#jh-config-panel').evaluate('(e)=>e.open=true');page.locator('#jh-native-preflight').click();page.wait_for_function("!document.getElementById('jh-native-download').disabled",timeout=30000)
  assert set(OPTIONAL)<=set(page.evaluate('window.__JH_MODULES()'))
  page.evaluate('window.__JH_ENTRY.deactivate()');assert page.locator('#jianghu-panel').count()==0
  page.evaluate('window.__JH_ENTRY.activate()');assert page.locator('#jh-map-root *').count()==0
  page.locator('#jianghu-launcher').click();page.locator('#jh-map-panel').evaluate('(e)=>e.open=true');page.wait_for_function("document.querySelectorAll('.jh-atlas-region').length===16",timeout=30000);assert page.locator('#jh-map-root .jh-map').count()==1
 assert not errors,errors
 result={'version':'alpha.53' if modern else 'alpha.52','width':width,'startup_modules':len(startup),'startup_atlas_descendants':nodes,'optional_loaded':[p for p in OPTIONAL if p in startup],'startup_module_paths':startup}
 page.close();return result
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  if BASE:print(json.dumps(run(browser,BASE,width,False)),flush=True)
  print(json.dumps(run(browser,ROOT,width,True)),flush=True)
 browser.close()
