#!/usr/bin/env python3
"""Offline Chromium, real Node repo, reviewed model stub. Not native host acceptance."""
from pathlib import Path
import json,os,subprocess
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node','scripts/build_inline_host_fixture.cjs'],cwd=ROOT,text=True).replace("window.__JH_ENTRY=load('/src/index.js','/src/index.js');", "window.__STUDIO_UI=load('/src/index.js','/src/ui/creator-tools.js');window.__DESIGNER=load('/src/index.js','/src/ai/event-designer.js');window.__STORY=load('/src/index.js','/src/world/procedural-story.js');")
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,scenario in [(390,'direct'),(1280,'direct'),(390,'faction'),(1280,'faction')]:
  process=subprocess.Popen(['node','scripts/actionable_story_ui_bridge.mjs',scenario],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
  try:
   state=json.loads(process.stdout.readline())['state'];start=state['revision']
   def bridge(command):
    process.stdin.write(json.dumps(command)+'\n');process.stdin.flush();result=json.loads(process.stdout.readline());assert not result.get('error'),result;return result
   page=b.new_page(viewport={'width':width,'height':900});page.set_default_timeout(15000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.expose_function('studioDispatch',bridge)
   html='<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><div id="root"></div><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"studio",chat:[]};window.__STUDIO_STATE='+json.dumps(state).replace('</','<\\/')+';</script><script>'+script+'</script><script>window.__UI=window.__STUDIO_UI.mountCreatorTools(document.querySelector("#root"),{getStatus:()=>({state:window.__STUDIO_STATE,busy:false,scopeKey:"studio"}),onAction:async(k,p)=>{const result=await window.studioDispatch({kind:k,payload:p});window.__STUDIO_STATE=result.state;},onStoryDesign:async()=>{const state=window.__STUDIO_STATE;return window.__DESIGNER.requestEventDesigner({state,model:async()=>JSON.stringify({candidateId:window.__STORY.storyDesignerCandidates(state)[0].candidateId,framing:"A quiet resolution"})});}});</script></body></html>'
   page.set_content(html,wait_until='domcontentloaded')
   panel=page.locator('[data-creator-part="director-panel"]');panel.evaluate('(e)=>e.open=true')
   def part(k):return page.locator('[data-creator-part="'+k+'"]')
   def btn(k):return page.locator('[data-creator-action="'+k+'"]')
   def action(k):
    before=page.evaluate('window.__STUDIO_STATE.revision');button=btn(k);assert button.is_enabled(),(k,button.get_attribute('title'));button.click();page.wait_for_function('n=>window.__STUDIO_STATE.revision===n',arg=before+1);page.wait_for_function('!document.querySelector("[data-creator-field=search]").disabled');return page.evaluate('window.__STUDIO_STATE')
   def dispatch(kind,payload):
    result=bridge({'kind':kind,'payload':payload});page.evaluate('(s)=>{window.__STUDIO_STATE=s;window.__UI.refresh();}',result['state']);return result['state']
   def present(name):
    result=bridge({'present':name});page.evaluate('(s)=>{window.__STUDIO_STATE=s;window.__UI.refresh();}',result['state']);return result['state']
   page.wait_for_function("document.querySelector('[data-creator-part=agriculture-status]').textContent.length>0")
   for k in ['agriculture-toggle','story-toggle','designer-mode','causal-enable','actionable-enable']:s=action(k)
   assert 'Actionable local social quests enabled' in part('actionable-status').inner_text()
   assert s['wallets']==state['wallets'] and s['logicalTick']==state['logicalTick']
   if scenario=='direct':
    for _ in range(2):
     present('Braggart Jin-Ho');dispatch('NPC_COMBAT_BEGIN',{'npcId':'encnpc_a_039','stakes':'hostile'});dispatch('NPC_COMBAT_RETREAT',{})
    dispatch('WAIT',{'ticks':96});s=present('Braggart Jin-Ho');assert 'Braggart Jin-Ho' in part('designer-evidence').inner_text()
   else:
    dispatch('NPC_COMBAT_BEGIN',{'npcId':'encnpc_a_074','stakes':'hostile'});dispatch('STUDIO_CAST_TARGET',{'abilityId':'action-ui-strike','targetId':'encnpc_a_074'});present('Monk Jin-Tae');dispatch('MEET_NPC',{'name':'Monk Jin-Tae'});dispatch('WAIT',{'ticks':96});present('Monk Jin-Tae');dispatch('NPC_CONFLICT_REPORT',{'npcId':'encnpc_a_074','witnessId':'encnpc_a_185'});s=present('Monk Jin-Tae');assert 'Monk Jin-Tae' in part('designer-evidence').inner_text()
   assets=s['wallets'];ai=page.locator('[data-creator-local="designer-ai"]');ai.click();page.wait_for_function("document.querySelector('[data-creator-part=designer-status]').textContent.includes('AI draft ready')")
   page.locator('[data-creator-field="designer-framing"]').fill('A considered reconciliation');s=action('designer-publish');assert 'offered' in part('story-detail').inner_text();assert not btn('story-perform').is_enabled();s=action('story-accept');assert not btn('story-observe').is_visible()
   if scenario=='faction':
    assert not btn('story-perform').is_enabled();assert 'cooldown' in part('actionable-status').inner_text();dispatch('WAIT',{'ticks':24});present('Monk Jin-Tae');assert 'trust' in part('actionable-status').inner_text();assert not btn('story-perform').is_enabled()
    for i in range(3):
     present('Monk Jin-Tae');dispatch('SOCIAL_APPROACH',{'name':'Monk Jin-Tae','topic':'greeting'});
     if i<2:dispatch('WAIT',{'ticks':4})
    s=present('Monk Jin-Tae')
   assert btn('story-perform').is_enabled();s=action('story-perform');parent=s['proceduralStory']['designer']['actionable']['records'][-1];assert parent['status']=='completed';assert s['wallets']==assets;assert 'completed' in part('story-history').inner_text()
   if scenario=='direct':
    dispatch('WAIT',{'ticks':96});present('Braggart Jin-Ho');assert 'Act 2 after '+parent['id'] in part('designer-evidence').inner_text();s=action('designer-publish');s=action('story-accept');s=action('story-perform');child=s['proceduralStory']['designer']['actionable']['records'][-1];assert child['status']=='completed' and child['parentId']==parent['id'];assert s['npcCombat']['social']['apologies']['encnpc_a_039']['count']==2
   else:assert s['npcCombat']['social']['reports']['encnpc_a_074']['mediatedRevision']==parent['closed']['revision']
   assert not btn('story-perform').is_visible();assert s['wallets']==assets
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2');assert not overflow,(width,overflow)
   rows.append({'scenario':scenario,'viewport':width,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});print(json.dumps(rows[-1]),flush=True);page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'ACTIONABLE_STORY_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
