#!/usr/bin/env python3
"""M3.3 smoke actual extension JS, with a mock SillyTavern host in Chromium.
This is NOT native TauriTavern certification. Does not contact AI providers.
"""
import hashlib
import pathlib
import subprocess
from playwright.sync_api import sync_playwright
from browser_executable import browser_artifact_path, launch_chromium

ROOT=pathlib.Path(__file__).resolve().parents[1]
script=subprocess.run(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],capture_output=True,text=True,check=True).stdout
html='''<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'''+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body>
<script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'faction-ui-test',chat:[],async saveMetadata(){},eventTypes:{},eventSource:{on(){}}};</script>
<script>'''+script+'''</script></body></html>'''
with sync_playwright() as p:
    browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in (390,1280):
        page=browser.new_page(viewport={'width':width,'height':860})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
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
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 0')",timeout=15000)
        page.locator('#jh-factions-panel').evaluate('(e)=>e.open=true')
        assert page.locator('#jh-gift-recipient option[value="Noh Su-Ah"]').count()==1
        assert page.locator('#jh-gift-recipient option[value="Herb Brother Sol"]').count()==0
        page.locator('#jh-gift-recipient').select_option('Noh Su-Ah')
        page.locator('#jh-gift-amount').fill('20')
        page.locator('#jh-gift-stones').click()
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 1')",timeout=15000)
        summary=page.locator('#jh-economy-summary').inner_text()
        assert 'Spent (recorded): 20 Spirit Stones' in summary,summary
        assert 'Celestial Pill Tower: support 2/30' in summary,summary
        assert 'Tick 1: gave 20 Spirit Stones to Noh Su-Ah' in summary,summary
        assert '230' in page.locator('#jianghu-state').inner_text()
        if width==390:page.locator('#jh-factions-panel').screenshot(path=str(browser_artifact_path('JIANGHU_ENGINE_FACTION_ECONOMY_PREVIEW_v0.10.png')))
        page.locator('#jh-gift-recipient').select_option('Noh Su-Ah')
        page.locator('#jh-gift-stones').click()
        page.wait_for_function("document.getElementById('jianghu-status').textContent.includes('GIFT_FACTION_COOLDOWN')",timeout=10000)
        assert 'Rev 1' in page.locator('#jianghu-state').inner_text()
        assert 'Spent (recorded): 20 Spirit Stones' in page.locator('#jh-economy-summary').inner_text()
        assert not errors,errors
        print(f'PASS FACTION-MOCK-{width}: exactly-once gift, correct source NPC, 20 Spirit Stones spent, 2 support, cooldown and no JS errors',flush=True)
        page.close()
    browser.close()
print('M3.3 FACTION UI CHROMIUM MOCK HOST PASS; not TauriTavern native acceptance',flush=True)
