#!/usr/bin/env python3
"""Opt-in UI, real Node repository bridge, desktop and mobile Chromium. Not native hosts."""
from pathlib import Path
import json,os,subprocess
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node','scripts/build_inline_host_fixture.cjs'],cwd=ROOT,text=True).replace("window.__JH_ENTRY=load('/src/index.js','/src/index.js');", "window.__STUDIO_UI=load('/src/index.js','/src/ui/creator-tools.js');")
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  process=subprocess.Popen(['node','scripts/trigger_quests_ui_bridge.mjs'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
  try:
   state=json.loads(process.stdout.readline())['state'];start=state['revision']
   def bridge(command):
    process.stdin.write(json.dumps(command)+'\n');process.stdin.flush();result=json.loads(process.stdout.readline());assert not result.get('error'),result;return result
   page=b.new_page(viewport={'width':width,'height':900});page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.expose_function('studioDispatch',bridge)
   html='<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><div id="root"></div><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"studio",chat:[]};window.__STUDIO_STATE='+json.dumps(state).replace('</','<\\/')+';</script><script>'+script+'</script><script>window.__UI=window.__STUDIO_UI.mountCreatorTools(document.querySelector("#root"),{getStatus:()=>({state:window.__STUDIO_STATE,busy:false,scopeKey:"studio"}),onAction:async(k,p)=>{const result=await window.studioDispatch({kind:k,payload:p});window.__STUDIO_STATE=result.state;}});</script></body></html>'
   page.set_content(html,wait_until='domcontentloaded')
   panel=page.locator('[data-creator-part="director-panel"]');panel.evaluate('(e)=>e.open=true')
   def part(k):return page.locator('[data-creator-part="'+k+'"]')
   def action(k):
    before=page.evaluate('window.__STUDIO_STATE.revision');btn=page.locator('[data-creator-action="'+k+'"]');assert btn.is_enabled(),(k,btn.get_attribute('title'));btn.click();page.wait_for_function('n=>window.__STUDIO_STATE.revision===n',arg=before+1);page.wait_for_function('!document.querySelector("[data-creator-field=search]").disabled');return page.evaluate('window.__STUDIO_STATE')
   def dispatch(kind,payload):
    result=bridge({'kind':kind,'payload':payload});page.evaluate('(s)=>{window.__STUDIO_STATE=s;window.__UI.refresh();}',result['state']);return result['state']
   page.wait_for_function("document.querySelector('[data-creator-part=agriculture-status]').textContent.includes('disabled')")
   s=action('agriculture-toggle');assert s['logicalTick']==state['logicalTick'] and s['wallets']==state['wallets']
   assert '40/80 food units' in part('agriculture-status').inner_text()
   assert 'indicative price index 100' in part('agriculture-status').inner_text()
   s=action('agriculture-toggle');assert s['regionalAgriculture']['paused']
   frozen=s['regionalAgriculture'];s=dispatch('WAIT',{'ticks':200});assert s['regionalAgriculture']==frozen
   s=action('agriculture-toggle');assert not s['regionalAgriculture']['paused']
   s=dispatch('WAIT',{'ticks':96});assert '36/80 food units' in part('agriculture-status').inner_text()
   state=s
   s=action('trigger-toggle');assert s['logicalTick']==state['logicalTick'] and s['wallets']==state['wallets']
   s=action('trigger-toggle');assert s['triggerQuests']['paused'];s=dispatch('WAIT',{'ticks':3});assert not s['triggerQuests']['records']
   action('trigger-toggle');s=dispatch('WAIT',{'ticks':1});assert s['triggerQuests']['records'][0]['status']=='offered';assert 'Spirit Grain Blight' in page.locator('[data-creator-select=trigger-quest]').inner_text()
   s=action('trigger-accept');assert s['triggerQuests']['records'][0]['status']=='accepted';assert 'Pending: Meet Farmer Soo-Jin' in part('trigger-detail').inner_text()
   s=dispatch('WORLD_EXPEDITION_SURVEY',{});assert len(s['triggerQuests']['records'][0]['evidence'])==1;assert 'Done: Survey' in part('trigger-detail').inner_text()
   # Meet at the actual scheduled NPC location; bridge uses the real reducer.
   for i in range(32):
    try:
     s=dispatch('MEET_NPC',{'name':'Farmer Soo-Jin'});break
    except AssertionError as e:
     assert 'NPC_NOT_PRESENT' in str(e),str(e);s=dispatch('WAIT',{'ticks':1})
   assert s['triggerQuests']['records'][0]['status']=='prepared';assert 'Done: Meet Farmer Soo-Jin' in part('trigger-detail').inner_text();assert 'No authored objective completion or reward' in part('trigger-detail').inner_text()
   assert page.locator('[data-creator-action=trigger-abandon]').is_hidden()
   assert 'Confirm only an objective' in part('resolution-detail').inner_text()
   s=action('resolution-attest');assert s['questResolution']['records'][0]['objectives'][0]['kind']=='player-attested'
   s=action('resolution-retract');assert 'questResolution' not in s
   def await_ready(k):
    btn=page.locator('[data-creator-action="'+k+'"]')
    for _ in range(64):
     if btn.is_enabled():return
     dispatch('WAIT',{'ticks':1})
    raise AssertionError((k,btn.get_attribute('title')))
   await_ready('resolution-inspect');s=action('resolution-inspect');assert s['questResolution']['records'][0]['objectives'][0]['kind']=='field-inspection'
   assert 'Local trial: inspected' in part('resolution-detail').inner_text()
   page.locator('[data-creator-select=resolution-choice]').select_option('adapt')
   assert page.locator('[data-creator-select=resolution-choice]').input_value()=='adapt'
   before=s['wallets']['pc_001']['spirit_stones'];s=action('resolution-intervene');assert s['wallets']['pc_001']['spirit_stones']==before-2
   assert s['questResolution']['records'][0]['trial']['intervention']['choice']=='adapt'
   assert not page.locator('[data-creator-action=resolution-verify]').is_enabled()
   s=dispatch('WAIT',{'ticks':32});await_ready('resolution-verify');s=action('resolution-verify');assert 'adapted crop' in part('resolution-detail').inner_text();assert s['regionalAgriculture']['adoption']['choice']=='adapt';assert 'verified trial adopted: adapt' in part('agriculture-status').inner_text()
   s=dispatch('WAIT',{'ticks':192});assert 'production 10, demand 10' in part('agriculture-status').inner_text()
   await_ready('resolution-claim');before=page.evaluate('window.__STUDIO_STATE.wallets.pc_001.spirit_stones');s=action('resolution-claim');assert s['wallets']['pc_001']['spirit_stones']==before+8
   assert page.locator('[data-creator-action=resolution-claim]').is_hidden()
   s=action('resolution-attest');assert 'Story resolution recorded by player' in part('resolution-detail').inner_text()

   panel.evaluate('(e)=>e.open=false');page.wait_for_function("document.querySelector('[data-creator-part=trigger-status]').textContent==='' ")
   panel.evaluate('(e)=>e.open=true');page.wait_for_function("document.querySelector('[data-creator-part=trigger-status]').textContent.includes('enabled')")
   assert page.evaluate('window.__STUDIO_STATE')==s;assert 'production 10, demand 10' in part('agriculture-status').inner_text()
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'REGIONAL_AGRICULTURE_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
