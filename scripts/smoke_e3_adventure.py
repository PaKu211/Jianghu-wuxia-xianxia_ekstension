#!/usr/bin/env python3
"""Actual E3 UI in isolated Chromium/mock host; native evidence is separate."""
import json,os,pathlib,subprocess
from playwright.sync_api import sync_playwright

ROOT=pathlib.Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],cwd=ROOT,text=True)
needle="window.__JH_ENTRY=load('/src/index.js','/src/index.js');"
assert needle in script
script=script.replace(needle,"""window.__JH_E3={repo:load('/src/index.js','/src/core/repository.js'),host:load('/src/index.js','/src/host/adapters.js'),geo:load('/src/index.js','/src/world/geography.js')};
window.__JH_E3_READ=async()=>{const h=await window.__JH_E3.host.currentHost();if(!window.__JH_E3_reader||window.__JH_E3_reader.chatId!==h.chatId)window.__JH_E3_reader={chatId:h.chatId,repo:new window.__JH_E3.repo.CampaignRepository(h.storage)};return window.__JH_E3_reader.repo.read('branch-main');};"""+needle)
html='<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(ROOT/'src/ui/style.css').read_text()+'</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"e3-first",chat:[]};</script><script>'+script+'</script></body></html>'

def read(page):return page.evaluate('window.__JH_E3_READ()')['state']
def wait_revision(page,revision):
 page.wait_for_function("n=>document.getElementById('jianghu-state').textContent.includes('Rev '+n)",arg=revision,timeout=30000)
 page.wait_for_function("!document.querySelector('#jh-adventure-root [data-learning-skill]').disabled",timeout=30000)
def action(page,name):
 before=read(page)['revision'];print(json.dumps({'progress':name,'revision':before}),flush=True);button=page.locator('#jh-adventure-root [data-adventure-action="'+name+'"]')
 assert button.is_visible() and button.is_enabled(),(name,page.locator('#jh-adventure-root').inner_text())
 button.click();wait_revision(page,before+1)
def choose_story(page,name):
 page.locator('#jh-character-setup').evaluate('(e)=>e.open=true')
 page.locator('#jh-character-story').select_option(name)
 for slot in page.locator('#jh-character-skills select').all():slot.select_option('')
 page.wait_for_function("!document.getElementById('jh-character-create').disabled")
 page.locator('#jh-character-create').click();wait_revision(page,1)
def follow(page,prefix):
 for _ in range(20):
  move=page.locator('[data-adventure-action="'+prefix+'-move"]')
  if not move.is_visible():return
  action(page,prefix+'-move')
 raise AssertionError('Route did not terminate: '+prefix)

