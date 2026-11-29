/** Physical journal envelope boundary. Shape checks are not semantic replay or
 * authentication. Feature ledgers are validated by the kernel, not this codec. */
import {isRecord,isDigest,isRevision} from './storage-contracts.js';
/** @typedef {import('./kernel.js').KernelState} JournalState */
/** @typedef {import('./event-contracts.js').GameEvent} GameEvent */
/** @typedef {import('./storage-contracts.js').StoredCommand} StoredCommand */
/** @typedef {import('./storage-contracts.js').BranchOrigin} BranchOrigin */
/** @typedef {{state:JournalState,stateHash:string,event:GameEvent|null,command:StoredCommand|null,createdFrom:BranchOrigin|null}} LogicalRecord */
/** @typedef {{codec:'jianghu-delta-v1',branchId:string,revision:number,stateHash:string,event:GameEvent,command:StoredCommand,createdFrom:BranchOrigin|null,rowHash:string}} DeltaRecord */
/** @typedef {LogicalRecord|DeltaRecord} PhysicalRecord */
/** @param {unknown} v */
function eventShape(v){return isRecord(v)&&typeof v.eventId==='string'&&typeof v.commandId==='string'&&typeof v.branchId==='string'&&typeof v.kind==='string'&&isRevision(v.sequence)&&isRevision(v.turnIndex)&&isDigest(v.eventHash)&&isDigest(v.beforeHash)&&(v.prevHash==='genesis'||isDigest(v.prevHash))&&isRecord(v.payload)&&typeof v.payload.summary==='string'&&typeof v.payload.origin==='string'&&Array.isArray(v.payload.changes);}
/** @param {unknown} v */
function commandShape(v){return isRecord(v)&&typeof v.id==='string'&&typeof v.fingerprint==='string'&&isRecord(v.receipt);}
/** @param {unknown} v */
function stateShape(v){return isRecord(v)&&v.schemaVersion===1&&typeof v.campaignId==='string'&&typeof v.branchId==='string'&&typeof v.rulesetId==='string'&&typeof v.rulesetVersion==='string'&&isDigest(v.rulesetHash)&&typeof v.seed==='string'&&isRevision(v.revision)&&isRevision(v.logicalTick)&&(v.eventHeadHash==='genesis'||isDigest(v.eventHeadHash))&&isRecord(v.actors)&&isRecord(v.wallets)&&isRecord(v.inventories);}
/** @param {unknown} v @returns {PhysicalRecord} */
export function parsePhysicalRecord(v){
  if(!isRecord(v))throw Error('CORRUPT_HISTORY');
  const delta=v.codec==='jianghu-delta-v1';
  const error=delta?'CORRUPT_DELTA':'CORRUPT_HISTORY';
  if(!isDigest(v.stateHash)||!(v.createdFrom===null||(isRecord(v.createdFrom)&&typeof v.createdFrom.branchId==='string'&&isRevision(v.createdFrom.revision))))throw Error(error);
  if(delta){
    if(typeof v.branchId!=='string'||!isRevision(v.revision)||!isDigest(v.rowHash)||!eventShape(v.event)||!commandShape(v.command))throw Error(error);
  }else{
    if(v.codec!==undefined||!stateShape(v.state))throw Error(error);
    if(v.event===null){if(v.command!==null)throw Error('CORRUPT_RECORD_METADATA');}
    else if(!eventShape(v.event)||(v.command!==null&&!commandShape(v.command)))throw Error(error);
  }
  // Shape only: callers verify hashes, metadata and replay at their existing
  // trust boundaries. Full feature-state and event semantics are kernel-owned.
  return /** @type {PhysicalRecord} */(/** @type {unknown} */(v));
}
/** @param {PhysicalRecord} row @returns {row is DeltaRecord} */
export function isDelta(row){return 'codec' in row&&row.codec==='jianghu-delta-v1';}
