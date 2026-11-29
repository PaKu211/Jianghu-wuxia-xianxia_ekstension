#!/usr/bin/env python3
"""Real Chromium DOM with real Node repository bridge; no native host or provider."""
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
  process=subprocess.Popen(['node','scripts/combat_studio_ui_bridge.mjs'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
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
   action('studio-enable')
   field('studio-ability-id','cloud-fist');field('studio-ability-name','Cloud Fist');field('studio-ability-desc','A physical strike.');select('studio-effect','damage_physical');field('studio-amount',8);field('studio-cost',3);field('studio-cooldown',2);action('studio-ability-define')
   select('studio-ability','cloud-fist');assert page.locator('[data-creator-action="studio-cast"]').is_disabled();assert 'hierarchy' in page.locator('[data-creator-action="studio-cast"]').get_attribute('title')
   action('studio-power');select('studio-target','npc_001');old=page.evaluate('window.__STUDIO_STATE.actors.npc_001.hp');s=action('studio-cast');assert s['actors']['npc_001']['hp']<old;assert s['actors']['pc_001']['qi']==97
   assert page.locator('[data-creator-action="studio-cast"]').is_disabled()
   field('studio-ability-id','cloud-ward');field('studio-ability-name','Cloud Ward');select('studio-effect','ward');field('studio-amount',100);action('studio-ability-define');select('studio-ability','cloud-ward');assert page.locator('[data-creator-part="studio-target-row"]').is_hidden();s=action('studio-cast');assert s['worldStudio']['combat']['ward']['amount']==100
   page.locator('[data-creator-local="studio-load-ability"]').click();field('studio-amount',1);s=action('studio-ability-define');assert s['worldStudio']['combat']['ward']['amount']==100
   field('studio-ability-id','cloud-weaken');field('studio-ability-name','Cloud Weaken');select('studio-effect','weaken');field('studio-amount',13);assert page.locator('[data-creator-action="studio-ability-define"]').is_disabled();field('studio-amount',4);action('studio-ability-define');select('studio-ability','cloud-weaken');select('studio-target','npc_001');s=action('studio-cast');assert s['worldStudio']['combat']['weaken']['amount']==4
   assert 'weaken: 4' in page.locator('[data-creator-part="studio-combat-status"]').inner_text()
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'COMBAT_STUDIO_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
