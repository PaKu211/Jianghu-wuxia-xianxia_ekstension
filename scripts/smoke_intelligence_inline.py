#!/usr/bin/env python3
"""Real extension source in mocked host; do NOT claim native TauriTavern results."""
import hashlib,pathlib,subprocess
from playwright.sync_api import sync_playwright
from browser_executable import browser_artifact_path, launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
script=subprocess.run(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],capture_output=True,text=True,check=True).stdout
html='''<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'''+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body>
<script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'intelligence-ui-test',chat:[],async saveMetadata(){},eventTypes:{},eventSource:{on(){}}};</script>
<script>'''+script+'''</script></body></html>'''
with sync_playwright() as p:
    browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in (390,1280):
        page=browser.new_page(viewport={'width':width,'height':950})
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
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 0')",timeout=12000)
        page.locator('#jh-intelligence-panel').evaluate('(e)=>e.open=true')
        assert page.locator('#jh-negotiate').is_disabled()
        assert page.locator('#jh-share-report').is_disabled()
        page.locator('#jh-npc-panel').evaluate('(e)=>e.open=true')
        page.locator('#jh-local-roster button[data-npc="Noh Su-Ah"]').click()
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 1')",timeout=12000)
        page.locator('#jh-social-panel').evaluate('(e)=>e.open=true')
        page.locator('#jh-social-recipient').select_option('Noh Su-Ah')
        page.locator('#jh-social-topic').select_option('trade')
        page.locator('#jh-social-approach').click()
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 2')",timeout=12000)
        page.locator('#jh-trade-recipient').select_option('Noh Su-Ah')
        page.locator('#jh-trade-item').select_option('training_herb')
        page.locator('#jh-trade-quantity').fill('1')
        page.locator('#jh-trade-offer').fill('15')
        page.locator('#jh-negotiate').click()
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 3')",timeout=12000)
        assert 'BELOW_REFERENCE' in page.locator('#jh-trade-summary').inner_text()
        assert '250' in page.locator('#jianghu-state').inner_text() # no money removed
        assert page.locator('#jh-actions button[data-kind="WAIT"]').is_enabled() # regression
        # One wait to arrive at a faction pulse while Noh returns to Main Market.
        page.locator('#jh-actions button[data-kind="WAIT"]').evaluate('(b)=>b.dataset.payload=JSON.stringify({ticks:29})')
        page.locator('#jh-actions button[data-kind="WAIT"]').click()
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 4')",timeout=12000)
        assert 'Tick 32' in page.locator('#jianghu-state').inner_text()
        assert page.locator('#jh-news-pulse option').count()==2
        assert page.locator('#jh-news-recipient option[value="Noh Su-Ah"]').count()==1
        page.locator('#jh-news-recipient').select_option('Noh Su-Ah')
        page.locator('#jh-news-pulse').select_option('pulse-32-f')
        page.locator('#jh-share-report').click()
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 5')",timeout=12000)
        assert 'PLAYER_REPORT' in page.locator('#jh-news-summary').inner_text()
        assert 'MAY_DISCUSS_REPORTED_PRESENCE' in page.locator('#jh-npc-intents').inner_text()
        page.locator('#jh-ambient').evaluate('(e)=>e.closest("details").open=true')
        page.locator('#jh-ambient').check()
        page.locator('#jh-context-profile').select_option('balanced')
        page.locator('#jh-token-budget').select_option('600')
        page.locator('#jh-preview-context').click()
        page.wait_for_function("document.getElementById('jh-prompt-preview').textContent.includes('Unverified local report')",timeout=12000)
        if width==390:page.locator('#jh-intelligence-panel').screenshot(path=str(browser_artifact_path('JIANGHU_ENGINE_NPC_INTELLIGENCE_PREVIEW_v0.12.png')))
        assert not errors,errors
        print(f'PASS M3.5-MOCK-{width}: merchant conversation, nonbinding quote, local public report, intent hint, opt-in prompt, and no page errors',flush=True)
        page.close()
    browser.close()
print('M3.5 INTELLIGENCE UI CHROMIUM MOCK HOST PASS; native TauriTavern NOT tested',flush=True)
