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
  process=subprocess.Popen(['node','scripts/authored_expansion_ui_bridge.mjs'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
  try:
   state=json.loads(process.stdout.readline())['state'];start=state['revision']
   def bridge(command):
    process.stdin.write(json.dumps(command)+'\n');process.stdin.flush();result=json.loads(process.stdout.readline());assert not result.get('error'),result;return result
   page=b.new_page(viewport={'width':width,'height':900});page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.expose_function('studioDispatch',bridge)
   html='<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><div id="jianghu-panel"><div id="root"></div></div><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"studio",chat:[]};window.__STUDIO_STATE='+json.dumps(state).replace('</','<\\/')+';</script><script>'+script+'</script><script>window.__UI=window.__STUDIO_UI.mountCreatorTools(document.querySelector("#root"),{getStatus:()=>({state:window.__STUDIO_STATE,busy:false,scopeKey:"studio"}),onAction:async(k,p)=>{const result=await window.studioDispatch({kind:k,payload:p});window.__STUDIO_STATE=result.state;}});</script></body></html>'
   page.set_content(html,wait_until='domcontentloaded')
   panel=page.locator('[data-creator-part="director-panel"]');panel.evaluate('(e)=>e.open=true')
   def part(k):return page.locator('[data-creator-part="'+k+'"]')
   def action(k):
    before=page.evaluate('window.__STUDIO_STATE.revision');btn=page.locator('[data-creator-action="'+k+'"]');assert btn.is_enabled(),(k,btn.get_attribute('title'));btn.click();page.wait_for_function('n=>window.__STUDIO_STATE.revision===n',arg=before+1);page.wait_for_function('!document.querySelector("[data-creator-field=search]").disabled');return page.evaluate('window.__STUDIO_STATE')
   def dispatch(kind,payload):
    result=bridge({'kind':kind,'payload':payload});page.evaluate('(s)=>{window.__STUDIO_STATE=s;window.__UI.refresh();}',result['state']);return result['state']
   page.wait_for_function("document.querySelector('[data-creator-part=trigger-status]').textContent.includes('disabled')")
   assert page.locator('[data-creator-action=preset-next]').is_hidden()
   assert page.locator('[data-creator-action=trigger-expand]').is_disabled()
   assert 'world' in page.locator('[data-creator-action=trigger-expand]').get_attribute('title').lower()
   choice=page.locator('[data-creator-select=campaign-preset]');choice.select_option('exploration')
   assert 'World expeditions: not enabled' in part('preset-status').inner_text()
   assert page.evaluate('window.__STUDIO_STATE.revision')==start
   s=action('preset-next');assert 'worldExploration' in s and 'triggerQuests' not in s
   s=action('preset-next');assert s['npcMemory']['version']==2 and 'triggerQuests' not in s
   s=action('preset-next');assert s['triggerQuests']['expanded']['revision']==s['revision'] and not s['triggerQuests']['records']
   assert 'Setup complete' in part('preset-status').inner_text()
   assert page.locator('[data-creator-action=preset-next]').is_hidden()
   assert page.locator('[data-creator-action=trigger-expand]').is_hidden()
   assert s['logicalTick']==state['logicalTick'] and s['wallets']==state['wallets']
   s=dispatch('WAIT',{'ticks':1});assert s['triggerQuests']['records'][0]['questId']=="The Demon Pagoda's Whisper"
   s=action('trigger-accept');assert s['triggerQuests']['records'][0]['status']=='accepted'
   dispatch('MOVE_AREA',{'toArea':'Main Hall'});s=dispatch('WORLD_EXPEDITION_SURVEY',{});assert len(s['triggerQuests']['records'][0]['evidence'])==1
   dispatch('MOVE_AREA',{'toArea':'Demon Pagoda'});s=dispatch('WORLD_EXPEDITION_SURVEY',{});assert s['triggerQuests']['records'][0]['status']=='prepared'
   assert 'No authored objective completion or reward' in part('trigger-detail').inner_text()
   s=action('resolution-attest');assert s['questResolution']['records'][0]['objectives'][0]['kind']=='player-attested'
   s=action('resolution-attest');assert len(s['questResolution']['records'][0]['objectives'])==2
   s=action('resolution-retract');assert len(s['questResolution']['records'][0]['objectives'])==1
   s=action('trigger-toggle');assert s['triggerQuests']['paused'] and 'paused' in part('preset-status').inner_text()
   # Other presets are explicit, and do not automatically resume the quest system.
   for preset,expected in [('investigation',3),('economy',2),('story',2)]:
    choice.select_option(preset)
    for _ in range(expected):s=action('preset-next')
    assert page.locator('[data-creator-action=preset-next]').is_hidden()
    assert s['triggerQuests']['paused']
   assert s['authoredEventRuntime']['investigation']['knowledge'] and s['regionalMarket'] and s['proceduralStory']['designer']['manual']
   panel.evaluate('(e)=>e.open=false');page.wait_for_function("document.querySelector('[data-creator-part=trigger-status]').textContent==='' ")
   panel.evaluate('(e)=>e.open=true');page.wait_for_function("document.querySelector('[data-creator-part=trigger-status]').textContent.includes('Paused')")
   assert page.evaluate('window.__STUDIO_STATE')==s
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2 || document.querySelector("#jianghu-panel").scrollWidth>document.querySelector("#jianghu-panel").clientWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'AUTHORED_EXPANSION_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
