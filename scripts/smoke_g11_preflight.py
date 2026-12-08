#!/usr/bin/env python3
"""Browser host mock only. Verify native preflight UI, read-only behavior and redaction."""
import hashlib,json,pathlib,subprocess
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
ROOT=pathlib.Path(__file__).resolve().parents[1]
js=subprocess.run(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],capture_output=True,text=True,check=True).stdout
# Force host getContext to be unavailable at initial extension activation.
needle="window.__JH_ENTRY=load('/src/index.js','/src/index.js');"
assert needle in js
js=js.replace(needle, "window.__readyContext=window.SillyTavern.getContext;window.SillyTavern.getContext=()=>{throw Error('host not ready');};"+needle)
html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"private-chat",chat:[{is_user:true,mes:"PRIVATE_CHAT_TEXT"}]};</script><script>'+js+'</script></body></html>'
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850},accept_downloads=True); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__secHash',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
  page.set_content('<!doctype html><html><body></body></html>')
  page.evaluate('''() => {Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async (_,buf)=>new Uint8Array(await window.__secHash(Array.from(new Uint8Array(buf)))).buffer}});Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('')});}''')
  page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').wait_for();assert page.evaluate('window.__JH_HOST_LISTENER_COUNT()')==0
  page.evaluate('window.SillyTavern.getContext=window.__readyContext');page.locator('#jianghu-launcher').click()
  page.wait_for_function("document.querySelector('#jianghu-host')?.textContent.includes('sillytavern')",timeout=30000)
  page.wait_for_timeout(500)
  listener_count=page.evaluate('window.__JH_HOST_LISTENER_COUNT()');assert listener_count>0
  page.locator('#jh-refresh').click();page.wait_for_timeout(500);assert page.evaluate('window.__JH_HOST_LISTENER_COUNT()')==listener_count
  # Observe attempted mutations/provider calls after host loading, then run the read-only check.
  page.evaluate('''() => {window.__preflightWrites=0;window.__preflightModels=0;window.__JH_ST_CONTEXT.saveMetadata=()=>{window.__preflightWrites++;throw Error('unexpected write');};window.__JH_ST_CONTEXT.generateRaw=()=>{window.__preflightModels++;throw Error('unexpected generation');};window.__preflightBefore=JSON.stringify(window.__JH_ST_CONTEXT.chatMetadata);document.querySelector('#jh-config-panel').open=true;}''')
  page.locator('#jh-native-preflight').click()
  page.wait_for_function("!document.querySelector('#jh-native-download').disabled",timeout=30000)
  text=page.locator('#jh-native-report').text_content();r=json.loads(text)
  assert r['platform']=='sillytavern' and r['readback']=='METADATA_MATCH' and r['crypto']['sha256'] and r['nativeAcceptance']=='NOT_CERTIFIED',r
  assert 'private-chat' not in text and 'PRIVATE_CHAT_TEXT' not in text
  assert page.evaluate('window.__preflightWrites===0 && window.__preflightModels===0 && JSON.stringify(window.__JH_ST_CONTEXT.chatMetadata)===window.__preflightBefore')
  with page.expect_download(timeout=10000) as download_info:page.locator('#jh-native-download').click()
  download=download_info.value;assert download.suggested_filename=='jianghu-native-preflight.json';assert json.loads(pathlib.Path(download.path()).read_text())==r
  # Change chats while the read-only request is pending; old report cannot be downloaded.
  page.evaluate('''() => {const original=window.fetch;window.fetch=async(...args)=>{if(String(args[0]).includes('/api/chats/get')){window.__pendingRead=true;await new Promise(r=>window.__resumeRead=r);}return original(...args);};}''')
  page.locator('#jh-native-preflight').click();page.wait_for_function('window.__pendingRead===true')
  page.evaluate('''() => {window.__JH_ST_CONTEXT.chatId='new-chat';window.__JH_ST_CONTEXT.chatMetadata={};window.__JH_HOST_EMIT('CHAT_CHANGED');window.__resumeRead();}''')
  page.wait_for_function("!document.querySelector('#jh-native-preflight').disabled",timeout=30000)
  assert page.locator('#jh-native-download').is_disabled()
  assert not errors,errors
  print(f'PASS G11 PREFLIGHT MOCK {width}px: late host listener recovery, read-only report, JSON download, redaction, stale scope',flush=True);page.close()
 browser.close()
