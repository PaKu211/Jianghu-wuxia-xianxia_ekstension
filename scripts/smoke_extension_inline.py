#!/usr/bin/env python3
"""End-to-end source-module UI smoke with a *mock SillyTavern host*.
Uses inline bundled actual ESM source via TS CJS transform because this sandbox
prohibits network/file navigation. No real host/WebView availability is asserted.
"""
import hashlib
import pathlib
import subprocess
from playwright.sync_api import sync_playwright
from browser_executable import browser_artifact_path, launch_chromium

ROOT=pathlib.Path(__file__).resolve().parents[1]
script=subprocess.run(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],capture_output=True,text=True,check=True).stdout
page_html='''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'''+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body>
<script>
window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'smoke-local',chat:[],async saveMetadata(){},eventTypes:{},eventSource:{on(){}}};
</script><script>'''+script+'''</script></body></html>'''
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850})
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda values:list(hashlib.sha256(bytes(values)).digest()))
  page.set_content('<!DOCTYPE html><html><head></head><body></body></html>')
  page.evaluate('''() => {
    Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async (_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});
    Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>{
      const a=crypto.getRandomValues(new Uint8Array(16));return [...a].map((v,i)=>v.toString(16).padStart(2,'0')).join('');
    }});
  }''')
  page.set_content(page_html,wait_until='domcontentloaded')
  page.wait_for_selector('#jianghu-launcher',timeout=12000)
  page.locator('#jianghu-launcher').click()
  page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')",timeout=10000)
  page.locator('#jh-create').click()
  try:
    page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 0')",timeout=8000)
  except Exception:
    print('MOCK HOST DIAGNOSTICS:',page.locator('#jianghu-status').inner_text(),page.locator('#jianghu-host').inner_text(),page.locator('#jh-diagnostics').inner_text(),page.locator('#jianghu-state').inner_text(),'errors',errors)
    raise
  page.locator('#jh-map-panel').evaluate('(e)=>e.open=true')
  page.wait_for_selector('.jh-atlas-region',timeout=15000)
  assert page.locator('.jh-atlas-region').count()==16
  assert page.locator('#jh-atlas-suggestions option').count()==346
  page.wait_for_selector('.jh-area-row button',timeout=15000)
  page.locator('.jh-area-row button').first.click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 1')",timeout=12000)
  page.locator('#jh-injection').evaluate('(e)=>e.closest("details").open=true')
  page.locator('#jh-injection').check()
  page.locator('#jh-public-lore').check()
  page.locator('#jh-preview-context').click()
  page.wait_for_function("document.getElementById('jh-prompt-preview').textContent.includes('JIANGHU_PUBLIC_LORE_DATA')",timeout=10000)
  preview=page.locator('#jh-prompt-preview').text_content()
  assert 'Committed once: MOVE_AREA' in preview,preview
  assert 'hiddenInfo' not in preview
  prompt=page.evaluate("async () => {\n    const messages=[{role:'user',content:'I look around Amber Brew Village'}];\n    await window.jianghuGenerateInterceptor(messages,4096,()=>{},'normal');\n    await window.jianghuGenerateInterceptor(messages,4096,()=>{},'normal');\n    return await window.__JH_HOST_OUT(messages);\n  }")
  assert len(prompt)==2 and prompt[0]['role']=='system',prompt
  assert prompt[0]['content'].count('[JIANGHU_STATE_READ_ONLY]')==1
  assert 'hiddenInfo' not in prompt[0]['content']
  # M2 GM gate on the actual UI bundle: dry-run does not mutate until Confirm.
  page.locator('#jh-gm-panel').evaluate('(e)=>e.open=true')
  page.locator('#jh-gm-input').fill('wait 2 ticks')
  page.locator('#jh-gm-propose').click()
  page.wait_for_function("document.getElementById('jh-gm-confirm').disabled === false",timeout=12000)
  assert page.locator('#jianghu-state').inner_text().find('Rev 1')>=0
  assert 'Nothing has been saved' in page.locator('#jh-gm-output').inner_text()
  if width == 390: page.locator('#jh-gm-panel').screenshot(path=str(browser_artifact_path('JIANGHU_ENGINE_GM_REVIEW_PREVIEW_v0.6.png')))
  page.locator('#jh-gm-confirm').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 2')",timeout=12000)
  assert page.locator('#jh-gm-confirm').is_disabled()
  assert 'Committed:' in page.locator('#jh-gm-output').inner_text()
  # v0.7: import an explicit player chat message, never auto-commit it.
  page.evaluate("window.__JH_ST_CONTEXT.chat=[{is_user:true,mes:'wait 8 ticks',send_date:'today'},{is_user:false,mes:'Narrator text',swipe_id:0}]")
  page.locator('#jh-gm-from-chat').click()
  page.wait_for_function("document.getElementById('jh-gm-input').value === 'wait 8 ticks'",timeout=12000)
  page.locator('#jh-gm-propose').click()
  page.wait_for_function("!document.getElementById('jh-gm-confirm').disabled",timeout=12000)
  assert 'Rev 2' in page.locator('#jianghu-state').inner_text()
  # Swipe changing the source assistant context must abort approval.
  page.evaluate("window.__JH_ST_CONTEXT.chat[1].swipe_id=1")
  page.locator('#jh-gm-confirm').click()
  page.wait_for_function("document.getElementById('jh-gm-output').textContent.includes('CHAT_ANCHOR_CHANGED')",timeout=12000)
  assert 'Rev 2' in page.locator('#jianghu-state').inner_text()
  # M3.1: a subsequently CONFIRMED action imported from chat binds the
  # transcript. Editing/swiping the already committed source must fork, not
  # silently leave rewards in the active branch or destroy the original.
  page.locator('#jh-gm-from-chat').click()
  page.wait_for_function("document.getElementById('jh-gm-input').value === 'wait 8 ticks'",timeout=12000)
  page.locator('#jh-gm-propose').click()
  page.wait_for_function("!document.getElementById('jh-gm-confirm').disabled",timeout=12000)
  page.locator('#jh-gm-confirm').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 3')",timeout=12000)
  assert 'Tick 11' in page.locator('#jianghu-state').inner_text()
  page.evaluate("window.__JH_ST_CONTEXT.chat[1].swipe_id=2")
  # Before the UI sync occurs, the narrator interceptor must NOT publish
  # state from an already invalidated chat-bound GM commit.
  stale=page.evaluate("async () => {const m=[{role:'user',content:'continue'}];await window.jianghuGenerateInterceptor(m,4096,()=>{},'normal');return await window.__JH_HOST_OUT(m);}")
  assert len(stale)==1,stale
  page.locator('#jh-reconcile-panel').evaluate('(e)=>e.open=true')
  page.locator('#jh-reconcile-now').click()
  page.wait_for_function("document.getElementById('jh-reconcile-result').textContent.includes('branch-rb-')",timeout=12000)
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 2')",timeout=12000)
  assert 'Tick 3' in page.locator('#jianghu-state').inner_text()
  assert page.evaluate("window.__JH_ST_CONTEXT.chatMetadata['jianghu.engine.v1']['head/branch-main'].revision") == 3
  page.wait_for_function("document.querySelector('#jh-archive-select option[value=branch-main]') !== null",timeout=10000)
  assert page.locator('#jh-export-archive').is_enabled()
  if width==390: page.locator('#jh-reconcile-panel').screenshot(path=str(browser_artifact_path('JIANGHU_ENGINE_REWIND_PREVIEW_v0.8.png')))
  # Normal manual review remains available on the new branch.
  page.locator('#jh-gm-input').fill('wait 8 ticks')
  page.locator('#jh-gm-propose').click()
  page.wait_for_function("!document.getElementById('jh-gm-confirm').disabled",timeout=12000)
  page.locator('#jh-gm-confirm').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 3')",timeout=12000)
  assert 'Tick 11' in page.locator('#jianghu-state').inner_text()
  page.locator('#jh-worldpulse-panel').evaluate('(e)=>e.open=true')
  assert page.locator('#jh-worldpulse').inner_text().strip()
  if width==390:page.locator('#jh-worldpulse-panel').screenshot(path=str(browser_artifact_path('JIANGHU_ENGINE_M3_WORLD_PULSE_PREVIEW_v0.7.png')))
  # Malicious GM payload cannot create money or change actor.
  page.locator('#jh-gm-input').fill('{"version":1,"action":{"kind":"ADMIN_GRANT","payload":{"resource":"spirit_stones","amount":999999}}}')
  page.locator('#jh-gm-propose').click()
  page.wait_for_function("document.getElementById('jh-gm-output').textContent.includes('GM_ACTION_FORBIDDEN')",timeout=12000)
  assert page.locator('#jh-gm-confirm').is_disabled()
  assert 'Rev 3' in page.locator('#jianghu-state').inner_text()
  # Fail closed if the user changes chat while a reviewed proposal is pending.
  page.locator('#jh-gm-input').fill('wait 1 tick')
  page.locator('#jh-gm-propose').click()
  page.wait_for_function("document.getElementById('jh-gm-confirm').disabled === false",timeout=12000)
  page.evaluate("window.__JH_ST_CONTEXT.chatId='another-chat'")
  page.locator('#jh-gm-confirm').click()
  page.wait_for_function("document.getElementById('jh-gm-output').textContent.includes('GM_CHAT_CHANGED')",timeout=12000)
  assert page.locator('#jh-gm-confirm').is_disabled()
  assert 'Rev 3' in page.locator('#jianghu-state').inner_text()
  assert not errors,errors
  print(f'PASS MOCK-HOST-{width}: campaign creation, map, GM review, source-bound rewind & restore; {len(script)} bytes of actual transformed JS')
  page.close()
 browser.close()
print('MOCK HOST INLINE BROWSER SMOKE PASS (NOT real host acceptance)')
