import {isV4Action} from '../ai/reviewed-actions-v4.js';
import {SerialQueue} from './serial-queue.js';
import {clone,hashObject,safeId,canonical as canonicalIndex} from './crypto.js';
import {apply,commandPayloadFingerprint,replay,assertState} from './kernel.js';
import {initialState} from './rulesets.js';
import {isHead,isIndex,snapshotBundle,assertRecordMetadata,assertSaveResources,MAX_SAVE_BYTES,MAX_SAVE_NODES,MAX_SAVE_COMMITS} from './storage-contracts.js';
import {parsePhysicalRecord,isDelta} from './record-contracts.js';
/** @typedef {import('./record-contracts.js').LogicalRecord} LogicalRecord */
/** @typedef {import('./record-contracts.js').PhysicalRecord} PhysicalRecord */
/** @typedef {import('./record-contracts.js').JournalState} JournalState */

const NS='jianghu.engine.v1';
/** A complete state is persisted at least every 16 committed revisions.
 * Intermediate records contain event patches, never a second full state.
 * This deliberately preserves the logical v1 record hash contract. */
export const CHECKPOINT_INTERVAL=16;
const DELTA_CODEC='jianghu-delta-v1';
const FORMAT_V1='jianghu-campaign-v1';
const FORMAT_V2='jianghu-campaign-v2';
/** @param {string} branch */
const keyHead=branch=>`head/${safeId(branch)}`;
/** @param {string} branch @param {number} rev */
const keyRecord=(branch,rev)=>`commit/${safeId(branch)}/${rev}`;
/** @param {string} branch @param {string} cmd */
const keyIndex=(branch,cmd)=>`index/${safeId(branch)}/${safeId(cmd)}`;

export {MemoryStorage} from './storage-contracts.js';
/** @type {WeakMap<object,SerialQueue>} */
const storageQueues=new WeakMap();
/** One exact identity map per live adapter, scoped to its verified head. No
 * persisted sidecar or probabilistic membership test. A cold/changed head
 * requires a streaming audit; warm dispatch needs no extra journal reads.
 * @typedef {{branchId:string,revision:number,stateHash:string,ids:Map<string,number>}} IdentityCache */
/** @type {WeakMap<import('./storage-contracts.js').StorageAdapter,IdentityCache>} */
const identityCaches=new WeakMap();

/** Encode an immutable logical record for storage without changing its digest.
 * Fork origins, the genesis record and every Nth revision are full checkpoints. */
/** @param {LogicalRecord} record */
async function encode(record){
  if(!record.event||record.state.revision%CHECKPOINT_INTERVAL===0)return /** @type {LogicalRecord} */(clone(record));
  if(!record.command)throw Error('CORRUPT_RECORD_METADATA');
  /** @type {import('./record-contracts.js').DeltaRecord} */
  const physical={codec:DELTA_CODEC,branchId:record.state.branchId,revision:record.state.revision,
    stateHash:record.stateHash,event:record.event,command:record.command,createdFrom:record.createdFrom,
    rowHash:await hashObject(record)};
  return physical;
}
/** Structural link validation, not semantic replay.
 * @param {PhysicalRecord} row @param {LogicalRecord} parent @returns {asserts row is import('./record-contracts.js').DeltaRecord} */
function assertDeltaLink(row,parent){
  if(!isDelta(row)||!parent||!row.event||
    !Number.isSafeInteger(row.revision)||row.revision%CHECKPOINT_INTERVAL===0||row.revision!==parent.state.revision+1||
    row.branchId!==parent.state.branchId||row.event.branchId!==row.branchId||
    row.event.sequence!==row.revision)throw Error('CORRUPT_DELTA');
}
/** @param {import('./record-contracts.js').DeltaRecord} row @param {JournalState} state @returns {LogicalRecord} */
function deltaLogical(row,state){return {state,stateHash:row.stateHash,event:row.event,command:row.command,createdFrom:row.createdFrom};}
/** Decode against trusted prior state, validating both event and logical row integrity.
 * @param {PhysicalRecord} row @param {LogicalRecord} parent @param {JournalState|null} knownState @returns {Promise<LogicalRecord>} */
async function decodeDelta(row,parent,knownState=null){
  // Preserve structural error precedence before invoking replay.
  assertDeltaLink(row,parent);
  const state=knownState??await replay(parent.state,[row.event]);
  if(await hashObject(state)!==row.stateHash)throw Error('REPLAY_DRIFT');
  const logical=deltaLogical(row,state);
  if(row.rowHash!==await hashObject(logical))throw Error('CORRUPT_DELTA');
  return logical;
}
/** @param {PhysicalRecord} row @param {string} branch @param {number} revision */
async function validateFull(row,branch,revision){
  if(isDelta(row)||row.state?.branchId!==branch||row.state.revision!==revision||
    row.stateHash!==await hashObject(row.state))throw Error('CORRUPT_HISTORY');
  return row;
}

