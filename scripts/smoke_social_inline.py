#!/usr/bin/env python3
"""M3.4 actual extension ESM converted into one Chromium mock-host fixture.
This validates browser interaction on mobile and desktop, NOT native TauriTavern.
"""
import hashlib,pathlib,subprocess
from playwright.sync_api import sync_playwright
from browser_executable import browser_artifact_path, launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
script=subprocess.run(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],capture_output=True,text=True,check=True).stdout
html='''<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'''+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body>
<script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'social-ui-test',chat:[],async saveMetadata(){},eventTypes:{},eventSource:{on(){}}};</script>
<script>'''+script+'''</script></body></html>'''
with sync_playwright() as p:
    browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in (390,1280):
        page=browser.new_page(viewport={'width':width,'height':900})
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.expose_function('__shaBytes',lambda values:list(hashlib.sha256(bytes(values)).digest()))
        page.set_content('<!doctype html><html><body></body></html>')
        page.evaluate('''() => {
          Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});
          Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('')});
        }''')
        page.set_content(html,wait_until='domcontentloaded')
        page.locator('#jianghu-launcher').click(timeout=10000)
        page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')",timeout=12000)
        page.locator('#jh-start-location').select_option('Spirit Herb Market')
        page.locator('#jh-create').click()
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 0')",timeout=16000)
        page.locator('#jh-social-panel').evaluate('(e)=>e.open=true')
        assert page.locator('#jh-social-approach').is_disabled()
        page.locator('#jh-npc-panel').evaluate('(e)=>e.open=true')
        page.locator('#jh-local-roster button[data-npc="Noh Su-Ah"]').click()
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 1')",timeout=16000)
        assert page.locator('#jh-social-recipient option[value="Noh Su-Ah"]').count()==1
        page.locator('#jh-social-recipient').select_option('Noh Su-Ah')
        page.locator('#jh-social-topic').select_option('trade')
        page.locator('#jh-social-approach').click()
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 2')",timeout=16000)
        assert 'WILL_DISCUSS (simulated; no promise)' in page.locator('#jh-social-summary').inner_text()
        assert '250' in page.locator('#jianghu-state').inner_text()
        if width==390:page.locator('#jh-social-panel').screenshot(path=str(browser_artifact_path('JIANGHU_ENGINE_SOCIAL_PREVIEW_v0.11.png')))
        page.locator('#jh-social-recipient').select_option('Noh Su-Ah')
        page.locator('#jh-social-approach').click()
        page.wait_for_function("document.getElementById('jianghu-status').textContent.includes('SOCIAL_COOLDOWN')",timeout=12000)
        assert 'Rev 2' in page.locator('#jianghu-state').inner_text()
        page.locator('#jh-actions button[data-kind="WAIT"]').click()
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 3')",timeout=16000)
        # Three more ticks complete the 4 tick cooldown window.
        for revision in (4,5,6):
            page.locator('#jh-actions button[data-kind="WAIT"]').click()
            page.wait_for_function(f"document.getElementById('jianghu-state').textContent.includes('Rev {revision}')",timeout=16000)
        page.locator('#jh-social-recipient').select_option('Noh Su-Ah')
        page.locator('#jh-social-topic').select_option('audience')
        page.locator('#jh-social-approach').click()
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 7')",timeout=16000)
        assert 'DEFERRED (simulated; no promise)' in page.locator('#jh-social-summary').inner_text()
        page.locator('#jh-ambient').evaluate('(e)=>e.closest("details").open=true')
        page.locator('#jh-ambient').check()
        page.locator('#jh-context-profile').select_option('balanced')
        page.locator('#jh-token-budget').select_option('600')
        page.locator('#jh-preview-context').click()
        page.wait_for_function("document.getElementById('jh-prompt-preview').textContent.includes('Simulated local conversation cue')",timeout=16000)
        assert not errors,errors
        print(f'PASS SOCIAL-MOCK-{width}: visible NPC, meeting gate, trade discussion, cooldown, tentative audience, prompt and no page errors',flush=True)
        page.close()
    browser.close()
print('M3.4 SOCIAL UI CHROMIUM MOCK HOST PASS; native TauriTavern NOT tested',flush=True)
