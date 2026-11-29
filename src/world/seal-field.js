/** Optional first-hand opening of the independently authored Mount Hua fracture.
 * The Beast Tide trace is a scope/opt-in prerequisite, NOT an authored trigger
 * for Rumors of the Veil. No quest init/completion or global Seal changes. */
import {safeAdd} from '../core/crypto.js';
import {REALMS} from '../core/realms.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {abilityMovementBlocked} from '../source-systems/ability-catalog.js';
import {WORLD_EXPEDITION_LOCATIONS} from './world-expedition-map.js';
import {AREA_PATHS} from './area-rules.js';
export const SEAL_FIELD_POLICY='mount-hua-fracture-opening-v1',SEAL_FIELD_SITE='Mount Hua Peak',SEAL_FIELD_AREA='Plum Grove',SEAL_FIELD_TRIGGER='ne_seal_crack_mount_hua',SEAL_FIELD_EVENT='seal-crack-mount-hua',SEAL_FIELD_MIN_TICK=400;
export const SEAL_FIELD_KINDS=Object.freeze(['SEAL_FIELD_ENABLE','SEAL_FIELD_WITNESS','SEAL_FIELD_SURVEY','SEAL_FIELD_WITHDRAW']);
export const FRACTURE_OBSERVATION='Witnessed a fissure and a burst of golden divine qi above Mount Hua Peak.';
export const FRACTURE_AFTERWARD='Examined wilted plum blossoms and lingering qi disturbance in the grove; this is local evidence of the fracture, not a measurement of the entire Formation.';
const WITNESS_TICKS=2,SURVEY_TICKS=4,DISRUPTION_QI=8;
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{revision:number,tick:number}} Stamp */
/** @typedef {{kind:'SEAL_FIELD_ENABLE'|'SEAL_FIELD_WITNESS'|'SEAL_FIELD_SURVEY'|'SEAL_FIELD_WITHDRAW',payload:Record<string,never>}} SealFieldAction */
/** @typedef {Stamp & {fromTick:number,arrivalRevision:number,arrivalTick:number,area:string,realm:string,qiBefore:number,qiPaid:number,observed:boolean}} Witness */
/** @typedef {Stamp & {fromTick:number,witnessRevision:number,observed:boolean}} Survey */
/** @typedef {Stamp & {reason:'withdrawn'|'departed'|'defeat'|'surveyed'}} Closure */
/** @typedef {{version:1,policy:typeof SEAL_FIELD_POLICY,eventId:typeof SEAL_FIELD_EVENT,triggerId:typeof SEAL_FIELD_TRIGGER,enabled:Stamp,sourceRevision:number,traceRevision:number,plan:'heal'|'destroy',witness:Witness|null,survey:Survey|null,closed:Closure|null}} SealFieldLedger */
/** @typedef {Pick<State,'sealField'|'cleansing'|'actors'|'revision'|'logicalTick'|'worldExploration'>} ReadState */
const areas=/** @type {Record<string,Record<string,string[]>>} */(AREA_PATHS);
/** @param {ReadState} s */ export function sealFieldEligible(s){const l=s.cleansing,r=l?.run;return !!(r?.receipt&&r.trace&&r.terminal?.phase==='completed'&&r.receipt.eventId==='nq_bt_cleansing'&&r.trace.sourceRevision===r.receipt.revision&&r.trace.revision>r.receipt.revision);}
/** @param {ReadState} s */ const stamp=s=>({revision:safeAdd(s.revision,1),tick:s.logicalTick});
/** @param {ReadState} s */ const local=s=>s.actors.pc_001.locationId===SEAL_FIELD_SITE&&Object.hasOwn(areas[SEAL_FIELD_SITE],s.actors.pc_001.areaId??'');
/** @param {string} realm */ const lowRealm=realm=>REALMS.indexOf(realm)>0&&REALMS.indexOf(realm)<REALMS.indexOf('Core Formation');
/** @param {string} realm @param {number} qi */ const paid=(realm,qi)=>lowRealm(realm)?Math.min(qi,DISRUPTION_QI):0;
/** @param {State} s */ const ready=s=>s.actors.pc_001.alive&&!s.npcCombat?.active&&!s.sourceCombat?.bind&&!s.rpgProgression?.seclusion&&!abilityMovementBlocked(s,'pc_001')&&!s.triggerQuests?.paused&&s.gameMode?.name!=='☕ Lotus Hearth';
/** @param {ReadState} s @param {Stamp} a @param {Stamp} b */ const ordered=(s,a,b)=>int(a.revision,b.revision+1,s.revision)&&int(a.tick,b.tick,s.logicalTick);
/** @param {ReadState} s */ const arrived=s=>{const t=s.worldExploration?.lastTrip,r=s.cleansing?.run?.trace;return t&&r&&t.to===SEAL_FIELD_SITE&&t.revision>r.revision&&t.arrivalTick>=r.tick?t:null;};
/** @returns {never} */ function bad(){throw Error('SEAL_FIELD_STATE_INVALID');}
/** @param {ReadState} s */ export function assertSealField(s){const l=s.sealField;if(l===undefined)return;const r=s.cleansing?.run,source=r?.receipt,trace=r?.trace;
 if(!sealFieldEligible(s)||!source||!trace||!exact(l,['version','policy','eventId','triggerId','enabled','sourceRevision','traceRevision','plan','witness','survey','closed'])||l.version!==1||l.policy!==SEAL_FIELD_POLICY||l.eventId!==SEAL_FIELD_EVENT||l.triggerId!==SEAL_FIELD_TRIGGER||l.sourceRevision!==source.revision||l.traceRevision!==trace.revision||l.plan!==source.plan||!exact(l.enabled,['revision','tick'])||!ordered(s,l.enabled,trace)||WORLD_EXPEDITION_LOCATIONS[SEAL_FIELD_SITE]?.entryArea!==SEAL_FIELD_AREA)bad();
 const w=l.witness,q=l.survey,c=l.closed;let last=l.enabled;
 if(w){if(!exact(w,['revision','tick','fromTick','arrivalRevision','arrivalTick','area','realm','qiBefore','qiPaid','observed'])||!ordered(s,w,last)||!int(w.fromTick,Math.max(SEAL_FIELD_MIN_TICK,last.tick),s.logicalTick)||w.tick!==safeAdd(w.fromTick,WITNESS_TICKS)||!int(w.arrivalRevision,l.traceRevision+1,w.revision-1)||!int(w.arrivalTick,trace.tick,w.fromTick)||!s.worldExploration?.visited[SEAL_FIELD_SITE]||s.worldExploration.visited[SEAL_FIELD_SITE].firstTick>w.arrivalTick||s.worldExploration.visited[SEAL_FIELD_SITE].lastTick<w.arrivalTick||typeof w.area!=='string'||!Object.hasOwn(areas[SEAL_FIELD_SITE],w.area)||typeof w.realm!=='string'||!REALMS.includes(w.realm)||!int(w.qiBefore)||w.qiPaid!==paid(w.realm,w.qiBefore)||typeof w.observed!=='boolean')bad();last=w;}
 else if(w!==null||q!==null)bad();
 if(q){if(!w?.observed||!exact(q,['revision','tick','fromTick','witnessRevision','observed'])||!ordered(s,q,last)||!int(q.fromTick,last.tick,s.logicalTick)||q.tick!==safeAdd(q.fromTick,SURVEY_TICKS)||q.witnessRevision!==w.revision||typeof q.observed!=='boolean')bad();last=q;}else if(q!==null)bad();
 if(c){if(!exact(c,['revision','tick','reason'])||!(ordered(s,c,last)||(c.revision===last.revision&&c.tick===last.tick))||!['withdrawn','departed','defeat','surveyed'].includes(c.reason))bad();
  if(c.reason==='surveyed'&&(!q?.observed||c.revision!==q.revision||c.tick!==q.tick)||c.reason!=='surveyed'&&q?.observed||c.reason==='departed'&&!w?.observed||w&&!w.observed&&c.reason!=='defeat'||q&&!q.observed&&c.reason!=='defeat')bad();
  if((w&&!w.observed||q&&!q.observed)?c.revision!==last.revision||c.tick!==last.tick:c.reason!=='surveyed'&&c.revision<=last.revision)bad();
 }else if(c!==null||q||w&&!w.observed||w&&(!local(s)||!s.actors.pc_001.alive))bad();
}
/** @param {State} s @param {Command} c */ export function previewSealField(s,c){if(c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!SEAL_FIELD_KINDS.includes(c.kind))throw Error('SEAL_FIELD_PLAYER_REQUIRED');if(!exact(c.payload,[]))throw Error('SEAL_FIELD_PAYLOAD_INVALID');
 const l=s.sealField;if(c.kind==='SEAL_FIELD_ENABLE'){if(l||!sealFieldEligible(s)||!ready(s))throw Error('SEAL_FIELD_ENABLE_UNAVAILABLE');return;}
 if(!l||l.closed)throw Error('SEAL_FIELD_NOT_ACTIVE');if(c.kind==='SEAL_FIELD_WITHDRAW')return;if(!ready(s))throw Error('SEAL_FIELD_SCENE_BUSY');
 if(c.kind==='SEAL_FIELD_WITNESS'){if(l.witness||!local(s)||s.logicalTick<SEAL_FIELD_MIN_TICK||!arrived(s))throw Error('SEAL_FIELD_TRIGGER_UNMET');safeAdd(s.logicalTick,WITNESS_TICKS);return;}
 if(c.kind==='SEAL_FIELD_SURVEY'){if(!l.witness?.observed||l.survey||!local(s)||s.actors.pc_001.areaId!==SEAL_FIELD_AREA)throw Error('SEAL_FIELD_SURVEY_UNAVAILABLE');safeAdd(s.logicalTick,SURVEY_TICKS);return;}
 throw Error('SEAL_FIELD_PAYLOAD_INVALID');
}
/** @param {State} s @param {Command} c */ export function applySealField(s,c){previewSealField(s,c);if(c.kind==='SEAL_FIELD_ENABLE'){const r=s.cleansing?.run;if(!r?.receipt||!r.trace)throw Error('SEAL_FIELD_ENABLE_UNAVAILABLE');s.sealField={version:1,policy:SEAL_FIELD_POLICY,eventId:SEAL_FIELD_EVENT,triggerId:SEAL_FIELD_TRIGGER,enabled:stamp(s),sourceRevision:r.receipt.revision,traceRevision:r.trace.revision,plan:r.receipt.plan,witness:null,survey:null,closed:null};return 'Enabled an optional independent Seal inquiry; no authored quest granted.';}
 const l=s.sealField;if(!l)throw Error('SEAL_FIELD_NOT_ACTIVE');
 if(c.kind==='SEAL_FIELD_WITHDRAW'){l.closed={...stamp(s),reason:'withdrawn'};return 'Withdrew from the optional inquiry; prior observations remain.';}
 const fromTick=s.logicalTick,p=s.actors.pc_001;
 if(c.kind==='SEAL_FIELD_WITNESS'){const a=arrived(s);if(!a||!p.areaId)throw Error('SEAL_FIELD_TRIGGER_UNMET');const qiBefore=p.qi,qiPaid=paid(p.realmId,qiBefore);p.qi-=qiPaid;s.logicalTick=safeAdd(fromTick,WITNESS_TICKS);l.witness={...stamp(s),fromTick,arrivalRevision:a.revision,arrivalTick:a.arrivalTick,area:p.areaId,realm:p.realmId,qiBefore,qiPaid,observed:false};return 'Submitted a local observation and paid any Qi disruption.';}
 if(!l.witness)throw Error('SEAL_FIELD_SURVEY_UNAVAILABLE');s.logicalTick=safeAdd(fromTick,SURVEY_TICKS);l.survey={...stamp(s),fromTick,witnessRevision:l.witness.revision,observed:false};return 'Submitted a local follow-up survey.';
}
/** Settle only after the kernel's ordinary effects; no evidence on defeat. @param {State} before @param {State} s @param {Command} c */
export function advanceSealField(before,s,c){const l=s.sealField;if(!l||l.closed||!before.sealField)return '';
 if(!s.actors.pc_001.alive){l.closed={...stamp(s),reason:'defeat'};return '; Inquiry ended without new observation.';}
 if(c.kind==='SEAL_FIELD_WITNESS'&&l.witness&&local(s)){l.witness.observed=true;return '; Firsthand local observation recorded.';}
 if(c.kind==='SEAL_FIELD_SURVEY'&&l.survey&&local(s)&&s.actors.pc_001.areaId===SEAL_FIELD_AREA){l.survey.observed=true;l.closed={...stamp(s),reason:'surveyed'};return '; Local follow-up recorded; event and quest not completed.';}
 if(l.witness?.observed&&!local(s)){l.closed={...stamp(s),reason:'departed'};return '; Left the scene; historical evidence retained.';}return '';
}
/** @param {ReadState} s */ export function sealFieldView(s){const l=s.sealField;if(!l||!sealFieldEligible(s))return null;const w=l.witness,q=l.survey;return {phase:l.closed?.reason??(w?.observed?'witnessed':'seeking'),witnessReady:!l.closed&&!w&&local(s)&&s.logicalTick>=SEAL_FIELD_MIN_TICK&&!!arrived(s),surveyReady:!l.closed&&!!w?.observed&&!q&&local(s)&&s.actors.pc_001.areaId===SEAL_FIELD_AREA,local:local(s),evidence:[...(w?.observed?[{tick:w.tick,text:FRACTURE_OBSERVATION,qiPaid:w.qiPaid}]:[]),...(q?.observed?[{tick:q.tick,text:FRACTURE_AFTERWARD,qiPaid:0}]:[])],eventCompleted:false,questUnlocked:false};}