/** Legacy events have no embedded replay command, but repository fingerprints
 * retain it. Re-execute on full-history audit/import, without changing wire hashes.
 * @param {LogicalRecord} parent @param {LogicalRecord} record */
async function verifyLegacyCommand(parent,record){
  const e=record.event;
  if(!e||!record.command)throw Error('CORRUPT_RECORD_METADATA');
  // Only combatCommand is unconditionally re-executed by kernel replay.
  // An injected sourceCommand on a non-source event must not bypass this gate.
  if(e.payload.combatCommand!==undefined)return;
  const command={...JSON.parse(record.command.fingerprint),expectedRevision:parent.state.revision};
  const result=await apply(parent.state,command);
  if(!result.ok||result.events[0].eventHash!==e.eventHash||result.stateHash!==record.stateHash)throw Error('LEGACY_SEMANTIC_REPLAY_DRIFT');
}

export class CampaignRepository{
  /** @param {import('./storage-contracts.js').StorageAdapter} storage */
  constructor(storage){this.storage=storage;const scope=storage.serializationScope??storage;let queue=storageQueues.get(scope);if(!queue){queue=new SerialQueue();storageQueues.set(scope,queue);}this.writeQueue=queue;}
  /** @param {LogicalRecord} record @param {Map<string,number>} ids */
  #rememberIdentities(record,ids){
    identityCaches.set(this.storage,{branchId:record.state.branchId,revision:record.state.revision,stateHash:record.stateHash,ids});
  }
  /** @param {LogicalRecord} record */
  async #identities(record){
    const cached=identityCaches.get(this.storage);
    if(cached&&cached.branchId===record.state.branchId&&cached.revision===record.state.revision&&cached.stateHash===record.stateHash)return cached.ids;
    identityCaches.delete(this.storage);
    /** @type {Map<string,number>} */ const ids=new Map();
    const audited=await this.#walk(record.state.branchId,null,null,record,ids);
    if(audited.stateHash!==record.stateHash||audited.state.revision!==record.state.revision)throw Error('IDENTITY_HEAD_CHANGED');
    this.#rememberIdentities(audited,ids);return ids;
  }
  /** @param {string} key @returns {Promise<PhysicalRecord|null>} */
  async #raw(key){const raw=await this.storage.get(key);return raw===null?null:parsePhysicalRecord(raw);}
  /** @template T @param {()=>T|PromiseLike<T>} task */
  locked(task){return this.writeQueue.run(task);}
  /** Bounded random read: at most 15 deltas plus one checkpoint, no full scan. */
  /** @param {string} branch @param {number} revision */
  async #load(branch,revision){
    safeId(branch);
    if(!Number.isSafeInteger(revision)||revision<0)throw Error('INVALID_REVISION');
    const chain=[];let row=null,baseRevision=revision;
    for(let offset=0;offset<=CHECKPOINT_INTERVAL;offset++){
      baseRevision=revision-offset;
      if(baseRevision<0)throw Error('MISSING_CHECKPOINT');
      row=await this.#raw(keyRecord(branch,baseRevision));
      if(!row)throw Error('MISSING_COMMIT');
      if(!isDelta(row))break;
      if(row.branchId!==branch||row.revision!==baseRevision||baseRevision%CHECKPOINT_INTERVAL===0)
        throw Error('CORRUPT_DELTA');
      chain.push(row);row=null;
    }
    if(!row)throw Error('MISSING_CHECKPOINT');
    let logical=await validateFull(row,branch,baseRevision);
    if(chain.length===0)assertState(logical.state);
    for(const delta of chain.reverse())logical=await decodeDelta(delta,logical);
    assertRecordMetadata(logical);
    return logical;
  }
  async read(branchId='branch-main'){
    safeId(branchId);
    const head=await this.storage.get(keyHead(branchId));
    if(head===null)return null;
    if(!isHead(head))throw Error('CORRUPT_HEAD');
    let record;
    try{record=await this.#load(branchId,head.revision);}
    catch(error){if(['EVENT_HASH_MISMATCH','REPLAY_CHAIN_MISMATCH','REPLAY_DRIFT','CORRUPT_DELTA'].includes(error instanceof Error?error.message:''))
      throw new Error('CORRUPT_COMMIT',{cause:error});throw error;}
    if(head.recordHash!==await hashObject(record))throw Error('CORRUPT_COMMIT');
    return record;
  }
  /** @param {string} branchId @param {number} revision */
  async readRevision(branchId,revision){
    safeId(branchId);
    if(!Number.isSafeInteger(revision)||revision<0)throw Error('INVALID_REVISION');
    const current=await this.read(branchId);
    if(!current||revision>current.state.revision)throw Error('REVISION_NOT_COMMITTED');
    const row=revision===current.state.revision?current:await this.#load(branchId,revision);
    if(row.command){
      const index=await this.storage.get(keyIndex(branchId,row.command.id));
      if(!isIndex(index)||index.revision!==revision||index.fingerprint!==row.command.fingerprint||index.recordHash!==await hashObject(row))throw Error('CORRUPT_HISTORY_INDEX');
    }
    if(revision<current.state.revision){
      const next=await this.#raw(keyRecord(branchId,revision+1));
      if(!next?.event||next.event.beforeHash!==row.stateHash||next.event.prevHash!==row.state.eventHeadHash)
        throw Error('CORRUPT_HISTORY_CHAIN');
    }
    return row;
  }
  /** Adapter batch writes remain untrusted until every row/index/head rereads
   * with its prepared digest. Only an adapter with verified atomic publication
   * may expose setMany; ordinary adapters retain staged write ordering.
   * @param {import('./storage-contracts.js').StorageWrite[]} entries
   * @param {import('./storage-contracts.js').StorageWrite[]} expected */
  async #writeBatch(entries,expected){
    if(!this.storage.setMany)throw Error('ATOMIC_STORAGE_UNAVAILABLE');
    // An adapter can mutate its inputs. Keep the verification keys/digests
    // private and never hand it references to logical records or caller events.
    const captured=/** @type {import('./storage-contracts.js').StorageWrite[]} */(clone(entries));
    const conditions=/** @type {import('./storage-contracts.js').StorageWrite[]} */(clone(expected));
    const checks=[];for(const entry of captured)checks.push({key:entry.key,digest:await hashObject(entry.value)});
    await this.storage.setMany(captured,{expected:conditions});
    for(const {key,digest} of checks){
      if(await hashObject(await this.storage.get(key))!==digest)throw Error(key.startsWith('head/')?'HEAD_VERIFICATION_FAILED':key.startsWith('index/')?'INDEX_VERIFICATION_FAILED':'WRITE_VERIFICATION_FAILED');
    }
  }
  /** @param {LogicalRecord} record @param {boolean} publishHead */
  async #preparedPublication(record,publishHead){
    assertRecordMetadata(record);
    const recordHash=await hashObject(record);
    /** @type {import('./storage-contracts.js').StorageWrite[]} */
    const entries=[{key:keyRecord(record.state.branchId,record.state.revision),value:await encode(record)}];
    if(record.command)entries.push({key:keyIndex(record.state.branchId,record.command.id),value:{revision:record.state.revision,fingerprint:record.command.fingerprint,recordHash}});
    if(publishHead)entries.push({key:keyHead(record.state.branchId),value:{revision:record.state.revision,recordHash}});
    return entries;
  }
  /** @param {LogicalRecord} record @param {boolean} publishHead @param {import('./storage-contracts.js').HeadRecord|null} expectedHead */
  async #publish(record,publishHead=true,expectedHead=null){
    if(this.storage.setMany){
      await this.#writeBatch(await this.#preparedPublication(record,publishHead),[{key:keyHead(record.state.branchId),value:expectedHead}]);return;
    }
    assertRecordMetadata(record);
    const key=keyRecord(record.state.branchId,record.state.revision);
    const physical=await encode(record);
    const recordHash=await hashObject(record);
    const physicalHash=await hashObject(physical);
    await this.storage.set(key,physical);
    const reread=await this.storage.get(key);
    if(await hashObject(reread)!==physicalHash)throw Error('WRITE_VERIFICATION_FAILED');
    // Staged immutable record, then command index, then authoritative head.
    // A crash before head publication leaves an unreachable orphan, not a false commit.
    if(record.command){
      await this.#writeIndex(record,recordHash);
    }
    if(!publishHead)return;
    await this.storage.set(keyHead(record.state.branchId),{revision:record.state.revision,recordHash});
    const head=await this.storage.get(keyHead(record.state.branchId));
    if(!isHead(head)||head.revision!==record.state.revision||head.recordHash!==recordHash)throw Error('HEAD_VERIFICATION_FAILED');
  }
  /** Write and verify index before exposing a new head. @param {LogicalRecord} record @param {string} recordHash */
  async #writeIndex(record,recordHash){
    if(!record.command)throw Error('CORRUPT_RECORD_METADATA');
    const key=keyIndex(record.state.branchId,record.command.id);
    const index={revision:record.state.revision,fingerprint:record.command.fingerprint,recordHash};
    await this.#writePreparedIndex(key,index);
  }
  /** @param {string} key @param {import('./storage-contracts.js').CommandIndex} index */
  async #writePreparedIndex(key,index){
    const expected=canonicalIndex(index);
    await this.storage.set(key,index);
    const stored=await this.storage.get(key);
    if(!isIndex(stored)||canonicalIndex(stored)!==expected)throw Error('INDEX_VERIFICATION_FAILED');
  }
  /** @param {Parameters<typeof initialState>[0]} options @returns {Promise<LogicalRecord>} */
  async create(options={}){const captured={...options};return this.locked(async()=>{
    const state=await initialState(captured);
    if(await this.storage.get(keyHead(state.branchId)))throw Error('BRANCH_EXISTS');
    const record={state,stateHash:await hashObject(state),event:null,command:null,createdFrom:null};
    await this.#publish(record);this.#rememberIdentities(record,new Map());return clone(record);
  });}
  /** Create an authored character without ever publishing the intermediate sandbox.
   * Inputs are captured before queueing. Both journal records and the command index
   * are verified before the single authoritative head at revision one is exposed.
   * Failed staging can leave unreachable rows; a retry safely overwrites them.
   * @param {{campaignId?:string,branchId?:string,seed?:string}} options
   * @param {Record<string,unknown>} payload @returns {Promise<LogicalRecord>} */
  async createCharacter(options,payload){
    const capturedOptions=JSON.parse(canonicalIndex(options));
    const capturedPayload=JSON.parse(canonicalIndex(payload));
    if(!capturedOptions||typeof capturedOptions!=='object'||Array.isArray(capturedOptions)||
      Object.keys(capturedOptions).some(key=>!['campaignId','branchId','seed'].includes(key)))throw Error('CHARACTER_CREATE_OPTIONS_INVALID');
    if(Object.hasOwn(capturedOptions,'seed')&&(typeof capturedOptions.seed!=='string'||!/^[a-f0-9]{32}$/.test(capturedOptions.seed)))throw Error('INVALID_SEED');
    return this.locked(async()=>{
      const state=await initialState(capturedOptions);
      if(await this.storage.get(keyHead(state.branchId)))throw Error('BRANCH_EXISTS');
      const command={campaignId:state.campaignId,branchId:state.branchId,commandId:'character-creation',
        actorId:'pc_001',origin:'manual-ui',expectedRevision:0,kind:capturedPayload?.version===2?'CHARACTER_CREATE_V2':'CHARACTER_CREATE',payload:capturedPayload};
      const result=await apply(state,command);
      if(!result.ok)throw Error(result.code);
      /** @type {LogicalRecord} */
      const genesis={state,stateHash:await hashObject(state),event:null,command:null,createdFrom:null};
      /** @type {import('./storage-contracts.js').StoredReceipt} */
      const receipt={ok:true,code:'COMMITTED',revision:result.revision,receipt:result.receipt,stateHash:result.stateHash,events:result.events};
      /** @type {LogicalRecord} */
      const created={state:result.nextState,stateHash:result.stateHash,event:result.events[0],
        command:{id:command.commandId,fingerprint:commandPayloadFingerprint(command),receipt},createdFrom:null};
      if(this.storage.setMany){
        const entries=[...await this.#preparedPublication(genesis,false),...await this.#preparedPublication(created,true)];
        await this.#writeBatch(entries,[{key:keyHead(state.branchId),value:null}]);
      }else{
        await this.#publish(genesis,false);
        await this.#publish(created);
      }
      this.#rememberIdentities(created,new Map([[command.commandId,1]]));
      return clone(created);
    });
  }
  /** @param {import('./event-contracts.js').GameCommand} input */
  async dispatch(input){
    // Capture the action before queueing, not after waiting for storage IO.
    const branchId=input.branchId;
    let fingerprint='';
    /** @type {import('./event-contracts.js').GameCommand|null} */ let snapshot=null;
    try{fingerprint=commandPayloadFingerprint(input);snapshot={...JSON.parse(fingerprint),expectedRevision:input.expectedRevision};}catch{}
    return this.locked(async()=>{
    const record=await this.read(branchId);
    if(!record)throw Error('CAMPAIGN_NOT_FOUND');
    if(!snapshot)return {ok:false,code:'INVALID_COMMAND_DATA',revision:record.state.revision,events:[],receipt:null};
    const command=snapshot;
    const ids=await this.#identities(record);
    const committedRevision=ids.get(command.commandId);
    const prior=await this.storage.get(keyIndex(command.branchId,command.commandId));
    if(prior!==null&&!isIndex(prior))throw Error('CORRUPT_IDEMPOTENCY_INDEX');
    if(committedRevision!==undefined&&(!isIndex(prior)||prior.revision!==committedRevision))throw Error('CORRUPT_IDEMPOTENCY_INDEX');
    if(isIndex(prior)&&prior.revision<=record.state.revision){
      const raw=await this.#raw(keyRecord(command.branchId,prior.revision));
      if(raw?.command?.id===command.commandId){
        if(committedRevision!==prior.revision)throw Error('CORRUPT_IDEMPOTENCY_INDEX');
        const old=await this.#load(command.branchId,prior.revision);
        if(!old.command||old.command.fingerprint!==prior.fingerprint||prior.recordHash!==await hashObject(old))throw Error('CORRUPT_IDEMPOTENCY_INDEX');
        if(prior.fingerprint!==fingerprint)return {ok:false,code:'COMMAND_ID_CONFLICT',revision:record.state.revision};
        return {...clone(old.command.receipt),duplicate:true};
      }
    }
    if(committedRevision!==undefined)throw Error('CORRUPT_IDEMPOTENCY_INDEX');
    const result=await apply(record.state,command);
    if(!result.ok)return result;
    /** @type {import('./storage-contracts.js').StoredReceipt} */
    const receipt={ok:true,code:'COMMITTED',revision:result.revision,
      receipt:result.receipt,stateHash:result.stateHash,events:result.events};
    const next={state:result.nextState,stateHash:result.stateHash,event:result.events[0],
      command:{id:command.commandId,fingerprint,receipt},createdFrom:record.createdFrom};
    await this.#publish(next,true,this.storage.setMany?{revision:record.state.revision,recordHash:await hashObject(record)}:null);
    ids.set(command.commandId,next.state.revision);
    this.#rememberIdentities(next,ids);
    return {...result,duplicate:false};
  });}
  /** @param {{fromBranchId?:string,fromRevision:number,newBranchId:string}} options @returns {Promise<LogicalRecord>} */
  async fork({fromBranchId='branch-main',fromRevision,newBranchId}){return this.locked(async()=>{
    safeId(fromBranchId);safeId(newBranchId);
    if(await this.storage.get(keyHead(newBranchId)))throw Error('BRANCH_EXISTS');
    if(!Number.isSafeInteger(fromRevision)||fromRevision<0)throw Error('INVALID_ANCESTOR');
    const current=await this.read(fromBranchId);
    if(!current||fromRevision>current.state.revision||fromRevision<(current.createdFrom?.revision??0))throw Error('INVALID_ANCESTOR');
    // Forks discard the preceding event chain. Never turn a merely hash-consistent
    // ancestor into a trusted standalone base. Explicit fork is a cold operation;
    // warm dispatch remains bounded and does not scan history.
    const captured=/** @type {{source:LogicalRecord|null}} */({source:null});
    await this.#walk(fromBranchId,async(_raw,logical)=>{if(logical.state.revision===fromRevision)captured.source=logical;},null,current);
    const source=captured.source;
    if(!source)throw Error('INVALID_ANCESTOR');
    const state=clone(source.state);state.branchId=newBranchId;
    const record={state,stateHash:await hashObject(state),event:null,command:null,
      createdFrom:{branchId:fromBranchId,revision:fromRevision}};
    await this.#publish(record);this.#rememberIdentities(record,new Map());return record;
  });}
  /** Single streaming audit without reconstructing each revision from genesis. */
  /** @param {string} branchId @param {((raw:PhysicalRecord,logical:LogicalRecord)=>Promise<void>)|null} callback
   * @param {Map<string,import('./storage-contracts.js').CommandIndex>|null} missingIndexes Explicit repair mode only; present invalid indexes still fail.
   * @param {LogicalRecord|null} verifiedCurrent Already verified by dispatch under the same queue. Never supplied by external callers.
   * @param {Map<string,number>|null} identitySink Private, initially empty map; published only after successful audit. */
  async #walk(branchId,callback=null,missingIndexes=null,verifiedCurrent=null,identitySink=null){
    const current=verifiedCurrent??await this.read(branchId);if(!current)throw Error('MISSING_BRANCH');
    const from=current.createdFrom?.revision??0;
    const base=await this.#raw(keyRecord(branchId,from));
    if(!base)throw Error('MISSING_CHECKPOINT');
    let logical=await validateFull(base,branchId,from);
    if(base.event!==null)throw Error('MISSING_CHECKPOINT');
    assertRecordMetadata(logical);
    const commandIds=identitySink??new Set();
    const originCanonical=canonicalIndex(logical.createdFrom);
    // Even a branch with zero events must validate its checkpoint shape.
    await replay(logical.state,[]);
    let logicalHash=await hashObject(logical);
    const currentHash=await hashObject(current);
    if(callback)await callback(base,logical);
    for(let rev=from+1;rev<=current.state.revision;rev++){
      const raw=await this.#raw(keyRecord(branchId,rev));
      if(!raw?.event)throw Error('CORRUPT_HISTORY');
      // Replay every event, including checkpoints. Reuse only digests computed
      // in this iteration, never trust the stored stateHash or rowHash alone.
      const parent=logical;
      if(isDelta(raw))assertDeltaLink(raw,parent);
      const state=await replay(logical.state,[raw.event]);
      if(raw.stateHash!==await hashObject(state))throw Error('REPLAY_DRIFT');
      if(isDelta(raw)){
        logical=deltaLogical(raw,state);
        logicalHash=await hashObject(logical);
        if(raw.rowHash!==logicalHash)throw Error('CORRUPT_DELTA');
      }else{
        // validateFull hashes the checkpoint state independently; equality with
        // the verified replay digest already establishes the same state hash.
        logical=await validateFull(raw,branchId,rev);
      }
      assertRecordMetadata(logical);
      await verifyLegacyCommand(parent,logical);
      if(canonicalIndex(logical.createdFrom)!==originCanonical)throw Error('CORRUPT_RECORD_METADATA');
      if(!logical.command)throw Error('CORRUPT_RECORD_METADATA');
      if(commandIds.has(logical.command.id))throw Error('DUPLICATE_HISTORY_COMMAND');
      if(commandIds instanceof Map)commandIds.set(logical.command.id,rev);
      else commandIds.add(logical.command.id);
      if(!isDelta(raw))logicalHash=await hashObject(logical);
      const key=keyIndex(branchId,logical.command.id);
      const index=await this.storage.get(key);
      const expected={revision:rev,fingerprint:logical.command.fingerprint,recordHash:logicalHash};
      if(index===null&&missingIndexes)missingIndexes.set(key,expected);
      else if(!isIndex(index)||index.revision!==rev||index.fingerprint!==expected.fingerprint||index.recordHash!==expected.recordHash)throw Error('CORRUPT_HISTORY_INDEX');
      if(callback)await callback(raw,logical);
    }
    if(logicalHash!==currentHash)throw Error('REPLAY_DRIFT');
    // Cold dispatch reused its checked head instead of reconstructing it twice.
    // Re-read the pointer before authorizing a cache for that head.
    if(verifiedCurrent){
      const head=await this.storage.get(keyHead(branchId));
      if(!isHead(head)||head.revision!==current.state.revision||head.recordHash!==currentHash)throw Error('IDENTITY_HEAD_CHANGED');
    }
    return current;
  }
  /** Explicit missing-index recovery. Full semantic audit before any write;
   * never guesses or overwrites a present conflicting index. Retrying a partial
   * repair is safe; no commit/head changes and no automatic gameplay retry. */
  async recoverCommandIndexes(branchId='branch-main'){return this.locked(async()=>{
    identityCaches.delete(this.storage);
    /** @type {Map<string,import('./storage-contracts.js').CommandIndex>} */ const missing=new Map();
    /** @type {Map<string,number>} */ const ids=new Map();
    const current=await this.#walk(branchId,null,missing,null,ids);
    const checkHead=async()=>{const head=await this.storage.get(keyHead(branchId));if(!isHead(head)||head.revision!==current.state.revision||head.recordHash!==expectedHead)throw Error('IDENTITY_HEAD_CHANGED');};
    const expectedHead=await hashObject(current);
    await checkHead();
    let recovered=0;
    for(const [key,index] of missing){
      const present=await this.storage.get(key);
      if(present===null){await this.#writePreparedIndex(key,index);recovered++;}
      else if(!isIndex(present)||present.revision!==index.revision||present.recordHash!==index.recordHash||present.fingerprint!==index.fingerprint)throw Error('CORRUPT_HISTORY_INDEX');
    }
    await checkHead();
    this.#rememberIdentities(current,ids);
    return {ok:true,branchId,revision:current.state.revision,recovered};
  });}
  async verifyReplay(branchId='branch-main'){
    const current=await this.#walk(branchId);
    return {ok:true,branchId,revision:current.state.revision,stateHash:current.stateHash};
  }
  /** Query-weighted, bounded, source-derived episodic recall. No model call.
   * Historical event candidates must be verified as reachable immutable commits;
   * irrelevant entries never enter a narrator prompt. Default caller opt-in. */
  async recallEvents(branchId='branch-main',{query='',lookback=24,limit=2}={}){
    const phrase=String(query).toLowerCase().slice(0,256);
    const ignored=new Set(['the','and','that','with','from','this','into','have','would','please','could','aku','yang','dan','dari','saya','ingin','mau','para','untuk','akan','kami','atau']);
    const words=[...new Set((phrase.match(/[\p{L}\p{N}]{4,}/gu)||[]).filter(w=>!ignored.has(w)))];
    if(!words.length)return [];
    const max=Math.max(0,Math.min(3,Number.isSafeInteger(limit)?limit:2));
    if(!max)return [];
    const head=await this.read(branchId);
    if(!head)return [];
    const min=head.createdFrom?.revision??0;
    const start=Math.max(min+1,head.state.revision-Math.min(64,Math.max(1,lookback))+1);
    const candidates=[];
    for(let revision=head.state.revision-1;revision>=start;revision--){
      const raw=await this.#raw(keyRecord(branchId,revision));
      if(!raw?.event)throw Error('CORRUPT_HISTORY');
      const summary=String(raw.event.payload?.summary??'').toLowerCase();
      const score=words.filter(w=>summary.includes(w)).length;
      if(score)candidates.push({revision,score});
    }
    candidates.sort((a,b)=>b.score-a.score||b.revision-a.revision);
    const rows=[];
    for(const hit of candidates.slice(0,max)){
      const doc=await this.readRevision(branchId,hit.revision);
      const event=doc.event;
      if(!event||event.branchId!==branchId)throw Error('CORRUPT_HISTORY');
      rows.push({revision:hit.revision,tick:event.turnIndex,kind:event.kind,summary:event.payload.summary});
    }
    return rows;
  }
  /** Read-only branch-local evidence. Scan at most 64 revisions; verify selected
   * records and bind to the head before returning. No model text or raw payloads.
   * @param {string} branchId @param {{query?:string,expectedHeadHash?:string,limit?:number,lookback?:number}} options */
  async narrativeTimeline(branchId='branch-main',{query='',expectedHeadHash,limit=8,lookback=64}={}){
    if(typeof query!=='string'||query.length>256||!Number.isSafeInteger(limit)||limit<1||limit>12||!Number.isSafeInteger(lookback)||lookback<1||lookback>64)throw Error('MEMORY_QUERY_INVALID');
    const head=await this.read(branchId);if(!head)return [];
    if(expectedHeadHash!==undefined&&head.stateHash!==expectedHeadHash)throw Error('MEMORY_STALE_HEAD');
    const ignored=new Set(['remember','recall','previous','earlier','history','before','past','what','about','the','and','with','from','ingat','dulu','sebelum','riwayat','tadi','pernah','sejarah','saya','aku','yang','dan','apa','tentang']);
    const tokens=/** @param {string} text */text=>[...new Set(text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]{2,}/gu)||[])];
    const words=tokens(query).filter(w=>!ignored.has(w));
    const start=Math.max((head.createdFrom?.revision??0)+1,head.state.revision-lookback+1);
    const hits=[];
    for(let r=head.state.revision;r>=start;r--){
      const raw=await this.#raw(keyRecord(branchId,r));if(!raw?.event)throw Error('CORRUPT_HISTORY');
      const terms=tokens(raw.event.kind.replace(/_/g,' ')+' '+raw.event.payload.summary);
      const score=words.filter(w=>terms.includes(w)).length;
      if(!words.length||score)hits.push({r,score});
      if(!words.length&&hits.length===limit)break;
    }
    hits.sort((a,b)=>b.score-a.score||b.r-a.r);
    const rows=[];
    for(const {r} of hits.slice(0,limit)){
      const doc=await this.readRevision(branchId,r),event=doc.event;
      if(!event||event.branchId!==branchId)throw Error('CORRUPT_HISTORY');
      rows.push({branchId,revision:r,tick:event.turnIndex,kind:event.kind,summary:event.payload.summary,creatorEdit:isV4Action(event.kind),eventHash:event.eventHash});
    }
    if((await this.read(branchId))?.stateHash!==head.stateHash)throw Error('MEMORY_STALE_HEAD');
    return rows;
  }
  /** Opt-in, crash-safe migration of existing full-snapshot histories.
   * The authoritative branch head, command indexes and logical hashes stay unchanged.
   * Interrupted migration leaves a valid mixed v1/v2 physical history. */
  async compactHistory(branchId='branch-main'){return this.locked(async()=>{
    const current=await this.#walk(branchId); // verify ALL history before altering bytes
    const from=current.createdFrom?.revision??0;
    let optimized=0,alreadyCompact=0,checkpoints=0;
    for(let revision=from;revision<=current.state.revision;revision++){
      const key=keyRecord(branchId,revision),raw=await this.#raw(key);
      if(!raw)throw Error('MISSING_COMMIT');
      if(isDelta(raw)){alreadyCompact++;continue;}
      if(!raw.event||revision%CHECKPOINT_INTERVAL===0){checkpoints++;continue;}
      const physical=await encode(raw);
      const expected=await hashObject(physical);
      await this.storage.set(key,physical);
      if(await hashObject(await this.storage.get(key))!==expected)throw Error('WRITE_VERIFICATION_FAILED');
      optimized++;
    }
    const final=await this.read(branchId);
    if(!final||final.stateHash!==current.stateHash||final.state.revision!==current.state.revision)throw Error('COMPACTION_DRIFT');
    return {ok:true,branchId,revision:final.state.revision,optimized,alreadyCompact,checkpoints,stateHash:final.stateHash};
  });}
  /** v2 exports persisted deltas; pass {format:'v1'} for legacy full snapshots. */
  async exportBundle(branchId='branch-main',{format='v2'}={}){
    if(format!=='v1'&&format!=='v2')throw Error('INVALID_EXPORT_FORMAT');
    /** @type {unknown[]} */ const commits=[];
    const bundle={format:format==='v2'?FORMAT_V2:FORMAT_V1,namespace:NS,branchId,commits};
    const budget=assertSaveResources({bundle,checksum:'0'.repeat(64)});
    await this.#walk(branchId,async(raw,logical)=>{
      if(commits.length>=MAX_SAVE_COMMITS)throw Error('SAVE_COMMIT_LIMIT');
      const row=format==='v2'?raw:logical,measure=assertSaveResources(row);
      budget.nodes+=measure.nodes;budget.bytes+=measure.bytes+(commits.length?1:0);
      if(budget.nodes>MAX_SAVE_NODES||budget.bytes>MAX_SAVE_BYTES)throw Error('SAVE_RESOURCE_LIMIT');
      commits.push(row);
    });
    // Check exact envelope depth as well as the incremental byte/node budget.
    assertSaveResources({bundle,checksum:'0'.repeat(64)});
    return {bundle,checksum:await hashObject(bundle)};
  }
  /** @param {unknown} wrapper */
  async importBundle(wrapper,{overwrite=false}={}){const captured=snapshotBundle(wrapper);return this.locked(async()=>{
    const bundle=captured.bundle;
    if(captured.checksum!==await hashObject(bundle))throw Error('INVALID_BUNDLE');
    const {branchId,commits}=bundle;
    safeId(branchId);
    if(!Array.isArray(commits)||commits.length<1||commits.length>MAX_SAVE_COMMITS)throw Error('INVALID_BUNDLE');
    if(await this.storage.get(keyHead(branchId)))throw Error('BRANCH_EXISTS');
    const base=parsePhysicalRecord(commits[0]);
    if(isDelta(base))throw Error('INVALID_BUNDLE');
    let logical=await validateFull(base,branchId,base.state.revision);
    if(logical.event!==null||logical.state.revision!==(logical.createdFrom?.revision??0))throw Error('INVALID_BUNDLE');
    // Do not accept malformed state merely because a standalone fork has no deltas.
    await replay(logical.state,[]);
    assertRecordMetadata(logical);
    const originHash=await hashObject(logical.createdFrom);
    /** @type {Map<string,number>} */ const commandIds=new Map();
    // Stage only physical records and small index metadata. Retaining each
    // reconstructed full state defeats the compact wire format on long imports.
    /** @type {{revision:number,physical:unknown,physicalHash:string,indexKey:string|null,index:import('./storage-contracts.js').CommandIndex|null}[]} */
    const staged=[];
    /** @param {unknown} physical @param {typeof logical} row */
    async function stage(physical,row){
      const revision=row.state.revision;
      const index=row.command?{revision,fingerprint:row.command.fingerprint,recordHash:await hashObject(row)}:null;
      staged.push({revision,physical,physicalHash:await hashObject(physical),indexKey:row.command?keyIndex(branchId,row.command.id):null,index});
    }
    await stage(base,logical);
    for(let i=1;i<commits.length;i++){
      const raw=parsePhysicalRecord(commits[i]),nextRevision=logical.state.revision+1;
      if(!raw?.event||raw.event.sequence!==nextRevision||raw.event.branchId!==branchId)throw Error('INVALID_BUNDLE');
      const parent=logical;
      if(isDelta(raw))assertDeltaLink(raw,parent);
      const newState=await replay(logical.state,[raw.event]);
      let physical;
      if(isDelta(raw)){
        logical=await decodeDelta(raw,logical,newState);
        physical=raw;
      }else{
        if(raw.stateHash!==await hashObject(newState))throw Error('REPLAY_DRIFT');
        await validateFull(raw,branchId,nextRevision);
        // validateFull independently hashes raw.state; the digest above binds it to replay.
        logical=raw;
        physical=bundle.format===FORMAT_V2?raw:await encode(raw);
      }
      assertRecordMetadata(logical);
      await verifyLegacyCommand(parent,logical);
      if(await hashObject(logical.createdFrom)!==originHash)throw Error('CORRUPT_RECORD_METADATA');
      if(!logical.command)throw Error('CORRUPT_RECORD_METADATA');
      if(commandIds.has(logical.command.id))throw Error('DUPLICATE_HISTORY_COMMAND');
      commandIds.set(logical.command.id,logical.state.revision);
      await stage(physical,logical);
    }
    // No storage mutations above; reject corrupt/incomplete input atomically.
    if(this.storage.setMany){
      /** @type {import('./storage-contracts.js').StorageWrite[]} */ const entries=[];
      for(const row of staged){
        entries.push({key:keyRecord(branchId,row.revision),value:row.physical});
        if(row.indexKey&&row.index)entries.push({key:row.indexKey,value:row.index});
      }
      entries.push({key:keyHead(branchId),value:{revision:logical.state.revision,recordHash:await hashObject(logical)}});
      await this.#writeBatch(entries,[{key:keyHead(branchId),value:null}]);
      this.#rememberIdentities(logical,commandIds);return this.read(branchId);
    }
    // The final record and index are published by #publish below. Do not
    // stage them twice on non-batch adapters (notably native chat storage).
    for(const row of staged.slice(0,-1)){
      const key=keyRecord(branchId,row.revision);
      await this.storage.set(key,row.physical);
      if(await hashObject(await this.storage.get(key))!==row.physicalHash)throw Error('WRITE_VERIFICATION_FAILED');
      if(row.indexKey&&row.index)await this.#writePreparedIndex(row.indexKey,row.index);
    }
    await this.#publish(logical);this.#rememberIdentities(logical,commandIds);return this.read(branchId);
  });}
}
export {NS};
