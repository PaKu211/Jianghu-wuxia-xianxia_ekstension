/** Explicit opt-in local negotiation. Camp is an overlay at the mapped Outpost
 * Clearing, not a new authored node. The unnamed Core Formation alpha is a
 * scene participant, not a recruitable or editable NPC. Only settled actions
 * record communications; future outcomes and alliance assets are not granted. */
import {CANONICAL_PROGRESSION_CATALOG as C,CANONICAL_PROGRESSION_HASH} from './canonical-progression-catalog.js';
import {canonical,safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';
import {abilityMovementBlocked} from '../source-systems/ability-catalog.js';
export const ALPHA_POLICY='alpha-plea-negotiation-v1',CLEANSING_EVENT='nq_bt_cleansing',ALPHA_WINDOW=48;
export const ALPHA_KINDS=Object.freeze(['ALPHA_ENABLE','ALPHA_ACCEPT','ALPHA_DISMISS','ALPHA_START','ALPHA_TRUCE','ALPHA_HEAR','ALPHA_HEAR_HALL','ALPHA_PLAN','ALPHA_DEFER','ALPHA_RESUME','ALPHA_REFUSE','ALPHA_BREAK_TRUCE','ALPHA_ATTEST','ALPHA_RETRACT']);
const A=C.events[4],N=C.events[5],SITE=C.site,CAMP=C.outpost;
const alphaSpeech='Through qi resonance, the Core Formation alpha says the forest beasts are refugees, not invaders. It asks for the corrupted vein to be healed rather than destroyed, offering forest knowledge and possible cooperation conditionally. Healing requires rare alchemy ingredients and risks divine-corruption exposure.';
const hallSpeech='The Hall objects: destroying the vein would stop the tide permanently but kill the forest for miles. The Hall favors destruction rather than risking healing.';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{revision:number,tick:number}} Stamp */
/** @typedef {'respectful'|'demanding'} Stance */
/** @typedef {'heal'|'destroy'} Plan */
/** @typedef {{kind:'ALPHA_TRUCE',payload:{stance:Stance}}|{kind:'ALPHA_PLAN',payload:{plan:Plan}}|{kind:'ALPHA_HEAR_HALL',payload:{npc:string}}|{kind:'ALPHA_ENABLE'|'ALPHA_ACCEPT'|'ALPHA_DISMISS'|'ALPHA_START'|'ALPHA_HEAR'|'ALPHA_DEFER'|'ALPHA_RESUME'|'ALPHA_REFUSE'|'ALPHA_BREAK_TRUCE'|'ALPHA_ATTEST'|'ALPHA_RETRACT',payload:Record<string,never>}} AlphaAction */
/** @typedef {Stamp & {fromTick:number,stance:Stance,response:'accepted'|'refused',draw:number}} Truce */
/** @typedef {Stamp & {fromTick:number,speaker:'alpha'|'hall',npc:string|null}} Speech */
/** @typedef {'completed'|'refused'|'broken'|'failed'} TerminalPhase */
/** @typedef {'committed'|'player-refused'|'alpha-refused'|'hostility'|'left-camp'|'defeat'|'deadline'} Reason */
/** @typedef {Stamp & {phase:TerminalPhase,reason:Reason}} Terminal */
/** @typedef {Stamp & {fromTick:number,eventId:'nq_bt_alpha',objectives:string[],sourceRevision:number,truceRevision:number,communicationRevisions:number[],plan:Plan,alphaResponse:'conditional-cooperation'|'objects-no-alliance',hpAtCommit:number}} Receipt */
/** @typedef {{start:Stamp,deadline:number,truce:Truce|null,speech:Speech[],deferrals:(Stamp & {choice:'defer'|'resume'})[],receipt:Receipt|null,terminal:Terminal|null}} Encounter */
/** @typedef {{version:1,policy:typeof ALPHA_POLICY,catalogHash:string,enabled:Stamp,sourceRevision:number,decision:(Stamp & {choice:'accepted'|'dismissed'})|null,encounter:Encounter|null,story:Stamp|null,cleansingOffer:(Stamp & {eventId:string,triggerId:string,sourceRevision:number,sourceTick:number,plan:Plan})|null}} AlphaLedger */
/** @typedef {Pick<State,'alphaPlea'|'corruptedDen'|'actors'|'logicalTick'|'revision'|'seed'>} ReadState */
/** @param {ReadState} s */ const stamp=s=>({revision:safeAdd(s.revision,1),tick:s.logicalTick});
/** @param {ReadState} s */ const local=s=>s.actors.pc_001.locationId===SITE&&s.actors.pc_001.areaId===CAMP;
/** @param {State} s */ const ready=s=>s.actors.pc_001.alive&&!s.npcCombat?.active&&!s.sourceCombat?.bind&&!s.rpgProgression?.seclusion&&!abilityMovementBlocked(s,'pc_001')&&!s.triggerQuests?.paused&&s.gameMode?.name!=='☕ Lotus Hearth';
/** @param {ReadState} s */ const eligible=s=>!!s.corruptedDen?.alphaOffer&&s.corruptedDen.run?.terminal?.phase==='completed'&&s.corruptedDen.run.receipt?.eventId==='nq_bt_den'&&s.corruptedDen.alphaOffer.sourceRevision===s.corruptedDen.run.receipt.revision;
/** @param {ReadState} s */ export const alphaActive=s=>!!s.alphaPlea?.encounter&&!s.alphaPlea.encounter.terminal;
/** @param {Encounter} e */ const deferred=e=>e.deferrals.at(-1)?.choice==='defer';
/** @param {ReadState} s @param {Stamp} start */ export function alphaDraw(s,start){let h=2166136261;for(const c of `${s.seed}|${start.revision}|${ALPHA_POLICY}`){h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;}return h%100;}
/** @param {Stance} stance @param {number} draw */ const response=(stance,draw)=>stance==='respectful'&&draw<90?'accepted':'refused';
/** @param {Plan} plan */ const planResponse=plan=>plan==='heal'?'conditional-cooperation':'objects-no-alliance';
/** @param {unknown} v @returns {v is Plan} */ const planValid=v=>v==='heal'||v==='destroy';
/** @param {unknown} v @returns {v is Stance} */ const stanceValid=v=>v==='respectful'||v==='demanding';
/** @param {ReadState} s @param {Stamp} a @param {Stamp} b */ const valid=(s,a,b)=>int(a.revision,b.revision+1,s.revision)&&int(a.tick,b.tick,s.logicalTick);
/** @returns {never} */ function bad(){throw Error('ALPHA_STATE_INVALID');}
/** @param {ReadState} s */ export function assertAlpha(s){
 const l=s.alphaPlea;if(l===undefined)return;const offer=s.corruptedDen?.alphaOffer;
 if(!eligible(s)||!offer||!exact(l,['version','policy','catalogHash','enabled','sourceRevision','decision','encounter','story','cleansingOffer'])||l.version!==1||l.policy!==ALPHA_POLICY||l.catalogHash!==CANONICAL_PROGRESSION_HASH||l.sourceRevision!==offer.revision||!exact(l.enabled,['revision','tick'])||!valid(s,l.enabled,offer))bad();
 const d=l.decision,e=l.encounter,story=l.story;if(d){if(!exact(d,['revision','tick','choice'])||!valid(s,d,l.enabled)||!['accepted','dismissed'].includes(d.choice))bad();}else if(d!==null||e!==null||story!==null||l.cleansingOffer!==null)bad();
 if(story){if(!d||!exact(story,['revision','tick'])||!valid(s,story,e?.terminal??d)||e&&!e.terminal||e?.receipt)bad();}else if(story!==null)bad();
 if(!e){if(e!==null||l.cleansingOffer!==null)bad();return;}
 if(!d||d.choice!=='accepted'||!exact(e,['start','deadline','truce','speech','deferrals','receipt','terminal'])||!exact(e.start,['revision','tick'])||!valid(s,e.start,d)||e.deadline!==safeAdd(e.start.tick,ALPHA_WINDOW)||!Array.isArray(e.speech)||e.speech.length>2||!Array.isArray(e.deferrals)||e.deferrals.length>12)bad();
 let prev=e.start;const t=e.truce;if(t){if(!exact(t,['revision','tick','fromTick','stance','response','draw'])||!valid(s,t,prev)||!int(t.fromTick,prev.tick,e.deadline-2)||t.tick!==t.fromTick+2||t.tick>e.deadline||!stanceValid(t.stance)||t.draw!==alphaDraw(s,e.start)||t.response!==response(t.stance,t.draw))bad();prev=t;}else if(t!==null)bad();
 if(e.speech.length&&t?.response!=='accepted')bad();for(const [i,x] of e.speech.entries()){if(!exact(x,['revision','tick','fromTick','speaker','npc'])||!valid(s,x,prev)||!int(x.fromTick,prev.tick,e.deadline-2)||x.tick!==x.fromTick+2||x.tick>e.deadline||x.speaker!==(i===0?'alpha':'hall')||(i===0?x.npc!==null:typeof x.npc!=='string'||!C.contacts.includes(x.npc)||npcPositionAt(x.npc,x.fromTick,{seed:s.seed})?.locationId!==SITE||npcPositionAt(x.npc,x.fromTick,{seed:s.seed})?.areaId!==CAMP))bad();prev=x;}
 if(e.deferrals.length&&e.speech.length!==2)bad();for(const [i,x] of e.deferrals.entries()){if(!exact(x,['revision','tick','choice'])||!valid(s,x,prev)||x.tick>e.deadline||x.choice!==(i%2===0?'defer':'resume'))bad();prev=x;}
 const end=e.terminal,r=e.receipt;if(end){if(!exact(end,['revision','tick','phase','reason'])||!(valid(s,end,prev)||(end.revision===prev.revision&&end.tick===prev.tick&&(end.reason==='deadline'||end.reason==='alpha-refused'))))bad();
  if(end.phase==='completed'){if(!r||!t||t.response!=='accepted'||e.speech.length!==2||deferred(e)||end.reason!=='committed'||r.revision!==end.revision||r.tick!==end.tick||!int(r.fromTick,prev.tick,e.deadline-1)||r.tick!==r.fromTick+1||r.tick>e.deadline||!planValid(r.plan)||!int(r.hpAtCommit,1)||canonical(r)!==canonical({revision:r.revision,tick:r.tick,fromTick:r.fromTick,eventId:A.eventId,objectives:A.objectives,sourceRevision:l.sourceRevision,truceRevision:t.revision,communicationRevisions:e.speech.map(x=>x.revision),plan:r.plan,alphaResponse:planResponse(r.plan),hpAtCommit:r.hpAtCommit}))bad();}
  else if(r!==null||!(end.phase==='refused'?end.reason==='player-refused'||end.reason==='alpha-refused'&&t?.response==='refused':end.phase==='broken'?['hostility','left-camp'].includes(end.reason):end.phase==='failed'&&['defeat','deadline'].includes(end.reason)))bad();
  if(end.reason==='deadline'&&end.tick<e.deadline)bad();if(t?.response==='refused'&&end.reason!=='alpha-refused')bad();
 }else if(end!==null||r!==null||t?.response==='refused'||!local(s)||!s.actors.pc_001.alive||s.logicalTick>=e.deadline)bad();
 const n=l.cleansingOffer;if(n){if(!r||!end||end.phase!=='completed'||!valid(s,n,end)||n.tick<=end.tick||canonical(n)!==canonical({revision:n.revision,tick:n.tick,eventId:N.eventId,triggerId:N.triggerId,sourceRevision:r.revision,sourceTick:r.tick,plan:r.plan}))bad();}else if(n!==null)bad();
}
/** @param {State} s @param {Command} c */ export function previewAlpha(s,c){
 if(c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!ALPHA_KINDS.includes(c.kind))throw Error('ALPHA_PLAYER_REQUIRED');
 if(!exact(c.payload,c.kind==='ALPHA_TRUCE'?['stance']:c.kind==='ALPHA_HEAR_HALL'?['npc']:c.kind==='ALPHA_PLAN'?['plan']:[]))throw Error('ALPHA_PAYLOAD_INVALID');
 const l=s.alphaPlea;if(c.kind==='ALPHA_ENABLE'){if(l||!eligible(s))throw Error('ALPHA_ENABLE_UNAVAILABLE');return;}
 if(!l)throw Error('ALPHA_NOT_ENABLED');const e=l.encounter;
 if(c.kind==='ALPHA_ACCEPT'||c.kind==='ALPHA_DISMISS'){if(l.decision||!ready(s))throw Error('ALPHA_DECISION_UNAVAILABLE');return;}
 if(c.kind==='ALPHA_ATTEST'){if(!l.decision||l.story||e&&!e.terminal||e?.receipt)throw Error('ALPHA_STORY_UNAVAILABLE');return;}
 if(c.kind==='ALPHA_RETRACT'){if(!l.story)throw Error('ALPHA_STORY_UNAVAILABLE');return;}
 if(c.kind==='ALPHA_START'){if(l.decision?.choice!=='accepted'||l.story||e||!local(s)||!ready(s)||s.eventProgression?.records.some(x=>x.eventId===C.events[0].eventId&&x.phase==='active'))throw Error('ALPHA_START_UNAVAILABLE');safeAdd(s.logicalTick,ALPHA_WINDOW);return;}
 if(!e||e.terminal)throw Error('ALPHA_NOT_ACTIVE');if(c.kind==='ALPHA_REFUSE'||c.kind==='ALPHA_BREAK_TRUCE'){if(c.kind==='ALPHA_BREAK_TRUCE'&&e.truce?.response!=='accepted')throw Error('ALPHA_TRUCE_REQUIRED');return;}
 if(!ready(s)||!local(s))throw Error('ALPHA_SCENE_BUSY');
 let dt=0;
 if(c.kind==='ALPHA_TRUCE'){if(e.truce||!stanceValid(c.payload.stance))throw Error('ALPHA_TRUCE_UNAVAILABLE');dt=2;}
 else if(c.kind==='ALPHA_HEAR'){if(e.truce?.response!=='accepted'||e.speech.length!==0)throw Error('ALPHA_COMMUNICATION_UNAVAILABLE');dt=2;}
 else if(c.kind==='ALPHA_HEAR_HALL'){if(e.speech.length!==1||typeof c.payload.npc!=='string'||!C.contacts.includes(c.payload.npc)||!localScheduledNPCs(s,{limit:32}).some(n=>n.name===c.payload.npc))throw Error('ALPHA_HALL_UNAVAILABLE');dt=2;}
 else if(c.kind==='ALPHA_PLAN'){if(e.speech.length!==2||deferred(e)||!planValid(c.payload.plan))throw Error('ALPHA_PLAN_UNAVAILABLE');dt=1;}
 else if(c.kind==='ALPHA_DEFER'||c.kind==='ALPHA_RESUME'){if(e.speech.length!==2||e.deferrals.length>=12||deferred(e)!==(c.kind==='ALPHA_RESUME'))throw Error('ALPHA_DEFERRAL_UNAVAILABLE');}
 else throw Error('ALPHA_PAYLOAD_INVALID');
 if(safeAdd(s.logicalTick,dt)>e.deadline)throw Error('ALPHA_TIME_INSUFFICIENT');
}
/** @param {State} s @param {Encounter} e @param {TerminalPhase} phase @param {Reason} reason */ const close=(s,e,phase,reason)=>{e.terminal={...stamp(s),phase,reason};};
/** @param {State} s @param {Command} c */ export function applyAlpha(s,c){previewAlpha(s,c);
 if(c.kind==='ALPHA_ENABLE'){s.alphaPlea={version:1,policy:ALPHA_POLICY,catalogHash:CANONICAL_PROGRESSION_HASH,enabled:stamp(s),sourceRevision:/** @type {NonNullable<NonNullable<State['corruptedDen']>['alphaOffer']>} */(s.corruptedDen?.alphaOffer).revision,decision:null,encounter:null,story:null,cleansingOffer:null};return 'Optional negotiation policy enabled.';}
 const l=/** @type {AlphaLedger} */(s.alphaPlea);
 if(c.kind==='ALPHA_ACCEPT'||c.kind==='ALPHA_DISMISS'){l.decision={...stamp(s),choice:c.kind==='ALPHA_ACCEPT'?'accepted':'dismissed'};return 'Optional encounter decision recorded.';}
 if(c.kind==='ALPHA_ATTEST'||c.kind==='ALPHA_RETRACT'){l.story=c.kind==='ALPHA_ATTEST'?stamp(s):null;return 'Story-only confirmation changed; no mechanical event completion.';}
 if(c.kind==='ALPHA_START'){l.encounter={start:stamp(s),deadline:safeAdd(s.logicalTick,ALPHA_WINDOW),truce:null,speech:[],deferrals:[],receipt:null,terminal:null};return 'An unnamed intelligent alpha approaches the camp overlay; no truce or alliance assumed.';}
 const e=/** @type {Encounter} */(l.encounter);
 if(c.kind==='ALPHA_REFUSE'||c.kind==='ALPHA_BREAK_TRUCE'){close(s,e,c.kind==='ALPHA_REFUSE'?'refused':'broken',c.kind==='ALPHA_REFUSE'?'player-refused':'hostility');return 'Encounter closed without completion.';}
 if(c.kind==='ALPHA_DEFER'||c.kind==='ALPHA_RESUME'){e.deferrals.push({...stamp(s),choice:c.kind==='ALPHA_DEFER'?'defer':'resume'});return 'Plan decision timing changed; deadline continues.';}
 s.logicalTick=safeAdd(s.logicalTick,c.kind==='ALPHA_PLAN'?1:2);return 'Negotiation action submitted for settlement.';
}
const hostile=new Set(['ATTACK','COMBAT_CAST','COMBAT_EQUIPPED_ATTACK','NPC_COMBAT_BEGIN','NPC_GROUP_BEGIN','QUEST_FRONTIER_BEGIN','NPC_COMBAT_STRIKE','STUDIO_CAST_TARGET','SOURCE_ACTIVATE_ABILITY','SPAR_TRAINING']);
/** @param {State} before @param {State} s @param {Command} c */ export function advanceAlpha(before,s,c){const l=s.alphaPlea,e=l?.encounter,old=before.alphaPlea?.encounter;if(!l||!e||!old)return '';const p=s.actors.pc_001;
 if(!e.terminal){if(!p.alive){close(s,e,'failed','defeat');return '; Encounter failed: incapacitated.';}
  if(!local(s)){close(s,e,'broken','left-camp');return '; Encounter ended after leaving camp.';}
  if((c.actorId==='pc_001'&&(hostile.has(c.kind)||c.kind==='ABILITY_EXECUTE'&&typeof c.payload.targetId==='string'&&c.payload.targetId!=='pc_001'))||s.npcCombat?.active||s.sourceCombat?.bind){close(s,e,'broken','hostility');return '; Truce broken by combat or threatening action.';}
  if(c.kind==='ALPHA_TRUCE'){if(s.logicalTick!==before.logicalTick+2||s.logicalTick>e.deadline)throw Error('ALPHA_SETTLEMENT_INVALID');const stance=/** @type {Stance} */(c.payload.stance),draw=alphaDraw(s,e.start);e.truce={...stamp(s),fromTick:before.logicalTick,stance,draw,response:response(stance,draw)};if(e.truce.response==='refused'){close(s,e,'refused','alpha-refused');return '; Alpha refused the proposed truce.';}}
  if(c.kind==='ALPHA_HEAR'||c.kind==='ALPHA_HEAR_HALL'){if(s.logicalTick!==before.logicalTick+2||s.logicalTick>e.deadline)throw Error('ALPHA_SETTLEMENT_INVALID');e.speech.push({...stamp(s),fromTick:before.logicalTick,speaker:c.kind==='ALPHA_HEAR'?'alpha':'hall',npc:c.kind==='ALPHA_HEAR'?null:String(c.payload.npc)});}
  if(c.kind==='ALPHA_PLAN'){if(s.logicalTick!==before.logicalTick+1||s.logicalTick>e.deadline||!e.truce||e.speech.length!==2||deferred(e))throw Error('ALPHA_SETTLEMENT_INVALID');const plan=/** @type {Plan} */(c.payload.plan);e.receipt={...stamp(s),fromTick:before.logicalTick,eventId:'nq_bt_alpha',objectives:[...A.objectives],sourceRevision:l.sourceRevision,truceRevision:e.truce.revision,communicationRevisions:e.speech.map(x=>x.revision),plan,alphaResponse:planResponse(plan),hpAtCommit:p.hp};close(s,e,'completed','committed');return '; Both perspectives heard; explicit plan committed. No automatic alliance or cleansing.';}
  if(s.logicalTick>=e.deadline){close(s,e,'failed','deadline');return '; Negotiation window elapsed; no completion.';}return '';}
 if(e.receipt&&old.receipt&&!l.cleansingOffer&&c.actorId==='pc_001'&&c.origin==='manual-ui'&&!c.kind.startsWith('CREATOR_')&&c.kind!=='ADMIN_GRANT'&&s.logicalTick>before.logicalTick&&p.alive&&!s.triggerQuests?.paused&&s.gameMode?.name!=='☕ Lotus Hearth'){l.cleansingOffer={...stamp(s),eventId:N.eventId,triggerId:N.triggerId,sourceRevision:e.receipt.revision,sourceTick:e.receipt.tick,plan:e.receipt.plan};return '; Verified negotiation opened a subsequent optional lead; execution not implemented.';}return '';
}
/** @param {ReadState} s */ export function alphaPleaView(s){if(!eligible(s))return null;const l=s.alphaPlea,e=l?.encounter,phase=e?.terminal?.phase??(e?(!e.truce?'approach':e.speech.length===0?'hear-alpha':e.speech.length===1?'hear-hall':deferred(e)?'deferred':'choose-plan'):l?.decision?.choice??(l?'offered':'unlocked'));
 return {phase,enabled:!!l,localCamp:local(s),reason:e?.terminal?.reason??null,remaining:e&&!e.terminal?Math.max(0,e.deadline-s.logicalTick):null,truce:e?.truce?.response??null,truceActive:!!e&&!e.terminal&&e.truce?.response==='accepted',truceText:e?.truce?(e.truce.response==='accepted'?'The alpha agreed to speak with qi banked low. No allegiance was pledged.':'The alpha refused the terms and withdrew rather than submit.'):null,storyOnly:!!l?.story,communications:e?.speech.map(x=>({speaker:x.speaker,npc:x.npc,revision:x.revision,tick:x.tick,text:x.speaker==='alpha'?alphaSpeech:hallSpeech}))??[],plan:e?.receipt?.plan??null,alphaResponse:e?.receipt?.alphaResponse??null,completed:!!e?.receipt,cleansingUnlocked:!!l?.cleansingOffer};}
