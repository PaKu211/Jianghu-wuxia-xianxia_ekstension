/** Optional branch-local custom companion roster. Profiles are explicit creator
 * definitions, frozen at first binding; historical tactical receipts stay valid. */
import {NPC_TACTIC_PROFILES,NPC_TACTIC_LOADOUTS} from './npc-tactics-index.js';
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {sameCombatArea} from '../source-systems/combat-location.js';
import {REALMS} from '../core/realms.js';
import {safeAdd} from '../core/crypto.js';
import {WORLD_EXPEDITION_LOCATIONS} from './world-expedition-map.js';
import {AREA_PATHS} from './area-rules.js';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {import('./npc-combat-contracts.js').NpcCombatLedger} Ledger */
/** @typedef {{npcId:string,realmId:string,abilities:string[]}} ProfilePayload */
export const NPC_ROSTER_KINDS=Object.freeze(['NPC_PARTY_ENABLE','NPC_PARTY_RECRUIT','NPC_PARTY_DISMISS','CREATOR_NPC_PROFILE']);
export const NPC_ROSTER_POLICY='jianghu-npc-roster-v1';
export const PARTY_LIMIT=4;
const levels=[3,11,26,41,56,71,86,101,116,131,146,161,181];
/** @param {string} code @returns {never} */function fail(code){throw Error(code);}
/** @param {unknown} id @returns {id is string} */
const customId=id=>typeof id==='string'&&/^encnpc_c_[a-z][a-z0-9-]{2,47}$/.test(id);
/** @param {unknown} x */const record=x=>!!x&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
/** @param {string} realm */export const customLevel=realm=>levels[REALMS.indexOf(realm)];
/** @param {unknown} p @returns {asserts p is ProfilePayload} */
export function validateNpcProfile(p){
 if(!p||typeof p!=='object'||!('npcId' in p)||!('realmId' in p)||!('abilities' in p)||!exact(p,['npcId','realmId','abilities'])||!customId(p.npcId)||typeof p.realmId!=='string'||!REALMS.includes(p.realmId)||!Array.isArray(p.abilities)||p.abilities.length>3||new Set(p.abilities).size!==p.abilities.length||p.abilities.some(n=>typeof n!=='string'||!Object.hasOwn(NPC_TACTIC_PROFILES,n)||NPC_TACTIC_PROFILES[n][1]>(p.realmId==='Uncultivated'?0:30+2*customLevel(String(p.realmId)))))fail('NPC_PROFILE_INVALID');
}
/** Append-only low-realm study; do not change the frozen creator profile.
 * @param {import('./npc-combat-contracts.js').NpcTraining} t @param {string[]} initial */
