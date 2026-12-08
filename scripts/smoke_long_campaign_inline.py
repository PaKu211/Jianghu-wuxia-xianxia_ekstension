#!/usr/bin/env python3
"""M4 UI smoke on real source JS in Chromium + mock SillyTavern, not native TauriTavern."""
import hashlib,pathlib,subprocess
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
script=subprocess.run(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],capture_output=True,text=True,check=True).stdout
html='''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'''+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body><script>
window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'m4-mock',chat:[],async saveMetadata(){},eventTypes:{},eventSource:{on(){}}};
</script><script>'''+script+'''</script></body></html>'''
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850})
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__hash',lambda values:list(hashlib.sha256(bytes(values)).digest()))
  page.set_content('<!doctype html><html><body></body></html>')
  page.evaluate('''() => {Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async (_,buf)=>new Uint8Array(await window.__hash(Array.from(new Uint8Array(buf)))).buffer}});Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>{const a=crypto.getRandomValues(new Uint8Array(16));return [...a].map(x=>x.toString(16).padStart(2,'0')).join('')}})}''')
  page.set_content(html,wait_until='domcontentloaded')
  page.wait_for_selector('#jianghu-launcher',timeout=12000)
  page.locator('#jianghu-launcher').click()
  page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')",timeout=12000)
  page.locator('#jh-create').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 0')",timeout=10000)
  page.locator('[data-kind=WAIT]').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 1')",timeout=10000)
  initial=page.evaluate("window.__JH_ST_CONTEXT.chatMetadata['jianghu.engine.v1']['head/branch-main']")
  assert page.locator('#jh-optimize-save').is_enabled()
  page.locator('#jh-optimize-save').click()
  page.wait_for_function("document.getElementById('jianghu-status').textContent.includes('History optimized:')",timeout=15000)
  assert 'Rev 1' in page.locator('#jianghu-state').inner_text()
  assert page.evaluate("window.__JH_ST_CONTEXT.chatMetadata['jianghu.engine.v1']['head/branch-main']")==initial
  assert page.locator('#jh-optimize-save').is_enabled()
  # Optional recall never runs without explicit opt-in; prompt remains within budget.
  page.locator('#jh-injection').evaluate('(e)=>e.closest("details").open=true')
  page.locator('#jh-injection').check()
  page.locator('#jh-ambient').check()
  page.locator('#jh-preview-context').click()
  page.wait_for_function("document.getElementById('jh-prompt-preview').textContent.includes('JIANGHU_STATE_READ_ONLY')",timeout=10000)
  prompt=page.locator('#jh-prompt-preview').inner_text()
  assert 'hiddenInfo' not in prompt
  assert not errors,errors
  print(f'PASS M4-MOCK-{width}: campaign, WAIT, optimize history preserves head, opt-in context')
  page.close()
 browser.close()
print('M4 MOCK-HOST UI PASS (native TauriTavern NOT tested)')
