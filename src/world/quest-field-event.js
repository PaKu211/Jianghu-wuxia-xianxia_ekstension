/** A reviewed local field event, not a general source script interpreter.
 * Costs are engine balancing; no animal actor, cure, faction change, initiation
 * or global explanation is asserted. Both surveys and explicit work are required. */
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {RESOLUTION_FIELD_EVENTS,RESOLUTION_FIELD_HASH} from './quest-resolution-catalog.js';
import {abilityMovementBlocked} from '../source-systems/ability-catalog.js';
export const BEAST_TIDE_QUEST='Beast Tide Rising',BEAST_SITE='Spirit Beast Forest',BEAST_WITNESS='Eastern Approach',BEAST_OUTPOST='Outpost Clearing';
export const FIELD_EVENT_KINDS=Object.freeze(['QUEST_FIELD_EVENT_HELP']);
export const FIELD_HELP=Object.freeze({supplies:Object.freeze({label:'Carry relief supplies',ticks:8,hp:2}),path:Object.freeze({label:'Clear a safe passage',ticks:12,hp:0})});
/** @typedef {keyof typeof FIELD_HELP} HelpChoice */
/** @typedef {{kind:'QUEST_FIELD_EVENT_HELP',payload:{questId:string,choice:HelpChoice}}} FieldEventAction */
/** @typedef {{policy:'local-relief-v1',eventId:string,location:string,area:string,witnessRevision:number,outpostRevision:number,choice:HelpChoice,fromTick:number,tick:number,revision:number,hpBefore:number,hpCost:number}} FieldEventReceipt */
/** @typedef {import('./quest-resolution.js').ResolutionState} State */
/** @typedef {import('./quest-resolution.js').ResolutionRow} Row */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
const rule=RESOLUTION_FIELD_EVENTS.find(r=>r.id===BEAST_TIDE_QUEST);
if(!rule||rule.objectives.length!==1||rule.objectives[0].id!=='witness_the_wrongness'||rule.objectives[0].eventId!=='nq_bt_rising')throw Error('QUEST_FIELD_SOURCE_DRIFT');
const objective='witness_the_wrongness',event='nq_bt_rising';
/** @param {State} s */
const prepared=s=>s.triggerQuests?.records.find(r=>r.questId===BEAST_TIDE_QUEST&&r.status==='prepared');
/** @param {State} s */
const record=s=>s.questResolution?.records.find(r=>r.questId===BEAST_TIDE_QUEST);
/** @param {unknown} v @returns {v is HelpChoice} */
const choice=v=>typeof v==='string'&&Object.hasOwn(FIELD_HELP,v);
/** Local event status, not narrative claims or unrelated authored opening status.
 * The other source guard (Beast Hall initiation) currently has no mechanical
 * producer. It remains explicitly deferred, never marked complete by this pilot.
 * @param {State} s @param {string} id @param {number} revision */