results=[]
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850},accept_downloads=True);page.set_default_timeout(20000);errors=[]
  page.on('pageerror',lambda error:errors.append(str(error)))
  page.route('https://jianghu.fixture/',lambda route:route.fulfill(status=200,content_type='text/html; charset=utf-8',body=html))
  page.goto('https://jianghu.fixture/',wait_until='domcontentloaded')
  assert page.evaluate('isSecureContext && !!crypto.subtle && !!crypto.randomUUID')
  assert page.locator('#jianghu-launcher').text_content()=='江'
  page.locator('#jianghu-launcher').click()
  choose_story(page,'White Jade Initiate')
  assert 'no return route' in page.locator('#jh-character-departure-status').text_content()
  assert read(page)['wallets']['pc_001']['spirit_stones']==0
  assert page.locator('[data-adventure-action="learn"]').is_disabled()
  action(page,'lesson-meet');action(page,'lesson-step');action(page,'lesson-step')
  assert read(page)['sourceSystems']['selectedSkills']==[]
  assert 'Qi Circulation' in page.locator('#jh-source-practice-skill').text_content()
  follow(page,'lesson');action(page,'lesson-meet');action(page,'lesson-step');follow(page,'lesson')
  assert page.locator('[data-adventure-action="lesson-step"]').is_disabled()
  dao='<img src=x onerror=alert(1)> Patient {{path}}'
  page.locator('[data-dao]').fill(dao)
  action(page,'lesson-step')
  state=read(page)
  assert state['firstLesson']['dao']==dao and state['sourceSystems']['inventory']['Jianghu Survival Jade']==1
  assert page.locator('#jh-adventure-root img').count()==0
  assert 'no return route' not in page.locator('#jh-character-departure-status').text_content()
  follow(page,'rest');action(page,'rest')
  assert read(page)['actors']['pc_001']['hp']==read(page)['actors']['pc_001']['maxHp']
  # Academy departure is an explicit one-way action, after completion.
  page.locator('#jh-map-panel').evaluate('(e)=>e.open=true')
  state=read(page)
  while page.locator('#jh-character-depart').is_disabled():
   route=page.evaluate("async()=>{const s=(await window.__JH_E3_READ()).state,p=s.actors.pc_001;return window.__JH_E3.geo.routeWithinLocation(p.locationId,p.areaId,'Lecture Hall');}")
   assert route and len(route)>1,route
   before=read(page)['revision'];page.locator('#jh-map-root').get_by_role('button',name='Enter '+route[1],exact=True).click();wait_revision(page,before+1)
  before=read(page)['revision'];page.locator('#jh-character-depart').click();wait_revision(page,before+1)
  action(page,'job-enable');follow(page,'job');action(page,'job-meet')
  for shift in range(5):
   if shift and page.locator('[data-adventure-action="job-wait"]').is_visible():action(page,'job-wait')
   for _ in range(3):
    follow(page,'job');action(page,'job-step')
  assert read(page)['wallets']['pc_001']['spirit_stones']==20
  page.locator('[data-learning-skill]').select_option('Alchemy');action(page,'learn')
  state=read(page);assert state['wallets']['pc_001']['spirit_stones']==0
  assert 'Alchemy' in page.locator('#jh-source-practice-skill').text_content()
  assert state['sourceSystems']['inventory'].get('Basic Alchemy Tools',0)==0
  page.locator('#jh-source-panel').evaluate('(e)=>e.open=true')
  page.locator('#jh-source-practice-skill').select_option('Alchemy')
  before=state['revision'];page.locator('#jh-source-practice').click();wait_revision(page,before+1)
  follow(page,'spar');action(page,'spar');follow(page,'rest');action(page,'rest')
  follow(page,'spar')
  page.locator('#jh-map-panel').evaluate('(e)=>e.open=true')
  free=page.locator('#jh-walking-options button:enabled').first
  assert free.count()==1
  before=read(page)['revision'];free.click();wait_revision(page,before+1)
  assert read(page)['wallets']['pc_001']['spirit_stones']==0
  # Save/reload preserves all new ledgers and presentation.
  expected=read(page);page.locator('#jh-refresh').click()
  page.wait_for_function("!document.querySelector('[data-learning-skill]').disabled")
  assert read(page)==expected
  page.locator('#jh-config-panel').evaluate('(e)=>e.open=true');page.locator('#jh-verify').click()
  page.wait_for_function("document.getElementById('jianghu-status').textContent.includes('Replay verified')",timeout=30000)
  overflow=page.locator('#jianghu-panel').evaluate('(e)=>e.scrollWidth-e.clientWidth')
  assert overflow<=1,(width,overflow)
  # A different chat must not inherit the Dao draft or old action commands.
  page.locator('#jh-adventure-panel').evaluate('(e)=>e.open=true')
  page.evaluate("()=>{window.__JH_ST_CONTEXT.chatId='e3-second';window.__JH_ST_CONTEXT.chatMetadata={};window.__JH_HOST_EMIT('CHAT_CHANGED');}")
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('No campaign')")
  assert page.locator('[data-dao]').input_value()==''
  assert page.locator('#jh-adventure-root [data-part="body"]').is_hidden()
  choose_story(page,'Letters for a Living')
  assert page.locator('[data-part="lesson-card"]').is_hidden()
  assert read(page)['actors']['pc_001']['qi']==0
  assert page.locator('[data-adventure-action="pill"]').is_disabled()
  assert errors==[],errors
  row={'suite':'E3_ADVENTURE_UI','width':width,'status':'PASS','white_jade_revision':expected['revision'],'cases':['first_lesson_no_initial_skills','dao_escaped','departure_warning','recovery','paid_learning_from_jobs','known_skill_practice','safe_spar','walking_at_zero_funds','reload_replay','chat_scope_draft_reset','mortal_no_awakening'],'page_errors':0,'overflow_pixels':overflow}
  results.append(row);print(json.dumps(row),flush=True);page.close()
 browser.close()
if os.environ.get('JH_E3_UI_RESULTS'):pathlib.Path(os.environ['JH_E3_UI_RESULTS']).write_text(json.dumps(results,indent=2)+'\n')
