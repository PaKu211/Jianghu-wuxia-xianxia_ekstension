/**
 * Non-destructive chat reconciliation for already committed GM actions.
 *
 * IMPORTANT: only a proven change to a previously observed message can rewind
 * an active branch. Appends are normal; insufficient history is UNKNOWN and
 * never authorizes a rollback. Older history is kept as immutable branches.
 * No chat prose is persisted: checkpoints store per-message SHA-256 digests.
 *
 * The monitor does not assume that every host emits swipe/edit events. The
 * public extension also runs reconciliation on opening, focus and explicit sync.
 */
import {hashObject,safeId,canonical,clone} from '../core/crypto.js';
import {isDigest} from '../core/storage-contracts.js';
import {SerialQueue} from '../core/serial-queue.js';

import {validMessages,validPage,assertProof,readPointer,readPending} from './reconcile-contracts.js';
/** @typedef {import('./reconcile-contracts.js').ReconcileHost} ReconcileHost */
/** @typedef {import('./reconcile-contracts.js').ChatCheckpoint} ChatCheckpoint */
/** @typedef {import('./reconcile-contracts.js').ChatPointer} ChatPointer */
/** @typedef {import('./reconcile-contracts.js').HistoryCache} HistoryCache */
/** @typedef {import('./reconcile-contracts.js').HistoryPage} HistoryPage */
/** @typedef {import('./reconcile-contracts.js').ChatWindow} ChatWindow */
/** @typedef {import('./reconcile-contracts.js').Comparison} Comparison */
/** @typedef {import('./reconcile-contracts.js').HostMessage} HostMessage */
/** @typedef {Pick<import('./host-turn.js').TurnAnchor,'chatId'|'userIndex'|'userDigest'>} TurnAnchor */
/** @typedef {import('./gm-contracts.js').GMStage} GMStage */

export const CHAT_CHECKPOINT_LIMIT=24;
export const CHAT_COMPARE_LIMIT=128;
export const CHAT_MAX_HISTORY_PAGES=40; // Bound backend IO (max ~5120 scanned messages).
const POINTER_KEY='chat-reconcile/v1';
const PENDING_KEY='chat-reconcile/pending/v1';
const MAX_BINDINGS=48;
/** @type {WeakMap<import('./reconcile-contracts.js').ReconcileStorage,SerialQueue>} */
const storageQueues=new WeakMap();
/** @param {HostMessage|null|undefined} m */
const isUser=m=>m?.is_user===true||m?.role==='user';
/** @param {HostMessage} m */
function normalize(m){
  if(!m||typeof m!=='object'||Array.isArray(m))throw new Error('CHAT_HISTORY_INCOMPLETE');
  return {role:isUser(m)?'user':m?.role||'assistant',
    mes:typeof m.mes==='string'?m.mes:typeof m.content==='string'?m.content:'',
    send_date:String(m.send_date??''),swipe_id:String(m.swipe_id??''),name:String(m.name??'')};
}
/** @param {unknown} cp @returns {asserts cp is ChatCheckpoint} */
function assertCheckpoint(cp){assertProof(cp,CHAT_CHECKPOINT_LIMIT);}
/** @param {ReconcileHost} host @param {number} limit @returns {Promise<{start:number,messages:HostMessage[]}>} */
async function windowFor(host,limit){
  if(!host?.chatId)throw new Error('CHAT_ID_UNAVAILABLE');
  if(host.kind==='tauritavern' && typeof host.storage?.handle?.history?.tail==='function'){
    const page=await host.storage.handle.history.tail({limit});
    if(!validPage(page,limit))throw new Error('CHAT_HISTORY_UNAVAILABLE');
    return {start:page.startIndex,messages:page.messages.map(normalize)};
  }
  if(host?.kind==='tauritavern'&&host.historyReady===false)throw new Error('CHAT_HISTORY_UNAVAILABLE');
  const arr=host?.context?.chat;
  if(!Array.isArray(arr))throw new Error('CHAT_HISTORY_UNAVAILABLE');
  const start=Math.max(0,arr.length-limit);
  const messages=arr.slice(start);
  if(!validMessages(messages,limit))throw new Error('CHAT_HISTORY_INCOMPLETE');
  return {start,messages:messages.map(normalize)};
}
/** Locate a checkpoint by absolute index using TauriTavern's documented
 * history.before(page, {limit}) cursor. Do not assume the 128-message tail
 * contains a historic GM turn. Fail closed when cursor paging is unavailable,
 * discontinuous, or exceeds a hard IO budget. Not a full-history JS scan.
 */
