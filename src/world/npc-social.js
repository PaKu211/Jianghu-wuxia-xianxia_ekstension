/** Branch-local social consequences. No automatic witnesses, global omniscience,
 * currency grants, new canon factions, or erasure of earned combat history. */
import {PUBLIC_NPC_COMBAT} from './npc-combat-index.js';
import {AUTHORED_PRESENCE} from './living-index.js';
import {FACTION_AUTHORITY} from './faction-index.js';
import {familiarityAt} from './life.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {safeAdd} from '../core/crypto.js';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {import('./npc-combat-contracts.js').NpcSocialLedger} Ledger */
/** @typedef {import('./npc-combat-contracts.js').NpcOutcome} Outcome */
/** @typedef {import('./npc-combat-contracts.js').NpcEncounter} Encounter */
/** @typedef {import('./npc-autonomy.js').NPCState} NPCState */
export const NPC_SOCIAL_POLICY='jianghu-npc-social-v1';
export const NPC_SOCIAL_KINDS=Object.freeze(['NPC_SOCIAL_ENABLE','NPC_WITNESSES_ENABLE','NPC_RECONCILE','NPC_CONFLICT_REPORT','NPC_CONFLICT_MEDIATE']);
const COOLDOWN=8,RELAY_DELAY=8,MEDIATION_DELAY=16;
const factions=new Set(FACTION_AUTHORITY.factions.map(r=>r[0]));
const byId=new Map(Object.entries(PUBLIC_NPC_COMBAT).map(([id,r])=>[id,r[0]]));
const byName=new Map([...byId].map(([id,name])=>[name,id]));
const factionByName=new Map(AUTHORED_PRESENCE.npcs.map(r=>[r[0],r[4]]));
/** @param {string} id */
export function npcFaction(id){const f=factionByName.get(byId.get(id)??'');return f&&factions.has(f)?f:null;}
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} x */
const record=x=>!!x&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
/** @param {State} s */
export function enableNpcSocial(s){if(!s.npcCombat?.tactics)fail('NPC_SOCIAL_TACTICS_REQUIRED');s.npcCombat.social={policy:NPC_SOCIAL_POLICY,enabledRevision:safeAdd(s.revision,1),enabledTick:s.logicalTick,lastHostile:{},apologies:{},reports:{}};}
/** @param {State} s */
export function assertNpcSocial(s){
 const l=s.npcCombat,x=l?.social;if(x===undefined)return;
 if(!l?.tactics||!exact(x,['policy','enabledRevision','enabledTick','lastHostile','apologies','reports',...(Object.hasOwn(x,'witnesses')?['witnesses']:[])])||x.policy!==NPC_SOCIAL_POLICY||!int(x.enabledRevision,l.tactics.enabledRevision+1,s.revision)||!int(x.enabledTick,0,s.logicalTick)||!record(x.lastHostile)||!record(x.apologies)||!record(x.reports)||Object.keys(x.lastHostile).length>Object.keys(l.bindings).length||Object.keys(x.apologies).length>Object.keys(l.bindings).length||Object.keys(x.reports).length>Object.keys(l.rewards).length)fail('NPC_SOCIAL_STATE_INVALID');
 if(x.witnesses!==undefined&&(!exact(x.witnesses,['enabledRevision','enabledTick'])||!int(x.witnesses.enabledRevision,x.enabledRevision+1,s.revision)||!int(x.witnesses.enabledTick,x.enabledTick,s.logicalTick)))fail('NPC_SOCIAL_WITNESSES_INVALID');
 const memory=l.tactics.memory;
 for(const [id,h] of Object.entries(x.lastHostile)){
  const m=memory[id];if(!Object.hasOwn(l.bindings,id)||!m?.hostile||!exact(h,['revision','tick'])||!int(h.revision,x.enabledRevision+1,m.lastRevision)||!int(h.tick,x.enabledTick,s.logicalTick)||(m.lastStakes==='hostile'&&h.revision!==m.lastRevision))fail('NPC_SOCIAL_HOSTILE_INVALID');
 }
 for(const [id,m] of Object.entries(memory))if(m.lastStakes==='hostile'&&m.lastRevision>x.enabledRevision&&!Object.hasOwn(x.lastHostile,id))fail('NPC_SOCIAL_HOSTILE_INVALID');
 for(const [id,a] of Object.entries(x.apologies)){
  const m=memory[id];if(!Object.hasOwn(l.bindings,id)||!m||!exact(a,['count','revision','tick'])||!int(a.count,1,m.hostile)||!int(a.revision,x.enabledRevision+1,s.revision)||!int(a.tick,x.enabledTick+COOLDOWN+1,s.logicalTick)||a.count>Math.floor((a.tick-x.enabledTick)/COOLDOWN)||a.count>a.revision-x.enabledRevision)fail('NPC_SOCIAL_APOLOGY_INVALID');
 }
 for(const [id,r] of Object.entries(x.reports)){
  const reward=l.rewards[id],f=npcFaction(id),name=byId.get(r?.witnessId);const pos=name?npcPositionAt(name,r?.reportedAt-1,{seed:s.seed}):null;
  if(!reward||!f||!exact(r,['witnessId','locationId','areaId','revision','reportedAt','publicAt','mediatedRevision','mediatedAt',...(Object.hasOwn(r,'witnessed')?['witnessed']:[])])||id===r.witnessId||npcFaction(r.witnessId)!==f||!pos||pos.locationId!==r.locationId||(pos.areaId||null)!==r.areaId||!int(r.publicAt,r.reportedAt+RELAY_DELAY,r.reportedAt+RELAY_DELAY))fail('NPC_SOCIAL_REPORT_INVALID');
  if(Object.hasOwn(r,'witnessed')){const at=npcPositionAt(name,r.reportedAt,{seed:s.seed});if(r.witnessed!==true||!x.witnesses||reward.revision<=x.witnesses.enabledRevision||reward.tick<=x.witnesses.enabledTick||r.revision!==reward.revision||r.reportedAt!==reward.tick||r.locationId!==reward.locationId||r.areaId!==reward.areaId||at?.locationId!==r.locationId||(at?.areaId||null)!==r.areaId)fail('NPC_SOCIAL_WITNESSED_REPORT_INVALID');}
  else if(!int(r.revision,Math.max(x.enabledRevision,reward.revision)+1,s.revision)||!int(r.reportedAt,Math.max(x.enabledTick,reward.tick)+1,s.logicalTick)||!s.npcMemory?.contacts?.[name??'']?.visits||s.npcMemory.contacts[name??''].firstSeenTick>=r.reportedAt)fail('NPC_SOCIAL_REPORT_INVALID');
  if(r.mediatedAt===null?r.mediatedRevision!==null:!int(r.mediatedAt,r.publicAt+MEDIATION_DELAY+1,s.logicalTick)||!int(r.mediatedRevision,r.revision+1,s.revision))fail('NPC_SOCIAL_MEDIATION_INVALID');
 }
}
/** @param {State} s @param {Encounter} a @param {Outcome} o */
export function recordNpcSocialOutcome(s,a,o){const l=s.npcCombat,x=l?.social;if(x&&a.stakes==='hostile')x.lastHostile[o.npcId]={revision:o.revision,tick:o.tick};
 if(!l||!x?.witnesses||!o.rewardCreated||o.outcome!=='kill'||o.tick<=x.witnesses.enabledTick||o.revision<=x.witnesses.enabledRevision||Object.hasOwn(x.reports,o.npcId))return;
 const f=npcFaction(o.npcId),reward=l.rewards[o.npcId];if(!f||!reward)return;
 // Only available public same-faction bystanders present at both ends of
 // the killing tick; no contact prerequisite for direct eyewitness knowledge.
 const witness=localScheduledNPCs(s,{limit:32}).map(n=>byName.get(n.name)??'').filter(id=>id!==o.npcId&&npcFaction(id)===f).sort().find(id=>{const p=npcPositionAt(byId.get(id),o.tick-1,{seed:s.seed});return p?.locationId===reward.locationId&&(p.areaId||null)===reward.areaId;});
 if(witness)x.reports[o.npcId]={witnessId:witness,locationId:reward.locationId,areaId:reward.areaId,revision:o.revision,reportedAt:o.tick,publicAt:safeAdd(o.tick,RELAY_DELAY),mediatedRevision:null,mediatedAt:null,witnessed:true};
}
/** @param {{npcCombat?:import('./npc-combat-contracts.js').NpcCombatLedger}} s @param {string} id */
export function unresolvedNpcHostility(s,id){return Math.max(0,(s.npcCombat?.tactics?.memory[id]?.hostile??0)-(s.npcCombat?.social?.apologies[id]?.count??0));}
/** @param {NPCState} s @param {string} name */
export function knownFactionReports(s,name){
 const x=s.npcCombat?.social,id=byName.get(name),p=s.actors?.pc_001;if(!x||!id||!p)return [];const f=npcFaction(id);if(!f||npcPositionAt(name,s.logicalTick,{seed:s.seed})?.locationId!==p.locationId)return [];
 return Object.entries(x.reports).filter(([victim,r])=>r.mediatedAt===null&&npcFaction(victim)===f&&r.locationId===p.locationId&&(r.witnessId===id||s.logicalTick>=r.publicAt)).map(([victim,r])=>({victimId:victim,source:r.witnessId===id?(r.witnessed?'eyewitness':'player_report'):'local_relay',knownFrom:r.witnessId===id?r.reportedAt:r.publicAt,reportRevision:r.revision}));
}
/** @param {NPCState} s @param {string} name */
export function knownFactionConflicts(s,name){return knownFactionReports(s,name).length;}
/** Optional policy: local direct grievance and explicitly delivered chapter news.
 * @param {NPCState} s @param {string} name */
