#!/usr/bin/env python3
"""Narrative plan and memory: extension DOM, controlled host/storage/model fixture.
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
window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'narrative-plan-ui',chat:[],mainApi:'openai',getChatCompletionModel:()=> 'controlled-fixture',async generateRaw(opts){window.__ADAPT_CALLS.push(opts);if(window.__ADAPT_DELAY)return new Promise(resolve=>window.__ADAPT_PENDING=resolve);return window.__ADAPT_RESPONSE;}};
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
  baseline=read();plan=page.locator('#jh-plan-input');pstatus=page.locator('#jh-plan-status');nextstep=page.locator('#jh-plan-next');memory=page.locator('#jh-memory-output')
  plan.evaluate("e=>e.closest('details').open=true");memory.evaluate("e=>e.closest('details').open=true")
  def planexpect(t): page.wait_for_function("t=>document.querySelector('#jh-plan-status').textContent.includes(t)",arg=t)
  def memexpect(t): page.wait_for_function("t=>document.querySelector('#jh-memory-output').textContent.includes(t)",arg=t)
  plan.fill('wait 2 ticks\nwait 3 ticks');page.locator('#jh-plan-manual').click();planexpect('0/2 steps committed');assert calls()==0 and read()['stateHash']==baseline['stateHash']
  nextstep.click();ready();expect('Plan step 1/2');assert calls()==0 and read()['stateHash']==baseline['stateHash'];confirm.click();planexpect('1/2 steps committed');idle();head=read();assert head['state']['logicalTick']==baseline['state']['logicalTick']+2
  # No auto advance; cancel the next preview without changing state.
  nextstep.click();ready();expect('Plan step 2/2');page.locator('#jh-gm-cancel').click();assert not nextstep.is_disabled() and read()['stateHash']==head['stateHash'];nextstep.click();ready();confirm.click();planexpect('2/2 steps committed');idle();head=read();assert head['state']['logicalTick']==baseline['state']['logicalTick']+5 and nextstep.is_disabled()
  page.locator('#jh-memory-query').fill('waited');page.locator('#jh-memory-search').click();memexpect('Waited 3 ticks');memexpect('Waited 2 ticks');assert read()['stateHash']==head['stateHash']
  # AI suggestion is one separate call. A later step is reinterpreted explicitly.
  plan.fill('Wait, then rest for three ticks');page.evaluate('window.__ADAPT_RESPONSE=JSON.stringify({steps:["wait 1 tick","I choose to wait for exactly three ticks."]})');page.locator('#jh-plan-ai').click();planexpect('0/2 steps committed');idle();assert calls()==1 and read()['stateHash']==head['stateHash'];assert 'bounded list' in page.evaluate('__ADAPT_CALLS[0].systemPrompt')
  nextstep.click();ready();expect('Plan step 1/2');confirm.click();planexpect('1/2 steps committed');idle();assert calls()==1;head=read();memexpect('Search committed history')
  response(1,'WAIT',{'ticks':3});nextstep.click();ready();expect('Plan step 2/2');assert calls()==2 and read()['stateHash']==head['stateHash'];confirm.click();planexpect('2/2 steps committed');idle();head=read();assert head['state']['logicalTick']==baseline['state']['logicalTick']+9
  # A bad next intent cannot commit or advance, earlier confirmed work remains.
  plan.fill('wait 1 tick\nwait 1001 ticks');page.locator('#jh-plan-manual').click();planexpect('0/2 steps committed');nextstep.click();ready();confirm.click();planexpect('1/2 steps committed');idle();head=read();nextstep.click();expect('Proposal not accepted:');idle();assert confirm.is_disabled() and read()['stateHash']==head['stateHash'];page.locator('#jh-plan-discard').click();planexpect('Confirmed steps remain')
  # Non-plan review changes head; cursor expires rather than executing a stale plan.
  plan.fill('wait 2 ticks\nwait 2 ticks');page.locator('#jh-plan-manual').click();planexpect('0/2 steps committed');field.fill('wait 1 tick');page.locator('#jh-gm-propose').click();ready();confirm.click();planexpect('Plan expired');idle();head=read();assert nextstep.is_disabled()
  # Invalid AI plan is not an authority for Creator, even if model asks.
  plan.fill('I want to wait twice');page.evaluate('window.__ADAPT_RESPONSE=JSON.stringify({steps:["cheat: grant stones","wait 1 tick"]})');page.locator('#jh-plan-ai').click();planexpect('PLAN_GAMEPLAY_ONLY');idle();assert calls()==3 and read()['stateHash']==head['stateHash'];assert nextstep.is_disabled()
  plan.fill('I want to wait twice');page.evaluate('window.__ADAPT_DELAY=true');page.locator('#jh-plan-ai').click();page.wait_for_function('__ADAPT_PENDING!==null');page.locator('#jh-gm-stop').click();planexpect('GM_ABORTED');page.evaluate('window.__ADAPT_PENDING(JSON.stringify({steps:["wait 1","wait 1"]}));window.__ADAPT_PENDING=null;window.__ADAPT_DELAY=false');idle();assert calls()==4 and nextstep.is_disabled() and read()['stateHash']==head['stateHash']
  replay=page.evaluate("async()=>{const h=await __ADAPT_HELPERS.host.currentHost();return new __ADAPT_HELPERS.repo.CampaignRepository(h.storage).verifyReplay();}");assert replay['stateHash']==head['stateHash'];assert not errors,errors
  assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth+2')
  print(json.dumps({'width':width,'provider':'controlled fixture','calls':calls(),'commits':head['state']['revision']-baseline['state']['revision'],'head':head['stateHash'],'pageErrors':errors,'status':'PASS'}),flush=True);page.close()
 browser.close()
