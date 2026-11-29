#!/usr/bin/env python3
"""Reviewed story UI with real Node repository and controlled model stub. Not native hosts."""
from pathlib import Path
import json,os,subprocess
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node','scripts/build_inline_host_fixture.cjs'],cwd=ROOT,text=True).replace("window.__JH_ENTRY=load('/src/index.js','/src/index.js');", "window.__STUDIO_UI=load('/src/index.js','/src/ui/creator-tools.js');window.__DESIGNER=load('/src/index.js','/src/ai/event-designer.js');window.__STORY=load('/src/index.js','/src/world/procedural-story.js');")
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  process=subprocess.Popen(['node','scripts/regional_market_ui_bridge.mjs'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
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
   page.wait_for_function("document.querySelector('[data-creator-part=market-status]').textContent.includes('disabled')")
   s=action('agriculture-toggle');s=action('market-toggle');assert s['logicalTick']==state['logicalTick'] and s['wallets']==state['wallets']
   assert 'Farm stock 0/12' in part('market-status').inner_text()
   for _ in range(6):s=dispatch('WAIT',{'ticks':960})
   assert 'Farm stock 12/12' in part('market-status').inner_text()
   def meet(name):
    for _ in range(64):
     try:return dispatch('MEET_NPC',{'name':name})
     except AssertionError as e:
      assert 'NPC_NOT_PRESENT' in str(e),str(e);dispatch('WAIT',{'ticks':1})
    raise AssertionError(name)
   def ready(k):
    for _ in range(64):
     if page.locator('[data-creator-action="'+k+'"]').is_enabled():return
     dispatch('WAIT',{'ticks':1})
    raise AssertionError(k)
   s=meet('Grain Master Bo-Ri');s=action('story-toggle');s=action('designer-mode');s=dispatch('WAIT',{'ticks':96});ready('designer-publish');assert 'No active procedural story' in part('story-detail').inner_text()
   draft=page.locator('[data-creator-field=designer-framing]');ai=page.locator('[data-creator-local=designer-ai]');publish=page.locator('[data-creator-action=designer-publish]')
   before=s['revision'];page.evaluate('window.__STUB_MODE="late"');ai.click();page.wait_for_function('typeof window.__STUB_RELEASE==="function"');s=dispatch('CREATOR_CURRENCY',{'currency':'spirit_stones','operation':'add','amount':1});page.evaluate('window.__STUB_RELEASE()');page.wait_for_function('!document.querySelector("[data-creator-field=search]").disabled');assert s['revision']==before+1;assert draft.input_value()!='An autumn delivery'
   page.evaluate('window.__STUB_MODE="invalid"');ready('designer-publish');ai.click();page.wait_for_function("document.querySelector('[data-creator-part=designer-status]').textContent.includes('deterministic draft')");assert s['revision']==page.evaluate('window.__STUDIO_STATE.revision')
   page.evaluate('window.__STUB_MODE="valid"');ai.click();page.wait_for_function("document.querySelector('[data-creator-part=designer-status]').textContent.includes('AI draft ready')");assert draft.input_value()=='An autumn delivery';assert s['revision']==page.evaluate('window.__STUDIO_STATE.revision')
   draft.fill('A revised autumn delivery');assert publish.is_enabled();draft.fill('{{bad}}');assert not publish.is_visible();draft.fill('A revised autumn delivery');s=action('designer-publish');assert s['proceduralStory']['records'][0]['framing']=='A revised autumn delivery';assert 'offered' in part('story-detail').inner_text();ready('story-accept')
   before=s['wallets'];s=action('story-accept');assert s['wallets']==before
   page.locator('[data-creator-select=market-quantity]').select_option('4');ready('market-dispatch');s=action('market-dispatch');assert s['regionalMarket']['shipment']['quantity']==4
   assert 'No witnessed arrival' in part('story-detail').inner_text();assert not page.locator('[data-creator-action=story-observe]').is_visible()
   s=action('story-toggle');assert s['proceduralStory']['paused']
   s=dispatch('MOVE_AREA',{'toArea':'Main Field'})
   for destination in ['Spirit Grain Farmlands','Spirit Herb Market','Grain Market Town']:s=dispatch('WORLD_EXPEDITION_TRAVEL',{'toLocation':destination})
   assert s['regionalMarket']['shipment'] is None;assert 'No witnessed arrival' in part('story-detail').inner_text()
   s=meet('Grain Master Ho Taek');ready('story-observe');before=s['wallets'];s=action('story-observe');assert s['wallets']==before;assert s['proceduralStory']['records'][0]['outcome']=={'kind':'arrival','quantity':4};assert 'Arrival verified locally' in part('story-history').inner_text()
   s=action('story-toggle');assert not s['proceduralStory']['paused'];s=action('designer-mode');s=dispatch('CREATOR_CURRENCY',{'currency':'spirit_stones','operation':'add','amount':50})
   page.locator('[data-creator-select=market-quantity]').select_option('1');ready('market-buy');s=action('market-buy');s=dispatch('WAIT',{'ticks':96});ready('story-accept');assert 'bargain' in part('story-detail').inner_text();s=action('story-accept');ready('market-sell');s=action('market-sell');assert s['proceduralStory']['records'][-1]['outcome']['kind']=='sale';assert 'Settled sale' in part('story-history').inner_text()
   panel.evaluate('(e)=>e.open=false');page.wait_for_function("document.querySelector('[data-creator-part=story-status]').textContent==='' ")
   panel.evaluate('(e)=>e.open=true');page.wait_for_function("document.querySelector('[data-creator-part=story-history]').textContent.includes('Settled sale')")
   assert page.evaluate('window.__STUDIO_STATE')==s
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'STORY_DESIGNER_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