export function fieldEventCompletedBefore(s,id,revision){const e=record(s)?.fieldEvent;return !!e&&e.eventId===id&&e.revision<revision;}
/** @param {State} s @param {Command} c */
export function previewFieldEvent(s,c){
 if(c.kind!=='QUEST_FIELD_EVENT_HELP'||c.origin!=='manual-ui'||c.actorId!=='pc_001'||Object.hasOwn(c,'gmSchema'))throw Error('QUEST_FIELD_PLAYER_REQUIRED');
 if(!exact(c.payload,['questId','choice'])||c.payload.questId!==BEAST_TIDE_QUEST||!choice(c.payload.choice))throw Error('QUEST_FIELD_PAYLOAD_INVALID');
 const r=prepared(s),p=s.actors.pc_001;
 if(!s.triggerQuests?.fieldEvents||!r?.closed)throw Error('QUEST_FIELD_PREPARATION_REQUIRED');
 if(record(s))throw Error('QUEST_FIELD_ALREADY_RECORDED');
 if(p.locationId!==BEAST_SITE||p.areaId!==BEAST_OUTPOST)throw Error('QUEST_FIELD_OUTPOST_REQUIRED');
 if(!p.alive||p.hp*2<=p.maxHp||p.meridianIntegrity<70||s.npcCombat?.active||s.sourceCombat?.bind||s.sourceStatuses?.burn||s.sourceStatuses?.frost||s.rpgProgression?.seclusion||abilityMovementBlocked(s,'pc_001'))throw Error('QUEST_FIELD_SCENE_BUSY');
 const d=FIELD_HELP[c.payload.choice];if(p.hp<=d.hp)throw Error('QUEST_FIELD_VITALITY_REQUIRED');safeAdd(s.logicalTick,d.ticks);
}
/** @param {State} s @param {Command} c */
export function applyFieldEvent(s,c){
 previewFieldEvent(s,c);const p=s.actors.pc_001,prep=prepared(s),w=prep?.evidence.find(e=>e.index===0),o=prep?.evidence.find(e=>e.index===1);
 if(!w||!o)throw Error('QUEST_FIELD_PREPARATION_REQUIRED');
 const k=/** @type {HelpChoice} */(c.payload.choice),d=FIELD_HELP[k],fromTick=s.logicalTick,hpBefore=p.hp,revision=safeAdd(s.revision,1);
 s.logicalTick=safeAdd(fromTick,d.ticks);p.hp-=d.hp;
 const at={revision,tick:s.logicalTick};const l=s.questResolution??(s.questResolution={version:1,catalogHash:RESOLUTION_FIELD_HASH,records:[]});l.catalogHash=RESOLUTION_FIELD_HASH;
 l.records.push({questId:BEAST_TIDE_QUEST,objectives:[{...at,objectiveId:objective,kind:'field-event'}],trial:null,fieldEvent:{...at,policy:'local-relief-v1',eventId:event,location:BEAST_SITE,area:BEAST_OUTPOST,witnessRevision:w.revision,outpostRevision:o.revision,choice:k,fromTick,hpBefore,hpCost:d.hp}});
 return `Witnessed unusual migration and assisted Beast Hall at the outpost: ${d.label}, ${d.ticks} ticks, ${d.hp} HP. Opening event completed; cause remains unknown. No automatic reward, beast bond or global resolution.`;
}
/** @param {State} s @param {Row} r */
export function assertFieldEvent(s,r){
 const x=r.fieldEvent,bad=()=>{throw Error('QUEST_FIELD_EVENT_STATE_INVALID');};
 if(r.questId!==BEAST_TIDE_QUEST){if(Object.hasOwn(r,'fieldEvent')||r.objectives.some(o=>o.kind==='field-event'))bad();return;}
 if(!x){if(Object.hasOwn(r,'fieldEvent')||r.objectives.some(o=>o.kind!=='player-attested'))bad();return;}
 const prep=prepared(s),w=prep?.evidence.find(e=>e.index===0),o=prep?.evidence.find(e=>e.index===1),receipt=r.objectives[0];
 if(!s.triggerQuests?.fieldEvents||s.questResolution?.catalogHash!==RESOLUTION_FIELD_HASH||!prep?.closed||!w||!o||r.trial!==null||r.mineral||r.seal||r.expedition||r.objectives.length!==1||!exact(x,['policy','eventId','location','area','witnessRevision','outpostRevision','choice','fromTick','tick','revision','hpBefore','hpCost'])||x.policy!=='local-relief-v1'||x.eventId!==event||x.location!==BEAST_SITE||x.area!==BEAST_OUTPOST||x.witnessRevision!==w.revision||x.outpostRevision!==o.revision||!choice(x.choice)||!int(x.revision,prep.closed.revision+1,s.revision)||!int(x.fromTick,prep.closed.tick,s.logicalTick)||!int(x.tick,x.fromTick,s.logicalTick)||!int(x.hpBefore,1)||x.hpCost!==FIELD_HELP[x.choice].hp||x.hpBefore<=x.hpCost||x.tick-x.fromTick!==FIELD_HELP[x.choice].ticks||receipt.kind!=='field-event'||receipt.objectiveId!==objective||receipt.revision!==x.revision||receipt.tick!==x.tick)bad();
}
/** @param {State} s */
export function beastTideView(s){const prep=prepared(s);if(!prep)return null;const r=record(s),p=s.actors.pc_001,x=r?.fieldEvent;return {phase:x?'completed':r?'story-only':'available',local:p.locationId===BEAST_SITE&&p.areaId===BEAST_OUTPOST,completed:!!x,eventId:x?.eventId??null,choice:x?.choice??null};}
