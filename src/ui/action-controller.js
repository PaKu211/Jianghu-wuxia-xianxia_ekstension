/** UI transaction orchestration; kernel and repository remain authoritative.
 * No DOM access, no model invocation, no eager import of the GM engine. */
import {canonical} from '../core/crypto.js';
/** @typedef {import('../core/event-contracts.js').GameCommand} GameCommand */
/** @typedef {Pick<import('../core/event-contracts.js').CampaignStateCore,'campaignId'|'branchId'|'revision'>} CommandState */
/** @typedef {import('../core/repository.js').CampaignRepository} Repository */
/** @typedef {import('../ai/gm-contracts.js').GMStage & {ok:true}} ApprovedStage */
/** @typedef {import('../ai/host-turn.js').TurnAnchor} TurnAnchor */
/** @typedef {import('../ai/chat-reconcile.js').ChatBranchReconciler} Manager */
/** @typedef {import('../ui/session.js').CurrentHost} Host */
/** @typedef {import('../ai/reconcile-contracts.js').ChatCheckpoint} Checkpoint */
/** @typedef {{repo:Repository,epoch:number,chatId:string,anchor:TurnAnchor|null,input:string,staged:ApprovedStage}} ApprovedReview */
/** @param {unknown} e */
export const errorMessage=e=>e instanceof Error?e.message:String(e);
/** Capture the exact request before asynchronous reconciliation. Reject a
 * retired session before dispatch; do not try to cancel an in-flight write.
 * @param {{repo:Repository,state:CommandState,kind:string,payload:Record<string,unknown>,actorId:string,commandId:string,isCurrent:()=>boolean,reconcile:()=>Promise<boolean>}} task */
export async function dispatchManual(task){
  const {repo,state,kind,payload,actorId,commandId,isCurrent,reconcile}=task;
  if(!isCurrent())return null;
  /** @type {GameCommand} */
  const command={commandId,campaignId:state.campaignId,branchId:state.branchId,actorId,expectedRevision:state.revision,kind,payload:JSON.parse(canonical(payload)),origin:'manual-ui'};
  if(!await reconcile()||!isCurrent())return null;
  const result=await repo.dispatch(command);
  if(!isCurrent())return null;
  if(!result.ok)return {ok:/** @type {const} */(false),code:result.code};
  const saved=await repo.read(command.branchId);
  if(!isCurrent())return null;
  if(!saved)throw Error('CAMPAIGN_NOT_FOUND');
  return {ok:/** @type {const} */(true),result,saved};
}
/** @param {{review:ApprovedReview,manager:Manager,host:Host,getHost:()=>Promise<Host>,isCurrent:()=>boolean,isApproved:()=>boolean,isBusy:()=>boolean,reconcile:()=>Promise<boolean>,loadGM:()=>Promise<typeof import('../ai/gm-orchestrator.js')>,sameScope:(a:Host,b:Host)=>boolean,requireTurn:(host:Host,anchor:TurnAnchor)=>Promise<unknown>,captureCheckpoint:(host:Host)=>Promise<Checkpoint>}} task */
export async function commitReviewed(task){
  const {review,manager,host,getHost,isCurrent,isApproved,isBusy,reconcile,loadGM,sameScope,requireTurn,captureCheckpoint}=task;
  const repo=review.repo,anchor=review.anchor?{...review.anchor}:null;
  /** @type {ApprovedStage} */ const staged=JSON.parse(canonical(review.staged));
  const check=()=>{if(!isCurrent())throw Error('GM_CHAT_CHANGED');if(!isApproved()||isBusy())throw Error('GM_STALE_PROPOSAL');};
  const getFreshHost=async()=>{const value=await getHost();check();if(!sameScope(host,value))throw Error('GM_CHAT_CHANGED');return value;};
  check();const {approveGMProposal,buildNarratorHandoff}=await loadGM();check();
  const freshHost=await getFreshHost();
  if(anchor){await requireTurn(freshHost,anchor);check();}
  if(!await reconcile())throw Error('GM_CHAT_TIMELINE_NOT_SAFE');check();
  const checkpoint=anchor?await captureCheckpoint(freshHost):null;check();
  if(anchor){await requireTurn(await getFreshHost(),anchor);check();await manager.assertUnconsumedTurn(anchor);check();}
  if(checkpoint){await manager.stageGMCommitBinding({checkpoint,staged,anchor});check();}
  if(anchor){await requireTurn(await getFreshHost(),anchor);check();}
  // The GM verifier performs asynchronous dry-run work. Recheck UI approval
  // at its actual dispatch boundary as well, before handing off to storage.
  const result=await approveGMProposal({read:branch=>repo.read(branch),dispatch:command=>{check();return repo.dispatch(command);}},staged);
  if(!isCurrent())return null;
  const saved=await repo.read(staged.command.branchId);
  if(!isCurrent())return null;
  if(!saved)throw Error('GM_CAMPAIGN_MISSING');
  if(!saved.event||saved.stateHash!==staged.review.expectedNextHash)throw Error('GM_COMMITTED_HEAD_CHANGED');
  // Keep all handoff data local until proof binding and scope checks finish.
  let handoff=buildNarratorHandoff(saved.state,saved.event),warning='';
  if(checkpoint){try{await manager.bindGMCommit({record:saved,checkpoint});}catch(e){handoff='';warning=` The action committed, but proof binding failed (${errorMessage(e)}). Narrator handoff blocked until chat reconciliation recovers. Export and inspect the save.`;}}
  if(!isCurrent())return null;
  return {result,saved,handoff,warning};
}
