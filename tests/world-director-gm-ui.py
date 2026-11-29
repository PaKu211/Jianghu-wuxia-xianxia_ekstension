#!/usr/bin/env python3
"""Actual extension DOM, controlled ST host/storage/model fixture, two viewports.
No native host or real provider acceptance claim."""
import hashlib,json,os,pathlib,subprocess
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],cwd=ROOT,text=True)
needle="window.__JH_ENTRY=load('/src/index.js','/src/index.js');"
assert needle in script
script=script.replace(needle,"""
window.__ADAPT_HELPERS={repo:load('/src/index.js','/src/core/repository.js'),host:load('/src/index.js','/src/host/adapters.js')};
window.__ADAPT_READ=async()=>{const h=await __ADAPT_HELPERS.host.currentHost();return new __ADAPT_HELPERS.repo.CampaignRepository(h.storage).read('branch-main');};
"""+needle)
html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body><script>
window.__ADAPT_CALLS=[];window.__ADAPT_RESPONSE='NO_ACTION';window.__ADAPT_PENDING=null;window.__ADAPT_DELAY=false;
window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'gm-adaptive-ui',chat:[],mainApi:'openai',getChatCompletionModel:()=> 'controlled-fixture',async generateRaw(opts){window.__ADAPT_CALLS.push(opts);if(window.__ADAPT_DELAY)return new Promise(resolve=>window.__ADAPT_PENDING=resolve);return window.__ADAPT_RESPONSE;}};
</script><script>'''+script+'</script></body></html>'

def raw(v,k,p): return json.dumps({'version':v,'action':{'kind':k,'payload':p}})
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(20000)
  page.expose_function('__shaBytes',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
  page.set_content('<!doctype html><html><body></body></html>');page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});let id=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> (++id).toString(16).padStart(20,'0')+'123456789abc'});}''')
  page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').click();page.wait_for_function("document.querySelector('#jianghu-host').textContent.includes('AI capable')")
  page.locator('#jh-create').click();page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('Rev 0')")
  page.locator('#jh-gm-panel').evaluate('(e)=>e.open=true')
  field=page.locator('#jh-gm-input');strategy=page.locator('#jh-gm-strategy');output=page.locator('#jh-gm-output');confirm=page.locator('#jh-gm-confirm');ai=page.locator('#jh-gm-ai')
  def read(): return page.evaluate('__ADAPT_READ()')
  def expect(t): page.wait_for_function("t=>document.querySelector('#jh-gm-output').textContent.includes(t)",arg=t)
  def ready(): page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled")
  def calls(): return page.evaluate('__ADAPT_CALLS.length')
  def response(v,k,p): page.evaluate('raw=>window.__ADAPT_RESPONSE=raw',raw(v,k,p))
  def idle(): page.wait_for_function("!document.querySelector('#jh-gm-ai').disabled")
  baseline=read();assert strategy.input_value()=='adaptive'
  field.fill('apa selanjutnya?');page.locator('#jh-gm-contract').click();expect('World Director');assert confirm.is_disabled() and calls()==0 and read()['stateHash']==baseline['stateHash']
  page.locator('#jh-gm-propose').click();expect('advisory only');idle();assert confirm.is_disabled() and calls()==0 and read()['stateHash']==baseline['stateHash']
  ai.click();expect('advisory only');idle();assert confirm.is_disabled() and calls()==0 and read()['stateHash']==baseline['stateHash']
  field.fill('  I choose to wait for exactly three ticks.  ');page.locator('#jh-gm-contract').click();expect('focused / gameplay');expect('Included: wait');preview=output.inner_text().split('\n\n',1)[1];assert calls()==0 and read()['stateHash']==baseline['stateHash']
  response(1,'MEDITATE',{});ai.click();expect('GM_ACTION_OUTSIDE_CONTEXT');idle();assert calls()==1 and confirm.is_disabled() and read()['stateHash']==baseline['stateHash'];assert page.evaluate('__ADAPT_CALLS[0].prompt')==preview
  strategy.select_option('wide');expect('Context strategy changed');page.locator('#jh-gm-contract').click();expect('wide / gameplay');wide=output.inner_text();assert 'MEDITATE {}' in wide;ai.click();ready();expect('MEDITATE');assert calls()==2 and read()['stateHash']==baseline['stateHash'];page.locator('#jh-gm-cancel').click()
  strategy.select_option('adaptive');response(4,'CREATOR_CURRENCY',{'currency':'spirit_stones','operation':'add','amount':999});ai.click();expect('GM_ACTION_SCOPE_MISMATCH');idle();assert calls()==3 and read()['stateHash']==baseline['stateHash'];assert confirm.is_disabled()
  field.fill('cheat: grant some stones');ai.click();expect('GM_CREATOR_PERMISSION_REQUIRED');idle();assert calls()==3 and read()['stateHash']==baseline['stateHash']
  field.fill('tunggu 2 giliran');ai.click();ready();assert calls()==3;page.locator('#jh-gm-cancel').click()
  field.fill('I choose to wait for exactly three ticks.');response(1,'WAIT',{'ticks':3});ai.click();ready();assert calls()==4 and read()['stateHash']==baseline['stateHash'];confirm.click();expect('Committed:');head=read();assert head['state']['logicalTick']==baseline['state']['logicalTick']+3
  field.fill('I watch the river.');page.evaluate("window.__ADAPT_RESPONSE='NO_ACTION'");ai.click();expect('NO_ACTION');idle();assert calls()==5 and read()['stateHash']==head['stateHash']
  field.fill('I choose to wait for exactly three ticks.');response(1,'WAIT',{'ticks':3});ai.click();ready();strategy.select_option('wide');expect('Context strategy changed');assert confirm.is_disabled() and read()['stateHash']==head['stateHash'];assert calls()==6
  field.fill('I choose to wait for exactly three ticks.');page.evaluate('window.__ADAPT_DELAY=true');ai.click();page.wait_for_function('__ADAPT_PENDING!==null');assert strategy.is_disabled();page.locator('#jh-gm-stop').click();expect('GM_ABORTED');page.evaluate('raw=>{window.__ADAPT_PENDING(raw);window.__ADAPT_PENDING=null;window.__ADAPT_DELAY=false}',raw(1,'WAIT',{'ticks':3}));idle();assert calls()==7 and read()['stateHash']==head['stateHash']
  replay=page.evaluate("async()=>{const h=await __ADAPT_HELPERS.host.currentHost();return new __ADAPT_HELPERS.repo.CampaignRepository(h.storage).verifyReplay();}");assert replay['stateHash']==head['stateHash'];assert not errors,errors
  assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth+2')
  print(json.dumps({'width':width,'directorAdvisoryNoModel':True,'provider':'controlled fixture','calls':calls(),'commits':head['state']['revision']-baseline['state']['revision'],'head':head['stateHash'],'focusedBytes':len(preview.encode()),'pageErrors':errors,'status':'PASS'}),flush=True);page.close()
 browser.close()
