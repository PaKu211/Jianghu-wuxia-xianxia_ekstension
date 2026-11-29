/** Bounded chat evidence. The wire format is deliberately unchanged. */
import {isRecord,isRevision,isDigest} from '../core/storage-contracts.js';
import {safeId} from '../core/crypto.js';
/** @typedef {import('./host-turn.js').HostMessage} HostMessage */
/** @typedef {{version:1,chatId:string,start:number,digests:string[],replySealed?:boolean}} ChatCheckpoint */
/** @typedef {{sourceBranchId:string,revision:number,checkpoint:ChatCheckpoint}} ChatBinding */
/** @typedef {{branchId:string,revision:number}} ArchiveEntry */
/** @typedef {{version:1,chatId:string,branchId:string,bindings:ChatBinding[],archived?:ArchiveEntry[]}} ChatPointer */
/** @typedef {{version:1,chatId:string,branchId:string,revision:number,commandId:string,baseStateHash:string,expectedNextHash?:string,checkpoint:ChatCheckpoint}} PendingBinding */
/** @typedef {{startIndex:number,messages:HostMessage[]}} HistoryPage */
/** @typedef {{pages:HistoryPage[]}} HistoryCache */
/** @typedef {{kind?:string,chatId?:string,identity?:unknown,historyReady?:boolean,context?:{chat?:unknown},storage?:{assertCurrent?:()=>unknown,handle?:{history?:{tail?:(options:{limit:number})=>Promise<unknown>,before?:(page:HistoryPage,options:{limit:number})=>Promise<unknown>}}}}} ReconcileHost */
/** @typedef {{status:'unverifiable',reason:string}|{status:'changed',reason:string,index?:number}|{status:'intact',reason:string,extended:ChatCheckpoint|null}} Comparison */
/** @typedef {{start:number,messages:(HostMessage|undefined)[]}} ChatWindow */
/** @typedef {{state:{branchId:string,revision:number},stateHash:string,command?:{id:string}|null,event?:{payload:{origin:string}}|null}} BindingRecord */
/** @template {BindingRecord} [R=BindingRecord] @typedef {{read:(branchId:string)=>Promise<R|null>,readRevision:(branchId:string,revision:number)=>Promise<R>,fork:(request:{fromBranchId:string,fromRevision:number,newBranchId:string})=>Promise<R>,exportBundle:(branchId:string)=>Promise<unknown>}} ReconcileRepository */
/** @typedef {Pick<import('../core/storage-contracts.js').StorageAdapter,'get'|'set'|'del'>} ReconcileStorage */
/** @param {unknown} value @param {number} limit @returns {value is HostMessage[]} */
export function validMessages(value,limit){
  if(!Array.isArray(value)||value.length>limit)return false;
  for(let i=0;i<value.length;i++)if(!Object.hasOwn(value,i)||!value[i]||typeof value[i]!=='object'||Array.isArray(value[i]))return false;
  return true;
}
/** @param {unknown} page @param {number} limit @returns {page is HistoryPage} */
export function validPage(page,limit){return isRecord(page)&&isRevision(page.startIndex)&&validMessages(page.messages,limit)&&(page.messages.length>0||page.startIndex===0)&&Number.isSafeInteger(page.startIndex+page.messages.length);}
/** @param {unknown} cp @param {number} limit @returns {asserts cp is ChatCheckpoint} */
export function assertProof(cp,limit){
  if(!isRecord(cp)||cp.version!==1||typeof cp.chatId!=='string'||cp.chatId.length>160||!isRevision(cp.start)||!Array.isArray(cp.digests)||cp.digests.length<1||cp.digests.length>limit+1||!Number.isSafeInteger(cp.start+cp.digests.length)||(cp.replySealed!==undefined&&typeof cp.replySealed!=='boolean'))throw Error('INVALID_CHAT_CHECKPOINT');
  for(let i=0;i<cp.digests.length;i++)if(!Object.hasOwn(cp.digests,i)||!isDigest(cp.digests[i]))throw Error('INVALID_CHAT_CHECKPOINT');
}
/** @param {unknown} raw @param {string} chatId @param {number} limit @param {number} checkpointLimit @returns {ChatPointer} */
export function readPointer(raw,chatId,limit,checkpointLimit){
  if(!isRecord(raw)||raw.version!==1||raw.chatId!==chatId||!Array.isArray(raw.bindings)||raw.bindings.length>limit)throw Error('INVALID_CHAT_POINTER');
  safeId(raw.branchId);
  if(raw.archived!==undefined){
    if(!Array.isArray(raw.archived)||raw.archived.length>limit)throw Error('INVALID_CHAT_ARCHIVE');
    const ids=new Set();
    for(const entry of raw.archived){if(!isRecord(entry)||!isRevision(entry.revision))throw Error('INVALID_CHAT_ARCHIVE');safeId(entry.branchId);if(entry.branchId===raw.branchId||ids.has(entry.branchId))throw Error('INVALID_CHAT_ARCHIVE');ids.add(entry.branchId);}
  }
  let last=0;
  for(const binding of raw.bindings){if(!isRecord(binding)||!isRevision(binding.revision)||binding.revision<=last)throw Error('INVALID_CHAT_BINDING');safeId(binding.sourceBranchId);assertProof(binding.checkpoint,checkpointLimit);if(binding.checkpoint.chatId!==chatId)throw Error('INVALID_CHAT_BINDING');last=binding.revision;}
  // All fields used by the manager have been validated. Preserve legacy optional fields.
  return /** @type {ChatPointer} */(/** @type {unknown} */(raw));
}
/** @param {unknown} raw @param {string} chatId @param {number} limit @returns {PendingBinding} */
export function readPending(raw,chatId,limit){
  if(!isRecord(raw)||raw.version!==1||raw.chatId!==chatId||typeof raw.branchId!=='string'||!isRevision(raw.revision)||raw.revision<1||typeof raw.commandId!=='string'||!/^[a-zA-Z0-9_-]{1,120}$/.test(raw.commandId)||!isDigest(raw.baseStateHash)||(raw.expectedNextHash!==undefined&&!isDigest(raw.expectedNextHash)))throw Error('INVALID_GM_BINDING_PENDING');
  assertProof(raw.checkpoint,limit);if(raw.checkpoint.chatId!==chatId)throw Error('INVALID_GM_BINDING_PENDING');
  return /** @type {PendingBinding} */(/** @type {unknown} */(raw));
}
