/** A bounded, local Spirit Brewing pilot. The 72-tick ferment and two
 * scheduled tending receipts are local policy; no wine item/effect or authored
 * reward is created. Grain and jar remain in the source inventory. */
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256,AREA_PATHS} from './area-rules.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';

export const FIRST_FERMENT_KINDS=Object.freeze([
 'FIRST_FERMENT_PREPARE','FIRST_FERMENT_TEND','FIRST_FERMENT_BOTTLE','FIRST_FERMENT_PRESENT'
]);
export const FIRST_FERMENT_POLICY='spirit-brewing-first-ferment-v1';
export const FIRST_FERMENT_QUEST='Spirit Brewing - The First Ferment';
export const FIRST_FERMENT_JOURNEY_ID='brewing-first-ferment';
export const FIRST_FERMENT_BREWER='Brew Sister Yoon';
export const FIRST_FERMENT_LOCATION='Amber Brew Village';
export const FIRST_FERMENT_CYCLE_TICKS=72;
export const FIRST_FERMENT_DAY_TICKS=24;
export const FIRST_FERMENT_ACTION_TICKS=4;
const JAR="Brewer's Fermentation Jar";
const GRAIN_SACK='Spirit Grain Sack';
const BREW_AREAS=/** @type {Record<string,Record<string,unknown>>} */(AREA_PATHS)[FIRST_FERMENT_LOCATION];

/** @typedef {{revision:number,tick:number,grain:'barley'|'millet',locationId:string,areaId:string,contactTick:number}} Preparation */
/** @typedef {{revision:number,tick:number,day:1|2}} Tending */
/** @typedef {{revision:number,tick:number,fromTick:number,cycleTicks:number,grain:'barley'|'millet'}} Bottling */
/** @typedef {{revision:number,tick:number,contactTick:number}} Presentation */
/** @typedef {{version:1,policy:typeof FIRST_FERMENT_POLICY,sourceHash:string,mapHash:string,journeyAcceptedRevision:number,prepared:Preparation,tending:Tending[],bottled:Bottling|null,presented:Presentation|null}} FirstFermentLedger */
/** @typedef {import('../core/kernel.js').KernelState & import('./npc-autonomy.js').NPCState & {firstFerment?:FirstFermentLedger}} FirstFermentState */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{kind:'FIRST_FERMENT_PREPARE',revision:number,fromTick:number,tick:number,grain:'barley'|'millet',contactTick:number,locationId:string,areaId:string}|{kind:'FIRST_FERMENT_TEND',revision:number,fromTick:number,tick:number,day:1|2}|{kind:'FIRST_FERMENT_BOTTLE',revision:number,fromTick:number,tick:number,cycleTicks:number}|{kind:'FIRST_FERMENT_PRESENT',revision:number,fromTick:number,tick:number,contactTick:number}} FirstFermentGate */

if(!BREW_AREAS?.['Brew House'])throw Error('FIRST_FERMENT_LOCATION_DRIFT');
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} value @returns {value is 'barley'|'millet'} */
const validGrain=value=>value==='barley'||value==='millet';

