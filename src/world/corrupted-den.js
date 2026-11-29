/** Opt-in investigation policy. Unmapped interior is a bounded depth overlay,
 * anchored at the mapped Outpost Clearing, NOT the authored Ancient Den.
 * Evidence is released only from settled, branch-local mechanical receipts. */
import {CANONICAL_PROGRESSION_CATALOG as C,CANONICAL_PROGRESSION_HASH} from './canonical-progression-catalog.js';
import {canonical,safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {isAreaAdjacent} from './geography.js';
import {abilityMovementBlocked} from '../source-systems/ability-catalog.js';
import {playerAction} from '../ai/reviewed-actions.js';
export const DEN_KINDS=Object.freeze(['DEN_ENABLE','DEN_ACCEPT','DEN_DISMISS','DEN_START','DEN_INVESTIGATE','DEN_WITHDRAW','DEN_REPORT']);
export const DEN_POLICY='corrupted-den-investigation-v1', ALPHA_EVENT='nq_bt_alpha';
const SITE=C.site, ENTRY='Eastern Approach', ANCHOR=C.outpost, DEN=C.events[3], ALPHA=C.events[4];
export const DEN_WINDOW=64;
const CLUES=Object.freeze([
 {id:'twisted-growth',brief:'Twisted trees; territorial beasts flee.',text:'Trees twist into impossible shapes; even territorial beasts leave their ranges in flight.'},
 {id:'living-pathways',brief:'Abnormal qi in roots, water and food; flight or mutation.',text:'Qi tastes wrong. Distorted roots, water and consumed vegetation share the same abnormal signature; resistant beasts flee while others show mutation.'},
 {id:'vein-source',brief:'Corrupted spirit vein leaks divine qi into roots, poisoning beasts; seal link.',text:'At the corrupted spirit vein, divine qi is visibly bleeding into the root system. The same signature connects water and plants to the poisoning and mutations of the beasts. This is evidence of a link to the failing seal, not proof of how to repair it.'}
]);
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{revision:number,tick:number}} Stamp */
/** @typedef {'careful'|'press'} Approach */
/** @typedef {{kind:'DEN_ENABLE'|'DEN_ACCEPT'|'DEN_DISMISS'|'DEN_START'|'DEN_WITHDRAW'|'DEN_REPORT',payload:Record<string,never>}|{kind:'DEN_INVESTIGATE',payload:{approach:Approach}}} DenAction */
/** @typedef {Stamp & {fromTick:number,from:string,to:string}} Move */
/** @typedef {Stamp & {index:number,clueId:string,approach:Approach,fromTick:number,hpBefore:number,hpCost:number,hpAfter:number}} Evidence */
/** @typedef {'withdrawn'|'left-route'|'defeat'|'deadline'|'reported'} Reason */
/** @typedef {Stamp & {phase:'completed'|'withdrawn'|'failed',reason:Reason}} Terminal */
/** @typedef {{start:Stamp,deadline:number,entry:Move|null,evidence:Evidence[],exit:Move|null,receipt:(Stamp & {eventId:'nq_bt_den',objectiveId:'follow_the_refugees',sourceRevision:number,evidenceRevisions:number[],exitRevision:number,hpAtReport:number})|null,terminal:Terminal|null}} Run */
/** @typedef {{version:1,policy:typeof DEN_POLICY,catalogHash:string,enabled:Stamp,sourceRevision:number,decision:(Stamp & {choice:'accepted'|'dismissed'})|null,run:Run|null,alphaOffer:(Stamp & {eventId:string,triggerId:string,sourceRevision:number,sourceTick:number})|null}} DenLedger */
/** @typedef {Pick<State,'corruptedDen'|'firstWave'|'actors'|'logicalTick'|'revision'>} ReadState */
/** @returns {never} */ function bad(){throw Error('DEN_STATE_INVALID');}
/** @param {ReadState} s */ const stamp=s=>({revision:safeAdd(s.revision,1),tick:s.logicalTick});
/** @param {ReadState} s @param {string} area */ const local=(s,area)=>s.actors.pc_001.locationId===SITE&&s.actors.pc_001.areaId===area;
/** @param {ReadState} s */ export const denActive=s=>!!s.corruptedDen?.run&&!s.corruptedDen.run.terminal;
/** @param {unknown} x @returns {x is Approach} */ const choice=x=>x==='careful'||x==='press';
/** @param {Approach} a @param {number} index */ const costs=(a,index)=>a==='careful'?{ticks:12,hp:index*2}:{ticks:6,hp:index*5};
/** @param {State} s */ const ready=s=>s.actors.pc_001.alive&&!s.npcCombat?.active&&!s.sourceCombat?.bind&&!s.rpgProgression?.seclusion&&!abilityMovementBlocked(s,'pc_001')&&!s.triggerQuests?.paused&&s.gameMode?.name!=='☕ Lotus Hearth';
/** @param {ReadState} s @param {Stamp} x @param {Stamp} prev */ const valid=(s,x,prev)=>int(x.revision,prev.revision+1,s.revision)&&int(x.tick,prev.tick,s.logicalTick);
/** @param {ReadState} s @param {Move} x @param {Stamp} prev @param {string} from @param {string} to @param {number} deadline */
function checkMove(s,x,prev,from,to,deadline){if(!valid(s,x,prev)||!int(x.fromTick,prev.tick,deadline)||x.tick!==x.fromTick+1||x.tick>deadline||canonical(x)!==canonical({revision:x.revision,tick:x.tick,fromTick:x.fromTick,from,to}))bad();}
/** @param {ReadState} s */
export function assertDen(s){const l=s.corruptedDen;if(l===undefined)return;const offer=s.firstWave?.denOffer;
 if(!offer||!s.firstWave?.run?.witness||!exact(l,['version','policy','catalogHash','enabled','sourceRevision','decision','run','alphaOffer'])||l.version!==1||l.policy!==DEN_POLICY||l.catalogHash!==CANONICAL_PROGRESSION_HASH||l.sourceRevision!==offer.revision||!exact(l.enabled,['revision','tick'])||!valid(s,l.enabled,offer)||!isAreaAdjacent(SITE,ENTRY,ANCHOR))bad();
 const d=l.decision,r=l.run;if(!d){if(d!==null||r!==null||l.alphaOffer!==null)bad();return;}
 if(!exact(d,['revision','tick','choice'])||!valid(s,d,l.enabled)||!['accepted','dismissed'].includes(d.choice))bad();
 if(!r){if(r!==null||l.alphaOffer!==null)bad();return;}
 if(d.choice!=='accepted'||!exact(r,['start','deadline','entry','evidence','exit','receipt','terminal'])||!exact(r.start,['revision','tick'])||!valid(s,r.start,d)||r.deadline!==safeAdd(r.start.tick,DEN_WINDOW)||!Array.isArray(r.evidence)||r.evidence.length>CLUES.length)bad();
 let prev=r.start;if(r.entry){checkMove(s,r.entry,prev,ENTRY,ANCHOR,r.deadline);prev=r.entry;}else if(r.entry!==null||r.evidence.length)bad();
 for(const [i,e] of r.evidence.entries()){if(!choice(e.approach)||!valid(s,e,prev)||!int(e.fromTick,prev.tick,r.deadline)||!int(e.hpBefore,1)||!int(e.hpAfter,1)||!int(e.hpCost,1))bad();const c=costs(e.approach,i+1);if(e.tick!==safeAdd(e.fromTick,c.ticks)||e.tick>r.deadline||e.hpBefore<=c.hp||e.hpCost!==c.hp||canonical(e)!==canonical({revision:e.revision,tick:e.tick,fromTick:e.fromTick,index:i+1,clueId:CLUES[i].id,approach:e.approach,hpBefore:e.hpBefore,hpCost:c.hp,hpAfter:e.hpAfter}))bad();prev=e;}
 if(r.exit){if(r.evidence.length!==CLUES.length)bad();checkMove(s,r.exit,prev,ANCHOR,ENTRY,r.deadline);prev=r.exit;}else if(r.exit!==null)bad();
 const t=r.terminal,w=r.receipt;
 if(t){if(!exact(t,['revision','tick','phase','reason'])||!(valid(s,t,prev)||(t.phase==='failed'&&t.reason==='deadline'&&t.revision===prev.revision&&t.tick===prev.tick)))bad();if(t.phase==='completed'){if(!w||!r.exit||t.reason!=='reported'||w.revision!==t.revision||w.tick!==t.tick||w.tick>r.deadline||!int(w.hpAtReport,1)||canonical(w)!==canonical({revision:w.revision,tick:w.tick,eventId:DEN.eventId,objectiveId:DEN.objectives[0],sourceRevision:l.sourceRevision,evidenceRevisions:r.evidence.map(e=>e.revision),exitRevision:r.exit.revision,hpAtReport:w.hpAtReport}))bad();}else if(w!==null||!(t.phase==='withdrawn'?['withdrawn','left-route'].includes(t.reason):t.phase==='failed'&&['defeat','deadline'].includes(t.reason)))bad();if(t.reason==='deadline'&&t.tick<r.deadline)bad();}
 else if(t!==null||w!==null||!s.actors.pc_001.alive||s.logicalTick>=r.deadline||!local(s,r.exit||!r.entry?ENTRY:ANCHOR))bad();
 const a=l.alphaOffer;if(a){if(!w||!t||t.phase!=='completed'||!valid(s,a,t)||a.tick<=t.tick||canonical(a)!==canonical({revision:a.revision,tick:a.tick,eventId:ALPHA.eventId,triggerId:ALPHA.triggerId,sourceRevision:t.revision,sourceTick:t.tick}))bad();}else if(a!==null)bad();
}
/** @param {State} s @param {Command} c */
export function previewDen(s,c){if(c.origin!=='manual-ui'||c.actorId!=='pc_001'||Object.hasOwn(c,'gmSchema')||!DEN_KINDS.includes(c.kind))throw Error('DEN_PLAYER_REQUIRED');if(!exact(c.payload,c.kind==='DEN_INVESTIGATE'?['approach']:[]))throw Error('DEN_PAYLOAD_INVALID');const l=s.corruptedDen;
 if(c.kind==='DEN_ENABLE'){if(l||!s.firstWave?.denOffer||!s.firstWave.run?.witness)throw Error('DEN_ENABLE_UNAVAILABLE');return;}
 if(!l)throw Error('DEN_NOT_ENABLED');const r=l.run;
 if(c.kind==='DEN_ACCEPT'||c.kind==='DEN_DISMISS'){if(l.decision||!ready(s))throw Error('DEN_DECISION_UNAVAILABLE');return;}
 if(c.kind==='DEN_START'){if(l.decision?.choice!=='accepted'||r||!local(s,ENTRY)||!ready(s)||s.eventProgression?.records.some(x=>x.eventId===C.events[0].eventId&&x.phase==='active'))throw Error('DEN_START_UNAVAILABLE');safeAdd(s.logicalTick,DEN_WINDOW);return;}
 if(!r||r.terminal)throw Error('DEN_NOT_ACTIVE');if(c.kind==='DEN_WITHDRAW')return;if(!ready(s))throw Error('DEN_SCENE_BUSY');
 if(c.kind==='DEN_INVESTIGATE'){if(!choice(c.payload.approach)||!r.entry||r.exit||r.evidence.length>=CLUES.length||!local(s,ANCHOR))throw Error('DEN_INVESTIGATION_UNAVAILABLE');if(safeAdd(s.logicalTick,costs(c.payload.approach,r.evidence.length+1).ticks)>r.deadline)throw Error('DEN_TIME_INSUFFICIENT');return;}
 if(c.kind==='DEN_REPORT'){if(!r.exit||r.evidence.length!==CLUES.length||!local(s,ENTRY))throw Error('DEN_PROOF_REQUIRED');if(safeAdd(s.logicalTick,1)>r.deadline)throw Error('DEN_TIME_INSUFFICIENT');return;}throw Error('DEN_PAYLOAD_INVALID');}
