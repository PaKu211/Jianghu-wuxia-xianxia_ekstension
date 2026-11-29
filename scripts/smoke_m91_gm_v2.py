#!/usr/bin/env python3
"""Actual extension JS and UI with a mock active host, not a real provider."""
import hashlib,os,pathlib,subprocess
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
js=subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],text=True)
html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body><script>
window.__JH_MODEL_CALLS=[];window.__JH_MODEL_RESULT='{"version":2,"action":{"kind":"SOCIAL_APPROACH","payload":{"name":"Ferry Captain Yoon","topic":"greeting"}}}';window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'m91-browser',chat:[],mainApi:'openai',getChatCompletionModel:()=> 'mock-model',async generateRaw(opts){window.__JH_MODEL_CALLS.push(opts);return window.__JH_MODEL_RESULT;}};
</script><script>'''+js+'</script></body></html>'
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850});page.set_default_timeout(15000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
  page.set_content('<!doctype html><html><body></body></html>');page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});let id=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> (++id).toString(16).padStart(20,'0')+'123456789abc'});}''')
  page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').click();page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('AI capable')")
  page.locator('#jh-create').click()
  def rev(n): page.wait_for_function("n=>document.querySelector('.jh-hud-time')?.textContent.endsWith('Rev '+n)",arg=n)
  def output(text): page.wait_for_function("t=>document.querySelector('#jh-gm-output').textContent.includes(t)",arg=text)
  def ready(): page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled")
  def calls(n): assert page.evaluate('window.__JH_MODEL_CALLS.length')==n
  rev(0);page.locator('#jh-scene-sheet').evaluate('(e)=>e.open=true');page.locator('#jh-life-enable').click();rev(1)
  page.locator('#jh-gm-panel').evaluate('(e)=>e.open=true')
  page.evaluate("window.__JH_ST_CONTEXT.chat=[{is_user:true,mes:'temui Ferry Captain Yoon',send_date:'1'}]")
  page.locator('#jh-gm-chat-review').click();ready();output('MEET_NPC');rev(1);calls(0)
  page.locator('#jh-gm-confirm').click();output('Committed:');rev(2);calls(0)
  page.evaluate("window.__JH_ST_CONTEXT.chat.push({is_user:false,mes:'The captain greets you.',send_date:'2'})")
  page.locator('#jh-gm-chat-review').click();output('GM_TURN_ALREADY_COMMITTED');rev(2);calls(0)
  page.evaluate("window.__JH_ST_CONTEXT.chat.push({is_user:true,mes:'I greet the captain with a respectful bow.',send_date:'3'})")
  page.locator('#jh-gm-chat-review').click();ready();output('SOCIAL_APPROACH');output('host AI');rev(2);calls(1)
  page.locator('#jh-gm-confirm').click();output('Committed:');rev(3);calls(1)
  assert 'familiarity 1/25' in page.locator('#jh-life-view').inner_text()
  page.locator('#jh-gm-input').fill('amati Ferry Captain Yoon');page.locator('#jh-gm-propose').click();ready();output('WORLD_LIFE_OBSERVE');page.locator('#jh-gm-cancel').click();rev(3);calls(1)
  page.locator('#jh-verify').evaluate('(e)=>e.closest("details").open=true');page.locator('#jh-verify').click();page.wait_for_function("document.getElementById('jianghu-status').textContent.toLowerCase().includes('verified')")
  assert not errors,errors;print(f'PASS M91-{width}: one-click latest action, local no-call, mock AI V2, confirmation, duplicate protection, discard and replay',flush=True);page.close()
 browser.close()
