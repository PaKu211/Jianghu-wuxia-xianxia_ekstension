/** Supervised shared-qi drills for an already bonded beast. This bounded
 * preparation records three synchronization sessions only; it does not create
 * a combined technique, authored quest completion, or reward. */
import {canonical,safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_PATHS,AREA_RULES_SHA256} from './area-rules.js';
import {npcPositionAt} from './npc-autonomy.js';
import {partyMember} from './npc-roster.js';

export const BEAST_BOND_QI_QUEST_ID='beast-bond-shared-qi';
export const BEAST_BOND_QI_LOCATION='Spirit Beast Sanctuary';
export const BEAST_BOND_QI_MENTOR='Iron Bear Khen';
export const BEAST_BOND_QI_POLICY='beast-bond-shared-qi-v1';
export const BEAST_BOND_QI_TICKS=8;
export const BEAST_BOND_QI_SESSIONS=3;
export const BEAST_BOND_QI_KINDS=Object.freeze(['BEAST_BOND_QI_DRILL']);
const EVENT_ID='nq_beasthall_wander';
const MENTOR_OBJECTIVE='meet_iron_bear_khen';
const DRILL_OBJECTIVE='begin_qi_drills';

/** @param {number} fromTick @param {number} throughTick @param {string} areaId @param {string} seed */
function mentorSupervises(fromTick,throughTick,areaId,seed){
 if(!areaId||!Number.isSafeInteger(fromTick)||!Number.isSafeInteger(throughTick)||throughTick<fromTick)
  return false;
 for(let tick=fromTick;tick<=throughTick;tick++){
  const mentor=npcPositionAt(BEAST_BOND_QI_MENTOR,tick,{seed});
  if(mentor?.locationId!==BEAST_BOND_QI_LOCATION||mentor.areaId!==areaId)return false;
 }
 return true;
}

/** @typedef {{revision:number,tick:number,fromTick:number,locationId:typeof BEAST_BOND_QI_LOCATION,areaId:string,companionId:string,synchronizationStep:number}} BeastBondQiSession */
/** @typedef {{version:1,policy:typeof BEAST_BOND_QI_POLICY,sourceHash:string,mapHash:string,journeyAcceptedRevision:number,mentorContactRevision:number,companionId:string,sessions:BeastBondQiSession[]}} BeastBondQiLedger */
/** @typedef {import('../core/kernel.js').KernelState & {beastBondQiDrills?:BeastBondQiLedger}} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{kind:'BEAST_BOND_QI_DRILL',revision:number,tick:number,fromTick:number,locationId:typeof BEAST_BOND_QI_LOCATION,areaId:string,companionId:string,journeyAcceptedRevision:number,mentorContactRevision:number,synchronizationStep:number}} Gate */

/** @param {State} s */
function bondedCompanionId(s){
 const event=s.eventProgression?.records.find(row=>row.eventId===EVENT_ID);
 return event?.phase==='completed'&&event.terminal?.reason==='bonded'&&
  typeof event.terminal.npcId==='string'?event.terminal.npcId:null;
}

/** @param {State} s */
function activeJourney(s){
 const row=s.journeyQuests?.records[BEAST_BOND_QI_QUEST_ID];
 if(!row)
  throw Error('BEAST_BOND_QI_JOURNEY_REQUIRED');
 if(row.completedRevision!==null||row.claimedRevision!==null)
  throw Error('BEAST_BOND_QI_ALREADY_COMPLETE');
 const contact=row.evidence[0];
 if(contact?.objectiveId!==MENTOR_OBJECTIVE||contact.kind!=='MEET_NPC'||
  contact.revision<=row.acceptedRevision)
  throw Error('BEAST_BOND_QI_MENTOR_CONTACT_REQUIRED');
 return {row,contact};
}

