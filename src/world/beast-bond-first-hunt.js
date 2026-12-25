/** Local, receipt-backed First Hunt adaptation. The authored Sanctuary has no
 * boundary area or hunt actor; Spirit Spring is used only as an engine-local
 * boundary-arena overlay, without changing the source map or worldpack. */
import {canonical,safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256} from './area-rules.js';
import {partyMember} from './npc-roster.js';

export const BEAST_FIRST_HUNT_QUEST_ID='beast-bond-first-hunt';
export const BEAST_FIRST_HUNT_LOCATION='Spirit Beast Sanctuary';
export const BEAST_FIRST_HUNT_AREA='Spirit Spring';
export const BEAST_FIRST_HUNT_ARENA='sanctuary-boundary-overlay-v1';
export const BEAST_FIRST_HUNT_TARGET_ID='encnpc_c_first-hunt-corrupted';
export const BEAST_FIRST_HUNT_TARGET_NAME='Corrupted Beast (local hunt target)';
export const BEAST_FIRST_HUNT_POLICY='beast-bond-first-hunt-v1';
export const BEAST_FIRST_HUNT_TRACK_TICKS=4;
export const BEAST_FIRST_HUNT_KINDS=Object.freeze([
 'BEAST_FIRST_HUNT_TRACK','BEAST_FIRST_HUNT_BEGIN',
]);
const BEAST_HALL_EVENT='nq_beasthall_wander';
const TRACK_OBJECTIVE='find_corrupted_beast';
const PAIR_OBJECTIVE='defeat_it_as_a_pair';
const BINDING=Object.freeze({name:BEAST_FIRST_HUNT_TARGET_NAME,kind:'scenario',realmId:'Qi Condensation',level:3,tier:'weak',multiplier:1,edits:0});
export const BEAST_FIRST_HUNT_BINDING=BINDING;
/** @param {State} state */
const noConflict=state=>!state.sourceCombat?.bind&&!state.sourceStatuses?.burn&&!state.sourceStatuses?.frost&&
 !Object.values(state.abilityEffects?.active??{}).some(row=>row.targetId==='pc_001')&&!state.worldStudio?.combat?.weaken;

/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {import('./npc-combat-contracts.js').BeastFirstHuntLedger} Ledger */
/** @typedef {{kind:'BEAST_FIRST_HUNT_TRACK',revision:number,tick:number,journeyAcceptedRevision:number,locationId:string,areaId:string,arenaId:string,targetId:string,companionId:string}} TrackGate */
/** @typedef {{kind:'BEAST_FIRST_HUNT_BEGIN',revision:number,tick:number,journeyAcceptedRevision:number,trackRevision:number,targetId:string,companionId:string}} BeginGate */
/** @typedef {TrackGate|BeginGate} Gate */

/** @param {{eventProgression?:{records:Array<{eventId:string,phase:string,terminal?:{reason?:string,npcId?:string|null}|null}>}}} state */
export function bondedHuntCompanionId(state){
 const event=state.eventProgression?.records.find(row=>row.eventId===BEAST_HALL_EVENT);
 const id=event?.phase==='completed'&&event.terminal?.reason==='bonded'?
  event.terminal.npcId:null;
 return typeof id==='string'?id:null;
}

/** @param {State} state @param {boolean} [atArena] */
function companionAtHunt(state,atArena=false){
 const id=bondedHuntCompanionId(state),ledger=state.npcCombat,beast=id?state.actors[id]:undefined,
  pc=state.actors.pc_001;
 if(!id||!ledger?.bindings[id]||ledger.bindings[id].kind!=='custom')
  throw Error('BEAST_FIRST_HUNT_BOND_REQUIRED');
 if(!beast?.alive||!ledger.roster?.members[id]||!partyMember(ledger,id)||
  (ledger.tactics?.memory[id]?.hostile??0)>(ledger.social?.apologies[id]?.count??0))
  throw Error('BEAST_FIRST_HUNT_COMPANION_REQUIRED');
 if(atArena&&(beast.locationId!==BEAST_FIRST_HUNT_LOCATION||beast.areaId!==BEAST_FIRST_HUNT_AREA||
  pc.locationId!==BEAST_FIRST_HUNT_LOCATION||pc.areaId!==BEAST_FIRST_HUNT_AREA))
  throw Error('BEAST_FIRST_HUNT_SITE_REQUIRED');
 return id;
}

/** @param {State} state */
function activeChapter(state){
 const row=state.journeyQuests?.records[BEAST_FIRST_HUNT_QUEST_ID];
 if(!row)throw Error('BEAST_FIRST_HUNT_JOURNEY_REQUIRED');
 if(row.completedRevision!==null||row.claimedRevision!==null)
  throw Error('BEAST_FIRST_HUNT_ALREADY_COMPLETE');
 return row;
}

