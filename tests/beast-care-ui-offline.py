#!/usr/bin/env python3
"""Actual Creator Tools DOM and Node repository bridge; no native host/provider."""
from pathlib import Path
import json,os,subprocess
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node','scripts/build_inline_host_fixture.cjs'],cwd=ROOT,text=True).replace("window.__JH_ENTRY=load('/src/index.js','/src/index.js');", "window.__STUDIO_UI=load('/src/index.js','/src/ui/creator-tools.js');")
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  process=subprocess.Popen(['node','scripts/beast_care_ui_bridge.mjs'],cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,bufsize=1)
  try:
   raw=json.loads(process.stdout.readline());state,id,fake=raw['state'],raw['id'],raw['fake'];before=state['actors'][id]['hp']
   def bridge(command):
    process.stdin.write(json.dumps(command)+'\n');process.stdin.flush();result=json.loads(process.stdout.readline());assert not result.get('error'),result;return result
   page=b.new_page(viewport={'width':width,'height':900});page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.expose_function('studioDispatch',bridge)
   html='<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><div id="root"></div><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"studio",chat:[]};window.__STUDIO_STATE='+json.dumps(state).replace('</','<\\/')+';</script><script>'+script+'</script><script>window.__UI=window.__STUDIO_UI.mountCreatorTools(document.querySelector("#root"),{getStatus:()=>({state:window.__STUDIO_STATE,busy:false,scopeKey:"studio"}),onAction:async(k,p)=>{const result=await window.studioDispatch({kind:k,payload:p});window.__STUDIO_STATE=result.state;}});</script></body></html>'
   page.set_content(html,wait_until='domcontentloaded');page.locator('[data-creator-part="studio-panel"]').evaluate('(e)=>e.open=true');page.locator('[data-creator-part="npc-combat-panel"]').evaluate('(e)=>e.open=true')
   select=page.locator('[data-creator-select="npc-resource-id"]');btn=page.locator('[data-creator-action="npc-beast-heal"]');select.select_option(fake);assert btn.is_hidden();select.select_option(id);assert btn.is_visible() and btn.is_enabled();btn.click();page.wait_for_function('n=>window.__STUDIO_STATE.revision===n',arg=state['revision']+1);page.wait_for_function('!document.querySelector("[data-creator-field=search]").disabled');after=page.evaluate('window.__STUDIO_STATE');assert after['actors'][id]['hp']==before+20 and after['sourceSystems']['inventory']['Beast Healing Pill']==1;assert btn.is_hidden();assert after['npcCombat']['resources']['holdings'][id]['Beast Healing Pill']['consumed']==1
   verification=bridge({'verify':True});assert verification['head']==verification['replay']==verification['import'];assert not errors,errors
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth+2');assert not overflow,(width,overflow)
   rows.append({'viewport':width,'beforeHp':before,'afterHp':after['actors'][id]['hp'],'remainingPills':1,'fakeRejectedInUI':True,'head':verification['head'],'replayAndImportMatch':True,'overflow':overflow,'pageErrors':errors});page.close()
  finally:
   process.stdin.close();process.wait(timeout=10)
 b.close()
print(json.dumps({'suite':'BEAST_CARE_OFFLINE_BROWSER_NODE_BRIDGE','pass':True,'results':rows},indent=2))
