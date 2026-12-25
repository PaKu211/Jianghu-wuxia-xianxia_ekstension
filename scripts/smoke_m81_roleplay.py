#!/usr/bin/env python3
"""M8.1 HUD, navigation and live projection in real Chromium / mock host."""
import hashlib, pathlib, subprocess, os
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
  def rev(n): page.wait_for_function("n=>document.querySelector('.jh-hud-time')?.textContent.endsWith('Rev '+n)",arg=n)
  def jump(target): page.locator(f'#jh-roleplay-nav [data-jump={target}]').click(); assert page.locator('#'+target).evaluate('(e)=>e.open')
  assert page.locator('#jianghu-state progress').count()==4
  assert page.locator('#jianghu-state progress[aria-label=HP]').get_attribute('value')=='100'
  assert 'Amber Brew Village / Market Square' in page.locator('#jianghu-state').inner_text()
  page.locator('#jh-overview').click();assert page.locator('#jianghu-panel').evaluate('(e)=>e.scrollTop===0')
  if os.environ.get('JH_M81_PREVIEWS'): page.screenshot(path=os.path.join(os.environ['JH_M81_PREVIEWS'],f'JIANGHU_M8_1_HUD_{width}.png'))
  jump('jh-character-sheet'); assert 'spirit_pill' in page.locator('#jh-character-view').inner_text()
  assert 'No source inventory attached' in page.locator('#jh-character-view').inner_text()
  jump('jh-scene-sheet'); assert 'not affection, trust, or consent' in page.locator('#jh-scene-view').inner_text()
  jump('jh-source-panel'); page.locator('#jh-source-start').select_option('A Seat at the Table');page.locator('#jh-source-skills').fill('Medical Art');page.locator('#jh-source-attach').click();rev(1)
  jump('jh-character-sheet'); assert 'Spirit Wok' in page.locator('#jh-character-view').inner_text();assert 'Medical Art' in page.locator('#jh-character-view').inner_text()
  jump('jh-source-panel');page.locator('#jh-source-item').select_option('Spirit Wok');page.locator('#jh-source-equip').click();rev(2)
  jump('jh-character-sheet');assert 'tool' in page.locator('#jh-character-view').inner_text()
  if os.environ.get('JH_M81_PREVIEWS'): page.screenshot(path=os.path.join(os.environ['JH_M81_PREVIEWS'],f'JIANGHU_M8_1_SHEET_{width}.png'))
  page.locator('[data-kind=PURCHASE]').click();rev(3);assert '230' in page.locator('#jianghu-state').inner_text();assert 'training_herb' in page.locator('#jh-character-view').inner_text()
  jump('jh-gm-panel');page.locator('#jh-gm-input').fill('wait 1 tick');page.locator('#jh-gm-ai').click();page.wait_for_function('!document.querySelector("#jh-gm-confirm").disabled');rev(3)
  page.locator('#jh-gm-confirm').click();rev(4)
  assert page.evaluate('window.__JH_MODEL_CALLS.length')==0
  assert page.locator('#jianghu-panel').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  # Chat A is cleared synchronously on event, before async loading chat B.
  page.evaluate("window.__JH_ST_CONTEXT.chatId='chat-b';window.__JH_ST_CONTEXT.chatMetadata={};window.__JH_HOST_EMIT('CHAT_CHANGED')")
  page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('No campaign')")
  assert 'Spirit Wok' not in page.locator('#jh-character-view').text_content();assert 'Jianghu Wanderer' not in page.locator('#jianghu-state').text_content()
  assert not errors,errors
  print(f'PASS M81-MOCK-{width}: HUD, source attach/equip, inventory, scene, zero-call action review, chat switch, no horizontal overflow')
  page.close()
 browser.close()
print('M8.1 mock UI PASS; native hosts NOT RUN')
