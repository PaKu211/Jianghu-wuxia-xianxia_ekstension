import {NPC_STORY_KINDS,assertNpcStory,previewNpcStory,applyNpcStory} from './npc-story.js';
import {NPC_GOAL_KINDS,assertNpcGoals,previewNpcGoals,applyNpcGoals} from './npc-goals.js';
import {NPC_ACTIVITY_KINDS,assertNpcActivity,previewNpcActivity,applyNpcActivity} from './npc-activity.js';
import {NPC_RESOURCE_KINDS,assertNpcResources,previewNpcResources,applyNpcResources} from './npc-resources.js';
/** Optional NPC encounters. No model output sets HP, roll, loot or outcome.
 * Stable identities, explicit stakes, one lifetime kill entitlement per NPC,
 * independent deterministic RNG draws, and canonical inventory provenance. */
import {AUTHORED_PRESENCE} from './living-index.js';
import {PUBLIC_NPC_COMBAT} from './npc-combat-index.js';
import {REGISTRY,SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {REALMS} from '../core/realms.js';
import {safeAdd} from '../core/crypto.js';
import {roll} from '../core/rng.js';
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';
import {reviewedV4} from '../ai/reviewed-actions-v4.js';
import {localScheduledNPCs} from './npc-autonomy.js';
import {sameCombatArea} from '../source-systems/combat-location.js';
import {powerModifiers,powerHit,powerRawDamage,powerHpDamage} from '../source-systems/combat-power.js';
import {rpgCombatModifiers} from '../source-systems/rpg-progression.js';
import {abilityCombatModifiers,absorbAbilityDefense,abilityMovementBlocked,abilityQiBlocked} from '../source-systems/ability-catalog.js';
import {absorbWard,isCombatImmobilized} from '../source-systems/combat-effects.js';
import {NPC_TACTIC_PROFILES} from './npc-tactics-index.js';
import {enableNpcTactics,assertNpcTactics,chooseNpcTactic,chooseCompanionTactic,startNpcDecision,rememberNpcOutcome,npcFactionLosses} from './npc-tactics.js';
import {NPC_SOCIAL_KINDS,assertNpcSocial,previewNpcSocial,applyNpcSocial,recordNpcSocialOutcome} from './npc-social.js';
import {NPC_GROUP_KINDS,NPC_GROUP_POLICY,activeGroup,pendingEnemies,groupDraw,assertNpcGroup} from './npc-party.js';
import {BEAST_FIRST_HUNT_KINDS,BEAST_FIRST_HUNT_TARGET_ID,BEAST_FIRST_HUNT_BINDING,previewBeastFirstHunt,applyBeastFirstHunt,assertBeastFirstHunt,settleBeastFirstHunt} from './beast-bond-first-hunt.js';
import {NPC_ROSTER_KINDS,customLevel,partyMember,assertNpcRoster,previewRoster,applyRoster,npcLoadout} from './npc-roster.js';
import {NPC_TRAINING_KINDS,assertNpcTraining,previewNpcTraining,applyNpcTraining,npcStats as stats,trainingRealm} from './npc-cultivation.js';
import {FRONTIER_ENEMY_ID,FRONTIER_BINDING,previewFrontierBegin,recordFrontierBegin,recordFrontierOutcome} from './quest-resolution.js';
import {sourceArmor} from '../source-systems/equipment-discipline.js';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {import('../world/npc-combat-contracts.js').NpcBinding} Binding */
/** @typedef {import('../world/npc-combat-contracts.js').NpcReward} Reward */
/** @typedef {import('../world/npc-combat-contracts.js').NpcOutcome} Outcome */
/** @typedef {import('../world/npc-combat-contracts.js').NpcCombatLedger} Ledger */
export const NPC_COMBAT_KINDS=Object.freeze([...NPC_STORY_KINDS,...NPC_GOAL_KINDS,...NPC_ACTIVITY_KINDS,...NPC_RESOURCE_KINDS,...NPC_TRAINING_KINDS,...NPC_ROSTER_KINDS,...NPC_GROUP_KINDS,...NPC_SOCIAL_KINDS,...BEAST_FIRST_HUNT_KINDS,'QUEST_FRONTIER_BEGIN','NPC_COMBAT_ENABLE','NPC_TACTICS_ENABLE','NPC_COMBAT_BEGIN','NPC_COMBAT_STRIKE','NPC_COMBAT_RETREAT','NPC_COMBAT_YIELD','NPC_LOOT_CLAIM','CREATOR_NPC_VITALS']);
export const NPC_COMBAT_FORMAT='jianghu-npc-combat-v1';
const tiers=['trivial','weak','average','strong','elite','boss','mythic'];
const grades=['mortal','spirit','earth','heaven','profound','immortal','saint'];
const xp=[25,100,250,500,900,2500,5000];
const roles=new Map(AUTHORED_PRESENCE.npcs.map(r=>[r[0],r[1]]));
const materials=new Set(['Spirit Herb Bundle','Spirit Vein Ore','Raw Beast Core']);
/** @param {Binding} b */
function isBeast(b){return /^Spirit Beast(?: Elder)?$/.test(roles.get(b.name)??'')&&b.kind==='authored';}
/** Material classes are a bounded local policy, not new source items. @param {Binding} b */
function materialFor(b){const role=b.kind==='authored'?roles.get(b.name)??'':'';return isBeast(b)?'Raw Beast Core':/Formation|Mortal Craftsman/.test(role)?'Spirit Vein Ore':'Spirit Herb Bundle';}
/** @param {Binding} b @param {string} name @param {number} rarity */
function eligibleItem(b,name,rarity){const x=REGISTRY.itemTypes[name];return !!x&&x.tier===grades[rarity-1]&&x.category!=='Currency'&&!materials.has(name)&&!(isBeast(b)&&['Tool','Weapon','Armor'].includes(x.category))&&(!['Weapon','Armor','Artifact','Cultivation','Tool'].includes(x.category)||x.bonuses.length>=(rarity>=3?2:1));}

const combatKinds=new Set(['ATTACK','COMBAT_EQUIPPED_ATTACK','COMBAT_CAST','ABILITY_EXECUTE','STUDIO_CAST_TARGET','STUDIO_CAST','NPC_COMBAT_STRIKE','SOURCE_CONSUME_ITEM','USE_ITEM','WAIT']);
const targetKinds=new Set(['ATTACK','COMBAT_EQUIPPED_ATTACK','COMBAT_CAST','ABILITY_EXECUTE','STUDIO_CAST_TARGET','NPC_COMBAT_STRIKE']);
const creativeKinds=new Set(['CREATOR_CONFIG','CREATOR_ITEM','CREATOR_CURRENCY','CREATOR_RESOURCE','CREATOR_RESTORE','CREATOR_DEFINE_ITEM','CREATOR_DEFINE_ABILITY','CREATOR_DEFINE_NPC','CREATOR_QUEST_DEFINE']);
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} id @returns {id is string} */
export const managedNpcId=id=>typeof id==='string'&&(id===FRONTIER_ENEMY_ID||/^encnpc_(?:a_\d{3}|c_[a-z0-9-]{3,48})$/.test(id));
/** @param {unknown} p @returns {asserts p is {npcId:string,hp:number,qi:number}} */
export function validateNpcVitals(p){if(!exact(p,['npcId','hp','qi'])||!p||typeof p!=='object'||!('npcId' in p)||!managedNpcId(p.npcId)||!('hp' in p)||!int(p.hp,0,1000000)||!('qi' in p)||!int(p.qi,0,1000000))fail('NPC_COMBAT_EDIT_INVALID');}
/** @param {State} s @param {string} id @returns {Binding|null} */
function definition(s,id){
  if(id===FRONTIER_ENEMY_ID)return s.npcCombat?.frontier?{...FRONTIER_BINDING}:null;
  if(id===BEAST_FIRST_HUNT_TARGET_ID)return s.npcCombat?.beastFirstHunt?{...BEAST_FIRST_HUNT_BINDING}:null;
 const row=Object.hasOwn(PUBLIC_NPC_COMBAT,id)?PUBLIC_NPC_COMBAT[id]:null;
 if(row)return {name:row[0],kind:'authored',realmId:row[1],level:row[2],tier:row[3],multiplier:row[4],edits:0};
 const slug=id.slice('encnpc_c_'.length),n=id.startsWith('encnpc_c_')&&s.worldStudio&&Object.hasOwn(s.worldStudio.npcs,slug)?s.worldStudio.npcs[slug]:null;
 const profile=s.npcCombat?.roster?.profiles[id],training=s.npcCombat?.cultivation?.records[id];
 return n?{name:n.definition.name,kind:'custom',realmId:training?trainingRealm(training.level):profile?.realmId??'Uncultivated',level:training?.level??(profile?customLevel(profile.realmId):3),tier:'weak',multiplier:1,edits:0}:null;
}
const byName=new Map(Object.entries(PUBLIC_NPC_COMBAT).map(([id,row])=>[row[0],id]));
/** @param {State} s */
export function npcCombatCandidates(s){
 const pc=s.actors.pc_001,ledger=s.npcCombat;if(!pc||!ledger)return [];
 const authored=localScheduledNPCs(s,{limit:32}).flatMap(n=>{const id=byName.get(n.name);return id?[id]:[];});
 const custom=Object.values(s.worldStudio?.npcs??{}).filter(n=>n.locationId===pc.locationId&&n.areaId===(pc.areaId??null)).map(n=>'encnpc_c_'+n.definition.npcId);
  return [...authored,...custom].filter(id=>id!==BEAST_FIRST_HUNT_TARGET_ID&&(!Object.hasOwn(ledger.bindings,id)||s.actors[id]?.alive)).map(id=>{const b=ledger.bindings[id]??definition(s,id);return b?{id,name:b.name,realmId:b.realmId,level:b.level,tier:b.tier,hp:s.actors[id]?.hp??stats(b).maxHp,maxHp:stats(b).maxHp}:null;}).filter(x=>x!==null);
}
/** @param {import('../world/npc-combat-contracts.js').NpcCombatProjection} s @param {Record<string,number>} inventory */
export function addClaimedNpcLoot(s,inventory){for(const r of Object.values(s.npcCombat?.rewards??{}))if(r.claimedRevision!==null){inventory[r.materialId]=safeAdd(inventory[r.materialId]??0,r.materialQuantity);if(r.itemId!==null)inventory[r.itemId]=safeAdd(inventory[r.itemId]??0,1);}}
/** @param {State} s */
export function assertNpcCombat(s){
 const l=s.npcCombat;if(l===undefined)return;
  if(!exact(l,['format','sourceHash','enabledRevision','bindings','active','lastOutcome','lastReply','rewards',...(Object.hasOwn(l,'frontier')?['frontier']:[]),...(Object.hasOwn(l,'beastFirstHunt')?['beastFirstHunt']:[]),...(Object.hasOwn(l,'tactics')?['tactics']:[]),...(Object.hasOwn(l,'social')?['social']:[]),...(Object.hasOwn(l,'party')?['party']:[]),...(Object.hasOwn(l,'roster')?['roster']:[]),...(Object.hasOwn(l,'cultivation')?['cultivation']:[]),...(Object.hasOwn(l,'resources')?['resources']:[]),...(Object.hasOwn(l,'activity')?['activity']:[]),...(Object.hasOwn(l,'goals')?['goals']:[]),...(Object.hasOwn(l,'story')?['story']:[])])||l.format!==NPC_COMBAT_FORMAT||l.sourceHash!==SOURCE_SHA256||!s.sourcePower||s.sourceSystems?.format!=='jianghu-main-source-v4'||!int(l.enabledRevision,1,s.revision)||!l.bindings||!l.rewards||Object.getPrototypeOf(l.bindings)!==Object.prototype||Object.getPrototypeOf(l.rewards)!==Object.prototype||Object.keys(l.bindings).length>(407+(l.frontier?1:0)+(Object.hasOwn(l.bindings,BEAST_FIRST_HUNT_TARGET_ID)?1:0))||Object.keys(l.rewards).length>Object.keys(l.bindings).length)fail('NPC_COMBAT_STATE_INVALID');
 for(const [id,b] of Object.entries(l.bindings)){
  const a=s.actors[id],d=definition(s,id);if(!managedNpcId(id)||!d||!a||!exact(b,['name','kind','realmId','level','tier','multiplier','edits'])||b.kind!==d.kind||b.realmId!==d.realmId||b.level!==d.level||b.tier!==d.tier||b.multiplier!==d.multiplier||!int(b.edits,0,s.revision)||typeof b.name!=='string'||!b.name||b.name.length>120||b.name!==d.name||a.displayName!==b.name||a.realmId!==b.realmId)fail('NPC_COMBAT_BINDING_INVALID');
  const z=stats(b);if(a.maxHp!==z.maxHp||a.maxQi!==z.maxQi||a.attackRating!==z.attackRating||a.defenseRating!==z.defenseRating||a.armorRating!==z.armorRating||!exact(a.masteryByTechnique,['basic_sword'])||a.masteryByTechnique.basic_sword!==z.masteryByTechnique.basic_sword)fail('NPC_COMBAT_STATS_INVALID');
 }
 for(const id of Object.keys(s.actors))if(managedNpcId(id)&&!Object.hasOwn(l.bindings,id))fail('NPC_COMBAT_UNBOUND_ACTOR');
 if(l.active!==null){const a=l.active;if(!exact(a,['npcId','stakes','startedRevision','rounds'])||!Object.hasOwn(l.bindings,a.npcId)||!['duel','hostile'].includes(a.stakes)||!int(a.startedRevision,l.enabledRevision+1,s.revision)||!int(a.rounds,0,s.revision-a.startedRevision)||!s.actors.pc_001.alive||!s.actors[a.npcId]?.alive||!sameCombatArea(s.actors.pc_001,s.actors[a.npcId]))fail('NPC_COMBAT_ACTIVE_INVALID');}
  const seen=new Set();for(const [id,r] of Object.entries(l.rewards)){
   if(id===BEAST_FIRST_HUNT_TARGET_ID||!Object.hasOwn(l.bindings,id)||!exact(r,['encounterRevision','revision','tick','locationId','areaId','rarity','stones','xp','materialId','materialQuantity','itemId','claimedRevision'])||!int(r.encounterRevision,l.enabledRevision+1,s.revision)||!int(r.revision,r.encounterRevision+1,s.revision)||!int(r.tick,1,s.logicalTick)||typeof r.locationId!=='string'||!(r.areaId===null||typeof r.areaId==='string')||!int(r.rarity,1,7)||!int(r.stones,1,250000)||r.xp!==xp[tiers.indexOf(l.bindings[id].tier)]||r.materialId!==materialFor(l.bindings[id])||r.materialQuantity!==1+Math.floor(tiers.indexOf(l.bindings[id].tier)/2)||!(r.claimedRevision===null||int(r.claimedRevision,r.revision+1,s.revision))||!(r.itemId===null||(typeof r.itemId==='string'&&Object.hasOwn(REGISTRY.itemTypes,r.itemId)&&eligibleItem(l.bindings[id],r.itemId,r.rarity)&&!seen.has(r.itemId))))fail('NPC_LOOT_STATE_INVALID');
  if(r.itemId!==null)seen.add(r.itemId);
 }
 const o=l.lastOutcome;if(o!==null&&(!exact(o,['npcId','encounterRevision','revision','tick','outcome','rewardCreated'])||!Object.hasOwn(l.bindings,o.npcId)||!int(o.encounterRevision,l.enabledRevision+1,s.revision)||!int(o.revision,o.encounterRevision+1,s.revision)||!int(o.tick,0,s.logicalTick)||!['kill','yield','defeat','retreat'].includes(o.outcome)||typeof o.rewardCreated!=='boolean'||(o.rewardCreated&&(o.outcome!=='kill'||l.rewards[o.npcId]?.revision!==o.revision))))fail('NPC_COMBAT_OUTCOME_INVALID');
 const r=l.lastReply;if(r!==null&&(!exact(r,['npcId','revision','roll','damage','action'])||!Object.hasOwn(l.bindings,r.npcId)||!int(r.revision,l.enabledRevision+1,s.revision)||!int(r.damage,0,Number.MAX_SAFE_INTEGER)||!['strike','blocked','none'].includes(r.action)||(r.action==='strike'?(!r.roll||(r.roll.drawIndex!==1&&(!l.party?.encounter||r.revision<=l.party.encounter.startedRevision||r.roll.drawIndex!==groupDraw(l.party.encounter,r.npcId)||!l.party.encounter.enemyIds.includes(r.npcId)))||r.roll.sides!==20||!int(r.roll.face,1,20)):r.roll!==null||r.damage!==0)))fail('NPC_COMBAT_REPLY_INVALID');
  assertNpcRoster(s);assertNpcResources(s);assertNpcActivity(s);assertNpcTraining(s);assertNpcTactics(s);assertNpcSocial(s);assertNpcGroup(s);assertBeastFirstHunt(s);assertNpcGoals(s);assertNpcStory(s);
  if(l.roster&&(Object.hasOwn(l.roster.profiles,BEAST_FIRST_HUNT_TARGET_ID)||
   Object.hasOwn(l.roster.members,BEAST_FIRST_HUNT_TARGET_ID)))
   fail('NPC_COMBAT_RESERVED_TARGET_STATE_INVALID');
}
/** Common guard prevents attacks on a persisted proxy outside its encounter,
 * acting as the NPC, or bypassing a live encounter through travel/time skips.
 * @param {State} s @param {Command} c */
