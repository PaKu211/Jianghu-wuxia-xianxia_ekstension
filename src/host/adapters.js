import {clone,canonical} from '../core/crypto.js';
import {NS} from '../core/repository.js';
import {SerialQueue} from '../core/serial-queue.js';
import {record,assertKey,checkedKeys} from './adapter-contracts.js';
import {encodeTauriKey,decodeTauriKey,isMissingTauriEntry} from './tauri-key-codec.js';
import {captureTauriReference,assertTauriReference,waitForTauriChatReady} from './tauri-readiness.js';
/** @typedef {import('./adapter-contracts.js').STContext} STContext */
/** @typedef {import('./adapter-contracts.js').STTarget} STTarget */
/** @typedef {import('./adapter-contracts.js').HostRoot} HostRoot */
/** @typedef {import('./adapter-contracts.js').TTHandle} TTHandle */
/** @typedef {import('./adapter-contracts.js').ReadyHandle} ReadyHandle */
/** @param {object} host */
const contextOf=host=>(/** @type {HostRoot} */(host)).SillyTavern?.getContext?.();
/** @param {object} host */
const ttApi=host=>(/** @type {HostRoot} */(host)).__TAURITAVERN__?.api?.chat;
/** @param {unknown} obj @param {string[]} keys */
const hasMethods=(obj,keys)=>record(obj)&&keys.every(k=>typeof obj[k]==='function');
/** @param {TTHandle|undefined} h @returns {h is import("./adapter-contracts.js").StoreHandle} */
const storeReady=h=>hasMethods(h?.store,['getJson','setJson','deleteJson','listKeys']);
/** @param {TTHandle|undefined} h */
const historyReady=h=>hasMethods(h?.history,['tail','before']);
/** @param {unknown} x @returns {x is string|number} */
const validId=x=>typeof x==='string'&&x.length>0||Number.isSafeInteger(x);
/** @param {STContext|undefined} ctx @returns {STTarget|null} */
function stTarget(ctx){
  if(!ctx||!validId(ctx.chatId))return null;
  if(ctx.groupId!==undefined&&ctx.groupId!==null&&ctx.groupId!=='')return {scope:['group',String(ctx.groupId),String(ctx.chatId)],path:'/api/chats/group/get',body:{id:String(ctx.chatId)}};
  const ch=ctx.characters?.[String(ctx.characterId)];
  if(typeof ch?.avatar!=='string'||!ch.avatar||typeof ch.name!=='string')return null;
  return {scope:['character',ch.avatar,String(ctx.chatId)],path:'/api/chats/get',body:{ch_name:ch.name,file_name:String(ctx.chatId),avatar_url:ch.avatar}};
}
/** @param {unknown} a @param {unknown} b */
const same=(a,b)=>canonical(a)===canonical(b);
/** @param {HostRoot} host @param {STContext|undefined} ctx */
const stReady=(host,ctx)=>!!(stTarget(ctx)&&ctx?.chatMetadata&&typeof ctx.chatMetadata==='object'&&!Array.isArray(ctx.chatMetadata)&&hasMethods(ctx,['saveMetadata','getRequestHeaders'])&&typeof host.fetch==='function');
/** @param {object} [root] */
export function capabilities(root=globalThis){
  const host=/** @type {HostRoot} */(root);
  let ctx;try{ctx=contextOf(host);}catch{}
  const eventTypes=ctx?.eventTypes??ctx?.event_types;
  const tauri=!!host.__TAURITAVERN__;
  let h; if(tauri){try{h=ttApi(host)?.current?.handle?.();}catch{}}
  return {platform:tauri?'tauritavern':ctx?'sillytavern':'unavailable',chatStore:tauri&&storeReady(h),chatMetadata:!!ctx?.chatMetadata,saveMetadata:typeof ctx?.saveMetadata==='function',historyPaged:tauri&&historyReady(h),historyAvailable:tauri?historyReady(h):Array.isArray(ctx?.chat),findLastMessage:tauri&&typeof h?.history?.tail==='function',storageReady:tauri?storeReady(h)&&typeof h?.stableId==='function':stReady(host,ctx),promptReady:typeof ctx?.setExtensionPrompt==='function'&&typeof ctx?.eventSource?.on==='function'&&!!eventTypes?.GENERATION_STARTED&&!!eventTypes?.GENERATION_ENDED,modelReady:typeof ctx?.generateRaw==='function'};
}
// Only the chat's namespaced data is compared; never log chat text or headers.
/** @param {HostRoot} host @param {STContext} ctx @param {STTarget} target */
async function readPersistedNamespace(host,ctx,target){
  if(!host.fetch||!ctx.getRequestHeaders)throw Error("ST_READBACK_UNAVAILABLE");
  const res=await host.fetch(target.path,{method:'POST',headers:ctx.getRequestHeaders(),body:JSON.stringify(target.body),cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!res?.ok)throw Error('ST_READBACK_HTTP_FAILED');
  /** @type {unknown} */ const data=await res.json();
  const meta=Array.isArray(data)&&record(data[0])?data[0].chat_metadata:null;
  if(!record(meta))throw Error('ST_READBACK_INVALID_HEADER');
  return meta[NS]??{};
}
/** @type {WeakMap<object,Promise<unknown>>} */ const metadataWriteQueues=new WeakMap();
/** @type {WeakSet<object>} */ const uncertainMetadata=new WeakSet();
/** @type {WeakMap<object,Set<string>>} */ const uncertainTauri=new WeakMap(),uncertainSilly=new WeakMap();
/** @type {WeakMap<object,SerialQueue>} */ const tauriQueues=new WeakMap();
/** @type {WeakMap<object,Map<string,object>>} */ const tauriRepositoryScopes=new WeakMap();
/** @param {unknown} value */ function snapshot(value){return JSON.parse(canonical(value));}
/** @template T @param {object} meta @param {()=>Promise<T>} task */
function serializeMetadata(meta,task){
  const before=metadataWriteQueues.get(meta)||Promise.resolve();
  const run=before.then(task);metadataWriteQueues.set(meta,run.catch(()=>{}));return run;
}
export class SillyStorage{
  // Direct construction without a host is a legacy in-memory test seam only.
  // Production currentHost always supplies the live resolver and verifier.
  /** @param {STContext} context @param {import("./adapter-contracts.js").STOptions} [options] */
  constructor(context,{resolveContext=()=>context,verify=null,target=null,blocked=null,allowUnverifiedTestStorage=false}={}){
    this.resolveContext=resolveContext;this.verify=verify;this.target=target;this.blocked=blocked;this.allowUnverifiedTestStorage=allowUnverifiedTestStorage;
    if(!record(context?.chatMetadata))throw Error("ST_METADATA_UNAVAILABLE");this.boundMetadata=context.chatMetadata;this.boundChatId=String(context?.chatId??'');this.serializationScope=this.boundMetadata;
  }
  assertCurrent(){
    const ctx=this.resolveContext();
    if(!ctx||ctx.chatMetadata!==this.boundMetadata||String(ctx?.chatId??'')!==this.boundChatId||
      (this.target&&!same(stTarget(ctx)?.scope??null,this.target.scope)))throw Error('CHAT_STORAGE_CONTEXT_CHANGED');
    if(uncertainMetadata.has(this.boundMetadata)||(this.target&&this.blocked?.has(canonical(this.target.scope))))throw Error('ST_SAVE_UNCERTAIN_RELOAD_CHAT');
    return ctx;
  }
  #table(){this.assertCurrent();const table=this.boundMetadata[NS]??{};if(!record(table))throw Error("ST_READBACK_INVALID_HEADER");return table;}
  async #settled(){this.assertCurrent();await metadataWriteQueues.get(this.boundMetadata);this.assertCurrent();}
  /** @param {string} key */
  async get(key){assertKey(key);await this.#settled();const t=this.#table();return Object.hasOwn(t,key)?clone(t[key]):null;}
  async list(){await this.#settled();return Object.keys(this.#table()).sort();}
  /** @param {readonly import('../core/storage-contracts.js').StorageWrite[]} entries @param {string|null} [deleteKey] @param {import('../core/storage-contracts.js').StorageBatchOptions} [options] */
  async #changeMany(entries,deleteKey=null,options={}){
    if(!record(options)||Object.keys(options).some(k=>k!=='expected'))throw Error('INVALID_STORAGE_BATCH');
    /** @param {readonly import('../core/storage-contracts.js').StorageWrite[]} values */
    const capture=values=>{if(!Array.isArray(values)||values.length>100001)throw Error('INVALID_STORAGE_BATCH');const keys=new Set();return values.map(entry=>{
      if(!record(entry)||Object.keys(entry).length!==2||!Object.hasOwn(entry,'key')||!Object.hasOwn(entry,'value'))throw Error('INVALID_STORAGE_BATCH');
      assertKey(entry.key);if(keys.has(entry.key))throw Error('INVALID_STORAGE_BATCH');keys.add(entry.key);
      return {key:entry.key,value:snapshot(entry.value)};
    });};
    const captured=capture(entries),expectedEntries=capture(options.expected??[]);
    if(deleteKey!==null)assertKey(deleteKey);
    this.assertCurrent();if(!this.verify&&!this.allowUnverifiedTestStorage)throw Error("ST_READBACK_UNAVAILABLE");
    if(!captured.length&&deleteKey===null)return;
    const meta=this.boundMetadata;
    return serializeMetadata(meta,async()=>{
      const ctx=this.assertCurrent(),old=meta[NS],table=this.#table();
      for(const entry of expectedEntries)if(!same(Object.hasOwn(table,entry.key)?table[entry.key]:null,entry.value))throw Error('ST_BATCH_PRECONDITION_FAILED');
      const next=clone(table);
      if(deleteKey!==null)delete next[deleteKey];
      for(const entry of captured)next[entry.key]=entry.value;
      const expected=canonical(next);meta[NS]=next;
      try{
        if(!ctx.saveMetadata)throw Error("ST_READBACK_UNAVAILABLE");await ctx.saveMetadata();this.assertCurrent();
        if(this.verify){const persisted=await this.verify(ctx);this.assertCurrent();if(canonical(persisted)!==expected)throw Error('ST_READBACK_MISMATCH');}
      }catch(e){
        if(this.verify){
          // Once save was attempted, its outcome cannot be assumed. Do not
          // roll back the host cache (a later host save could overwrite disk).
          // Require full page/WebView reload; do not publish any later revision.
          uncertainMetadata.add(meta);if(this.target)this.blocked?.add(canonical(this.target.scope));throw Error('ST_SAVE_UNCERTAIN_RELOAD_CHAT'+(e instanceof Error&&['ST_READBACK_MISMATCH','CHAT_STORAGE_CONTEXT_CHANGED','ST_READBACK_HTTP_FAILED','ST_READBACK_INVALID_HEADER'].includes(e.message)?': '+e.message:''));
        }
        if(old===undefined)delete meta[NS];else meta[NS]=old;throw e;
      }
    });
  }
  /** @param {string} key @param {unknown} value */
  async set(key,value){return this.#changeMany([{key,value}]);}
  /** One host save/readback for a complete namespace update. Call-time snapshots,
   * shared metadata serialization and uncertainty fencing match single writes.
   * Expected values are checked inside the same shared queue before mutation.
   * @param {readonly import('../core/storage-contracts.js').StorageWrite[]} entries @param {import('../core/storage-contracts.js').StorageBatchOptions} [options] */
  async setMany(entries,options={}){return this.#changeMany(entries,null,options);}
  /** @param {string} key */
  async del(key){return this.#changeMany([],key);}
}
export class TauriStorage{
  /** @type {object} */ serializationScope;
  #keysInitialized=false;
  /** @type {Set<string>} */ #legacyKeys=new Set();
  /** @type {Set<string>} */ #knownKeys=new Set();
  /** @param {TTHandle} handle @param {import('./adapter-contracts.js').TTOptions} [options] */
  constructor(handle,{resolveHandle=null,stableId=null,blocked=null,queue=null,serializationScope=null}={}){if(!storeReady(handle))throw Error('TT_STORAGE_CAPABILITY_UNAVAILABLE');this.handle=handle;this.resolveHandle=resolveHandle;this.stableId=stableId;this.blocked=blocked;this.uncertain=false;this.queue=queue??new SerialQueue();this.serializationScope=serializationScope??this;}
  async assertCurrent(){
    if(this.uncertain||(this.stableId!==null&&this.blocked?.has(this.stableId)))throw Error('TT_SAVE_UNCERTAIN_RELOAD_CHAT');
    if(this.resolveHandle){const h=this.resolveHandle();if(!storeReady(h)||typeof h.stableId!=='function')throw Error('CHAT_STORAGE_CONTEXT_CHANGED');const id=await h.stableId();if(!validId(id)||String(id)!==this.stableId)throw Error('CHAT_STORAGE_CONTEXT_CHANGED');}
  }
  async #refreshKeys(){
    const physical=checkedKeys(await this.handle.store.listKeys({namespace:NS}));await this.assertCurrent();
    const logical=new Set(),legacy=new Set();
    for(const key of physical){const decoded=decodeTauriKey(key),name=decoded??key;assertKey(name);if(logical.has(name))throw Error('TT_STORAGE_KEY_COLLISION');logical.add(name);if(decoded===null)legacy.add(key);}
    this.#legacyKeys=legacy;this.#knownKeys=new Set(physical);this.#keysInitialized=true;return [...logical].sort();
  }
  /** @param {string} key */
  async #physicalKey(key){if(!this.#keysInitialized)await this.#refreshKeys();return this.#legacyKeys.has(key)?key:encodeTauriKey(key);}
  /** Native safeInvoke displays NotFound as an error before rejecting. Check a
   * fresh directory listing for missing candidates rather than deliberately
   * invoking a missing file. Only positive names are reused between operations.
   * @param {string} key */
  async #locateKey(key){
    const initialized=this.#keysInitialized;let physical=await this.#physicalKey(key);
    if(initialized&&!this.#knownKeys.has(physical)){await this.#refreshKeys();physical=await this.#physicalKey(key);}
    return {physical,present:this.#knownKeys.has(physical)};
  }
  /** @param {string} key */
  async #getStored(key){try{return await this.handle.store.getJson({namespace:NS,key});}catch(error){if(isMissingTauriEntry(error,key))return null;throw error;}}
  /** @param {string} key */
  async get(key){assertKey(key);return this.queue.run(async()=>{await this.assertCurrent();const {physical,present}=await this.#locateKey(key);await this.assertCurrent();if(!present)return null;const v=await this.#getStored(physical);await this.assertCurrent();return v==null?null:clone(v);});}
  async list(){return this.queue.run(async()=>{await this.assertCurrent();return this.#refreshKeys();});}
  /** @param {string} key @param {unknown} value @param {boolean} del */
  async #change(key,value,del){
    assertKey(key);const captured=del?null:snapshot(value);
    return this.queue.run(async()=>{
      await this.assertCurrent();
      const located=del?await this.#locateKey(key):{physical:await this.#physicalKey(key),present:true};
      const {physical}=located;await this.assertCurrent();
      try{
        const p={namespace:NS,key:physical};
        if(del){if(located.present){try{await this.handle.store.deleteJson(p);}catch(error){if(!isMissingTauriEntry(error,physical))throw error;}}}
        else await this.handle.store.setJson({...p,value:clone(captured)});
        await this.assertCurrent();
        if(this.resolveHandle){
          if(del)await this.#refreshKeys();
          const stored=del&&!this.#knownKeys.has(physical)?null:await this.#getStored(physical);
          await this.assertCurrent();if(!same(stored??null,captured))throw Error('TT_READBACK_MISMATCH');
        }
        if(del){this.#legacyKeys.delete(key);this.#knownKeys.delete(physical);}else this.#knownKeys.add(physical);
      }catch(e){if(this.resolveHandle){this.uncertain=true;if(this.stableId!==null)this.blocked?.add(this.stableId);}throw e;}
    });
  }
  /** @param {string} key @param {unknown} value */
  async set(key,value){return this.#change(key,value,false);}
  /** @param {string} key */
  async del(key){return this.#change(key,null,true);}
}
/** @param {object} [root] */
export async function currentHost(root=globalThis){
  const host=/** @type {HostRoot} */(root);
  if(host.__TAURITAVERN__){
    await (host.__TAURITAVERN__.ready??host.__TAURITAVERN_MAIN_READY__??Promise.resolve());
    if(typeof ttApi(host)?.current?.handle!=="function")throw Error("TT_CHAT_HANDLE_UNAVAILABLE");
    const openHandle=()=>{const h=ttApi(host)?.current?.handle?.();if(!h)throw Error('TT_CHAT_HANDLE_UNAVAILABLE');return h;},handle=openHandle(),reference=captureTauriReference(handle);
    const resolveHandle=()=>{const h=openHandle();assertTauriReference(reference,h);return h;};
    if(!storeReady(handle)||typeof handle?.stableId!=='function')throw Error('TT_STORAGE_CAPABILITY_UNAVAILABLE');
    await waitForTauriChatReady(host,reference,resolveHandle);
    resolveHandle();
    const id=await handle.stableId();if(!validId(id))throw Error('TT_CHAT_ID_UNAVAILABLE');
    const chatId=String(id);let blocked=uncertainTauri.get(host);if(!blocked){blocked=new Set();uncertainTauri.set(host,blocked);}
    let queue=tauriQueues.get(host);if(!queue){queue=new SerialQueue();tauriQueues.set(host,queue);}
    let scopes=tauriRepositoryScopes.get(host);if(!scopes){scopes=new Map();tauriRepositoryScopes.set(host,scopes);}
    let serializationScope=scopes.get(chatId);if(!serializationScope){serializationScope={};scopes.set(chatId,serializationScope);}
    const storage=new TauriStorage(handle,{resolveHandle,stableId:chatId,blocked,queue,serializationScope});
    await storage.assertCurrent();
    return {kind:/** @type {const} */('tauritavern'),chatId,storage,context:contextOf(host),historyReady:historyReady(handle)};
  }
  const ctx=contextOf(host),target=stTarget(ctx);
  if(ctx&&target&&stReady(host,ctx)){
    let blocked=uncertainSilly.get(host);if(!blocked){blocked=new Set();uncertainSilly.set(host,blocked);}
    const storage=new SillyStorage(ctx,{blocked,resolveContext:()=>contextOf(host),target,verify:c=>readPersistedNamespace(host,c,target)});
    storage.assertCurrent();return {kind:/** @type {const} */('sillytavern'),chatId:String(ctx.chatId),identity:canonical(target.scope),storage,context:ctx,historyReady:Array.isArray(ctx.chat)};
  }
  throw Error('HOST_VERIFIED_PERSISTENCE_UNAVAILABLE');
}

// Read-only native preflight: no write, no history output, no provider request.
// A successful check is not a durability or native acceptance certificate.
/** @param {object} [root] */
export async function probeHostReadback(root=globalThis){
  const host=/** @type {HostRoot} */(root);
  const bound=await currentHost(host);
  await bound.storage.assertCurrent();
  if(bound.kind==='sillytavern'){
    const ctx=bound.storage.assertCurrent(), target=stTarget(ctx);
    if(!target||!ctx.chatMetadata)throw Error("PREFLIGHT_CONTEXT_CHANGED");
    const expected=canonical(ctx.chatMetadata[NS]??{});
    const actual=await readPersistedNamespace(host,ctx,target);
    const fresh=bound.storage.assertCurrent();
    if(canonical(fresh.chatMetadata?.[NS]??{})!==expected)throw Error('PREFLIGHT_CONTEXT_CHANGED');
    if(canonical(actual)!==expected)throw Error('PREFLIGHT_READBACK_MISMATCH');
    return 'METADATA_MATCH';
  }
  const keys=await bound.storage.list();
  await bound.storage.assertCurrent();
  if(!Array.isArray(keys)||keys.some(k=>typeof k!=='string')||new Set(keys).size!==keys.length)throw Error('PREFLIGHT_INVALID_KEY_LIST');
  return 'KEY_LIST_OK';
}
