/** Bounded local emergency response after the immutable v1 Seal Field survey.
 * The authored event has further requirements (in particular knowledgeable NPC
 * explanation); this policy deliberately never completes it or grants Rumors.
 * Numeric condition/support/exposure are an engine adaptation, not canon.
 */
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {abilityMovementBlocked} from '../source-systems/ability-catalog.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';
import {sealFieldEligible,SEAL_FIELD_SITE,SEAL_FIELD_AREA} from './seal-field.js';
export const HUA_RESPONSE_POLICY='mount-hua-emergency-response-v1',HUA_ARRAY_AREA='Sword Trial Grounds',HUA_CONTACT='Sword Dancer Yeon';
export const HUA_RESPONSE_KINDS=Object.freeze(['HUA_RESPONSE_ENABLE','HUA_RESPONSE_ASSESS','HUA_RESPONSE_REQUEST','HUA_RESPONSE_SUPPORT','HUA_RESPONSE_RESIDUAL','HUA_RESPONSE_WITHDRAW']);
export const HUA_ARRAY_EVIDENCE='Examined the destabilized local formation array at the Sword Trial Grounds.';
export const HUA_WARD_EVIDENCE='Reinforced local emergency ward support alongside the consenting Mount Hua disciple; the array is still damaged.';
export const HUA_RESIDUAL_EVIDENCE='Observed the narrower but still open fissure and residual divine qi disturbance; no global Seal repair is established.';
export const HUA_WINDOW=48,HUA_ARRAY_CONDITION=35,HUA_EXPOSURE=65,HUA_SUPPORT=40,HUA_SUPPORT_QI=12;
const ASSESS_TICKS=4,REQUEST_TICKS=2,SUPPORT_TICKS=6,RESIDUAL_TICKS=4;
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{revision:number,tick:number}} Stamp */
/** @typedef {Stamp & {fromTick:number,settled:boolean}} Assessment */
/** @typedef {Stamp & {fromTick:number,npc:typeof HUA_CONTACT,draw:number,accepted:boolean,settled:boolean}} Consent */
/** @typedef {Stamp & {fromTick:number,npc:typeof HUA_CONTACT,consentRevision:number,qiBefore:number,qiPaid:number,settled:boolean}} Support */
/** @typedef {Stamp & {fromTick:number,supportRevision:number|null,qiBefore:number,qiPaid:number,settled:boolean}} Residual */
/** @typedef {Stamp & {reason:'responded'|'observed-only'|'withdrawn'|'departed'|'defeat'|'expired'|'contact-lost'}} Closure */
/** @typedef {{version:1,policy:typeof HUA_RESPONSE_POLICY,sourceRevision:number,traceRevision:number,enabled:Stamp,deadline:number,assessment:Assessment|null,consent:Consent|null,support:Support|null,residual:Residual|null,closed:Closure|null}} HuaResponseLedger */
/** @typedef {{kind:'HUA_RESPONSE_ENABLE'|'HUA_RESPONSE_ASSESS'|'HUA_RESPONSE_REQUEST'|'HUA_RESPONSE_SUPPORT'|'HUA_RESPONSE_RESIDUAL'|'HUA_RESPONSE_WITHDRAW',payload:Record<string,never>}} HuaResponseAction */
/** @typedef {Pick<State,'huaResponse'|'sealField'|'cleansing'|'actors'|'seed'|'revision'|'logicalTick'|'worldExploration'|'npcCombat'|'npcMemory'>} ReadState */
/** @param {ReadState} s */ export function huaResponseEligible(s){const f=s.sealField;return !!(sealFieldEligible(s)&&f?.witness?.observed&&f.survey?.observed&&f.closed?.reason==='surveyed'&&f.closed.revision===f.survey.revision);}
/** @param {ReadState} s */ const local=s=>s.actors.pc_001.locationId===SEAL_FIELD_SITE;
/** @param {ReadState} s @param {string} area */ const at=(s,area)=>local(s)&&s.actors.pc_001.areaId===area;
/** @param {ReadState} s */ const stamp=s=>({revision:safeAdd(s.revision,1),tick:s.logicalTick});
/** @param {ReadState} s @param {number} tick */ const scheduled=(s,tick)=>{const p=npcPositionAt(HUA_CONTACT,tick,{seed:s.seed});return p?.locationId===SEAL_FIELD_SITE&&p.areaId===SEAL_FIELD_AREA;};
/** @param {ReadState} s */ const present=s=>at(s,SEAL_FIELD_AREA)&&localScheduledNPCs(s,{limit:32}).some(n=>n.name===HUA_CONTACT);
/** Independent refusal draw, stable across waiting/retries within the same survey. @param {ReadState} s @param {number} revision */
export function huaConsentDraw(s,revision){let h=2166136261;for(const c of `${s.seed}|${revision}|${HUA_CONTACT}|${HUA_RESPONSE_POLICY}`)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h%100;}
/** @param {State} s */ const ready=s=>s.actors.pc_001.alive&&!s.npcCombat?.active&&!s.sourceCombat?.bind&&!s.rpgProgression?.seclusion&&!abilityMovementBlocked(s,'pc_001')&&!s.triggerQuests?.paused&&s.gameMode?.name!=='☕ Lotus Hearth';
/** @param {HuaResponseLedger} l */ export function huaCondition(l){return {arrayIntegrity:HUA_ARRAY_CONDITION,wardSupport:l.support?.settled?HUA_SUPPORT:0,exposure:HUA_EXPOSURE-(l.support?.settled?HUA_SUPPORT:0)};}
/** @param {HuaResponseLedger} l */ const residualCost=l=>Math.ceil(huaCondition(l).exposure/10);
/** @returns {never} */ function bad(){throw Error('HUA_RESPONSE_STATE_INVALID');}
/** @param {ReadState} s @param {Stamp} x @param {Stamp} previous */ const ordered=(s,x,previous)=>int(x.revision,previous.revision+1,s.revision)&&int(x.tick,previous.tick,s.logicalTick);
/** @param {ReadState} s */ export function assertHuaResponse(s){const l=s.huaResponse;if(l===undefined)return;const f=s.sealField,q=f?.survey;
 if(!huaResponseEligible(s)||!q||!f||!exact(l,['version','policy','sourceRevision','traceRevision','enabled','deadline','assessment','consent','support','residual','closed'])||l.version!==1||l.policy!==HUA_RESPONSE_POLICY||l.sourceRevision!==q.revision||l.traceRevision!==f.traceRevision||!exact(l.enabled,['revision','tick'])||!ordered(s,l.enabled,q)||l.deadline!==safeAdd(l.enabled.tick,HUA_WINDOW))bad();
 let prev=l.enabled;const deadline=l.deadline;
 /** @param {Stamp & {fromTick:number,settled:boolean}} r @param {number} dt @param {string[]} keys */
 function action(r,dt,keys){if(!exact(r,['revision','tick','fromTick','settled',...keys])||!ordered(s,r,prev)||!int(r.fromTick,prev.tick,deadline-dt)||r.tick!==safeAdd(r.fromTick,dt)||typeof r.settled!=='boolean')bad();prev=r;}
 const a=l.assessment,b=l.consent,w=l.support,r=l.residual,c=l.closed;
 if(a)action(a,ASSESS_TICKS,[]);else if(a!==null||b||w||r)bad();
 if(b){if(!a?.settled)bad();action(b,REQUEST_TICKS,['npc','draw','accepted']);if(b.npc!==HUA_CONTACT||!scheduled(s,b.fromTick)||b.draw!==huaConsentDraw(s,l.sourceRevision)||b.accepted!==(b.draw<80))bad();}else if(b!==null||w)bad();
 if(w){if(!b?.settled||!b.accepted)bad();action(w,SUPPORT_TICKS,['npc','consentRevision','qiBefore','qiPaid']);if(w.npc!==HUA_CONTACT||w.consentRevision!==b.revision||!scheduled(s,w.fromTick)||!int(w.qiBefore,HUA_SUPPORT_QI)||w.qiPaid!==HUA_SUPPORT_QI)bad();}else if(w!==null)bad();
 if(r){if(!a?.settled||w&&!w.settled||b&&!b.settled)bad();action(r,RESIDUAL_TICKS,['supportRevision','qiBefore','qiPaid']);if(r.supportRevision!==(w?.revision??null)||!int(r.qiBefore,residualCost(l))||r.qiPaid!==residualCost(l))bad();}else if(r!==null)bad();
 const unfinished=[a,b,w,r].filter(x=>x&&!x.settled);
 if(c){if(!exact(c,['revision','tick','reason'])||!(ordered(s,c,prev)||c.revision===prev.revision&&c.tick===prev.tick)||!['responded','observed-only','withdrawn','departed','defeat','expired','contact-lost'].includes(c.reason))bad();
  if(c.reason==='responded'||c.reason==='observed-only'){if(!r?.settled||c.revision!==r.revision||c.tick!==r.tick||(c.reason==='responded')!==!!w?.settled)bad();}
  else if(r?.settled)bad();
  if(unfinished.length&&(unfinished.length!==1||!(c.reason==='defeat'||c.reason==='contact-lost'&&(prev===b||prev===w))||c.revision!==prev.revision||c.tick!==prev.tick))bad();
  if(!unfinished.length&&!['responded','observed-only'].includes(c.reason)&&c.revision<=prev.revision)bad();
  if(c.reason==='expired'&&c.tick<=l.deadline)bad();
 }else if(c!==null||unfinished.length||r||!local(s)||!s.actors.pc_001.alive||s.logicalTick>l.deadline)bad();
}
/** @param {State} s @param {Command} c */ export function previewHuaResponse(s,c){
 if(c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!HUA_RESPONSE_KINDS.includes(c.kind))throw Error('HUA_RESPONSE_PLAYER_REQUIRED');
 if(!exact(c.payload,[]))throw Error('HUA_RESPONSE_PAYLOAD_INVALID');const l=s.huaResponse;
 if(c.kind==='HUA_RESPONSE_ENABLE'){if(l||!huaResponseEligible(s)||!ready(s)||!at(s,SEAL_FIELD_AREA))throw Error('HUA_RESPONSE_ENABLE_UNAVAILABLE');safeAdd(s.logicalTick,HUA_WINDOW);return;}
 if(!l||l.closed)throw Error('HUA_RESPONSE_NOT_ACTIVE');if(c.kind==='HUA_RESPONSE_WITHDRAW')return;
 if(!ready(s)||!local(s))throw Error('HUA_RESPONSE_SCENE_BUSY');let dt=0;
 if(c.kind==='HUA_RESPONSE_ASSESS'){if(l.assessment||!at(s,HUA_ARRAY_AREA))throw Error('HUA_RESPONSE_ASSESS_UNAVAILABLE');dt=ASSESS_TICKS;}
 else if(c.kind==='HUA_RESPONSE_REQUEST'){if(!l.assessment?.settled||l.consent||!present(s))throw Error('HUA_RESPONSE_CONTACT_UNAVAILABLE');dt=REQUEST_TICKS;}
 else if(c.kind==='HUA_RESPONSE_SUPPORT'){if(!l.consent?.settled||!l.consent.accepted||l.support||!present(s))throw Error('HUA_RESPONSE_SUPPORT_UNAVAILABLE');if(s.actors.pc_001.qi<HUA_SUPPORT_QI)throw Error('HUA_RESPONSE_QI_INSUFFICIENT');dt=SUPPORT_TICKS;}
 else if(c.kind==='HUA_RESPONSE_RESIDUAL'){if(!l.assessment?.settled||l.residual||!at(s,SEAL_FIELD_AREA))throw Error('HUA_RESPONSE_RESIDUAL_UNAVAILABLE');if(s.actors.pc_001.qi<residualCost(l))throw Error('HUA_RESPONSE_QI_INSUFFICIENT');dt=RESIDUAL_TICKS;}
 else throw Error('HUA_RESPONSE_PAYLOAD_INVALID');if(safeAdd(s.logicalTick,dt)>l.deadline)throw Error('HUA_RESPONSE_TIME_INSUFFICIENT');
}
/** @param {State} s @param {Command} c */ export function applyHuaResponse(s,c){previewHuaResponse(s,c);const fromTick=s.logicalTick;
 if(c.kind==='HUA_RESPONSE_ENABLE'){const f=s.sealField;if(!f?.survey)throw Error('HUA_RESPONSE_ENABLE_UNAVAILABLE');s.huaResponse={version:1,policy:HUA_RESPONSE_POLICY,sourceRevision:f.survey.revision,traceRevision:f.traceRevision,enabled:stamp(s),deadline:safeAdd(fromTick,HUA_WINDOW),assessment:null,consent:null,support:null,residual:null,closed:null};return 'Enabled optional local emergency response; no event closure.';}
 const l=s.huaResponse;if(!l)throw Error('HUA_RESPONSE_NOT_ACTIVE');const p=s.actors.pc_001;
 if(c.kind==='HUA_RESPONSE_WITHDRAW'){l.closed={...stamp(s),reason:'withdrawn'};return 'Withdrew from local response; prior records remain.';}
 if(c.kind==='HUA_RESPONSE_ASSESS'){s.logicalTick=safeAdd(fromTick,ASSESS_TICKS);l.assessment={...stamp(s),fromTick,settled:false};}
 else if(c.kind==='HUA_RESPONSE_REQUEST'){s.logicalTick=safeAdd(fromTick,REQUEST_TICKS);const draw=huaConsentDraw(s,l.sourceRevision);l.consent={...stamp(s),fromTick,npc:HUA_CONTACT,draw,accepted:draw<80,settled:false};}
 else if(c.kind==='HUA_RESPONSE_SUPPORT'){if(!l.consent)bad();const qiBefore=p.qi;p.qi-=HUA_SUPPORT_QI;s.logicalTick=safeAdd(fromTick,SUPPORT_TICKS);l.support={...stamp(s),fromTick,npc:HUA_CONTACT,consentRevision:l.consent.revision,qiBefore,qiPaid:HUA_SUPPORT_QI,settled:false};}
 else if(c.kind==='HUA_RESPONSE_RESIDUAL'){const qiBefore=p.qi,qiPaid=residualCost(l);p.qi-=qiPaid;s.logicalTick=safeAdd(fromTick,RESIDUAL_TICKS);l.residual={...stamp(s),fromTick,supportRevision:l.support?.revision??null,qiBefore,qiPaid,settled:false};}
 return 'Submitted a local emergency action.';
}
/** @param {State} before @param {State} s @param {Command} c */ export function advanceHuaResponse(before,s,c){const l=s.huaResponse;if(!l||l.closed||!before.huaResponse)return '';
 if(!s.actors.pc_001.alive){l.closed={...stamp(s),reason:'defeat'};return '; Local response ended on defeat.';}
 if(!local(s)){l.closed={...stamp(s),reason:'departed'};return '; Left the local response area.';}
 if(s.logicalTick>l.deadline){l.closed={...stamp(s),reason:'expired'};return '; Emergency response window elapsed.';}
 if(c.kind==='HUA_RESPONSE_ASSESS'&&l.assessment){l.assessment.settled=true;return '; Array assessment recorded.';}
 if((c.kind==='HUA_RESPONSE_REQUEST'||c.kind==='HUA_RESPONSE_SUPPORT')&&!present(s)){l.closed={...stamp(s),reason:'contact-lost'};return '; Contact unavailable at settlement; no new evidence.';}
 if(c.kind==='HUA_RESPONSE_REQUEST'&&l.consent){l.consent.settled=true;return '; Contact decision recorded.';}
 if(c.kind==='HUA_RESPONSE_SUPPORT'&&l.support){l.support.settled=true;return '; Local ward support established.';}
 if(c.kind==='HUA_RESPONSE_RESIDUAL'&&l.residual){l.residual.settled=true;l.closed={...stamp(s),reason:l.support?.settled?'responded':'observed-only'};return '; Residual observation recorded; authored event remains incomplete.';}
 return '';
}
/** Player-known evidence only. NPC consent is not knowledge of Seal chronology. @param {ReadState} s */
export function huaResponseView(s){const l=s.huaResponse;if(!l||!huaResponseEligible(s))return null;const a=l.assessment,b=l.consent,w=l.support,r=l.residual,active=!l.closed,p=present(s);
 return {phase:l.closed?.reason??(!a?.settled?'assessment':!b?.settled?'contact':!b.accepted?'refused':!w?.settled?'support':'residual'),deadline:l.deadline,condition:a?.settled?huaCondition(l):null,assessReady:active&&!a&&at(s,HUA_ARRAY_AREA),requestReady:active&&!!a?.settled&&!b&&p,supportReady:active&&!!b?.settled&&b.accepted&&!w&&p,residualReady:active&&!!a?.settled&&!r&&at(s,SEAL_FIELD_AREA),canWithdraw:active,evidence:[...(a?.settled?[{tick:a.tick,text:HUA_ARRAY_EVIDENCE}]:[]),...(b?.settled?[{tick:b.tick,text:b.accepted?'Sword Dancer Yeon accepted the request for local ward assistance.':'Sword Dancer Yeon declined the request for local ward assistance.'}]:[]),...(w?.settled?[{tick:w.tick,text:HUA_WARD_EVIDENCE}]:[]),...(r?.settled?[{tick:r.tick,text:HUA_RESIDUAL_EVIDENCE}]:[])],eventCompleted:false,questUnlocked:false};}
