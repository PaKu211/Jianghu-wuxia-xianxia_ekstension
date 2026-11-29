import {canonical,hashObject,sha256} from '../core/crypto.js';
import {apply,preview} from '../core/kernel.js';
import {cultivationLabel} from '../source-systems/cultivation.js';
import {isV2Action} from './reviewed-actions.js';
import {isV3Action} from './reviewed-actions-v3.js';
import {isV4Action,reviewedV4} from './reviewed-actions-v4.js';
import {promptDataText} from './prompt-data.js';
import {GMProposalError,requireGM as require_,isObj} from './gm-contracts.js';
import {isV1Action,parseGMJSON,textSanitize} from './gm-proposal.js';
export {GMProposalError};
export {parseGMJSON,parseExplicitPlayerAction,gmModelPrompt,adaptiveGMPlan,requestGMProposal} from './gm-proposal.js';
/** @typedef {import('./gm-contracts.js').GMState} GMState */
/** @typedef {import('./gm-contracts.js').GMStage} GMStage */
/** @typedef {import('./gm-contracts.js').GMRepository} GMRepository */
/** Stateless proposal stage: hash binds exact campaign state, revision & sourceRef.
 * No storage, no authority, no extra model request. Always confirms separately.
 */
/** @param {GMState} state @param {unknown} proposal @param {{sourceRef?:string}} options @returns {Promise<GMStage>} */
export async function stageGMProposal(state,proposal,{sourceRef='ui-proposal'}={}){
  require_(isObj(proposal)&&(proposal.version===undefined||proposal.version===1||proposal.version===2||proposal.version===3||proposal.version===4)&&(proposal.version===4?isV4Action(proposal.kind):proposal.version===3?isV3Action(proposal.kind):proposal.version===2?isV2Action(proposal.kind):isV1Action(proposal.kind))&&isObj(proposal.payload),'GM_INVALID_PROPOSAL');
  require_(typeof sourceRef==='string'&&/^[a-zA-Z0-9_:-]{1,120}$/.test(sourceRef),'GM_INVALID_SOURCE');
  // round-trip through the exact external proposal schema for the same whitelist
  const parsed=parseGMJSON(JSON.stringify({version:proposal.version===4?4:proposal.version===3?3:proposal.version===2?2:1,action:{kind:proposal.kind,payload:proposal.payload}}));
  // Capture before the first await so hash, slot and dry run refer to the same state.
  const encoded=canonical(state);
  state=JSON.parse(JSON.stringify(state));
  const boundStateHash=await sha256(encoded);
  // Fixed RNG slot per authoritative branch/revision. Repeated reviews,
  // source-ref changes and payload edits cannot be used to farm a better d20.
  // Only a committed revision advances the RNG slot.
  const slot=await hashObject({campaignId:state.campaignId,branchId:state.branchId,revision:state.revision,actorId:'pc_001',slot:'gm-reviewed-v1'});
  const commandId=`gm_${slot.slice(0,32)}`;
  /** @type {import('../core/event-contracts.js').GameCommand} */
  const command={commandId,campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',expectedRevision:state.revision,kind:parsed.kind,payload:parsed.payload,origin:'gm-reviewed',...(parsed.version===4?{gmSchema:4}:parsed.version===3?{gmSchema:3}:parsed.version===2?{gmSchema:2}:{})};
  const check=preview(state,command);
  if(!check.ok)return {ok:false,code:check.code,stateHash:boundStateHash,command,sourceRef};
  const dryRun=await apply(state,command);
  if(!dryRun.ok)return {ok:false,code:dryRun.code,stateHash:boundStateHash,command,sourceRef};
  return {ok:true,code:'GM_REVIEW_REQUIRED',sourceRef,stateHash:boundStateHash,command,
    review:{summary:dryRun.receipt.summary,dice:dryRun.receipt.dice,
      revision:dryRun.revision,expectedNextHash:dryRun.stateHash,changes:dryRun.events[0].payload.changes}};
}
/** Final approval re-reads authoritative state. A stale proposal cannot commit.
 * Repository's internal queue and idempotency still arbitrate concurrent writes.
 */
/** @template {GMRepository} R @param {R} repo @param {GMStage} staged @returns {Promise<Awaited<ReturnType<R["dispatch"]>>>} */
export async function approveGMProposal(repo,staged){
  require_(staged?.ok===true&&staged.code==='GM_REVIEW_REQUIRED','GM_NOT_REVIEWED');
  // Capture exactly what was approved, before storage I/O.
  /** @type {GMStage} */
  const captured=JSON.parse(canonical(staged));
  require_(captured.ok,'GM_NOT_REVIEWED');
  const current=await repo.read(captured.command.branchId);
  require_(!!current,'GM_CAMPAIGN_MISSING');
  require_(await hashObject(current.state)===captured.stateHash,'GM_STALE_PROPOSAL');
  // Re-derive before writing: a modified UI/staged command must not commit
  // first and only then report a mismatched expected result.
  const verified=await stageGMProposal(current.state,{kind:captured.command.kind,payload:captured.command.payload,...(captured.command.gmSchema===4?{version:4}:captured.command.gmSchema===3?{version:3}:captured.command.gmSchema===2?{version:2}:{})},{sourceRef:captured.sourceRef});
  require_(verified.ok&&canonical(verified.command)===canonical(captured.command)&&canonical(verified.review)===canonical(captured.review),'GM_REVIEW_MISMATCH');
  const result=await repo.dispatch(verified.command);
  require_(result.ok,'GM_COMMIT_'+(result.code||'FAILED'));
  // Reject an unexpected behavior change, even if the underlying ruleset moved.
  require_(result.stateHash===verified.review.expectedNextHash,'GM_RESULT_MISMATCH');
  return /** @type {Awaited<ReturnType<R["dispatch"]>>} */ (result);
}

/** Apply one creator request under the player's existing auto-edit setting.
 * The dry run, current-state binding and atomic repository commit are shared
 * with reviewed actions; this helper never enables or broadens permissions.
 * @template {GMRepository} R @param {R} repo @param {unknown} proposal
 * @param {{branchId?:string,sourceRef?:string}} options */
export async function applyCreatorProposal(repo,proposal,{branchId='branch-main',sourceRef='creator-request'}={}){
  require_(isObj(proposal)&&proposal.version===4&&isV4Action(proposal.kind),'GM_CREATOR_ACTION_REQUIRED');
  const requested=parseGMJSON(JSON.stringify({version:4,action:{kind:proposal.kind,payload:proposal.payload}}));
  const current=await repo.read(branchId);
  require_(!!current,'GM_CAMPAIGN_MISSING');
  require_(current.state.creatorTools?.agentMode==='auto','GM_CREATOR_AUTO_DISABLED');
  const staged=await stageGMProposal(current.state,requested,{sourceRef});
  require_(staged.ok,staged.code);
  return approveGMProposal(repo,staged);
}

/** Evidence-only narrator handoff. Short, current-turn, and NEVER a state writer.
 * A confirmed outcome may be copied into the narration chat explicitly.
 */
/** @param {GMState} state @param {import('../core/event-contracts.js').GameEvent} event */
export function buildNarratorHandoff(state,event){
  require_(state?.revision===event?.sequence&&state?.branchId===event?.branchId&&state?.eventHeadHash===event?.eventHash,'GM_EVENT_NOT_CURRENT');
  require_(event?.payload?.origin==='gm-reviewed','GM_EVENT_NOT_REVIEWED');
  const pc=state.actors.pc_001,summary=promptDataText(textSanitize(event.payload.summary,160));
  const roll=event.rollReceipt?.face;
  return `[JIANGHU_RESOLVED_TURN]\n`+
    (reviewedV4({...event.payload.combatCommand,origin:event.payload.origin,kind:event.kind})?'Creator edit authorized by the player; describe the resulting state without inventing an earned reward.\n':'')+
    `Action: ${promptDataText(textSanitize(event.kind,28))}. Outcome: ${summary}.`+
    (Number.isSafeInteger(roll)?` Roll: d20=${roll}.`:'')+'\n'+
    `Now: HP ${pc.hp}/${pc.maxHp}, Qi ${pc.qi}/${pc.maxQi}; realm ${promptDataText(textSanitize(cultivationLabel(state),65))}; location ${promptDataText(textSanitize(pc.locationId,80))}.\n`+
    `Narrate this committed result once in Jianghu style. Do not re-roll, add items, change numbers, invent dialogue for the player, or resolve another action.\n`+
    `[/JIANGHU_RESOLVED_TURN]`;
}
export {parseManualPlan,requestNarrativePlan,createPlanCursor,planMatches,advancePlanCursor} from './narrative-plan.js';