/** @param {State} s @param {Command} c @returns {Gate} */
export function previewBeastBondQiDrill(s,c){
 if(!BEAST_BOND_QI_KINDS.includes(c.kind)||c.actorId!=='pc_001'||
  c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))
  throw Error('BEAST_BOND_QI_PLAYER_REQUIRED');
 if(!exact(c.payload,[]))throw Error('BEAST_BOND_QI_PAYLOAD_INVALID');
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||
  s.sourceSystems?.format!=='jianghu-main-source-v4')
  throw Error('BEAST_BOND_QI_PROFILE_REQUIRED');
 const pc=s.actors.pc_001;
 if(!pc?.alive||pc.hp<1)throw Error('ACTOR_INCAPACITATED');
 if(s.npcCombat?.active||s.sourceCombat?.bind)throw Error('BEAST_BOND_QI_BUSY');
 const {row,contact}=activeJourney(s);
 if(s.beastBondQiDrills&&s.beastBondQiDrills.sessions.length>=BEAST_BOND_QI_SESSIONS)
  throw Error('BEAST_BOND_QI_ALREADY_COMPLETE');
 const companionId=bondedCompanionId(s),ledger=s.npcCombat;
 const companion=companionId? s.actors[companionId]:undefined;
 if(!companionId||!ledger?.bindings[companionId]||ledger.bindings[companionId].kind!=='custom')
  throw Error('BEAST_BOND_QI_BOND_REQUIRED');
 if(!companion?.alive||!partyMember(ledger,companionId)||
  (ledger.tactics?.memory[companionId]?.hostile??0)>(ledger.social?.apologies[companionId]?.count??0))
  throw Error('BEAST_BOND_QI_COMPANION_REQUIRED');
 if(pc.locationId!==BEAST_BOND_QI_LOCATION)
  throw Error('BEAST_BOND_QI_SITE_REQUIRED');
 const mentor=npcPositionAt(BEAST_BOND_QI_MENTOR,s.logicalTick,{seed:s.seed});
 if(!mentor||mentor.locationId!==BEAST_BOND_QI_LOCATION)
  throw Error('BEAST_BOND_QI_MENTOR_UNAVAILABLE');
  const endTick=safeAdd(s.logicalTick,BEAST_BOND_QI_TICKS);
  if(!mentorSupervises(s.logicalTick,endTick,mentor.areaId,s.seed))
  throw Error('BEAST_BOND_QI_SUPERVISION_WINDOW_REQUIRED');
 if(!mentor.areaId||pc.areaId!==mentor.areaId||
  companion.locationId!==pc.locationId||companion.areaId!==pc.areaId)
  throw Error('BEAST_BOND_QI_COMPANION_AND_MENTOR_REQUIRED');
 const sessions=s.beastBondQiDrills?.sessions??[];
 if(sessions.length!==row.evidence.length-1||sessions.length>=BEAST_BOND_QI_SESSIONS)
  throw Error('BEAST_BOND_QI_STATE_INVALID');
 if(!row.acceptedRevision||contact.revision>=s.revision+1)
  throw Error('BEAST_BOND_QI_JOURNEY_REQUIRED');
 return {kind:'BEAST_BOND_QI_DRILL',revision:safeAdd(s.revision,1),
  tick:safeAdd(s.logicalTick,BEAST_BOND_QI_TICKS),fromTick:s.logicalTick,
  locationId:BEAST_BOND_QI_LOCATION,areaId:mentor.areaId,companionId,
  journeyAcceptedRevision:row.acceptedRevision,mentorContactRevision:contact.revision,
  synchronizationStep:sessions.length+1};
}