/** @param {State} s @param {Run} r @param {Terminal['phase']} phase @param {Reason} reason */
const close=(s,r,phase,reason)=>{r.terminal={...stamp(s),phase,reason};};
/** @param {State} s @param {Command} c */
export function applyDen(s,c){previewDen(s,c);if(c.kind==='DEN_ENABLE'){s.corruptedDen={version:1,policy:DEN_POLICY,catalogHash:CANONICAL_PROGRESSION_HASH,enabled:stamp(s),sourceRevision:/** @type {NonNullable<NonNullable<State['firstWave']>['denOffer']>} */(s.firstWave?.denOffer).revision,decision:null,run:null,alphaOffer:null};return 'Optional investigation policy enabled; no evidence discovered.';}
 const l=/** @type {DenLedger} */(s.corruptedDen);if(c.kind==='DEN_ACCEPT'||c.kind==='DEN_DISMISS'){l.decision={...stamp(s),choice:c.kind==='DEN_ACCEPT'?'accepted':'dismissed'};return c.kind==='DEN_ACCEPT'?'Accepted optional forest expedition. Begin at Eastern Approach.':'Declined the optional expedition.';}
 if(c.kind==='DEN_START'){l.run={start:stamp(s),deadline:safeAdd(s.logicalTick,DEN_WINDOW),entry:null,evidence:[],exit:null,receipt:null,terminal:null};return 'Expedition began voluntarily. Move along the existing route to Outpost Clearing; the unmapped interior is represented by an investigation overlay, not a new map area.';}
 const r=/** @type {Run} */(l.run);if(c.kind==='DEN_WITHDRAW'){close(s,r,'withdrawn','withdrawn');return 'Withdrew; firsthand observations and harm remain, but no event completion.';}
 if(c.kind==='DEN_INVESTIGATE'){const a=/** @type {Approach} */(c.payload.approach),cost=costs(a,r.evidence.length+1),p=s.actors.pc_001;s.logicalTick=safeAdd(s.logicalTick,cost.ticks);p.hp=Math.max(0,p.hp-cost.hp);p.alive=p.hp>0;return 'Attempted the next investigation stage.';}
 s.logicalTick=safeAdd(s.logicalTick,1);return 'Attempted to report and interpret the collected evidence.';
}
/** @param {State} before @param {State} s @param {Command} c */
export function advanceDen(before,s,c){const l=s.corruptedDen,r=l?.run,old=before.corruptedDen?.run;if(!l||!r||!old)return '';const p=s.actors.pc_001;
 if(!r.terminal){if(!p.alive){close(s,r,'failed','defeat');return '; Investigation failed: incapacitated.';}
  const area=r.exit||!r.entry?ENTRY:ANCHOR;if(!local(s,area)){const movement=c.kind==='MOVE_AREA'&&c.actorId==='pc_001'&&playerAction(c)&&s.logicalTick===before.logicalTick+1&&s.logicalTick<=r.deadline;
   if(!r.entry&&local(before,ENTRY)&&local(s,ANCHOR)&&movement)r.entry={...stamp(s),fromTick:before.logicalTick,from:ENTRY,to:ANCHOR};
   else if(r.entry&&!r.exit&&r.evidence.length===CLUES.length&&local(before,ANCHOR)&&local(s,ENTRY)&&movement)r.exit={...stamp(s),fromTick:before.logicalTick,from:ANCHOR,to:ENTRY};
   else {close(s,r,'withdrawn','left-route');return '; Left the investigation route; no completion.';}}
  if(c.kind==='DEN_INVESTIGATE'){const a=/** @type {Approach} */(c.payload.approach),index=r.evidence.length+1,cost=costs(a,index);if(before.actors.pc_001.hp<=cost.hp){close(s,r,'failed','defeat');return '; Investigation failed during exposure.';}if(!r.entry||r.exit||index>CLUES.length||s.logicalTick!==before.logicalTick+cost.ticks||s.logicalTick>r.deadline)throw Error('DEN_SETTLEMENT_INVALID');r.evidence.push({...stamp(s),index,clueId:CLUES[index-1].id,approach:a,fromTick:before.logicalTick,hpBefore:before.actors.pc_001.hp,hpCost:cost.hp,hpAfter:p.hp});
   // At exact deadline an observation may be retained, but no further action is possible.
   if(s.logicalTick>=r.deadline)close(s,r,'failed','deadline');return '; Firsthand observation '+index+' recorded in the branch investigation journal.';}
  if(c.kind==='DEN_REPORT'){if(!r.exit||r.evidence.length!==CLUES.length||s.logicalTick!==before.logicalTick+1||s.logicalTick>r.deadline)throw Error('DEN_REPORT_SETTLEMENT_INVALID');r.receipt={...stamp(s),eventId:'nq_bt_den',objectiveId:'follow_the_refugees',sourceRevision:l.sourceRevision,evidenceRevisions:r.evidence.map(e=>e.revision),exitRevision:r.exit.revision,hpAtReport:p.hp};close(s,r,'completed','reported');return '; Verified investigation completed and findings reported alive. No reward or automatic future commitment.';}
  if(s.logicalTick>=r.deadline){close(s,r,'failed','deadline');return '; Expedition deadline elapsed; retained discoveries, no completion.';}return '';}
 if(r.terminal.phase==='completed'&&!l.alphaOffer&&old.terminal?.phase==='completed'&&c.actorId==='pc_001'&&playerAction(c)&&!c.kind.startsWith('CREATOR_')&&c.kind!=='ADMIN_GRANT'&&s.logicalTick>before.logicalTick&&p.alive&&!s.triggerQuests?.paused&&s.gameMode?.name!=='☕ Lotus Hearth'){l.alphaOffer={...stamp(s),eventId:ALPHA.eventId,triggerId:ALPHA.triggerId,sourceRevision:r.terminal.revision,sourceTick:r.terminal.tick};return '; Verified investigation opened an optional next-event lead; its encounter is not yet implemented.';}return '';}
/** @param {ReadState} s */
export function corruptedDenView(s){if(!s.firstWave?.denOffer)return null;const l=s.corruptedDen,r=l?.run,phase=r?.terminal?.phase??(r?(r.exit?'report-ready':!r.entry?'approach':r.evidence.length===CLUES.length?'return':'investigate'):l?.decision?.choice??(l?'offered':'unlocked'));return {phase,enabled:!!l,localEntry:local(s,ENTRY),localAnchor:local(s,ANCHOR),reason:r?.terminal?.reason??null,remaining:r&&!r.terminal?Math.max(0,r.deadline-s.logicalTick):null,evidence:r?.evidence.map(e=>({id:e.clueId,revision:e.revision,tick:e.tick,brief:CLUES[e.index-1].brief,text:CLUES[e.index-1].text}))??[],choices:phase==='investigate'?[{approach:'careful',...costs('careful',(r?.evidence.length??0)+1)},{approach:'press',...costs('press',(r?.evidence.length??0)+1)}]:[],completed:!!r?.receipt,alphaUnlocked:!!l?.alphaOffer};}
