/** Explicit player resolution of reviewed story objectives and a bounded local
 * farming trial and a sealed mineral-reference sample. Story attestations are not verified world outcomes. The trial
 * is an engine adaptation, NOT a simulation of the entire Everspring Basin.
 * No raw source scripts, free-form effects or automated reward claims. */
import {RESOLUTION_CATALOG,RESOLUTION_CATALOG_HASH,RESOLUTION_EXPANSION,RESOLUTION_EXPANDED_HASH,RESOLUTION_EXPEDITIONS,RESOLUTION_EXPEDITION_HASH,RESOLUTION_FIELD_EVENTS,RESOLUTION_FIELD_HASH} from './quest-resolution-catalog.js';
import {TRIGGER_QUEST_CATALOG,TRIGGER_QUEST_EXPANSION,TRIGGER_QUEST_EXPEDITIONS,TRIGGER_QUEST_FIELD_EVENTS} from './trigger-quest-catalog.js';
import {FIELD_EVENT_KINDS,BEAST_TIDE_QUEST,previewFieldEvent,applyFieldEvent,assertFieldEvent,beastTideView} from './quest-field-event.js';
import {EXPEDITION_KINDS,EXPEDITION_RULES,previewExpedition,applyExpedition,assertExpedition,expeditionQuestView} from './quest-expedition.js';
export {advanceQuestExpeditions,expeditionQuestView,PERMAFROST_QUEST} from './quest-expedition.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {safeAdd} from '../core/crypto.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';
import {socialConflictBlocks,unresolvedNpcHostility} from './npc-social.js';
import {abilityMovementBlocked,abilityQiBlocked} from '../source-systems/ability-catalog.js';
/** One sealed reference sample, from the miner's authored stockpile. No normal
 * inventory, extraction, exposure, payout, faction-wide acceptance or sale.
 * Black Market Ri requires vetted customers: that route remains a recorded plan. */
export const MINERAL_QUEST='Spirit Vein Divine Stone',MINERAL_MINER='Spirit Vein Miner Gwang-Dol',MINERAL_LOCATION='Spirit Vein Mine',MINERAL_AREA='Mining Shaft';
export const MINERAL_POLICY='sealed-reference-sample-v1',MINERAL_HEAR_TICKS=4,MINERAL_DECIDE_TICKS=2,MINERAL_TRANSFER_TICKS=2;
export const MINERAL_KINDS=Object.freeze(['QUEST_MINERAL_HEAR','QUEST_MINERAL_DECIDE','QUEST_MINERAL_DELIVER','QUEST_MINERAL_RETURN']);
export const MINERAL_ROUTES=Object.freeze({alliance:Object.freeze({label:'Report to Alliance',contact:'Inspector Dan',location:'Murim Alliance Headquarters'}),research:Object.freeze({label:'Entrust to Remnant Hand research',contact:'Remnant Hand Scout Tae',location:'Ashen Frontier Fort'}),blackmarket:Object.freeze({label:'Consider black-market sale (plan only)',contact:null,location:null})});
for(const route of Object.values(MINERAL_ROUTES))if(route.contact&&npcPositionAt(route.contact,0)?.locationId!==route.location)throw Error('QUEST_MINERAL_CONTACT_DRIFT');
if(npcPositionAt(MINERAL_MINER,0)?.locationId!==MINERAL_LOCATION||npcPositionAt(MINERAL_MINER,0)?.homeArea!==MINERAL_AREA)throw Error('QUEST_MINERAL_CONTACT_DRIFT');
/** @typedef {keyof typeof MINERAL_ROUTES} MineralRoute */
/** @typedef {{kind:'QUEST_MINERAL_HEAR'|'QUEST_MINERAL_DELIVER'|'QUEST_MINERAL_RETURN',payload:Record<string,never>}|{kind:'QUEST_MINERAL_DECIDE',payload:{route:MineralRoute}}} MineralAction */
/** @typedef {{policy:typeof MINERAL_POLICY,decision:(Stamp & {route:MineralRoute})|null,transfer:(Stamp & {kind:'delivered'|'returned',area:string})|null}} MineralReceipt */
/** Local fictional treatment pilot. Not a canonical recipe, global poison status,
 * or an assertion that the unnamed patient is cured. Travel rules stay unchanged. */
export const ANTIDOTE_QUEST='Poison Antidote Emergency',ANTIDOTE_SAGE='Poison Sage Mu',ANTIDOTE_HQ='Phantom Orchid Valley Headquarters',ANTIDOTE_CHAMBER='Alchemy Chamber';
export const ANTIDOTE_POLICY='supervised-antidote-case-v1',ANTIDOTE_CONSULT_TICKS=4,ANTIDOTE_BREW_TICKS=24,ANTIDOTE_TREAT_TICKS=4;
export const ANTIDOTE_LOTS=Object.freeze({gardenA:Object.freeze({label:'Garden sealed lot A',location:ANTIDOTE_HQ,area:'Inner Garden',hp:2,ticks:6}),gardenB:Object.freeze({label:'Garden sealed lot B',location:ANTIDOTE_HQ,area:'Inner Garden',hp:3,ticks:8}),marsh:Object.freeze({label:'Marsh-edge sealed lot',location:'Miasma Bog',area:null,hp:8,ticks:12})});
export const ANTIDOTE_KINDS=Object.freeze(['QUEST_ANTIDOTE_CONSULT','QUEST_ANTIDOTE_GATHER','QUEST_ANTIDOTE_BREW','QUEST_ANTIDOTE_TREAT']);
/** @typedef {keyof typeof ANTIDOTE_LOTS} AntidoteLot */
/** @typedef {{kind:'QUEST_ANTIDOTE_CONSULT'|'QUEST_ANTIDOTE_BREW'|'QUEST_ANTIDOTE_TREAT',payload:Record<string,never>}|{kind:'QUEST_ANTIDOTE_GATHER',payload:{lot:AntidoteLot}}} AntidoteAction */
/** @typedef {Stamp & {lot:AntidoteLot,fromTick:number,hpCost:number}} Collection */
/** @typedef {{policy:typeof ANTIDOTE_POLICY,consult:Stamp,lots:Collection[],brew:Stamp|null,treatment:Stamp|null}} AntidoteCase */
/** Reusable bounded local work: evidence, never arbitrary authored effects.
 * The ward is examined externally; a garrison drill is NOT the dusk raid. */
export const WARD_QUEST="The Demon Pagoda's Whisper",FORT_QUEST='Frontier Siege';
export const LOCAL_WORK_POLICY='local-field-work-v1';
/** @typedef {{quest:string,label:string,location:string,area:string,contact?:string,requires?:LocalWorkTask,ticks:number,hp:number,summary:string}} LocalWorkRule */
/** @typedef {'ward-consult'|'ward-inspect'|'fort-brief'|'fort-drill'|'fort-gate-check'} LocalWorkTask */
/** @type {Readonly<Record<LocalWorkTask,Readonly<LocalWorkRule>>>} */
export const LOCAL_WORK_TASKS=Object.freeze({
 'ward-consult':Object.freeze({quest:WARD_QUEST,label:'Consult Monk Jin-Tae',location:'Shaolin Temple',area:'Training Courtyard',contact:'Monk Jin-Tae',ticks:4,hp:0,summary:'Discussed the planned exterior ward inspection with Monk Jin-Tae; no diagnosis or secret testimony established.'}),
 'ward-inspect':Object.freeze({quest:WARD_QUEST,label:'Inspect the exterior ward',location:'Shaolin Temple',area:'Demon Pagoda',requires:/** @type {const} */('ward-consult'),ticks:8,hp:0,summary:'Examined the exterior of the sealed pagoda and its barred entrance. Investigation recorded; no entry, ward breach, diagnosis, or fate of the master established.'}),
 'fort-brief':Object.freeze({quest:FORT_QUEST,label:'Consult Captain Yeo-Ra Shingun',location:'Ashen Frontier Fort',area:'gate',contact:'Captain Yeo-Ra Shingun',ticks:4,hp:0,summary:'Discussed local defensive preparation with the captain. No raid or secret seal flaw established.'}),
 'fort-drill':Object.freeze({quest:FORT_QUEST,label:'Practice the formation drill',location:'Ashen Frontier Fort',area:'courtyard',requires:/** @type {const} */('fort-brief'),ticks:12,hp:3,summary:'Completed a local formation drill with 3 HP exertion. No enemy encounter, raid victory, or improvement to the actual Mandate Seal established.'}),
 'fort-gate-check':Object.freeze({quest:FORT_QUEST,label:'Check the gate exterior',location:'Ashen Frontier Fort',area:'gate',requires:/** @type {const} */('fort-drill'),ticks:6,hp:0,summary:'Inspected the gate exterior after the drill. Local preparation recorded, not discovery or repair of the hidden Mandate Seal flaw, and not a completed siege objective.'})
});
/** @typedef {{kind:'QUEST_LOCAL_WORK',payload:{task:LocalWorkTask}}} LocalWorkAction */
/** @typedef {Stamp & {task:LocalWorkTask,fromTick:number,hpCost:number}} LocalWorkReceipt */
/** @typedef {{policy:typeof LOCAL_WORK_POLICY,receipts:LocalWorkReceipt[]}} LocalWorkLedger */
/** A reviewed scenario adaptation: the gate's exterior ward support is locally
 * disturbed after the verified watch. Not a revelation of private canon or
 * a simulation of the entire Mandate Seal. */