/** @param {State} s */
export function assertBeastBondQiDrills(s){
 const ledger=s.beastBondQiDrills;if(ledger===undefined)return;
 const row=s.journeyQuests?.records[BEAST_BOND_QI_QUEST_ID],
  event=s.eventProgression?.records.find(item=>item.eventId===EVENT_ID),
  companionId=bondedCompanionId(s),contact=row?.evidence?.[0];
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||
  s.sourceSystems?.format!=='jianghu-main-source-v4'||!row||!Array.isArray(row.evidence)||
  !exact(ledger,['version','policy','sourceHash','mapHash','journeyAcceptedRevision','mentorContactRevision','companionId','sessions'])||
  ledger.version!==1||ledger.policy!==BEAST_BOND_QI_POLICY||ledger.sourceHash!==SOURCE_SHA256||
  ledger.mapHash!==AREA_RULES_SHA256||ledger.journeyAcceptedRevision!==row.acceptedRevision||
  !contact||contact.objectiveId!==MENTOR_OBJECTIVE||contact.kind!=='MEET_NPC'||
  ledger.mentorContactRevision!==contact.revision||contact.revision<=row.acceptedRevision||
  !companionId||ledger.companionId!==companionId||event?.phase!=='completed'||
  event.terminal?.reason!=='bonded'||!s.npcCombat?.bindings[companionId]||
  s.npcCombat.bindings[companionId].kind!=='custom'||!Array.isArray(ledger.sessions)||
  ledger.sessions.length<1||ledger.sessions.length>BEAST_BOND_QI_SESSIONS||
  ledger.sessions.length!==row.evidence.length-1)
  throw Error('BEAST_BOND_QI_STATE_INVALID');
 let priorRevision=contact.revision,priorTick=contact.tick;
 const areas=/** @type {Record<string,Record<string,string[]>>} */(AREA_PATHS)[BEAST_BOND_QI_LOCATION];
 for(let i=0;i<ledger.sessions.length;i++){
   const session=ledger.sessions[i],evidence=row.evidence[i+1],
    supervised=mentorSupervises(session.fromTick,session.tick,session.areaId,s.seed);
  if(!exact(session,['revision','tick','fromTick','locationId','areaId','companionId','synchronizationStep'])||
   !int(session.revision,priorRevision+1,s.revision)||!int(session.fromTick,priorTick,s.logicalTick)||
   session.tick!==session.fromTick+BEAST_BOND_QI_TICKS||session.tick>s.logicalTick||
   session.locationId!==BEAST_BOND_QI_LOCATION||session.companionId!==companionId||
   !int(session.synchronizationStep,i+1,i+1)||typeof session.areaId!=='string'||
    !Object.hasOwn(areas,session.areaId)||!supervised||evidence?.objectiveId!==DRILL_OBJECTIVE||
   evidence.kind!=='BEAST_BOND_QI_DRILL'||evidence.revision!==session.revision||
   evidence.tick!==session.tick)
   throw Error('BEAST_BOND_QI_STATE_INVALID');
  priorRevision=session.revision;priorTick=session.tick;
 }
}

/** @param {State} s @param {Command} c @param {Gate} gate */
export function applyBeastBondQiDrill(s,c,gate){
 const verified=previewBeastBondQiDrill(s,c);
 if(!gate||canonical(gate)!==canonical(verified))throw Error('BEAST_BOND_QI_GATE_INVALID');
 const previous=s.beastBondQiDrills;
 const session={revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,
  locationId:gate.locationId,areaId:gate.areaId,companionId:gate.companionId,
  synchronizationStep:gate.synchronizationStep};
 s.beastBondQiDrills={version:1,policy:BEAST_BOND_QI_POLICY,sourceHash:SOURCE_SHA256,
  mapHash:AREA_RULES_SHA256,journeyAcceptedRevision:gate.journeyAcceptedRevision,
  mentorContactRevision:gate.mentorContactRevision,companionId:gate.companionId,
  sessions:[...(previous?.sessions??[]),session]};
 s.logicalTick=gate.tick;
 return `Recorded supervised shared-qi synchronization drill ${gate.synchronizationStep}/${BEAST_BOND_QI_SESSIONS} with the bonded beast under Iron Bear Khen; no stat, resource, technique, or reward granted`;
}
