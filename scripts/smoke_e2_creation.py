#!/usr/bin/env python3
"""E2 actual extension UI, isolated Chromium/mock host; not native acceptance."""
import hashlib,json,os,pathlib,subprocess,tempfile
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
script=subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],cwd=ROOT,text=True)
needle="window.__JH_ENTRY=load('/src/index.js','/src/index.js');"
assert needle in script
script=script.replace(needle,"""window.__JH_E2={repo:load('/src/index.js','/src/core/repository.js'),host:load('/src/index.js','/src/host/adapters.js')};
window.__JH_E2_READ=async()=>{const h=await window.__JH_E2.host.currentHost();return new window.__JH_E2.repo.CampaignRepository(h.storage).read('branch-main');};"""+needle)
html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"e2-first",chat:[]};</script><script>'+script+'</script></body></html>'

def ready(page):
 page.wait_for_function("!document.getElementById('jh-character-create').disabled",timeout=30000)

def new_chat(page,name):
 page.evaluate('''name=>{window.__JH_ST_CONTEXT.chatId=name;window.__JH_ST_CONTEXT.chatMetadata={};window.__JH_HOST_EMIT('CHAT_CHANGED');}''',name)
 page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('No campaign')",timeout=30000)
 page.locator('#jh-character-setup').evaluate('(e)=>e.open=true')
 ready(page)

def revision(page,n):
 page.wait_for_function("n=>document.getElementById('jianghu-state').textContent.includes('Rev '+n)",arg=n,timeout=30000)

def verify(page):
 page.locator('#jh-config-panel').evaluate('(e)=>e.open=true');page.locator('#jh-verify').click()
 page.wait_for_function("document.getElementById('jianghu-status').textContent.includes('Replay verified')",timeout=30000)

def read(page):
 return page.evaluate('window.__JH_E2_READ()')

