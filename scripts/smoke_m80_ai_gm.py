#!/usr/bin/env python3
"""Full extension UI against mock ST host with generateRaw. No real model calls."""
import hashlib, pathlib, subprocess
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
js=subprocess.run(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],capture_output=True,text=True,check=True).stdout
html='''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'''+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body><script>
window.__JH_MODEL_CALLS=[];window.__JH_MODEL_RESULT='{"version":1,"action":{"kind":"MEDITATE","payload":{}}}';window.__JH_DELAY=false;
window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'ai-m80',chat:[],mainApi:'openai',getChatCompletionModel:()=> 'mock-model',async generateRaw(opts){window.__JH_MODEL_CALLS.push(opts);if(window.__JH_DELAY)return new Promise(resolve=>{window.__JH_RESOLVE=resolve});return window.__JH_MODEL_RESULT;}};
</script><script>'''+js+'''</script></body></html>'''
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda values:list(hashlib.sha256(bytes(values)).digest()))
  page.set_content('<!doctype html><html><body></body></html>')
  page.evaluate('''() => {Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async (_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>[...crypto.getRandomValues(new Uint8Array(16))].map(v=>v.toString(16).padStart(2,'0')).join('')});}''')
  page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').click();page.wait_for_function("document.querySelector('#jianghu-host').textContent.includes('AI capable')")
  page.locator('#jh-create').click();page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('Rev 0')")
  page.locator('#jh-gm-panel').evaluate('(e)=>e.open=true')
  def fill(text): page.locator('#jh-gm-input').fill(text)
  def ai(): page.locator('#jh-gm-ai').click()
  def expect_output(text): page.wait_for_function("t=>document.querySelector('#jh-gm-output').textContent.includes(t)",arg=text,timeout=12000)
  def ready(): page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled",timeout=12000)
  def calls(n): assert page.evaluate('window.__JH_MODEL_CALLS.length')==n
  def rev(n): assert f'Rev {n}' in page.locator('#jianghu-state').inner_text()
  # Local fast path even when the AI button is used.
  fill('meditasi');ai();ready();calls(0);rev(0);page.locator('#jh-gm-cancel').click()
  # Real UI path from imported player message to model proposal to exact commit.
  page.evaluate("window.__JH_ST_CONTEXT.chat=[{is_user:true,mes:'I sit cross-legged and circulate my qi',send_date:'one'}]")
  page.locator('#jh-gm-from-chat').click();expect_output('Last player message imported');ai();ready();calls(1);rev(0)
  assert 'host AI' in page.locator('#jh-gm-output').inner_text()
  assert page.evaluate("Object.keys(window.__JH_MODEL_CALLS[0]).sort().join(',')")=='prompt,systemPrompt,trimNames'
  page.locator('#jh-gm-confirm').click();expect_output('Committed:');rev(1);calls(1)
  page.evaluate("window.__JH_ST_CONTEXT.chat.push({is_user:false,mes:'Qi circulates.',send_date:'two'})")
  page.locator('#jh-gm-from-chat').click();expect_output('Last player message imported');ai();expect_output('GM_TURN_ALREADY_COMMITTED');calls(1);rev(1)
  # Existing narrator slot consumes only committed state, not raw AI response.
  page.locator('#jh-injection').evaluate('(e)=>e.closest("details").open=true');page.locator('#jh-injection').check()
  out=page.evaluate("async()=>{const m=[{is_user:true,mes:'continue'}];await window.jianghuGenerateInterceptor(m,4096,()=>{},'normal');return await window.__JH_HOST_OUT(m)}")
  assert len(out)==2 and 'JIANGHU_STATE_READ_ONLY' in out[0]['content'];calls(1)
  # Dialogue NO_ACTION and invalid provider output.
  page.evaluate("window.__JH_MODEL_RESULT='NO_ACTION'");fill('What a beautiful mountain.');ai();expect_output('NO_ACTION');rev(1);calls(2)
  page.evaluate("window.__JH_MODEL_RESULT='invalid output'");fill('I look around carefully.');ai();expect_output('GM_INVALID_JSON');rev(1);calls(3)
  # User discards an in-flight model result. No concurrent second call.
  page.evaluate('window.__JH_DELAY=true');fill('I sit and rest for a while.');ai();page.wait_for_function('window.__JH_MODEL_CALLS.length===4');page.locator('#jh-gm-stop').click();expect_output('GM_ABORTED');rev(1)
  fill('I do another vague action.');ai();expect_output('GM_MODEL_IN_FLIGHT');calls(4)
  page.evaluate("window.__JH_RESOLVE('{\"version\":1,\"action\":{\"kind\":\"MEDITATE\",\"payload\":{}}}');window.__JH_DELAY=false")
  assert page.locator('#jh-gm-confirm').is_disabled();rev(1)
  # Change chat mid-request, without relying on CHAT_CHANGED event.
  page.evaluate('window.__JH_DELAY=true');fill('I gently circulate my qi again.');ai();page.wait_for_function('window.__JH_MODEL_CALLS.length===5');page.evaluate("window.__JH_ST_CONTEXT.chatId='different-chat';window.__JH_RESOLVE(window.__JH_MODEL_RESULT)")
  expect_output('GM_CHAT_CHANGED');assert page.locator('#jh-gm-confirm').is_disabled();rev(1)
  assert not errors,errors
  print(f'PASS M80-MOCK-{width}: local zero-call, active host proposal, commit, duplicate source rejection, narrator, no-action, malformed, cancellation, stale chat')
  page.close()
 browser.close()
print('M8.0 MOCK UI PASS; native hosts/providers NOT RUN')
