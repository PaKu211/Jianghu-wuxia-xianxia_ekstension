// @ts-check
import {canonical,clone,safeId} from './crypto.js';
/** @typedef {{key:string,value:unknown}} StorageWrite */
/** @typedef {{expected?:readonly StorageWrite[]}} StorageBatchOptions */
/** Storage reads are untrusted JSON; adapters must return null for missing keys.
 * Optional setMany publishes one atomic namespace replacement and resolves only
 * after independent host readback. Adapters without that guarantee omit it.
 * serializationScope optionally coordinates complete repository operations for
 * adapters sharing the same host/chat in one runtime; not cross-process locking.
 * @typedef {{serializationScope?:object,get:(key:string)=>Promise<unknown>,set:(key:string,value:unknown)=>Promise<void>,setMany?:(entries:readonly StorageWrite[],options?:StorageBatchOptions)=>Promise<void>,del:(key:string)=>Promise<void>,list:()=>Promise<string[]>}} StorageAdapter */
/** @typedef {{revision:number,recordHash:string}} HeadRecord */
/** @typedef {HeadRecord & {fingerprint:string}} CommandIndex */
/** @typedef {{branchId:string,revision:number}} BranchOrigin */
/** @typedef {{ok:true,code:'COMMITTED',revision:number,receipt:{summary:string,dice:import('./event-contracts.js').RollReceipt|null,stateHash:string},stateHash:string,events:import('./event-contracts.js').GameEvent[]}} StoredReceipt */
/** @typedef {{id:string,fingerprint:string,receipt:StoredReceipt}} StoredCommand */
/** @typedef {{format:'jianghu-campaign-v1'|'jianghu-campaign-v2',namespace:'jianghu.engine.v1',branchId:string,commits:unknown[]}} SaveBundle */
/** @typedef {{bundle:SaveBundle,checksum:string}} SaveEnvelope */
/** @param {unknown} value @returns {value is Record<string,unknown>} */
export function isRecord(value){return value!==null&&typeof value==='object'&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);}
/** @param {unknown} value @returns {value is number} */
export function isRevision(value){return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&!Object.is(value,-0);}
/** @param {unknown} value @returns {value is string} */
export function isDigest(value){return typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);}
/** @param {unknown} value @returns {value is HeadRecord} */
export function isHead(value){return isRecord(value)&&isRevision(value.revision)&&isDigest(value.recordHash);}
/** @param {unknown} value @returns {value is CommandIndex} */
export function isIndex(value){return isRecord(value)&&typeof value.fingerprint==='string'&&isHead(value);}
/** @param {Record<string,unknown>} record @param {string[]} keys */
function exactKeys(record,keys){return Object.keys(record).length===keys.length&&keys.every(k=>Object.hasOwn(record,k));}
// Resource limits apply to imported/exported saves, not the live journal. File size is
// checked before text decoding by the UI; direct callers get the same JSON budget.
export const MAX_SAVE_BYTES=64*1024*1024;
export const MAX_SAVE_DEPTH=64;
export const MAX_SAVE_NODES=8_000_000;
export const MAX_SAVE_COMMITS=50000;
/** Check JSON shape before recursive canonicalization. Count shared subtrees at
 * each occurrence, reject sparse arrays, accessors, and cycles via depth bound.
 * @param {unknown} value */
export function assertSaveResources(value){
  let nodes=0,bytes=0;
  /** @param {number} n */
  function add(n){bytes+=n;if(bytes>MAX_SAVE_BYTES)throw Error('SAVE_RESOURCE_LIMIT');}
  // Exact canonical JSON UTF-8 size without building an escaped string or a
  // second full-size encoded buffer. Well-formed JSON.stringify escapes lone
  // UTF-16 surrogates, whereas a valid surrogate pair occupies four bytes.
  /** @param {string} text */
  function stringBytes(text){
    add(2+text.length); // ASCII lower bound; reject very long strings immediately.
    for(let i=0;i<text.length;i++){
      const c=text.charCodeAt(i);
      if(c===34||c===92||c===8||c===9||c===10||c===12||c===13)add(1);
      else if(c<32)add(5);
      else if(c<128)continue;
      else if(c<2048)add(1);
      else if(c>=0xd800&&c<=0xdbff&&i+1<text.length&&text.charCodeAt(i+1)>=0xdc00&&text.charCodeAt(i+1)<=0xdfff){add(2);i++;}
      else if(c>=0xd800&&c<=0xdfff)add(5);
      else add(2);
    }
  }
  /** @param {unknown} v @param {number} depth */
  function visit(v,depth){
    if(depth>MAX_SAVE_DEPTH||++nodes>MAX_SAVE_NODES)throw Error('SAVE_RESOURCE_LIMIT');
    if(typeof v==='string'){stringBytes(v);return;}
    if(v===null){add(4);return;}
    if(typeof v==='boolean'){add(v?4:5);return;}
    if(typeof v==='number'){
      if(!Number.isSafeInteger(v)||Object.is(v,-0))throw Error('INVALID_BUNDLE');
      add(String(v).length);return;
    }
    if(Array.isArray(v)){
      if(v.length>MAX_SAVE_NODES-nodes)throw Error('SAVE_RESOURCE_LIMIT');
      add(2+Math.max(0,v.length-1));
      for(let i=0;i<v.length;i++){
        const d=Object.getOwnPropertyDescriptor(v,String(i));
        if(!d||!Object.hasOwn(d,'value'))throw Error('INVALID_BUNDLE');
        visit(d.value,depth+1);
      }
      return;
    }
    if(!isRecord(v))throw Error('INVALID_BUNDLE');
    const keys=Object.keys(v);
    add(2+Math.max(0,keys.length-1)+keys.length);
    for(const k of keys){
      stringBytes(k);
      const d=Object.getOwnPropertyDescriptor(v,k);
      if(!d||!Object.hasOwn(d,'value'))throw Error('INVALID_BUNDLE');
      visit(d.value,depth+1);
    }
  }
  visit(value,0);
  return {nodes,bytes};
}
/** @param {unknown} size */
export function assertSaveFileSize(size){
  if(typeof size!=='number'||!Number.isSafeInteger(size)||size<0||size>MAX_SAVE_BYTES)throw Error('SAVE_RESOURCE_LIMIT');
}
/** @param {unknown} raw @returns {SaveEnvelope} */
export function snapshotBundle(raw){
  assertSaveResources(raw);
  if(!isRecord(raw)||!isDigest(raw.checksum)||!isRecord(raw.bundle))throw Error('INVALID_BUNDLE');
  const b=raw.bundle;
  if((b.format!=='jianghu-campaign-v1'&&b.format!=='jianghu-campaign-v2')||b.namespace!=='jianghu.engine.v1'||typeof b.branchId!=='string'||!Array.isArray(b.commits)||b.commits.length<1||b.commits.length>MAX_SAVE_COMMITS)throw Error('INVALID_BUNDLE');
  safeId(b.branchId);
  // Capture synchronously before queueing; checksum is verified by the repository.
  let snapshot;
  let encoded;
  try{encoded=canonical(b);}catch{throw Error('INVALID_BUNDLE');}
  // The complete envelope was already bounded by canonical UTF-8 size.
  snapshot=JSON.parse(encoded);
  const checksum=raw.checksum;
  return {bundle:snapshot,checksum};
}
/** Validate persisted command metadata against the independently replayed event and state.
 * Historical events do not always retain the original action payload, so only check
 * payload equivalence when it is actually present in the event.
 * @param {unknown} record */
