#!/usr/bin/env python3
"""Browser regression: oversize file rejected before reading; stale import never selects a branch in a different chat."""
import hashlib,json,os,pathlib,subprocess
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
js=subprocess.run(['node',str(ROOT/'scripts/build_inline_host_fixture.cjs')],capture_output=True,text=True,check=True).stdout
needle="window.__JH_ENTRY=load('/src/index.js','/src/index.js');"
assert needle in js
js=js.replace(needle, "window.__JH_REPO=load('/src/index.js','/src/core/repository.js');window.__JH_GUARD=load('/src/index.js','/src/ai/chat-reconcile.js');"+needle)
fixture=subprocess.run(['node','--input-type=module','-e',"import {CampaignRepository,MemoryStorage} from './src/core/repository.js';const r=new CampaignRepository(new MemoryStorage());await r.create({branchId:'branch-imported'});console.log(JSON.stringify(await r.exportBundle('branch-imported')));"],cwd=ROOT,capture_output=True,text=True,check=True).stdout.strip()
html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (ROOT/'src/ui/style.css').read_text()+'</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"import-old",chat:[]};</script><script>'+js+'</script></body></html>'
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('JH_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.expose_function('__secHash',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
  page.set_content('<!doctype html><html><body></body></html>')
  page.evaluate('''() => {Object.defineProperty(crypto,'subtle',{configurable:true,value:{digest:async (_,buf)=>new Uint8Array(await window.__secHash(Array.from(new Uint8Array(buf)))).buffer}});Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('')});}''')
  page.set_content(html,wait_until='domcontentloaded');page.locator('#jianghu-launcher').click()
  page.wait_for_function("document.querySelector('#jianghu-host')?.textContent.includes('sillytavern')",timeout=30000)
  page.evaluate('''() => {window.__readOversize=0;let i=document.querySelector('#jh-file');Object.defineProperty(i,'files',{configurable:true,value:[{size:64*1024*1024+1,text:async()=>{window.__readOversize++;return '{}';}}]});i.dispatchEvent(new Event('change'));}''')
  page.wait_for_function("document.querySelector('#jianghu-status').textContent.includes('SAVE_RESOURCE_LIMIT')")
  assert page.evaluate('window.__readOversize')==0
  page.evaluate('''(save) => {const R=window.__JH_REPO.CampaignRepository.prototype,G=window.__JH_GUARD.ChatBranchReconciler.prototype;const imp=R.importBundle,sel=G.selectImportedBranch;window.__importCommitted=false;window.__selected=[];R.importBundle=async function(...args){const result=await imp.apply(this,args);window.__importCommitted=true;await new Promise(r=>window.__finishImport=r);return result;};G.selectImportedBranch=function(...args){window.__selected.push(this.chatId);return sel.apply(this,args);};let i=document.querySelector('#jh-file');Object.defineProperty(i,'files',{configurable:true,value:[{size:new TextEncoder().encode(save).length,text:async()=>save}]});i.dispatchEvent(new Event('change'));}''',fixture)
  page.wait_for_function('window.__importCommitted===true',timeout=60000)
  # Simulate switching chats after storage committed but before the UI received completion.
  page.evaluate('''() => {window.__oldMeta=window.__JH_ST_CONTEXT.chatMetadata;window.__JH_ST_CONTEXT.chatId='import-new';window.__JH_ST_CONTEXT.chatMetadata={};window.__JH_HOST_EMIT('CHAT_CHANGED');}''')
  page.wait_for_function("document.querySelector('#jianghu-host')?.textContent.includes('sillytavern')",timeout=30000)
  page.evaluate('window.__finishImport()');page.wait_for_timeout(1000)
  result=page.evaluate('''() => ({selections:window.__selected,oldCommitted:!!window.__oldMeta['jianghu.engine.v1']?.['head/branch-imported'],newEmpty:Object.keys(window.__JH_ST_CONTEXT.chatMetadata).length===0,status:document.querySelector('#jianghu-status').textContent})''')
  assert result['oldCommitted'] and result['newEmpty'] and result['selections']==[],result
  assert not errors,errors
  print(f'PASS G105 IMPORT MOCK {width}px: oversize not read; stale branch not selected; {result}',flush=True);page.close()
 browser.close()