/** @param {ReconcileHost} host @param {number} start @param {number} end @param {HistoryCache|null} cache @returns {Promise<ChatWindow|{status:'unverifiable'|'changed',reason:string}>} */
async function indexedWindow(host,start,end,cache=null){
  const history=host.storage?.handle?.history;
  if(typeof history?.tail!=='function')throw Error('CHAT_HISTORY_UNAVAILABLE');
  // A cache belongs to exactly one reconciliation pass, not to the next turn.
  // All protected checkpoints reuse backend pages rather than repeating 5K IPC
  // reads for each of up to 48 bound GM commands.
  /** @type {HistoryCache} */ const session=cache??{pages:[]};
  if(session.pages.length===0){
    const page=await history.tail({limit:CHAT_COMPARE_LIMIT});
    if(!validPage(page,CHAT_COMPARE_LIMIT))throw Error('CHAT_HISTORY_UNAVAILABLE');
    session.pages.push(page);
  }
  const newest=session.pages[0];
  const newestEnd=newest.startIndex+newest.messages.length;
  while(session.pages[session.pages.length-1].startIndex>start){
    if(session.pages.length>=CHAT_MAX_HISTORY_PAGES)return {status:'unverifiable',reason:'CHAT_HISTORY_SCAN_LIMIT'};
    if(typeof history.before!=='function')return {status:'unverifiable',reason:'CHAT_HISTORY_PAGE_UNAVAILABLE'};
    const previous=session.pages[session.pages.length-1];
    const earlier=await history.before(previous,{limit:CHAT_COMPARE_LIMIT});
    if(!validPage(earlier,CHAT_COMPARE_LIMIT)||earlier.messages.length===0||earlier.startIndex+earlier.messages.length!==previous.startIndex)return {status:'unverifiable',reason:'CHAT_HISTORY_PAGE_INCONSISTENT'};
    session.pages.push(earlier);
  }
  if(start>=newestEnd||end>newestEnd)return {status:'changed',reason:'CHAT_MESSAGES_DELETED'};
  /** @type {Map<number,HostMessage>} */ const collected=new Map();
  for(const page of session.pages){
    const last=page.startIndex+page.messages.length;
    for(let index=Math.max(start,page.startIndex);index<Math.min(end+1,last);index++){
      collected.set(index,page.messages[index-page.startIndex]);
    }
  }
  return {start,messages:Array.from({length:Math.min(end+1,newestEnd)-start},(_,i)=>collected.get(start+i))};
}
/** Checkpoint a bounded recent chat window; no plaintext copied into storage. */
/** @param {ReconcileHost} host @returns {Promise<ChatCheckpoint>} */
export async function captureChatCheckpoint(host){
  const chatId=host.chatId;
  const w=await windowFor(host,CHAT_CHECKPOINT_LIMIT);
  if(!w.messages.length)throw new Error('CHAT_HISTORY_EMPTY');
  const digests=await Promise.all(w.messages.map(m=>hashObject(normalize(m))));
  if(host.chatId!==chatId)throw Error('CHAT_SCOPE_MISMATCH');
  /** @type {ChatCheckpoint} */ const proof={version:1,chatId:String(chatId),start:w.start,digests,replySealed:false};
  assertCheckpoint(proof);
  return proof;
}
/** The caller may append assistant reply after GM approval: we can seal the
 * first appended assistant message when seen, to detect later swipes of it.
 * If no check was made before the swipe, we cannot know its prior contents. */
