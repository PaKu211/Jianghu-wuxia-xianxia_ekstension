"""Actual UI modules, mock host. Compare stable-region DOM mutations, not app-wide latency."""
import hashlib, json, os, pathlib, subprocess, sys, statistics
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
BASE=pathlib.Path(sys.argv[1]).resolve() if len(sys.argv)>1 else None

def fixture(root):
 env={**os.environ,'JH_FIXTURE_ROOT':str(root),'JH_TEST_RENDER':'1'}
 return subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],env=env,text=True)

def run(browser,root,width,current):
 page=browser.new_page(viewport={'width':width,'height':850});errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.expose_function('__shaBytes',lambda values:list(hashlib.sha256(bytes(values)).digest()))
 page.set_content('<html></html>');page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')});}''')
 page.set_content('<html><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"g103f-test",chat:[]};</script><script>'+fixture(root)+'</script></body></html>',wait_until='domcontentloaded')
 page.locator('#jianghu-launcher').click();page.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')")
 page.locator('#jh-create').click();page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 0')",timeout=30000)
 # Wait for the normal commit's finally/render before measuring.
 page.wait_for_timeout(400)
 def measure(): return page.evaluate('''()=>{const ids=['jianghu-state','jh-character-view','jh-scene-view','jh-contract-options','jh-transit-options','jh-local-roster','jh-gift-recipient','jh-social-recipient','jh-news-recipient','jh-news-pulse','jh-trade-recipient','jh-trade-item'];const nodes=ids.map(id=>document.getElementById(id));const old=nodes.map(n=>n.firstChild);const obs=new MutationObserver(()=>{});for(const n of nodes)obs.observe(n,{childList:true,subtree:true});const start=performance.now();for(let i=0;i<100;i++)window.__JH_ENTRY.__renderForTest();const elapsed=performance.now()-start;const records=obs.takeRecords();obs.disconnect();return {elapsed_ms:elapsed,childlist_mutations:records.length,retained_nodes:nodes.filter((n,i)=>n.firstChild===old[i]).length,regions:nodes.length};}''')
 measure();measure();samples=[measure() for _ in range(7)];data={**samples[0],'elapsed_ms':statistics.median(x['elapsed_ms'] for x in samples),'samples_ms':[x['elapsed_ms'] for x in samples]};assert all(x['childlist_mutations']==0 and x['retained_nodes']==x['regions'] for x in samples),samples
 if current:
  assert data['childlist_mutations']==0,data
  assert data['retained_nodes']==data['regions'],data
  # Verify actual action changes revision and HUD node, not only cache hit.
  page.evaluate("window.__oldHUD=document.querySelector('#jianghu-state').firstChild")
  page.locator('#jh-gm-panel').evaluate('(e)=>e.open=true');page.locator('#jh-gm-input').fill('wait 2 ticks');page.locator('#jh-gm-propose').click()
  page.wait_for_function("!document.getElementById('jh-gm-confirm').disabled",timeout=30000);page.locator('#jh-gm-confirm').click()
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 1')",timeout=30000)
  assert page.evaluate("window.__oldHUD!==document.querySelector('#jianghu-state').firstChild")
  # Select helper: preserve selected value if option labels change, fallback if removed.
  # Test actual options through a fresh render, with a valid non-default choice.
  page.wait_for_timeout(300)
  result=page.evaluate('''()=>{const s=document.getElementById('jh-trade-item');s.value='spirit_pill';const old=s.options[s.selectedIndex];window.__JH_ENTRY.__renderForTest();return s.value==='spirit_pill'&&s.options[s.selectedIndex]===old;}''')
  assert result
 assert not errors,errors
 page.close();return data
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  if BASE:print(json.dumps({'version':'baseline','width':width,**run(browser,BASE,width,False)}),flush=True)
  print(json.dumps({'version':'alpha.70','width':width,**run(browser,ROOT,width,True)}),flush=True)
 browser.close()
