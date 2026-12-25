"""Real Chromium, mock host; deferred lore response reproduces the preference race."""
import hashlib,json,os,pathlib,subprocess,sys
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
BASE=pathlib.Path(sys.argv[1]).resolve() if len(sys.argv)>1 else None
def fixture(root):return subprocess.check_output(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],env={**os.environ,'JH_FIXTURE_ROOT':str(root)},text=True)
def run(browser,js,width,fixed):
 p=browser.new_page(viewport={'width':width,'height':850});errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.expose_function('__shaBytes',lambda values:list(hashlib.sha256(bytes(values)).digest()))
 p.set_content('<html></html>');p.evaluate('''()=>{Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async(_,buf)=>new Uint8Array(await window.__shaBytes(Array.from(new Uint8Array(buf)))).buffer}});Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')});}''')
 p.set_content('<html><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"u4-preferences",chat:[]};</script><script>'+js+'</script></body></html>',wait_until='domcontentloaded')
 p.locator('#jianghu-launcher').click();p.wait_for_function("document.getElementById('jianghu-host').textContent.includes('sillytavern')");p.locator('#jh-create').click();p.wait_for_function("document.getElementById('jianghu-state').textContent.includes('Rev 0')",timeout=30000);p.wait_for_timeout(250)
 result=p.evaluate('''async()=>{const lore=document.getElementById('jh-public-lore'),inject=document.getElementById('jh-injection'),budget=document.getElementById('jh-token-budget');const chat=[{role:'user',content:'Tell me about the market'}];const foreign={role:'system',content:'Foreign prompt'};chat.unshift(foreign);const before=JSON.stringify(window.__JH_ST_CONTEXT.chatMetadata);inject.click();lore.click();const original=fetch;let start,release;const started=new Promise(r=>start=r),pending=new Promise(r=>release=r);window.fetch=async(url,opts)=>{if(String(url).includes('context-index.json')){start();await pending;}return original(url,opts);};const run=window.jianghuGenerateInterceptor(chat,4096,()=>{},'normal');await Promise.race([started,new Promise((_,reject)=>setTimeout(()=>reject(Error('LORE_NOT_REQUESTED')),10000))]);lore.click();release();await run;window.fetch=original;const out=await window.__JH_HOST_OUT(chat);const stalePublished=out.length!==chat.length;await window.jianghuGenerateInterceptor(chat,4096,()=>{},'normal');const fresh=(await window.__JH_HOST_OUT(chat)).length===chat.length+1;const oldFilter=window.__JH_HOST_SLOT().filter;budget.value='240';budget.dispatchEvent(new Event('change'));const retired=(await window.__JH_HOST_OUT(chat)).length===chat.length;return {stalePublished,fresh,retired,oldFilterRejected:!(await oldFilter()),chatUnchanged:chat.length===2&&chat[0]===foreign,persistedUnchanged:before===JSON.stringify(window.__JH_ST_CONTEXT.chatMetadata)};}''')
 assert not errors,errors
 assert result['fresh'] and result['chatUnchanged'] and result['persistedUnchanged'],result
 if fixed:assert not result['stalePublished'] and result['retired'] and result['oldFilterRejected'],result
 else:assert result['stalePublished'] and not result['retired'] and not result['oldFilterRejected'],result
 print(json.dumps({'version':'alpha.70' if fixed else 'alpha.69','width':width,**result}),flush=True);p.close()
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 old=fixture(BASE) if BASE else None;new=fixture(ROOT)
 for width in (390,1280):
  if old:run(browser,old,width,False)
  run(browser,new,width,True)
 browser.close()
