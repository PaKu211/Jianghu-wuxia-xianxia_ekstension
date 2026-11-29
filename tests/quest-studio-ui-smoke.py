#!/usr/bin/env python3
"""Standalone real Chromium DOM smoke. Does not claim a native-host/provider test.
The browser is restricted from navigating to any URL in this environment; use
set_content on about:blank to exercise actual mounted Creator UI and validator.
"""
from pathlib import Path
import os,json,subprocess
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node','scripts/build_inline_host_fixture.cjs'],cwd=ROOT,text=True)
script=script.replace("window.__JH_ENTRY=load('/src/index.js','/src/index.js');", "window.__QUEST_UI=load('/src/index.js','/src/ui/creator-tools.js');")
state=json.loads(subprocess.check_output(['node','scripts/quest_studio_ui_fixture.mjs'],cwd=ROOT,text=True))
html='<!doctype html><html><head><meta charset="UTF-8"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><div id="root"></div><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"quest",chat:[]};window.__QUEST_STATE='+json.dumps(state).replace('</','<\\/')+';window.__QUEST_REQUESTS=[];</script><script>'+script+'</script><script>window.__QUEST_UI.mountCreatorTools(document.querySelector("#root"),{getStatus:()=>({state:window.__QUEST_STATE,busy:false,scopeKey:"quest"}),onAction:async(k,p)=>{window.__QUEST_REQUESTS.push({kind:k,payload:p});},onAgentRequest:async t=>{window.__QUEST_REQUESTS.push({agent:t});}});</script></body></html>'
rows=[]
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=b.new_page(viewport={'width':width,'height':840});errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
  page.set_content(html,wait_until='domcontentloaded')
  page.locator('[data-creator-part="quest-panel"]').evaluate('(e)=>e.open=true')
  page.locator('[data-creator-field="quest-id"]').fill('road-to-amber')
  page.locator('[data-creator-field="quest-title"]').fill('The Road to Amber')
  page.locator('[data-creator-field="quest-description"]').fill('<img src=x onerror=alert(1)> A quiet assignment')
  page.locator('[data-creator-field="quest-target"]').fill('Amber Brew Village')
  button=page.locator('[data-creator-action="quest-define"]')
  assert button.is_enabled(),button.get_attribute('title')
  button.click()
  page.wait_for_function('window.__QUEST_REQUESTS.length>0')
  proposal=page.evaluate('window.__QUEST_REQUESTS[0]')
  assert proposal['kind']=='CREATOR_QUEST_DEFINE',proposal
  assert proposal['payload']['objectives'][0]=={'type':'visit','target':'Amber Brew Village','count':1}
  assert not page.locator('#root img').count()
  page.locator('[data-creator-field="quest-target"]').fill('Unknown Cosmic Realm')
  assert button.is_disabled()
  assert not errors,errors
  rows.append({'viewport':width,'proposal':proposal,'invalidTargetDisabled':True,'pageErrors':errors})
  page.close()
 b.close()
print(json.dumps({'suite':'QUEST_STUDIO_CHROMIUM_DOM','results':rows,'pass':True},indent=2))
