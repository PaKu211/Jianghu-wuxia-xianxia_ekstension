#!/usr/bin/env python3
"""Actual pinned TauriTavern WebKit + Rust store acceptance; no mock host APIs.

Automation uses WebKit's own remote inspector, real host navigation, extension
DOM controls, and explicit repository API drivers for the long campaign gate.
"""
import argparse,hashlib,json,pathlib,shutil,time,traceback,uuid,subprocess
from native_tauri_runtime import NativeTauri,BASE,HOST

p=argparse.ArgumentParser();p.add_argument('--extension',type=pathlib.Path,required=True);p.add_argument('--output',type=pathlib.Path,required=True);p.add_argument('--package',type=pathlib.Path);a=p.parse_args()
OUT=a.output.resolve();OUT.mkdir(parents=True,exist_ok=True);EXT=a.extension.resolve()
DATA=HOST/'squashfs-root/usr/bin/data/default-user';TARGET=DATA/'extensions/jianghu-engine'
if TARGET.exists():shutil.rmtree(TARGET)
shutil.copytree(EXT,TARGET)
manifest=json.loads((TARGET/'manifest.json').read_text())
R={'schema':'jianghu-real-tauritavern-acceptance-v1','hostVersion':'2.4.0','hostCommit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=HOST/'TauriTavern',text=True).strip(),'extensionVersion':manifest['version'],'runId':uuid.uuid4().hex[:8],'hostMocked':False,'packageSha256':hashlib.sha256(a.package.read_bytes()).hexdigest() if a.package else None,'runtime':'official Linux AppImage; real WebKitGTK and native Rust filesystem store','fileHashes':{str(f.relative_to(TARGET)):hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(TARGET.rglob('*')) if f.is_file()},'gates':[]}
def save(): (OUT/'results.json').write_text(json.dumps(R,ensure_ascii=False,indent=2))
def gate(name,**evidence):
 v={'name':name,'pass':True,**evidence};R['gates'].append(v);save();print(json.dumps(v,ensure_ascii=False),flush=True)
def await_host_idle(ins,phase):
 # APP_READY can precede completion of a host chat-loading action. Observe the
 # real loader handles and wait before navigating; do not suppress host errors.
 start=time.perf_counter();before=ins.eval('SillyTavern.getContext().loader.active().length')
 ins.wait('SillyTavern.getContext().loader.active().length===0',timeout=60)
 R.setdefault('hostReadiness',[]).append({'phase':phase,'activeBefore':before,'activeAfter':ins.eval('SillyTavern.getContext().loader.active().length'),'waitMs':round((time.perf_counter()-start)*1000,2),'toasts':ins.eval('[...document.querySelectorAll(".toast-error")].map(x=>x.textContent)')});save()
def setup(ins,chat=None):
 ins.wait('!!globalThis.SillyTavern?.getContext',timeout=60);time.sleep(2)
 if ins.eval('!!document.querySelector("dialog[open] .onboarding")'):ins.fill('dialog[open] .popup-input','Jianghu Native Acceptance');ins.click('dialog[open] .popup-button-ok')
 ins.wait('!!document.querySelector("#jianghu-launcher")',timeout=60)
 ins.async_eval('new Promise(resolve=>{const c=SillyTavern.getContext();c.eventSource.once(c.eventTypes.APP_READY,resolve);})',timeout=60)
 await_host_idle(ins,'setup-before-character-selection')
 ins.async_eval('(async()=>{const c=SillyTavern.getContext();const id=c.characters.findIndex(x=>x.name==="Jianghu Acceptance Host");if(id<0)throw Error("Synthetic test character absent");await c.selectCharacterById(id);})()')
 await_host_idle(ins,'setup-after-character-selection')
 if chat:switch(ins,chat)
 if ins.eval('document.querySelector("#jianghu-panel").hidden'):ins.click('#jianghu-launcher')
 # This module is the delivered extension, imported from the real host route.
 ins.async_eval('(async()=>{const b="/scripts/extensions/third-party/jianghu-engine/src/";globalThis.__JH_NATIVE_MODULES={...(await import(b+"host/adapters.js")),...(await import(b+"core/repository.js")),...(await import(b+"ai/chat-reconcile.js"))};return true;})()')
def switch(ins,chat):
 await_host_idle(ins,'before-chat-switch')
 ins.async_eval('(async()=>{await SillyTavern.getContext().openCharacterChat('+json.dumps(chat)+');await SillyTavern.getContext().saveMetadata();return true;})()');ins.wait('SillyTavern.getContext().chatId==='+json.dumps(chat));time.sleep(.4)
 await_host_idle(ins,'after-chat-switch')
def api(ins,body,timeout=60):
 return ins.async_eval('(async()=>{const {currentHost,CampaignRepository,ChatBranchReconciler}=__JH_NATIVE_MODULES;const host=await currentHost();const repo=new CampaignRepository(host.storage);const guard=new ChatBranchReconciler(repo,host.storage,host.chatId);const branch=await guard.activeBranch();'+body+'})()',timeout=timeout)
def read(ins):return api(ins,'return repo.read(branch);')
def verify(ins):
 ins.eval('document.querySelector("#jh-config-panel").open=true');ins.click('#jh-verify');ins.wait('document.querySelector("#jianghu-status").textContent.includes("Replay verified")',timeout=90)
def revision(ins,n):ins.wait('document.querySelector("#jianghu-state").textContent.includes("Rev '+str(n)+'")',timeout=90)
def review(ins,text):
 ins.eval('document.querySelector("#jh-gm-panel").open=true');ins.fill('#jh-gm-input',text);ins.click('#jh-gm-propose');ins.wait('!document.querySelector("#jh-gm-confirm").disabled')
def new_chat(ins):
 await_host_idle(ins,'before-new-chat')
 chat=ins.async_eval('(async()=>{const {doNewChat}=await import("/script.js");await doNewChat();await SillyTavern.getContext().saveMetadata();return SillyTavern.getContext().chatId;})()');time.sleep(.4);await_host_idle(ins,'after-new-chat');return chat
def assert_no_backend_toasts(ins):
 errors=ins.eval('[...document.querySelectorAll(".toast-error")].map(x=>x.textContent)');known=[x for x in errors if 'Failed to check for update' in x and 'GitHub API request failed' in x];R['knownUnrelatedHostWarnings']=sorted(set(R.get('knownUnrelatedHostWarnings',[])+known));assert not [x for x in errors if x not in known],errors

save()
with NativeTauri(OUT) as runtime:
 ins=runtime.ins
 try:
  setup(ins);primary=new_chat(ins)
  ins.wait('document.querySelector("#jianghu-state").textContent.includes("No campaign")');ins.eval('document.querySelector("#jh-config-panel").open=true');ins.click('#jh-native-preflight');ins.wait('document.querySelector("#jh-native-report").textContent.includes("READ_ONLY_PREFLIGHT")')
  preflight=json.loads(ins.eval('document.querySelector("#jh-native-report").textContent'));assert preflight['platform']=='tauritavern' and preflight['crypto']['sha256'] and preflight['capabilities']['storage'];assert_no_backend_toasts(ins);assert api(ins,'return (await host.storage.list()).length;')==0;gate('native_cold_preflight_no_error_toasts',preflight=preflight)
  before=ins.eval('JSON.stringify(SillyTavern.getContext().chat)');ins.eval('document.querySelector("#jh-character-setup").open=true');ins.fill('#jh-character-name','Native Tauri Bao');assert 'Wallet: 0 Spirit Stones' in ins.eval('document.querySelector("#jh-character-preview").textContent');ins.fill('#jh-character-name','');assert ins.eval('document.querySelector("#jh-character-create").disabled');ins.fill('#jh-character-name','Native Tauri Bao');assert before==ins.eval('JSON.stringify(SillyTavern.getContext().chat)');start=time.perf_counter();ins.click('#jh-character-create');revision(ins,1);created=read(ins);create_ms=round((time.perf_counter()-start)*1000,2);assert created['state']['actors']['pc_001']['hp']==180;assert created['state']['wallets']['pc_001']['spirit_stones']==0;verify(ins);assert_no_backend_toasts(ins)
  keys=api(ins,'return {logical:await host.storage.list(),physical:await __TAURITAVERN__.api.chat.current.handle().store.listKeys({namespace:"jianghu.engine.v1"})};');assert all('/' not in x for x in keys['physical']);assert 'head/branch-main' in keys['logical'];gate('native_character_create_replay_and_key_codec',stateHash=created['stateHash'],durationMs=create_ms,keys=keys)
  for width in [800,1280]:
   runtime.resize(width);ins.eval('document.querySelector("#jh-character-setup").open=false;document.querySelector("#jh-config-panel").open=false;document.querySelector("#jianghu-panel").scrollTop=0');dimensions=ins.eval('(()=>{const p=document.querySelector("#jianghu-panel"),l=document.querySelector("#jianghu-launcher");return {viewport:innerWidth,panel:p.getBoundingClientRect().toJSON(),scrollWidth:p.scrollWidth,clientWidth:p.clientWidth,launcher:l.getBoundingClientRect().toJSON()};})()');assert dimensions['viewport']==width,dimensions;assert dimensions['scrollWidth']<=dimensions['clientWidth']+1;assert dimensions['launcher']['y']>=0;runtime.screenshot('native-created-'+str(width)+'.png');gate('native_window_layout_'+str(width),dimensions=dimensions)
  review(ins,'wait 2 ticks');assert read(ins)['stateHash']==created['stateHash'];ins.click('#jh-gm-cancel');assert read(ins)['stateHash']==created['stateHash'];review(ins,'wait 2 ticks');ins.click('#jh-gm-confirm');revision(ins,2);committed=read(ins);assert committed['state']['logicalTick']==2;verify(ins);gate('native_review_discard_and_explicit_commit',beforeHash=created['stateHash'],afterHash=committed['stateHash'])
  # Native process restart, not a simulated storage object or browser reload.
  ins=runtime.restart();setup(ins,primary);revision(ins,2);assert read(ins)['stateHash']==committed['stateHash'];verify(ins);assert_no_backend_toasts(ins);gate('native_process_restart_durable',stateHash=committed['stateHash'])
  # Export uses the genuine native Save File dialog and verifies delivered bytes.
  bundle=api(ins,'return repo.exportBundle(branch);');destination=OUT/'campaign-export.json';ins.click('#jh-export');runtime.save_dialog(destination);encoded=destination.read_text();assert json.loads(encoded)==bundle
  secondary=new_chat(ins);ins.wait('document.querySelector("#jianghu-state").textContent.includes("No campaign")');assert api(ins,'return (await host.storage.list()).length;')==0
  ins.eval('(()=>{const f=new File(['+json.dumps(encoded)+'],"verified-native-save.json",{type:"application/json"}),d=new DataTransfer();d.items.add(f);const e=document.querySelector("#jh-file");e.files=d.files;e.dispatchEvent(new Event("change",{bubbles:true}));})()');revision(ins,2);assert read(ins)['stateHash']==committed['stateHash'];verify(ins);switch(ins,primary);revision(ins,2);assert read(ins)['stateHash']==committed['stateHash'];gate('native_export_import_and_chat_isolation',stateHash=committed['stateHash'],exportSha256=hashlib.sha256(encoded.encode()).hexdigest(),exportDriver='actual extension Export Save and native GTK Save File dialog',importDriver='actual extension File input handler')
  # Real host user message and actual edit UI; the extension observes the host
  # lifecycle events and forks the verified pre-action revision itself.
  ins.async_eval('SillyTavern.getContext().executeSlashCommandsWithOptions("/send wait 3 ticks")');ins.wait('SillyTavern.getContext().chat.at(-1)?.mes==="wait 3 ticks"');ins.eval('document.querySelector("#jh-gm-panel").open=true')
  review_driver=pathlib.Path(__file__).with_name('gm_review_dom.js').read_text();import_args=','.join(json.dumps(value) for value in ['wait 3 ticks',committed['state']['revision'],primary])
  readiness_expression='(()=>{'+review_driver+';return nativeImportReadiness('+import_args+');})()'
  R.setdefault('importReadiness',[]).append(ins.eval(readiness_expression));save();ins.wait(readiness_expression+'.ready')
  import_start=ins.eval('(()=>{'+review_driver+';return startNativePlayerImport('+import_args+');})()');R.setdefault('importStartReceipts',[]).append(import_start);save();assert import_start['ready'] and import_start['clickDelivered'] and import_start['observedClicks']==1,import_start
  ins.wait('document.querySelector("#jh-gm-source").textContent.startsWith("Imported player message")&&document.querySelector("#jh-gm-input").value==="wait 3 ticks"')
  import_start['completed']=ins.eval('(()=>{'+review_driver+';return nativeGMState("wait 3 ticks");})()');save()
  review_start=ins.eval('(()=>{'+review_driver+';return startNativeImportedReview("wait 3 ticks");})()');R.setdefault('reviewStartReceipts',[]).append(review_start);save();assert review_start['ready'] and review_start['started'] and review_start['observedClicks']==1,review_start
  ins.wait('!document.querySelector("#jh-gm-confirm").disabled');assert read(ins)['stateHash']==committed['stateHash'];ins.click('#jh-gm-confirm');revision(ins,3);bound=read(ins);assert bound['state']['logicalTick']==5
  index=ins.eval('SillyTavern.getContext().chat.length-1');selector='.mes[mesid="'+str(index)+'"]';ins.click(selector+' .mes_edit');ins.wait('!!document.querySelector(".edit_textarea")');ins.fill('.edit_textarea','wait 4 ticks');ins.click(selector+' .mes_edit_done');ins.wait('SillyTavern.getContext().chat.at(-1)?.mes==="wait 4 ticks"');ins.wait('document.querySelector("#jh-reconcile-result").textContent.includes("branch-rb-")',timeout=90);rolled=read(ins);assert rolled['state']['revision']==committed['state']['revision'] and rolled['state']['logicalTick']==2;assert rolled['state']['branchId']!='branch-main';old=api(ins,'return repo.read("branch-main");');assert old['stateHash']==bound['stateHash'];verify(ins);gate('native_bound_turn_edit_forks_verified_history',beforeHash=committed['stateHash'],committedHash=bound['stateHash'],forkHash=rolled['stateHash'],oldBranchPreserved=True)
  # Reuse one real native adapter, exercising actual Rust filesystem writes and
  # readbacks for 120 commits. This is an API-driven campaign, not a human playtest.
  longrun=api(ins,'const first=await repo.read(branch);let row=first;const ms=[],counts={};for(let i=0;i<120;i++){const choice=i%4,kind=choice===0?"WAIT":choice===1?"MEDITATE":"MOVE_AREA";const payload=choice===0?{ticks:1}:choice===1?{}:{toArea:choice===2?"Meditation Gardens":"Lecture Hall"};const start=performance.now();const result=await repo.dispatch({commandId:"native-long-"+i,campaignId:row.state.campaignId,branchId:branch,actorId:"pc_001",expectedRevision:row.state.revision,kind,payload,origin:"manual-ui"});if(!result.ok)throw Error(JSON.stringify(result));row=await repo.read(branch);ms.push(performance.now()-start);counts[kind]=(counts[kind]||0)+1;}const t=performance.now();const audit=await repo.verifyReplay(branch);return {driver:"actual repository API through native Tauri store",commits:120,counts,beforeHash:first.stateHash,afterHash:row.stateHash,revision:row.state.revision,logicalTick:row.state.logicalTick,elapsedCommitMs:ms.reduce((a,b)=>a+b,0),medianCommitMs:ms.sort((a,b)=>a-b)[60],maxCommitMs:Math.max(...ms),replayMs:performance.now()-t,audit};',timeout=240);assert longrun['audit']['ok'];ins.click('#jh-refresh');revision(ins,longrun['revision']);verify(ins);gate('native_120_varied_commits_and_semantic_replay',**longrun)
  ins=runtime.restart();setup(ins,primary);revision(ins,longrun['revision']);assert read(ins)['stateHash']==longrun['afterHash'];verify(ins);assert_no_backend_toasts(ins);gate('native_long_campaign_restart_durable',stateHash=longrun['afterHash'])
  # Complete the new authored Academy lesson using the real extension DOM.
  lesson_chat=new_chat(ins);ins.wait('document.querySelector("#jianghu-state").textContent.includes("No campaign")');ins.eval('document.querySelector("#jh-character-setup").open=true');ins.fill('#jh-character-name','Native Academy Bao');ins.eval('[...document.querySelectorAll("#jh-character-skills select")].forEach(e=>{e.value="";e.dispatchEvent(new Event("change",{bubbles:true}));})');ins.wait('!document.querySelector("#jh-character-create").disabled');ins.click('#jh-character-create');revision(ins,1);ins.eval('document.querySelector("#jh-adventure-panel").open=true')
  lesson_steps=[]
  def lesson_action(name):
   before=read(ins)['state']['revision'];selector='[data-adventure-action="'+name+'"]';ins.wait('!document.querySelector("#jh-adventure-root [data-learning-skill]").disabled');ins.click(selector);revision(ins,before+1);ins.wait('!document.querySelector("#jh-adventure-root [data-learning-skill]").disabled');lesson_steps.append(name)
  def follow_lesson():
   for _ in range(20):
    if not ins.eval("!!document.querySelector('[data-adventure-action=lesson-move]')?.getClientRects().length"):return
    lesson_action('lesson-move')
   raise AssertionError('Lesson route did not terminate')
  lesson_action('lesson-meet');lesson_action('lesson-step');lesson_action('lesson-step');follow_lesson();lesson_action('lesson-meet');lesson_action('lesson-step');follow_lesson();dao='<img src=x onerror=alert(1)> Patient {{path}}';ins.fill('[data-dao]',dao);lesson_action('lesson-step');lesson=read(ins);assert lesson['state']['firstLesson']['dao']==dao and lesson['state']['firstLesson']['completedRevision'] is not None;assert lesson['state']['sourceSystems']['selectedSkills']==[];assert lesson['state']['sourceSystems']['inventory']['Jianghu Survival Jade']==1;assert ins.eval('document.querySelectorAll("#jh-adventure-root img").length')==0;verify(ins);ins.click('#jh-refresh');revision(ins,lesson['state']['revision']);assert read(ins)['stateHash']==lesson['stateHash'];assert_no_backend_toasts(ins);gate('native_first_lesson_dom_arc_and_safe_dao',stateHash=lesson['stateHash'],revision=lesson['state']['revision'],steps=lesson_steps,initialSkills=[],survivalJade=1,escapedDao=True)
  rpg_chat=new_chat(ins);ins.wait('document.querySelector("#jianghu-state").textContent.includes("No campaign")')
  driver=pathlib.Path(__file__).with_name('rpg_dom_campaign.js').read_text();rpg=ins.async_eval('(async()=>{'+driver+';return await runNativeRpgCampaign();})()',timeout=240)
  runtime.screenshot('native-rpg-1280.png');gate('native_rpg_dom_campaign_and_semantic_replay',**rpg)
  ins=runtime.restart();setup(ins,rpg_chat);revision(ins,rpg['revision']);assert read(ins)['stateHash']==rpg['stateHash'];verify(ins);gate('native_rpg_process_restart_durable',stateHash=rpg['stateHash'])
  origin_chat=new_chat(ins);ins.wait('document.querySelector("#jianghu-state").textContent.includes("No campaign")');origin=ins.async_eval('(async()=>{'+driver+';return await runNativeOriginCampaign();})()',timeout=180);verify(ins);gate('native_v2_origin_world_and_replay',**origin)
  ins=runtime.restart();setup(ins,origin_chat);revision(ins,origin['revision']);assert read(ins)['stateHash']==origin['stateHash'];verify(ins);assert_no_backend_toasts(ins);gate('native_v2_origin_process_restart_durable',stateHash=origin['stateHash'])
  creator_chat=new_chat(ins);ins.wait('document.querySelector("#jianghu-state").textContent.includes("No campaign")')
  creator_driver=pathlib.Path(__file__).with_name('creator_dom_campaign.js').read_text();creator=ins.async_eval('(async()=>{'+creator_driver+';return await runNativeCreatorCampaign();})()',timeout=180);verify(ins);assert_no_backend_toasts(ins);gate('native_creator_dom_edits_agents_and_replay',**creator)
  ins=runtime.restart();setup(ins,creator_chat);revision(ins,creator['revision']);assert read(ins)['stateHash']==creator['stateHash'];verify(ins);assert_no_backend_toasts(ins);gate('native_creator_process_restart_durable',stateHash=creator['stateHash'])

  errors=[e for e in ins.events if e.get('method')=='Console.messageAdded' and e.get('params',{}).get('message',{}).get('level')=='error'];(OUT/'console-errors.json').write_text(json.dumps(errors,ensure_ascii=False,indent=2));R['pass']=True;save();print('PASS actual native TauriTavern acceptance',flush=True)
 except Exception as error:
  R['failure']={'error':str(error),'traceback':traceback.format_exc()};save()
  try:(OUT/'failure-state.json').write_text(json.dumps(ins.eval('(()=>{'+pathlib.Path(__file__).with_name('gm_review_dom.js').read_text()+';return nativeGMState("wait 3 ticks");})()'),ensure_ascii=False,indent=2))
  except Exception:pass
  try:(OUT/'failure-ui.txt').write_text(ins.eval('document.body.innerText'));runtime.screenshot('native-failure.png');(OUT/'failure-console.json').write_text(json.dumps(ins.events,ensure_ascii=False,indent=2))
  except Exception:pass
  raise