with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850},accept_downloads=True);page.set_default_timeout(15000);errors=[]
  page.on('pageerror',lambda error:errors.append(str(error)))
  page.expose_function('__e2Hash',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
  page.set_content('<!doctype html><html><body></body></html>')
  page.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__e2Hash(Array.from(new Uint8Array(buf)))).buffer}});Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')});}''')
  page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').click();page.locator('#jh-character-setup').evaluate('(e)=>e.open=true');ready(page)
  assert page.locator('#jh-character-story option').count()==94
  assert page.locator('#jh-character-story optgroup').first.locator('option').count()==23
  assert page.locator('#jh-character-story').input_value()=='White Jade Initiate'
  assert 'HP 180/180' in page.locator('#jh-character-preview').inner_text()
  assert 'Wallet: 0 Spirit Stones' in page.locator('#jh-character-preview').inner_text()
  assert page.locator('#jh-character-location').input_value()=='White Jade Academy'
  assert page.locator('#jh-character-area').input_value()=='Lecture Hall'
  assert page.locator('select[data-category="Cultivation Realm"]').is_disabled()
  # Drafts and invalid choices never write a campaign or call an AI provider.
  page.locator('#jh-character-name').fill('')
  assert page.locator('#jh-character-create').is_disabled()
  page.locator('#jh-character-name').fill('Bao <Shan>')
  body=page.locator('[data-character-attribute="body"]');body.fill('17')
  assert page.locator('#jh-character-create').is_disabled()
  body.fill('13');ready(page)
  skills=page.locator('#jh-character-skills select')
  skills.nth(0).select_option('Commerce')
  assert '200 × Spirit Stones from skill:Commerce' in page.locator('#jh-character-preview').inner_text()
  skills.nth(1).select_option('Commerce')
  assert page.locator('#jh-character-create').is_disabled()
  page.locator('#jh-character-reset').click();ready(page)
  extended=page.locator('#jh-character-story optgroup').nth(1).locator('option').first.get_attribute('value')
  page.locator('#jh-character-story').select_option(extended);ready(page)
  assert 'Extended opening' in page.locator('#jh-character-preview').inner_text()
  assert page.locator('#jh-character-realm').input_value()=='Foundation Establishment'
  page.locator('#jh-character-story').select_option('White Jade Initiate');ready(page)
  assert page.evaluate('Object.keys(window.__JH_ST_CONTEXT.chatMetadata).length')==0
  assert not page.evaluate('window.__JH_ST_CONTEXT.generateRaw')
  if os.environ.get('JH_E2_SCREENSHOTS'):
   shots=pathlib.Path(os.environ['JH_E2_SCREENSHOTS']);shots.mkdir(parents=True,exist_ok=True)
   page.locator('#jianghu-panel').evaluate('(e)=>e.scrollTop=0')
   page.screenshot(path=str(shots/f'e2-character-{width}.png'))

  # Actual location, name escaping, economy, source state and single commit.
  page.locator('#jh-character-create').click();revision(page,1)
  record=read(page);state=record['state'];pc=state['actors']['pc_001']
  assert pc['displayName']=='Bao <Shan>' and pc['locationId']=='White Jade Academy' and pc['areaId']=='Lecture Hall',pc
  assert pc['hp']==pc['maxHp']==180 and pc['qi']==pc['maxQi']==100
  assert state['wallets']['pc_001']=={'spirit_stones':0}
  assert state['inventories']['pc_001']['items']=={}
  assert state['sourceSystems']['inventory']=={'Jianghu Survival Jade':1}
  assert state['sourceSystems']['format']=='jianghu-main-source-v4'
  assert state['sourceSystems']['progression']=={'attributeIncreases':{}}
  assert state['actors']['npc_001']['locationId']=='Amber Brew Village'
  assert page.locator('#jianghu-state').inner_text().find('Bao <Shan>')>=0
  assert page.locator('#jianghu-state shan').count()==0
  page.locator('#jh-character-setup').evaluate('(e)=>e.open=true')
  assert page.locator('#jh-character-create').is_disabled()
  assert page.evaluate('document.querySelector("#jianghu-panel").scrollWidth<=document.querySelector("#jianghu-panel").clientWidth+1')
  page.locator('#jh-refresh').click();revision(page,1)
  assert read(page)['stateHash']==record['stateHash']
  verify(page)
  with page.expect_download() as event:page.locator('#jh-export').click()
  exported=pathlib.Path(event.value.path()).read_bytes()
  new_chat(page,'e2-import')
  page.locator('#jh-file').set_input_files({'name':'e2-save.json','mimeType':'application/json','buffer':exported})
  revision(page,1);assert read(page)['stateHash']==record['stateHash'];verify(page)
  print(json.dumps({'suite':'E2_CREATION_UI','width':width,'case':'preview_create_export_reload_import','pass':True}),flush=True)
  # The one-time origin journey makes a zero-stone academy start playable.
  page.locator('#jh-map-panel').evaluate('(e)=>e.open=true')
  page.wait_for_function("!document.getElementById('jh-character-depart').disabled",timeout=30000)
  assert '32 ticks' in page.locator('#jh-character-departure-status').inner_text()
  assert 'no fare' in page.locator('#jh-character-departure-status').inner_text()
  page.locator('#jh-character-depart').click();revision(page,2)
  departed=read(page)['state'];assert departed['actors']['pc_001']['locationId']=='Amber Brew Village' and departed['actors']['pc_001']['areaId']=='Market Square'
  assert departed['logicalTick']==32 and departed['wallets']['pc_001']['spirit_stones']==0
  assert departed['characterJourney']['arrivalTick']==32
  assert page.locator('#jh-character-departure').is_hidden()
  verify(page)
  print(json.dumps({'suite':'E2_CREATION_UI','width':width,'case':'one_time_origin_journey','pass':True}),flush=True)

  # Legacy creation and attachment preserve existing behavior.
  new_chat(page,'e2-legacy');page.locator('#jh-create').click();revision(page,0)
  page.locator('#jh-source-panel').evaluate('(e)=>e.open=true');page.locator('#jh-source-start').select_option('A Seat at the Table');page.locator('#jh-source-attach').click();revision(page,1)
  old=read(page)['state'];assert old['actors']['pc_001']['locationId']=='Amber Brew Village'
  assert old['wallets']['pc_001']['spirit_stones']==250 and old['inventories']['pc_001']['items']=={'spirit_pill':1}
  assert 'characterStart' not in old;verify(page)
  # Existing untouched genesis can opt into real source creation exactly once.
  new_chat(page,'e2-existing-genesis');page.locator('#jh-create').click();revision(page,0)
  page.locator('#jh-character-story').select_option('A Seat at the Table');ready(page);page.locator('#jh-character-create').click();revision(page,1)
  story=read(page)['state'];assert story['actors']['pc_001']['locationId']=='Spice Quarter' and story['actors']['pc_001']['areaId']=='Noodle Row'
  assert story['wallets']['pc_001']['spirit_stones']==30
  assert not story['sourceSystems']['tracked'];verify(page)
  print(json.dumps({'suite':'E2_CREATION_UI','width':width,'case':'legacy_and_opt_in_genesis','pass':True}),flush=True)
  # Uncultivated keeps required traits, zero Qi and authored mundane origin.
  new_chat(page,'e2-mortal');page.locator('#jh-character-story').select_option('A Field to Tend');ready(page)
  assert 'Qi 0/0' in page.locator('#jh-character-preview').inner_text()
  assert 'supervised awakening' in page.locator('#jh-character-preview').inner_text()
  for category in ('Cultivation Realm','Cultivation Root','Cultivation Background','Physique'):assert page.locator(f'select[data-category="{category}"]').is_disabled()
  page.locator('#jh-character-create').click();revision(page,1)
  mortal=read(page)['state'];assert mortal['actors']['pc_001']['realmId']=='Uncultivated' and mortal['actors']['pc_001']['qi']==0
  assert mortal['actors']['pc_001']['locationId']=='Spirit Grain Farm' and mortal['actors']['pc_001']['areaId']=='farmhouse'
  verify(page)
  print(json.dumps({'suite':'E2_CREATION_UI','width':width,'case':'uncultivated_origin','pass':True}),flush=True)
  # Recover a complete saved character after a single post-head verification read fails.
  new_chat(page,'e2-recover');page.locator('#jh-character-story').select_option('White Jade Initiate');page.locator('#jh-character-name').fill('Recovered Once');ready(page)
  page.evaluate('''()=>{const S=window.__JH_E2.host.SillyStorage.prototype;window.__e2StorageGet=S.get;S.get=async function(key){const value=await window.__e2StorageGet.call(this,key);if(key==='head/branch-main'&&value?.revision===1&&!window.__e2ReadFailed){window.__e2ReadFailed=true;throw Error('E2_TRANSIENT_VERIFICATION_READ');}return value;};}''')
  page.locator('#jh-character-create').click()
  page.wait_for_function("document.getElementById('jianghu-status').textContent.includes('Saved character recovered')",timeout=30000);revision(page,1)
  recovered=read(page)['state'];assert recovered['actors']['pc_001']['displayName']=='Recovered Once' and recovered['revision']==1
  assert page.evaluate('window.__e2ReadFailed===true')
  page.evaluate('()=>{window.__JH_E2.host.SillyStorage.prototype.get=window.__e2StorageGet;}')
  verify(page)
  print(json.dumps({'suite':'E2_CREATION_UI','width':width,'case':'post_head_read_recovery','pass':True}),flush=True)
  # Capture draft before asynchronous persistence even if DOM is changed externally.
  new_chat(page,'e2-snapshot');page.locator('#jh-character-story').select_option('White Jade Initiate');page.locator('#jh-character-name').fill('Captured Name');ready(page)
  page.evaluate('''()=>{const R=window.__JH_E2.repo.CampaignRepository.prototype;window.__e2OriginalCreate=R.createCharacter;R.createCharacter=async function(...args){window.__e2Entered=true;await new Promise(resolve=>window.__e2Release=resolve);return window.__e2OriginalCreate.apply(this,args);};}''')
  page.locator('#jh-character-create').click();page.wait_for_function('window.__e2Entered===true')
  assert page.locator('#jh-character-name').is_disabled() and page.locator('#jh-character-story').is_disabled()
  page.evaluate('''()=>{const node=document.querySelector('#jh-character-name');node.value='Changed After Click';node.dispatchEvent(new Event('input'));window.__e2Release();}''')
  revision(page,1);assert read(page)['state']['actors']['pc_001']['displayName']=='Captured Name'
  page.evaluate('()=>{window.__JH_E2.repo.CampaignRepository.prototype.createCharacter=window.__e2OriginalCreate;}')
  verify(page)
  # A result returning after chat switch must never select or render in the new chat.
  new_chat(page,'e2-scope-old');page.locator('#jh-character-name').fill('Old Chat Only');ready(page)
  page.evaluate('''()=>{const R=window.__JH_E2.repo.CampaignRepository.prototype;R.createCharacter=async function(...args){const result=await window.__e2OriginalCreate.apply(this,args);window.__e2Persisted=true;await new Promise(resolve=>window.__e2Finish=resolve);return result;};}''')
  page.locator('#jh-character-create').click();page.wait_for_function('window.__e2Persisted===true',timeout=30000)
  page.evaluate('''()=>{window.__e2OldMetadata=window.__JH_ST_CONTEXT.chatMetadata;window.__JH_ST_CONTEXT.chatId='e2-scope-new';window.__JH_ST_CONTEXT.chatMetadata={};window.__JH_HOST_EMIT('CHAT_CHANGED');window.__e2Finish();}''')
  page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('No campaign')",timeout=30000);ready(page)
  assert page.evaluate('Object.keys(window.__JH_ST_CONTEXT.chatMetadata).length')==0
  assert page.evaluate('window.__e2OldMetadata["jianghu.engine.v1"]["head/branch-main"].revision')==1
  assert 'Old Chat Only' not in page.locator('#jianghu-state').inner_text()
  assert 'Character saved' not in page.locator('#jianghu-status').inner_text()
  assert not errors,errors
  print(json.dumps({'suite':'E2_CREATION_UI','width':width,'case':'draft_snapshot_and_chat_scope_races','pass':True}),flush=True)
  page.close()
 browser.close()
print('PASS E2 CHARACTER CREATION BROWSER: 6 scenario groups x 2 widths; mock host, no native or provider claim',flush=True)