export const SEAL_POLICY='frontier-local-seal-v1',SEAL_SITE='Ashen Frontier Fort',SEAL_AREA='gate',SEAL_CAPTAIN='Captain Yeo-Ra Shingun',SEAL_INSPECT_TICKS=8;
export const SEAL_CHOICES=Object.freeze({repair:Object.freeze({label:'Reinforce local ward support',ticks:24,stones:4,qi:12}),report:Object.freeze({label:'Report observation to captain',ticks:4,stones:0,qi:0}),conceal:Object.freeze({label:'Keep observation private',ticks:2,stones:0,qi:0})});
export const SEAL_KINDS=Object.freeze(['QUEST_SEAL_INSPECT','QUEST_SEAL_RESOLVE']);
/** @typedef {keyof typeof SEAL_CHOICES} SealChoice */
/** @typedef {{kind:'QUEST_SEAL_INSPECT',payload:Record<string,never>}|{kind:'QUEST_SEAL_RESOLVE',payload:{choice:SealChoice}}} SealAction */
/** @typedef {{policy:typeof SEAL_POLICY,inspection:Stamp,decision:(Stamp & {choice:SealChoice,fromTick:number,stones:number,qi:number})|null}} SealReceipt */
export const RESOLUTION_KINDS=Object.freeze(['QUEST_RESOLUTION_ATTEST','QUEST_RESOLUTION_RETRACT','QUEST_BLIGHT_INSPECT','QUEST_BLIGHT_INTERVENE','QUEST_BLIGHT_VERIFY','QUEST_BLIGHT_CLAIM',...MINERAL_KINDS,...ANTIDOTE_KINDS,'QUEST_LOCAL_WORK',...SEAL_KINDS,...EXPEDITION_KINDS,...FIELD_EVENT_KINDS]);
export const BLIGHT_QUEST='Spirit Grain Blight';
export const BLIGHT_LOCATION='Everspring Gardens',BLIGHT_AREA='Garden of Ages',BLIGHT_FARMER='Farmer Soo-Jin';
export const BLIGHT_POLICY='garden-trial-v1',BLIGHT_INSPECT_TICKS=4,BLIGHT_WAIT_TICKS=32,BLIGHT_VERIFY_TICKS=4,BLIGHT_REWARD=8;
export const BLIGHT_CHOICES=Object.freeze({resistant:Object.freeze({label:'Breed resistant grain',ticks:96,stones:4,qi:0,crop:'resistant grain'}),purify:Object.freeze({label:'Purify trial soil',ticks:64,stones:0,qi:12,crop:'restored spirit grain'}),adapt:Object.freeze({label:'Plant an adapted crop',ticks:128,stones:2,qi:0,crop:'adapted crop'})});
/** @typedef {keyof typeof BLIGHT_CHOICES} Choice */
/** @typedef {import('./quest-field-event.js').FieldEventAction|import('./quest-expedition.js').ExpeditionAction|SealAction|LocalWorkAction|AntidoteAction|MineralAction|{kind:'QUEST_RESOLUTION_ATTEST'|'QUEST_RESOLUTION_RETRACT',payload:{questId:string,objectiveId:string}}|{kind:'QUEST_BLIGHT_INTERVENE',payload:{choice:Choice}}|{kind:'QUEST_BLIGHT_INSPECT'|'QUEST_BLIGHT_VERIFY'|'QUEST_BLIGHT_CLAIM',payload:Record<string,never>}} ResolutionAction */
/** @typedef {{revision:number,tick:number}} Stamp */
/** @typedef {Stamp & {objectiveId:string,kind:'player-attested'|'field-inspection'|'miner-consultation'|'mineral-decision'|'antidote-gathered'|'antidote-treated'|'ward-inspected'|'frontier-defended'|'seal-local-decision'|'expedition-phase'|'field-event'}} ObjectiveReceipt */
/** @typedef {{choice:Choice,revision:number,fromTick:number,tick:number,stones:number,qi:number}} Intervention */
/** @typedef {{policy:typeof BLIGHT_POLICY,intervention:Intervention|null,verified:Stamp|null,paid:(Stamp & {amount:number})|null}} Trial */
/** @typedef {{questId:string,objectives:ObjectiveReceipt[],trial:Trial|null,mineral?:MineralReceipt,seal?:SealReceipt,expedition?:import('./quest-expedition.js').ExpeditionReceipt,fieldEvent?:import('./quest-field-event.js').FieldEventReceipt}} ResolutionRow */
/** @typedef {{version:1,catalogHash:string,records:ResolutionRow[]}} ResolutionLedger */
/** @typedef {import('./trigger-quests.js').TriggerQuestState & import('../source-systems/ability-catalog.js').AbilityState & {wallets:Record<string,Record<string,number>>,questResolution?:ResolutionLedger,antidoteCase?:AntidoteCase,localQuestWork?:LocalWorkLedger}} ResolutionState */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
const legacyIds=new Set(RESOLUTION_CATALOG.map(r=>r.id));
const rules=new Map([...RESOLUTION_CATALOG,...RESOLUTION_EXPANSION,...RESOLUTION_EXPEDITIONS,...RESOLUTION_FIELD_EVENTS].map(r=>[r.id,r]));
for(const r of [...TRIGGER_QUEST_CATALOG,...TRIGGER_QUEST_EXPANSION,...TRIGGER_QUEST_EXPEDITIONS,...TRIGGER_QUEST_FIELD_EVENTS]){const rule=rules.get(r.quest.id);if(!rule||rule.objectives.length<1||rule.objectives.length>8||rule.objectives[0].id!==r.quest.sourceObjectiveId)throw Error('QUEST_RESOLUTION_CATALOG_DRIFT');}
if(rules.size!==TRIGGER_QUEST_CATALOG.length+TRIGGER_QUEST_EXPANSION.length+TRIGGER_QUEST_EXPEDITIONS.length+TRIGGER_QUEST_FIELD_EVENTS.length)throw Error('QUEST_RESOLUTION_CATALOG_DRIFT');
/** @param {unknown} v @returns {v is Choice} */
const isChoice=v=>typeof v==='string'&&Object.hasOwn(BLIGHT_CHOICES,v);
/** @param {ResolutionState} s @param {string} id */
const prepared=(s,id)=>s.triggerQuests?.records.find(r=>r.questId===id&&r.status==='prepared')?.closed;
/** @param {ResolutionState} s @param {string} id */
const record=(s,id)=>s.questResolution?.records.find(r=>r.questId===id);
/** @param {ResolutionState} s @param {Stamp} stamp @param {Stamp} previous @param {number} minDelta */
const after=(s,stamp,previous,minDelta=0)=>int(stamp.revision,previous.revision+1,s.revision)&&int(stamp.tick,previous.tick+minDelta,s.logicalTick);
/** @returns {never} */function bad(){throw Error('QUEST_RESOLUTION_STATE_INVALID');}
/** @param {ResolutionState} s */
export function assertQuestResolution(s){
 assertAntidote(s);assertLocalWork(s);assertFrontierDefense(s);const x=s.questResolution;if(x===undefined)return;
 if(!s.triggerQuests||!exact(x,['version','catalogHash','records'])||x.version!==1||(x.catalogHash!==RESOLUTION_CATALOG_HASH&&!(s.triggerQuests.expanded&&x.catalogHash===RESOLUTION_EXPANDED_HASH)&&!(s.triggerQuests.expeditions&&x.catalogHash===RESOLUTION_EXPEDITION_HASH)&&!(s.triggerQuests.fieldEvents&&x.catalogHash===RESOLUTION_FIELD_HASH))||!Array.isArray(x.records)||x.records.length<1||x.records.length>rules.size)bad();
 const seen=new Set();let lastStart=0;
 for(const r of x.records){
  if(!exact(r,['questId','objectives','trial',...(Object.hasOwn(r,'mineral')?['mineral']:[]),...(Object.hasOwn(r,'seal')?['seal']:[]),...(Object.hasOwn(r,'expedition')?['expedition']:[]),...(Object.hasOwn(r,'fieldEvent')?['fieldEvent']:[])])||typeof r.questId!=='string'||seen.has(r.questId))bad();
  const d=rules.get(r.questId),p=prepared(s,r.questId);if(!d||!p||!legacyIds.has(r.questId)&&x.catalogHash===RESOLUTION_CATALOG_HASH||EXPEDITION_RULES.has(r.questId)&&x.catalogHash!==RESOLUTION_EXPEDITION_HASH&&x.catalogHash!==RESOLUTION_FIELD_HASH||r.questId===BEAST_TIDE_QUEST&&x.catalogHash!==RESOLUTION_FIELD_HASH||!Array.isArray(r.objectives)||r.objectives.length<1||r.objectives.length>d.objectives.length)bad();
  let prev=p;
  for(const [i,e] of r.objectives.entries()){
   if(!exact(e,['objectiveId','kind','revision','tick'])||e.objectiveId!==d.objectives[i].id||!['player-attested','field-inspection','miner-consultation','mineral-decision','antidote-gathered','antidote-treated','ward-inspected','frontier-defended','seal-local-decision','expedition-phase','field-event'].includes(e.kind)||!after(s,e,prev,e.kind==='field-inspection'?BLIGHT_INSPECT_TICKS:e.kind==='miner-consultation'?MINERAL_HEAR_TICKS:e.kind==='mineral-decision'?MINERAL_DECIDE_TICKS:0))bad();
   if(e.kind==='field-inspection'&&(r.questId!==BLIGHT_QUEST||i!==0||e.tick<prev.tick+BLIGHT_INSPECT_TICKS))bad();
   if(e.kind==='miner-consultation'&&(r.questId!==MINERAL_QUEST||i!==0)||e.kind==='mineral-decision'&&(r.questId!==MINERAL_QUEST||i!==1||r.objectives[0].kind!=='miner-consultation'))bad();
   if(e.kind==='antidote-gathered'&&(r.questId!==ANTIDOTE_QUEST||i!==0||!s.antidoteCase)||e.kind==='antidote-treated'&&(r.questId!==ANTIDOTE_QUEST||i!==1||!s.antidoteCase||r.objectives[0].kind!=='antidote-gathered'))bad();
   if(e.kind==='ward-inspected'&&(r.questId!==WARD_QUEST||i!==0||!s.localQuestWork?.receipts.some(w=>w.task==='ward-inspect'&&w.revision===e.revision&&w.tick===e.tick)))bad();
   if(e.kind==='frontier-defended'&&(r.questId!==FORT_QUEST||i!==0||s.npcCombat?.frontier?.watch?.status!=='held'||s.npcCombat.frontier.watch.revision!==e.revision||s.npcCombat.frontier.watch.tick!==e.tick))bad();
   if(e.kind==='seal-local-decision'&&(r.questId!==FORT_QUEST||i!==1||!r.seal?.decision||r.seal.decision.revision!==e.revision||r.seal.decision.tick!==e.tick))bad();
   prev=e;
  }
  const first=r.objectives[0];if(first.revision<=lastStart)bad();lastStart=first.revision;seen.add(r.questId);
  assertSeal(s,r);assertExpedition(s,r,p);assertFieldEvent(s,r);
  if(!EXPEDITION_RULES.has(r.questId)&&r.objectives.some(o=>o.kind==='expedition-phase'))bad();
  const m=r.mineral;
  if(first.kind==='miner-consultation'){
   if(r.trial!==null||!m||!exact(m,['policy','decision','transfer'])||m.policy!==MINERAL_POLICY||!mineralContactProof(s,MINERAL_MINER,MINERAL_LOCATION,MINERAL_AREA,first.tick-MINERAL_HEAR_TICKS))bad();
   const second=r.objectives[1],d=m.decision,t=m.transfer;
   if(d===null){if(t!==null||second&&second.kind!=='player-attested')bad();}
   else{
    if(!exact(d,['route','revision','tick'])||!isMineralRoute(d.route)||second?.kind!=='mineral-decision'||second.revision!==d.revision||second.tick!==d.tick||!mineralContactProof(s,MINERAL_MINER,MINERAL_LOCATION,MINERAL_AREA,d.tick-MINERAL_DECIDE_TICKS))bad();
    if(t!==null){
     if(!exact(t,['kind','revision','tick','area'])||!['delivered','returned'].includes(t.kind)||d.route==='blackmarket'||!after(s,t,d,MINERAL_TRANSFER_TICKS)||typeof t.area!=='string')bad();
     const dest=MINERAL_ROUTES[d.route];
     if(t.kind==='returned'?(t.area!==MINERAL_AREA||!mineralContactProof(s,MINERAL_MINER,MINERAL_LOCATION,t.area,t.tick-MINERAL_TRANSFER_TICKS)):!dest.contact||!dest.location||!mineralContactProof(s,dest.contact,dest.location,t.area,t.tick-MINERAL_TRANSFER_TICKS))bad();
    }
   }
  }else if(Object.hasOwn(r,'mineral'))bad();
  const t=r.trial;
  if(first.kind!=='field-inspection'){if(t!==null)bad();continue;}
  if(!t||!exact(t,['policy','intervention','verified','paid'])||t.policy!==BLIGHT_POLICY)bad();
  const i=t.intervention,v=t.verified,pay=t.paid;
  if(i===null){if(v!==null||pay!==null)bad();continue;}
  if(!exact(i,['choice','revision','fromTick','tick','stones','qi'])||!isChoice(i.choice)||!after(s,i,first,BLIGHT_CHOICES[i.choice].ticks)||!int(i.fromTick,first.tick,s.logicalTick)||i.tick-i.fromTick!==BLIGHT_CHOICES[i.choice].ticks||i.stones!==BLIGHT_CHOICES[i.choice].stones||i.qi!==BLIGHT_CHOICES[i.choice].qi||i.tick>Number.MAX_SAFE_INTEGER-BLIGHT_WAIT_TICKS-BLIGHT_VERIFY_TICKS)bad();
  if(v===null){if(pay!==null)bad();continue;}
  if(!exact(v,['revision','tick'])||!after(s,v,i,BLIGHT_WAIT_TICKS+BLIGHT_VERIFY_TICKS))bad();
  if(pay!==null&&(!exact(pay,['revision','tick','amount'])||!after(s,pay,v)||pay.amount!==BLIGHT_REWARD))bad();
 }
 // Each commit can add only one resolution receipt, including across quests.
 const revisions=new Set();for(const r of x.records){for(const e of [...r.objectives,r.trial?.intervention,r.trial?.verified,r.trial?.paid,r.mineral?.transfer,r.seal?.inspection,...(r.expedition?.terminal&&r.expedition.terminal.outcome!=='escaped'?[r.expedition.terminal]:[])]){if(!e)continue;if(revisions.has(e.revision))bad();revisions.add(e.revision);}}
}
/** @param {ResolutionState} s */
function calm(s){const p=s.actors.pc_001;return !!p?.alive&&p.hp*2>p.maxHp&&p.meridianIntegrity>=70&&!s.npcCombat?.active&&!s.sourceCombat?.bind&&!s.sourceStatuses?.burn&&!s.sourceStatuses?.frost&&!s.abilityEffects?.active?.bind;}
/** @param {ResolutionState} s @param {boolean} farmer */
function requirePlot(s,farmer){const p=s.actors.pc_001;if(p.locationId!==BLIGHT_LOCATION||p.areaId!==BLIGHT_AREA)throw Error('QUEST_BLIGHT_PLOT_REQUIRED');if(farmer&&!localScheduledNPCs(s,{limit:32}).some(n=>n.name===BLIGHT_FARMER))throw Error('QUEST_BLIGHT_FARMER_REQUIRED');}
/** @param {ResolutionState} s @param {Command} c */
export function previewQuestResolution(s,c){
 if(!RESOLUTION_KINDS.includes(c.kind)||c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))throw Error('QUEST_RESOLUTION_PLAYER_REQUIRED');
 if(FIELD_EVENT_KINDS.includes(c.kind)){previewFieldEvent(s,c);return;}
 if(EXPEDITION_KINDS.includes(c.kind)){previewExpedition(s,c);return;}
 if(SEAL_KINDS.includes(c.kind)){previewSeal(s,c);return;}
 if(c.kind==='QUEST_LOCAL_WORK'){previewLocalWork(s,c);return;}
 if(MINERAL_KINDS.includes(c.kind)){previewMineral(s,c);return;}
 if(ANTIDOTE_KINDS.includes(c.kind)){previewAntidote(s,c);return;}
 const p=c.payload,attest=c.kind==='QUEST_RESOLUTION_ATTEST',retract=c.kind==='QUEST_RESOLUTION_RETRACT',intervene=c.kind==='QUEST_BLIGHT_INTERVENE';
 if(!exact(p,attest||retract?['questId','objectiveId']:intervene?['choice']:[]))throw Error('QUEST_RESOLUTION_PAYLOAD_INVALID');
 const id=attest||retract?p.questId:BLIGHT_QUEST;if(typeof id!=='string'||!rules.has(id)||!prepared(s,id))throw Error('QUEST_RESOLUTION_PREPARATION_REQUIRED');
 if(!calm(s))throw Error('QUEST_RESOLUTION_SCENE_BUSY');
 const r=record(s,id),count=r?.objectives.length??0,t=r?.trial;
 if(retract){const last=r?.objectives.at(-1);if(last?.kind!=='player-attested'||last.objectiveId!==p.objectiveId)throw Error('QUEST_RESOLUTION_RETRACT_LAST_ATTESTATION');return;}
 if(attest){if(r?.expedition)throw Error('QUEST_EXPEDITION_MECHANICAL_ACTIVE');if(count>=Number(rules.get(id)?.objectives.length)||p.objectiveId!==rules.get(id)?.objectives[count]?.id)throw Error('QUEST_RESOLUTION_OBJECTIVE_ORDER');return;}
 if(c.kind==='QUEST_BLIGHT_INSPECT'){if(r)throw Error('QUEST_BLIGHT_ALREADY_RESOLVED_FIRST');requirePlot(s,true);safeAdd(s.logicalTick,BLIGHT_INSPECT_TICKS);return;}
 if(!t)throw Error('QUEST_BLIGHT_INSPECTION_REQUIRED');
 if(intervene){if(t.intervention)throw Error('QUEST_BLIGHT_INTERVENTION_EXISTS');if(!isChoice(p.choice))throw Error('QUEST_BLIGHT_CHOICE_INVALID');requirePlot(s,false);const d=BLIGHT_CHOICES[p.choice];if(s.wallets.pc_001.spirit_stones<d.stones)throw Error('QUEST_BLIGHT_FUNDS');if(s.actors.pc_001.qi<d.qi||d.qi>0&&(s.actors.pc_001.realmId==='Uncultivated'||abilityQiBlocked(s,'pc_001')))throw Error('QUEST_BLIGHT_QI');safeAdd(safeAdd(s.logicalTick,d.ticks),BLIGHT_WAIT_TICKS+BLIGHT_VERIFY_TICKS);return;}
 if(!t.intervention)throw Error('QUEST_BLIGHT_INTERVENTION_REQUIRED');
 if(c.kind==='QUEST_BLIGHT_VERIFY'){if(t.verified)throw Error('QUEST_BLIGHT_ALREADY_VERIFIED');requirePlot(s,true);if(s.logicalTick-t.intervention.tick<BLIGHT_WAIT_TICKS)throw Error('QUEST_BLIGHT_OBSERVATION_PENDING');safeAdd(s.logicalTick,BLIGHT_VERIFY_TICKS);return;}
 if(!t.verified)throw Error('QUEST_BLIGHT_VERIFICATION_REQUIRED');if(t.paid)throw Error('QUEST_BLIGHT_ALREADY_PAID');requirePlot(s,true);safeAdd(s.wallets.pc_001.spirit_stones,BLIGHT_REWARD);
}
/** @param {ResolutionState} s @param {Command} c */
export function applyQuestResolution(s,c){
 previewQuestResolution(s,c);if(FIELD_EVENT_KINDS.includes(c.kind))return applyFieldEvent(s,c);if(EXPEDITION_KINDS.includes(c.kind))return applyExpedition(s,c);if(SEAL_KINDS.includes(c.kind))return applySeal(s,c);if(c.kind==='QUEST_LOCAL_WORK')return applyLocalWork(s,c);if(MINERAL_KINDS.includes(c.kind))return applyMineral(s,c);if(ANTIDOTE_KINDS.includes(c.kind))return applyAntidote(s,c);const p=c.payload,id=['QUEST_RESOLUTION_ATTEST','QUEST_RESOLUTION_RETRACT'].includes(c.kind)?/** @type {string} */(p.questId):BLIGHT_QUEST;
 const x=s.questResolution??(s.questResolution={version:1,catalogHash:RESOLUTION_CATALOG_HASH,records:[]});
 if(id===BEAST_TIDE_QUEST)x.catalogHash=RESOLUTION_FIELD_HASH;else if(EXPEDITION_RULES.has(id)&&x.catalogHash!==RESOLUTION_FIELD_HASH)x.catalogHash=RESOLUTION_EXPEDITION_HASH;else if(!legacyIds.has(id)&&x.catalogHash!==RESOLUTION_EXPEDITION_HASH&&x.catalogHash!==RESOLUTION_FIELD_HASH)x.catalogHash=RESOLUTION_EXPANDED_HASH;
 let r=record(s,id);if(!r){r={questId:id,objectives:[],trial:null};x.records.push(r);}
 const at=()=>({revision:safeAdd(s.revision,1),tick:s.logicalTick});
 if(c.kind==='QUEST_RESOLUTION_RETRACT'){r.objectives.pop();if(!r.objectives.length)x.records=x.records.filter(row=>row.questId!==id);if(!x.records.length)delete s.questResolution;return 'Retracted player-attested objective: '+id+' / '+String(p.objectiveId)+' (no mechanical effects reversed)';}
 if(c.kind==='QUEST_RESOLUTION_ATTEST'){r.objectives.push({...at(),objectiveId:/** @type {string} */(p.objectiveId),kind:'player-attested'});return 'Player-attested objective: '+id+' / '+String(p.objectiveId)+' (not mechanical proof; no reward)';}
 if(c.kind==='QUEST_BLIGHT_INSPECT'){s.logicalTick=safeAdd(s.logicalTick,BLIGHT_INSPECT_TICKS);r.objectives.push({...at(),objectiveId:'examine_the_blight',kind:'field-inspection'});r.trial={policy:BLIGHT_POLICY,intervention:null,verified:null,paid:null};return 'Examined blighted grain with Farmer Soo-Jin; altered soil qi identified. Local field trial available; basin not resolved.';}
 const t=/** @type {Trial} */(r.trial);
 if(c.kind==='QUEST_BLIGHT_INTERVENE'){const choice=/** @type {Choice} */(p.choice),d=BLIGHT_CHOICES[choice],fromTick=s.logicalTick;s.wallets.pc_001.spirit_stones-=d.stones;s.actors.pc_001.qi-=d.qi;s.logicalTick=safeAdd(s.logicalTick,d.ticks);t.intervention={choice,fromTick,...at(),stones:d.stones,qi:d.qi};return 'Trial planted: '+d.label+'; '+d.ticks+' ticks, '+d.stones+' stones, '+d.qi+' Qi. Await observation.';}
 if(c.kind==='QUEST_BLIGHT_VERIFY'){s.logicalTick=safeAdd(s.logicalTick,BLIGHT_VERIFY_TICKS);t.verified=at();return 'Farmer Soo-Jin verified the local trial plot: '+BLIGHT_CHOICES[/** @type {Intervention} */(t.intervention).choice].crop+'. Local result only; basin resolution requires story confirmation.';}
 s.wallets.pc_001.spirit_stones=safeAdd(s.wallets.pc_001.spirit_stones,BLIGHT_REWARD);t.paid={...at(),amount:BLIGHT_REWARD};return 'Collected one-time local field-trial service reward: '+BLIGHT_REWARD+' Spirit Stones (engine policy, not an authored quest payout).';
}
/** @param {unknown} v @returns {v is MineralRoute} */
function isMineralRoute(v){return typeof v==='string'&&Object.hasOwn(MINERAL_ROUTES,v);}
/** Historical acquaintance and schedule evidence. Current life/hostility is
 * checked at action time by replay, not imposed on a historical receipt.
 * @param {ResolutionState} s @param {string} name @param {string} location @param {string} area @param {number} tick */
