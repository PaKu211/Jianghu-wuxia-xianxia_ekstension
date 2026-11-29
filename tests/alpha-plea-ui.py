#!/usr/bin/env python3
"""Alpha Plea negotiation UI, real Node repository bridge, desktop and mobile Chromium. Not native hosts."""
from pathlib import Path
import json,os,subprocess
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node','scripts/build_inline_host_fixture.cjs'],cwd=ROOT,text=True).replace("window.__JH_ENTRY=load('/src/index.js','/src/index.js');", "window.__STUDIO_UI=load('/src/index.js','/src/ui/creator-tools.js');")
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,route in ((390,"heal"),(1280,"destroy"),(390,"break"),(1280,"failed-den"),(390,"story-den")):
  process=subprocess.Popen(['node','scripts/alpha_plea_ui_bridge.mjs',('baseline-'+route+'-v2.json') if route in ('failed-den','story-den') else 'baseline-success-v2.json'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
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
   if route in ('failed-den','story-den'):
    assert "The Alpha's Plea" not in select.inner_text();assert part('alpha-body').is_hidden();assert part('alpha-evidence').inner_text()=='';assert 'The Cleansing' not in select.inner_text()
   else:
    select.select_option('nq_bt_alpha');assert part('alpha-evidence').inner_text()=='';action('alpha-enable');action('alpha-accept');update({'move':'Outpost Clearing'});update({'respectfulDraw':True});action('alpha-start');assert part('alpha-evidence').inner_text()=='';action('alpha-respectful');assert part('alpha-evidence').inner_text()=='';assert page.locator('[data-creator-action=alpha-heal]').is_hidden();action('alpha-hear');assert 'Through qi resonance' in part('alpha-evidence').inner_text();assert 'The Hall objects' not in part('alpha-evidence').inner_text()
    if route=='break':
     action('alpha-break');assert 'broken' in part('alpha-detail').inner_text();assert 'The Hall objects' not in part('alpha-evidence').inner_text();action('alpha-attest');dispatch('WAIT',{'ticks':1});assert 'The Cleansing' not in select.inner_text();action('alpha-retract')
    else:
     q=update({'present':True});npc=q['npc'];action('alpha-hall-yeou' if npc=='Yeou-Bi' else 'alpha-hall-jang');assert 'The Hall objects' in part('alpha-evidence').inner_text();assert 'The Cleansing' not in select.inner_text()
     if route=='heal':
      action('alpha-defer');assert 'deferred' in part('alpha-detail').inner_text();dispatch('WAIT',{'ticks':1});assert 'The Cleansing' not in select.inner_text();action('alpha-resume')
     st=action('alpha-'+route);assert st['alphaPlea']['encounter']['receipt']['plan']==route;assert st['alphaPlea']['cleansingOffer'] is None;dispatch('WAIT',{'ticks':1});assert 'The Cleansing' in select.inner_text()
   print('VERIFY',width,flush=True)
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2 || document.querySelector("#jianghu-panel").scrollWidth>document.querySelector("#jianghu-panel").clientWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'route':route,'commits':verification['revision']-start,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'ALPHA_PLEA_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