export function assertRecordMetadata(record){
  if(!isRecord(record)||!isRecord(record.state)||!isDigest(record.stateHash))throw Error('CORRUPT_RECORD_METADATA');
  const {state,stateHash,event,command,createdFrom}=record;
  if(createdFrom!==null&&(!isRecord(createdFrom)||typeof createdFrom.branchId!=='string'||!isRevision(createdFrom.revision)||!isRevision(state.revision)||createdFrom.revision>state.revision||createdFrom.branchId===state.branchId))throw Error('CORRUPT_RECORD_METADATA');
  if(event===null){if(command!==null||state.revision!==(createdFrom?.revision??0))throw Error('CORRUPT_RECORD_METADATA');return;}
  if(!isRecord(event)||!isRecord(event.payload)||!isRecord(command)||typeof command.id!=='string'||typeof command.fingerprint!=='string'||!isRecord(command.receipt))throw Error('CORRUPT_RECORD_METADATA');
  const r=command.receipt;
  if(!exactKeys(command,['id','fingerprint','receipt'])||!exactKeys(r,['ok','code','revision','receipt','stateHash','events']))throw Error('CORRUPT_RECORD_METADATA');
  let fp;
  try{fp=JSON.parse(command.fingerprint);if(canonical(fp)!==command.fingerprint)throw Error();}catch{throw Error('CORRUPT_RECORD_METADATA');}
  if(!isRecord(fp)||Object.hasOwn(fp,'expectedRevision')||command.id!==event.commandId||fp.commandId!==command.id||fp.campaignId!==state.campaignId||fp.branchId!==state.branchId||fp.kind!==event.kind||fp.origin!==event.payload.origin||event.sequence!==state.revision||event.branchId!==state.branchId||event.eventHash!==state.eventHeadHash||r.ok!==true||r.code!=='COMMITTED'||r.revision!==state.revision||r.stateHash!==stateHash||!isRecord(r.receipt)||!exactKeys(r.receipt,['summary','dice','stateHash'])||r.receipt.stateHash!==stateHash||r.receipt.summary!==event.payload.summary||!Array.isArray(r.events)||r.events.length!==1)throw Error('CORRUPT_RECORD_METADATA');
  try{
    if(canonical(r.events[0])!==canonical(event)||canonical(r.receipt.dice)!==canonical(event.rollReceipt))throw Error();
    if(event.payload.sourceCommand!==undefined&&canonical(fp.payload)!==canonical(event.payload.sourceCommand))throw Error();
    if(event.payload.combatCommand!==undefined){const c=event.payload.combatCommand;if(!isRecord(c)||fp.actorId!==c.actorId||canonical(fp.payload)!==canonical(c.payload)||fp.gmSchema!==c.gmSchema)throw Error();}
  }catch{throw Error('CORRUPT_RECORD_METADATA');}
}
/** In-memory adapter used by tests and benchmarks; no shared-process durability claim. */
export class MemoryStorage{
  /** @type {Map<string,unknown>} */ data=new Map();
  /** @type {string|null} */ failOn=null;
  /** @param {string} key @returns {Promise<unknown>} */
  async get(key){return this.data.has(key)?clone(this.data.get(key)):null;}
  /** @param {string} key @param {unknown} value */
  async set(key,value){if(this.failOn===key||this.failOn==='*')throw new Error('INJECTED_STORAGE_FAILURE');this.data.set(key,clone(value));}
  /** @param {string} key */
  async del(key){this.data.delete(key);}
  async list(){return [...this.data.keys()].sort();}
}