/** @param {State} state @param {Command} command @returns {Gate} */
export function previewBeastFirstHunt(state,command){
 if(!BEAST_FIRST_HUNT_KINDS.includes(command.kind)||command.actorId!=='pc_001'||
  command.origin!=='manual-ui'||Object.hasOwn(command,'gmSchema'))
  throw Error('BEAST_FIRST_HUNT_PLAYER_REQUIRED');
 if(!exact(command.payload,[]))throw Error('BEAST_FIRST_HUNT_PAYLOAD_INVALID');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||
  state.sourceSystems?.format!=='jianghu-main-source-v4')
  throw Error('BEAST_FIRST_HUNT_PROFILE_REQUIRED');
 const pc=state.actors.pc_001,ledger=state.npcCombat;
 if(!pc?.alive||pc.hp<1)throw Error('ACTOR_INCAPACITATED');
 if(!ledger?.tactics||!ledger.party||!ledger.roster)
  throw Error('BEAST_FIRST_HUNT_COMBAT_SETUP_REQUIRED');
 if(ledger.active||!noConflict(state))throw Error('BEAST_FIRST_HUNT_BUSY');
 const row=activeChapter(state),companionId=companionAtHunt(state,true),
  hunt=ledger.beastFirstHunt,revision=safeAdd(state.revision,1);
 if(!row.acceptedRevision||row.evidence.length>2)throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
 if(command.kind==='BEAST_FIRST_HUNT_TRACK'){
  if(hunt)throw Error('BEAST_FIRST_HUNT_ALREADY_TRACKED');
  if(row.evidence.length)throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
  return {kind:'BEAST_FIRST_HUNT_TRACK',revision,
   tick:safeAdd(state.logicalTick,BEAST_FIRST_HUNT_TRACK_TICKS),
   journeyAcceptedRevision:row.acceptedRevision,locationId:BEAST_FIRST_HUNT_LOCATION,
   areaId:BEAST_FIRST_HUNT_AREA,arenaId:BEAST_FIRST_HUNT_ARENA,
   targetId:BEAST_FIRST_HUNT_TARGET_ID,companionId};
 }
 if(!hunt||hunt.track.companionId!==companionId||
  row.evidence[0]?.kind!=='BEAST_FIRST_HUNT_TRACK'||
  row.evidence[0]?.revision!==hunt.track.revision||
  row.evidence[0]?.targetId!==BEAST_FIRST_HUNT_TARGET_ID)
  throw Error('BEAST_FIRST_HUNT_TRACK_REQUIRED');
 const last=hunt.attempts.at(-1);
 if(hunt.attempts.length>=16)throw Error('BEAST_FIRST_HUNT_ATTEMPT_LIMIT');
 if(last&&!last.terminal)throw Error('BEAST_FIRST_HUNT_ATTEMPT_ACTIVE');
 if(last?.trust)throw Error('BEAST_FIRST_HUNT_ALREADY_COMPLETE');
 const target=state.actors[BEAST_FIRST_HUNT_TARGET_ID];
 if(target&&(!ledger.bindings[BEAST_FIRST_HUNT_TARGET_ID]||!target.alive))
  throw Error('BEAST_FIRST_HUNT_TARGET_UNAVAILABLE');
 return {kind:'BEAST_FIRST_HUNT_BEGIN',revision,tick:safeAdd(state.logicalTick,1),
  journeyAcceptedRevision:row.acceptedRevision,trackRevision:hunt.track.revision,
  targetId:BEAST_FIRST_HUNT_TARGET_ID,companionId};
}

/** Validate both dedicated receipts, every attempt, and their Journey crosswalk.
 * @param {State} state */
