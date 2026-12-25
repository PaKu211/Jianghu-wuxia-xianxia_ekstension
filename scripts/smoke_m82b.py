#!/usr/bin/env python3
"""Real extension JS in Chromium with a mock SillyTavern host, real save history."""
import pathlib, subprocess, hashlib, json
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
js=subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],text=True)
bundles=json.loads(subprocess.check_output(['node',str(ROOT/'scripts/create_m82b_browser_save.mjs')],text=True))
html='''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'''+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'m82b-test',chat:[],mainApi:'openai',getChatCompletionModel:()=> 'mock-model',async generateRaw(){throw Error('UNEXPECTED_MODEL_CALL')}};</script><script>'''+js+'''</script></body></html>'''
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
   page=browser.new_page(viewport={'width':width,'height':850});page.set_default_timeout(20000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.expose_function('__shaBytes',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
   page.set_content('<!doctype html><html><body></body></html>')
   page.evaluate('''() => {Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async (_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});let id=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> (++id).toString(16).padStart(20,'0')+'123456789abc'});}''')
   page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').click();page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')")
   page.locator('#jh-file').set_input_files({'name':'fixture.json','mimeType':'application/json','buffer':json.dumps(bundles).encode()});page.wait_for_function("document.getElementById('jianghu-status').textContent.includes('Save imported and verified')")
   page.locator('#jh-source-panel').evaluate('(e)=>e.open=true')
   def rev(n): page.wait_for_function("n=>document.querySelector('.jh-hud-time')?.textContent.endsWith('Rev '+n)",arg=n)
   rev(4);page.locator('#jh-source-shop-item').select_option('Qi Recovery Pill')
   page.locator('#jh-source-shop-qty').fill('4');assert page.locator('#jh-source-shop-buy').is_disabled()
   page.locator('#jh-source-shop-qty').fill('2');assert page.locator('#jh-source-shop-buy').is_enabled()
   assert 'Selected total: 50' in page.locator('#jh-source-shop-status').inner_text()
   page.locator('#jh-source-shop-buy').click();rev(5);assert 'Purchased 2 Qi Recovery Pill' in page.locator('#jianghu-status').inner_text()
   assert '3/5 left' in page.locator('#jh-source-shop-status').inner_text()
   page.locator('#jh-source-consumable').select_option('Qi Recovery Pill');page.locator('#jh-source-consume').click();rev(6)
   assert page.locator('#jianghu-state progress[aria-label=Qi]').get_attribute('value')=='100'
   assert page.locator('#jh-source-consume').is_disabled()
   page.locator('#jh-verify').evaluate('(e)=>e.closest("details").open=true');page.locator('#jh-verify').click();page.wait_for_function("document.getElementById('jianghu-status').textContent.toLowerCase().includes('verified')")
   assert not errors,errors
   print(f'PASS M82B-shop-{width}: selected total, invalid quantity, wallet debit, stock, pill consumption and replay',flush=True);page.close()
 browser.close()
