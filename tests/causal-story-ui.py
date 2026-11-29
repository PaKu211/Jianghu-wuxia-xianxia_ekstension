#!/usr/bin/env python3
"""Reviewed story UI with real Node repository and controlled model stub. Not native hosts."""
from pathlib import Path
import json,os,subprocess
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node','scripts/build_inline_host_fixture.cjs'],cwd=ROOT,text=True).replace("window.__JH_ENTRY=load('/src/index.js','/src/index.js');", "window.__STUDIO_UI=load('/src/index.js','/src/ui/creator-tools.js');window.__DESIGNER=load('/src/index.js','/src/ai/event-designer.js');window.__STORY=load('/src/index.js','/src/world/procedural-story.js');window.__GEO=load('/src/index.js','/src/world/geography.js');window.__MAP=load('/src/index.js','/src/world/world-expedition-map.js');")
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  process=subprocess.Popen(['node','scripts/causal_story_ui_bridge.mjs'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
  try:
   state=json.loads(process.stdout.readline())['state'];start=state['revision']
   def bridge(command):
    process.stdin.write(json.dumps(command)+'\n');process.stdin.flush();result=json.loads(process.stdout.readline());assert not result.get('error'),result;return result
   page=b.new_page(viewport={'width':width,'height':900});page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.expose_function('studioDispatch',bridge)
   html='<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><div id="root"></div><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"studio",chat:[]};window.__STUDIO_STATE='+json.dumps(state).replace('</','<\\/')+';</script><script>'+script+'</script><script>window.__UI=window.__STUDIO_UI.mountCreatorTools(document.querySelector("#root"),{getStatus:()=>({state:window.__STUDIO_STATE,busy:false,scopeKey:"studio"}),onAction:async(k,p)=>{const result=await window.studioDispatch({kind:k,payload:p});window.__STUDIO_STATE=result.state;},onStoryDesign:async()=>{const state=window.__STUDIO_STATE;return window.__DESIGNER.requestEventDesigner({state,model:async()=>{if(window.__STUB_MODE==="late")await new Promise(r=>window.__STUB_RELEASE=r);if(window.__STUB_MODE==="invalid")return "bad json";return JSON.stringify({candidateId:window.__STORY.storyDesignerCandidates(state)[0].candidateId,framing:"An autumn delivery"});}});}});</script></body></html>'
   page.set_content(html,wait_until='domcontentloaded')
   panel=page.locator('[data-creator-part="director-panel"]');panel.evaluate('(e)=>e.open=true')
   def part(k):return page.locator('[data-creator-part="'+k+'"]')
   def action(k):
    before=page.evaluate('window.__STUDIO_STATE.revision');btn=page.locator('[data-creator-action="'+k+'"]');assert btn.is_enabled(),(k,btn.get_attribute('title'));btn.click();page.wait_for_function('n=>window.__STUDIO_STATE.revision===n',arg=before+1);page.wait_for_function('!document.querySelector("[data-creator-field=search]").disabled');return page.evaluate('window.__STUDIO_STATE')
   def dispatch(kind,payload):
    result=bridge({'kind':kind,'payload':payload});page.evaluate('(s)=>{window.__STUDIO_STATE=s;window.__UI.refresh();}',result['state']);return result['state']
   page.wait_for_function("document.querySelector('[data-creator-part=agriculture-status]').textContent.length>0")
   s=action('agriculture-toggle');s=action('story-toggle');s=action('designer-mode');s=action('causal-enable')
   assert 'Causal follow-ups enabled' in part('causal-status').inner_text()
   assert s['wallets']==state['wallets'] and s['logicalTick']==state['logicalTick']
   s=dispatch('AUTHORED_EVENTS_ENABLE',{});s=dispatch('WAIT',{'ticks':250});assert s['authoredEventRuntime']['openings'][0]['id']=='harvest-moon-heavens-wok'
   assert page.locator('[data-creator-select=designer-candidate]').locator('option').count()<=1
   s=dispatch('AUTHORED_EVENT_DISMISS',{'eventId':'harvest-moon-heavens-wok'})
   def travel(dest):
    path=page.evaluate('(dest)=>{const s=window.__STUDIO_STATE;const p=s.actors.pc_001;return window.__GEO.routeWithinLocation(p.locationId,p.areaId,window.__MAP.WORLD_EXPEDITION_LOCATIONS[p.locationId].entryArea);}',dest)
    for area in path[1:]:dispatch('MOVE_AREA',{'toArea':area})
    return dispatch('WORLD_EXPEDITION_TRAVEL',{'toLocation':dest})
   s=travel('Pavilion of Contested Bets');assert 'No fresh local candidate' in part('designer-evidence').inner_text()
   s=dispatch('AUTHORED_EVENT_READ_NEWS',{'eventId':'harvest-moon-heavens-wok'});assert 'Previously read report' in part('designer-evidence').inner_text()
   draft=page.locator('[data-creator-field=designer-framing]');ai=page.locator('[data-creator-local=designer-ai]');publish=page.locator('[data-creator-action=designer-publish]')
   before=s['revision'];page.evaluate('window.__STUB_MODE="valid"');ai.click();page.wait_for_function("document.querySelector('[data-creator-part=designer-status]').textContent.includes('AI draft ready')");assert s['revision']==before
   draft.fill('A first remembered festival');s=action('designer-publish');assert 'offered' in part('story-detail').inner_text();assert 'No full event resolution' in part('story-detail').inner_text();s=action('story-accept');s=action('story-observe');parent=s['proceduralStory']['designer']['causal']['records'][0];assert parent['status']=='completed' and parent['evidence']['parentId'] is None
   s=travel('Jade Throne City');s=dispatch('WAIT',{'ticks':96});assert 'No fresh local candidate' in part('designer-evidence').inner_text();s=dispatch('AUTHORED_EVENT_READ_NEWS',{'eventId':'harvest-moon-heavens-wok'});assert 'Act 2 after '+parent['id'] in part('designer-evidence').inner_text();assert 'via Pavilion of Contested Bets' in part('designer-evidence').inner_text()
   page.evaluate('window.__STUB_MODE="invalid"');ai.click();page.wait_for_function("document.querySelector('[data-creator-part=designer-status]').textContent.includes('deterministic draft')");draft.fill('Reports across the city');s=action('designer-publish');assert 'Following the report' in part('story-detail').inner_text();s=action('story-accept');s=action('story-observe');child=s['proceduralStory']['designer']['causal']['records'][-1];assert child['status']=='completed' and child['evidence']['parentId']==parent['id'];assert s['wallets']==state['wallets'];assert 'Following the report' in part('story-history').inner_text()
   panel.evaluate('(e)=>e.open=false');page.wait_for_function("document.querySelector('[data-creator-part=story-status]').textContent==='' ")
   panel.evaluate('(e)=>e.open=true');page.wait_for_function("document.querySelector('[data-creator-part=story-history]').textContent.includes('Following the report')")
   assert page.evaluate('window.__STUDIO_STATE')==s
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'CAUSAL_STORY_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