function mineralContactProof(s,name,location,area,tick){
 const c=s.npcMemory?.contacts?.[name],p=npcPositionAt(name,tick,{seed:s.seed});
 return !!c&&c.firstSeenTick<=tick&&p?.locationId===location&&p.areaId===area;
}
/** @param {ResolutionState} s @param {string} name @param {string} location @param {string=} area */
function requireMineralContact(s,name,location,area){
 const p=s.actors.pc_001;
 if(p.locationId!==location||area!==undefined&&p.areaId!==area)throw Error('QUEST_MINERAL_LOCATION_REQUIRED');
 if(!p.areaId||!s.npcMemory?.contacts?.[name]?.visits||!localScheduledNPCs(s,{limit:32}).some(n=>n.name===name))throw Error('QUEST_MINERAL_CONTACT_REQUIRED');
 const id=Object.entries(s.npcCombat?.bindings??{}).find(([,b])=>b.kind==='authored'&&b.name===name)?.[0];
 if(id&&unresolvedNpcHostility(/** @type {import('../core/kernel.js').KernelState} */(s),id)||socialConflictBlocks(/** @type {import('../core/kernel.js').KernelState} */(s),name))throw Error('QUEST_MINERAL_HOSTILITY');
}
/** @param {ResolutionState} s @param {Command} c */
function previewMineral(s,c){
 if(!prepared(s,MINERAL_QUEST))throw Error('QUEST_RESOLUTION_PREPARATION_REQUIRED');
 if(!calm(s)||s.rpgProgression?.seclusion||abilityMovementBlocked(s,'pc_001'))throw Error('QUEST_RESOLUTION_SCENE_BUSY');
 const p=c.payload,choose=c.kind==='QUEST_MINERAL_DECIDE',hear=c.kind==='QUEST_MINERAL_HEAR';
 if(!exact(p,choose?['route']:[]))throw Error('QUEST_RESOLUTION_PAYLOAD_INVALID');
 const r=record(s,MINERAL_QUEST),m=r?.mineral;
 if(hear){if(r)throw Error('QUEST_MINERAL_ALREADY_HEARD');requireMineralContact(s,MINERAL_MINER,MINERAL_LOCATION,MINERAL_AREA);safeAdd(s.logicalTick,MINERAL_HEAR_TICKS);return;}
 if(!m)throw Error('QUEST_MINERAL_HEARING_REQUIRED');
 if(choose){if(m.decision||r?.objectives.length!==1)throw Error('QUEST_MINERAL_ALREADY_DECIDED');if(!isMineralRoute(p.route))throw Error('QUEST_MINERAL_ROUTE_INVALID');requireMineralContact(s,MINERAL_MINER,MINERAL_LOCATION,MINERAL_AREA);safeAdd(s.logicalTick,MINERAL_DECIDE_TICKS);return;}
 if(!m.decision||m.decision.route==='blackmarket'||m.transfer)throw Error('QUEST_MINERAL_NO_CARGO');
 if(c.kind==='QUEST_MINERAL_RETURN')requireMineralContact(s,MINERAL_MINER,MINERAL_LOCATION,MINERAL_AREA);
 else{const route=MINERAL_ROUTES[m.decision.route];if(!route.contact||!route.location)throw Error('QUEST_MINERAL_NO_CARGO');requireMineralContact(s,route.contact,route.location);}
 safeAdd(s.logicalTick,MINERAL_TRANSFER_TICKS);
}
/** @param {ResolutionState} s @param {Command} c */
function applyMineral(s,c){
 const x=s.questResolution??(s.questResolution={version:1,catalogHash:RESOLUTION_EXPANDED_HASH,records:[]});if(x.catalogHash!==RESOLUTION_EXPEDITION_HASH&&x.catalogHash!==RESOLUTION_FIELD_HASH)x.catalogHash=RESOLUTION_EXPANDED_HASH;
 const at=()=>({revision:safeAdd(s.revision,1),tick:s.logicalTick});
 if(c.kind==='QUEST_MINERAL_HEAR'){
  s.logicalTick=safeAdd(s.logicalTick,MINERAL_HEAR_TICKS);
  x.records.push({questId:MINERAL_QUEST,objectives:[{...at(),objectiveId:'hear_gwang_dol',kind:'miner-consultation'}],trial:null,mineral:{policy:MINERAL_POLICY,decision:null,transfer:null}});
  return 'Discussed the divine-qi discovery with Gwang-Dol; one sealed reference sample is recorded in his custody. No loose stones, exposure or payout.';
 }
 const r=/** @type {ResolutionRow} */(record(s,MINERAL_QUEST)),m=/** @type {MineralReceipt} */(r.mineral);
 if(c.kind==='QUEST_MINERAL_DECIDE'){
  const route=/** @type {MineralRoute} */(c.payload.route);s.logicalTick=safeAdd(s.logicalTick,MINERAL_DECIDE_TICKS);
  m.decision={...at(),route};r.objectives.push({...at(),objectiveId:'decide_the_stones',kind:'mineral-decision'});
  return 'Recorded mineral decision: '+MINERAL_ROUTES[route].label+(route==='blackmarket'?'; sample stays with the miner. No vetted buyer or funded sale.':'; player holds one sealed reference sample for optional local handover or return. No faction-wide acceptance.')+' No reward.';
 }
 s.logicalTick=safeAdd(s.logicalTick,MINERAL_TRANSFER_TICKS);
 m.transfer={...at(),kind:c.kind==='QUEST_MINERAL_RETURN'?'returned':'delivered',area:/** @type {string} */(s.actors.pc_001.areaId)};
 return m.transfer.kind==='returned'?'Returned the sealed reference sample to Gwang-Dol. Decision remains a journal record. No reward.':'Handed one sealed reference sample to '+MINERAL_ROUTES[/** @type {NonNullable<MineralReceipt["decision"]>} */(m.decision).route].contact+' for local evaluation. Not a faction decision, exposure, sale or payout.';
}
/** Player-known sample custody, not inventory, NPC wealth, or remote knowledge.
 * No extra projection property for untouched/legacy quest rows.
 * @param {ResolutionState} s */
