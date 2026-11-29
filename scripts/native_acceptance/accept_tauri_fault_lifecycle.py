#!/usr/bin/env python3
"""Supplemental real-native write-fault/restart and enable/disable acceptance.

Only a newly created synthetic campaign namespace is made unwritable. Its
original permission mode is restored in a finally block. No host API is mocked.
The idle, real local model server detects any accidental inference workload.
"""
import argparse,hashlib,json,os,pathlib,stat,subprocess,time,traceback,urllib.request
from native_tauri_runtime import NativeTauri,BASE,HOST

p=argparse.ArgumentParser();p.add_argument('--output',type=pathlib.Path,required=True);p.add_argument('--package',type=pathlib.Path,required=True);a=p.parse_args()
OUT=a.output.resolve();OUT.mkdir(parents=True,exist_ok=True);DATA=HOST/'squashfs-root/usr/bin/data/default-user';TARGET=DATA/'extensions/jianghu-engine'
R={'schema':'jianghu-native-fault-lifecycle-v1','hostVersion':'2.4.0','hostCommit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=HOST/'TauriTavern',text=True).strip(),'extensionVersion':json.loads((TARGET/'manifest.json').read_text())['version'],'packageSha256':hashlib.sha256(a.package.read_bytes()).hexdigest(),'hostMocked':False,'runtime':'Official Linux AppImage; WebKitGTK; Rust filesystem store','fileHashes':{str(f.relative_to(TARGET)):hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(TARGET.rglob('*')) if f.is_file()},'gates':[]}
def save(): (OUT/'results.json').write_text(json.dumps(R,ensure_ascii=False,indent=2))
def gate(name,**data):
 g={'name':name,'pass':True,**data};R['gates'].append(g);save();print(json.dumps(g,ensure_ascii=False),flush=True)
def await_host_idle(i,phase):
 start=time.perf_counter();before=i.eval('SillyTavern.getContext().loader.active().length');i.wait('SillyTavern.getContext().loader.active().length===0',60)
 R.setdefault('hostReadiness',[]).append({'phase':phase,'activeBefore':before,'activeAfter':i.eval('SillyTavern.getContext().loader.active().length'),'waitMs':round((time.perf_counter()-start)*1000,2),'toasts':i.eval('[...document.querySelectorAll(".toast-error")].map(x=>x.textContent)')});save()
def setup(i,chat=None):
 i.wait('!!globalThis.SillyTavern?.getContext',60);i.wait('!!document.querySelector("#jianghu-launcher")',60)
 i.async_eval('new Promise(resolve=>{const c=SillyTavern.getContext();c.eventSource.once(c.eventTypes.APP_READY,resolve);})',60)
 await_host_idle(i,'before-character-selection')
 i.async_eval('(async()=>{const c=SillyTavern.getContext();await c.selectCharacterById(c.characters.findIndex(x=>x.name==="Jianghu Acceptance Host"));})()')
 await_host_idle(i,'after-character-selection')
 if chat:i.async_eval('SillyTavern.getContext().openCharacterChat('+json.dumps(chat)+')')
 await_host_idle(i,'after-chat-selection')
 i.async_eval('(async()=>{const b="/scripts/extensions/third-party/jianghu-engine/src/";globalThis.__JH_SUPPLEMENT={...(await import(b+"host/adapters.js")),...(await import(b+"core/repository.js")),...(await import(b+"ai/chat-reconcile.js")),...(await import(b+"host/gm-model.js"))};})()')
 if i.eval('document.querySelector("#jianghu-panel").hidden'):i.click('#jianghu-launcher')
def api(i,body):return i.async_eval('(async()=>{const {currentHost,CampaignRepository,ChatBranchReconciler}=__JH_SUPPLEMENT;const host=await currentHost(),repo=new CampaignRepository(host.storage),guard=new ChatBranchReconciler(repo,host.storage,host.chatId),branch=await guard.activeBranch();'+body+'})()',90)
def read(i):return api(i,'return repo.read(branch);')
def rev(i,n):i.wait('document.querySelector("#jianghu-state").textContent.includes("Rev '+str(n)+'")',90)
def verify(i):
 i.eval('document.querySelector("#jh-config-panel").open=true');i.click('#jh-verify');i.wait('document.querySelector("#jianghu-status").textContent.includes("Replay verified")',90)

save();log=(OUT/'idle-local-model.log').open('w');server=subprocess.Popen([str(HOST/'local_model/llama/llama-b12760/llama-server'),'-m',str(HOST/'local_model/qwen2.5-1.5b-instruct-q5_k_m.gguf'),'--host','127.0.0.1','--port','8128','-c','8192','-t','4','-np','1','--reasoning','off','-n','256','--alias','jianghu-local-test'],stdout=log,stderr=subprocess.STDOUT)
try:
 for _ in range(120):
  if server.poll() is not None:raise RuntimeError('Idle local model server stopped')
  try:
   with urllib.request.urlopen('http://127.0.0.1:8128/health',timeout=1) as r:assert r.status==200
   break
  except Exception:time.sleep(.25)
 else:raise TimeoutError('Idle local model server startup')
 with NativeTauri(OUT) as runtime:
  i=runtime.ins
  try:
   setup(i)
   chat=i.async_eval('(async()=>{const {doNewChat}=await import("/script.js");await doNewChat();await SillyTavern.getContext().saveMetadata();return SillyTavern.getContext().chatId;})()')
   i.wait('document.querySelector("#jianghu-state").textContent.includes("No campaign")');i.eval('document.querySelector("#jh-character-setup").open=true');i.fill('#jh-character-name','Fault Fixture Bao');i.click('#jh-character-create');rev(i,1);verify(i);before=read(i)
   identity=i.async_eval('(async()=>{const h=__TAURITAVERN__.api.chat.current.handle();return {id:await h.stableId(),ref:__TAURITAVERN__.api.chat.current.ref(),keys:await h.store.listKeys({namespace:"jianghu.engine.v1"})};})()')
   # Search only the disposable host's synthetic character directory; stable ID
   # and actual physical key are observed from the real public native ABI.
   matches=list((DATA/'chats/Jianghu Acceptance Host/.tauritavern').glob(identity['id']+'/jianghu.engine.v1'))
   assert len(matches)==1,matches
   namespace=matches[0].resolve();assert namespace.is_relative_to((DATA/'chats/Jianghu Acceptance Host/.tauritavern').resolve())
   head_keys=[x for x in identity['keys'] if x.startswith('jh1.h.')];assert len(head_keys)==1
   head=namespace/(head_keys[0]+'.json');original_head=head.read_bytes();original_names=sorted(x.name for x in namespace.iterdir());original_mode=stat.S_IMODE(namespace.stat().st_mode)
   assert os.geteuid()!=0,'Permission-denial test requires an unprivileged user'
   try:
    namespace.chmod(0o555)
    try:(namespace/'permission-probe.tmp').write_bytes(b'probe')
    except PermissionError:pass
    else:raise AssertionError('Permission fault did not deny new file writes')
    i.click('#jh-actions button[data-kind="WAIT"]')
    i.wait('document.querySelector("#jianghu-status").textContent.includes("TT_SAVE_UNCERTAIN_RELOAD_CHAT")',90)
    failure_status=i.eval('document.querySelector("#jianghu-status").textContent');assert 'Waited' not in failure_status and 'Committed' not in failure_status
    assert head.read_bytes()==original_head
    assert sorted(x.name for x in namespace.iterdir())==original_names
    fault_toasts=i.eval('[...document.querySelectorAll(".toast-error")].map(x=>x.textContent)')
   finally:namespace.chmod(original_mode)
   assert stat.S_IMODE(namespace.stat().st_mode)==original_mode
   # The conservative uncertainty fence intentionally survives UI Refresh.
   i.click('#jh-refresh');i.wait('document.querySelector("#jianghu-status").textContent.includes("TT_SAVE_UNCERTAIN_RELOAD_CHAT")');assert head.read_bytes()==original_head
   gate('native_os_write_denial_keeps_published_head',injection='chmod 0555 on this newly created synthetic campaign namespace only',beforeHash=before['stateHash'],afterHash=before['stateHash'],headFileSha256=hashlib.sha256(original_head).hexdigest(),revision=before['state']['revision'],unchangedNamespaceFiles=True,noFalseCommittedStatus=True,status=failure_status,permissionsRestored=True,uiRefreshRemainsFenced=True,expectedBackendErrorObserved=any('Permission denied' in x for x in fault_toasts))
   i=runtime.restart();setup(i,chat);rev(i,before['state']['revision']);recovered=read(i);assert recovered['stateHash']==before['stateHash'];verify(i)
   i.click('#jh-actions button[data-kind="WAIT"]');rev(i,before['state']['revision']+1);after=read(i);assert after['state']['logicalTick']==before['state']['logicalTick']+1;verify(i)
   gate('native_full_restart_recovers_after_write_denial',recoveredHash=recovered['stateHash'],afterNewManualActionHash=after['stateHash'],beforeRevision=before['state']['revision'],afterRevision=after['state']['revision'],action='one new explicit WAIT for one tick',recovery='Restore directory permissions, fully restart TauriTavern, select same chat, verify replay, explicitly retry once')
   # Populate the actual extension's owned slot through its real interceptor.
   # The driver invokes the hook directly and makes no model request.
   i.eval('document.querySelector("#jh-config-panel").open=true;const e=document.querySelector("#jh-injection");if(!e.checked)e.click();')
   slot=i.async_eval('(async()=>{const c=SillyTavern.getContext();await jianghuGenerateInterceptor(c.chat.slice(),8192,()=>{},"normal");return c.extensionPrompts["jianghu.engine.v1.narrator"];})()')
   assert '[JIANGHU_STATE_READ_ONLY]' in slot['value'],slot
   i.async_eval('(async()=>{globalThis.__JH_LIFECYCLE_EVENTS=[];const c=SillyTavern.getContext();c.eventSource.on(c.eventTypes.GENERATION_STARTED,(type,options,dryRun)=>__JH_LIFECYCLE_EVENTS.push({type,dryRun}));await (await import("/scripts/extensions.js")).disableExtension("third-party/jianghu-engine",false);})()')
   removed=i.eval('({launchers:document.querySelectorAll("#jianghu-launcher").length,panels:document.querySelectorAll("#jianghu-panel").length,slot:SillyTavern.getContext().extensionPrompts["jianghu.engine.v1.narrator"]?.value})')
   assert removed=={'launchers':0,'panels':0,'slot':''},removed;assert read(i)['stateHash']==after['stateHash']
   i.async_eval('(async()=>{await (await import("/scripts/extensions.js")).enableExtension("third-party/jianghu-engine",false);})()');i.wait('document.querySelectorAll("#jianghu-launcher").length===1&&document.querySelectorAll("#jianghu-panel").length===1');i.click('#jianghu-launcher');rev(i,after['state']['revision']);assert read(i)['stateHash']==after['stateHash']
   i.click('#jh-actions button[data-kind="WAIT"]');rev(i,after['state']['revision']+1);final=read(i);assert final['state']['revision']==after['state']['revision']+1 and final['state']['logicalTick']==after['state']['logicalTick']+1;verify(i)
   time.sleep(.5);lifecycle_events=i.eval('__JH_LIFECYCLE_EVENTS');assert all(e.get('dryRun') is True for e in lifecycle_events),lifecycle_events;assert not i.eval('__JH_SUPPLEMENT.modelInFlight()');assert 'processing task' not in (OUT/'idle-local-model.log').read_text()
   gate('native_disable_enable_clears_prompt_and_avoids_duplicate_dispatch',hookDriver='Official extension manager disableExtension/enableExtension with reload=false, as used by host toggle controls',promptDriver='Actual delivered jianghuGenerateInterceptor invoked directly with actual current chat; no provider request',ownedSlotCleared=True,disabledLaunchers=removed['launchers'],disabledPanels=removed['panels'],enabledLaunchers=1,enabledPanels=1,beforeHash=after['stateHash'],afterHash=final['stateHash'],exactlyOneRevisionPerClick=True,hostGenerationStartedEvents=lifecycle_events,realHostGenerations=0,localModelInferenceTasks=0)
   R['pass']=True;save();print('PASS real native write-fault and lifecycle supplement',flush=True)
  except Exception as e:
   R['failure']={'error':str(e),'traceback':traceback.format_exc()};save()
   try:(OUT/'failure-ui.txt').write_text(i.eval('document.body.innerText'));(OUT/'failure-console.json').write_text(json.dumps(i.events,ensure_ascii=False,indent=2));runtime.screenshot('failure.png')
   except Exception:pass
   raise
finally:
 server.terminate()
 try:server.wait(timeout=8)
 except subprocess.TimeoutExpired:server.kill();server.wait()
 log.close()