export function guardNpcCombat(s,c){
 const l=s.npcCombat;if(!l)return;
 if(managedNpcId(c.actorId))fail('NPC_COMBAT_NPC_AUTOMATED');
 const target=c.payload.targetId;
 if(targetKinds.has(c.kind)&&managedNpcId(target)&&l.active?.npcId!==target)fail('NPC_COMBAT_NOT_ACTIVE');
 if(!l.active)return;
 if(c.actorId!=='pc_001')fail('NPC_COMBAT_NPC_AUTOMATED');
 if(targetKinds.has(c.kind)&&target!==undefined&&target!==l.active.npcId)fail('NPC_COMBAT_WRONG_TARGET');
 if(NPC_COMBAT_KINDS.includes(c.kind)||creativeKinds.has(c.kind)||c.kind==='ADMIN_GRANT')return;
 if(!combatKinds.has(c.kind))fail('NPC_COMBAT_FINISH_OR_RETREAT');
 if(!['manual-ui','gm-reviewed'].includes(c.origin))fail('NPC_COMBAT_PLAYER_REQUIRED');
 if(c.kind==='WAIT'&&(!exact(c.payload,['ticks'])||c.payload.ticks!==1))fail('NPC_COMBAT_ONE_ROUND');
}
/** @param {State} s @param {Command} c */
export function previewNpcCombat(s,c){
 const l=s.npcCombat,p=s.actors.pc_001,d=c.payload;
 if(c.actorId!=='pc_001')fail('NPC_COMBAT_PLAYER_REQUIRED');
 if(c.kind==='QUEST_FRONTIER_BEGIN'){previewFrontierBegin(s,c);return;}
  if(c.kind==='CREATOR_NPC_PROFILE'){
   if(!(c.origin==='manual-ui'&&!Object.hasOwn(c,'gmSchema'))&&!(reviewedV4(c)&&s.creatorTools&&s.creatorTools.agentMode!=='off'))fail('NPC_PROFILE_PERMISSION');
   if(d.npcId===BEAST_FIRST_HUNT_TARGET_ID)fail('BEAST_FIRST_HUNT_TARGET_IMMUTABLE');
   previewRoster(s,c);return;
  }
  if(c.kind==='CREATOR_NPC_VITALS'){
   if(!(c.origin==='manual-ui'&&!Object.hasOwn(c,'gmSchema'))&&!(reviewedV4(c)&&s.creatorTools&&s.creatorTools.agentMode!=='off'))fail('NPC_COMBAT_EDIT_PERMISSION');
   validateNpcVitals(d);if(d.npcId===FRONTIER_ENEMY_ID)fail('QUEST_FRONTIER_SCENARIO_VITALS');if(d.npcId===BEAST_FIRST_HUNT_TARGET_ID)fail('BEAST_FIRST_HUNT_TARGET_IMMUTABLE');if(!l||!Object.hasOwn(l.bindings,d.npcId)||l.active)fail('NPC_COMBAT_EDIT_INACTIVE_REQUIRED');
  const a=s.actors[d.npcId];if(d.hp>a.maxHp||d.qi>a.maxQi||(d.hp===a.hp&&d.qi===a.qi))fail('NPC_COMBAT_EDIT_INVALID');return;
 }
 if(c.kind==='NPC_COMBAT_ENABLE'){
  if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!exact(d,[])||l||!s.sourcePower||s.sourceSystems?.format!=='jianghu-main-source-v4')fail('NPC_COMBAT_ENABLE_INVALID');return;
 }
 if(c.kind==='NPC_TACTICS_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!exact(d,[])||!l||l.active||l.tactics)fail('NPC_TACTICS_ENABLE_INVALID');return;}
 if(c.kind==='NPC_SOCIAL_ENABLE'){previewNpcSocial(s,c);return;}
  if(c.kind==='NPC_GROUP_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!exact(d,[])||!l?.tactics||l.active||l.party)fail('NPC_GROUP_ENABLE_INVALID');return;}
  if(BEAST_FIRST_HUNT_KINDS.includes(c.kind)){previewBeastFirstHunt(s,c);return;}
  if(!manualOrReviewedV3(c)||!l)fail('NPC_COMBAT_PLAYER_REQUIRED');
 if(NPC_STORY_KINDS.includes(c.kind)){previewNpcStory(s,c);return;}
 if(NPC_GOAL_KINDS.includes(c.kind)){previewNpcGoals(s,c);return;}
 if(NPC_ACTIVITY_KINDS.includes(c.kind)){previewNpcActivity(s,c);return;}
 if(NPC_RESOURCE_KINDS.includes(c.kind)){previewNpcResources(s,c);return;}
 if(NPC_TRAINING_KINDS.includes(c.kind)){previewNpcTraining(s,c);return;}
  if(NPC_ROSTER_KINDS.includes(c.kind)){
   if(c.kind==='NPC_PARTY_RECRUIT'&&d.npcId===BEAST_FIRST_HUNT_TARGET_ID)
    fail('BEAST_FIRST_HUNT_TARGET_IMMUTABLE');
   previewRoster(s,c);return;
  }
 if(NPC_SOCIAL_KINDS.includes(c.kind)){previewNpcSocial(s,c);return;}
 if(c.kind==='NPC_GROUP_FOCUS'){const g=activeGroup(l);if(!g||!exact(d,['targetId'])||typeof d.targetId!=='string'||!pendingEnemies(g).includes(d.targetId)||d.targetId===l.active?.npcId)fail('NPC_GROUP_FOCUS_INVALID');return;}
  if(c.kind==='NPC_GROUP_BEGIN'){
   if(!l.party||l.active||!exact(d,['npcId','secondId','thirdId','companionId']))fail('NPC_GROUP_BEGIN_INVALID');
   const ids=[d.npcId,...(d.secondId==='none'?[]:[d.secondId]),...(d.thirdId==='none'?[]:[d.thirdId])],all=[...ids,...(d.companionId==='none'?[]:[d.companionId])];
   const candidates=new Set(npcCombatCandidates(s).map(n=>n.id));
   if(ids.length>3||(ids.length<2&&d.companionId==='none')||(d.secondId==='none'&&d.thirdId!=='none')||ids.some(id=>typeof id==='string'&&partyMember(l,id))||new Set(all).size!==all.length||all.some(id=>!managedNpcId(id)||!candidates.has(id)||(!Object.hasOwn(l.bindings,id)&&Object.hasOwn(s.actors,id))))fail('NPC_GROUP_BEGIN_INVALID');
  if(d.companionId!=='none'&&(!managedNpcId(d.companionId)||!d.companionId.startsWith('encnpc_c_')||(l.roster&&!partyMember(l,d.companionId))||(l.tactics?.memory[d.companionId]?.hostile??0)>(l.social?.apologies[d.companionId]?.count??0)))fail('NPC_GROUP_COMPANION_INVALID');
  if(s.sourceCombat?.bind||s.sourceStatuses?.burn||s.sourceStatuses?.frost||Object.values(s.abilityEffects?.active??{}).some(r=>r.targetId!=='pc_001')||s.worldStudio?.combat?.weaken)fail('NPC_COMBAT_EXISTING_CONFLICT');return;
 }
 if(c.kind==='NPC_COMBAT_BEGIN'){
  if(s.sourceCombat?.bind||s.sourceStatuses?.burn||s.sourceStatuses?.frost||Object.values(s.abilityEffects?.active??{}).some(r=>r.targetId!=='pc_001')||s.worldStudio?.combat?.weaken)fail('NPC_COMBAT_EXISTING_CONFLICT');
  if(l.active||!exact(d,['npcId','stakes'])||!managedNpcId(d.npcId)||partyMember(l,d.npcId)||(typeof d.stakes!=='string'||!['duel','hostile'].includes(d.stakes))||!npcCombatCandidates(s).some(n=>n.id===d.npcId)||(!Object.hasOwn(l.bindings,d.npcId)&&Object.hasOwn(s.actors,d.npcId)))fail('NPC_COMBAT_BEGIN_INVALID');return;
 }
 if(c.kind==='NPC_LOOT_CLAIM'){
  if(l.active||!exact(d,['npcId'])||!managedNpcId(d.npcId)||!Object.hasOwn(l.rewards,d.npcId))fail('NPC_LOOT_NOT_AVAILABLE');
  const r=l.rewards[d.npcId];if(r.claimedRevision!==null)fail('NPC_LOOT_ALREADY_CLAIMED');
  if(p.locationId!==r.locationId||(p.areaId??null)!==r.areaId)fail('NPC_LOOT_NOT_LOCAL');
  if(r.itemId&&(s.sourceSystems?.inventory[r.itemId]??0)>0)fail('NPC_LOOT_ITEM_ALREADY_OWNED');
  safeAdd(s.wallets.pc_001.spirit_stones??0,r.stones);safeAdd(s.sourceSystems?.inventory[r.materialId]??0,r.materialQuantity);return;
 }
 if(!l.active)fail('NPC_COMBAT_NOT_ACTIVE');
 if(c.kind==='NPC_COMBAT_STRIKE'){
  if(!exact(d,['targetId'])||d.targetId!==l.active.npcId)fail('NPC_COMBAT_WRONG_TARGET');return;
 }
 if(!exact(d,[]))fail('NPC_COMBAT_PAYLOAD_INVALID');
 if(c.kind==='NPC_COMBAT_YIELD'&&l.active.stakes!=='hostile')fail('NPC_COMBAT_YIELD_HOSTILE_ONLY');
 if(c.kind==='NPC_COMBAT_YIELD'){const a=s.actors[l.active.npcId];if(l.active.npcId===FRONTIER_ENEMY_ID&&a.hp===a.maxHp)fail('NPC_COMBAT_YIELD_NOT_EARNED');if(a.hp>Math.ceil(a.maxHp/4)&&REALMS.indexOf(p.realmId)-REALMS.indexOf(a.realmId)<2)fail('NPC_COMBAT_YIELD_NOT_EARNED');}
}
/** Physical strike shares the existing realm, RPG, armor and ward policies, but
 * has zero Qi cost so mortals can act. A natural weapon is not an equip grant.
 * @param {State} s @param {string} attacker @param {string} target @param {number} face @param {string|null} technique */
function strike(s,attacker,target,face,technique=null){
 const a=s.actors[attacker],t=s.actors[target],m=a.masteryByTechnique.basic_sword??0;
 const am=rpgCombatModifiers(s,attacker),dm=rpgCombatModifiers(s,target),e=abilityCombatModifiers(s,attacker,target,s.logicalTick);
 const b=powerModifiers(s,attacker,target,'Fist Technique'),power={...b,hit:b.hit+am.hit-dm.defense+e.hit-e.defense};
 if(!powerHit(a,t,m,face,12,power))return 0;
 const profile=technique?NPC_TACTIC_PROFILES[technique]:null,damageType=profile?.[0]==='qi'?'qi':'physical';
 const raw=powerRawDamage(10+Math.floor(m/10)-t.armorRating+(damageType==='qi'?am.qiDamage:am.physicalDamage)-dm.armor+(profile?.[3]??0),power);
 const armored=Math.max(0,raw-(s.rpgProgression?0:sourceArmor(s,target)));
 const ward=absorbWard(s,target,armored,s.logicalTick),expanded=absorbAbilityDefense(s,target,ward.damage,s.logicalTick,damageType);
 const damage=powerHpDamage(expanded.damage,t,power);t.hp-=damage;t.alive=t.hp>0;return damage;
}
/** @param {State} s @param {Ledger} l @param {string} id */
function bindNpc(s,l,id){
 const p=s.actors.pc_001,b=l.bindings[id]??definition(s,id);if(!b)fail('NPC_COMBAT_BEGIN_INVALID');
 if(!Object.hasOwn(l.bindings,id)){l.bindings[id]=b;const z=stats(b);s.actors[id]={id,displayName:b.name,alive:true,hp:z.maxHp,qi:z.maxQi,meridianIntegrity:100,cultivationProgress:0,realmId:b.realmId,...z,locationId:p.locationId};}
 const a=s.actors[id];a.locationId=p.locationId;if(p.areaId===undefined)delete a.areaId;else a.areaId=p.areaId;return b;
}
/** @param {State} s @param {Command} c @param {import('../core/event-contracts.js').RollReceipt|null} dice */
export function applyNpcCombat(s,c,dice){
 const l=s.npcCombat,p=s.actors.pc_001,d=c.payload,rev=safeAdd(s.revision,1);
 if(c.kind==='NPC_COMBAT_ENABLE'){s.npcCombat={format:NPC_COMBAT_FORMAT,sourceHash:SOURCE_SHA256,enabledRevision:rev,bindings:{},active:null,lastOutcome:null,lastReply:null,rewards:{}};return 'NPC combat enabled (explicit stakes, no automatic encounters or grants)';}
  if(!l)fail('NPC_COMBAT_NOT_ACTIVE');
  if(BEAST_FIRST_HUNT_KINDS.includes(c.kind))
   return applyBeastFirstHunt(s,c,previewBeastFirstHunt(s,c),id=>bindNpc(s,l,id));
 if(NPC_STORY_KINDS.includes(c.kind))return applyNpcStory(s,c);
 if(NPC_GOAL_KINDS.includes(c.kind))return applyNpcGoals(s,c);
 if(NPC_ACTIVITY_KINDS.includes(c.kind))return applyNpcActivity(s,c);
 if(NPC_RESOURCE_KINDS.includes(c.kind))return applyNpcResources(s,c,dice);
 if(NPC_TRAINING_KINDS.includes(c.kind))return applyNpcTraining(s,c);
 if(NPC_ROSTER_KINDS.includes(c.kind))return applyRoster(s,c,id=>bindNpc(s,l,id));
 if(NPC_SOCIAL_KINDS.includes(c.kind))return applyNpcSocial(s,c);
 if(c.kind==='NPC_TACTICS_ENABLE'){enableNpcTactics(s);return 'NPC tactics enabled: bounded authored abilities, downtime recovery and encounter memory';}
  if(c.kind==='NPC_GROUP_ENABLE'){l.party={policy:NPC_GROUP_POLICY,enabledRevision:rev,encounter:null};return 'Group combat enabled; no companions or resources granted';}
  if(c.kind==='NPC_GROUP_BEGIN'){
   if(!l.party||!l.tactics)fail('NPC_GROUP_BEGIN_INVALID');const enemyIds=[String(d.npcId),...(d.secondId==='none'?[]:[String(d.secondId)]),...(d.thirdId==='none'?[]:[String(d.thirdId)])].sort(),companionId=d.companionId==='none'?null:String(d.companionId);
  for(const id of [...enemyIds,...(companionId?[companionId]:[])])bindNpc(s,l,id);
  l.party.encounter={enemyIds,companionId,startedRevision:rev,status:'active',rounds:0,outcomes:{},guards:{},lastRound:null};l.active={npcId:String(d.npcId),stakes:'hostile',startedRevision:rev,rounds:0};l.lastReply=null;l.tactics.lastDecision=null;l.tactics.guard=null;return 'Hostile group encounter started: '+enemyIds.map(id=>l.bindings[id].name).join(', ')+(companionId?'; companion '+l.bindings[companionId].name:'');
 }
 if(c.kind==='NPC_GROUP_FOCUS'){if(!l.active)fail('NPC_GROUP_FOCUS_INVALID');l.active.npcId=String(d.targetId);return 'Focused '+s.actors[l.active.npcId].displayName+'; no time elapsed';}
 if(c.kind==='QUEST_FRONTIER_BEGIN'){
  recordFrontierBegin(s);bindNpc(s,l,FRONTIER_ENEMY_ID);l.active={npcId:FRONTIER_ENEMY_ID,stakes:'hostile',startedRevision:rev,rounds:0};l.lastReply=null;if(l.tactics){l.tactics.lastDecision=null;l.tactics.guard=null;}return 'Dusk gate assault started: scenario vanguard; real combat, no automatic quest reward.';
 }
 if(c.kind==='NPC_COMBAT_BEGIN'){
  const id=String(d.npcId),b=bindNpc(s,l,id);
  l.active={npcId:id,stakes:/** @type {'duel'|'hostile'} */(d.stakes),startedRevision:rev,rounds:0};l.lastReply=null;if(l.tactics){l.tactics.lastDecision=null;l.tactics.guard=null;}return `Encounter started: ${b.name} (${b.realmId}, ${d.stakes}); no reward yet`;
 }
 if(c.kind==='CREATOR_NPC_VITALS'){validateNpcVitals(d);const a=s.actors[d.npcId],b=l.bindings[d.npcId];a.hp=d.hp;a.qi=d.qi;a.alive=a.hp>0;b.edits=safeAdd(b.edits,1);return `Explicit NPC vital edit: ${b.name}; no earned outcome or reward`;}
 if(c.kind==='NPC_LOOT_CLAIM'){
  const id=String(d.npcId),r=l.rewards[id];if(!s.sourceSystems)fail('NPC_COMBAT_ENABLE_INVALID');
  s.wallets.pc_001.spirit_stones=safeAdd(s.wallets.pc_001.spirit_stones??0,r.stones);
  s.sourceSystems.inventory[r.materialId]=safeAdd(s.sourceSystems.inventory[r.materialId]??0,r.materialQuantity);
  if(r.itemId)s.sourceSystems.inventory[r.itemId]=safeAdd(s.sourceSystems.inventory[r.itemId]??0,1);
  r.claimedRevision=rev;return `Claimed ${l.bindings[id].name}'s orb once: ${r.stones} Spirit Stones, ${r.materialQuantity} ${r.materialId}${r.itemId?', '+r.itemId:''}`;
 }
 const a=l.active;if(!a)fail('NPC_COMBAT_NOT_ACTIVE');
 if(c.kind==='NPC_COMBAT_RETREAT'||c.kind==='NPC_COMBAT_YIELD')return c.kind==='NPC_COMBAT_RETREAT'?'Player retreated':'Opponent yielded; no kill reward';
 if(!dice)fail('NPC_COMBAT_ROLL_REQUIRED');s.logicalTick=safeAdd(s.logicalTick,1);
 return `Physical strike on ${s.actors[a.npcId].displayName}: ${strike(s,'pc_001',a.npcId,dice.face)} damage (d20 ${dice.face})`;
}
/** @param {State} s @param {string} id */
function clearOpponentEffects(s,id){
 if(s.sourceCombat?.bind?.targetId===id)s.sourceCombat.bind=null;
 if(s.sourceStatuses)for(const k of /** @type {const} */(['burn','frost']))if(s.sourceStatuses[k]?.targetId===id)s.sourceStatuses[k]=null;
 if(s.abilityEffects)for(const [k,v] of Object.entries(s.abilityEffects.active))if(v.targetId===id)delete s.abilityEffects.active[k];
 if(s.worldStudio?.combat?.weaken?.targetId===id){delete s.worldStudio.combat.weaken;if(!Object.keys(s.worldStudio.combat).length)delete s.worldStudio.combat;}
}
/** @param {State} s @param {Command} c @param {string} id @param {number} start @param {number} [drawOffset] @returns {Promise<Reward>} */
async function reward(s,c,id,start,drawOffset=0){
 const l=s.npcCombat;if(!l||!s.sourceSystems)fail('NPC_COMBAT_ENABLE_INVALID');const b=l.bindings[id],p=s.actors.pc_001,t=tiers.indexOf(b.tier),realm=REALMS.indexOf(b.realmId);
 const random=(/** @type {number} */drawIndex)=>roll({seed:s.seed,branchId:s.branchId,commandId:c.commandId,drawIndex:drawIndex+drawOffset,sides:1000});
 // Source weights total 997/1000. Assign residual 3 to Mortal, an explicit policy.
 const r=(await random(2)).face,base=[503,753,873,943,978,993,1000].findIndex(x=>r<=x)+1;
 const gap=realm-REALMS.indexOf(p.realmId),rarity=Math.min(7,Math.max(t===6?4:1,base+([0,0,0,1,1,2,3][t])+(gap>0?1:0)));
 const bounds=realm<=1?[3,20]:realm===2?[25,80]:realm===3?[100,400]:realm===4?[500,2000]:realm<=6?[2000,10000]:[10000,50000];
 const stones=Math.max(1,Math.floor((bounds[0]+Math.floor(((await random(3)).face-1)*(bounds[1]-bounds[0]+1)/1000))*[2,3,4,6,8,12,20][t]/4));
 const used=new Set(Object.values(l.rewards).map(r=>r.itemId));
 const pool=Object.keys(REGISTRY.itemTypes).filter(n=>eligibleItem(b,n,rarity)&&!used.has(n)&&!((s.sourceSystems?.inventory[n]??0)>0)).sort();
 // Fixed item at drop, never reroll at claim. If grade exhausted, preserve stones.
 const itemChance=[350,500,650,800,1000,1000,1000][t];
 const itemId=pool.length&&(await random(5)).face<=itemChance?pool[Math.floor(((await random(4)).face-1)*pool.length/1000)]:null;
 return {encounterRevision:start,revision:safeAdd(s.revision,1),tick:s.logicalTick,locationId:p.locationId,areaId:p.areaId??null,rarity,stones,xp:xp[t],materialId:materialFor(b),materialQuantity:1+Math.floor(t/2),itemId,claimedRevision:null};
}
/** Called once in the kernel after player action and periodic status damage,
 * before recovery. No extra time for the NPC's reply. All effects commit or roll back together.
 * @param {State} before @param {State} s @param {Command} c */
export async function settleNpcCombat(before,s,c){
 const l=s.npcCombat,a=before.npcCombat?.active;if(!l||!a||!l.active)return '';
 if(activeGroup(before.npcCombat))return settleGroup(before,s,c);
 const id=a.npcId,n=s.actors[id],p=s.actors.pc_001,revision=safeAdd(before.revision,1);let notes='',outcome=/** @type {Outcome['outcome']|null} */(null);
 if(id===FRONTIER_ENEMY_ID&&l.frontier&&['CREATOR_RESOURCE','CREATOR_RESTORE','CREATOR_ITEM','CREATOR_CURRENCY','ADMIN_GRANT'].includes(c.kind))l.frontier.resourceEdited=true;
 if(c.kind==='NPC_COMBAT_RETREAT')outcome='retreat';else if(c.kind==='NPC_COMBAT_YIELD')outcome='yield';
 if(!outcome&&a.stakes==='duel'&&n.hp<=Math.ceil(n.maxHp/4)){n.hp=Math.max(1,n.hp);n.alive=true;outcome='yield';}
 if(!outcome&&!n.alive)outcome='kill';
 if(!outcome&&!p.alive)outcome='defeat';
 if(!outcome&&s.logicalTick>before.logicalTick){
  l.active.rounds=safeAdd(a.rounds,1);
  if(isCombatImmobilized({...s,logicalTick:s.logicalTick-1},id)||abilityMovementBlocked({...s,logicalTick:s.logicalTick-1},id)){
   l.lastReply={npcId:id,revision,roll:null,damage:0,action:'blocked'};if(l.tactics)startNpcDecision(s,id,'blocked',null,revision);
  }else if(l.tactics){
   const choice=chooseNpcTactic(s,id,abilityQiBlocked({...s,logicalTick:s.logicalTick-1},id));const d=startNpcDecision(s,id,choice.kind,choice.ability,revision);
   if(d.kind==='strike'||d.kind==='technique'){const die=await roll({seed:s.seed,branchId:s.branchId,commandId:c.commandId,drawIndex:1});d.damage=strike(s,id,'pc_001',die.face,d.ability);l.lastReply={npcId:id,revision,roll:die,damage:d.damage,action:'strike'};}
   else{l.lastReply={npcId:id,revision,roll:null,damage:0,action:'none'};if(d.kind==='yield')outcome='yield';}
   notes+=`; ${n.displayName} tactic: ${d.ability??d.kind}${d.qiCost?' (Qi '+d.qiCost+')':''}${d.healed?' healed '+d.healed+' HP':''}`;
  }else{const die=await roll({seed:s.seed,branchId:s.branchId,commandId:c.commandId,drawIndex:1});const damage=strike(s,id,'pc_001',die.face);l.lastReply={npcId:id,revision,roll:die,damage,action:'strike'};}
  notes+=`; ${n.displayName} reply: ${l.lastReply.action}, ${l.lastReply.damage} damage${l.lastReply.roll?' (d20 '+l.lastReply.roll.face+')':''}`;
  if(a.stakes==='duel'&&p.hp<=Math.ceil(p.maxHp/4)){p.hp=Math.max(1,p.hp);p.alive=true;outcome='defeat';}else if(!p.alive)outcome='defeat';
 }
 if(!outcome)return notes;
 const earned=id!==FRONTIER_ENEMY_ID && outcome==='kill' && p.alive&&a.stakes==='hostile'&&!Object.hasOwn(l.rewards,id);
 if(earned)l.rewards[id]=await reward(s,c,id,a.startedRevision);
 l.lastOutcome={npcId:id,encounterRevision:a.startedRevision,revision,tick:s.logicalTick,outcome,rewardCreated:earned};if(id===FRONTIER_ENEMY_ID)notes+=recordFrontierOutcome(s,l.lastOutcome);else{rememberNpcOutcome(s,a,l.lastOutcome);recordNpcSocialOutcome(s,a,l.lastOutcome);}l.active=null;clearOpponentEffects(s,id);
 return notes+`; Encounter ${outcome}: ${n.displayName}${earned?`; loot orb pending (${l.rewards[id].stones} stones, grade ${grades[l.rewards[id].rarity-1]}, ${l.rewards[id].xp} recorded XP)`:'; no new loot entitlement'}`;
}
/** @param {State|null|undefined} s */
export function npcCombatView(s){if(!s)return null;const l=s.npcCombat;return {enabled:!!l,active:l?.active??null,candidates:npcCombatCandidates(s),bindings:Object.entries(l?.bindings??{}).map(([id,b])=>({id,...b,hp:s.actors[id].hp,maxHp:s.actors[id].maxHp,qi:s.actors[id].qi,maxQi:s.actors[id].maxQi})),rewards:Object.entries(l?.rewards??{}).map(([id,r])=>({id,name:l?.bindings[id].name??id,...r})),lastOutcome:l?.lastOutcome??null,lastReply:l?.lastReply??null,tactics:l?.tactics??null,party:l?.party??null,roster:l?.roster??null,cultivation:l?.cultivation??null,resources:l?.resources??null,activity:l?.activity??null,goals:l?.goals??null,factionLosses:npcFactionLosses(s)};}
/** One player action, then companion, then surviving enemies in stable ID order.
 * Each actor has a reserved RNG substream; killed/yielded actors never reply.
 * @param {State} before @param {State} s @param {Command} c */
async function settleGroup(before,s,c){
 const l=s.npcCombat,g=activeGroup(l),old=activeGroup(before.npcCombat),x=l?.tactics;
 if(!l||!g||!old||!x||!l.active)fail('NPC_GROUP_ACTIVE_INVALID');
 const revision=safeAdd(before.revision,1),pc=s.actors.pc_001;let focus=l.active.npcId;const notes=[];
 /** @param {string} id @param {Outcome['outcome']} outcome */
 async function finish(id,outcome){
  if(!l||!g)fail('NPC_GROUP_ACTIVE_INVALID');
   const earned=outcome==='kill'&&pc.alive&&!Object.hasOwn(l.rewards,id)&&id!==BEAST_FIRST_HUNT_TARGET_ID;
  if(earned)l.rewards[id]=await reward(s,c,id,g.startedRevision,groupDraw(g,id));
  const a={npcId:id,stakes:/** @type {const} */('hostile'),startedRevision:g.startedRevision,rounds:g.rounds};
  const o={npcId:id,encounterRevision:g.startedRevision,revision,tick:s.logicalTick,outcome,rewardCreated:earned};
  g.outcomes[id]=o;l.lastOutcome=o;rememberNpcOutcome(s,a,o);recordNpcSocialOutcome(s,a,o);clearOpponentEffects(s,id);delete g.guards[id];notes.push(`${l.bindings[id].name}: ${outcome}${earned?' (orb pending)':''}`);
 }
 /** @param {string} id */
 const die=id=>roll({seed:s.seed,branchId:s.branchId,commandId:c.commandId,drawIndex:groupDraw(g,id)});
 /** @param {string} id */
 const blocked=id=>isCombatImmobilized({...s,logicalTick:s.logicalTick-1},id)||abilityMovementBlocked({...s,logicalTick:s.logicalTick-1},id);
 if(c.kind==='NPC_COMBAT_RETREAT')for(const id of pendingEnemies(g))await finish(id,'retreat');
 else if(c.kind==='NPC_COMBAT_YIELD')await finish(focus,'yield');
 else {
  // Status damage can hit an unfocused enemy. Resolve every death before replies.
  for(const id of pendingEnemies(g))if(!s.actors[id].alive)await finish(id,'kill');
  if(pc.alive&&pendingEnemies(g).length&&s.logicalTick>before.logicalTick){
   g.rounds=safeAdd(g.rounds,1);l.active.rounds=g.rounds;
   /** @type {import('./npc-combat-contracts.js').NpcGroupAction[]} */const actions=[];
   if(!pendingEnemies(g).includes(focus))focus=pendingEnemies(g)[0];
   const ally=g.companionId;
   if(ally&&s.actors[ally].alive){
    if(npcLoadout(l,ally).length){
     const choice=blocked(ally)?{kind:/** @type {const} */('blocked'),ability:null}:chooseCompanionTactic(s,ally,focus,g.rounds,abilityQiBlocked({...s,logicalTick:s.logicalTick-1},ally));
     const d=startNpcDecision(s,ally,choice.kind,choice.ability,revision,false),attacking=d.kind==='strike'||d.kind==='technique',target=attacking||d.kind==='blocked'?focus:ally,r=attacking?await die(ally):null;
     if(r)d.damage=strike(s,ally,focus,r.face,d.ability);if(x.guard){g.guards[ally]=x.guard;x.guard=null;}
     actions.push({attackerId:ally,targetId:target,kind:d.kind,ability:d.ability,qiCost:d.qiCost,damage:d.damage,healed:d.healed,roll:r});notes.push(`${l.bindings[ally].name} assists: ${d.ability??d.kind}, ${d.damage} damage${d.healed?' / healed '+d.healed:''}`);
    }else{const b=blocked(ally),r=b?null:await die(ally),damage=r?strike(s,ally,focus,r.face):0;actions.push({attackerId:ally,targetId:focus,kind:b?'blocked':'strike',ability:null,qiCost:0,damage,healed:0,roll:r});notes.push(`${l.bindings[ally].name} assists: ${damage} damage`);}
    if(!s.actors[focus].alive)await finish(focus,'kill');
   }
   for(const id of pendingEnemies(g)){
    if(!pc.alive)break;
    l.active.npcId=id; // temporary tactical context, restored below
    x.guard=g.guards[id]??null;
    const choice=blocked(id)?{kind:/** @type {const} */('blocked'),ability:null}:chooseNpcTactic(s,id,abilityQiBlocked({...s,logicalTick:s.logicalTick-1},id));
    const d=startNpcDecision(s,id,choice.kind,choice.ability,revision);
    // A wounded companion is a possible target; tie goes to the player.
    const attacking=d.kind==='strike'||d.kind==='technique';
    const target=attacking?(ally&&s.actors[ally].alive&&s.actors[ally].hp*pc.maxHp<pc.hp*s.actors[ally].maxHp?ally:'pc_001'):id;
    const r=attacking?await die(id):null;
    if(r)d.damage=strike(s,id,target,r.face,d.ability);
    l.lastReply={npcId:id,revision,roll:r,damage:d.damage,action:r?'strike':d.kind==='blocked'?'blocked':'none'};
    if(x.guard)g.guards[id]=x.guard;x.guard=null;
    actions.push({attackerId:id,targetId:target,kind:d.kind,ability:d.ability,qiCost:d.qiCost,damage:d.damage,healed:d.healed,roll:r});notes.push(`${l.bindings[id].name}: ${d.ability??d.kind}${d.healed?' healed '+d.healed+' HP':attacking?', '+d.damage+' damage to '+s.actors[target].displayName:''}`);
    if(d.kind==='yield')await finish(id,'yield');
    if(ally&&!s.actors[ally].alive){clearOpponentEffects(s,ally);delete g.guards[ally];}
   }
   for(const [id,r] of Object.entries(g.guards))if(r.expiresAt<=s.logicalTick)delete g.guards[id];
   g.lastRound={revision,tick:s.logicalTick,actions};
  }else if(s.logicalTick>before.logicalTick){g.rounds=safeAdd(g.rounds,1);g.lastRound={revision,tick:s.logicalTick,actions:[]};}
 }
 if(!pc.alive)for(const id of pendingEnemies(g))await finish(id,'defeat');
 const remaining=pendingEnemies(g);
  if(!remaining.length){g.status=c.kind==='NPC_COMBAT_RETREAT'?'retreat':!pc.alive?'defeat':'victory';g.guards={};l.active=null;notes.push('Group '+g.status);}
  else {l.active.npcId=remaining.includes(focus)?focus:remaining[0];l.active.rounds=g.rounds;}
  if(g.status!=='active')settleBeastFirstHunt(s,g,revision);
  return notes.length?'; '+notes.join('; '):'';
}
