#!/usr/bin/env python3
"""Chromium real extension ESM-converted source, mock SillyTavern, not native TauriTavern."""
import pathlib,subprocess,hashlib
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
script=subprocess.run(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],capture_output=True,text=True,check=True).stdout
html='''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'''+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body><script>
window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'m42-mock',chat:[],async saveMetadata(){},eventTypes:{},eventSource:{on(){}}};
</script><script>'''+script+'''</script></body></html>'''
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850});errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__hash',lambda values:list(hashlib.sha256(bytes(values)).digest()))
  page.set_content('<!doctype html><html><body></body></html>')
  page.evaluate('''() => {Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async (_,buf)=>new Uint8Array(await window.__hash(Array.from(new Uint8Array(buf)))).buffer}});Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>{const a=crypto.getRandomValues(new Uint8Array(16));return [...a].map(x=>x.toString(16).padStart(2,'0')).join('')}})}''')
  page.set_content(html,wait_until='domcontentloaded')
  page.wait_for_selector('#jianghu-launcher',timeout=12000);page.locator('#jianghu-launcher').click()
  page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')",timeout=12000)
  page.locator('#jh-create').click();page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 0')",timeout=12000)
  page.locator('[data-kind=WAIT]').click();page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 1')",timeout=12000)
  page.locator('#jh-injection').evaluate('(e)=>e.closest("details").open=true')
  page.locator('#jh-injection').check();page.locator('#jh-public-lore').check();page.locator('#jh-ambient').check()
  assert page.locator('#jh-context-profile').input_value()=='ultra'
  assert page.locator('#jh-token-budget').input_value()=='180'
  page.locator('#jh-preview-context').click()
  page.wait_for_function("document.getElementById('jh-prompt-preview').textContent.includes('JIANGHU_STATE_READ_ONLY')",timeout=12000)
  raw=page.locator('#jh-prompt-preview').inner_text();assert 'Profile: ultra' in raw,raw
  assert 'JIANGHU_PUBLIC_LORE_DATA' not in raw,raw
  assert 'HP 100/100 Qi 100/100' in raw,raw
  # A meaningful opt-in: Balanced restores unconditional public lore selection.
  page.locator('#jh-context-profile').select_option('balanced')
  page.locator('#jh-preview-context').click()
  page.wait_for_function("document.getElementById('jh-prompt-preview').textContent.includes('Profile: balanced')",timeout=12000)
  raw=page.locator('#jh-prompt-preview').inner_text();assert 'JIANGHU_PUBLIC_LORE_DATA' in raw,raw
  # Switch back. Actual model prompt interceptor gets a routine user query.
  page.locator('#jh-context-profile').select_option('ultra')
  result=page.evaluate('''async () => {const chat=[{role:'user',content:'wait 1 tick'}];await window.jianghuGenerateInterceptor(chat,4096,()=>{},'normal');return await window.__JH_HOST_OUT(chat)}''')
  assert result and len(result)>=1, result
  if len(result)>1:
   assert result[0]['role']=='system',result
   assert 'JIANGHU_PUBLIC_LORE_DATA' not in result[0]['content'],result
   assert result[1]['content']=='wait 1 tick',result
  assert not errors,errors
  print(f'PASS M42-{width}px: Ultra default; no routine lore; Balanced compatible; GM prompt read-only; errors=0; interceptor={len(result)>1}')
  page.close()
 browser.close()
print('M4.2 CHROMIUM MOCK-HOST PASS; NATIVE TAURITAVERN NOT TESTED')
