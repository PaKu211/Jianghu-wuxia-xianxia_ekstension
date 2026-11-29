#!/usr/bin/env python3
"""Genuine local inference through the official TauriTavern Rust request path."""
import argparse,hashlib,json,pathlib,subprocess,time,urllib.request,traceback,threading
from native_tauri_runtime import NativeTauri,BASE,HOST

p=argparse.ArgumentParser();p.add_argument('--output',type=pathlib.Path,required=True);p.add_argument('--package',type=pathlib.Path,required=True);a=p.parse_args();OUT=a.output.resolve();OUT.mkdir(parents=True,exist_ok=True)
PACKAGE=a.package.resolve();TARGET=HOST/'squashfs-root/usr/bin/data/default-user/extensions/jianghu-engine';MODEL=HOST/'local_model/qwen2.5-1.5b-instruct-q5_k_m.gguf'
R={'schema':'jianghu-native-tauri-real-provider-v1','hostVersion':'2.4.0','hostCommit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=HOST/'TauriTavern',text=True).strip(),'extensionVersion':json.loads((TARGET/'manifest.json').read_text())['version'],'packageSha256':hashlib.sha256(PACKAGE.read_bytes()).hexdigest(),'hostMocked':False,'externalCredentials':False,'model':'Qwen2.5-1.5B-Instruct-Q5_K_M','modelSha256':hashlib.sha256(MODEL.read_bytes()).hexdigest(),'modelServer':'llama.cpp b12760','modelPath':'native TauriTavern generateRaw → Rust custom OpenAI-compatible request → local llama.cpp','fileHashes':{str(f.relative_to(TARGET)):hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(TARGET.rglob('*')) if f.is_file()},'gates':[]}
def save(): (OUT/'results.json').write_text(json.dumps(R,ensure_ascii=False,indent=2))
def gate(name,**data):
 g={'name':name,'pass':True,**data};R['gates'].append(g);save();print(json.dumps(g,ensure_ascii=False),flush=True)
def await_host_idle(i,phase):
 start=time.perf_counter();before=i.eval('SillyTavern.getContext().loader.active().length');i.wait('SillyTavern.getContext().loader.active().length===0',60)
 R.setdefault('hostReadiness',[]).append({'phase':phase,'activeBefore':before,'activeAfter':i.eval('SillyTavern.getContext().loader.active().length'),'waitMs':round((time.perf_counter()-start)*1000,2),'toasts':i.eval('[...document.querySelectorAll(".toast-error")].map(x=>x.textContent)')});save()
def api(i,body):return i.async_eval('(async()=>{const {currentHost,CampaignRepository,ChatBranchReconciler}=__JH_PROVIDER;const host=await currentHost(),repo=new CampaignRepository(host.storage),guard=new ChatBranchReconciler(repo,host.storage,host.chatId),branch=await guard.activeBranch();'+body+'})()',90)
def read(i):return api(i,'return repo.read(branch);')
def settled(i):
 i.wait('!document.querySelector("#jh-gm-propose").disabled',90)
 i.wait('!__JH_PROVIDER.modelInFlight()',90)
def verify(i):
 i.eval('document.querySelector("#jh-config-panel").open=true');i.click('#jh-verify');i.wait('document.querySelector("#jianghu-status").textContent.includes("Replay verified")',90)

save();log=(OUT/'local-model.log').open('w');server=subprocess.Popen([str(HOST/'local_model/llama/llama-b12760/llama-server'),'-m',str(MODEL),'--host','127.0.0.1','--port','8128','-c','8192','-t','4','-np','1','--reasoning','off','-n','256','--alias','jianghu-local-test'],stdout=log,stderr=subprocess.STDOUT)
try:
 for _ in range(120):
  if server.poll() is not None:raise RuntimeError('Local inference server stopped')
  try:
   with urllib.request.urlopen('http://127.0.0.1:8128/health',timeout=1) as response:assert response.status==200
   break
  except Exception:time.sleep(.25)
 else:raise TimeoutError('Local inference server startup')
 runtime=NativeTauri(OUT);authorization_done=threading.Event()
 def authorize_local_endpoint():
  # The native host presents its own explicit grant dialog. A separate GUI
  # worker permits inspection/confirmation while WebKit is paused by it.
  end=time.monotonic()+90
  while time.monotonic()<end and not authorization_done.is_set():
   try:
    if not hasattr(runtime,'env'):
     time.sleep(.1);continue
    ids=runtime.xdo('search','--onlyvisible','--name','Allow custom endpoint',capture=True).splitlines()
    if ids:
     runtime.screenshot('endpoint-authorization.png');print('NATIVE_ENDPOINT_AUTHORIZATION_DIALOG_READY',flush=True)
     command=OUT/'endpoint-confirmation.json'
     while time.monotonic()<end:
      if command.exists():
       action=json.loads(command.read_text());assert action['endpoint']=='http://127.0.0.1:8128/v1';runtime.xdo('windowfocus',ids[-1]);runtime.xdo('mousemove',action['x'],action['y']);runtime.xdo('click','1');return
      time.sleep(.1)
     return
   except subprocess.CalledProcessError:pass
   time.sleep(.15)
 threading.Thread(target=authorize_local_endpoint,daemon=True).start()
 with runtime:
  i=runtime.ins
  try:
   i.wait('!!globalThis.SillyTavern?.getContext',60);i.wait('!!document.querySelector("#jianghu-launcher")',60);i.async_eval('new Promise(resolve=>{const c=SillyTavern.getContext();c.eventSource.once(c.eventTypes.APP_READY,resolve);})',60)
   await_host_idle(i,'before-character-selection')
   i.async_eval('(async()=>{const c=SillyTavern.getContext();await c.selectCharacterById(c.characters.findIndex(x=>x.name==="Jianghu Acceptance Host"));const b="/scripts/extensions/third-party/jianghu-engine/src/";globalThis.__JH_PROVIDER={...(await import(b+"host/adapters.js")),...(await import(b+"core/repository.js")),...(await import(b+"ai/chat-reconcile.js")),...(await import(b+"host/gm-model.js"))};})()');i.click('#jianghu-launcher');i.wait('!document.querySelector("#jh-gm-propose").disabled');before=read(i);assert before is not None;R['userAgent']=i.eval('navigator.userAgent');save()
   await_host_idle(i,'after-character-selection')
   i.eval('(()=>{$("#main_api").val("openai").trigger("change");$("#chat_completion_source").val("custom").trigger("change");$("#custom_api_url_text").val("http://127.0.0.1:8128/v1").trigger("input");$("#custom_model_id").val("jianghu-local-test").trigger("input");const c=SillyTavern.getContext();c.chatCompletionSettings.temp_openai=0;c.chatCompletionSettings.openai_max_tokens=256;$("#api_button_openai").trigger("click");})()');i.wait('SillyTavern.getContext().onlineStatus!=="no_connection"',60);authorization_done.set()
   runtime.xdo('windowfocus',runtime.xdo('search','--onlyvisible','--name','TauriTavern',capture=True).splitlines()[-1]);time.sleep(.8);i.click('#jh-refresh');time.sleep(.5);verify(i);before=read(i)
   i.eval('document.querySelector("#jh-gm-panel").open=true');i.fill('#jh-gm-input','I choose to WAIT for exactly 3 ticks.');start=time.perf_counter();i.click('#jh-gm-ai');settled(i);review=i.eval('document.querySelector("#jh-gm-output").textContent');(OUT/'actual-review.txt').write_text(review);assert review.startswith('WAIT · REVIEW ONLY (host AI)'),review;assert 'Waited 3 ticks' in review,review;assert read(i)['stateHash']==before['stateHash'];i.click('#jh-gm-cancel');assert read(i)['stateHash']==before['stateHash'];gate('native_model_exact_wait_review_and_discard',stateHash=before['stateHash'],durationMs=round((time.perf_counter()-start)*1000,2),intent='WAIT',ticks=3)
   i.click('#jh-gm-ai');settled(i);assert i.eval('document.querySelector("#jh-gm-output").textContent').startswith('WAIT · REVIEW ONLY (host AI)');assert 'Waited 3 ticks' in i.eval('document.querySelector("#jh-gm-output").textContent');assert read(i)['stateHash']==before['stateHash'];i.click('#jh-gm-confirm');i.wait('document.querySelector("#jianghu-state").textContent.includes("Rev '+str(before['state']['revision']+1)+'")',60);committed=read(i);assert committed['state']['logicalTick']==before['state']['logicalTick']+3;verify(i);gate('native_model_explicit_confirmation',beforeHash=before['stateHash'],afterHash=committed['stateHash'],beforeTick=before['state']['logicalTick'],afterTick=committed['state']['logicalTick'])
   i.fill('#jh-gm-input','I choose to WAIT for exactly 3 ticks.');i.click('#jh-gm-ai');i.wait('__JH_PROVIDER.modelInFlight()',30);time.sleep(.1);i.click('#jh-gm-stop');settled(i);assert read(i)['stateHash']==committed['stateHash'];assert i.eval('document.querySelector("#jh-gm-confirm").disabled');gate('native_model_cancel_discards_late_result',stateHash=committed['stateHash'])
   i.eval('document.querySelector("#jh-config-panel").open=true');i.eval('(()=>{const e=document.querySelector("#jh-injection");if(!e.checked)e.click();})()');chat_len=i.eval('SillyTavern.getContext().chat.length')
   captured=i.async_eval('(async()=>{const c=SillyTavern.getContext();let payload=null;const hook=(data,dryRun)=>{if(!dryRun)payload=JSON.parse(JSON.stringify(data));};c.eventSource.on(c.eventTypes.GENERATE_AFTER_DATA,hook);try{await c.generate("normal",{},false);}finally{c.eventSource.removeListener(c.eventTypes.GENERATE_AFTER_DATA,hook);}return {payload,slot:c.extensionPrompts["jianghu.engine.v1.narrator"],chatLength:c.chat.length,lastMessage:c.chat.at(-1)?.mes};})()',120);(OUT/'actual-narrator-capture.json').write_text(json.dumps(captured,ensure_ascii=False,indent=2));assert '[JIANGHU_STATE_READ_ONLY]' in json.dumps(captured['payload']);assert captured['chatLength']>chat_len;assert read(i)['stateHash']==committed['stateHash'];gate('native_model_narration_with_owned_prompt',stateHash=committed['stateHash'],markerPresent=True,generatedCharacters=len(captured.get('lastMessage') or ''))
   errors=i.eval('[...document.querySelectorAll(".toast-error")].map(e=>e.textContent)');assert not [x for x in errors if not('Failed to check for update' in x and 'GitHub API request failed' in x)],errors;R['pass']=True;save();print('PASS genuine native Tauri provider acceptance',flush=True)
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