export function mineralQuestView(s){
 if(!prepared(s,MINERAL_QUEST))return null;
 const r=record(s,MINERAL_QUEST),m=r?.mineral,d=m?.decision,t=m?.transfer;
 const route=d?MINERAL_ROUTES[d.route]:null;
 return {phase:!r?'available':!m?'story-only':t?.kind==='returned'?'returned':t?.kind==='delivered'?'delivered':d?.route==='blackmarket'?'plan-only':d?'carrying':r.objectives.length===2?'story-attested':'heard',route:d?.route??null,custodian:!m?null:t?.kind==='delivered'?route?.contact??null:d&&d.route!=='blackmarket'&&!t?'player':MINERAL_MINER,destination:route?.location??null,contact:route?.contact??null,quantity:m?1:0};
}
/** @param {ResolutionState} s */
export function questResolutionView(s){
 return (s.triggerQuests?.records??[]).filter(r=>r.status==='prepared').map(r=>{
  const d=/** @type {import('./quest-resolution-catalog.js').ResolutionRule} */(rules.get(r.questId)),x=record(s,r.questId),t=x?.trial,i=t?.intervention;
  return {id:r.questId,objectives:d.objectives.slice(0,Math.min(d.objectives.length,(x?.objectives.length??0)+1)).map((o,n)=>({id:o.id,label:o.label,status:x?.objectives[n]?.kind??'pending'})),nextObjective:d.objectives[x?.objectives.length??0]?.id??null,retractableObjective:x?.objectives.at(-1)?.kind==='player-attested'?x.objectives.at(-1)?.objectiveId??null:null,storyRecorded:x?.objectives.length===d.objectives.length,...(EXPEDITION_RULES.has(r.questId)?{expedition:expeditionQuestView(s,r.questId)}:{}),...(r.questId===BEAST_TIDE_QUEST?{fieldEvent:beastTideView(s)}:{}),trial:r.questId!==BLIGHT_QUEST?null:{phase:!x?'available':!t?'story-only':t.paid?'paid':t.verified?'verified':i?'growing':'inspected',choice:i?.choice??null,crop:t?.verified&&i?BLIGHT_CHOICES[i.choice].crop:null,readyTick:i?safeAdd(i.tick,BLIGHT_WAIT_TICKS):null,reward:t?.paid?.amount??0}};
 });
}

