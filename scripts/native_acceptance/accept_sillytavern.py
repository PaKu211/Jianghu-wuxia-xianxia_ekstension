#!/usr/bin/env python3
"""Real, pinned SillyTavern acceptance. Uses its HTTP/ESM APIs; no host mocks."""
import argparse,json,pathlib,subprocess,time,urllib.request,shutil,hashlib,traceback,uuid,os
import sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
P=argparse.ArgumentParser();P.add_argument('--extension',type=pathlib.Path,required=True);P.add_argument('--output',type=pathlib.Path,required=True);P.add_argument('--widths',default='390,1280');P.add_argument('--local-model',action='store_true');P.add_argument('--package',type=pathlib.Path);a=P.parse_args()
HOST_ROOT=pathlib.Path(os.environ['JH_NATIVE_HOSTS']).resolve();BASE=HOST_ROOT.parent;HOST=HOST_ROOT/'SillyTavern';OUT=a.output.resolve();a.extension=a.extension.resolve();OUT.mkdir(parents=True,exist_ok=True);DATA=OUT/'host-data';DATA.mkdir(exist_ok=True);target=DATA/'default-user/extensions/jianghu-engine';
if target.exists():shutil.rmtree(target)
shutil.copytree(a.extension,target,dirs_exist_ok=True)
settings=DATA/'default-user/settings.json';settings.parent.mkdir(parents=True,exist_ok=True)
# A real host setting selects an unconnected local backend and suppresses first-run Horde lookups.
if not settings.exists():
 d=json.loads((HOST/'default/content/settings.json').read_text());d['main_api']='textgenerationwebui';settings.write_text(json.dumps(d,ensure_ascii=False,indent=2))
