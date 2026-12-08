#!/usr/bin/env python3
"""Focused real-extension mock-host test. Imports an actual kernel-created fork.
No claim of native TauriTavern or full parent-lineage verification in the browser.
"""
import pathlib, subprocess, hashlib, json, os
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
script=subprocess.run(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],capture_output=True,text=True,check=True).stdout
bundle=subprocess.run(['node',str(ROOT/'scripts/create_m75_browser_save.mjs')],capture_output=True,text=True,check=True).stdout
rev=json.loads(bundle)['bundle']['commits'][0]['state']['revision']
html='''<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'''+(ROOT/'src/ui/style.css').read_text()+'''</style></head><body><script>
window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'m75-combat-test',chat:[],async saveMetadata(){},eventTypes:{},eventSource:{on(){}}};
</script><script>'''+script+'''</script></body></html>'''
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850});page.set_default_timeout(15000);errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__shaBytes',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
  page.set_content('<!doctype html><html><body></body></html>')
  page.evaluate('''() => {
    Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async (_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});
    let id=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> (++id).toString(16).padStart(20,'0')+'123456789abc'});
  }''')
  page.set_content(html,wait_until='domcontentloaded')
  page.locator('#jianghu-launcher').click()
  page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')")
  page.locator('#jh-file').set_input_files({'name':'test-fork.json','mimeType':'application/json','buffer':bundle.encode()})
  page.wait_for_function("document.getElementById('jianghu-status').textContent.includes('Save imported and verified')")
  def at(r): page.wait_for_function(f"document.getElementById('jianghu-state').textContent.includes('Rev {r}')")
  at(rev)
  page.locator('#jh-source-panel').evaluate('(e)=>e.open=true')
  page.locator('#jh-source-ability').select_option('Qi Reinforcement')
  page.locator('#jh-combat-cast').click();at(rev+1)
  assert 'Reinforcement: -3' in page.locator('#jh-combat-summary').inner_text()
  page.locator('#jh-combat-spar').click();at(rev+2)
  assert 'Qi 50/60' in page.locator('#jh-combat-summary').inner_text()
  page.locator('#jh-source-ability').select_option('Qi Healing Circulation')
  page.locator('#jh-combat-cast').click();at(rev+3)
  assert 'Player HP 100/100 · Qi 70/100' in page.locator('#jh-combat-summary').inner_text()
  page.locator('#jh-combat-cast').click()
  page.wait_for_function("document.getElementById('jianghu-status').textContent.includes('ABILITY_COOLDOWN')")
  at(rev+3)
  page.locator('#jh-source-ability').select_option('Ice Prison Bind')
  page.locator('#jh-combat-target').select_option('npc_001')
  page.locator('#jh-combat-cast').click();at(rev+4)
  summary=page.locator('#jh-combat-summary').inner_text()
  assert 'Qi 40/100' in summary,summary
  assert 'Reinforcement: -3' not in summary,summary
  page.locator('#jh-verify').evaluate('(e)=>e.closest("details").open=true')
  page.locator('#jh-verify').click()
  page.wait_for_function("document.getElementById('jianghu-status').textContent.toLowerCase().includes('verified')")
  assert not errors,errors
  page.locator('#jh-source-combat-box').scroll_into_view_if_needed()
  out=os.getenv('JH_M75_SCREENSHOT_DIR')
  if out: page.locator('#jh-source-combat-box').screenshot(path=str(pathlib.Path(out)/f'JIANGHU_M7_5_COMBAT_{width}.png'))
  print(f'PASS M7.5 focused browser {width}px: real fork import, Reinforcement, NPC attack, healing, Ice Bind, cooldown denial, replay',flush=True)
  page.close()
 browser.close()