/** @param {unknown} v @returns {v is AntidoteLot} */
function isAntidoteLot(v){return typeof v==='string'&&Object.hasOwn(ANTIDOTE_LOTS,v);}
/** @param {ResolutionState} s */
function assertAntidote(s){
 const a=s.antidoteCase;if(a===undefined)return;
 const start=prepared(s,ANTIDOTE_QUEST);
 if(!start||!exact(a,['policy','consult','lots','brew','treatment'])||a.policy!==ANTIDOTE_POLICY||!exact(a.consult,['revision','tick'])||!after(s,a.consult,start,ANTIDOTE_CONSULT_TICKS)||!mineralContactProof(s,ANTIDOTE_SAGE,ANTIDOTE_HQ,ANTIDOTE_CHAMBER,a.consult.tick-ANTIDOTE_CONSULT_TICKS)||!Array.isArray(a.lots)||a.lots.length>3)bad();
 let prev=a.consult;const seen=new Set();
 for(const l of a.lots){
  if(!exact(l,['lot','fromTick','revision','tick','hpCost'])||!isAntidoteLot(l.lot)||seen.has(l.lot))bad();
  const rule=ANTIDOTE_LOTS[l.lot];
  if(!after(s,l,prev,rule.ticks)||!int(l.fromTick,prev.tick,s.logicalTick)||l.tick-l.fromTick!==rule.ticks||l.hpCost!==rule.hp)bad();
  seen.add(l.lot);prev=l;
 }
 const row=record(s,ANTIDOTE_QUEST),first=row?.objectives[0],second=row?.objectives[1];
 if(a.lots.length===3){if(first?.kind!=='antidote-gathered'||first.revision!==prev.revision||first.tick!==prev.tick)bad();}
 else if(first?.kind==='antidote-gathered'||a.brew!==null||a.treatment!==null)bad();
 if(a.brew!==null){if(!exact(a.brew,['revision','tick'])||!after(s,a.brew,prev,ANTIDOTE_BREW_TICKS)||!mineralContactProof(s,ANTIDOTE_SAGE,ANTIDOTE_HQ,ANTIDOTE_CHAMBER,a.brew.tick-ANTIDOTE_BREW_TICKS))bad();prev=a.brew;}
 else if(a.treatment!==null)bad();
 if(a.treatment!==null){if(!exact(a.treatment,['revision','tick'])||!after(s,a.treatment,prev,ANTIDOTE_TREAT_TICKS)||!mineralContactProof(s,ANTIDOTE_SAGE,ANTIDOTE_HQ,ANTIDOTE_CHAMBER,a.treatment.tick-ANTIDOTE_TREAT_TICKS)||second?.kind!=='antidote-treated'||second.revision!==a.treatment.revision||second.tick!==a.treatment.tick)bad();}
 else if(second?.kind==='antidote-treated')bad();
 // An independent quest cannot reuse any action revision. The two objective
 // receipts intentionally mirror their corresponding final collection/treatment.
 const revisions=new Set([a.consult.revision,...a.lots.map(l=>l.revision),...(a.brew?[a.brew.revision]:[]),...(a.treatment?[a.treatment.revision]:[])]);
 for(const r of s.questResolution?.records??[])for(const e of [...r.objectives,r.trial?.intervention,r.trial?.verified,r.trial?.paid,r.mineral?.transfer])if(e&&revisions.has(e.revision)&&!(r.questId===ANTIDOTE_QUEST&&['antidote-gathered','antidote-treated'].includes('kind' in e?String(e.kind):'')))bad();
}
/** @param {ResolutionState} s @param {Command} c */
function previewAntidote(s,c){
 if(!prepared(s,ANTIDOTE_QUEST))throw Error('QUEST_RESOLUTION_PREPARATION_REQUIRED');
 if(!calm(s)||s.rpgProgression?.seclusion||abilityMovementBlocked(s,'pc_001'))throw Error('QUEST_RESOLUTION_SCENE_BUSY');
 const a=s.antidoteCase,r=record(s,ANTIDOTE_QUEST),gather=c.kind==='QUEST_ANTIDOTE_GATHER';
 if(!exact(c.payload,gather?['lot']:[]))throw Error('QUEST_RESOLUTION_PAYLOAD_INVALID');
 if(c.kind==='QUEST_ANTIDOTE_CONSULT'){
  if(a)throw Error('QUEST_ANTIDOTE_ALREADY_CONSULTED');
  if(r)throw Error('QUEST_ANTIDOTE_RETRACT_STORY');
  requireMineralContact(s,ANTIDOTE_SAGE,ANTIDOTE_HQ,ANTIDOTE_CHAMBER);safeAdd(s.logicalTick,ANTIDOTE_CONSULT_TICKS);return;
 }
 if(!a)throw Error('QUEST_ANTIDOTE_CONSULT_REQUIRED');
 if(gather){
  const lot=c.payload.lot;if(!isAntidoteLot(lot))throw Error('QUEST_ANTIDOTE_LOT_INVALID');
  if(a.lots.some(l=>l.lot===lot))throw Error('QUEST_ANTIDOTE_LOT_COLLECTED');
  if(r?.objectives.length)throw Error('QUEST_ANTIDOTE_RETRACT_STORY');
  const d=ANTIDOTE_LOTS[lot],p=s.actors.pc_001;
  if(p.locationId!==d.location||(p.areaId??null)!==d.area)throw Error('QUEST_ANTIDOTE_SITE_REQUIRED');
  if((p.hp-d.hp)*2<=p.maxHp)throw Error('QUEST_ANTIDOTE_EXPOSURE_LIMIT');
  safeAdd(s.logicalTick,d.ticks);return;
 }
 if(a.lots.length!==3)throw Error('QUEST_ANTIDOTE_LOTS_REQUIRED');
 if(c.kind==='QUEST_ANTIDOTE_TREAT'&&a.treatment)throw Error('QUEST_ANTIDOTE_ALREADY_TREATED');
 if(c.kind==='QUEST_ANTIDOTE_BREW'&&a.brew)throw Error('QUEST_ANTIDOTE_ALREADY_BREWED');
 if(r?.objectives.length!==1)throw Error('QUEST_ANTIDOTE_RETRACT_STORY');
 requireMineralContact(s,ANTIDOTE_SAGE,ANTIDOTE_HQ,ANTIDOTE_CHAMBER);
 if(c.kind==='QUEST_ANTIDOTE_BREW'){safeAdd(s.logicalTick,ANTIDOTE_BREW_TICKS);return;}
 if(!a.brew)throw Error('QUEST_ANTIDOTE_BREW_REQUIRED');
 safeAdd(s.logicalTick,ANTIDOTE_TREAT_TICKS);
}
/** @param {ResolutionState} s @param {Command} c */
function applyAntidote(s,c){
 const stamp=()=>({revision:safeAdd(s.revision,1),tick:s.logicalTick});
 if(c.kind==='QUEST_ANTIDOTE_CONSULT'){
  s.logicalTick=safeAdd(s.logicalTick,ANTIDOTE_CONSULT_TICKS);s.antidoteCase={policy:ANTIDOTE_POLICY,consult:stamp(),lots:[],brew:null,treatment:null};
  return 'Poison Sage Mu discussed the unnamed patient and authorized three sealed collection lots. Local case only; no canonical formula or guarantee of safe travel.';
 }
 const a=/** @type {AntidoteCase} */(s.antidoteCase);
 if(c.kind==='QUEST_ANTIDOTE_GATHER'){
  const lot=/** @type {AntidoteLot} */(c.payload.lot),d=ANTIDOTE_LOTS[lot],fromTick=s.logicalTick;
  s.actors.pc_001.hp-=d.hp;s.logicalTick=safeAdd(s.logicalTick,d.ticks);a.lots.push({...stamp(),lot,fromTick,hpCost:d.hp});
  if(a.lots.length===3){const x=s.questResolution??(s.questResolution={version:1,catalogHash:RESOLUTION_EXPANDED_HASH,records:[]});if(x.catalogHash!==RESOLUTION_EXPEDITION_HASH&&x.catalogHash!==RESOLUTION_FIELD_HASH)x.catalogHash=RESOLUTION_EXPANDED_HASH;x.records.push({questId:ANTIDOTE_QUEST,objectives:[{...stamp(),objectiveId:'gather_ingredients',kind:'antidote-gathered'}],trial:null});}
  return 'Collected '+d.label+' under the local sampling plan; '+d.hp+' HP exposure strain, '+d.ticks+' ticks. '+a.lots.length+'/3 sealed lots; no ordinary inventory item.';
 }
 if(c.kind==='QUEST_ANTIDOTE_BREW'){
  s.logicalTick=safeAdd(s.logicalTick,ANTIDOTE_BREW_TICKS);a.brew=stamp();return 'Assisted Mu with a fictional supervised preparation. All three sealed lots consumed; one case-specific dose prepared. No generic antidote or reward.';
 }
 s.logicalTick=safeAdd(s.logicalTick,ANTIDOTE_TREAT_TICKS);a.treatment=stamp();
 const r=/** @type {ResolutionRow} */(record(s,ANTIDOTE_QUEST));r.objectives.push({...stamp(),objectiveId:'brew_and_treat',kind:'antidote-treated'});
 return 'Assisted Mu in administering the case-specific dose to the unnamed patient. Local treatment recorded; recovery, cure, survival and global consequences are not established. No reward.';
}
/** Player-known case journal; no patient simulation or remote NPC knowledge.
 * @param {ResolutionState} s */
