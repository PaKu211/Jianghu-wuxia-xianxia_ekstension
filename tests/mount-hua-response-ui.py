#!/usr/bin/env python3
"""Mount Hua emergency response UI, real Node repository bridge, desktop and mobile Chromium. Not native hosts."""
from pathlib import Path
import json,os,subprocess
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node','scripts/build_inline_host_fixture.cjs'],cwd=ROOT,text=True).replace("window.__JH_ENTRY=load('/src/index.js','/src/index.js');", "window.__STUDIO_UI=load('/src/index.js','/src/ui/creator-tools.js');")
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,route in ((390,"heal-survey"),(1280,"destroy-survey"),(390,"observe-only"),(1280,"withdraw"),(390,"witness"),(1280,"no-trace"),(390,"story")):
  files={'heal-survey':'candidate-heal-trace-survey','destroy-survey':'candidate-destroy-trace-survey','observe-only':'candidate-heal-trace-survey','withdraw':'candidate-destroy-trace-survey','witness':'candidate-heal-trace-witness','no-trace':'baseline-heal-no-trace','story':'baseline-story'}
  env=dict(os.environ,JIANGHU_SEAL_FIELD_SAVE_DIR=os.environ.get('JIANGHU_HUA_PRIOR_SAVE_DIR',str(ROOT.parent/'prior/sample-saves')))
  process=subprocess.Popen(['node','scripts/seal_field_ui_bridge.mjs',files[route]+'-v2.json'],cwd=ROOT,env=env,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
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
    result=bridge(q);page.evaluate('(s)=>{window.__STUDIO_STATE=s;window.__UI.refresh();}',result['state']);return result
   select=page.locator('[data-creator-select=canonical-event]')
   if route=='story':
    assert 'The Cleansing' not in select.inner_text();assert part('hua-response-body').is_hidden();assert part('hua-response-evidence').inner_text()==''
   else:
    select.select_option('nq_bt_cleansing');assert part('hua-response-evidence').inner_text()==''
    if route in ('witness','no-trace'):
     assert part('hua-response-body').is_hidden()
    else:
     assert not part('hua-response-body').is_hidden();action('hua-response-enable');assert 'Visit Sword Trial Grounds' in part('hua-response-detail').inner_text();assert part('hua-response-evidence').inner_text()==''
     dispatch('MOVE_AREA',{'toArea':'Sword Trial Grounds'});action('hua-response-assess');assert 'Examined the destabilized' in part('hua-response-evidence').inner_text();assert 'exposure 65' in part('hua-response-detail').inner_text()
     assert page.locator('[data-creator-action=hua-response-request]').is_disabled();dispatch('MOVE_AREA',{'toArea':'Plum Grove'})
     if route=='observe-only':
      action('hua-response-residual');assert 'observed-only' in part('hua-response-detail').inner_text();assert 'exposure 65' in part('hua-response-detail').inner_text();assert 'Reinforced local' not in part('hua-response-evidence').inner_text()
     elif route=='withdraw':
      action('hua-response-request');action('hua-response-support');action('hua-response-withdraw');assert 'withdrawn' in part('hua-response-detail').inner_text();assert 'exposure 25' in part('hua-response-detail').inner_text();assert 'Observed the narrower' not in part('hua-response-evidence').inner_text()
     else:
      action('hua-response-request');action('hua-response-support');assert 'exposure 25' in part('hua-response-detail').inner_text();assert 'Observed the narrower' not in part('hua-response-evidence').inner_text();action('hua-response-residual');assert 'responded' in part('hua-response-detail').inner_text();assert 'Observed the narrower' in part('hua-response-evidence').inner_text()
     assert 'No Seal chronology, event completion or quest grant' in part('hua-response-detail').inner_text()
   print('VERIFY',width,flush=True)
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2 || document.querySelector("#jianghu-panel").scrollWidth>document.querySelector("#jianghu-panel").clientWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'route':route,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'MOUNT_HUA_RESPONSE_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
