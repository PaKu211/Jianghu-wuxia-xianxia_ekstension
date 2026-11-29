#!/usr/bin/env python3
"""Dynamic story arcs in Chromium with actual repository bridge; no native host/provider."""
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
   html='<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><div id="root"></div><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"studio",chat:[]};window.__STUDIO_STATE='+json.dumps(state).replace('</','<\\/')+';</script><script>'+script+'</script><script>window.__UI=window.__STUDIO_UI.mountCreatorTools(document.querySelector("#root"),{getStatus:()=>({state:window.__STUDIO_STATE,busy:false,scopeKey:"studio"}),onAction:async(k,p)=>{const result=await window.studioDispatch({kind:k,payload:p});window.__STUDIO_STATE=result.state;}});</script></body></html>'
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
   select('npc-activity-start',ally);action('npc-activity-start');action('npc-goals-enable')
   select('npc-goal-id',ally);select('npc-goal-mode','balanced');field('npc-goal-target',12);s=action('npc-goal-set');assert s['npcCombat']['goals']['records'][ally]['target']==12;assert 'gathering' in page.locator('[data-creator-part="npc-goal-status"]').inner_text()
   action('npc-story-enable');action('npc-story-follow');action('npc-arc-enable');assert 'No tracked arcs' in page.locator('[data-creator-part="npc-arc-status"]').inner_text()
   for i in (2,3):
    slug='browser-worker-'+str(i);other='encnpc_c_'+slug
    field('studio-npc-id',slug);field('studio-npc-name','Browser Worker '+str(i));field('studio-npc-role','Wanderer');field('studio-npc-desc','Explicit test NPC');action('studio-npc-define');select('npc-profile-id',other);select('npc-profile-realm','Qi Condensation');action('npc-profile-save');select('studio-npc',slug);action('studio-meet');select('npc-roster-recruit',other);action('npc-roster-recruit');select('npc-training-start',other);action('npc-training-start');select('npc-goal-id',other);select('npc-goal-mode','cultivate');field('npc-goal-target',12);action('npc-goal-set');action('npc-story-follow')
   action('npc-arc-create');s=action('npc-arc-attach');arc_id=next(iter(s['npcCombat']['story']['arcs']['records']));assert len(s['npcCombat']['story']['arcs']['records'][arc_id]['members'])==3
   member=s['npcCombat']['story']['arcs']['records'][arc_id]['members'][2]['threadId'];select('npc-story-abandon',member);action('npc-story-abandon');s=wait(128);assert s['npcCombat']['story']['arcs']['records'][arc_id]['status']=='mixed';assert 'mixed' in page.locator('[data-creator-part="npc-arc-status"]').inner_text()
   select('npc-goal-id',ally);select('npc-goal-mode','cultivate');field('npc-goal-target',15);action('npc-goal-set');action('npc-story-follow');select('npc-goal-id','encnpc_c_browser-worker-2');field('npc-goal-target',15);action('npc-goal-set');action('npc-story-follow');s=action('npc-arc-create');second='arc:'+str(s['revision']);s=action('npc-arc-abandon');assert s['npcCombat']['story']['arcs']['records'][second]['status']=='abandoned';assert all(s['npcCombat']['story']['threads'][m['threadId']]['status']=='open' for m in s['npcCombat']['story']['arcs']['records'][second]['members'])
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'NPC_ARCS_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