export function assertBeastFirstHunt(state){
 const ledger=state.npcCombat?.beastFirstHunt;
 if(ledger===undefined)return;
 const row=state.journeyQuests?.records[BEAST_FIRST_HUNT_QUEST_ID],
  companionId=bondedHuntCompanionId(state),track=ledger.track;
 if(!state.npcCombat||state.rulesetId!=='murim-starter'||
  state.worldMapHash!==AREA_RULES_SHA256||state.sourceSystems?.format!=='jianghu-main-source-v4'||
  !exact(ledger,['policy','sourceHash','mapHash','journeyAcceptedRevision','track','attempts'])||
  ledger.policy!==BEAST_FIRST_HUNT_POLICY||ledger.sourceHash!==SOURCE_SHA256||
  ledger.mapHash!==AREA_RULES_SHA256||!row||
  ledger.journeyAcceptedRevision!==row.acceptedRevision||!companionId||
  companionId!==track?.companionId||!Array.isArray(ledger.attempts)||
  ledger.attempts.length>16||!exact(track,['revision','tick','fromTick','locationId','areaId','arenaId','targetId','companionId'])||
  !int(track.revision,row.acceptedRevision+1,state.revision)||
  !int(track.fromTick,row.acceptedTick,state.logicalTick)||
  track.tick!==track.fromTick+BEAST_FIRST_HUNT_TRACK_TICKS||track.tick>state.logicalTick||
  track.locationId!==BEAST_FIRST_HUNT_LOCATION||track.areaId!==BEAST_FIRST_HUNT_AREA||
  track.arenaId!==BEAST_FIRST_HUNT_ARENA||track.targetId!==BEAST_FIRST_HUNT_TARGET_ID||
  track.companionId!==companionId)
  throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
 const trackEvidence=row.evidence[0];
 if(row.evidence.length<1||!exact(trackEvidence,['objectiveId','kind','revision','tick','locationId','areaId','arenaId','targetId','companionId'])||
  trackEvidence.objectiveId!==TRACK_OBJECTIVE||trackEvidence.kind!=='BEAST_FIRST_HUNT_TRACK'||
  trackEvidence.revision!==track.revision||trackEvidence.tick!==track.tick||
  trackEvidence.locationId!==track.locationId||trackEvidence.areaId!==track.areaId||
  trackEvidence.arenaId!==track.arenaId||trackEvidence.targetId!==track.targetId||
  trackEvidence.companionId!==track.companionId)
  throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
  if((ledger.attempts.length>0)!==Object.hasOwn(state.npcCombat.bindings,BEAST_FIRST_HUNT_TARGET_ID))
   throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
 let priorRevision=track.revision,successful=null;
 for(let i=0;i<ledger.attempts.length;i++){
  const attempt=ledger.attempts[i],last=i===ledger.attempts.length-1;
  if(!exact(attempt,['startedRevision','companionId','terminal','trust'])||
   !int(attempt.startedRevision,priorRevision+1,state.revision)||attempt.companionId!==companionId||
   (!last&&!attempt.terminal)||(last&&attempt.terminal===null&&
    (state.npcCombat.active?.startedRevision!==attempt.startedRevision||
     state.npcCombat.party?.encounter?.status!=='active')))
   throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
  if(last&&attempt.terminal===null){
   const group=state.npcCombat.party?.encounter;
   if(!group||group.startedRevision!==attempt.startedRevision||group.enemyIds.length!==1||
    group.enemyIds[0]!==BEAST_FIRST_HUNT_TARGET_ID||group.companionId!==companionId)
    throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
  }
  if(attempt.terminal){
   const terminal=attempt.terminal,trustRequired=terminal.outcome==='kill'&&
    terminal.groupStatus==='victory'&&terminal.playerAlive&&terminal.companionAlive;
   if(!exact(terminal,['revision','tick','outcome','groupStatus','playerAlive','companionAlive'])||
    !int(terminal.revision,attempt.startedRevision+1,state.revision)||
    !int(terminal.tick,1,state.logicalTick)||
    !['kill','yield','retreat','defeat'].includes(terminal.outcome)||
    !['victory','retreat','defeat'].includes(terminal.groupStatus)||
    typeof terminal.playerAlive!=='boolean'||typeof terminal.companionAlive!=='boolean'||
    (terminal.outcome==='retreat'&&terminal.groupStatus!=='retreat')||
    (terminal.outcome==='defeat'&&terminal.groupStatus!=='defeat')||
    (terminal.outcome==='yield'&&terminal.groupStatus!=='victory')||
    (terminal.outcome==='kill'&&!['victory','defeat'].includes(terminal.groupStatus)))
    throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
    if(trustRequired){
     const trust=attempt.trust;
     if(!trust||!exact(trust,['revision','tick','companionId'])||
      trust.revision!==terminal.revision||trust.tick!==terminal.tick||
      trust.companionId!==companionId||successful)
     throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
    successful={attempt,terminal};
   }else if(attempt.trust!==null)throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
   if(state.npcCombat.party?.encounter?.startedRevision===attempt.startedRevision){
    const group=state.npcCombat.party.encounter,outcome=group.outcomes[BEAST_FIRST_HUNT_TARGET_ID];
    if(group.enemyIds.length!==1||group.enemyIds[0]!==BEAST_FIRST_HUNT_TARGET_ID||
     group.companionId!==companionId||group.status!==terminal.groupStatus||
     outcome?.outcome!==terminal.outcome||outcome.revision!==terminal.revision)
     throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
   }
   priorRevision=terminal.revision;
  }else if(attempt.trust!==null)throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
 }
 if(row.evidence.length===2){
  const evidence=row.evidence[1],match=successful;
  if(!match||!exact(evidence,['objectiveId','kind','revision','tick','targetId','companionId','outcome'])||
   evidence.objectiveId!==PAIR_OBJECTIVE||
   !['NPC_COMBAT_STRIKE','ATTACK','COMBAT_EQUIPPED_ATTACK','COMBAT_CAST','ABILITY_EXECUTE','WAIT'].includes(evidence.kind)||
   evidence.revision!==match.terminal.revision||evidence.tick!==match.terminal.tick||
   evidence.targetId!==BEAST_FIRST_HUNT_TARGET_ID||evidence.companionId!==companionId||
   evidence.outcome!=='kill')
   throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
 }else if(row.evidence.length!==1||successful)
  throw Error('BEAST_FIRST_HUNT_STATE_INVALID');
}

