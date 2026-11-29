import {sealEvent} from '../../src/core/event-contracts.js';
import type {CampaignStateCore, GameCommand, GameEvent, CommandResult, ActorState, StatePatch} from '../../src/core/event-contracts.js';
import {changes,applyPatch} from '../../src/core/state-patch.js';
export async function roundtrip(state: CampaignStateCore, actor: ActorState, command: GameCommand, validate:(raw:unknown)=>CampaignStateCore): Promise<CommandResult<CampaignStateCore>> {
  const next = {...state,actors:{...state.actors,[actor.id]:actor}};
  const patch: StatePatch[] = changes(state,next);
  const event: GameEvent = await sealEvent({eventId:'e',commandId:command.commandId,sequence:1,branchId:state.branchId,turnIndex:1,kind:command.kind,payload:{changes:patch,summary:'test',origin:command.origin},rollReceipt:null,prevHash:state.eventHeadHash,beforeHash:'before'});
  return {ok:true,code:'COMMITTED',revision:1,events:[event],receipt:{summary:'test',dice:null,stateHash:'hash'},nextState:validate(applyPatch(state,patch,new Set(['actors']))),stateHash:'hash'};
}
