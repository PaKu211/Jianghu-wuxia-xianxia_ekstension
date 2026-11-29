import {record} from './adapter-contracts.js';

/** @typedef {import('./adapter-contracts.js').HostRoot} HostRoot */
/** @typedef {import('./adapter-contracts.js').TTHandle} TTHandle */
/** @typedef {import('./adapter-contracts.js').TTChatRef} TTChatRef */
/** Native CHAT_CHANGED may precede the first persisted JSONL. In-memory
 * metadata already has an integrity UUID at that point, so it is not proof of
 * readiness. Only the native stableId remains authoritative after this probe.
 * The positive cache is bound to the same active reference and metadata object;
 * it avoids rereading chat content on ordinary actions. Missing chats are never
 * cached. No chat save or metadata mutation is performed here.
 * @type {WeakMap<object,{reference:string,target:string,metadata:object}>} */
const readyChats=new WeakMap();
const RETRY_DELAYS=Object.freeze([0,80,240,680]);
const SUMMARY_BYTE_LIMIT=16_384;
const PROBE_TIMEOUT_MS=5000;
/** @param {TTHandle} handle @returns {TTChatRef|null} */
export function captureTauriReference(handle){
  // Older third-party bridges need not expose the native ref capability. Their
  // existing stableId checks remain in effect; the official 2.4 API exposes ref.
  if(handle.ref===undefined)return null;
  const ref=handle.ref;
  if(!record(ref))throw Error('TT_CHAT_REF_INVALID');
  if(ref.kind==='character'&&typeof ref.characterId==='string'&&ref.characterId&&typeof ref.fileName==='string'&&ref.fileName)return {kind:'character',characterId:ref.characterId,fileName:ref.fileName};
  if(ref.kind==='group'&&typeof ref.chatId==='string'&&ref.chatId)return {kind:'group',chatId:ref.chatId};
  throw Error('TT_CHAT_REF_INVALID');
}
/** @param {TTChatRef|null} ref */
const referenceKey=ref=>ref===null?'':JSON.stringify(ref.kind==='character'?['character',ref.characterId,ref.fileName]:['group',ref.chatId]);
/** Compare references synchronously before a stableId lookup: looking up a
 * newly selected, unsaved chat would itself make native safeInvoke show a toast.
 * @param {TTChatRef|null} expected @param {TTHandle} current */
export function assertTauriReference(expected,current){
  if(expected!==null&&referenceKey(captureTauriReference(current))!==referenceKey(expected))throw Error('CHAT_STORAGE_CONTEXT_CHANGED');
}
/** @typedef {{file_name:string,avatar:string,group:string}} RecentTarget */
/** The recent-chat compatibility route accepts an exact pinned target. A
 * missing pin may produce a different recent chat; identity must be compared.
 * @param {import('./adapter-contracts.js').STContext|undefined} context @param {TTChatRef} ref @returns {RecentTarget} */
function recentTarget(context,ref){
  const file=ref.kind==='character'?ref.fileName:ref.chatId,file_name=file.endsWith('.jsonl')?file:file+'.jsonl';
  if(ref.kind==='character'){
    const avatar=context?.characters?.[String(context.characterId)]?.avatar;
    if(typeof avatar!=='string'||!avatar)throw Error('TT_CHAT_READINESS_UNAVAILABLE');
    return {file_name,avatar,group:''};
  }
  const group=context?.groupId;
  if(!['string','number'].includes(typeof group)||group===null||group===undefined||!String(group))throw Error('TT_CHAT_READINESS_UNAVAILABLE');
  return {file_name,avatar:'',group:String(group)};
}
/** This route returns ordinary JSON, not the native ByteResource chat payload.
 * It is deliberately consumed to EOF with a small response limit. Cancelling a
 * payload stream after its header races the host's already-prefetched read.
 * No chat payload stream is opened, read, drained or cancelled by this probe.
 * @param {Response} response @param {RecentTarget} target @param {()=>void} check @param {AbortSignal} signal */
