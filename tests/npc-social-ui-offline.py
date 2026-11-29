#!/usr/bin/env python3
"""Living NPC social controls in Chromium with actual repository bridge; no native host/provider."""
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
  process=subprocess.Popen(['node','scripts/npc_social_ui_bridge.mjs'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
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
   field('studio-npc-id','browser-rival');field('studio-npc-name','Browser Rival');field('studio-npc-role','Wanderer');field('studio-npc-desc','Explicit test NPC');action('studio-npc-define')
   field('studio-ability-id','cloud-fist');field('studio-ability-name','Cloud Fist');field('studio-ability-desc','A physical strike.');select('studio-effect','damage_physical');field('studio-amount',1000000);field('studio-cost',0);field('studio-cooldown',1);action('studio-ability-define')
   action('npc-combat-power');action('npc-combat-enable');s=action('npc-tactics-enable');assert s['npcCombat']['tactics']['policy']=='jianghu-npc-tactics-v1';assert page.locator('[data-creator-action="npc-tactics-enable"]').is_disabled()
   s=action('npc-social-enable');assert s['npcCombat']['social']['policy']=='jianghu-npc-social-v1'
   def external(k,p):
    return page.evaluate("async ([kind,payload])=>{const result=await window.studioDispatch({kind,payload});window.__STUDIO_STATE=result.state;window.__UI.refresh();return result.state;}",[k,p])
   npc='encnpc_c_browser-rival';select('npc-combat-candidate',npc);select('npc-combat-stakes','hostile');action('npc-combat-begin');action('npc-combat-retreat');select('npc-social-target',npc)
   assert page.locator('[data-creator-action="npc-social-reconcile"]').is_disabled();external('WAIT',{'ticks':8});s=action('npc-social-reconcile');assert s['npcCombat']['social']['apologies'][npc]['count']==1;assert page.locator('[data-creator-action="npc-social-reconcile"]').is_disabled()
   victim='encnpc_a_074';witness='encnpc_a_185';name='Monk Jin-Tae';select('npc-combat-candidate',victim);select('npc-combat-stakes','hostile');action('npc-combat-begin');select('studio-ability','cloud-fist');select('studio-target',victim);s=action('studio-cast');assert s['npcCombat']['lastOutcome']['outcome']=='kill'
   assert page.locator('[data-creator-action="npc-social-report"]').is_hidden();external('MEET_NPC',{'name':name});select('npc-social-victim',victim);select('npc-social-witness',witness);s=action('npc-social-report');r=s['npcCombat']['social']['reports'][victim];assert r['publicAt']==r['reportedAt']+8;select('npc-social-report',victim);assert 'private' in page.locator('[data-creator-part="npc-social-report-status"]').inner_text();assert page.locator('[data-creator-action="npc-social-mediate"]').is_disabled()
   external('WAIT',{'ticks':24});assert 'relayed' in page.locator('[data-creator-part="npc-social-report-status"]').inner_text();assert page.locator('[data-creator-action="npc-social-mediate"]').is_disabled()
   for i in range(3):
    external('SOCIAL_APPROACH',{'name':name,'topic':'greeting'})
    if i<2:external('WAIT',{'ticks':4})
   s=action('npc-social-mediate');assert s['npcCombat']['social']['reports'][victim]['mediatedAt'] is not None;assert 'mediated' in page.locator('[data-creator-part="npc-social-report-status"]').inner_text();assert page.locator('[data-creator-action="npc-social-mediate"]').is_hidden()
   select('npc-combat-orb',victim);s=action('npc-combat-claim');assert s['npcCombat']['rewards'][victim]['claimedRevision'] is not None
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'NPC_SOCIAL_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
