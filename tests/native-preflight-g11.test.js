import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {nativePreflight} from '../src/host/preflight.js';
import {currentHost} from '../src/host/adapters.js';
import {NS} from '../src/core/repository.js';
const secret='SECRET_CHAT_CONTENT_NOT_FOR_REPORT';
const crypto=webcrypto;
function st(){
  const state={chatId:'private-chat',characters:[{avatar:'private-avatar',name:secret}],characterId:0,chatMetadata:{[NS]:{key:secret}},chat:[{mes:secret}],eventSource:{on(){}},eventTypes:{GENERATION_STARTED:'start',GENERATION_ENDED:'end'},setExtensionPrompt(){throw Error('must not inject');},generateRaw(){throw Error('must not generate');},saveMetadata(){throw Error('must not save');},getRequestHeaders(){return {};}};
  const host={crypto,isSecureContext:true,SillyTavern:{getContext:()=>({...state})},fetch:async()=>({ok:true,json:async()=>[{chat_metadata:structuredClone(state.chatMetadata)},{mes:secret}]})};
  return {host,state};
}
test('G11-01 ST read-only preflight validates SHA and matching persisted namespace, redacts data',async()=>{const {host,state}=st();const before=structuredClone(state.chatMetadata);const r=await nativePreflight(host);assert.equal(r.readback,'METADATA_MATCH');assert.equal(r.crypto.sha256,true);assert.equal(r.capabilities.model,true);assert.equal(r.nativeAcceptance,'NOT_CERTIFIED');assert.deepEqual(state.chatMetadata,before);for(const x of [secret,'private-chat','private-avatar'])assert.ok(!JSON.stringify(r).includes(x));});
test('G11-02 ST preflight rejects disk mismatch without writes',async()=>{const {host,state}=st();host.fetch=async()=>({ok:true,json:async()=>[{chat_metadata:{}}]});const r=await nativePreflight(host);assert.equal(r.error,'PREFLIGHT_READBACK_MISMATCH');assert.equal(state.chatMetadata[NS].key,secret);});
test('G11-03 ST readback rejects chat switch and redacts host errors',async()=>{const {host,state}=st();host.fetch=async()=>{state.chatId='other';return {ok:true,json:async()=>[{chat_metadata:{}}]};};assert.equal((await nativePreflight(host)).error,'CHAT_STORAGE_CONTEXT_CHANGED');host.fetch=async()=>{throw Error(secret);};const r=await nativePreflight(host);assert.equal(r.error,'PREFLIGHT_HOST_ERROR');assert.ok(!JSON.stringify(r).includes(secret));});
function tt(){let ready=false;const handle={stableId:async()=> 'private-id',store:{getJson:async()=>{throw Error('unexpected read');},setJson:async()=>{throw Error('unexpected write');},deleteJson:async()=>{throw Error('unexpected delete');},listKeys:async()=>['private-key']},history:{tail(){},before(){}}};const host={crypto,isSecureContext:true,__TAURITAVERN__:{api:{chat:{current:{handle:()=>{if(!ready)throw Error('not ready');return handle;}}}}}};host.__TAURITAVERN_MAIN_READY__=Promise.resolve().then(()=>{ready=true;});return {host,handle};}
test('G11-04 TT documented readiness fallback and read-only listKeys',async()=>{const {host}=tt();const r=await nativePreflight(host);assert.equal(r.platform,'tauritavern');assert.equal(r.readback,'KEY_LIST_OK');assert.equal(r.capabilities.storage,true);assert.equal(r.capabilities.history,true);assert.ok(!JSON.stringify(r).includes('private'));});
test('G11-05 TT invalid key list rejected',async()=>{const {host,handle}=tt();handle.store.listKeys=async()=>['a','a'];assert.equal((await nativePreflight(host)).error,'PREFLIGHT_INVALID_KEY_LIST');});
test('G11-06 no host or WebCrypto is not certified',async()=>{const r=await nativePreflight({});assert.equal(r.platform,'unavailable');assert.equal(r.crypto.sha256,false);assert.equal(r.readback,'FAILED');assert.equal(r.nativeAcceptance,'NOT_CERTIFIED');});
test('G11-07 bounded diagnostics time out without claiming success',async()=>{const {host}=st();host.fetch=()=>new Promise(()=>{});const r=await nativePreflight(host,{timeoutMs:20});assert.equal(r.error,'PREFLIGHT_TIMEOUT');assert.equal(r.readback,'FAILED');});
test('G11-08 TT currentHost awaits legacy readiness before resolving handle',async()=>{let release,ready=false;const wait=new Promise(r=>release=r);const {host}=tt();host.__TAURITAVERN_MAIN_READY__=wait;const old=host.__TAURITAVERN__.api.chat.current.handle;host.__TAURITAVERN__.api.chat.current.handle=()=>{assert.equal(ready,true);return old();};let finished=false;const p=currentHost(host).finally(()=>{finished=true;});await new Promise(r=>setImmediate(r));assert.equal(finished,false);ready=true;release();assert.equal((await p).kind,'tauritavern');});

test('G11-09 ST missing chat history is reported separately from storage capability',async()=>{const {host,state}=st();delete state.chat;const r=await nativePreflight(host);assert.equal(r.capabilities.storage,true);assert.equal(r.capabilities.history,false);assert.equal(r.readback,'METADATA_MATCH');});
