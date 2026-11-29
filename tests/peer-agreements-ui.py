#!/usr/bin/env python3
"""NPC autonomous peer market and eyewitness controls in Chromium with actual repository bridge; no native host/provider."""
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
  process=subprocess.Popen(['node','scripts/npc_activity_ui_bridge.mjs'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
  try:
   state=json.loads(process.stdout.readline())['state'];start=state['revision']
   def bridge(command):
    process.stdin.write(json.dumps(command)+'\n');process.stdin.flush();result=json.loads(process.stdout.readline());assert not result.get('error'),result;return result
   page=b.new_page(viewport={'width':width,'height':900});page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.expose_function('studioDispatch',bridge)
   html='<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><div id="jianghu-panel"><div id="root"></div></div><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"studio",chat:[]};window.__STUDIO_STATE='+json.dumps(state).replace('</','<\\/')+';</script><script>'+script+'</script><script>window.__UI=window.__STUDIO_UI.mountCreatorTools(document.querySelector("#root"),{getStatus:()=>({state:window.__STUDIO_STATE,busy:false,scopeKey:"studio"}),onAction:async(k,p)=>{const result=await window.studioDispatch({kind:k,payload:p});window.__STUDIO_STATE=result.state;}});</script></body></html>'
   page.set_content(html,wait_until='domcontentloaded');page.locator('[data-creator-part="studio-panel"]').evaluate('(e)=>e.open=true')
   def field(k,v):page.locator('[data-creator-field="'+k+'"]').fill(str(v))
   def select(k,v):page.locator('[data-creator-select="'+k+'"]').select_option(v)
   def action(k):
    before=page.evaluate('window.__STUDIO_STATE.revision');btn=page.locator('[data-creator-action="'+k+'"]');assert btn.is_enabled(),(k,btn.get_attribute('title'));btn.click();page.wait_for_function('n=>window.__STUDIO_STATE.revision===n',arg=before+1);page.wait_for_function('!document.querySelector("[data-creator-field=search]").disabled');return page.evaluate('window.__STUDIO_STATE')
   page.locator('[data-creator-part="npc-combat-panel"]').evaluate('(e)=>e.open=true')
   def dispatch(kind,payload):
    result=bridge({'kind':kind,'payload':payload});page.evaluate('(s)=>{window.__STUDIO_STATE=s;window.__UI.refresh();}',result['state']);return result['state']
   def wait(ticks):return dispatch('WAIT',{'ticks':ticks})
   dispatch('MOVE_AREA',{'toArea':'Market Square'});dispatch('MOVE_AREA',{'toArea':'Spring Path'})
   action('studio-enable')
   field('studio-npc-id','browser-worker');field('studio-npc-name','Browser Worker');field('studio-npc-role','Wanderer');field('studio-npc-desc','Explicit test NPC');action('studio-npc-define')
   action('npc-combat-power');action('npc-combat-enable');action('npc-tactics-enable');action('npc-social-enable');action('npc-witnesses-enable');assert 'enabled' in page.locator('[data-creator-part="npc-witnesses-status"]').inner_text();action('npc-group-enable');action('npc-roster-enable')
   ally='encnpc_c_browser-worker'
   select('npc-profile-id',ally);select('npc-profile-realm','Qi Condensation');action('npc-profile-save')
   select('studio-npc','browser-worker');action('studio-meet');select('npc-roster-recruit',ally);action('npc-roster-recruit')
   action('npc-training-enable');select('npc-training-start',ally);action('npc-training-start');action('npc-resource-enable');s=action('npc-activity-enable');assert s['npcCombat']['activity']['policy']=='jianghu-npc-activity-v1'
   select('npc-activity-start',ally);s=action('npc-activity-start');s=wait(15);assert s['npcCombat']['activity']['records'][ally]['credit']==15;s=wait(1);assert s['npcCombat']['activity']['records'][ally]['harvested']==1
   s=wait(128);assert s['npcCombat']['activity']['records'][ally]['harvested']==3;assert s['npcCombat']['cultivation']['records'][ally]['sessions']==0
   select('npc-trade-id',ally);field('npc-trade-quantity',3);s=action('npc-trade-buy');assert s['npcCombat']['activity']['records'][ally]['herbsSold']==3
   s=wait(128);field('npc-trade-quantity',2);s=action('npc-trade-buy');assert s['npcCombat']['activity']['records'][ally]['herbsSold']==5
   field('studio-npc-id','browser-seller');field('studio-npc-name','Browser Seller');field('studio-npc-role','Wanderer');field('studio-npc-desc','Explicit seller fixture');action('studio-npc-define')
   seller='encnpc_c_browser-seller';select('npc-profile-id',seller);select('npc-profile-realm','Qi Condensation');action('npc-profile-save');select('studio-npc','browser-seller');action('studio-meet');select('npc-roster-recruit',seller);action('npc-roster-recruit');select('npc-activity-start',seller);action('npc-activity-start');select('npc-activity-pause',seller);action('npc-activity-pause')
   dispatch('CREATOR_ITEM',{'itemId':'Healing Qi Pill','operation':'add','quantity':3});dispatch('NPC_RESOURCE_GIVE',{'npcId':seller,'itemId':'Healing Qi Pill','quantity':3});s=action('npc-market-enable');wallet=s['wallets']['pc_001']['spirit_stones'];s=action('peer-agreement-enable');s=action('peer-agreement-archive');assert 'Rolling archive' in page.locator('[data-creator-part="peer-agreement-status"]').inner_text()
   select('peer-agreement-buyer',ally);select('peer-agreement-seller',seller);select('peer-agreement-item','Healing Qi Pill');s=action('peer-agreement-offer');assert s['npcCombat']['activity']['market']['agreements']['records'][-1]['status']=='offered'
   s=action('peer-agreement-resolve');assert s['npcCombat']['activity']['market']['agreements']['records'][-1]['status']=='completed';assert s['wallets']['pc_001']['spirit_stones']==wallet;assert 'completed' in page.locator('[data-creator-part="peer-agreement-status"]').inner_text()
   select('npc-trade-id',seller);assert '15 Spirit Stones' in page.locator('[data-creator-part="npc-trade-status"]').inner_text();select('npc-trade-id',ally);assert '0 Spirit Stones' in page.locator('[data-creator-part="npc-trade-status"]').inner_text()
   dispatch('WORLD_EXPEDITION_ENABLE',{});dispatch('NPC_NETWORK_ENABLE',{});dispatch('REGIONAL_AGRICULTURE_ENABLE',{});dispatch('PROCEDURAL_STORY_ENABLE',{});dispatch('STORY_DESIGNER_MODE',{'manual':True});page.locator('[data-creator-part="director-panel"]').evaluate('(e)=>e.open=true');action('negotiated-enable');wait(96)
   s=action('peer-agreement-offer');candidate=page.locator('[data-creator-select="designer-candidate"] option[value^="negotiation:"]').get_attribute('value');select('designer-candidate',candidate);action('designer-publish');action('story-accept');s=action('story-perform');assert s['npcCombat']['activity']['market']['agreements']['records'][-1]['status']=='refused';assert s['proceduralStory']['designer']['negotiated']['records'][-1]['status']=='completed';assert s['proceduralStory']['designer']['negotiated']['records'][-1]['outcome']['status']=='refused'
   s=action('peer-agreement-offer');s=action('peer-agreement-cancel');assert s['npcCombat']['activity']['market']['agreements']['records'][-1]['status']=='cancelled'
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate("document.documentElement.scrollWidth>innerWidth+2||document.querySelector('#jianghu-panel').scrollWidth>document.querySelector('#jianghu-panel').clientWidth+2");assert not overflow,(width,overflow)
   rows.append({'viewport':width,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'PEER_AGREEMENTS_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
