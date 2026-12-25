#!/usr/bin/env python3
"""Real extension JS in Chromium with a mock SillyTavern host, real save history."""
import pathlib, subprocess, hashlib, json
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
js=subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],text=True)
bundles=json.loads(subprocess.check_output(['node',str(ROOT/'scripts/create_m93_restock_browser_save.mjs')],text=True))
html='''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'''+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'m82b-test',chat:[],mainApi:'openai',getChatCompletionModel:()=> 'mock-model',async generateRaw(){throw Error('UNEXPECTED_MODEL_CALL')}};</script><script>'''+js+'''</script></body></html>'''
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
   page=browser.new_page(viewport={'width':width,'height':850});page.set_default_timeout(60000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.expose_function('__shaBytes',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
   page.set_content('<!doctype html><html><body></body></html>')
   page.evaluate('''() => {Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async (_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});let id=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> (++id).toString(16).padStart(20,'0')+'123456789abc'});}''')
   page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').click();page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')")
   page.locator('#jh-file').set_input_files({'name':'fixture.json','mimeType':'application/json','buffer':json.dumps(bundles).encode()});page.wait_for_function("document.getElementById('jianghu-status').textContent.includes('Save imported and verified')")
   page.locator('#jh-source-panel').evaluate('(e)=>e.open=true')
   def rev(n): page.wait_for_function("n=>document.querySelector('.jh-hud-time')?.textContent.endsWith('Rev '+n)",arg=n)
   rev(6);page.locator('#jh-source-shop-item').select_option('Qi Recovery Pill');assert '0/5 left' in page.locator('#jh-source-shop-status').inner_text();assert page.locator('#jh-source-shop-buy').is_disabled()
   page.locator('#jh-restock-enable').click();rev(7);assert 'next supply in 64 ticks' in page.locator('#jh-restock-status').inner_text();assert '0/5 left' in page.locator('#jh-source-shop-status').inner_text()
   page.locator('#jh-shop-compact').click();rev(8);assert 'compact ledger' in page.locator('#jh-restock-status').inner_text();assert '0/5 left' in page.locator('#jh-source-shop-status').inner_text();assert page.locator('#jh-shop-compact').is_disabled()
   page.locator('#jh-gm-panel').evaluate('(e)=>e.open=true');page.locator('#jh-gm-input').fill('wait 64 ticks');page.locator('#jh-gm-propose').click();page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled");page.locator('#jh-gm-confirm').click();rev(9)
   assert '5/5 left' in page.locator('#jh-source-shop-status').inner_text();assert page.locator('#jh-source-shop-buy').is_enabled();page.locator('#jh-source-shop-buy').click();rev(10);assert '4/5 left' in page.locator('#jh-source-shop-status').inner_text();assert '100' in page.locator('#jianghu-state').inner_text()
   page.locator('#jh-verify').evaluate('(e)=>e.closest("details").open=true');page.locator('#jh-verify').click();page.wait_for_function("document.getElementById('jianghu-status').textContent.toLowerCase().includes('verified')")
   assert not errors,errors;print(f'PASS G102-{width}: finite stock, compact migration, boundary, payment and replay',flush=True);page.close()
 browser.close()