/** Apply the prevalidated gate; `bind` uses the shared managed-actor policy.
 * @param {State} state @param {Command} command @param {Gate} gate
 * @param {(id:string)=>unknown} bind */
export function applyBeastFirstHunt(state,command,gate,bind){
 const verified=previewBeastFirstHunt(state,command);
 if(!gate||canonical(gate)!==canonical(verified))throw Error('BEAST_FIRST_HUNT_GATE_INVALID');
 const ledger=state.npcCombat,revision=safeAdd(state.revision,1);
 if(!ledger)throw Error('BEAST_FIRST_HUNT_COMBAT_SETUP_REQUIRED');
 if(gate.kind==='BEAST_FIRST_HUNT_TRACK'){
  const track={revision:gate.revision,tick:gate.tick,fromTick:state.logicalTick,
   locationId:gate.locationId,areaId:gate.areaId,arenaId:gate.arenaId,
   targetId:gate.targetId,companionId:gate.companionId};
  ledger.beastFirstHunt={policy:BEAST_FIRST_HUNT_POLICY,sourceHash:SOURCE_SHA256,
   mapHash:AREA_RULES_SHA256,
   journeyAcceptedRevision:gate.journeyAcceptedRevision,track,attempts:[]};
  state.logicalTick=gate.tick;
  return `Tracked the reserved local corrupted-beast target with the bonded companion at the Spirit Spring boundary overlay (${BEAST_FIRST_HUNT_TRACK_TICKS}-tick local policy; no authored map or target is asserted)`;
 }
 if(command.kind!=='BEAST_FIRST_HUNT_BEGIN'||gate.kind!=='BEAST_FIRST_HUNT_BEGIN')
  throw Error('BEAST_FIRST_HUNT_COMMAND_INVALID');
 const hunt=ledger.beastFirstHunt,party=ledger.party,tactics=ledger.tactics;
 if(!hunt||!party||!tactics)throw Error('BEAST_FIRST_HUNT_COMBAT_SETUP_REQUIRED');
 bind(BEAST_FIRST_HUNT_TARGET_ID);bind(gate.companionId);
 const attempt={startedRevision:revision,companionId:gate.companionId,terminal:null,trust:null};
 hunt.attempts.push(attempt);
 party.encounter={enemyIds:[BEAST_FIRST_HUNT_TARGET_ID],companionId:gate.companionId,
  startedRevision:revision,status:'active',rounds:0,outcomes:{},guards:{},lastRound:null};
 ledger.active={npcId:BEAST_FIRST_HUNT_TARGET_ID,stakes:'hostile',startedRevision:revision,rounds:0};
 ledger.lastReply=null;tactics.lastDecision=null;tactics.guard=null;
 state.logicalTick=gate.tick;
 return `Started the tracked local hunt target alongside the verified bonded beast; deterministic group combat applies, with no generic encounter credit or hunt loot`;
}

/** Persist a source-specific terminal only after the unique tracked group ends.
 * @param {State} state @param {import('./npc-combat-contracts.js').NpcGroupEncounter} group
 * @param {number} revision */
export function settleBeastFirstHunt(state,group,revision){
 const hunt=state.npcCombat?.beastFirstHunt,attempt=hunt?.attempts.at(-1);
 if(!hunt||!attempt||attempt.startedRevision!==group.startedRevision||group.status==='active')return;
 if(group.enemyIds.length!==1||group.enemyIds[0]!==BEAST_FIRST_HUNT_TARGET_ID||
  group.companionId!==attempt.companionId)throw Error('BEAST_FIRST_HUNT_SETTLEMENT_INVALID');
 const outcome=group.outcomes[BEAST_FIRST_HUNT_TARGET_ID],playerAlive=state.actors.pc_001.alive,
  companionAlive=!!state.actors[attempt.companionId]?.alive;
 if(!outcome||outcome.revision!==revision)throw Error('BEAST_FIRST_HUNT_SETTLEMENT_INVALID');
 attempt.terminal={revision,tick:state.logicalTick,outcome:outcome.outcome,groupStatus:group.status,
  playerAlive,companionAlive};
 if(outcome.outcome==='kill'&&group.status==='victory'&&playerAlive&&companionAlive)
  attempt.trust={revision,tick:state.logicalTick,companionId:attempt.companionId};
}