/** @param {FirstFermentState} s */
function journey(s){
 const row=s.journeyQuests?.records[FIRST_FERMENT_JOURNEY_ID];
 if(!row||row.acceptedRevision>s.revision||row.completedRevision!==null||row.claimedRevision!==null)
  fail('FIRST_FERMENT_JOURNEY_REQUIRED');
 return row;
}
/** @param {FirstFermentState} s */
function profile(s){
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||s.sourceSystems?.format!=='jianghu-main-source-v4')
  fail('FIRST_FERMENT_PROFILE_REQUIRED');
 const pc=s.actors.pc_001;
 if(!pc?.alive||pc.hp<1)fail('ACTOR_INCAPACITATED');
 if(s.npcCombat?.active||s.sourceCombat?.bind)fail('FIRST_FERMENT_SCENE_BUSY');
}
/** @param {FirstFermentState} s */
function requireAtVillage(s){
 if(s.actors.pc_001.locationId!==FIRST_FERMENT_LOCATION)fail('FIRST_FERMENT_LOCATION_REQUIRED');
}
/** @param {FirstFermentState} s @param {number} afterTick */
function requireBrewer(s,afterTick){
 const contact=s.npcMemory?.contacts?.[FIRST_FERMENT_BREWER];
 if(!contact||contact.lastSeenTick<=afterTick)fail('FIRST_FERMENT_BREW_SISTER_REQUIRED');
 const metAt=npcPositionAt(FIRST_FERMENT_BREWER,contact.lastSeenTick-1,{seed:s.seed});
 if(metAt?.locationId!==FIRST_FERMENT_LOCATION||!BREW_AREAS[metAt.areaId])fail('FIRST_FERMENT_BREW_SISTER_REQUIRED');
 const current=npcPositionAt(FIRST_FERMENT_BREWER,s.logicalTick,{seed:s.seed}),pc=s.actors.pc_001;
 if(current?.locationId!==pc.locationId||current.areaId!==pc.areaId||
  !localScheduledNPCs(s,{limit:32}).some(npc=>npc.name===FIRST_FERMENT_BREWER))
  fail('FIRST_FERMENT_BREW_SISTER_REQUIRED');
 return contact.lastSeenTick;
}
/** @param {FirstFermentState} s @param {number} contactTick @param {number} afterTick @param {number} beforeTick */
function validContact(s,contactTick,afterTick,beforeTick){
 if(!int(contactTick,afterTick+1,beforeTick))return false;
 const contact=s.npcMemory?.contacts?.[FIRST_FERMENT_BREWER];
 const position=npcPositionAt(FIRST_FERMENT_BREWER,contactTick-1,{seed:s.seed});
 return !!contact&&contact.lastSeenTick>=contactTick&&position?.locationId===FIRST_FERMENT_LOCATION&&
  !!position.areaId&&!!BREW_AREAS[position.areaId];
}
/** @param {FirstFermentState} s */
function validateJarAndGrain(s){
 const inventory=s.sourceSystems?.inventory,equipped=s.sourceSystems?.equipped;
 if((inventory?.[JAR]??0)<1||equipped?.tool!==JAR)fail('FIRST_FERMENT_JAR_REQUIRED');
 if((inventory?.[GRAIN_SACK]??0)<1)fail('FIRST_FERMENT_GRAIN_SACK_REQUIRED');
}

