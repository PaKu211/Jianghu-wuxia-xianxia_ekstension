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
  process=subprocess.Popen(['node','scripts/authored_events_ui_bridge.mjs'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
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
   page.wait_for_function("document.querySelector('[data-creator-part=authored-status]').textContent.includes('disabled')")
   action('authored-toggle');action('investigation-enable');dispatch('WAIT',{'ticks':250})
   dispatch('MOVE_AREA',{'toArea':'Tea Square'});s=dispatch('MOVE_AREA',{'toArea':'Festival Grounds'});dispatch('WAIT',{'ticks':272-s['logicalTick']})
   dispatch('MEET_NPC',{'name':'Tea Master Seol-Ah'});action('authored-observe')
   dispatch('MOVE_AREA',{'toArea':'Tea Square'});dispatch('WORLD_EXPEDITION_TRAVEL',{'toLocation':'Pavilion of Contested Bets'});action('authored-news')
   dispatch('WORLD_EXPEDITION_TRAVEL',{'toLocation':'Spice Quarter'});dispatch('MOVE_AREA',{'toArea':'Festival Grounds'});s=action('investigation-check');assert len(s['authoredEventRuntime']['investigation']['checks'])==1
   s=dispatch('MOVE_AREA',{'toArea':'Tea Square'});
   if not page.locator('[data-creator-select="investigation-contact"] option[value="Tea Master Seol-Ah"]').count():dispatch('WAIT',{'ticks':32-s['logicalTick']%32})
   page.locator('[data-creator-select="investigation-contact"]').select_option('Tea Master Seol-Ah');s=action('investigation-inquire');assert len(s['authoredEventRuntime']['investigation']['inquiries'])==1;assert 'confirmed recorded presence' in part('investigation-status').inner_text()
   action('knowledge-enable');first=page.locator('[data-creator-select="knowledge-first"] option').first.get_attribute('value');second=page.locator('[data-creator-select="knowledge-second"] option').first.get_attribute('value');assert first!=second
   page.locator('[data-creator-select="knowledge-assessment"]').select_option('apparent-conflict');page.locator('[data-creator-field="knowledge-note"]').fill('Check the source again');s=action('knowledge-save');notes=s['authoredEventRuntime']['investigation']['knowledge']['notes'];assert len(notes)==1 and notes[0]['assessment']=='apparent-conflict' and notes[0]['note']=='Check the source again'
   page.locator('[data-creator-field="knowledge-note"]').fill('Revised after inquiry');page.locator('[data-creator-select="knowledge-assessment"]').select_option('unresolved');s=action('knowledge-save');assert s['authoredEventRuntime']['investigation']['knowledge']['notes'][0]['note']=='Revised after inquiry';s=action('knowledge-delete');assert s['authoredEventRuntime']['investigation']['knowledge']['notes']==[]
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate("document.documentElement.scrollWidth>innerWidth+2||document.querySelector('#jianghu-panel').scrollWidth>document.querySelector('#jianghu-panel').clientWidth+2");assert not overflow,(width,overflow)
   rows.append({'viewport':width,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'INVESTIGATION_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