manifest=json.loads((target/'manifest.json').read_text());results={'schema':'jianghu-real-sillytavern-acceptance-v1','hostVersion':'1.19.1','hostCommit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=HOST,text=True).strip(),'runId':uuid.uuid4().hex[:8],'extensionVersion':manifest['version'],'widths':[],'realProvider':'NOT_RUN','hostMocked':False,'packageSha256':hashlib.sha256(a.package.read_bytes()).hexdigest() if a.package else None,'fileHashes':{str(f.relative_to(target)):hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(target.rglob('*')) if f.is_file()},'gates':[]}
server=None;log=None;model=None;model_log=None

def save_results(): (OUT/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
def start_server():
 global server,log
 log=(OUT/'server.log').open('a');server=subprocess.Popen(['node','server.js','--port','8127','--listen','false','--autorun','false','--dataRoot',str(DATA)],cwd=HOST,stdout=log,stderr=subprocess.STDOUT)
 for _ in range(120):
  if server.poll() is not None:raise RuntimeError('SillyTavern exited')
  try:
   with urllib.request.urlopen('http://127.0.0.1:8127/',timeout=1) as r:assert r.status==200
   return
  except Exception:time.sleep(.25)
 raise RuntimeError('SillyTavern start timeout')
def stop_server():
 global server,log
 if server:
  server.terminate()
  try:server.wait(timeout=8)
  except subprocess.TimeoutExpired:server.kill();server.wait()
  server=None
 if log:log.close();log=None

def ready(page):page.wait_for_function("document.querySelector('#jianghu-launcher')&&globalThis.SillyTavern?.getContext?.().eventTypes",timeout=45000)
def opened(page):
 if not page.locator('#jianghu-panel').is_visible():page.locator('#jianghu-launcher').click()
def rev(page,n):page.wait_for_function("n=>document.querySelector('#jianghu-state')?.textContent.includes('Rev '+n)",arg=n,timeout=45000)
def read(page):return page.evaluate("""async()=>{const base='/scripts/extensions/third-party/jianghu-engine/src/';const {currentHost}=await import(base+'host/adapters.js');const {CampaignRepository}=await import(base+'core/repository.js');const {ChatBranchReconciler}=await import(base+'ai/chat-reconcile.js');const host=await currentHost(),repo=new CampaignRepository(host.storage),guard=new ChatBranchReconciler(repo,host.storage,host.chatId);return guard.readActive();} """)
def verify(page):
 page.locator('#jh-config-panel').evaluate('(e)=>e.open=true');page.locator('#jh-verify').click();page.wait_for_function("document.querySelector('#jianghu-status').textContent.includes('Replay verified')",timeout=45000)
def gate(width,name,**evidence):
 result={'width':width,'name':name,'pass':True,**evidence};results['gates'].append(result);save_results();print(json.dumps(result,ensure_ascii=False),flush=True)
def host_character(page,name):
 return page.evaluate("""async name=>{await new Promise(resolve=>{const c=SillyTavern.getContext();c.eventSource.once(c.eventTypes.APP_READY,resolve);});const c=SillyTavern.getContext();let avatar=c.characters.find(x=>x.name===name)?.avatar;if(!avatar){const f=new FormData();f.set('ch_name',name);f.set('description','Disposable local extension acceptance character.');f.set('first_mes','The academy gate opens.');f.set('scenario','Jianghu acceptance only.');const r=await fetch('/api/characters/create',{method:'POST',headers:c.getRequestHeaders({omitContentType:true}),body:f});if(!r.ok)throw Error('Character create '+r.status);avatar=await r.text();await c.getCharacters();}const fresh=SillyTavern.getContext();const id=fresh.characters.findIndex(x=>x.avatar===avatar);await fresh.selectCharacterById(id);await SillyTavern.getContext().saveMetadata();return {name,avatar,id,chatId:SillyTavern.getContext().chatId};}""",name)
def switch(page,chat_id):
 page.evaluate("async id=>{await SillyTavern.getContext().openCharacterChat(id);await SillyTavern.getContext().saveMetadata();}",chat_id)
 page.wait_for_function("id=>SillyTavern.getContext().chatId===id",arg=chat_id)
 page.wait_for_timeout(200)

def body_digest(page):return page.evaluate("JSON.stringify(SillyTavern.getContext().chat)")
try:
 if a.local_model:
  model_root=HOST_ROOT/'local_model';model_log=(OUT/'local-model.log').open('w');model=subprocess.Popen([str(model_root/'llama/llama-b12760/llama-server'),'-m',str(model_root/'qwen2.5-1.5b-instruct-q5_k_m.gguf'),'--host','127.0.0.1','--port','8128','-c','8192','-t','4','-np','1','--reasoning','off','-n','256','--alias','jianghu-local-test'],stdout=model_log,stderr=subprocess.STDOUT)
  for _ in range(120):
   if model.poll() is not None:raise RuntimeError('Local model process stopped')
   try:
    with urllib.request.urlopen('http://127.0.0.1:8128/health',timeout=1) as r:assert r.status==200
    break
   except Exception:time.sleep(.25)
  else:raise RuntimeError('Local model startup timeout')
 start_server()
 with sync_playwright() as p:
  browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  for width in map(int,a.widths.split(',')):
   results['widths'].append(width);context=browser.new_context(viewport={'width':width,'height':900},accept_downloads=True);page=context.new_page();page.set_default_timeout(30000);errors=[];console=[];network=[]
   page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:console.append({'type':m.type,'text':m.text}));page.on('request',lambda r:network.append({'method':r.method,'url':r.url}))
   try:
    page.goto('http://127.0.0.1:8127/',wait_until='domcontentloaded');ready(page)
    page.wait_for_timeout(2000)
    if page.locator('dialog[open] .onboarding').count():page.locator('dialog[open] .popup-input').fill('Jianghu Acceptance');page.locator('dialog[open] .popup-button-ok').click()
    page.wait_for_function('SillyTavern.getContext().loader.active().length===0',timeout=60000)
    info=host_character(page,f'Jianghu Native {width} {results["runId"]}');opened(page);page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('No campaign')",timeout=30000)
    primary=info['chatId'];before=body_digest(page);page.locator('#jh-config-panel').evaluate('(e)=>e.open=true');page.locator('#jh-native-preflight').click();page.wait_for_function("document.querySelector('#jh-native-report').textContent.includes('METADATA_MATCH')")
    preflight=json.loads(page.locator('#jh-native-report').inner_text());assert preflight['platform']=='sillytavern' and preflight['crypto']['sha256'] and preflight['capabilities']['storage'];assert 'jianghu.engine.v1' not in page.evaluate('SillyTavern.getContext().chatMetadata');gate(width,'real_host_module_crypto_readback',preflight=preflight)
    page.locator('#jh-character-setup').evaluate('(e)=>e.open=true');page.locator('#jh-character-name').fill(f'Native Bao {width}');assert 'Wallet: 0 Spirit Stones' in page.locator('#jh-character-preview').inner_text();page.locator('#jh-character-name').fill('');assert page.locator('#jh-character-create').is_disabled();page.locator('#jh-character-name').fill(f'Native Bao {width}');assert before==body_digest(page)
    start=time.perf_counter();page.locator('#jh-character-create').click();rev(page,1);created=read(page);create_ms=round((time.perf_counter()-start)*1000,2);pc=created['state']['actors']['pc_001'];assert pc['displayName']==f'Native Bao {width}' and pc['locationId']=='White Jade Academy' and pc['hp']==180;assert created['state']['wallets']['pc_001']['spirit_stones']==0;verify(page)
    assert page.evaluate('document.querySelector("#jianghu-panel").scrollWidth<=document.querySelector("#jianghu-panel").clientWidth+1')
    page.screenshot(path=str(OUT/f'created-{width}.png'));gate(width,'create_and_replay',stateHash=created['stateHash'],durationMs=create_ms)
    # Official dry-run deliberately skips extension interceptors and sends no model request.
    page.locator('#jh-config-panel').evaluate('(e)=>e.open=true');page.locator('#jh-injection').check();before_prompt=read(page)['stateHash'];chat_before=body_digest(page)
    capture=page.evaluate("""async()=>{const c=SillyTavern.getContext();let payload=null;const hook=(data,dryRun)=>{if(dryRun)payload=JSON.parse(JSON.stringify(data));};c.eventSource.on(c.eventTypes.GENERATE_AFTER_DATA,hook);try{await c.generate('normal',{},true);}finally{c.eventSource.removeListener(c.eventTypes.GENERATE_AFTER_DATA,hook);}return {payload,slot:c.extensionPrompts['jianghu.engine.v1.narrator']};}""")
    (OUT/f'prompt-{width}.json').write_text(json.dumps(capture,ensure_ascii=False,indent=2));assert read(page)['stateHash']==before_prompt and body_digest(page)==chat_before;gate(width,'real_prompt_dryrun_preserves_state',dryRunSkipsInterceptors=True,payloadPresent=bool(capture.get('payload')))
    page.locator('#jh-gm-panel').evaluate('(e)=>e.open=true');page.locator('#jh-gm-input').fill('wait 2 ticks');page.locator('#jh-gm-propose').click();page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled");assert read(page)['stateHash']==before_prompt;page.locator('#jh-gm-confirm').click();rev(page,2);committed=read(page);assert committed['state']['logicalTick']==2;verify(page);gate(width,'offline_review_explicit_commit',stateHash=committed['stateHash'])
    # The real host writes a JSONL file; compare its persisted namespace head with the actual repository read.
    path=DATA/'default-user/chats'/info['avatar'].removesuffix('.png')/(primary+'.jsonl');header=json.loads(path.read_text().splitlines()[0]);assert header['chat_metadata']['jianghu.engine.v1']['head/branch-main']['revision']==2 and header['chat_metadata']['jianghu.engine.v1']['commit/branch-main/2']['stateHash']==committed['stateHash'];gate(width,'disk_jsonl_matches_verified_head',jsonlBytes=path.stat().st_size)
    page.reload(wait_until='domcontentloaded');ready(page);page.wait_for_function('SillyTavern.getContext().loader.active().length===0');host_character(page,info['name']);switch(page,primary);opened(page);rev(page,2);assert read(page)['stateHash']==committed['stateHash'];verify(page);gate(width,'webview_reload_durable',stateHash=committed['stateHash'])
    page.locator('#jh-config-panel').evaluate('(e)=>e.open=true')
    with page.expect_download() as event:page.locator('#jh-export').click()
    export=pathlib.Path(event.value.path()).read_bytes();(OUT/f'campaign-{width}.json').write_bytes(export)
    secondary=f'Jianghu empty {width}';switch(page,secondary);page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('No campaign')");assert not page.evaluate("SillyTavern.getContext().extensionPrompts['jianghu.engine.v1.narrator']?.value");assert 'jianghu.engine.v1' not in page.evaluate('SillyTavern.getContext().chatMetadata')
    page.locator('#jh-file').set_input_files({'name':'verified-save.json','mimeType':'application/json','buffer':export});rev(page,2);assert read(page)['stateHash']==committed['stateHash'];verify(page)
    switch(page,primary);rev(page,2);assert read(page)['stateHash']==committed['stateHash'];gate(width,'chat_switch_export_import_isolation',exportSha256=hashlib.sha256(export).hexdigest())
    # Actual host process restart, retaining only persisted disk data and normal browser cookies.
    stop_server();start_server();page.reload(wait_until='domcontentloaded');ready(page);page.wait_for_function('SillyTavern.getContext().loader.active().length===0');host_character(page,info['name']);switch(page,primary);opened(page);rev(page,2);assert read(page)['stateHash']==committed['stateHash'];verify(page);gate(width,'node_host_restart_durable',stateHash=committed['stateHash'])
    generation_requests=[x for x in network if '/generate' in x['url'] or '/completions' in x['url']];assert not generation_requests,generation_requests;assert not errors,errors;gate(width,'no_model_requests_or_page_errors',requests=len(network))
    if a.local_model and width==1280:
     page.evaluate("""()=>{$('#main_api').val('openai').trigger('change');$('#chat_completion_source').val('custom').trigger('change');$('#custom_api_url_text').val('http://127.0.0.1:8128/v1').trigger('input');$('#custom_model_id').val('jianghu-local-test').trigger('input');const c=SillyTavern.getContext();c.chatCompletionSettings.temp_openai=0;c.chatCompletionSettings.openai_max_tokens=256;$('#api_button_openai').trigger('click');}""")
     page.wait_for_function("SillyTavern.getContext().onlineStatus!=='no_connection'",timeout=45000)
     page.locator('#jh-gm-panel').evaluate('(e)=>e.open=true');page.locator('#jh-gm-input').fill('I choose to WAIT for exactly 3 ticks.');start=time.perf_counter();page.locator('#jh-gm-ai').click();page.wait_for_function("!document.querySelector('#jh-gm-propose').disabled",timeout=60000)
     proposal=page.locator('#jh-gm-output').inner_text();(OUT/'actual-local-model-review.txt').write_text(proposal);assert 'REVIEW ONLY (host AI)' in proposal,proposal;assert proposal.startswith('WAIT ·'),proposal;assert '"value": 5' in proposal,proposal;assert read(page)['stateHash']==committed['stateHash'];page.locator('#jh-gm-cancel').click();assert read(page)['stateHash']==committed['stateHash'];gate(width,'actual_local_model_review_discard',durationMs=round((time.perf_counter()-start)*1000,2),model='Qwen2.5-1.5B-Instruct-Q5_K_M',modelServer='llama.cpp b12760')
     page.locator('#jh-gm-ai').click();page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled",timeout=60000);assert page.locator('#jh-gm-output').inner_text().startswith('WAIT ·');assert '"value": 5' in page.locator('#jh-gm-output').inner_text();assert read(page)['stateHash']==committed['stateHash'];page.locator('#jh-gm-confirm').click();rev(page,3);ai_record=read(page);assert ai_record['state']['logicalTick']==5;verify(page);gate(width,'actual_local_model_confirm',stateHash=ai_record['stateHash'],logicalTick=5)
     page.locator('#jh-gm-input').fill('I choose to WAIT for exactly 3 ticks.');page.locator('#jh-gm-ai').click();page.locator('#jh-gm-stop').click();page.wait_for_function("!document.querySelector('#jh-gm-propose').disabled",timeout=60000);page.wait_for_timeout(1500);assert read(page)['stateHash']==ai_record['stateHash'];assert page.locator('#jh-gm-confirm').is_disabled();gate(width,'actual_local_model_cancel_discards_result',stateHash=ai_record['stateHash'])
     page.locator('#jh-config-panel').evaluate('(e)=>e.open=true');page.locator('#jh-injection').check();narrator_hash=read(page)['stateHash'];chat_count=page.evaluate('SillyTavern.getContext().chat.length')
     normal=page.evaluate('''async()=>{const c=SillyTavern.getContext();let capture=null;const hook=(data,dryRun)=>{if(!dryRun)capture=JSON.parse(JSON.stringify(data));};c.eventSource.on(c.eventTypes.GENERATE_AFTER_DATA,hook);try{await c.generate('normal',{},false);}finally{c.eventSource.removeListener(c.eventTypes.GENERATE_AFTER_DATA,hook);}return {payload:capture,slot:c.extensionPrompts['jianghu.engine.v1.narrator'],chatLength:c.chat.length,lastMessage:c.chat.at(-1)?.mes};}''')
     (OUT/'actual-narrator-capture.json').write_text(json.dumps(normal,ensure_ascii=False,indent=2));assert '[JIANGHU_STATE_READ_ONLY]' in json.dumps(normal.get('payload')),normal;assert read(page)['stateHash']==narrator_hash;assert normal['chatLength']>chat_count;gate(width,'actual_narrator_prompt_and_generation',stateHash=narrator_hash,markerPresent=True,generatedCharacters=len(normal.get('lastMessage') or ''))
     results['realProvider']={'kind':'local','model':'Qwen2.5-1.5B-Instruct-Q5_K_M','server':'llama.cpp b12760','path':'SillyTavern getContext().generateRaw via custom OpenAI-compatible localhost backend','externalCredentials':False};save_results()


    # Bind an actual player message, commit through the UI, then edit through
    # the host UI. Its real event must fork the verified pre-action revision.
    before_bound=read(page);page.evaluate('SillyTavern.getContext().executeSlashCommandsWithOptions("/send wait 3 ticks")');page.wait_for_function('SillyTavern.getContext().chat.at(-1)?.mes==="wait 3 ticks"');page.locator('#jh-gm-panel').evaluate('(e)=>e.open=true')
    review_driver=pathlib.Path(__file__).with_name('gm_review_dom.js').read_text();import_args=','.join(json.dumps(value) for value in ['wait 3 ticks',before_bound['state']['revision'],primary])
    readiness_expression='(()=>{'+review_driver+';return nativeImportReadiness('+import_args+');})()'
    results.setdefault('importReadiness',[]).append({'width':width,**page.evaluate(readiness_expression)});save_results();page.wait_for_function(readiness_expression+'.ready')
    import_start=page.evaluate('()=>{'+review_driver+';return startNativePlayerImport('+import_args+');}');import_start['width']=width;results.setdefault('importStartReceipts',[]).append(import_start);save_results();assert import_start['ready'] and import_start['clickDelivered'] and import_start['observedClicks']==1,import_start
    page.wait_for_function('document.querySelector("#jh-gm-source").textContent.startsWith("Imported player message")&&document.querySelector("#jh-gm-input").value==="wait 3 ticks"')
    import_start['completed']=page.evaluate('()=>{'+review_driver+';return nativeGMState("wait 3 ticks");}');save_results()
    review_start=page.evaluate('()=>{'+review_driver+';return startNativeImportedReview("wait 3 ticks");}');results.setdefault('reviewStartReceipts',[]).append({'width':width,**review_start});save_results();assert review_start['ready'] and review_start['started'] and review_start['observedClicks']==1,review_start
    page.wait_for_function('!document.querySelector("#jh-gm-confirm").disabled');assert read(page)['stateHash']==before_bound['stateHash'];page.locator('#jh-gm-confirm').click();rev(page,before_bound['state']['revision']+1);bound=read(page);assert bound['state']['logicalTick']==before_bound['state']['logicalTick']+3
    page.locator('#jianghu-close').click();msg_index=page.evaluate('SillyTavern.getContext().chat.length-1');selector='.mes[mesid="'+str(msg_index)+'"]';page.locator(selector+' .mes_edit').dispatch_event('click');page.locator('.edit_textarea').fill('wait 4 ticks');page.locator(selector+' .mes_edit_done').click();opened(page);page.wait_for_function('document.querySelector("#jh-reconcile-result").textContent.includes("branch-rb-")',timeout=90000);rolled=read(page);assert rolled['state']['revision']==before_bound['state']['revision'] and rolled['state']['logicalTick']==before_bound['state']['logicalTick'];assert rolled['state']['branchId']!='branch-main';verify(page);gate(width,'actual_bound_turn_edit_forks_history',beforeHash=before_bound['stateHash'],committedHash=bound['stateHash'],forkHash=rolled['stateHash'])
    longrun=page.evaluate("""async()=>{const b='/scripts/extensions/third-party/jianghu-engine/src/';const {currentHost}=await import(b+'host/adapters.js');const {CampaignRepository}=await import(b+'core/repository.js');const {ChatBranchReconciler}=await import(b+'ai/chat-reconcile.js');const h=await currentHost(),repo=new CampaignRepository(h.storage),guard=new ChatBranchReconciler(repo,h.storage,h.chatId),branch=await guard.activeBranch();const first=await repo.read(branch);let row=first;const times=[],counts={};for(let i=0;i<120;i++){const c=i%4,kind=c===0?'WAIT':c===1?'MEDITATE':'MOVE_AREA',payload=c===0?{ticks:1}:c===1?{}:{toArea:c===2?'Meditation Gardens':'Lecture Hall'},t=performance.now();const result=await repo.dispatch({commandId:'native-long-'+i,campaignId:row.state.campaignId,branchId:branch,actorId:'pc_001',expectedRevision:row.state.revision,kind,payload,origin:'manual-ui'});if(!result.ok)throw Error(JSON.stringify(result));row=await repo.read(branch);times.push(performance.now()-t);counts[kind]=(counts[kind]||0)+1;}const t=performance.now(),audit=await repo.verifyReplay(branch);return {driver:'actual repository API through SillyTavern JSONL metadata',commits:120,counts,beforeHash:first.stateHash,afterHash:row.stateHash,revision:row.state.revision,logicalTick:row.state.logicalTick,elapsedCommitMs:times.reduce((a,b)=>a+b,0),medianCommitMs:times.sort((a,b)=>a-b)[60],maxCommitMs:Math.max(...times),replayMs:performance.now()-t,audit};}""");assert longrun['audit']['ok'];page.locator('#jh-refresh').click();rev(page,longrun['revision']);verify(page);gate(width,'actual_120_varied_commits_and_replay',**longrun)
    stop_server();start_server();page.reload(wait_until='domcontentloaded');ready(page);page.wait_for_function('SillyTavern.getContext().loader.active().length===0');host_character(page,info['name']);switch(page,primary);opened(page);rev(page,longrun['revision']);assert read(page)['stateHash']==longrun['afterHash'];verify(page);gate(width,'long_campaign_host_restart_durable',stateHash=longrun['afterHash'])


    lesson_chat='Jianghu Academy '+str(width)+' '+results['runId'];switch(page,lesson_chat);page.wait_for_function('document.querySelector("#jianghu-state").textContent.includes("No campaign")');page.locator('#jh-character-setup').evaluate('(e)=>e.open=true');page.locator('#jh-character-name').fill('Native Academy Bao');
    for option in page.locator('#jh-character-skills select').all():option.select_option('')
    page.locator('#jh-character-create').click();rev(page,1);page.locator('#jh-adventure-panel').evaluate('(e)=>e.open=true');lesson_steps=[]
    def lesson_action(name):
     before=read(page)['state']['revision'];page.wait_for_function('!document.querySelector("#jh-adventure-root [data-learning-skill]").disabled');page.locator('[data-adventure-action="'+name+'"]').click();rev(page,before+1);page.wait_for_function('!document.querySelector("#jh-adventure-root [data-learning-skill]").disabled');lesson_steps.append(name)
    def follow_lesson():
     for _ in range(20):
      if not page.locator('[data-adventure-action="lesson-move"]').is_visible():return
      lesson_action('lesson-move')
     raise AssertionError('Lesson route did not terminate')
    lesson_action('lesson-meet');lesson_action('lesson-step');lesson_action('lesson-step');follow_lesson();lesson_action('lesson-meet');lesson_action('lesson-step');follow_lesson();dao='<img src=x onerror=alert(1)> Patient {{path}}';page.locator('[data-dao]').fill(dao);lesson_action('lesson-step');lesson=read(page);assert lesson['state']['firstLesson']['dao']==dao and lesson['state']['firstLesson']['completedRevision'] is not None;assert lesson['state']['sourceSystems']['selectedSkills']==[];assert lesson['state']['sourceSystems']['inventory']['Jianghu Survival Jade']==1;assert page.locator('#jh-adventure-root img').count()==0;verify(page);page.locator('#jh-refresh').click();rev(page,lesson['state']['revision']);assert read(page)['stateHash']==lesson['stateHash'];gate(width,'actual_first_lesson_dom_arc_and_safe_dao',stateHash=lesson['stateHash'],revision=lesson['state']['revision'],steps=lesson_steps,initialSkills=[],survivalJade=1,escapedDao=True)

    if width==1280:
     rpg_chat='Jianghu RPG '+str(width)+' '+results['runId'];switch(page,rpg_chat);page.wait_for_function('document.querySelector("#jianghu-state").textContent.includes("No campaign")')
     driver=pathlib.Path(__file__).with_name('rpg_dom_campaign.js').read_text();rpg=page.evaluate('async()=>{'+driver+';return await runNativeRpgCampaign();}')
     page.screenshot(path=str(OUT/'native-rpg-1280.png'));gate(width,'actual_rpg_dom_campaign_and_replay',**rpg)
     stop_server();start_server();page.reload(wait_until='domcontentloaded');ready(page);page.wait_for_function('SillyTavern.getContext().loader.active().length===0');host_character(page,info['name']);switch(page,rpg_chat);opened(page);rev(page,rpg['revision']);assert read(page)['stateHash']==rpg['stateHash'];verify(page);gate(width,'actual_rpg_host_restart_durable',stateHash=rpg['stateHash'])
     origin_chat='Jianghu Source Origin '+str(width)+' '+results['runId'];switch(page,origin_chat);page.wait_for_function('document.querySelector("#jianghu-state").textContent.includes("No campaign")')
     origin=page.evaluate('async()=>{'+driver+';return await runNativeOriginCampaign();}');verify(page);gate(width,'actual_v2_origin_world_and_replay',**origin)
     stop_server();start_server();page.reload(wait_until='domcontentloaded');ready(page);page.wait_for_function('SillyTavern.getContext().loader.active().length===0');host_character(page,info['name']);switch(page,origin_chat);opened(page);rev(page,origin['revision']);assert read(page)['stateHash']==origin['stateHash'];verify(page);gate(width,'actual_v2_origin_host_restart_durable',stateHash=origin['stateHash'])
     creator_chat='Jianghu Creator '+str(width)+' '+results['runId'];switch(page,creator_chat);page.wait_for_function('document.querySelector("#jianghu-state").textContent.includes("No campaign")')
     creator_driver=pathlib.Path(__file__).with_name('creator_dom_campaign.js').read_text();creator=page.evaluate('async()=>{'+creator_driver+';return await runNativeCreatorCampaign();}');verify(page);gate(width,'actual_creator_dom_edits_agents_and_replay',**creator)
     stop_server();start_server();page.reload(wait_until='domcontentloaded');ready(page);page.wait_for_function('SillyTavern.getContext().loader.active().length===0');host_character(page,info['name']);switch(page,creator_chat);opened(page);rev(page,creator['revision']);assert read(page)['stateHash']==creator['stateHash'];verify(page);gate(width,'actual_creator_host_restart_durable',stateHash=creator['stateHash'])
     assert not errors,errors

   except Exception as e:
    try:(OUT/f'failure-state-{width}.json').write_text(json.dumps(page.evaluate('()=>{'+pathlib.Path(__file__).with_name('gm_review_dom.js').read_text()+';return nativeGMState("wait 3 ticks");}'),ensure_ascii=False,indent=2))
    except Exception:pass
    (OUT/f'debug-{width}.json').write_text(json.dumps(page.evaluate("()=>({inner:[innerWidth,innerHeight],visual:[visualViewport.width,visualViewport.height,visualViewport.scale],launcher:{html:document.querySelector('#jianghu-launcher').outerHTML,box:document.querySelector('#jianghu-launcher').getBoundingClientRect().toJSON(),style:[...document.styleSheets].map(s=>s.href),css:JSON.stringify(Object.fromEntries(['position','top','right','bottom','left','height','width','display','transform','zIndex'].map(k=>[k,getComputedStyle(document.querySelector('#jianghu-launcher'))[k]])))},body:{box:document.body.getBoundingClientRect().toJSON(),transform:getComputedStyle(document.body).transform}})"),indent=2));results['failure']={'width':width,'error':str(e),'traceback':traceback.format_exc()};page.screenshot(path=str(OUT/f'failure-{width}.png'));(OUT/f'failure-{width}.txt').write_text(page.locator('body').inner_text());save_results();raise
   finally:
    (OUT/f'console-{width}.json').write_text(json.dumps({'errors':errors,'console':console},ensure_ascii=False,indent=2));(OUT/f'network-{width}.json').write_text(json.dumps(network,indent=2));context.close()
  browser.close()
 results['pass']=True;save_results();print('PASS actual SillyTavern acceptance',flush=True)
finally:
 stop_server()
 if model:
  model.terminate()
  try:model.wait(timeout=8)
  except subprocess.TimeoutExpired:model.kill();model.wait()
 if model_log:model_log.close()
