/** Bounded receipt for the Cloud Recess Tavern drinking contest.
 * Opponents' performances use a deterministic local contest check; actual wine,
 * qi-reactive intoxication, rewards, reputation, and authored story are omitted. */
import {canonical,safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {npcPositionAt,localScheduledNPCs} from './npc-autonomy.js';
import {AREA_RULES_SHA256} from './area-rules.js';

export const DRINKING_CHALLENGE_POLICY='tavern-drinking-contest-v1';
export const DRINKING_CHALLENGE_KINDS=Object.freeze([
 'TAVERN_DRINKING_FIRST_ROUND','TAVERN_DRINKING_FINAL_ROUND'
]);
export const DRINKING_CHALLENGE_PREPARATION_ID='drinking-challenge-preparation';
export const DRINKING_CHALLENGE_JOURNEY_ID='drinking-challenge-contest';
export const DRINKING_CHALLENGE_LOCATION='Cloud Recess Tavern';
export const DRINKING_CHALLENGE_HOST='Ho Soo-Jin';
export const DRINKING_CHALLENGE_ROUND_TICKS=4;
/** @type {readonly ['merchant','sect-disciple']} */
const FIRST_OPPONENTS=Object.freeze(['merchant','sect-disciple']);
/** @type {Readonly<Record<'merchant'|'sect-disciple'|'ho-soo-jin',number>>} */
const TARGETS=Object.freeze({merchant:11,'sect-disciple':14,'ho-soo-jin':17});
const STYLES=Object.freeze({read:3,pace:1,force:0});

/** @typedef {{revision:number,tick:number,fromTick:number,opponent:'merchant'|'sect-disciple',host:typeof DRINKING_CHALLENGE_HOST,style:'read'|'pace'|'force',endurance:number,comprehension:number,draw:number,target:number,score:number,result:'won'|'lost'}} ContestRound */
/** @typedef {{revision:number,tick:number,fromTick:number,host:typeof DRINKING_CHALLENGE_HOST,style:'read'|'pace'|'force',endurance:number,comprehension:number,draw:number,target:number,score:number,result:'won'|'lost'}} FinalRound */
/** @typedef {{version:1,policy:typeof DRINKING_CHALLENGE_POLICY,sourceHash:string,mapHash:string,journeyAcceptedRevision:number,preparationClaimedRevision:number,rounds:ContestRound[],final:FinalRound|null}} DrinkingChallengeLedger */
/** @typedef {import('../core/kernel.js').KernelState & import('./npc-autonomy.js').NPCState & {drinkingChallenge?:DrinkingChallengeLedger}} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{kind:'TAVERN_DRINKING_FIRST_ROUND',revision:number,tick:number,fromTick:number,opponent:'merchant'|'sect-disciple',host:typeof DRINKING_CHALLENGE_HOST,style:'read'|'pace'|'force',endurance:number,comprehension:number,draw:number,target:number,score:number,result:'won'|'lost',journeyAcceptedRevision:number,preparationClaimedRevision:number}|{kind:'TAVERN_DRINKING_FINAL_ROUND',revision:number,tick:number,fromTick:number,host:typeof DRINKING_CHALLENGE_HOST,style:'read'|'pace'|'force',endurance:number,comprehension:number,draw:number,target:number,score:number,result:'won'|'lost',journeyAcceptedRevision:number,preparationClaimedRevision:number}} Gate */

/** @param {string} seed @param {number} revision */
export function drinkingChallengeDraw(seed,revision){
 if(typeof seed!=='string'||!int(revision,1))throw Error('DRINKING_CHALLENGE_STATE_INVALID');
 let hash=2166136261;
 for(const c of `${seed}|${revision}|${DRINKING_CHALLENGE_POLICY}`)
  hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;
 return hash%12+1;
}
/** @param {number} endurance @param {number} comprehension */
function composure(endurance,comprehension){return Math.floor((endurance+comprehension)/8);}
/** @param {'merchant'|'sect-disciple'|'ho-soo-jin'} opponent */
function target(opponent){
 return TARGETS[opponent];
}
/** @param {State} s */
function activeJourney(s){
 const row=s.journeyQuests?.records[DRINKING_CHALLENGE_JOURNEY_ID];
 if(!row||row.acceptedRevision>s.revision||row.completedRevision!==null||row.claimedRevision!==null)
  throw Error('DRINKING_CHALLENGE_JOURNEY_REQUIRED');
 const preparation=s.journeyQuests?.records[DRINKING_CHALLENGE_PREPARATION_ID];
 if(!preparation||preparation.completedRevision===null||preparation.claimedRevision===null||
  row.acceptedRevision<=preparation.claimedRevision)
  throw Error('DRINKING_CHALLENGE_PREPARATION_REQUIRED');
 return {row,preparation};
}
/** @param {State} s */
function profile(s){
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||
  s.sourceSystems?.format!=='jianghu-main-source-v4')
  throw Error('DRINKING_CHALLENGE_PROFILE_REQUIRED');
 const pc=s.actors.pc_001,attrs=s.sourceSystems.attributeAllocation;
 if(!pc?.alive||pc.hp<1)throw Error('ACTOR_INCAPACITATED');
 if(s.npcCombat?.active||s.sourceCombat?.bind)throw Error('DRINKING_CHALLENGE_BUSY');
 if(!attrs||!int(attrs.endurance,8,16)||!int(attrs.comprehension,8,16))
  throw Error('DRINKING_CHALLENGE_ATTRIBUTES_REQUIRED');
 return {endurance:attrs.endurance,comprehension:attrs.comprehension};
}
/** @param {State} s */
function requireSite(s){
 if(s.actors.pc_001.locationId!==DRINKING_CHALLENGE_LOCATION)
  throw Error('DRINKING_CHALLENGE_SITE_REQUIRED');
}
/** @param {State} s @param {number} tick */
function hostAt(s,tick){
 const p=npcPositionAt(DRINKING_CHALLENGE_HOST,tick,{seed:s.seed});
 return p?.locationId===DRINKING_CHALLENGE_LOCATION;
}
/** @param {State} s @returns {typeof DRINKING_CHALLENGE_HOST} */
function requireHost(s){
 if(!localScheduledNPCs(s,{limit:32}).some(npc=>npc.name===DRINKING_CHALLENGE_HOST))
  throw Error('DRINKING_CHALLENGE_HOST_REQUIRED');
 return DRINKING_CHALLENGE_HOST;
}
/** @param {State} s @param {Command} c @returns {Gate} */
export function previewDrinkingChallenge(s,c){
 if(!DRINKING_CHALLENGE_KINDS.includes(c.kind)||c.actorId!=='pc_001'||
  c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))
  throw Error('DRINKING_CHALLENGE_PLAYER_REQUIRED');
 if(!exact(c.payload,['style'])||typeof c.payload.style!=='string'||
  !Object.hasOwn(STYLES,c.payload.style))
  throw Error('DRINKING_CHALLENGE_PAYLOAD_INVALID');
 const {endurance,comprehension}=profile(s),ledger=s.drinkingChallenge;
 if(c.kind==='TAVERN_DRINKING_FINAL_ROUND'&&ledger?.final)
  throw Error('DRINKING_CHALLENGE_FINAL_COMPLETE');
 const {row,preparation}=activeJourney(s);
 const preparationClaimedRevision=preparation.claimedRevision;
 if(preparationClaimedRevision===null)throw Error('DRINKING_CHALLENGE_PREPARATION_REQUIRED');
 requireSite(s);
 const host=requireHost(s),revision=safeAdd(s.revision,1),
  fromTick=s.logicalTick,tick=safeAdd(fromTick,DRINKING_CHALLENGE_ROUND_TICKS),
  style=/** @type {'read'|'pace'|'force'} */(c.payload.style),
  draw=drinkingChallengeDraw(s.seed,revision),score=draw+composure(endurance,comprehension)+STYLES[style],
  journeyAcceptedRevision=row.acceptedRevision;
 if(c.kind==='TAVERN_DRINKING_FINAL_ROUND'){
  if(!ledger||ledger.journeyAcceptedRevision!==journeyAcceptedRevision||
   ledger.preparationClaimedRevision!==preparationClaimedRevision||
   ledger.rounds.length!==2||ledger.rounds.some(round=>round.result!=='won'))
   throw Error('DRINKING_CHALLENGE_FIRST_TWO_REQUIRED');
  return {kind:'TAVERN_DRINKING_FINAL_ROUND',revision,tick,fromTick,host,style,endurance,comprehension,
   draw,target:TARGETS['ho-soo-jin'],score,
   result:score>=TARGETS['ho-soo-jin']?'won':'lost',journeyAcceptedRevision,preparationClaimedRevision};
 }
 if(ledger?.final)throw Error('DRINKING_CHALLENGE_FINAL_COMPLETE');
 if(ledger?.rounds.some(round=>round.result==='lost'))
  throw Error('DRINKING_CHALLENGE_ROUND_LOST');
 if((ledger?.rounds.length??0)>=FIRST_OPPONENTS.length)
  throw Error('DRINKING_CHALLENGE_FIRST_TWO_COMPLETE');
 if(ledger&&(ledger.journeyAcceptedRevision!==journeyAcceptedRevision||
  ledger.preparationClaimedRevision!==preparationClaimedRevision))
  throw Error('DRINKING_CHALLENGE_STATE_INVALID');
 const opponent=FIRST_OPPONENTS[ledger?.rounds.length??0];
 if(!opponent)throw Error('DRINKING_CHALLENGE_FIRST_TWO_COMPLETE');
 const threshold=target(opponent);
 return {kind:'TAVERN_DRINKING_FIRST_ROUND',revision,tick,fromTick,opponent,host,style,
  endurance,comprehension,draw,target:threshold,score,result:score>=threshold?'won':'lost',
  journeyAcceptedRevision,preparationClaimedRevision};
}
/** @param {State} s */
export function assertDrinkingChallenge(s){
 const x=s.drinkingChallenge;if(x===undefined)return;
 const row=s.journeyQuests?.records[DRINKING_CHALLENGE_JOURNEY_ID],
  preparation=s.journeyQuests?.records[DRINKING_CHALLENGE_PREPARATION_ID],
  attributes=s.sourceSystems?.attributeAllocation;
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||
  s.sourceSystems?.format!=='jianghu-main-source-v4'||!attributes||
  !row||!preparation||!exact(x,['version','policy','sourceHash','mapHash','journeyAcceptedRevision',
  'preparationClaimedRevision','rounds','final'])||x.version!==1||
  x.policy!==DRINKING_CHALLENGE_POLICY||x.sourceHash!==SOURCE_SHA256||x.mapHash!==AREA_RULES_SHA256||
  x.journeyAcceptedRevision!==row.acceptedRevision||
  x.preparationClaimedRevision!==preparation.claimedRevision||
  preparation.completedRevision===null||preparation.claimedRevision===null||
  row.acceptedRevision<=preparation.claimedRevision||!Array.isArray(x.rounds)||x.rounds.length>2)
  throw Error('DRINKING_CHALLENGE_STATE_INVALID');
 let previous={revision:row.acceptedRevision,tick:row.acceptedTick};
 for(const [i,r] of x.rounds.entries()){
  const opponent=FIRST_OPPONENTS[i],result=r.score>=target(opponent)?'won':'lost';
  if(!exact(r,['revision','tick','fromTick','opponent','host','style','endurance','comprehension','draw',
   'target','score','result'])||r.opponent!==opponent||
   !int(r.revision,previous.revision+1,s.revision)||!int(r.fromTick,previous.tick,s.logicalTick)||
   r.tick!==r.fromTick+DRINKING_CHALLENGE_ROUND_TICKS||r.host!==DRINKING_CHALLENGE_HOST||
   !hostAt(s,r.fromTick)||!Object.hasOwn(STYLES,r.style)||!int(r.endurance,8,16)||
   !int(r.comprehension,8,16)||r.endurance!==attributes.endurance||
   r.comprehension!==attributes.comprehension||r.draw!==drinkingChallengeDraw(s.seed,r.revision)||
   r.target!==target(opponent)||r.score!==r.draw+composure(r.endurance,r.comprehension)+STYLES[r.style]||
   r.result!==result||(r.result==='lost'&&i!==x.rounds.length-1))
   throw Error('DRINKING_CHALLENGE_STATE_INVALID');
  previous={revision:r.revision,tick:r.tick};
 }
 const firstEvidence=row.evidence.find(e=>e.objectiveId==='beat_the_first_two'),
  finalEvidence=row.evidence.find(e=>e.objectiveId==='face_ho_soo_jin');
 const completedFirst=x.rounds.length===2&&x.rounds.every(round=>round.result==='won');
 if(completedFirst
  ? firstEvidence?.kind!=='TAVERN_DRINKING_FIRST_ROUND'||
    firstEvidence.revision!==x.rounds[1].revision||firstEvidence.tick!==x.rounds[1].tick
  :firstEvidence!==undefined)
  throw Error('DRINKING_CHALLENGE_STATE_INVALID');
 if(x.final){
  const f=x.final,result=f.score>=TARGETS['ho-soo-jin']?'won':'lost';
  if(!completedFirst||!exact(f,['revision','tick','fromTick','host','style','endurance','comprehension',
   'draw','target','score','result'])||!int(f.revision,previous.revision+1,s.revision)||
    !int(f.fromTick,previous.tick,s.logicalTick)||f.tick!==f.fromTick+DRINKING_CHALLENGE_ROUND_TICKS||
    f.host!==DRINKING_CHALLENGE_HOST||!hostAt(s,f.fromTick)||!Object.hasOwn(STYLES,f.style)||
    !int(f.endurance,8,16)||!int(f.comprehension,8,16)||f.endurance!==attributes.endurance||
    f.comprehension!==attributes.comprehension||f.draw!==drinkingChallengeDraw(s.seed,f.revision)||
   f.target!==TARGETS['ho-soo-jin']||
   f.score!==f.draw+composure(f.endurance,f.comprehension)+STYLES[f.style]||f.result!==result||
   finalEvidence?.kind!=='TAVERN_DRINKING_FINAL_ROUND'||finalEvidence.revision!==f.revision||
   finalEvidence.tick!==f.tick)
   throw Error('DRINKING_CHALLENGE_STATE_INVALID');
 }else if(finalEvidence)throw Error('DRINKING_CHALLENGE_STATE_INVALID');
}
/** @param {State} s @param {Command} c @param {Gate} gate */
export function applyDrinkingChallenge(s,c,gate){
 const verified=previewDrinkingChallenge(s,c);
 if(!gate||canonical(gate)!==canonical(verified))throw Error('DRINKING_CHALLENGE_GATE_INVALID');
 const round={revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,host:gate.host,style:gate.style,
  endurance:gate.endurance,comprehension:gate.comprehension,draw:gate.draw,target:gate.target,
  score:gate.score,result:gate.result};
 const old=s.drinkingChallenge;
 if(gate.kind==='TAVERN_DRINKING_FINAL_ROUND'){
  if(!old)throw Error('DRINKING_CHALLENGE_GATE_INVALID');
  s.drinkingChallenge={...old,final:round};s.logicalTick=gate.tick;
  return `Recorded the completed local final round against Ho Soo-Jin (${gate.result}); no wine effect, prize, approval, or authored quest completion granted`;
 }
 const firstRound={...round,opponent:gate.opponent};
 s.drinkingChallenge=old
  ?{...old,rounds:[...old.rounds,firstRound]}
  :{version:1,policy:DRINKING_CHALLENGE_POLICY,sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,
   journeyAcceptedRevision:gate.journeyAcceptedRevision,
   preparationClaimedRevision:gate.preparationClaimedRevision,rounds:[firstRound],final:null};
 s.logicalTick=gate.tick;
 return gate.result==='won'
  ?`Recorded outdrinking the ${gate.opponent} in the bounded local contest; no wine item or effect created`
  :`Recorded losing the ${gate.opponent} round in the bounded local contest; no wine item or effect created`;
}
