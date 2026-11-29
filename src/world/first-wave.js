/** 0.60.5 opt-in local First Wave policy. No authored scripts, hidden lore,
 * or automatic rewards. Cohorts are bounded encounter actors, not core NPCs.
 * Historic canonical progression v1 records are immutable with respect to this policy. */
import {CANONICAL_PROGRESSION_CATALOG as C,CANONICAL_PROGRESSION_HASH} from './canonical-progression-catalog.js';
import {canonical,safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {isAreaAdjacent} from './geography.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';
import {playerAction} from '../ai/reviewed-actions.js';
import {abilityMovementBlocked} from '../source-systems/ability-catalog.js';
export const FIRST_WAVE_KINDS=Object.freeze(['FIRST_WAVE_ENABLE','FIRST_WAVE_START','FIRST_WAVE_DEFEND','FIRST_WAVE_EVACUATE','FIRST_WAVE_REPORT','FIRST_WAVE_WITHDRAW']);
export const WAVE_POLICY='first-wave-local-v1', DEN_EVENT='nq_bt_den';
export const WAVE_SITE=C.site, WAVE_OUTPOST=C.outpost, WAVE_EXIT='Eastern Approach';
const WAVE=C.events[2], DEN=C.events[3];
export const WAVE_WINDOW=32, ROUND_WINDOW=8, INITIAL_INTEGRITY=12, CIVILIANS=6, WAVE_COUNT=3;
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{revision:number,tick:number}} Stamp */
/** @typedef {'escort'|'redirect'|'brace'|'strike'} DefenseChoice */
/** @typedef {{kind:'FIRST_WAVE_ENABLE'|'FIRST_WAVE_START'|'FIRST_WAVE_EVACUATE'|'FIRST_WAVE_REPORT'|'FIRST_WAVE_WITHDRAW',payload:Record<string,never>}|{kind:'FIRST_WAVE_DEFEND',payload:{choice:DefenseChoice}}} FirstWaveAction */
/** @typedef {{id:string,from:string,to:string,disposition:'panic-flight'|'breached',woundedBefore:boolean,woundedAfter:boolean,leader:boolean,tacticalAttack:false}} BeastPassage */
/** @typedef {{ids:string[],from:string,to:string}} Evacuation */
/** @typedef {{revision:number,tick:number,fromTick:number,index:number,pressure:number,choice:DefenseChoice,integrityBefore:number,integrityAfter:number,hpBefore:number,hpAfter:number,beast:BeastPassage,evacuation:Evacuation}} Round */
/** @typedef {{revision:number,tick:number,fromTick:number,evacuation:Evacuation}} Cleanup */
/** @typedef {{revision:number,tick:number,fromTick:number,from:string,to:string}} Exit */
/** @typedef {'completed'|'withdrawn'|'failed'} TerminalPhase */
/** @typedef {'reported'|'withdrawn'|'left-post'|'defeat'|'breach'|'unanswered'|'deadline'} Reason */
/** @typedef {{revision:number,tick:number,phase:TerminalPhase,reason:Reason,integrity:number,evacuated:number}} Terminal */
/** @typedef {{revision:number,tick:number,eventId:'nq_bt_firstwave',objectives:['hold_the_palisades','carry_out_proof'],sourceRevision:number,sourceTick:number,leaderRevision:number,woundedRevision:number,exitRevision:number,hpAtReport:number}} Witness */
/** @typedef {{start:Stamp & {preparationRevision:number,contact:string},deadline:number,rounds:Round[],cleanup:Cleanup|null,exit:Exit|null,witness:Witness|null,terminal:Terminal|null}} Run */
/** @typedef {{version:1,policy:typeof WAVE_POLICY,catalogHash:string,enabled:Stamp,run:Run|null,denOffer:(Stamp & {eventId:string,triggerId:string,sourceRevision:number,sourceTick:number})|null}} FirstWaveLedger */
/** @typedef {Pick<State,'firstWave'|'eventProgression'|'actors'|'logicalTick'|'revision'|'seed'|'triggerQuests'|'gameMode'>} ReadState */
/** @returns {never} */ function bad(){throw Error('FIRST_WAVE_STATE_INVALID');}
/** @param {ReadState} s */ const preparation=s=>s.eventProgression?.records.find(r=>r.eventId===WAVE.eventId);
/** @param {ReadState} s */ const at=s=>({revision:safeAdd(s.revision,1),tick:s.logicalTick});
/** @param {ReadState} s @param {string} area */ const local=(s,area)=>s.actors.pc_001.locationId===WAVE_SITE&&s.actors.pc_001.areaId===area;
/** @param {Run} r */ const last=r=>r.rounds.at(-1)??r.start;
/** @param {Run} r */ const integrity=r=>r.rounds.at(-1)?.integrityAfter??INITIAL_INTEGRITY;
/** @param {Run} r */ const evacuated=r=>r.rounds.reduce((n,x)=>n+x.evacuation.ids.length,0)+(r.cleanup?.evacuation.ids.length??0);
/** @param {Run} r */ const held=r=>r.rounds.length===WAVE_COUNT&&integrity(r)>0&&evacuated(r)===CIVILIANS;
/** @param {Run} r */ const cutoff=r=>r.rounds.length<WAVE_COUNT?Math.min(r.deadline,safeAdd(last(r).tick,ROUND_WINDOW)):r.deadline;
/** @param {ReadState} s */ export const waveActive=s=>!!s.firstWave?.run&&!s.firstWave.run.terminal;
/** @param {string} seed @param {number} startRevision @param {number} index */
export function wavePressure(seed,startRevision,index){let h=2166136261;for(const ch of `${seed}|${WAVE_POLICY}|${startRevision}|${index}`)h=Math.imul(h^ch.charCodeAt(0),16777619);h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;return 3+(h>>>0)%3;}
/** @param {unknown} c @returns {c is DefenseChoice} */ const choiceValid=c=>c==='escort'||c==='redirect'||c==='brace'||c==='strike';
/** @param {DefenseChoice} c @param {number} pressure */
function costs(c,pressure){return c==='escort'?{ticks:4,loss:pressure,hp:1,rescue:2}:c==='redirect'?{ticks:6,loss:pressure-2,hp:3,rescue:2}:c==='brace'?{ticks:4,loss:Math.max(0,pressure-3),hp:0,rescue:1}:{ticks:4,loss:pressure-2,hp:6,rescue:1};}
/** @param {number} already @param {number} n @returns {Evacuation} */
function evacuation(already,n){return {ids:Array.from({length:Math.min(n,CIVILIANS-already)},(_,i)=>`frontier-civilian-${already+i+1}`),from:WAVE_OUTPOST,to:WAVE_EXIT};}
/** @param {ReadState} s @param {Run} r @param {DefenseChoice} choice @param {number} fromTick @param {number} hpBefore @param {number} revision @returns {Round} */
function resolveRound(s,r,choice,fromTick,hpBefore,revision){const index=r.rounds.length+1,pressure=wavePressure(s.seed,r.start.revision,index),c=costs(choice,pressure),integrityBefore=integrity(r),integrityAfter=Math.max(0,integrityBefore-c.loss),hpAfter=Math.max(0,hpBefore-c.hp),success=integrityAfter>0&&hpAfter>0;
 const beast={id:`first-wave-cohort-${index}`,from:WAVE_OUTPOST,to:success?WAVE_EXIT:WAVE_OUTPOST,disposition:/** @type {'panic-flight'|'breached'} */(success?'panic-flight':'breached'),woundedBefore:index===2,woundedAfter:index===2||choice==='strike',leader:index===1,tacticalAttack:/** @type {false} */(false)};
 return {revision,tick:safeAdd(fromTick,c.ticks),fromTick,index,pressure,choice,integrityBefore,integrityAfter,hpBefore,hpAfter,beast,evacuation:evacuation(evacuated(r),success?c.rescue:0)};
}
/** @param {ReadState} s @param {Run} r @param {Reason} reason */
const terminalIntegrity=(s,r,reason)=>reason==='unanswered'?Math.max(0,integrity(r)-wavePressure(s.seed,r.start.revision,r.rounds.length+1)):integrity(r);
/** @param {Run} r */ const cleanupTicks=r=>safeAdd(4,2*(CIVILIANS-evacuated(r)));
/** @param {State} s */ function actionReady(s){return s.actors.pc_001.alive&&!s.npcCombat?.active&&!s.sourceCombat?.bind&&!s.rpgProgression?.seclusion&&!abilityMovementBlocked(s,'pc_001');}
/** @param {ReadState} s @param {Stamp} stamp @param {Stamp} prev */
function validStamp(s,stamp,prev){return exact(stamp,['revision','tick'])&&int(stamp.revision,prev.revision+1,s.revision)&&int(stamp.tick,prev.tick,s.logicalTick);}
/** @param {ReadState} s */
export function assertFirstWave(s){const l=s.firstWave;if(l===undefined)return;
 if(!s.eventProgression||!exact(l,['version','policy','catalogHash','enabled','run','denOffer'])||l.version!==1||l.policy!==WAVE_POLICY||l.catalogHash!==CANONICAL_PROGRESSION_HASH||!validStamp(s,l.enabled,s.eventProgression.enabled)||!isAreaAdjacent(WAVE_SITE,WAVE_OUTPOST,WAVE_EXIT))bad();
 if(!l.run){if(l.run!==null||l.denOffer!==null)bad();return;}
 const r=l.run,p=preparation(s),b=r.start;
 if(!p||p.phase!=='prepared'||!p.survey||!exact(r,['start','deadline','rounds','cleanup','exit','witness','terminal'])||!exact(b,['revision','tick','preparationRevision','contact'])||!validStamp(s,{revision:b.revision,tick:b.tick},l.enabled)||b.preparationRevision!==p.survey.revision||b.revision<=p.survey.revision||b.tick<p.survey.tick||!C.contacts.includes(b.contact)||npcPositionAt(b.contact,b.tick,{seed:s.seed})?.locationId!==WAVE_SITE||npcPositionAt(b.contact,b.tick,{seed:s.seed})?.areaId!==WAVE_OUTPOST||!int(r.deadline,b.tick+WAVE_WINDOW,b.tick+WAVE_WINDOW)||!Array.isArray(r.rounds)||r.rounds.length>WAVE_COUNT)bad();
 /** @type {Run} */ const prefix={start:b,deadline:r.deadline,rounds:[],cleanup:null,exit:null,witness:null,terminal:null};
 let prev=/** @type {Stamp} */(b);
 for(const x of r.rounds){if(!choiceValid(x.choice)||!int(x.hpBefore,1)||!int(x.fromTick,prev.tick,cutoff(prefix))||!int(x.revision,prev.revision+1,s.revision)||!int(x.tick,x.fromTick+1,Math.min(s.logicalTick,cutoff(prefix)))||integrity(prefix)<=0||prefix.rounds.at(-1)?.hpAfter===0)bad();
  if(canonical(x)!==canonical(resolveRound(s,prefix,x.choice,x.fromTick,x.hpBefore,x.revision)))bad();prefix.rounds.push(x);prev=x;
 }
 const final=r.rounds.at(-1);
 if(r.cleanup){const e=r.cleanup;if(r.rounds.length!==WAVE_COUNT||integrity(prefix)<=0||final?.hpAfter===0||evacuated(prefix)>=CIVILIANS||!int(e.fromTick,prev.tick,r.deadline)||!int(e.revision,prev.revision+1,s.revision)||!int(e.tick,e.fromTick+cleanupTicks(prefix),Math.min(s.logicalTick,r.deadline))||e.tick!==e.fromTick+cleanupTicks(prefix)||canonical(e)!==canonical({revision:e.revision,tick:e.tick,fromTick:e.fromTick,evacuation:evacuation(evacuated(prefix),CIVILIANS-evacuated(prefix))}))bad();prefix.cleanup=e;prev=e;}
 if(r.exit){const e=r.exit;if(!held(prefix)||!int(e.fromTick,prev.tick,r.deadline)||!int(e.revision,prev.revision+1,s.revision)||!int(e.tick,e.fromTick+1,Math.min(s.logicalTick,r.deadline))||e.tick!==e.fromTick+1||canonical(e)!==canonical({revision:e.revision,tick:e.tick,fromTick:e.fromTick,from:WAVE_OUTPOST,to:WAVE_EXIT}))bad();prefix.exit=e;prev=e;}
 if(r.witness){const w=r.witness,leader=r.rounds.find(x=>x.beast.leader&&x.beast.disposition==='panic-flight'),wounded=r.rounds.find(x=>x.beast.woundedBefore&&x.beast.disposition==='panic-flight');if(!held(prefix)||!leader||!wounded||!r.exit||!int(w.sourceRevision,prev.revision,s.revision)||!int(w.sourceTick,prev.tick,r.deadline)||w.sourceRevision!==r.exit.revision||w.sourceTick!==r.exit.tick||!int(w.hpAtReport,1)||!int(w.revision,prev.revision+1,s.revision)||!int(w.tick,prev.tick+1,Math.min(s.logicalTick,r.deadline))||canonical(w)!==canonical({revision:w.revision,tick:w.tick,eventId:WAVE.eventId,objectives:WAVE.objectives,sourceRevision:r.exit.revision,sourceTick:r.exit.tick,leaderRevision:leader.revision,woundedRevision:wounded.revision,exitRevision:r.exit.revision,hpAtReport:w.hpAtReport}))bad();prev=w;}
 if(r.terminal){const t=r.terminal;if(!exact(t,['revision','tick','phase','reason','integrity','evacuated'])||!int(t.revision,prev.revision,s.revision)||!int(t.tick,prev.tick,s.logicalTick)||(t.revision===prev.revision&&t.tick!==prev.tick)||t.integrity!==terminalIntegrity(s,r,t.reason)||t.evacuated!==evacuated(r))bad();
  if(t.phase==='completed'){if(!r.witness||t.reason!=='reported'||t.revision!==r.witness.revision||t.tick!==r.witness.tick||p.story)bad();}
  else if(r.witness||!(t.phase==='withdrawn'?['withdrawn','left-post'].includes(t.reason):t.phase==='failed'&&['defeat','breach','unanswered','deadline'].includes(t.reason)))bad();
  if(t.reason==='breach'&&integrity(r)!==0)bad();if(t.reason==='unanswered'&&(r.rounds.length===WAVE_COUNT||t.tick<cutoff(r)))bad();if(t.reason==='deadline'&&t.tick<r.deadline)bad();
 }else if(r.terminal!==null||r.witness||integrity(r)<=0||final?.hpAfter===0||!s.actors.pc_001.alive||!local(s,r.exit?WAVE_EXIT:WAVE_OUTPOST)||s.logicalTick>=cutoff(r)||p.story)bad();
 if(l.denOffer){const d=l.denOffer,t=r.terminal;if(!t||t.phase!=='completed'||!r.witness||!exact(d,['revision','tick','eventId','triggerId','sourceRevision','sourceTick'])||d.eventId!==DEN.eventId||d.triggerId!==DEN.triggerId||d.sourceRevision!==t.revision||d.sourceTick!==t.tick||!validStamp(s,{revision:d.revision,tick:d.tick},t)||d.tick<=t.tick)bad();}else if(l.denOffer!==null)bad();
}
/** @param {State} s @param {Command} c */
export function previewFirstWave(s,c){if(c.origin!=='manual-ui'||c.actorId!=='pc_001'||Object.hasOwn(c,'gmSchema')||!FIRST_WAVE_KINDS.includes(c.kind))throw Error('FIRST_WAVE_PLAYER_REQUIRED');
 const p=c.payload,l=s.firstWave;if(!exact(p,c.kind==='FIRST_WAVE_DEFEND'?['choice']:[]))throw Error('FIRST_WAVE_PAYLOAD_INVALID');
 if(c.kind==='FIRST_WAVE_ENABLE'){if(l||!s.eventProgression)throw Error('FIRST_WAVE_ENABLE_INVALID');return;}
 if(!l)throw Error('FIRST_WAVE_NOT_ENABLED');const r=l.run,w=preparation(s);
 if(c.kind==='FIRST_WAVE_START'){if(r||w?.phase!=='prepared'||!w.survey||w.story||!local(s,WAVE_OUTPOST)||!actionReady(s)||s.triggerQuests?.paused||s.gameMode?.name==='☕ Lotus Hearth'||s.eventProgression?.records.some(x=>x.eventId===C.events[0].eventId&&x.phase==='active')||!localScheduledNPCs(s,{limit:32}).some(n=>C.contacts.includes(n.name)))throw Error('FIRST_WAVE_START_UNAVAILABLE');safeAdd(s.logicalTick,WAVE_WINDOW);return;}
 if(!r||r.terminal)throw Error('FIRST_WAVE_NOT_ACTIVE');if(c.kind==='FIRST_WAVE_WITHDRAW')return;
 if(!actionReady(s))throw Error('FIRST_WAVE_SCENE_BUSY');
 if(c.kind==='FIRST_WAVE_DEFEND'){if(!choiceValid(p.choice)||!local(s,WAVE_OUTPOST)||r.rounds.length>=WAVE_COUNT)throw Error('FIRST_WAVE_DEFENSE_UNAVAILABLE');if(safeAdd(s.logicalTick,costs(p.choice,wavePressure(s.seed,r.start.revision,r.rounds.length+1)).ticks)>cutoff(r))throw Error('FIRST_WAVE_TIME_INSUFFICIENT');return;}
 if(c.kind==='FIRST_WAVE_EVACUATE'){if(r.rounds.length!==WAVE_COUNT||held(r)||r.cleanup||!local(s,WAVE_OUTPOST))throw Error('FIRST_WAVE_EVACUATION_UNAVAILABLE');if(safeAdd(s.logicalTick,cleanupTicks(r))>r.deadline)throw Error('FIRST_WAVE_TIME_INSUFFICIENT');return;}
 if(c.kind==='FIRST_WAVE_REPORT'){if(!held(r)||!r.exit||!local(s,WAVE_EXIT)||r.witness)throw Error('FIRST_WAVE_PROOF_REQUIRED');if(safeAdd(s.logicalTick,1)>r.deadline)throw Error('FIRST_WAVE_TIME_INSUFFICIENT');return;}
 throw Error('FIRST_WAVE_PAYLOAD_INVALID');
}
/** @param {State} s @param {Run} r @param {TerminalPhase} phase @param {Reason} reason */
function close(s,r,phase,reason){r.terminal={...at(s),phase,reason,integrity:terminalIntegrity(s,r,reason),evacuated:evacuated(r)};}
/** @param {State} s @param {Command} c */
export function applyFirstWave(s,c){previewFirstWave(s,c);
 if(c.kind==='FIRST_WAVE_ENABLE'){s.firstWave={version:1,policy:WAVE_POLICY,catalogHash:CANONICAL_PROGRESSION_HASH,enabled:at(s),run:null,denOffer:null};return 'Enabled optional First Wave defense policy; no wave started or reward granted.';}
 const l=/** @type {FirstWaveLedger} */(s.firstWave),p=s.actors.pc_001;
 if(c.kind==='FIRST_WAVE_START'){const w=/** @type {NonNullable<ReturnType<typeof preparation>>} */(preparation(s)),contact=/** @type {NonNullable<ReturnType<typeof localScheduledNPCs>[number]>} */(localScheduledNPCs(s,{limit:32}).find(n=>C.contacts.includes(n.name)));l.run={start:{...at(s),preparationRevision:/** @type {Stamp} */(w.survey).revision,contact:contact.name},deadline:safeAdd(s.logicalTick,WAVE_WINDOW),rounds:[],cleanup:null,exit:null,witness:null,terminal:null};return 'First Wave began voluntarily at the Hall frontier outpost. Three panicked cohorts, six civilians, 12 integrity. Protect the route; each cohort must be answered within 8 ticks.';}
 const r=/** @type {Run} */(l.run);
 if(c.kind==='FIRST_WAVE_WITHDRAW'){close(s,r,'withdrawn','withdrawn');return 'Withdrew from First Wave. Saved civilians and damage remain recorded; no completion or unlock.';}
 if(c.kind==='FIRST_WAVE_DEFEND'){const x=resolveRound(s,r,/** @type {DefenseChoice} */(c.payload.choice),s.logicalTick,p.hp,safeAdd(s.revision,1));s.logicalTick=x.tick;p.hp=x.hpAfter;p.alive=p.hp>0;r.rounds.push(x);
  if(!p.alive)close(s,r,'failed','defeat');else if(integrity(r)===0)close(s,r,'failed','breach');
  return `Cohort ${x.index}: ${x.choice}; ${x.evacuation.ids.length} civilians escorted by the Hall along a cleared lane toward Eastern Approach, ${integrity(r)} integrity, ${p.hp} HP. `+(x.beast.disposition==='panic-flight'?(x.beast.leader?'The leader drove the herd straight past the defenders in panic.':x.beast.woundedBefore?'Already wounded, the beasts fled past rather than turning to fight.':'The last cohort fled along the open route.'):'Defense failed; the passage was breached or you fell.');}
 if(c.kind==='FIRST_WAVE_EVACUATE'){const fromTick=s.logicalTick,e=evacuation(evacuated(r),CIVILIANS-evacuated(r));s.logicalTick=safeAdd(s.logicalTick,cleanupTicks(r));r.cleanup={...at(s),fromTick,evacuation:e};return `Escorted ${e.ids.length} remaining civilians along the existing exit route. Hold achieved; carry the evidence out yourself.`;}
 // Spend the report tick now; the actual witness and terminal receipt are committed
 // only after all normal kernel settlement and living/location checks.
 s.logicalTick=safeAdd(s.logicalTick,1);return 'Attempted to report the firsthand flight evidence.';
}
/** @param {State} before @param {State} s @param {Command} c */
export function advanceFirstWave(before,s,c){const l=s.firstWave,r=l?.run;if(!l||!r||!before.firstWave)return '';const p=s.actors.pc_001,old=before.firstWave.run;
 if(!r.terminal){if(!p.alive){close(s,r,'failed','defeat');return '; First Wave failed: incapacitated.';}
  if(!local(s,r.exit?WAVE_EXIT:WAVE_OUTPOST)){
   if(!r.exit&&held(r)&&local(before,WAVE_OUTPOST)&&local(s,WAVE_EXIT)&&c.kind==='MOVE_AREA'&&c.actorId==='pc_001'&&playerAction(c)&&s.logicalTick===before.logicalTick+1&&s.logicalTick<=r.deadline){r.exit={...at(s),fromTick:before.logicalTick,from:WAVE_OUTPOST,to:WAVE_EXIT};}
   else {close(s,r,'withdrawn','left-post');return '; Left the defense or evidence route early; no completion.';}
  }
  if(c.kind==='FIRST_WAVE_REPORT'){
   if(!old||old.terminal||!held(r)||!r.exit||!local(s,WAVE_EXIT)||s.logicalTick!==before.logicalTick+1||s.logicalTick>r.deadline)throw Error('FIRST_WAVE_REPORT_SETTLEMENT_INVALID');
   const leader=/** @type {Round} */(r.rounds.find(x=>x.beast.leader)),wounded=/** @type {Round} */(r.rounds.find(x=>x.beast.woundedBefore)),e=r.exit;
   r.witness={...at(s),eventId:'nq_bt_firstwave',objectives:['hold_the_palisades','carry_out_proof'],sourceRevision:e.revision,sourceTick:e.tick,leaderRevision:leader.revision,woundedRevision:wounded.revision,exitRevision:e.revision,hpAtReport:p.hp};close(s,r,'completed','reported');
   return '; First Wave completed after settlement: outpost held, six civilians evacuated, living return with witnessed blind flight and wounded beasts fleeing past defenders. No loot or faction rank granted.';
  }
  if(s.logicalTick>=cutoff(r)){close(s,r,'failed',r.rounds.length<WAVE_COUNT?'unanswered':'deadline');return r.rounds.length<WAVE_COUNT?'; First Wave failed: an unanswered cohort damaged the post; unescorted civilians remain stranded.':'; First Wave failed: the evacuation or proof deadline expired.';}
  if(r.exit&&!old?.exit)return '; Reached Eastern Approach with firsthand evidence; report it explicitly before the deadline.';
  return '';
 }
 if(r.terminal.phase==='completed'&&!l.denOffer&&old?.terminal?.phase==='completed'&&c.actorId==='pc_001'&&playerAction(c)&&!c.kind.startsWith('CREATOR_')&&c.kind!=='ADMIN_GRANT'&&s.logicalTick>before.logicalTick&&p.alive&&!s.triggerQuests?.paused&&s.gameMode?.name!=='☕ Lotus Hearth'){
  l.denOffer={...at(s),eventId:DEN.eventId,triggerId:DEN.triggerId,sourceRevision:r.terminal.revision,sourceTick:r.terminal.tick};return '; Verified First Wave completion unlocked the optional Corrupted Den lead. Its expedition is not yet implemented.';
 }return '';
}
/** @param {ReadState} s */
export function firstWaveView(s){const l=s.firstWave;if(!l)return null;const r=l.run,p=preparation(s),phase=r?.terminal?.phase??(r?(r.exit?'proof-ready':held(r)?'held':r.rounds.length===WAVE_COUNT?'evacuate':'defending'):'available');
 const pressure=r&&phase==='defending'?wavePressure(s.seed,r.start.revision,r.rounds.length+1):null;
 const n=r?evacuated(r):0;
 return {phase,reason:r?.terminal?.reason??null,enabled:true,localOutpost:local(s,WAVE_OUTPOST),localExit:local(s,WAVE_EXIT),prepared:p?.phase==='prepared'&&!p.story,canStart:!r&&p?.phase==='prepared'&&!p.story,integrity:r?.terminal?.integrity??(r?integrity(r):INITIAL_INTEGRITY),evacuated:n,stranded:CIVILIANS-n,total:CIVILIANS,rounds:r?.rounds.length??0,totalRounds:WAVE_COUNT,remaining:r&&!r.terminal?Math.max(0,r.deadline-s.logicalTick):null,roundRemaining:r&&phase==='defending'?Math.max(0,cutoff(r)-s.logicalTick):null,pressure,choices:pressure===null?[]:/** @type {DefenseChoice[]} */(['escort','redirect','brace','strike']).map(choice=>({choice,...costs(choice,pressure)})),cleanupTicks:r&&phase==='evacuate'?cleanupTicks(r):null,held:r?held(r):false,proof:!!r?.witness,witness:r?.witness??null,observations:r?.rounds.map(x=>({id:x.beast.id,leader:x.beast.leader,wounded:x.beast.woundedBefore,disposition:x.beast.disposition,from:x.beast.from,to:x.beast.to}))??[],denUnlocked:!!l.denOffer};}