/** @param {FirstFermentState} s */
export function assertFirstFerment(s){
 const x=s.firstFerment;if(x===undefined)return;
 const row=s.journeyQuests?.records[FIRST_FERMENT_JOURNEY_ID];
 if(!row||!exact(x,['version','policy','sourceHash','mapHash','journeyAcceptedRevision','prepared','tending','bottled','presented'])||
  x.version!==1||x.policy!==FIRST_FERMENT_POLICY||x.sourceHash!==SOURCE_SHA256||x.mapHash!==AREA_RULES_SHA256||
  x.journeyAcceptedRevision!==row.acceptedRevision||!Array.isArray(x.tending)||x.tending.length>2)
  fail('FIRST_FERMENT_STATE_INVALID');
 const prep=x.prepared;
 if(!exact(prep,['revision','tick','grain','locationId','areaId','contactTick'])||
  !int(prep.revision,row.acceptedRevision+1,s.revision)||
  !int(prep.tick,row.acceptedTick+FIRST_FERMENT_ACTION_TICKS,s.logicalTick)||
  !validGrain(prep.grain)||prep.locationId!==FIRST_FERMENT_LOCATION||!BREW_AREAS[prep.areaId]||
  !validContact(s,prep.contactTick,row.acceptedTick,prep.tick-FIRST_FERMENT_ACTION_TICKS))
  fail('FIRST_FERMENT_STATE_INVALID');
 const atPreparation=npcPositionAt(FIRST_FERMENT_BREWER,prep.tick-FIRST_FERMENT_ACTION_TICKS,{seed:s.seed});
 if(atPreparation?.locationId!==prep.locationId||atPreparation.areaId!==prep.areaId)
  fail('FIRST_FERMENT_STATE_INVALID');
 let revision=prep.revision,tick=prep.tick;
 for(let i=0;i<x.tending.length;i++){
  const tending=x.tending[i],day=/** @type {1|2} */(i+1);
  const opens=prep.tick+day*FIRST_FERMENT_DAY_TICKS,closes=opens+FIRST_FERMENT_DAY_TICKS;
  if(!exact(tending,['revision','tick','day'])||tending.day!==day||
   !int(tending.revision,revision+1,s.revision)||
   !int(tending.tick,Math.max(tick+FIRST_FERMENT_ACTION_TICKS,opens+FIRST_FERMENT_ACTION_TICKS),
    Math.min(s.logicalTick,closes+FIRST_FERMENT_ACTION_TICKS-1)))
   fail('FIRST_FERMENT_STATE_INVALID');
  revision=tending.revision;tick=tending.tick;
 }
 if(x.bottled!==null){
  const bottled=x.bottled;
  if(x.tending.length!==2||!exact(bottled,['revision','tick','fromTick','cycleTicks','grain'])||
   !int(bottled.revision,revision+1,s.revision)||
   !int(bottled.fromTick,prep.tick+FIRST_FERMENT_CYCLE_TICKS,s.logicalTick)||
   bottled.tick!==bottled.fromTick+FIRST_FERMENT_ACTION_TICKS||bottled.tick>s.logicalTick||
   bottled.cycleTicks!==bottled.fromTick-prep.tick||bottled.grain!==prep.grain)
   fail('FIRST_FERMENT_STATE_INVALID');
  revision=bottled.revision;tick=bottled.tick;
 }else if(x.presented!==null)fail('FIRST_FERMENT_STATE_INVALID');
 if(x.presented!==null){
  const presented=x.presented;
  if(!x.bottled||!exact(presented,['revision','tick','contactTick'])||
   !int(presented.revision,revision+1,s.revision)||
   !int(presented.tick,tick+FIRST_FERMENT_ACTION_TICKS,s.logicalTick)||
   !validContact(s,presented.contactTick,tick,presented.tick-FIRST_FERMENT_ACTION_TICKS))
   fail('FIRST_FERMENT_STATE_INVALID');
 }
 const evidence=row.evidence;
 if(evidence.length<1||evidence[0]?.objectiveId!=='prepare_the_jar'||
  evidence[0].kind!=='FIRST_FERMENT_PREPARE'||evidence[0].revision!==prep.revision||
  evidence[0].tick!==prep.tick||evidence[0].grain!==prep.grain)
  fail('FIRST_FERMENT_STATE_INVALID');
 if(x.presented){
  if(evidence.length!==2||evidence[1]?.objectiveId!=='finish_the_ferment'||
   evidence[1].kind!=='FIRST_FERMENT_PRESENT'||evidence[1].revision!==x.presented.revision||
   evidence[1].tick!==x.presented.tick||row.completedRevision!==x.presented.revision||
   row.completedTick!==x.presented.tick)fail('FIRST_FERMENT_STATE_INVALID');
 }else if(evidence.length!==1||row.completedRevision!==null||row.completedTick!==null)
  fail('FIRST_FERMENT_STATE_INVALID');
}