/** @param {ReconcileHost} host @param {ChatCheckpoint} proof @param {{sealReply?:boolean,historyCache?:HistoryCache|null}} [options] @returns {Promise<Comparison>} */
export async function compareChatCheckpoint(host,proof,{sealReply=false,historyCache=null}={}){
  assertCheckpoint(proof);
  proof=clone(proof);
  if(String(host?.chatId)!==proof.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED'};
  const end=proof.start+proof.digests.length;
  // SillyTavern exposes the full chat array: read only the protected positions,
  // even after a very long conversation. TauriTavern's bounded backend history
  // is handled separately and may legitimately become unverifiable.
  /** @type {ChatWindow} */ let w;
  if(host.kind==='sillytavern'&&Array.isArray(host?.context?.chat)){
    const slice=host.context.chat.slice(proof.start,Math.min(host.context.chat.length,end+1));
    if(!validMessages(slice,CHAT_CHECKPOINT_LIMIT+2))return {status:'unverifiable',reason:'MESSAGE_NOT_AVAILABLE'};
    w={start:proof.start,messages:slice};
  }else if(host.kind==='tauritavern'){
    try{const page=await indexedWindow(host,proof.start,end,historyCache);if(String(host.chatId)!==proof.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED'};if('status' in page)return page;w=page;}catch{return {status:'unverifiable',reason:'CHAT_HISTORY_UNAVAILABLE'};}
  }else w=await windowFor(host,CHAT_COMPARE_LIMIT);
  if(String(host.chatId)!==proof.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED'};
  if(w.start>proof.start)return {status:'unverifiable',reason:'CHECKPOINT_OUT_OF_WINDOW'};
  if(w.start+w.messages.length<end)return {status:'changed',reason:'CHAT_MESSAGES_DELETED'};
  // Snapshot the exact bounded messages before any asynchronous digest. Do not
  // retain chat prose in storage or scan an entire SillyTavern transcript.
  const protectedRows=w.messages.slice(proof.start-w.start,end-w.start);
  if(!validMessages(protectedRows,CHAT_CHECKPOINT_LIMIT+1))return {status:'unverifiable',reason:'MESSAGE_NOT_AVAILABLE'};
  const normalized=protectedRows.map(normalize);
  const reply=sealReply&&!proof.replySealed&&proof.digests.length<=CHAT_CHECKPOINT_LIMIT?w.messages[end-w.start]:undefined;
  const replyNorm=reply?normalize(reply):null;
  for(let i=0;i<proof.digests.length;i++){
    const digest=await hashObject(normalized[i]);
    if(String(host.chatId)!==proof.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED'};
    if(digest!==proof.digests[i])return {status:'changed',reason:'CHAT_MESSAGE_REVISED',index:proof.start+i};
  }
  /** @type {ChatCheckpoint|null} */ let extended=null;
  if(replyNorm?.role==='assistant'){
    const digest=await hashObject(replyNorm);
    if(String(host.chatId)!==proof.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED'};
    extended={...proof,replySealed:true,digests:[...proof.digests,digest]};
    assertCheckpoint(extended);
  }
  return {status:'intact',reason:'CHECKPOINT_MATCH',extended};
}
/** Manages the small per-chat active branch pointer and bound GM turns.
 * Commit history belongs to CampaignRepository. A rollback is a fork at the
 * revision BEFORE the first diverged GM action; old branches remain readable.
 * @template {import('./reconcile-contracts.js').BindingRecord} [R=import('./reconcile-contracts.js').BindingRecord] */
export class ChatBranchReconciler{
  /** @param {import('./reconcile-contracts.js').ReconcileRepository<R>} repo @param {import('./reconcile-contracts.js').ReconcileStorage} storage @param {string} chatId @param {{makeBranchId?:()=>string}} [options] */
  constructor(repo,storage,chatId,{makeBranchId}={}){
    if(!repo||!storage||!chatId)throw Error('CHAT_MANAGER_NOT_READY');
    this.repo=repo;this.storage=storage;this.chatId=String(chatId);
    this.makeBranchId=makeBranchId??(()=>`branch-rb-${globalThis.crypto.randomUUID().replaceAll('-','').slice(0,24)}`);
    // Managers recreated on the same adapter must not race pointer or pending writes.
    const queue=storageQueues.get(storage)??new SerialQueue();storageQueues.set(storage,queue);this.queue=queue;
  }
  /** @template T @param {()=>T|PromiseLike<T>} task */
  locked(task){return this.queue.run(task);}
  /** @returns {Promise<ChatPointer>} */
  async #readPointer(){
    const pointer=await this.storage.get(POINTER_KEY);
    if(pointer===null)return {version:1,chatId:this.chatId,branchId:'branch-main',bindings:[],archived:[]};
    return clone(readPointer(pointer,this.chatId,MAX_BINDINGS,CHAT_CHECKPOINT_LIMIT));
  }
  async activeBranch(){return (await this.#readPointer()).branchId;}
  async readActive(){return this.repo.read(await this.activeBranch());}
  // A committed source user message cannot be processed again merely because
  // a narrator reply was appended. Existing digests suffice; no save migration.
  /** @param {ChatPointer} pointer @param {TurnAnchor} anchor */
  #assertUnused(pointer,anchor){
    if(!anchor||anchor.chatId!==this.chatId||!Number.isSafeInteger(anchor.userIndex)||anchor.userIndex<0||!/^[a-f0-9]{64}$/.test(anchor.userDigest??''))throw Error('GM_INVALID_TURN_ANCHOR');
    if(pointer.bindings.some(b=>b.checkpoint.digests[anchor.userIndex-b.checkpoint.start]===anchor.userDigest))throw Error('GM_TURN_ALREADY_COMMITTED');
  }
  /** @param {TurnAnchor} anchor */
  async assertUnconsumedTurn(anchor){anchor={chatId:anchor?.chatId,userIndex:anchor?.userIndex,userDigest:anchor?.userDigest};this.#assertUnused(await this.#readPointer(),anchor);}
  /** Write-ahead intent closes the crash window between game commit and chat
   * proof binding. A pending entry is not authoritative: recovery verifies the
   * exact immutable command and preceding state before establishing a link. */
  /** @param {{checkpoint:ChatCheckpoint,staged:GMStage,anchor?:TurnAnchor|null}} input */
  async stageGMCommitBinding({checkpoint,staged,anchor=null}){
    assertCheckpoint(checkpoint);checkpoint=clone(checkpoint);
    const cmd=staged?.command?{...staged.command}:null;
    const expectedNextHash=staged?.ok?staged.review?.expectedNextHash:undefined;
    const stageOk=staged?.ok,baseStateHash=staged?.stateHash;
    if(anchor)anchor={chatId:anchor.chatId,userIndex:anchor.userIndex,userDigest:anchor.userDigest};
    return this.locked(async()=>{
    assertCheckpoint(checkpoint);
    if(checkpoint.chatId!==this.chatId)throw Error('CHAT_SCOPE_MISMATCH');
    const pointer=await this.#readPointer();
    if(anchor){this.#assertUnused(pointer,anchor);if(checkpoint.digests[anchor.userIndex-checkpoint.start]!==anchor.userDigest)throw Error('GM_INVALID_TURN_ANCHOR');}
    if(!stageOk||!cmd||cmd.origin!=='gm-reviewed'||cmd.branchId!==pointer.branchId||
      !Number.isSafeInteger(cmd.expectedRevision)||cmd.expectedRevision<0||
      typeof cmd.commandId!=='string'||!isDigest(baseStateHash)||!isDigest(expectedNextHash))throw Error('GM_BINDING_INVALID_STAGE');
    if((await this.storage.get(PENDING_KEY))!==null)throw Error('GM_BINDING_PENDING_RECOVERY');
    if(pointer.bindings.length>=MAX_BINDINGS)throw Error('CHAT_BINDINGS_LIMIT');
    if(!Number.isSafeInteger(cmd.expectedRevision+1))throw Error('GM_BINDING_INVALID_STAGE');
    const base=await this.repo.read(pointer.branchId);
    if(!base||base.state.revision!==cmd.expectedRevision||base.stateHash!==baseStateHash)
      throw Error('GM_BINDING_STALE');
    const pending={version:1,chatId:this.chatId,branchId:pointer.branchId,
      revision:cmd.expectedRevision+1,commandId:cmd.commandId,
      baseStateHash,expectedNextHash,checkpoint};
    await this.storage.set(PENDING_KEY,pending);
    return {ok:true,revision:pending.revision};
  });}
  /** @param {ReconcileHost} host @param {ChatPointer} pointer */
  async #recoverPending(host,pointer){
    const raw=await this.storage.get(PENDING_KEY);
    if(host.chatId!==this.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED'};
    if(raw===null)return {status:'none'};
    /** @type {import('./reconcile-contracts.js').PendingBinding} */ const pending=clone(readPending(raw,this.chatId,CHAT_CHECKPOINT_LIMIT));
    if(pending.branchId!==pointer.branchId)throw Error('GM_BINDING_BRANCH_DIVERGED');
    const head=await this.repo.read(pointer.branchId);
    if(!head)throw Error('GM_BINDING_BRANCH_MISSING');
    if(head.state.revision<pending.revision){
      // A write-ahead marker with no matching commit has no mechanical effect.
      if(host.chatId!==this.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED'};
      await this.storage.del(PENDING_KEY);
      return {status:'aborted'};
    }
    const committed=await this.repo.readRevision(pointer.branchId,pending.revision);
    const before=await this.repo.readRevision(pointer.branchId,pending.revision-1);
    if(before.stateHash!==pending.baseStateHash||committed.command?.id!==pending.commandId||
      committed.event?.payload?.origin!=='gm-reviewed'||(pending.expectedNextHash!==undefined&&committed.stateHash!==pending.expectedNextHash))throw Error('GM_BINDING_COMMIT_CONFLICT');
    const existing=pointer.bindings.find(b=>b.revision===pending.revision);
    if(existing){
      if(existing.sourceBranchId!==pending.branchId||canonical(existing.checkpoint)!==canonical(pending.checkpoint))throw Error('GM_BINDING_PENDING_CONFLICT');
      if(host.chatId!==this.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED'};
      await this.storage.del(PENDING_KEY);
      return {status:'already-bound'};
    }
    const checked=await compareChatCheckpoint(host,pending.checkpoint);
    if(checked.status==='unverifiable')return {status:'unverifiable',reason:checked.reason};
    if(pointer.bindings.length>=MAX_BINDINGS||(pointer.bindings.at(-1)?.revision??0)>=pending.revision)
      throw Error('CHAT_BINDING_OUT_OF_ORDER');
    if(host.chatId!==this.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED'};
    pointer.bindings.push({sourceBranchId:pointer.branchId,revision:pending.revision,checkpoint:pending.checkpoint});
    await this.storage.set(POINTER_KEY,pointer);
    await this.storage.del(PENDING_KEY);
    return {status:'recovered'};
  }
  /** @param {{record:import('./reconcile-contracts.js').BindingRecord,checkpoint:ChatCheckpoint}} input */
  async bindGMCommit({record,checkpoint}){
    assertCheckpoint(checkpoint);checkpoint=clone(checkpoint);
    // Only the small binding projection is needed; no copy of the whole campaign.
    const requested={branchId:record?.state?.branchId,revision:record?.state?.revision,stateHash:record?.stateHash,origin:record?.event?.payload?.origin,commandId:record?.command?.id};
    return this.locked(async()=>{
    assertCheckpoint(checkpoint);
    if(checkpoint.chatId!==this.chatId)throw Error('CHAT_SCOPE_MISMATCH');
    const pointer=await this.#readPointer();
    if(requested.branchId!==pointer.branchId||requested.origin!=='gm-reviewed'||!Number.isSafeInteger(requested.revision)||requested.revision<1)throw Error('GM_COMMIT_NOT_BINDABLE');
    const current=await this.repo.read(pointer.branchId);
    if(!current||requested.stateHash!==current.stateHash||requested.revision!==current.state.revision)throw Error('GM_BINDING_STALE');
    if(current.event?.payload?.origin!=='gm-reviewed'||current.command?.id!==requested.commandId)throw Error('GM_COMMIT_NOT_BINDABLE');
    if(pointer.bindings.length>=MAX_BINDINGS)throw Error('CHAT_BINDINGS_LIMIT');
    if((pointer.bindings.at(-1)?.revision??0)>=current.state.revision)throw Error('CHAT_BINDING_OUT_OF_ORDER');
    const raw=await this.storage.get(PENDING_KEY);
    const pending=raw===null?null:readPending(raw,this.chatId,CHAT_CHECKPOINT_LIMIT);
    if(pending&&(canonical(pending.checkpoint)!==canonical(checkpoint)||pending.branchId!==pointer.branchId||pending.revision!==current.state.revision||
      pending.commandId!==current.command?.id||(pending.expectedNextHash!==undefined&&pending.expectedNextHash!==current.stateHash)))throw Error('GM_BINDING_PENDING_CONFLICT');
    pointer.bindings.push({sourceBranchId:pointer.branchId,revision:current.state.revision,checkpoint});
    await this.storage.set(POINTER_KEY,pointer);
    if(pending)await this.storage.del(PENDING_KEY);
    return {ok:true,branchId:pointer.branchId,revision:current.state.revision};
  });}
  /** Read-only preflight for prompt injection. Never mutates storage. */
  /** @param {ReconcileHost} host */
  async inspect(host){
    if(host.chatId!==this.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED'};
    const pointer=await this.#readPointer();
    /** @type {HistoryCache|null} */ const historyCache=host.kind==='tauritavern'?{pages:[]}:null;
    // Never leak state to an AI narrator while a crashed/unbound GM commit
    // may still require a mechanical rewind.
    if((await this.storage.get(PENDING_KEY))!==null)return {status:'unverifiable',reason:'GM_BINDING_PENDING'};
    for(const b of pointer.bindings){
      const res=await compareChatCheckpoint(host,b.checkpoint,{historyCache});
      if(res.status!=='intact')return {status:res.status,reason:res.reason,revision:b.revision};
    }
    if(host.chatId!==this.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED'};
    return {status:'intact',branchId:pointer.branchId};
  }
  /** @param {ReconcileHost} host */
  async reconcile(host){return this.locked(async()=>{
    if(host.chatId!==this.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED'};
    const pointer=await this.#readPointer();
    const recovery=await this.#recoverPending(host,pointer);
    if(recovery.status==='unverifiable')return {status:'unverifiable',reason:recovery.reason,branchId:pointer.branchId};
    let extended=false;
    /** @type {HistoryCache|null} */ const historyCache=host.kind==='tauritavern'?{pages:[]}:null;
    for(let i=0;i<pointer.bindings.length;i++){
      const b=pointer.bindings[i];
      const check=await compareChatCheckpoint(host,b.checkpoint,{sealReply:i===pointer.bindings.length-1,historyCache});
      if(check.status==='unverifiable')return {status:'unverifiable',reason:check.reason,branchId:pointer.branchId};
      if(check.status==='changed'){
        // Parent commit is immutable. Never rewrite/delete the original branch.
        const ancestor=await this.repo.read(pointer.branchId);
        if(!ancestor||ancestor.state.revision<b.revision)throw Error('CHAT_POINTER_HEAD_MISMATCH');
        if((pointer.archived??[]).length>=MAX_BINDINGS)throw Error('CHAT_ARCHIVE_LIMIT');
        const newBranchId=safeId(this.makeBranchId());
        if(newBranchId===pointer.branchId||await this.repo.read(newBranchId))throw Error('CHAT_REWIND_BRANCH_EXISTS');
        if(host.chatId!==this.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED',branchId:pointer.branchId};
        const fork=await this.repo.fork({fromBranchId:b.sourceBranchId,fromRevision:b.revision-1,newBranchId});
        const next={...pointer,branchId:newBranchId,bindings:pointer.bindings.slice(0,i),
          archived:[...(pointer.archived??[]),{branchId:pointer.branchId,revision:ancestor.state.revision}]};
        if(host.chatId!==this.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED',branchId:pointer.branchId};
        await this.storage.set(POINTER_KEY,next);
        return {status:'rewound',reason:check.reason,fromBranchId:pointer.branchId,branchId:newBranchId,
          restoredRevision:fork.state.revision,invalidatedRevision:b.revision};
      }
      if(check.extended){pointer.bindings[i]={...b,checkpoint:check.extended};extended=true;}
    }
    if(host.chatId!==this.chatId)return {status:'unverifiable',reason:'CHAT_CHANGED',branchId:pointer.branchId};
    if(extended)await this.storage.set(POINTER_KEY,pointer);
    return {status:'intact',branchId:pointer.branchId,replySealed:extended};
  });}
  /** Read-only list/export: users can recover the old chronology after a fork.
   * Export does not change current branch or overwrite any stored save. */
  async archivedBranches(){
    const pointer=await this.#readPointer();
    const items=[];
    for(const archived of pointer.archived??[]){
      const committed=await this.repo.read(archived.branchId);
      if(!committed||committed.state.revision<archived.revision)throw Error('CHAT_ARCHIVE_CORRUPT');
      items.push({...archived});
    }
    return items;
  }
  /** @param {string} branchId */
  async exportArchivedBranch(branchId){
    safeId(branchId);
    const branches=await this.archivedBranches();
    if(!branches.some(b=>b.branchId===branchId))throw Error('BRANCH_NOT_ARCHIVED');
    return this.repo.exportBundle(branchId);
  }
  /** Only for importing a verified campaign into an empty chat. */
  /** @param {string} branchId */
  async selectImportedBranch(branchId){return this.locked(async()=>{
    safeId(branchId);
    const pointer=await this.#readPointer();
    if(pointer.bindings.length||await this.repo.read(pointer.branchId))throw Error('CHAT_BRANCH_ALREADY_ACTIVE');
    if(!await this.repo.read(branchId))throw Error('IMPORTED_BRANCH_MISSING');
    await this.storage.set(POINTER_KEY,{version:1,chatId:this.chatId,branchId,bindings:[],archived:[]});
  });}
}
