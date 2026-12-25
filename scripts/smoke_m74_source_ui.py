#!/usr/bin/env python3
"""M7.4 mock SillyTavern browser smoke. Not native TauriTavern acceptance."""
import pathlib,subprocess,hashlib
from playwright.sync_api import sync_playwright
from browser_executable import browser_artifact_path, launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
script=subprocess.run(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],capture_output=True,text=True,check=True).stdout
html='''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'''+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body><script>
window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'m7-source-test',chat:[],async saveMetadata(){},eventTypes:{},eventSource:{on(){}}};
</script><script>'''+script+'''</script></body></html>'''
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850});page.set_default_timeout(5000);errors=[]
  print('created page',flush=True)
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
  page.set_content('<!doctype html><html><body></body></html>')
  page.evaluate('''() => {
    Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async (_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});
    Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>{
      const a=crypto.getRandomValues(new Uint8Array(16));return [...a].map(v=>v.toString(16).padStart(2,'0')).join('');
    }});
  }''')
  page.set_content(html,wait_until='domcontentloaded')
  print('loaded',flush=True)
  page.locator('#jianghu-launcher').click()
  print('launcher clicked',flush=True)
  page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')")
  page.locator('#jh-create').click()
  print('create clicked',flush=True)
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 0')")
  print('created',flush=True)
  page.locator('#jh-source-panel').evaluate('(e)=>e.open=true')
  assert page.locator('#jh-source-start option').count()==94
  page.locator('#jh-source-start').select_option('A Seat at the Table')
  page.locator('#jh-source-skills').fill('Insight|Meditation|Qi Circulation')
  page.locator('#jh-source-traits').fill('Ancient Soul Regression')
  print('attach click',flush=True)
  page.locator('#jh-source-attach').click()
  print('attach clicked',flush=True)
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 1')")
  assert page.locator('#jh-source-active').is_visible()
  assert 'Spirit Wok' in page.locator('#jh-source-item').inner_text()
  assert 'Culinary Dao' in page.locator('#jh-source-quest').inner_text()
  page.locator('#jh-source-item').select_option('Spirit Wok')
  assert page.locator('#jh-source-assign-attributes').is_enabled()
  page.locator('#jh-source-assign-attributes').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 2')")
  assert page.locator('#jh-source-assign-attributes').is_disabled()
  assert 'Allocated source base attributes' in page.locator('#jh-source-attribute-summary').inner_text()
  page.locator('#jh-source-stone-quantity').fill('7')
  page.locator('#jh-source-redeem').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 3')")
  assert 'Source Spirit Stones: 23; redeemed: 7; wallet: 257' in page.locator('#jh-source-summary').inner_text()
  print('equip click',flush=True)
  page.locator('#jh-source-equip').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 4')")
  print('track click',flush=True)
  page.locator('#jh-source-track').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 5')")
  page.locator('#jh-source-note').fill('Visited market and asked for rare spices.')
  print('note click',flush=True)
  page.locator('#jh-source-note-add').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 6')")
  assert 'Tracked quests: 1' in page.locator('#jh-source-summary').inner_text()
  assert 'player notes: 1' in page.locator('#jh-source-summary').inner_text()
  page.locator('#jh-source-practice-skill').select_option('Insight')
  for revision in [7,8,9]:
   page.locator('#jh-source-practice').click()
   page.wait_for_function(f"document.getElementById('jianghu-state').textContent.includes('Rev {revision}')")
  assert 'Insight: level 2' in page.locator('#jh-source-practice-summary').inner_text()
  page.locator('#jh-source-ability').select_option('Spirit Sense')
  page.locator('#jh-source-cast').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 10')")
  page.locator('#jh-source-progress-enable').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 11')")
  assert 'Character level 1' in page.locator('#jh-source-progress-summary').inner_text()
  page.locator('#jh-source-practice-skill').select_option('Qi Circulation')
  for revision in range(12,23):
   page.locator('#jh-source-practice').click()
   page.wait_for_function(f"document.getElementById('jianghu-state').textContent.includes('Rev {revision}')")
  assert 'Character level 2' in page.locator('#jh-source-progress-summary').inner_text()
  page.locator('#jh-source-learn-ability').select_option('Qi Ward')
  page.locator('#jh-source-learn').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 23')")
  assert 'Ability points: 0 / 1' in page.locator('#jh-source-progress-summary').inner_text()
  page.locator('#jh-source-ability').select_option('Qi Ward')
  page.locator('#jh-source-cast').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 24')")
  page.locator('#jh-source-practice-skill').select_option('Insight')
  for revision in range(25,37):
   page.locator('#jh-source-practice').click()
   page.wait_for_function(f"document.getElementById('jianghu-state').textContent.includes('Rev {revision}')")
  assert 'Character level 3' in page.locator('#jh-source-progress-summary').inner_text()
  page.locator('#jh-source-increase-attribute').select_option('spirit')
  page.locator('#jh-source-increase').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 37')")
  assert 'attribute points: 1 / 2' in page.locator('#jh-source-progress-summary').inner_text()
  page.locator('#jh-combat-cast').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 38')")
  assert 'Qi Ward: 12 HP' in page.locator('#jh-combat-summary').inner_text()
  assert 'Qi 80/100' in page.locator('#jh-combat-summary').inner_text()
  assert page.locator('#jh-combat-spar').is_enabled()
  page.locator('#jh-combat-spar').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 39')")
  assert 'Qi 50/60' in page.locator('#jh-combat-summary').inner_text()
  for rev in range(40,45):
   page.locator('[data-kind="WAIT"]').click()
   page.wait_for_function(f"document.getElementById('jianghu-state').textContent.includes('Rev {rev}')")
  assert 'Qi Ward: inactive' in page.locator('#jh-combat-summary').inner_text()
  page.locator('#jh-verify').evaluate('(e)=>e.closest("details").open=true')
  print('verify click',flush=True)
  page.locator('#jh-verify').click()
  page.wait_for_function("document.getElementById('jianghu-status').textContent.includes('verified') || document.getElementById('jianghu-status').textContent.includes('Verified')",timeout=20000)
  assert not errors,errors
  page.locator('#jh-source-combat-box').scroll_into_view_if_needed()
  if width==390:page.locator('#jh-source-combat-box').screenshot(path=str(browser_artifact_path('JIANGHU_M7_4_SOURCE_PANEL_MOBILE.png')))
  if width==1280:page.locator('#jh-source-combat-box').screenshot(path=str(browser_artifact_path('JIANGHU_M7_4_SOURCE_PANEL_DESKTOP.png')))
  print(f'PASS M7.4 SOURCE MAIN HOST UI {width}px: attach, equip, notes, progression, learn Qi Ward, cast, attribute spend, real Ward, NPC attack, expiry, replay; {len(script)} JS bytes')
  page.close()
 browser.close()
print('PASS M7.4 MAIN BROWSER SMOKE: mock host, NOT native TauriTavern')