async function containsRecentTarget(response,target,check,signal){
  if(!response.ok){await response.body?.cancel();check();throw Error('TT_CHAT_READINESS_HTTP_FAILED');}
  if(!response.body||typeof response.body.getReader!=='function')throw Error('TT_CHAT_READINESS_UNAVAILABLE');
  const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let bytes=0,text='';
  /** @type {Promise<void>|null} */ let cancellation=null;
  const cancel=()=>{cancellation??=reader.cancel();cancellation.catch(()=>{});};
  signal.addEventListener('abort',cancel,{once:true});
  try{
    if(signal.aborted)cancel();
    while(true){
      const chunk=await reader.read();check();
      if(chunk.done)break;
      bytes+=chunk.value.byteLength;
      if(bytes>SUMMARY_BYTE_LIMIT)throw Error('TT_CHAT_READINESS_INVALID');
      try{text+=decoder.decode(chunk.value,{stream:true});}catch{throw Error('TT_CHAT_READINESS_INVALID');}
    }
    /** @type {unknown} */ let rows;
    try{rows=JSON.parse(text+decoder.decode());}catch{throw Error('TT_CHAT_READINESS_INVALID');}
    if(!Array.isArray(rows)||rows.length>1)throw Error('TT_CHAT_READINESS_INVALID');
    if(rows.length===0)return false;
    const row=rows[0];
    if(!record(row)||typeof row.file_name!=='string'||!Number.isSafeInteger(row.chat_items)||Number(row.chat_items)<0||(row.avatar!==undefined&&typeof row.avatar!=='string')||(row.group!==undefined&&typeof row.group!=='string'))throw Error('TT_CHAT_READINESS_INVALID');
    return row.file_name===target.file_name&&(row.avatar??'')===target.avatar&&(row.group??'')===target.group;
  }catch(error){cancel();throw error;}
  finally{signal.removeEventListener('abort',cancel);try{if(cancellation)await cancellation;}finally{reader.releaseLock();}}
}
/** Bounded readiness retry through an official compatibility route. The result
 * contains at most one summary and no full chat or metadata. The host may build
 * or refresh its derived summary index; the extension writes no chat or store.
 * Character stableId remains authoritative. Groups additionally validate their
 * persisted metadata because their stableId is only the group-chat identifier.
 * @param {HostRoot} host @param {TTChatRef|null} ref @param {()=>TTHandle} resolveHandle */
export async function waitForTauriChatReady(host,ref,resolveHandle){
  if(ref===null)return;
  const context=host.SillyTavern?.getContext?.(),metadata=context?.chatMetadata,key=referenceKey(ref),target=recentTarget(context,ref),targetKey=JSON.stringify(target);
  const check=()=>{
    assertTauriReference(ref,resolveHandle());const current=host.SillyTavern?.getContext?.();
    if(current?.chatMetadata!==metadata)throw Error('CHAT_STORAGE_CONTEXT_CHANGED');
    let currentTarget;try{currentTarget=recentTarget(current,ref);}catch{throw Error('CHAT_STORAGE_CONTEXT_CHANGED');}
    if(JSON.stringify(currentTarget)!==targetKey)throw Error('CHAT_STORAGE_CONTEXT_CHANGED');
  };
  check();
  const cached=readyChats.get(host);
  if(record(metadata)&&cached?.reference===key&&cached.target===targetKey&&cached.metadata===metadata)return;
  if(typeof host.fetch!=='function'||typeof context?.getRequestHeaders!=='function')throw Error('TT_CHAT_READINESS_UNAVAILABLE');
  const fetch=host.fetch.bind(host),headers=context.getRequestHeaders(),body=JSON.stringify({max:0,metadata:false,pinned:[target]});
  for(const delay of RETRY_DELAYS){
    if(delay){await new Promise(resolve=>setTimeout(resolve,delay));check();}
    check();
    const controller=new AbortController();let timedOut=false;
    const probeCheck=()=>{if(timedOut)throw Error('TT_CHAT_READINESS_TIMEOUT');check();};
    /** @type {ReturnType<typeof setTimeout>|undefined} */ let timer;
    const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{timedOut=true;controller.abort();reject(Error('TT_CHAT_READINESS_TIMEOUT'));},PROBE_TIMEOUT_MS);});
    const probe=(async()=>{
      const response=await fetch('/api/chats/recent',{method:'POST',headers,body,cache:'no-store',signal:controller.signal});
      try{probeCheck();}catch(error){await response.body?.cancel();throw error;}
      const present=await containsRecentTarget(response,target,probeCheck,controller.signal);probeCheck();
      if(present&&ref.kind==='group'){
        const handle=resolveHandle();
        if(typeof handle.metadata?.get!=='function')throw Error('TT_CHAT_READINESS_UNAVAILABLE');
        const persisted=await handle.metadata.get();probeCheck();
        if(!record(persisted))throw Error('TT_CHAT_READINESS_INVALID');
      }
      return present;
    })();
    let present;try{present=await Promise.race([probe,deadline]);}finally{clearTimeout(timer);}
    check();
    if(present){if(record(metadata))readyChats.set(host,{reference:key,target:targetKey,metadata});return;}
  }
  throw Error('TT_CHAT_NOT_PERSISTED');
}