export function antidoteQuestView(s){
 if(!prepared(s,ANTIDOTE_QUEST))return null;
 const a=s.antidoteCase,r=record(s,ANTIDOTE_QUEST);
 return {phase:a?.treatment?'treated':a?.brew?'brewed':a?.lots.length===3?'gathered':a?'collecting':r?'story-only':'available',lots:a?.lots.map(l=>l.lot)??[],held:a&&!a.brew?a.lots.length:0,dose:a?.brew&&!a.treatment?1:0,exposure:a?.lots.reduce((sum,l)=>sum+l.hpCost,0)??0};
}

/** @param {unknown} task @returns {task is LocalWorkTask} */
function isLocalWorkTask(task){return typeof task==='string'&&Object.hasOwn(LOCAL_WORK_TASKS,task);}
/** @param {ResolutionState} s */
function assertLocalWork(s){
 const x=s.localQuestWork;if(x===undefined)return;
 if(!exact(x,['policy','receipts'])||x.policy!==LOCAL_WORK_POLICY||!Array.isArray(x.receipts)||x.receipts.length<1||x.receipts.length>Object.keys(LOCAL_WORK_TASKS).length)bad();
 /** @type {Map<LocalWorkTask,LocalWorkReceipt>} */ const seen=new Map();
 let prev=null;
 for(const e of x.receipts){
  if(!exact(e,['task','fromTick','revision','tick','hpCost'])||!isLocalWorkTask(e.task)||seen.has(e.task))bad();
  const d=LOCAL_WORK_TASKS[e.task],p=prepared(s,d.quest),prerequisite=d.requires?seen.get(d.requires):null;
  if(!p||!after(s,e,p,d.ticks)||prev&&!after(s,e,prev,d.ticks)||d.requires&&!prerequisite||!int(e.fromTick,Math.max(p.tick,prev?.tick??0),s.logicalTick)||e.tick-e.fromTick!==d.ticks||e.hpCost!==d.hp)bad();
  if(d.contact&&!mineralContactProof(s,d.contact,d.location,d.area,e.fromTick))bad();
  if(e.task==='ward-inspect'){
   const first=record(s,WARD_QUEST)?.objectives[0];if(first?.kind!=='ward-inspected'||first.tick!==e.tick||first.revision!==e.revision)bad();
  }
  seen.set(e.task,e);prev=e;
 }
 const revisions=new Set(x.receipts.map(e=>e.revision));
 for(const r of s.questResolution?.records??[])for(const e of [...r.objectives,r.trial?.intervention,r.trial?.verified,r.trial?.paid,r.mineral?.transfer])if(e&&revisions.has(e.revision)&&!(r.questId===WARD_QUEST&&'kind' in e&&e.kind==='ward-inspected'))bad();
 const a=s.antidoteCase;if(a&&[a.consult,...a.lots,a.brew,a.treatment].some(e=>e&&revisions.has(e.revision)))bad();
}
/** @param {ResolutionState} s @param {Command} c */
function previewLocalWork(s,c){
 if(!exact(c.payload,['task'])||!isLocalWorkTask(c.payload.task))throw Error('QUEST_LOCAL_WORK_TASK_INVALID');
 const task=c.payload.task,d=LOCAL_WORK_TASKS[task],p=s.actors.pc_001,receipts=s.localQuestWork?.receipts??[];
 if(!prepared(s,d.quest))throw Error('QUEST_RESOLUTION_PREPARATION_REQUIRED');
 if(!calm(s)||s.rpgProgression?.seclusion||abilityMovementBlocked(s,'pc_001'))throw Error('QUEST_RESOLUTION_SCENE_BUSY');
 if(receipts.some(e=>e.task===task))throw Error('QUEST_LOCAL_WORK_ALREADY_DONE');
 if(d.requires&&!receipts.some(e=>e.task===d.requires))throw Error('QUEST_LOCAL_WORK_PREREQUISITE');
 if(d.quest===WARD_QUEST&&record(s,WARD_QUEST))throw Error('QUEST_LOCAL_WORK_RETRACT_STORY');
 if(p.locationId!==d.location||p.areaId!==d.area)throw Error('QUEST_LOCAL_WORK_SITE_REQUIRED');
 if(d.contact)requireMineralContact(s,d.contact,d.location,d.area);
 if((p.hp-d.hp)*2<=p.maxHp)throw Error('QUEST_LOCAL_WORK_EXERTION_LIMIT');
 safeAdd(s.logicalTick,d.ticks);
}
/** @param {ResolutionState} s @param {Command} c */
function applyLocalWork(s,c){
 const task=/** @type {LocalWorkTask} */(c.payload.task),d=LOCAL_WORK_TASKS[task],fromTick=s.logicalTick;
 s.actors.pc_001.hp-=d.hp;s.logicalTick=safeAdd(fromTick,d.ticks);
 const stamp={revision:safeAdd(s.revision,1),tick:s.logicalTick};
 const x=s.localQuestWork??(s.localQuestWork={policy:LOCAL_WORK_POLICY,receipts:[]});x.receipts.push({...stamp,task,fromTick,hpCost:d.hp});
 if(task==='ward-inspect'){
  const l=s.questResolution??(s.questResolution={version:1,catalogHash:RESOLUTION_EXPANDED_HASH,records:[]});if(l.catalogHash!==RESOLUTION_EXPEDITION_HASH&&l.catalogHash!==RESOLUTION_FIELD_HASH)l.catalogHash=RESOLUTION_EXPANDED_HASH;l.records.push({questId:WARD_QUEST,objectives:[{...stamp,objectiveId:'investigate_the_wards',kind:'ward-inspected'}],trial:null});
 }
 return d.summary+' '+d.ticks+' ticks. No reward.';
}
/** Player-known task receipts; no new information about the hidden seal.
 * @param {ResolutionState} s @param {string} questId */
