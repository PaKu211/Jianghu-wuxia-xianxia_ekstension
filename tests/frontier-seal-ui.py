#!/usr/bin/env python3
"""Frontier defense UI, real Node repository bridge, desktop and mobile Chromium. Not native hosts."""
from pathlib import Path
import json,os,subprocess
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node','scripts/build_inline_host_fixture.cjs'],cwd=ROOT,text=True).replace("window.__JH_ENTRY=load('/src/index.js','/src/index.js');", "window.__STUDIO_UI=load('/src/index.js','/src/ui/creator-tools.js');")
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  process=subprocess.Popen(['node','scripts/frontier_defense_ui_bridge.mjs'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
  try:
   print('START viewport',width,flush=True)
   state=json.loads(process.stdout.readline())['state'];start=state['revision']
   def bridge(command):
    process.stdin.write(json.dumps(command)+'\n');process.stdin.flush();result=json.loads(process.stdout.readline());assert not result.get('error'),result;return result
   page=b.new_page(viewport={'width':width,'height':900});page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.expose_function('studioDispatch',bridge)
   html='<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><div id="jianghu-panel"><div id="root"></div></div><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"studio",chat:[]};window.__STUDIO_STATE='+json.dumps(state).replace('</','<\\/')+';</script><script>'+script+'</script><script>window.__UI=window.__STUDIO_UI.mountCreatorTools(document.querySelector("#root"),{getStatus:()=>({state:window.__STUDIO_STATE,busy:false,scopeKey:"studio"}),onAction:async(k,p)=>{const result=await window.studioDispatch({kind:k,payload:p});window.__STUDIO_STATE=result.state;}});</script></body></html>'
   print('SET CONTENT',width,flush=True)
   page.set_content(html,wait_until='domcontentloaded')
   panel=page.locator('[data-creator-part="director-panel"]');panel.evaluate('(e)=>e.open=true')
   def part(k):return page.locator('[data-creator-part="'+k+'"]')
   def action(k):
    print('ACTION',k,flush=True)
    before=page.evaluate('window.__STUDIO_STATE.revision');btn=page.locator('[data-creator-action="'+k+'"]');assert btn.is_enabled(),(k,btn.get_attribute('title'));btn.click();page.wait_for_function('n=>window.__STUDIO_STATE.revision===n',arg=before+1);page.wait_for_function('!document.querySelector("[data-creator-field=search]").disabled');return page.evaluate('window.__STUDIO_STATE')
   def dispatch(kind,payload):
    result=bridge({'kind':kind,'payload':payload});page.evaluate('(s)=>{window.__STUDIO_STATE=s;window.__UI.refresh();}',result['state']);return result['state']
   page.wait_for_function("document.querySelector('[data-creator-part=trigger-status]').textContent.includes('enabled')")
   def update(q):
    print('UPDATE',q,flush=True)
    result=bridge(q);page.evaluate('(s)=>{window.__STUDIO_STATE=s;window.__UI.refresh();}',result['state']);return result['state']
   beforeFort=state;page.locator('[data-creator-select=trigger-quest]').select_option('Frontier Siege')
   assert '0/3' in part('local-work-status').inner_text();action('local-work-fort-brief');assert '1/3' in part('local-work-status').inner_text()
   update({'courtyard':True});action('local-work-fort-drill');assert '2/3' in part('local-work-status').inner_text()
   update({'gate':True});s=action('local-work-fort-gate-check');assert '3/3' in part('local-work-status').inner_text()
   assert 'Defend the frontier wall: pending' in part('resolution-detail').inner_text()
   assert s['wallets']==beforeFort['wallets'] and s['sourceSystems']['inventory']==beforeFort['sourceSystems']['inventory']
   assert s['actors']['pc_001']['hp']==beforeFort['actors']['pc_001']['hp']-3
   update({'dusk':True});s=action('frontier-begin');assert s['npcCombat']['active']['npcId']=='encnpc_s_frontier-v1';assert 'Vanguard HP:' in part('frontier-status').inner_text()
   assert page.locator('[data-creator-action=frontier-yield]').is_disabled()
   for _ in range(40):
    if not s['npcCombat']['active']:break
    s=action('frontier-strike')
   assert s['npcCombat']['frontier']['closed']['status']=='repelled',s['npcCombat']['frontier']
   if s['npcCombat']['frontier']['watch'] is None:
    assert 'Defend the frontier wall: pending' in part('resolution-detail').inner_text()
    s=action('frontier-watch')
   assert s['npcCombat']['frontier']['watch']['status']=='held'
   assert 'frontier-defended' in part('resolution-detail').inner_text()
   assert s['wallets']==beforeFort['wallets'] and s['sourceSystems']['inventory']==beforeFort['sourceSystems']['inventory']
   s=action('seal-inspect');assert 'Local exterior support disturbance observed' in part('seal-status').inner_text()
   before=s
   if width==390:
    s=action('seal-conceal');assert 'Keep observation private recorded' in part('seal-status').inner_text();assert s['wallets']==before['wallets']
   else:
    if s['wallets']['pc_001']['spirit_stones']<4:s=dispatch('CREATOR_CURRENCY',{'currency':'spirit_stones','operation':'set','amount':4})
    before=s;s=action('seal-repair');assert 'Reinforce local ward support recorded' in part('seal-status').inner_text();assert s['wallets']['pc_001']['spirit_stones']==before['wallets']['pc_001']['spirit_stones']-4;assert s['actors']['pc_001']['qi']==before['actors']['pc_001']['qi']-12
   assert 'seal-local-decision' in part('resolution-detail').inner_text()
   print('VERIFY',width,flush=True)
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2 || document.querySelector("#jianghu-panel").scrollWidth>document.querySelector("#jianghu-panel").clientWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'FRONTIER_SEAL_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
