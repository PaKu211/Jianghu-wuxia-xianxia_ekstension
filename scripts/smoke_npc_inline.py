#!/usr/bin/env python3
"""M3.2 actual extension JS UI in Chromium with mock SillyTavern, networkless.
Not TauriTavern device certification; screenshots are genuine UI of code under test.
"""
import hashlib,pathlib,subprocess
from playwright.sync_api import sync_playwright
from browser_executable import browser_artifact_path, launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
script=subprocess.run(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],capture_output=True,text=True,check=True).stdout
html='''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'''+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body><script>
window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'npc-smoke',chat:[],async saveMetadata(){},eventTypes:{},eventSource:{on(){}}};
</script><script>'''+script+'''</script></body></html>'''
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':840});errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda values:list(hashlib.sha256(bytes(values)).digest()))
  page.set_content('<!doctype html><html><body></body></html>')
  page.evaluate('''() => {
    Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async (_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});
    Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('')});
  }''')
  page.set_content(html,wait_until='domcontentloaded')
  page.wait_for_selector('#jianghu-launcher',timeout=15000)
  page.locator('#jianghu-launcher').click()
  page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')",timeout=12000)
  page.locator('#jh-create').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 0')",timeout=12000)
  page.locator('#jh-npc-panel').evaluate('(e)=>e.open=true')
  btn=page.locator('#jh-local-roster button[data-npc="Ferry Captain Yoon"]')
  btn.wait_for(timeout=8000)
  assert page.locator('#jh-local-roster').inner_text().find('Brew Sister Yoon')==-1
  btn.click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 1')",timeout=12000)
  assert 'met 1×' in page.locator('#jh-local-roster').inner_text()
  page.locator('#jh-gm-panel').evaluate('(e)=>e.open=true')
  page.locator('#jh-gm-input').fill('wait 15 ticks')
  page.locator('#jh-gm-propose').click()
  page.wait_for_function("!document.getElementById('jh-gm-confirm').disabled",timeout=12000)
  page.locator('#jh-gm-confirm').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Tick 16')",timeout=12000)
  roster=page.locator('#jh-local-roster').inner_text()
  assert 'Brew Sister Yoon' in roster,roster
  assert 'simulated visit' in roster,roster
  assert page.locator('#jh-local-roster button[data-npc="Ferry Captain Yoon"]').count()==0
  if width==390:
    page.locator('#jh-npc-panel').screenshot(path=str(browser_artifact_path('JIANGHU_ENGINE_NPC_ROUTINES_PREVIEW_v0.9.png')))
  page.locator('#jh-local-roster button[data-npc="Brew Sister Yoon"]').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 3')",timeout=12000)
  assert 'met 1×' in page.locator('#jh-local-roster').inner_text()
  page.locator('#jh-ambient').evaluate('(e)=>e.closest("details").open=true')
  page.locator('#jh-ambient').check()
  page.locator('#jh-context-profile').select_option('balanced')
  page.locator('#jh-preview-context').click()
  page.wait_for_function("document.getElementById('jh-prompt-preview').textContent.includes('Previously met here')",timeout=10000)
  txt=page.locator('#jh-prompt-preview').inner_text()
  assert 'not relationship proof' in txt
  assert 'hiddenInfo' not in txt
  assert not errors,errors
  print(f'PASS NPC-MOCK-{width}: encounter, 16-tick schedule, new co-presence, memory and bounded prompt; no browser JS errors')
  page.close()
 browser.close()
print('M3.2 NPC UI BROWSER SMOKE PASS — Chromium mock host only')