function learnedTechniques(t,initial){const eligible=['Basic Iron Fist','Water Flow Deflection','Qi Healing Circulation'].filter((n,i)=>t.level>=[11,15,20][i]&&!initial.includes(n));return eligible.slice(0,Math.min(3-initial.length,t.level-t.baseLevel));}
/** @param {Ledger|undefined} l @param {string} id */
export function npcLoadout(l,id){const initial=l?.roster?.profiles[id]?.abilities??NPC_TACTIC_LOADOUTS[id]??[],t=l?.cultivation?.records[id];return t?[...initial,...learnedTechniques(t,initial)].sort():initial;}
/** @param {Ledger|undefined} l @param {string} id */
export const partyMember=(l,id)=>Object.hasOwn(l?.roster?.members??{},id);
/** @param {State} s @param {string} id */
export function partyCandidate(s,id){const n=s.worldStudio?.npcs[id.slice(9)],l=s.npcCombat,pc=s.actors.pc_001;return customId(id)&&!!n&&n.meetings>0&&n.locationId===pc.locationId&&n.areaId===(pc.areaId??null)&&s.actors[id]?.alive!==false&&(l?.tactics?.memory[id]?.hostile??0)<=(l?.social?.apologies[id]?.count??0);}
/** @param {State} s */
export function assertNpcRoster(s){
 const l=s.npcCombat,x=l?.roster;if(x===undefined)return;
 if(!l?.party||!exact(x,['policy','enabledRevision','members','profiles'])||x.policy!==NPC_ROSTER_POLICY||!int(x.enabledRevision,l.party.enabledRevision+1,s.revision)||!record(x.members)||!record(x.profiles)||Object.keys(x.members).length>PARTY_LIMIT||Object.keys(x.profiles).length>64)fail('NPC_PARTY_STATE_INVALID');
 for(const [id,p] of Object.entries(x.profiles)){
  if(!exact(p,['realmId','abilities','revision'])||!s.worldStudio?.npcs[id.slice(9)]||!int(p.revision,x.enabledRevision+1,s.revision))fail('NPC_PROFILE_STATE_INVALID');
  validateNpcProfile({npcId:id,realmId:p.realmId,abilities:p.abilities});
  if(p.abilities.some((a,i)=>i>0&&p.abilities[i-1]>=a))fail('NPC_PROFILE_STATE_INVALID');
 }
 for(const [id,m] of Object.entries(x.members)){
  const n=s.worldStudio?.npcs[id.slice(9)],a=s.actors[id];
  if(!customId(id)||!n||!n.meetings||l.bindings[id]?.kind!=='custom'||!a||!exact(m,['joinedRevision','joinedTick'])||!int(m.joinedRevision,x.enabledRevision+1,s.revision)||(x.profiles[id]&&x.profiles[id].revision>=m.joinedRevision)||!int(m.joinedTick,0,s.logicalTick)||a.locationId!==n.locationId||(a.areaId??null)!==n.areaId||(l.tactics?.memory[id]?.hostile??0)>(l.social?.apologies[id]?.count??0))fail('NPC_PARTY_MEMBER_INVALID');
 }
 if(l.active){const g=l.party.encounter;if(partyMember(l,l.active.npcId)||g?.status==='active'&&(g.enemyIds.some(id=>partyMember(l,id))||g.companionId!==null&&!partyMember(l,g.companionId)))fail('NPC_PARTY_ACTIVE_INVALID');}
}
/** Called after provenance verification in combat preview. @param {State} s @param {Command} c */
export function previewRoster(s,c){
 const l=s.npcCombat,x=l?.roster,d=c.payload;
 if(c.kind==='NPC_PARTY_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!l?.party||l.active||x||!exact(d,[]))fail('NPC_PARTY_ENABLE_INVALID');return;}
 if(!l||!x||l.active)fail('NPC_PARTY_INACTIVE_REQUIRED');
 if(c.kind==='CREATOR_NPC_PROFILE'){
  validateNpcProfile(d);const n=s.worldStudio?.npcs[d.npcId.slice(9)];if(!n||Object.hasOwn(l.bindings,d.npcId)||Object.hasOwn(s.actors,d.npcId))fail('NPC_PROFILE_UNBOUND_REQUIRED');
  return;
 }
 if(!exact(d,['npcId'])||!customId(d.npcId))fail('NPC_PARTY_PAYLOAD_INVALID');
 if(c.kind==='NPC_PARTY_RECRUIT'){
  if(!s.actors.pc_001.alive||partyMember(l,d.npcId)||Object.keys(x.members).length>=PARTY_LIMIT||!partyCandidate(s,d.npcId)||(!Object.hasOwn(l.bindings,d.npcId)&&Object.hasOwn(s.actors,d.npcId)))fail('NPC_PARTY_RECRUIT_INVALID');
 }else if(!partyMember(l,d.npcId))fail('NPC_PARTY_DISMISS_INVALID');
}
/** @param {State} s @param {Command} c @param {(id:string)=>unknown} bind */
export function applyRoster(s,c,bind){
 const l=s.npcCombat;if(!l)fail('NPC_PARTY_INACTIVE_REQUIRED');const rev=safeAdd(s.revision,1),d=c.payload;
 if(c.kind==='NPC_PARTY_ENABLE'){l.roster={policy:NPC_ROSTER_POLICY,enabledRevision:rev,members:{},profiles:{}};return 'Persistent custom NPC party enabled; no recruit or reward granted';}
 const x=l.roster;if(!x)fail('NPC_PARTY_INACTIVE_REQUIRED');
 if(c.kind==='CREATOR_NPC_PROFILE'){validateNpcProfile(d);x.profiles[d.npcId]={realmId:d.realmId,abilities:[...d.abilities].sort(),revision:rev};return 'Explicit custom NPC profile saved: '+d.npcId+'; frozen on first binding, no reward';}
 const id=String(d.npcId);
 if(c.kind==='NPC_PARTY_RECRUIT'){bind(id);x.members[id]={joinedRevision:rev,joinedTick:s.logicalTick};return 'Recruited '+l.bindings[id].name+' into persistent party';}
 delete x.members[id];return 'Dismissed '+l.bindings[id].name+' at current NPC location; no reward or history reset';
}
/** Move only living, co-present party members on a real player relocation.
 * Never teleport a dead/revived remote member or move to an invalid Studio anchor.
 * @param {State} before @param {State} after */
export function advanceNpcRoster(before,after){
 const x=after.npcCombat?.roster,old=before.actors.pc_001,p=after.actors.pc_001;
 if(!x||!before.npcCombat?.roster||!old.alive||!p.alive||(old.locationId===p.locationId&&old.areaId===p.areaId))return '';
 if(!Object.hasOwn(WORLD_EXPEDITION_LOCATIONS,p.locationId))return '';
 const paths=(/** @type {Record<string,Record<string,unknown>>} */(AREA_PATHS))[p.locationId]??{};
 if(p.areaId===undefined?Object.keys(paths).length!==0:!Object.hasOwn(paths,p.areaId))return '';
 let count=0;for(const id of Object.keys(x.members).sort()){
  const a=after.actors[id],b=before.actors[id],n=after.worldStudio?.npcs[id.slice(9)];
  if(!n||!a.alive||!b?.alive||!sameCombatArea(old,b))continue;
  a.locationId=p.locationId;if(p.areaId===undefined)delete a.areaId;else a.areaId=p.areaId;n.locationId=p.locationId;n.areaId=p.areaId??null;count++;
 }
 return count?'; '+count+' party member(s) travelled with player':'';
}