export function localQuestWorkView(s,questId){
 if(!prepared(s,questId)||![WARD_QUEST,FORT_QUEST].includes(questId))return null;
 const tasks=/** @type {LocalWorkTask[]} */(Object.keys(LOCAL_WORK_TASKS)).filter(t=>LOCAL_WORK_TASKS[t].quest===questId),done=(s.localQuestWork?.receipts??[]).filter(e=>tasks.includes(e.task)).map(e=>e.task);
 return {questId,done,tasks,next:tasks.find(t=>!done.includes(t))??null,completed:done.length===tasks.length};
}

/** A one-shot scenario opponent, not a canonical named NPC. Combat uses the
 * existing NPC kernel; no loot, faction-wide kill, or hidden seal disclosure.
 * Day/dusk timings and enemy balancing are explicit engine adaptations. */
export const FRONTIER_ENEMY_ID='encnpc_s_frontier-v1';
export const FRONTIER_POLICY='frontier-gate-defense-v1';
export const FRONTIER_DAY=96,FRONTIER_DUSK=72,FRONTIER_DUSK_END=80;
/** @type {Readonly<import('./npc-combat-contracts.js').NpcBinding>} */
export const FRONTIER_BINDING=Object.freeze({name:'Demonic raid vanguard (scenario)',kind:'scenario',realmId:'Qi Condensation',level:11,tier:'weak',multiplier:1,edits:0});
/** @typedef {{kind:'QUEST_FRONTIER_BEGIN',payload:Record<string,never>}} FrontierBeginAction */
/** @typedef {{policy:typeof FRONTIER_POLICY,started:Stamp,dawnTick:number,resourceEdited:boolean,closed:(Stamp & {status:'repelled'|'defeat'|'retreat',outcome:import('./npc-combat-contracts.js').NpcOutcome['outcome'],playerHp:number,opponentHp:number})|null,watch:(Stamp & {status:'held'|'abandoned',reason:'dawn'|'left-gate'|'incapacitated'|'other-encounter'|'story-led'})|null}} FrontierDefense */
/** @param {number} tick */
export function frontierDusk(tick){const t=tick%FRONTIER_DAY;return t>=FRONTIER_DUSK&&t<FRONTIER_DUSK_END;}
/** @param {ResolutionState} s */
function assertFrontierDefense(s){
 const l=s.npcCombat,x=l?.frontier,enemy=s.actors[FRONTIER_ENEMY_ID],first=record(s,FORT_QUEST)?.objectives[0];
 if(x===undefined){if(enemy||l?.bindings[FRONTIER_ENEMY_ID]||first?.kind==='frontier-defended')bad();return;}
 if(!x)bad();
 const prep=s.localQuestWork?.receipts.find(e=>e.task==='fort-gate-check'),b=l?.bindings[FRONTIER_ENEMY_ID];
 if(!l||!prep||!enemy||!b||!exact(x,['policy','started','dawnTick','resourceEdited','closed','watch'])||x.policy!==FRONTIER_POLICY||!exact(x.started,['revision','tick'])||!after(s,x.started,prep)||!frontierDusk(x.started.tick)||!int(x.dawnTick,x.started.tick+FRONTIER_DAY-x.started.tick%FRONTIER_DAY,x.started.tick+FRONTIER_DAY-x.started.tick%FRONTIER_DAY)||x.started.revision<=l.enabledRevision||typeof x.resourceEdited!=='boolean'||b.kind!=='scenario'||b.edits!==0||enemy.locationId!=='Ashen Frontier Fort'||enemy.areaId!=='gate'||l.rewards[FRONTIER_ENEMY_ID]||l.tactics?.memory[FRONTIER_ENEMY_ID]||l.social?.lastHostile[FRONTIER_ENEMY_ID])bad();
 if(x.closed===null){if(first||x.watch!==null||l.active?.npcId!==FRONTIER_ENEMY_ID||l.active.startedRevision!==x.started.revision||l.active.stakes!=='hostile'||l.lastOutcome?.npcId===FRONTIER_ENEMY_ID||l.party?.encounter?.status==='active')bad();return;}
 const c=x.closed;
 if(!exact(c,['revision','tick','status','outcome','playerHp','opponentHp'])||!after(s,c,x.started)||!int(c.playerHp,0,Number.MAX_SAFE_INTEGER)||!int(c.opponentHp,0,enemy.maxHp)||l.active?.npcId===FRONTIER_ENEMY_ID)bad();
 const o=l.lastOutcome;if(o?.npcId===FRONTIER_ENEMY_ID&&(o.encounterRevision!==x.started.revision||o.revision!==c.revision||o.tick!==c.tick||o.outcome!==c.outcome||o.rewardCreated))bad();
 if(!['kill','yield','defeat','retreat'].includes(c.outcome)||c.outcome==='defeat'&&c.playerHp!==0||(c.opponentHp===0)!==!enemy.alive)bad();
 const status=c.outcome==='retreat'?'retreat':c.playerHp===0||c.outcome==='defeat'?'defeat':c.outcome==='kill'||c.outcome==='yield'?'repelled':null;
 if(!status||c.status!==status||c.outcome==='kill'&&c.opponentHp!==0||c.outcome==='yield'&&c.opponentHp>=enemy.maxHp)bad();
 if(c.status!=='repelled'){if(x.watch!==null||first?.kind==='frontier-defended')bad();return;}
 const w=x.watch,p=s.actors.pc_001;
 if(w===null){if(first||s.logicalTick>=x.dawnTick||!p.alive||p.locationId!=='Ashen Frontier Fort'||p.areaId!=='gate'||l.active)bad();return;}
 if(!exact(w,['revision','tick','status','reason'])||!int(w.revision,c.revision,s.revision)||!int(w.tick,c.tick,s.logicalTick)||w.revision===c.revision&&w.tick!==c.tick)bad();
 if(w.status==='held'){if(w.reason!=='dawn'||w.tick<x.dawnTick||first?.kind!=='frontier-defended'||first.revision!==w.revision||first.tick!==w.tick)bad();}
 else if(w.status!=='abandoned'||!['left-gate','incapacitated','other-encounter','story-led'].includes(w.reason)||first?.kind==='frontier-defended')bad();
}
/** @param {ResolutionState} s @param {Command} c */
export function previewFrontierBegin(s,c){
 if(c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!exact(c.payload,[]))throw Error('QUEST_FRONTIER_PLAYER_REQUIRED');
 const l=s.npcCombat,p=s.actors.pc_001;
 if(!l||!prepared(s,FORT_QUEST)||!s.localQuestWork?.receipts.some(e=>e.task==='fort-gate-check'))throw Error('QUEST_FRONTIER_PREPARATION_REQUIRED');
 if(l.frontier||s.actors[FRONTIER_ENEMY_ID]||Object.keys(l.bindings).length>=408)throw Error('QUEST_FRONTIER_ALREADY_ATTEMPTED');
 if(record(s,FORT_QUEST))throw Error('QUEST_FRONTIER_RETRACT_STORY');
 if(!calm(s)||s.rpgProgression?.seclusion||abilityMovementBlocked(s,'pc_001')||Object.values((/** @type {import('../core/kernel.js').KernelState} */ (s)).abilityEffects?.active??{}).some(r=>r.targetId!=='pc_001')||s.worldStudio?.combat?.weaken)throw Error('QUEST_RESOLUTION_SCENE_BUSY');
 if(p.locationId!=='Ashen Frontier Fort'||p.areaId!=='gate')throw Error('QUEST_FRONTIER_GATE_REQUIRED');
 if(!frontierDusk(s.logicalTick))throw Error('QUEST_FRONTIER_DUSK_REQUIRED');
 safeAdd(s.logicalTick,FRONTIER_DAY-s.logicalTick%FRONTIER_DAY);
 // Captain's historical briefing is required; no claim he fights beside the PC.
 const cap=Object.entries(l.bindings).find(([,b])=>b.kind==='authored'&&b.name==='Captain Yeo-Ra Shingun')?.[0];
 if(cap&&(!s.actors[cap]?.alive||unresolvedNpcHostility(/** @type {import('../core/kernel.js').KernelState} */(s),cap))||socialConflictBlocks(/** @type {import('../core/kernel.js').KernelState} */(s),'Captain Yeo-Ra Shingun'))throw Error('QUEST_FRONTIER_CAPTAIN_UNAVAILABLE');
}
/** @param {ResolutionState} s */
export function recordFrontierBegin(s){if(!s.npcCombat)bad();s.npcCombat.frontier={policy:FRONTIER_POLICY,started:{revision:safeAdd(s.revision,1),tick:s.logicalTick},dawnTick:safeAdd(s.logicalTick,FRONTIER_DAY-s.logicalTick%FRONTIER_DAY),resourceEdited:false,closed:null,watch:null};}
/** @param {ResolutionState} s @param {import('./npc-combat-contracts.js').NpcOutcome} o */
export function recordFrontierOutcome(s,o){
 const x=s.npcCombat?.frontier,p=s.actors.pc_001,n=s.actors[FRONTIER_ENEMY_ID];if(!x||x.closed||o.npcId!==FRONTIER_ENEMY_ID||o.encounterRevision!==x.started.revision||o.rewardCreated)bad();
 const status=o.outcome==='retreat'?'retreat':!p.alive||o.outcome==='defeat'?'defeat':'repelled';
 x.closed={revision:o.revision,tick:o.tick,status,outcome:o.outcome,playerHp:p.hp,opponentHp:n.hp};
 return '; Frontier gate assault '+status+(status==='repelled'?'; hold the gate until dawn for the objective':'')+' (local encounter only; no full siege, seal flaw, faction effect or quest reward established)';
}
/** The successful fight is not enough: hold the gate through the first dawn.
 * Existing actions advance time. Leaving, another fight, incapacity or opting
 * for story adjudication closes only this watch; historical combat stays true.
 * @param {ResolutionState} s */