export function socialConflictBlocks(s,name){if(!s.npcCombat?.social)return false;const id=byName.get(name);return !!id&&(unresolvedNpcHostility(s,id)>0||knownFactionConflicts(s,name)>0);}
/** @param {import('./context-contracts.js').PresentationState} s @param {string} id */
function localBound(s,id){const b=s.npcCombat?.bindings[id],p=s.actors.pc_001;if(!b||!s.actors[id]?.alive)return false;if(b.kind==='authored')return localScheduledNPCs(s,{limit:32}).some(n=>n.name===b.name);const n=s.worldStudio?.npcs[id.slice('encnpc_c_'.length)];return !!n&&n.locationId===p.locationId&&n.areaId===(p.areaId??null);}
/** @param {NPCState} s @param {string} id */
function localMetWitness(s,id){const name=byId.get(id);return !!name&&!!s.npcMemory?.contacts?.[name]?.visits&&localScheduledNPCs(s,{limit:32}).some(n=>n.name===name);}
/** A story may refer only to an existing, locally accessible participant.
 * This check deliberately precedes preview's cooldown/trust checks so a remote
 * report cannot become a model candidate through a blocked-action reason.
 * @param {State} s @param {'reconcile'|'mediate'} kind @param {string} id */
export function socialObjectiveLocal(s,kind,id){
 const x=s.npcCombat?.social;if(!x||!s.actors.pc_001?.alive)return false;
 if(kind==='reconcile')return localBound(s,id);
 const r=x.reports[id];return !!r&&s.actors.pc_001.locationId===r.locationId&&localMetWitness(s,r.witnessId);
}
/** @param {State} s @param {'reconcile'|'mediate'} kind @param {string} id */
export function socialObjectiveReadiness(s,kind,id){
 if(!socialObjectiveLocal(s,kind,id))return null;
 const action={kind:kind==='reconcile'?'NPC_RECONCILE':'NPC_CONFLICT_MEDIATE',payload:{npcId:id}};
 try{previewNpcSocial(s,{...action,actorId:'pc_001',origin:'manual-ui',commandId:'story-preview',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision});return {action,blocked:null};}
 catch(e){const code=e instanceof Error?e.message:'';return ['NPC_SOCIAL_RECONCILE_COOLDOWN','NPC_SOCIAL_MEDIATION_COOLDOWN','NPC_SOCIAL_MEDIATION_TRUST_REQUIRED'].includes(code)?{action:null,blocked:code}:null;}
}
/** @param {State} s @param {Command} c */
export function previewNpcSocial(s,c){
 const l=s.npcCombat,x=l?.social,d=c.payload;
 if(c.kind==='NPC_WITNESSES_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!exact(d,[])||!x||x.witnesses||l?.active||!s.actors.pc_001.alive)fail('NPC_SOCIAL_WITNESSES_ENABLE_INVALID');return;}
 if(c.kind==='NPC_SOCIAL_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!exact(d,[])||!l?.tactics||l.active||x)fail('NPC_SOCIAL_ENABLE_INVALID');return;}
 if(!l||!x||l.active)fail('NPC_SOCIAL_INACTIVE_REQUIRED');
 if(!exact(d,c.kind==='NPC_CONFLICT_REPORT'?['npcId','witnessId']:['npcId'])||typeof d.npcId!=='string'||!Object.hasOwn(l.bindings,d.npcId))fail('NPC_SOCIAL_PAYLOAD_INVALID');
 const id=d.npcId;
 if(c.kind==='NPC_RECONCILE'){
  if(!localBound(s,id))fail('NPC_SOCIAL_NPC_NOT_LOCAL');if(!unresolvedNpcHostility(s,id))fail('NPC_SOCIAL_NO_GRIEVANCE');
  const previous=Math.max(x.enabledTick,x.lastHostile[id]?.tick??0,x.apologies[id]?.tick??0);if(s.logicalTick-previous<COOLDOWN)fail('NPC_SOCIAL_RECONCILE_COOLDOWN');return;
 }
 if(c.kind==='NPC_CONFLICT_REPORT'){
  if(!Object.hasOwn(l.rewards,id)||!npcFaction(id))fail('NPC_SOCIAL_NO_FACTION_KILL');if(Object.hasOwn(x.reports,id))fail('NPC_SOCIAL_ALREADY_REPORTED');
  if(typeof d.witnessId!=='string'||id===d.witnessId||npcFaction(d.witnessId)!==npcFaction(id)||!localMetWitness(s,d.witnessId))fail('NPC_SOCIAL_WITNESS_NOT_ELIGIBLE');safeAdd(s.logicalTick,1+RELAY_DELAY);return;
 }
 const r=x.reports[id];if(!r||r.mediatedAt!==null)fail('NPC_SOCIAL_NO_OPEN_REPORT');
 if(s.logicalTick-r.publicAt<MEDIATION_DELAY)fail('NPC_SOCIAL_MEDIATION_COOLDOWN');
 if(!localMetWitness(s,r.witnessId)||s.actors.pc_001.locationId!==r.locationId)fail('NPC_SOCIAL_WITNESS_NOT_ELIGIBLE');
 const name=byId.get(r.witnessId)??'',familiarity=familiarityAt(s,name),contact=s.npcRelationships?.contacts[name];
 if(unresolvedNpcHostility(s,r.witnessId)>0||(familiarity<3&&(contact?.kept??0)*2-(contact?.missed??0)*3<2))fail('NPC_SOCIAL_MEDIATION_TRUST_REQUIRED');
}
/** @param {State} s @param {Command} c */
export function applyNpcSocial(s,c){
 if(c.kind==='NPC_SOCIAL_ENABLE'){enableNpcSocial(s);return 'Living NPC relations enabled; no reputation or loot granted';}
 if(c.kind==='NPC_WITNESSES_ENABLE'){const x=s.npcCombat?.social;if(!x)fail('NPC_SOCIAL_INACTIVE_REQUIRED');x.witnesses={enabledRevision:safeAdd(s.revision,1),enabledTick:s.logicalTick};return 'Enabled local same-faction eyewitness reports; no retroactive reports';}
 const l=s.npcCombat,x=l?.social;if(!l||!x)fail('NPC_SOCIAL_INACTIVE_REQUIRED');
 const id=String(c.payload.npcId),name=l.bindings[id].name,tick=safeAdd(s.logicalTick,1),revision=safeAdd(s.revision,1);s.logicalTick=tick;
 if(c.kind==='NPC_RECONCILE'){x.apologies[id]={count:safeAdd(x.apologies[id]?.count??0,1),revision,tick};return `Reconciled one direct grievance with ${name}; ${unresolvedNpcHostility(s,id)} remain; combat and loot history retained`;}
 if(c.kind==='NPC_CONFLICT_REPORT'){const witnessId=String(c.payload.witnessId),p=s.actors.pc_001;x.reports[id]={witnessId,locationId:p.locationId,areaId:p.areaId??null,revision,reportedAt:tick,publicAt:safeAdd(tick,RELAY_DELAY),mediatedRevision:null,mediatedAt:null};return `Reported first hostile kill of ${name} to ${byId.get(witnessId)}; local faction relay at tick ${x.reports[id].publicAt}`;}
 const r=x.reports[id];r.mediatedAt=tick;r.mediatedRevision=revision;return `Mediated local faction conflict concerning ${name}; historical report and loot remain`;
}
/** Shared bounded local disposition projection. @param {NPCState} s */
export function localConflictPressure(s){if(!s.npcCombat?.social)return [];return localScheduledNPCs(s,{limit:32}).map(n=>({name:n.name,grievance:unresolvedNpcHostility(s,byName.get(n.name)??''),knownConflicts:knownFactionConflicts(s,n.name)})).filter(n=>n.grievance||n.knownConflicts);}
/** Read-only bounded UI projection; no hidden info. @param {import('./context-contracts.js').PresentationState} s */
export function npcSocialView(s){
 const l=s.npcCombat,x=l?.social;if(!l||!x)return null;
 const local=localScheduledNPCs(s,{limit:32}),names=new Set(local.map(n=>n.name)),witnesses=local.flatMap(n=>{const id=byName.get(n.name),f=id?npcFaction(id):null;return id&&f&&s.npcMemory?.contacts?.[n.name]?.visits?[{id,name:n.name,faction:f}]:[];});
 return {relations:Object.entries(l.tactics?.memory??{}).filter(([id])=>l.bindings[id].kind==='authored'?names.has(l.bindings[id].name):localBound(s,id)).map(([id,m])=>({id,name:l.bindings[id].name,hostile:m.hostile,duels:m.duels,forgiven:x.apologies[id]?.count??0,grievance:unresolvedNpcHostility(s,id),readyAt:Math.max(x.enabledTick,x.lastHostile[id]?.tick??0,x.apologies[id]?.tick??0)+COOLDOWN})),reportable:Object.keys(l.rewards).filter(id=>!Object.hasOwn(x.reports,id)&&npcFaction(id)&&witnesses.some(w=>w.id!==id&&w.faction===npcFaction(id))).map(id=>({id,name:l.bindings[id].name,faction:npcFaction(id)})),witnesses,reports:Object.entries(x.reports).map(([id,r])=>({id,name:l.bindings[id].name,faction:npcFaction(id),witness:byId.get(r.witnessId)??r.witnessId,...r,status:r.mediatedAt!==null?'mediated':s.logicalTick>=r.publicAt?'relayed':'private'})),local:localConflictPressure(s)};
}

/** Per-observer read model. Only local living authored NPCs receive report
 * details, and only from the existing witness/relay rule. No private kill ledger.
 * @param {NPCState} s */
export function localNpcKnowledge(s){
 if(!s.npcCombat?.social)return [];
 return localScheduledNPCs(s,{limit:32}).flatMap(n=>{const id=byName.get(n.name);if(!id)return [];const m=s.npcCombat?.tactics?.memory[id],reports=knownFactionReports(s,n.name);return m||reports.length?[{id,name:n.name,ownDuels:m?.duels??0,ownHostile:m?.hostile??0,grievance:unresolvedNpcHostility(s,id),reports:reports.slice(0,4).map(r=>({...r,victim:byId.get(r.victimId)??r.victimId}))}]:[];});
}
