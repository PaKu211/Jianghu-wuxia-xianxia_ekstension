#!/usr/bin/env python3
"""Corrupted Den investigation UI, real Node repository bridge, desktop and mobile Chromium. Not native hosts."""
from pathlib import Path
import json,os,subprocess
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node','scripts/build_inline_host_fixture.cjs'],cwd=ROOT,text=True).replace("window.__JH_ENTRY=load('/src/index.js','/src/index.js');", "window.__STUDIO_UI=load('/src/index.js','/src/ui/creator-tools.js');")
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,route in ((390,"careful"),(1280,"press"),(390,"withdraw"),(1280,"failed-wave")):
  process=subprocess.Popen(['node','scripts/first_wave_ui_bridge.mjs'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
  try:
   print('START viewport',width,flush=True)
   state=json.loads(process.stdout.readline())['state'];start=state['revision']
   def bridge(command):
    process.stdin.write(json.dumps(command)+'\n');process.stdin.flush();result=json.loads(process.stdout.readline());assert not result.get('error'),result;return result
   page=b.new_page(viewport={'width':width,'height':900});page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.expose_function('studioDispatch',bridge)
   html='<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><div id="jianghu-panel"><div id="root"></div></div><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"studio",chat:[]};window.__STUDIO_STATE='+json.dumps(state).replace('</','<\\/')+';</script><script>'+script+'</script><script>window.__UI=window.__STUDIO_UI.mountCreatorTools(document.querySelector("#root"),{getStatus:()=>({state:window.__STUDIO_STATE,busy:false,scopeKey:"studio"}),onAction:async(k,p)=>{const result=await window.studioDispatch({kind:k,payload:p});window.__STUDIO_STATE=result.state;}});</script></body></html>'
   print('SET CONTENT',width,flush=True)
   page.set_content(html,wait_until='domcontentloaded')
   panel=page.locator('[data-creator-part="director-panel"]');panel.evaluate('(e)=>e.open=true')
   def part(k):return page.locator('[data-creator-part="'+k+'"]')
   def action(k):
    print('ACTION',k,flush=True)
    before=page.evaluate('window.__STUDIO_STATE.revision');btn=page.locator('[data-creator-action="'+k+'"]');assert btn.is_enabled(),(k,btn.get_attribute('title'));btn.click();page.wait_for_function('n=>window.__STUDIO_STATE.revision===n',arg=before+1);page.wait_for_function('!document.querySelector("[data-creator-field=search]").disabled');return page.evaluate('window.__STUDIO_STATE')
   def dispatch(kind,payload):
    result=bridge({'kind':kind,'payload':payload});page.evaluate('(s)=>{window.__STUDIO_STATE=s;window.__UI.refresh();}',result['state']);return result['state']
   page.wait_for_function("document.querySelector('[data-creator-part=trigger-status]').textContent.includes('enabled')")
   def update(q):
    print('UPDATE',q,flush=True)
    result=bridge(q);page.evaluate('(s)=>{window.__STUDIO_STATE=s;window.__UI.refresh();}',result['state']);return result['state']
   action('canonical-enable');dispatch('WAIT',{'ticks':1});page.locator('[data-creator-select=canonical-event]').select_option('nq_beasthall_wander');action('canonical-dismiss')
   update({'move':'Eastern Approach'});page.locator('[data-creator-select=trigger-quest]').select_option('Beast Tide Rising');action('trigger-accept');dispatch('WORLD_EXPEDITION_SURVEY',{});update({'move':'Outpost Clearing'});dispatch('WORLD_EXPEDITION_SURVEY',{});action('beast-tide-path');dispatch('WAIT',{'ticks':1});page.locator('[data-creator-select=canonical-event]').select_option('nq_bt_firstwave');action('canonical-accept');update({'meet':'Yeou-Bi'});dispatch('WAIT',{'ticks':16});dispatch('WORLD_EXPEDITION_SURVEY',{});action('wave-enable');update({'present':True});action('wave-start')
   if route=='failed-wave':
    action('wave-brace');action('wave-withdraw');action('canonical-attest');dispatch('WAIT',{'ticks':1});assert 'Corrupted Den' not in page.locator('[data-creator-select=canonical-event]').inner_text();assert part('den-body').is_hidden();assert part('den-evidence').inner_text()==''
   else:
    for _ in range(3):action('wave-redirect')
    action('wave-exit');action('wave-report');dispatch('WAIT',{'ticks':1});page.locator('[data-creator-select=canonical-event]').select_option('nq_bt_den');assert part('den-evidence').inner_text()==''
    action('den-enable');action('den-accept');action('den-start');action('den-approach');assert part('den-evidence').inner_text()==''
    action('den-careful' if route=='withdraw' else 'den-'+route);assert 'Trees twist' in part('den-evidence').inner_text();assert 'Distorted roots' not in part('den-evidence').inner_text() and 'corrupted spirit vein' not in part('den-evidence').inner_text()
    if route=='withdraw':
     action('den-withdraw');assert 'withdrawn' in part('den-detail').inner_text();assert 'Trees twist' in part('den-evidence').inner_text() and 'corrupted spirit vein' not in part('den-evidence').inner_text();assert "The Alpha's Plea" not in page.locator('[data-creator-select=canonical-event]').inner_text()
    else:
     action('den-'+route);assert 'Distorted roots' in part('den-evidence').inner_text();assert 'corrupted spirit vein' not in part('den-evidence').inner_text();action('den-'+route);assert 'corrupted spirit vein' in part('den-evidence').inner_text();assert "The Alpha's Plea" not in page.locator('[data-creator-select=canonical-event]').inner_text();action('den-return');st=action('den-report');assert st['corruptedDen']['run']['terminal']['phase']=='completed';assert st['corruptedDen']['alphaOffer'] is None;dispatch('WAIT',{'ticks':1});assert "The Alpha's Plea" in page.locator('[data-creator-select=canonical-event]').inner_text();assert 'The Cleansing' not in page.locator('[data-creator-select=canonical-event]').inner_text()
   print('VERIFY',width,flush=True)
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2 || document.querySelector("#jianghu-panel").scrollWidth>document.querySelector("#jianghu-panel").clientWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'route':route,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'CORRUPTED_DEN_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