export function advanceFrontierWatch(s){
 const x=s.npcCombat?.frontier,p=s.actors.pc_001;
 if(!x||x.closed?.status!=='repelled'||x.watch!==null)return '';
 const at={revision:safeAdd(s.revision,1),tick:s.logicalTick};
 const reason=!p.alive?'incapacitated':p.locationId!=='Ashen Frontier Fort'||p.areaId!=='gate'?'left-gate':s.npcCombat?.active?'other-encounter':record(s,FORT_QUEST)?'story-led':null;
 if(reason){x.watch={...at,status:'abandoned',reason};return '; Frontier watch ended: '+reason+'; no verified wall objective.';}
 if(s.logicalTick<x.dawnTick)return '';
 x.watch={...at,status:'held',reason:'dawn'};
 const l=s.questResolution??(s.questResolution={version:1,catalogHash:RESOLUTION_EXPANDED_HASH,records:[]});if(l.catalogHash!==RESOLUTION_EXPEDITION_HASH&&l.catalogHash!==RESOLUTION_FIELD_HASH)l.catalogHash=RESOLUTION_EXPANDED_HASH;
 l.records.push({questId:FORT_QUEST,objectives:[{...at,objectiveId:'hold_the_wall',kind:'frontier-defended'}],trial:null});
 return '; Frontier gate held through dawn after local assault; wall objective verified. Not proof of the entire siege or a seal diagnosis.';
}
/** @param {ResolutionState} s */
export function frontierDefenseView(s){
 if(!prepared(s,FORT_QUEST))return null;
 const x=s.npcCombat?.frontier,p=s.actors.pc_001,t=s.logicalTick%FRONTIER_DAY;
 return {phase:x?.closed?.status==='repelled'?(x.watch?.status??'watch'):x?.closed?.status??(x?'active':s.localQuestWork?.receipts.some(e=>e.task==='fort-gate-check')?'ready':'preparing'),dusk:frontierDusk(s.logicalTick),ticksUntilDusk:t<FRONTIER_DUSK?FRONTIER_DUSK-t:t>=FRONTIER_DUSK_END?FRONTIER_DAY-t+FRONTIER_DUSK:0,local:p.locationId==='Ashen Frontier Fort'&&p.areaId==='gate',resourceEdited:x?.resourceEdited??false,closed:x?.closed??null,watch:x?.watch??null,watchRemaining:x?.closed?.status==='repelled'&&x.watch===null?Math.max(0,x.dawnTick-s.logicalTick):0};
}

/** @param {unknown} v @returns {v is SealChoice} */
function isSealChoice(v){return typeof v==='string'&&Object.hasOwn(SEAL_CHOICES,v);}
/** @param {ResolutionState} s @param {ResolutionRow} r */
function assertSeal(s,r){
 const seal=r.seal,first=r.objectives[0],second=r.objectives[1];
 if(seal===undefined){if(Object.hasOwn(r,'seal')||second?.kind==='seal-local-decision')bad();return;}
 if(!seal||r.questId!==FORT_QUEST||first.kind!=='frontier-defended'||s.npcCombat?.frontier?.watch?.status!=='held'||!exact(seal,['policy','inspection','decision'])||seal.policy!==SEAL_POLICY||!exact(seal.inspection,['revision','tick'])||!after(s,seal.inspection,first,SEAL_INSPECT_TICKS))bad();
 const d=seal.decision;
 if(d===null){if(second&&(second.kind!=='player-attested'||second.revision<=seal.inspection.revision||second.tick<seal.inspection.tick))bad();}
 else{
  if(!exact(d,['choice','revision','tick','fromTick','stones','qi'])||!isSealChoice(d.choice)||!after(s,d,seal.inspection,SEAL_CHOICES[d.choice].ticks)||!int(d.fromTick,seal.inspection.tick,s.logicalTick)||d.tick-d.fromTick!==SEAL_CHOICES[d.choice].ticks||d.stones!==SEAL_CHOICES[d.choice].stones||d.qi!==SEAL_CHOICES[d.choice].qi||second?.kind!=='seal-local-decision'||second.revision!==d.revision||second.tick!==d.tick)bad();
  if(d.choice==='report'&&!mineralContactProof(s,SEAL_CAPTAIN,SEAL_SITE,SEAL_AREA,d.fromTick))bad();
 }
 const rev=seal.inspection.revision;
 if(s.localQuestWork?.receipts.some(e=>e.revision===rev)||s.antidoteCase&&[s.antidoteCase.consult,...s.antidoteCase.lots,s.antidoteCase.brew,s.antidoteCase.treatment].some(e=>e?.revision===rev))bad();
}
/** @param {ResolutionState} s @param {Command} c */
function previewSeal(s,c){
 const r=record(s,FORT_QUEST),p=s.actors.pc_001,inspect=c.kind==='QUEST_SEAL_INSPECT';
 if(!exact(c.payload,inspect?[]:['choice']))throw Error('QUEST_RESOLUTION_PAYLOAD_INVALID');
 if(r?.objectives[0]?.kind!=='frontier-defended'||s.npcCombat?.frontier?.watch?.status!=='held')throw Error('QUEST_SEAL_DEFENSE_REQUIRED');
 if(!calm(s)||s.rpgProgression?.seclusion||abilityMovementBlocked(s,'pc_001'))throw Error('QUEST_RESOLUTION_SCENE_BUSY');
 if(p.locationId!==SEAL_SITE||p.areaId!==SEAL_AREA)throw Error('QUEST_SEAL_SITE_REQUIRED');
 if(r.objectives.length!==1)throw Error('QUEST_SEAL_ALREADY_RESOLVED_OR_RETRACT_STORY');
 if(inspect){if(r.seal)throw Error('QUEST_SEAL_ALREADY_INSPECTED');safeAdd(s.logicalTick,SEAL_INSPECT_TICKS);return;}
 if(!r.seal)throw Error('QUEST_SEAL_INSPECTION_REQUIRED');
 if(!isSealChoice(c.payload.choice))throw Error('QUEST_SEAL_CHOICE_INVALID');
 const d=SEAL_CHOICES[c.payload.choice];
 if(c.payload.choice==='report')requireMineralContact(s,SEAL_CAPTAIN,SEAL_SITE,SEAL_AREA);
 if(s.wallets.pc_001.spirit_stones<d.stones)throw Error('QUEST_SEAL_FUNDS');
 if(d.qi&&(p.qi<d.qi||p.realmId==='Uncultivated'||abilityQiBlocked(s,'pc_001')))throw Error('QUEST_SEAL_QI');
 safeAdd(s.logicalTick,d.ticks);
}
/** @param {ResolutionState} s @param {Command} c */
function applySeal(s,c){
 const r=/** @type {ResolutionRow} */(record(s,FORT_QUEST)),at=()=>({revision:safeAdd(s.revision,1),tick:s.logicalTick});
 if(c.kind==='QUEST_SEAL_INSPECT'){
  s.logicalTick=safeAdd(s.logicalTick,SEAL_INSPECT_TICKS);r.seal={policy:SEAL_POLICY,inspection:at(),decision:null};
  return 'Observed disturbed exterior ward support at the frontier gate after the verified watch. Local scenario observation; no hidden cause or entire Mandate Seal diagnosis established.';
 }
 const choice=/** @type {SealChoice} */(c.payload.choice),d=SEAL_CHOICES[choice],fromTick=s.logicalTick;
 s.wallets.pc_001.spirit_stones-=d.stones;s.actors.pc_001.qi-=d.qi;s.logicalTick=safeAdd(s.logicalTick,d.ticks);
 const stamp=at(),seal=/** @type {SealReceipt} */(r.seal);seal.decision={...stamp,choice,fromTick,stones:d.stones,qi:d.qi};
 r.objectives.push({...stamp,objectiveId:'resolve_the_seal_flaw',kind:'seal-local-decision'});
 return (choice==='repair'?'Reinforced the local exterior ward support using 4 Spirit Stones and 12 Qi.':choice==='report'?'Delivered the local observation to Captain Yeo-Ra Shingun.':'Chose not to disclose the local observation; no existing knowledge erased.')+' Local decision recorded; no entire seal repair, global faction effect or reward established.';
}
/** Player-known local evidence only; absent on story-only and unfinished defenses.
 * @param {ResolutionState} s */
export function frontierSealView(s){
 const r=record(s,FORT_QUEST);if(r?.objectives[0]?.kind!=='frontier-defended')return null;
 const x=r.seal,p=s.actors.pc_001;
 return {phase:x?.decision?'resolved':r.objectives.length===2?'story-attested':x?'inspected':'available',local:p.locationId===SEAL_SITE&&p.areaId===SEAL_AREA,choice:x?.decision?.choice??null,inspection:x?.inspection??null,decision:x?.decision??null};
}
