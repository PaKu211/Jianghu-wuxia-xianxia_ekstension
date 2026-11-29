#!/usr/bin/env python3
"""NPC resource and Foundation controls in Chromium with actual repository bridge; no native host/provider."""
from pathlib import Path
import json,os,subprocess
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node','scripts/build_inline_host_fixture.cjs'],cwd=ROOT,text=True)
script=script.replace("window.__JH_ENTRY=load('/src/index.js','/src/index.js');", "window.__STUDIO_UI=load('/src/index.js','/src/ui/creator-tools.js');")
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  process=subprocess.Popen(['node','scripts/npc_group_ui_bridge.mjs'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
  try:
   state=json.loads(process.stdout.readline())['state'];start=state['revision']
   def bridge(command):
    process.stdin.write(json.dumps(command)+'\n');process.stdin.flush();result=json.loads(process.stdout.readline());assert not result.get('error'),result;return result
   page=b.new_page(viewport={'width':width,'height':900});page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.expose_function('studioDispatch',bridge)
   html='<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><div id="root"></div><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"studio",chat:[]};window.__STUDIO_STATE='+json.dumps(state).replace('</','<\\/')+';</script><script>'+script+'</script><script>window.__UI=window.__STUDIO_UI.mountCreatorTools(document.querySelector("#root"),{getStatus:()=>({state:window.__STUDIO_STATE,busy:false,scopeKey:"studio"}),onAction:async(k,p)=>{const result=await window.studioDispatch({kind:k,payload:p});window.__STUDIO_STATE=result.state;}});</script></body></html>'
   page.set_content(html,wait_until='domcontentloaded');page.locator('[data-creator-part="studio-panel"]').evaluate('(e)=>e.open=true')
   def field(k,v):page.locator('[data-creator-field="'+k+'"]').fill(str(v))
   def select(k,v):page.locator('[data-creator-select="'+k+'"]').select_option(v)
   def action(k):
    before=page.evaluate('window.__STUDIO_STATE.revision');btn=page.locator('[data-creator-action="'+k+'"]');assert btn.is_enabled(),(k,btn.get_attribute('title'));btn.click();page.wait_for_function('n=>window.__STUDIO_STATE.revision===n',arg=before+1);page.wait_for_function('!document.querySelector("[data-creator-field=search]").disabled');return page.evaluate('window.__STUDIO_STATE')
   page.locator('[data-creator-part="npc-combat-panel"]').evaluate('(e)=>e.open=true')
   action('studio-enable')
   for slug,name in [('browser-foe-a','Browser Foe A'),('browser-foe-b','Browser Foe B'),('browser-ally','Browser Companion')]:
    field('studio-npc-id',slug);field('studio-npc-name',name);field('studio-npc-role','Wanderer');field('studio-npc-desc','Explicit test NPC');action('studio-npc-define')
   field('studio-ability-id','cloud-fist');field('studio-ability-name','Cloud Fist');field('studio-ability-desc','A physical strike.');select('studio-effect','damage_physical');field('studio-amount',1000000);field('studio-cost',0);field('studio-cooldown',1);action('studio-ability-define')
   action('npc-combat-power');action('npc-combat-enable');action('npc-tactics-enable');action('npc-social-enable');s=action('npc-group-enable');assert s['npcCombat']['party']['policy']=='jianghu-npc-group-v1'
   a,foe_b,ally='encnpc_c_browser-foe-a','encnpc_c_browser-foe-b','encnpc_c_browser-ally'
   s=action('npc-roster-enable');assert s['npcCombat']['roster']['policy']=='jianghu-npc-roster-v1'
   select('npc-profile-id',ally);select('npc-profile-realm','Qi Condensation');select('npc-profile-1','Basic Iron Fist');select('npc-profile-2','Qi Healing Circulation');s=action('npc-profile-save');assert s['npcCombat']['roster']['profiles'][ally]['realmId']=='Qi Condensation'
   select('studio-npc','browser-ally');action('studio-meet');select('npc-roster-recruit',ally);s=action('npc-roster-recruit');assert ally in s['npcCombat']['roster']['members'];assert s['actors'][ally]['maxQi']==52
   s=action('npc-training-enable');assert s['npcCombat']['cultivation']['policy']=='jianghu-npc-training-v1'
   select('npc-training-start',ally);s=action('npc-training-start');assert s['npcCombat']['cultivation']['records'][ally]['sessions']==0
   def wait(ticks):
    result=bridge({'kind':'WAIT','payload':{'ticks':ticks}})
    page.evaluate('(s)=>{window.__STUDIO_STATE=s;window.__UI.refresh();}',result['state']);return result['state']
   s=action('npc-resource-enable');assert s['npcCombat']['resources']['policy']=='jianghu-npc-resources-v1'
   def dispatch(kind,payload):
    result=bridge({'kind':kind,'payload':payload});page.evaluate('(s)=>{window.__STUDIO_STATE=s;window.__UI.refresh();}',result['state']);return result['state']
   dispatch('CREATOR_ITEM',{'itemId':'Qi Recovery Pill','operation':'add','quantity':3})
   select('npc-resource-id',ally);select('npc-resource-item','Qi Recovery Pill');field('npc-resource-quantity',2);s=action('npc-resource-give');assert s['npcCombat']['resources']['holdings'][ally]['Qi Recovery Pill']['received']==2
   dispatch('CREATOR_NPC_VITALS',{'npcId':ally,'hp':10,'qi':0});s=action('npc-resource-use');assert s['actors'][ally]['qi']==15
   field('npc-resource-quantity',1);s=action('npc-resource-return');assert s['npcCombat']['resources']['holdings'][ally]['Qi Recovery Pill']['returned']==1
   s=wait(1000);assert s['npcCombat']['cultivation']['records'][ally]['level']==25
   dispatch('CREATOR_ITEM',{'itemId':'Meridian Opening Pill','operation':'add','quantity':8})
   select('npc-resource-item','Meridian Opening Pill');field('npc-resource-quantity',8);s=action('npc-resource-give')
   for attempt in range(8):
    s=action('npc-foundation-attempt');receipt=s['npcCombat']['resources']['foundation'][ally]
    if receipt['success']:break
    s=wait(32)
   assert receipt['success'],receipt
   assert s['npcCombat']['cultivation']['records'][ally]['level']==26
   select('npc-training-start',ally);s=action('npc-training-start');s=wait(1000);assert s['npcCombat']['cultivation']['records'][ally]['level']==40
   assert 'level 40/40' in page.locator('[data-creator-part="npc-training-status"]').inner_text()
   assert 'consumed' in page.locator('[data-creator-part="npc-resource-ledger"]').inner_text()
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'NPC_RESOURCES_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