/** @param {FirstFermentState} s @param {Command} c @returns {FirstFermentGate} */
export function previewFirstFerment(s,c){
 if(!FIRST_FERMENT_KINDS.includes(c.kind)||c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))
  fail('FIRST_FERMENT_PLAYER_REQUIRED');
 const expected=c.kind==='FIRST_FERMENT_PREPARE'?['grain']:[];
 if(!exact(c.payload,expected))fail('FIRST_FERMENT_PAYLOAD_INVALID');
 profile(s);assertFirstFerment(s);
 const row=journey(s),x=s.firstFerment;
 if(c.kind==='FIRST_FERMENT_PREPARE'){
  if(x)fail('FIRST_FERMENT_PREPARE_UNAVAILABLE');
  if(!validGrain(c.payload.grain))fail('FIRST_FERMENT_GRAIN_INVALID');
  requireAtVillage(s);
  const contactTick=requireBrewer(s,row.acceptedTick);
  validateJarAndGrain(s);
  const areaId=s.actors.pc_001.areaId;
  if(!areaId||!BREW_AREAS[areaId])fail('FIRST_FERMENT_LOCATION_REQUIRED');
  return {kind:'FIRST_FERMENT_PREPARE',revision:safeAdd(s.revision,1),fromTick:s.logicalTick,
   tick:safeAdd(s.logicalTick,FIRST_FERMENT_ACTION_TICKS),grain:c.payload.grain,contactTick,
   locationId:FIRST_FERMENT_LOCATION,areaId};
 }
 if(!x)fail('FIRST_FERMENT_PREPARATION_REQUIRED');
 if(c.kind==='FIRST_FERMENT_TEND'){
  if(x.bottled)fail('FIRST_FERMENT_TEND_UNAVAILABLE');
  if(x.tending.length>=2)fail('FIRST_FERMENT_TEND_UNAVAILABLE');
  requireAtVillage(s);
  const day=/** @type {1|2} */(x.tending.length+1);
  const opens=x.prepared.tick+day*FIRST_FERMENT_DAY_TICKS;
  const closes=opens+FIRST_FERMENT_DAY_TICKS;
  if(s.logicalTick<opens||s.logicalTick>=closes)fail('FIRST_FERMENT_TEND_WINDOW_REQUIRED');
  return {kind:'FIRST_FERMENT_TEND',revision:safeAdd(s.revision,1),fromTick:s.logicalTick,
   tick:safeAdd(s.logicalTick,FIRST_FERMENT_ACTION_TICKS),day};
 }
 if(c.kind==='FIRST_FERMENT_BOTTLE'){
  if(x.bottled)fail('FIRST_FERMENT_BOTTLE_UNAVAILABLE');
  if(x.tending.length<2)fail('FIRST_FERMENT_TENDING_REQUIRED');
  requireAtVillage(s);
  if(s.logicalTick<x.prepared.tick+FIRST_FERMENT_CYCLE_TICKS)fail('FIRST_FERMENT_CYCLE_REQUIRED');
  return {kind:'FIRST_FERMENT_BOTTLE',revision:safeAdd(s.revision,1),fromTick:s.logicalTick,
   tick:safeAdd(s.logicalTick,FIRST_FERMENT_ACTION_TICKS),cycleTicks:s.logicalTick-x.prepared.tick};
 }
 if(!x.bottled)fail('FIRST_FERMENT_BOTTLE_REQUIRED');
 if(x.presented)fail('FIRST_FERMENT_PRESENT_UNAVAILABLE');
 requireAtVillage(s);
 const contactTick=requireBrewer(s,x.bottled.tick);
 return {kind:'FIRST_FERMENT_PRESENT',revision:safeAdd(s.revision,1),fromTick:s.logicalTick,
  tick:safeAdd(s.logicalTick,FIRST_FERMENT_ACTION_TICKS),contactTick};
}

/** @param {FirstFermentState & Record<string,unknown>} draft @param {Command} c */
export function applyFirstFerment(draft,c){
 const gate=previewFirstFerment(draft,c),acceptedRevision=draft.journeyQuests?.records[FIRST_FERMENT_JOURNEY_ID]?.acceptedRevision;
 if(acceptedRevision===undefined)fail('FIRST_FERMENT_JOURNEY_REQUIRED');
 if(gate.kind==='FIRST_FERMENT_PREPARE'){
  draft.firstFerment={version:1,policy:FIRST_FERMENT_POLICY,sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,
   journeyAcceptedRevision:acceptedRevision,
   prepared:{revision:gate.revision,tick:gate.tick,grain:gate.grain,locationId:gate.locationId,
    areaId:gate.areaId,contactTick:gate.contactTick},
   tending:[],bottled:null,presented:null};
  draft.logicalTick=gate.tick;
  return `Prepared a local ${gate.grain} ferment with Brew Sister Yoon's starter jar; no items or regional production changed`;
 }
 const x=draft.firstFerment;if(!x)fail('FIRST_FERMENT_STATE_INVALID');
 if(gate.kind==='FIRST_FERMENT_TEND'){
  x.tending.push({revision:gate.revision,tick:gate.tick,day:gate.day});
  draft.logicalTick=gate.tick;
  return `Recorded local tending receipt ${gate.day}/2; the three-day cycle remains ${FIRST_FERMENT_CYCLE_TICKS} ticks`;
 }
 if(gate.kind==='FIRST_FERMENT_BOTTLE'){
  x.bottled={revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,
   cycleTicks:gate.cycleTicks,grain:x.prepared.grain};
  draft.logicalTick=gate.tick;
  return 'Recorded the local bottling receipt after two tending actions and one 72-tick cycle; no wine item or effect was created';
 }
 x.presented={revision:gate.revision,tick:gate.tick,contactTick:gate.contactTick};
 draft.logicalTick=gate.tick;
 return 'Presented the finished local ferment to Brew Sister Yoon; no authored reward or wine item was granted';
}
