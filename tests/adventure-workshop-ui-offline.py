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
  process=subprocess.Popen(['node','scripts/world_studio_ui_bridge.mjs'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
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
   action('studio-enable');field('studio-npc-id','tea-stall');field('studio-npc-name','Bao <img src=x>');field('studio-npc-role','Tea seller');field('studio-npc-desc','{{char}} data only');s=action('studio-npc-define');assert s['worldStudio']['npcs']['tea-stall']['definition']['name']=='Bao <img src=x>'
   # Define a three-step quest using the actual player UI, including a gap rejection.
   page.locator('[data-creator-part="quest-panel"]').evaluate('(e)=>e.open=true')
   field('quest-id','tea-workshop');field('quest-title','Tea Workshop');field('quest-description','Three real visits.');select('quest-type','custom_meeting');field('quest-target','tea-stall');select('quest-type-3','custom_meeting');field('quest-target-3','tea-stall');assert page.locator('[data-creator-action="quest-define"]').is_disabled();assert 'objective 2' in page.locator('[data-creator-part="quest-note"]').inner_text()
   select('quest-type-2','custom_meeting');field('quest-target-2','tea-stall');field('quest-reward',7);s=action('quest-define');assert len(s['questStudio']['records']['tea-workshop']['definition']['objectives'])==3
   action('quest-tea-workshop')
   s=action('studio-meet');assert s['worldStudio']['npcs']['tea-stall']['meetings']==1
   page.locator('[data-creator-local="studio-load-npc"]').click();assert page.locator('[data-creator-field="studio-npc-role"]').input_value()=='Tea seller'
   field('studio-npc-role','Innkeeper');s=action('studio-npc-define');assert s['worldStudio']['npcs']['tea-stall']['meetings']==1
   field('studio-ability-id','tea-breath');field('studio-ability-name','Tea Breath');field('studio-ability-desc','A quiet exercise.');field('studio-cost',0);field('studio-amount',20);field('studio-cooldown',3);action('studio-ability-define')
   select('resource','hp');select('resource-operation','set');field('resource-amount',10);action('resource');s=action('studio-cast');assert s['actors']['pc_001']['hp']==30
   assert page.locator('[data-creator-action="studio-cast"]').is_disabled();assert page.locator('#root img').count()==0
   s=action('studio-meet');s=action('studio-meet');assert [v['count'] for v in s['questStudio']['records']['tea-workshop']['progress']]==[1,1,1]
   money=s['wallets']['pc_001']['spirit_stones'];s=action('quest-tea-workshop');assert s['wallets']['pc_001']['spirit_stones']==money+7
   # Editor gives exact supported production target suggestions in all rows.
   field('quest-id','alchemy-workshop');field('quest-title','Alchemy Workshop');select('quest-type','gather');field('quest-target','Spirit Herb Bundle');select('quest-type-2','craft');field('quest-target-2','Healing Qi Pill');select('quest-type-3','consume');field('quest-target-3','Healing Qi Pill');assert page.locator('#jh-quest-targets-2 option').count()==1
   s=action('quest-define');assert [o['type'] for o in s['questStudio']['records']['alchemy-workshop']['definition']['objectives']]==['gather','craft','consume']
   # Qi restorative technique enforces zero Qi cost, then can restore a depleted pool.
   field('studio-ability-id','qi-breath');field('studio-ability-name','Qi Breath');select('studio-effect','restore_qi');field('studio-cost',1);assert page.locator('[data-creator-action="studio-ability-define"]').is_disabled();field('studio-cost',0);field('studio-amount',20);action('studio-ability-define');select('studio-ability','qi-breath');select('resource','qi');select('resource-operation','set');field('resource-amount',0);action('resource');s=action('studio-cast');assert s['actors']['pc_001']['qi']==20
   field('studio-amount',-1);assert page.locator('[data-creator-action="studio-ability-define"]').is_disabled()
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'ADVENTURE_WORKSHOP_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
