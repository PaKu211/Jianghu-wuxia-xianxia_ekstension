/** RPG v1 is explicit opt-in. Source names/numerical trait bonuses are canonical;
 * admission, combat scaling and seclusion rewards are versioned local policy.
 * All readers are pure. Only action reducers/settlement can mutate resources. */
import {canonical,safeAdd} from '../core/crypto.js';
import {REALMS} from '../core/realms.js';
import {REGISTRY,SOURCE_SHA256} from './data/public-registry.js';
import {sourceOriginUnlocks,sourceOriginV2Valid} from './extended-starts.js';
import {previewCharacterStart,projectEquipmentBonuses} from './source-rules.js';
import {characterProgress} from './progression.js';
import {skillProgress} from './training.js';
import {effectiveSkillNames,effectiveTraining} from './skill-access.js';
import {exactKeys as exact,boundedInteger as integer} from './gameplay-contracts.js';
import {AREA_PATHS,AREA_RULES_SHA256} from '../world/area-rules.js';
import {npcPositionAt,npcAvailable} from '../world/npc-autonomy.js';
import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';

/** @typedef {import('./rpg-contracts.js').RpgState} RpgState */
/** @typedef {import('./rpg-contracts.js').RpgProgressionLedger} RpgProgressionLedger */
/** @typedef {import('./rpg-contracts.js').RpgCommand} RpgCommand */
/** @typedef {import('./rpg-contracts.js').RpgGate} RpgGate */
/** @typedef {import('./rpg-contracts.js').RpgProfileAdjustment} RpgProfileAdjustment */
/** @typedef {import('./rpg-contracts.js').RpgProjectionState} RpgProjectionState */

export const RPG_FORMAT='jianghu-rpg-progression-v1';
export const RPG_POLICY_ID='jianghu-rpg-policy-v1';
export const RPG_KINDS=Object.freeze(['RPG_ENABLE','RPG_SELECT_TRAIT','RPG_AWAKEN_PREPARE','RPG_AWAKEN','SECLUSION_ENTER','SECLUSION_ADVANCE','SECLUSION_HOLD','SECLUSION_EMERGE']);
export const RPG_POLICY=Object.freeze({baseHp:100,baseQi:100,baseWillpower:60,initialWillpower:40,willpowerPerTick:4,restWillpowerPerTick:8,capacityLimit:1_000_000_000,awakeningPrice:20,preparationTicks:8,awakeningTicks:16,awakeningWillpower:30,awakeningQi:20,awakeningMeridianStrain:10,seclusionFalterCost:8,seclusionInterruptCost:10,seclusionEmergeRecovery:10,seclusionDangerWillpower:8,seclusionHoldDrain:6,deviationQiLoss:20,deviationHpPercent:10});
export const RPG_AWAKENING_MENTOR='Headmaster Liang';
export const RPG_AWAKENING_LOCATION='White Jade Academy';
export const RPG_AWAKENING_AREA='Lecture Hall';
export const RPG_AWAKENING_ROOTS=Object.freeze(['Broken Spirit Root','Mortal Spirit Root','Withered Spirit Root']);
export const RPG_TRAIT_POOL=Object.freeze(['Iron-Tempered Frame','River-Polished Bones','Mountain-Rooted Stance','Furnace-Forged Flesh','Breath of the Long March','Widened Meridians','Deepened Dantian','Flowing Qi Sense','Storm-Calmed Circulation','Whisper-Quiet Qi','Clear Dao Heart','Unshaken Will','Moonlit Comprehension','Scar-Taught Insight','Heart Like Still Water','Ten Thousand Roads Walked','Tavern-Sharpened Ear','Face That Opens Doors',"Debt-Keeper's Memory",'Old Friend in Every Town']);
/** @type {Readonly<Record<string,string>>} */
export const RPG_SECLUSION_AREAS=Object.freeze({'Stillwind Seclusion Cave':'meditation-chamber','Jade Vein Seclusion':'flowing-chamber','Celestial Stillness Cave':'constellation-chamber','Frozen Mirror Cave':'reflection-pool','Bone Silence Cave':'silent-core','Dreamroot Seclusion':'lucid-chamber','Whisper Root Cave':'alchemy-alcove','Serpent Coiling Cave':'foundation-hall'});
const STEP_COSTS=Object.freeze([0,0,5,12,18,25]);
const STEP_QI=Object.freeze([0,5,10,15,20,25]);
// These explicit configuration commands consume no time and cannot interrupt
// meditation. An unexpected time-consuming version still interrupts normally.
const SECLUSION_CONFIG_KINDS=new Set(['STUDIO_ENABLE','CREATOR_DEFINE_NPC','CREATOR_DEFINE_ABILITY','CREATOR_CONFIG','CREATOR_ITEM','CREATOR_CURRENCY','CREATOR_RESOURCE','CREATOR_RESTORE','CREATOR_DEFINE_ITEM','GAME_MODE_SELECT','NPC_NETWORK_ENABLE','WORLD_EXPEDITION_ENABLE','WORLD_WORK_ENABLE','CURRICULUM_ENABLE','ABILITY_EFFECTS_ENABLE','ABILITY_EFFECTS_UPGRADE','JOURNEY_QUESTS_ENABLE','EXPEDITION_ENABLE','RESOURCE_RECOVERY_ENABLE']);
const rpgKeys=['format','policy','sourceHash','enabledRevision','enabledTick','lastSettledRevision','lastSettledTick','willpower','maxWillpower','meditationDepth','seclusion','lastSeclusion','earnedTraits','awakeningPreparation','awakening'];
const realmNames=new Set(REALMS);
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} n @param {number} min @param {number} max */
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>integer(n,min,max);
/** @param {number} a @param {number} b */
function signedAdd(a,b){const n=a+b;if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||!Number.isSafeInteger(n))fail('RPG_NUMERIC_OVERFLOW');return n;}
/** @param {Record<string,number>} target @param {string} key @param {number} value */
function add(target,key,value){target[key]=signedAdd(Object.hasOwn(target,key)?target[key]:0,value);}
/** @param {RpgState} state */
function profile(state){const x=state.sourceSystems;if(!x||x.format!=='jianghu-main-source-v4')fail('RPG_PROFILE_REQUIRED');return x;}
/** @param {RpgState} state */
function progress(state){const x=profile(state),p=previewCharacterStart({storyStart:x.storyStart,traits:x.selectedTraits,skills:x.selectedSkills,unlockedTraits:sourceOriginUnlocks(x)});if(!p.ok||!('abilities' in p))fail('RPG_PROFILE_REQUIRED');return characterProgress({...x,training:effectiveTraining(state)},p.abilities);}
/** @param {RpgState} state @param {string} name */
function trained(state,name){return skillProgress(effectiveTraining(state)[name]?.sessions??0).level;}
/** Effective traits never rewrite the origin receipt or grant starting items.
 * @param {RpgProjectionState} state @returns {string[]} */
export function rpgEffectiveTraits(state){
 const selected=state.sourceSystems?.selectedTraits??[];
 if(!state.rpgProgression)return [...selected];
 const realm=state.actors.pc_001?.realmId;
 return [...new Set([...selected.filter(n=>!realmNames.has(n)),...(realm&&realmNames.has(realm)?[realm]:[]),...Object.keys(state.rpgProgression.earnedTraits)])];
}
/** Delta against the historical source projection; callers add it exactly once.
 * @param {RpgProjectionState} state @returns {RpgProfileAdjustment} */
export function rpgProfileAdjustment(state){
 /** @type {RpgProfileAdjustment} */ const delta={attributes:{},skills:{},resources:{},traits:rpgEffectiveTraits(state)};
 if(!state.rpgProgression)return delta;
 /** @param {string} name @param {number} sign */
 const accumulate=(name,sign)=>{const t=REGISTRY.traits[name];if(!t)fail('RPG_TRAIT_INVALID');for(const x of t.attributes)add(delta.attributes,x.attribute,x.modifier*sign);for(const x of t.skills)add(delta.skills,x.skill,x.modifier*sign);for(const x of t.resources)add(delta.resources,x.resource,x.modifier*sign);};
 const original=new Set(state.sourceSystems?.selectedTraits??[]),effective=new Set(delta.traits);
 for(const n of original)if(!effective.has(n))accumulate(n,-1);
 for(const n of effective)if(!original.has(n))accumulate(n,1);
 return delta;
}
/** @param {RpgState} state */
function capacities(state){
 const p=state.actors.pc_001;
 if(!p||!realmNames.has(p.realmId))fail('RPG_REALM_INVALID');
 /** @type {Record<string,number>} */ const totals={Vitality:RPG_POLICY.baseHp,Qi:RPG_POLICY.baseQi,Willpower:RPG_POLICY.baseWillpower};
 for(const name of rpgEffectiveTraits(state)){const t=REGISTRY.traits[name];if(!t)fail('RPG_TRAIT_INVALID');for(const r of t.resources)if(Object.hasOwn(totals,r.resource))add(totals,r.resource,r.modifier);}
 const source=state.sourceSystems;if(source)for(const [name,value] of Object.entries(projectEquipmentBonuses(source.inventory,source.equipped,state.creatorTools?.customItems).bonuses.resource))if(Object.hasOwn(totals,name))add(totals,name,value);
 const hp=Math.max(1,totals.Vitality),qi=p.realmId==='Uncultivated'?0:Math.max(0,totals.Qi),willpower=Math.max(0,totals.Willpower);
 if(![hp,qi,willpower].every(n=>int(n,0,RPG_POLICY.capacityLimit)))fail('RPG_CAPACITY_INVALID');
 return {hp,qi,willpower};
}
/** Current resource aliases; no implicit resource is fabricated for legacy saves.
 * @param {Pick<RpgState,'actors'|'rpgProgression'>} state @returns {Record<string,number>} */
export function rpgResourcePool(state){const p=state.actors.pc_001;return {Qi:p.qi,Vitality:p.hp,...(state.rpgProgression?{Willpower:state.rpgProgression.willpower}:{})};}
/** Validate every cost before any mutation. Does not advance time or recover.
 * @param {Pick<RpgState,'actors'|'rpgProgression'>} draft @param {Record<string,number>} costs */
export function rpgSpendResources(draft,costs){
 if(!costs||typeof costs!=='object'||Array.isArray(costs))fail('RPG_RESOURCE_COST_INVALID');
 const p=draft.actors.pc_001;if(!p?.alive||p.hp<1)fail('ACTOR_INCAPACITATED');
 const pool=rpgResourcePool(draft);
 for(const [name,cost] of Object.entries(costs)){
  if(!['Qi','Vitality','Willpower'].includes(name)||!Object.hasOwn(pool,name)||!int(cost))fail('RPG_RESOURCE_COST_INVALID');
  if(pool[name]-cost<(name==='Vitality'?1:0))fail('RPG_RESOURCE_INSUFFICIENT');
 }
 p.qi-=costs.Qi??0;p.hp-=costs.Vitality??0;
 if(draft.rpgProgression)draft.rpgProgression.willpower-=costs.Willpower??0;
}
/** @param {RpgProjectionState} state @param {boolean} equipment */
function attributes(state,equipment){
 const x=state.sourceSystems;if(!x||x.format!=='jianghu-main-source-v4'||!x.attributeAllocation)fail('RPG_PROFILE_REQUIRED');const out={...x.attributeAllocation};
 for(const [name,n] of Object.entries(x.progression?.attributeIncreases??{}))add(out,name,n);
 for(const name of rpgEffectiveTraits(state))for(const b of REGISTRY.traits[name].attributes)add(out,b.attribute,b.modifier);
 if(equipment)for(const [name,n] of Object.entries(projectEquipmentBonuses(x.inventory,x.equipped,state.creatorTools?.customItems).bonuses.attribute))add(out,name,n);
 return out;
}
/** Additive, bounded modifiers. Never mutates attack/defense actor fields.
 * @param {RpgProjectionState} state @param {string} actorId @returns {import('./rpg-contracts.js').RpgCombatModifiers} */
export function rpgCombatModifiers(state,actorId='pc_001'){
 if(!state.rpgProgression||actorId!=='pc_001')return {hit:0,defense:0,physicalDamage:0,qiDamage:0,armor:0};
 const a=attributes(state,true);
 const source=state.sourceSystems,stats=source?projectEquipmentBonuses(source.inventory,source.equipped,state.creatorTools?.customItems).bonuses.stat:{},damage=stats.damage??0,armor=stats.armor??0;
 if(!int(damage,0,RPG_POLICY.capacityLimit)||!int(armor,0,RPG_POLICY.capacityLimit))fail('RPG_EQUIPMENT_STAT_INVALID');
 /** @param {string} k @param {number} cap */const scale=(k,cap)=>Math.max(-cap,Math.min(cap,Math.floor(((a[k]??8)-8)/4)));
 return {hit:scale('agility',6),defense:scale('agility',6),physicalDamage:signedAdd(scale('body',10),damage),qiDamage:scale('spirit',10),armor:signedAdd(Math.max(0,scale('endurance',8)),armor)};
}
/** @param {RpgState} state */
function matchingRoot(state){return profile(state).selectedTraits.find(n=>RPG_AWAKENING_ROOTS.includes(n))??null;}
/** Public mentor receipt must be earned through a real meeting at the same area.
 * @param {RpgState} state */
function requireMentor(state){const pc=state.actors.pc_001,npc=npcPositionAt(RPG_AWAKENING_MENTOR,state.logicalTick,{seed:state.seed});if(!npcAvailable(state,RPG_AWAKENING_MENTOR)||pc.locationId!==RPG_AWAKENING_LOCATION||pc.areaId!==RPG_AWAKENING_AREA||npc?.locationId!==pc.locationId||npc.areaId!==pc.areaId)fail('RPG_AWAKENING_MENTOR_NOT_PRESENT');if(!state.npcMemory?.contacts?.[RPG_AWAKENING_MENTOR]?.visits)fail('RPG_AWAKENING_MEETING_REQUIRED');}
/** @param {RpgState} state */
export function rpgAwakeningValid(state){
 const r=state.rpgProgression,a=r?.awakening,p=r?.awakeningPreparation;
 if(!r||r.format!==RPG_FORMAT||r.policy!==RPG_POLICY_ID||r.sourceHash!==SOURCE_SHA256||!a||!p||!state.sourceSystems)return false;
 return exact(a,['revision','tick','mentor','root','fromRealm','toRealm'])&&exact(p,['revision','tick','mentor','locationId','areaId','root'])&&
  a.fromRealm==='Uncultivated'&&a.toRealm==='Qi Condensation'&&a.mentor===RPG_AWAKENING_MENTOR&&p.mentor===a.mentor&&p.root===a.root&&RPG_AWAKENING_ROOTS.includes(a.root)&&state.sourceSystems.selectedTraits.includes(a.root)&&state.sourceSystems.selectedTraits.includes('Uncultivated')&&
  int(p.revision,r.enabledRevision+1,state.revision)&&int(a.revision,p.revision+1,state.revision)&&int(p.tick,r.enabledTick+RPG_POLICY.preparationTicks,state.logicalTick)&&int(a.tick,p.tick+RPG_POLICY.awakeningTicks,state.logicalTick)&&
  p.locationId===RPG_AWAKENING_LOCATION&&p.areaId===RPG_AWAKENING_AREA&&REALMS.indexOf(state.actors.pc_001.realmId)>=1;
}
/** @param {RpgState} state */
export function assertRpgProgression(state){
 const r=state.rpgProgression;if(r===undefined)return;
 const x=profile(state),pc=state.actors.pc_001;
 const genesis=sourceOriginV2Valid(x)&&r.enabledRevision===1&&r.enabledTick===0;
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||!pc||!exact(r,rpgKeys)||r.format!==RPG_FORMAT||r.policy!==RPG_POLICY_ID||r.sourceHash!==SOURCE_SHA256||
  !int(r.enabledRevision,genesis?1:2,state.revision)||!int(r.enabledTick,genesis?0:1,state.logicalTick)||r.lastSettledRevision!==state.revision||r.lastSettledTick!==state.logicalTick||
  !int(r.willpower,0,r.maxWillpower)||!int(r.maxWillpower,0,RPG_POLICY.capacityLimit)||!int(r.meditationDepth,0,5)||
  !r.earnedTraits||typeof r.earnedTraits!=='object'||Array.isArray(r.earnedTraits)||Object.keys(r.earnedTraits).length>RPG_TRAIT_POOL.length)fail('RPG_STATE_INVALID');
 const c=capacities(state);
 if(pc.maxHp!==c.hp||pc.maxQi!==c.qi||r.maxWillpower!==c.willpower||!int(pc.hp,0,c.hp)||!int(pc.qi,0,c.qi))fail('RPG_CAPACITY_INVALID');
 // User-defined equipped bonuses must remain usable by combat and rendering,
 // not merely satisfy resource capacity checks. Stored unequipped definitions
 // remain flexible; an invalid combination is rejected atomically on equip.
 if(state.creatorTools)rpgCombatModifiers(state);
 const earned=Object.entries(r.earnedTraits);
 for(const [name,row] of earned)if(!RPG_TRAIT_POOL.includes(name)||!exact(row,['revision','tick'])||!int(row?.revision,1,state.revision)||!int(row?.tick,1,state.logicalTick))fail('RPG_TRAIT_RECEIPT_INVALID');
 earned.sort((a,b)=>a[1].revision-b[1].revision);
 let lastRevision=r.enabledRevision,lastTick=r.enabledTick;
 for(const [name,row] of earned){
  if(!RPG_TRAIT_POOL.includes(name)||x.selectedTraits.includes(name)||!exact(row,['revision','tick'])||!int(row.revision,lastRevision+1,state.revision)||!int(row.tick,lastTick+1,state.logicalTick))fail('RPG_TRAIT_RECEIPT_INVALID');
  lastRevision=row.revision;lastTick=row.tick;
 }
 if(earned.length>Math.floor(progress(state).level/10))fail('RPG_TRAIT_POINTS_INVALID');
 if(r.awakeningPreparation){const p=r.awakeningPreparation;if(!exact(p,['revision','tick','mentor','locationId','areaId','root'])||p.mentor!==RPG_AWAKENING_MENTOR||p.locationId!==RPG_AWAKENING_LOCATION||p.areaId!==RPG_AWAKENING_AREA||!RPG_AWAKENING_ROOTS.includes(p.root)||!x.selectedTraits.includes(p.root)||!x.selectedTraits.includes('Uncultivated')||!int(p.revision,r.enabledRevision+1,state.revision)||!int(p.tick,r.enabledTick+RPG_POLICY.preparationTicks,state.logicalTick)||!state.npcMemory?.contacts?.[p.mentor]||trained(state,'Qi Circulation')<1||trained(state,'Meditation')<1)fail('RPG_AWAKENING_RECEIPT_INVALID');}
 if(r.awakening&&!rpgAwakeningValid(state))fail('RPG_AWAKENING_RECEIPT_INVALID');
 if(x.selectedTraits.includes('Uncultivated')&&pc.realmId!=='Uncultivated'&&!rpgAwakeningValid(state))fail('RPG_AWAKENING_RECEIPT_INVALID');
 if(r.awakening&&(trained(state,'Qi Circulation')<2||trained(state,'Meditation')<2))fail('RPG_AWAKENING_RECEIPT_INVALID');
 if(r.meditationDepth===0){if(r.seclusion!==null)fail('RPG_SECLUSION_STATE_INVALID');}
 else{
  const s=r.seclusion;
  if(!pc.alive||!s||!exact(s,['locationId','areaId','enteredRevision','enteredTick','deepestStep'])||!Object.hasOwn(RPG_SECLUSION_AREAS,s.locationId)||s.areaId!==RPG_SECLUSION_AREAS[s.locationId]||pc.locationId!==s.locationId||pc.areaId!==s.areaId||!int(s.enteredRevision,r.enabledRevision+1,state.revision)||!int(s.enteredTick,r.enabledTick+1,state.logicalTick)||!int(s.deepestStep,r.meditationDepth,5)||pc.realmId==='Uncultivated'||!effectiveSkillNames(state).includes('Meditation')||(r.meditationDepth>=3&&r.willpower<=RPG_POLICY.seclusionDangerWillpower))fail('RPG_SECLUSION_STATE_INVALID');
 }
 if(r.lastSeclusion){const s=r.lastSeclusion;if(!exact(s,['revision','tick','depth','result'])||!int(s.revision,r.enabledRevision+2,state.revision)||!int(s.tick,r.enabledTick+1,state.logicalTick)||!int(s.depth,1,5)||!['emerged','interrupted','deviation'].includes(s.result))fail('RPG_SECLUSION_STATE_INVALID');}
}
/** @param {RpgState} state */
function blocked(state){return !!(state.sourceCombat?.bind||state.sourceStatuses?.burn||state.sourceStatuses?.frost);}
/** @param {RpgState} state @param {RpgCommand} command @returns {RpgGate} */
export function previewRpgProgression(state,command){
 if(!RPG_KINDS.includes(command.kind))fail('RPG_COMMAND_UNKNOWN');
 if(command.actorId!=='pc_001'||(command.kind==='RPG_ENABLE'?(command.origin!=='manual-ui'||Object.hasOwn(command,'gmSchema')):!manualOrReviewedV3(command)))fail('RPG_REQUIRES_PLAYER');
 if(!exact(command.payload,command.kind==='RPG_SELECT_TRAIT'?['name']:[]))fail('RPG_PAYLOAD_INVALID');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256)fail('RPG_WORLD_REQUIRED');
 const x=profile(state),pc=state.actors.pc_001,r=state.rpgProgression;
 if(!pc?.alive||pc.hp<1)fail('ACTOR_INCAPACITATED');
 if(blocked(state))fail('RPG_ACTIVE_CONFLICT');
 /** @type {RpgGate} */ const gate={kind:command.kind,tick:safeAdd(state.logicalTick,1),revision:safeAdd(state.revision,1),price:0,willpowerCost:0,nextDepth:r?.meditationDepth??0,name:null,root:null,falter:false};
 if(command.kind==='RPG_ENABLE'){if(r)fail('RPG_ALREADY_ENABLED');if(!x.attributeAllocation||!x.progression)fail('RPG_PROFILE_REQUIRED');return gate;}
 if(!r)fail('RPG_NOT_ENABLED');assertRpgProgression(state);
 if(command.kind==='RPG_SELECT_TRAIT'){
  if(r.meditationDepth)fail('RPG_SECLUSION_ACTIVE');
  const name=command.payload.name;if(typeof name!=='string'||!RPG_TRAIT_POOL.includes(name))fail('RPG_TRAIT_NOT_ELIGIBLE');
  if(rpgEffectiveTraits(state).includes(name))fail('RPG_TRAIT_ALREADY_OWNED');
  if(Object.keys(r.earnedTraits).length>=Math.floor(progress(state).level/10))fail('RPG_TRAIT_POINT_REQUIRED');
  const t=REGISTRY.traits[name],traits=rpgEffectiveTraits(state);
  if(!t||t.requirements.length||t.unlockedBy.some(n=>!traits.includes(n))||t.excludedBy.some(n=>traits.includes(n))||traits.some(n=>REGISTRY.traits[n].excludedBy.includes(name)))fail('RPG_TRAIT_NOT_ELIGIBLE');
  for(const cat of Object.values(REGISTRY.traitCategories))if(cat.traits.includes(name)&&traits.filter(n=>cat.traits.includes(n)).length>=cat.maxSelections)fail('RPG_TRAIT_CATEGORY_CAP');
  gate.name=name;return gate;
 }
 if(command.kind==='RPG_AWAKEN_PREPARE'||command.kind==='RPG_AWAKEN'){
  if(r.meditationDepth)fail('RPG_SECLUSION_ACTIVE');
  if(pc.realmId!=='Uncultivated'||!x.selectedTraits.includes('Uncultivated')||r.awakening)fail('RPG_AWAKENING_MORTAL_REQUIRED');
  const root=matchingRoot(state);if(!root)fail('RPG_AWAKENING_ROOT_REQUIRED');requireMentor(state);
  if(pc.meridianIntegrity<70||pc.hp<Math.ceil(pc.maxHp/2))fail('RPG_AWAKENING_HEALTH_REQUIRED');
  gate.root=root;
  if(command.kind==='RPG_AWAKEN_PREPARE'){
   if(r.awakeningPreparation)fail('RPG_AWAKENING_ALREADY_PREPARED');
   if(trained(state,'Qi Circulation')<1||trained(state,'Meditation')<1)fail('RPG_AWAKENING_PREPARATION_REQUIRED');
   if((state.wallets.pc_001?.spirit_stones??0)<RPG_POLICY.awakeningPrice)fail('RPG_AWAKENING_FUNDS_REQUIRED');
   gate.price=RPG_POLICY.awakeningPrice;gate.tick=safeAdd(state.logicalTick,RPG_POLICY.preparationTicks);return gate;
  }
  if(!r.awakeningPreparation||r.awakeningPreparation.root!==root)fail('RPG_AWAKENING_CONSULTATION_REQUIRED');
  if(trained(state,'Qi Circulation')<2||trained(state,'Meditation')<2)fail('RPG_AWAKENING_PRACTICE_REQUIRED');
  if(r.willpower<RPG_POLICY.awakeningWillpower)fail('RPG_RESOURCE_INSUFFICIENT');
  gate.willpowerCost=RPG_POLICY.awakeningWillpower;gate.tick=safeAdd(state.logicalTick,RPG_POLICY.awakeningTicks);return gate;
 }
 if(command.kind==='SECLUSION_ENTER'){
  if(r.meditationDepth)fail('RPG_SECLUSION_ALREADY_ACTIVE');
  if(pc.realmId==='Uncultivated'||pc.maxQi<1)fail('RPG_SECLUSION_CULTIVATOR_REQUIRED');
  if(!Object.hasOwn(RPG_SECLUSION_AREAS,pc.locationId)||pc.areaId!==RPG_SECLUSION_AREAS[pc.locationId])fail('RPG_SECLUSION_CAVE_REQUIRED');
  if(!effectiveSkillNames(state).includes('Meditation')||trained(state,'Meditation')<1)fail('RPG_SECLUSION_TRAINING_REQUIRED');
  if(r.willpower<=RPG_POLICY.seclusionDangerWillpower)fail('RPG_RESOURCE_INSUFFICIENT');
  gate.nextDepth=1;return gate;
 }
 if(!r.meditationDepth||!r.seclusion)fail('RPG_SECLUSION_NOT_ACTIVE');
 if(command.kind==='SECLUSION_ADVANCE'){
  if(r.meditationDepth===5)fail('RPG_SECLUSION_AT_MAX');
  gate.nextDepth=r.meditationDepth+1;gate.falter=trained(state,'Meditation')<gate.nextDepth-1;
  gate.willpowerCost=gate.falter?RPG_POLICY.seclusionFalterCost:STEP_COSTS[gate.nextDepth];
  if(r.willpower<gate.willpowerCost||(!gate.falter&&gate.nextDepth===5&&r.willpower-gate.willpowerCost<=20))fail('RPG_SECLUSION_WILLPOWER_REQUIRED');
  if(gate.falter)gate.nextDepth=r.meditationDepth;
 }else if(command.kind==='SECLUSION_EMERGE')gate.nextDepth=0;
 return gate;
}
/** @param {RpgState} draft */
function synchronizeCaps(draft){const r=draft.rpgProgression;if(!r)return;const p=draft.actors.pc_001,c=capacities(draft);p.maxHp=c.hp;p.maxQi=c.qi;p.hp=Math.min(p.hp,p.maxHp);p.qi=Math.min(p.qi,p.maxQi);r.maxWillpower=c.willpower;r.willpower=Math.min(r.willpower,r.maxWillpower);}
/** V2 creation is itself the explicit opt-in at genesis. This initializer never
 * accepts an existing campaign or fabricates a previous RPG_ENABLE action.
 * @param {RpgState} draft */
export function initializeRpgOriginV2(draft){
 if(draft.revision!==0||draft.logicalTick!==0||draft.rpgProgression||!sourceOriginV2Valid(draft.sourceSystems))fail('RPG_ORIGIN_V2_INVALID');
 draft.rpgProgression={format:RPG_FORMAT,policy:RPG_POLICY_ID,sourceHash:SOURCE_SHA256,enabledRevision:1,enabledTick:0,lastSettledRevision:1,lastSettledTick:0,willpower:RPG_POLICY.initialWillpower,maxWillpower:RPG_POLICY.baseWillpower,meditationDepth:0,seclusion:null,lastSeclusion:null,earnedTraits:{},awakeningPreparation:null,awakening:null};
 synchronizeCaps(draft);
}
/** @param {number} value @param {number} cap @param {number} ticks @param {number} rate */
function recover(value,cap,ticks,rate){const needed=cap-value;if(needed<=0||ticks===0)return value;return value+Math.min(needed,Math.min(ticks,Math.ceil(needed/rate))*rate);}
/** @param {RpgState} state @param {'emerged'|'interrupted'|'deviation'} result @param {number} revision @param {number} tick */
function closeSeclusion(state,result,revision,tick=state.logicalTick){const r=state.rpgProgression;if(!r||!r.seclusion)return;r.lastSeclusion={revision,tick,depth:r.seclusion.deepestStep,result};r.meditationDepth=0;r.seclusion=null;}
/** @param {RpgState} draft @param {RpgCommand} command @param {RpgGate} gate @param {unknown} dice */
export function applyRpgProgression(draft,command,gate,dice=null){
 if(dice!==null)fail('RPG_UNEXPECTED_ROLL');
 const verified=previewRpgProgression(draft,command);
 if(!gate||canonical(gate)!==canonical(verified))fail('RPG_GATE_INVALID');
 const pc=draft.actors.pc_001;
 if(command.kind==='RPG_ENABLE'){
  draft.rpgProgression={format:RPG_FORMAT,policy:RPG_POLICY_ID,sourceHash:SOURCE_SHA256,enabledRevision:verified.revision,enabledTick:verified.tick,lastSettledRevision:verified.revision,lastSettledTick:verified.tick,willpower:RPG_POLICY.initialWillpower,maxWillpower:RPG_POLICY.baseWillpower,meditationDepth:0,seclusion:null,lastSeclusion:null,earnedTraits:{},awakeningPreparation:null,awakening:null};
  draft.logicalTick=verified.tick;synchronizeCaps(draft);return 'Enabled RPG v1: Willpower, trait progression, realm resource capacities and bounded attribute combat policy; current HP/Qi retained';
 }
 const r=draft.rpgProgression;if(!r)fail('RPG_NOT_ENABLED');
 if(verified.willpowerCost)rpgSpendResources(draft,{Willpower:verified.willpowerCost});
 draft.logicalTick=verified.tick;
 if(command.kind==='RPG_SELECT_TRAIT'){
  if(!verified.name)fail('RPG_GATE_INVALID');r.earnedTraits[verified.name]={revision:verified.revision,tick:verified.tick};synchronizeCaps(draft);return `Selected progression trait ${verified.name}: one trait point spent; no starting items, duplicate grants or resource refill`;
 }
 if(command.kind==='RPG_AWAKEN_PREPARE'){
  if(!verified.root)fail('RPG_GATE_INVALID');draft.wallets.pc_001.spirit_stones-=verified.price;
  r.awakeningPreparation={revision:verified.revision,tick:verified.tick,mentor:RPG_AWAKENING_MENTOR,locationId:RPG_AWAKENING_LOCATION,areaId:RPG_AWAKENING_AREA,root:verified.root};
  return `Consulted ${RPG_AWAKENING_MENTOR}: ${verified.price} Spirit Stones for supervised preparation; ${verified.root} retained, still Uncultivated`;
 }
 if(command.kind==='RPG_AWAKEN'){
  if(!verified.root)fail('RPG_GATE_INVALID');r.awakening={revision:verified.revision,tick:verified.tick,mentor:RPG_AWAKENING_MENTOR,root:verified.root,fromRealm:'Uncultivated',toRealm:'Qi Condensation'};
  pc.realmId='Qi Condensation';pc.cultivationProgress=0;pc.meridianIntegrity-=RPG_POLICY.awakeningMeridianStrain;synchronizeCaps(draft);pc.qi=Math.min(pc.maxQi,RPG_POLICY.awakeningQi);
  return `Awakened to Qi Condensation under ${RPG_AWAKENING_MENTOR}: ${verified.root} retained; ${verified.willpowerCost} Willpower and ${RPG_POLICY.awakeningMeridianStrain} meridian strain, ${pc.qi} initial Qi, no new items or root replacement`;
 }
 if(command.kind==='SECLUSION_ENTER'){
  r.meditationDepth=1;r.seclusion={locationId:pc.locationId,areaId:pc.areaId??'',enteredRevision:verified.revision,enteredTick:verified.tick,deepestStep:1};pc.qi=Math.min(pc.maxQi,safeAdd(pc.qi,STEP_QI[1]));return 'Entered secluded meditation at depth 1; local chamber policy, no character XP';
 }
 if(command.kind==='SECLUSION_EMERGE'){r.willpower=recover(r.willpower,r.maxWillpower,1,RPG_POLICY.seclusionEmergeRecovery);closeSeclusion(draft,'emerged',verified.revision);return 'Emerged deliberately: Meditation Depth reset, up to 10 Willpower restored; gains retained';}
 if(command.kind==='SECLUSION_HOLD')return `Held Meditation Depth ${r.meditationDepth}${r.meditationDepth===4?': 6 Willpower pressure per tick before ordinary recovery':''}`;
 if(verified.falter)return `Meditation focus faltered: 8 Willpower spent, depth remains ${r.meditationDepth}; train Meditation before descending`;
 r.meditationDepth=verified.nextDepth;
 if(!r.seclusion)fail('RPG_SECLUSION_NOT_ACTIVE');r.seclusion.deepestStep=Math.max(r.seclusion.deepestStep,r.meditationDepth);
 pc.qi=Math.min(pc.maxQi,safeAdd(pc.qi,STEP_QI[r.meditationDepth]));
 if(r.meditationDepth===2)pc.meridianIntegrity=Math.min(100,safeAdd(pc.meridianIntegrity,2));
 if(r.meditationDepth===5)pc.cultivationProgress=Math.min(100,safeAdd(pc.cultivationProgress,20));
 return `Advanced to Meditation Depth ${r.meditationDepth}: ${verified.willpowerCost} Willpower spent; bounded Qi${r.meditationDepth===2?' and meridian':r.meditationDepth===5?' and cultivation progress':''} gained`;
}
/** One post-action settlement, before final state assertion. No elapsed loop.
 * The revision/tick receipt makes repeated settlement inert, including zero-tick actions.
 * @param {RpgState} before @param {RpgState} draft @param {RpgCommand} command */
export function advanceRpgProgression(before,draft,command){
 const r=draft.rpgProgression;if(!r)return '';
 const revision=safeAdd(before.revision,1),elapsed=draft.logicalTick-before.logicalTick;
 if(!int(elapsed))fail('RPG_SETTLEMENT_ORDER');
 if(r.lastSettledRevision===revision&&r.lastSettledTick===draft.logicalTick)return '';
 if(!before.rpgProgression||r.lastSettledRevision!==before.revision||r.lastSettledTick!==before.logicalTick)fail('RPG_SETTLEMENT_ORDER');
 const p=draft.actors.pc_001,oldRealm=before.actors.pc_001.realmId;
 synchronizeCaps(draft);
 let note='';
 // Direct creative health edits may end meditation without imposing an extra
 // combat/deviation penalty or overriding the value the player requested.
 if(command.kind.startsWith('CREATOR_')&&r.seclusion&&(!p.alive||(r.meditationDepth>=3&&r.willpower<=RPG_POLICY.seclusionDangerWillpower))){closeSeclusion(draft,'interrupted',revision);note='Creator edit ended seclusion';}
 if(r.seclusion&&(!p.alive||p.locationId!==r.seclusion.locationId||p.areaId!==r.seclusion.areaId||(!['WAIT','SECLUSION_ENTER','SECLUSION_ADVANCE','SECLUSION_HOLD','SECLUSION_EMERGE'].includes(command.kind)&&!(elapsed===0&&SECLUSION_CONFIG_KINDS.has(command.kind))))){
  r.willpower=Math.max(0,r.willpower-RPG_POLICY.seclusionInterruptCost);closeSeclusion(draft,'interrupted',revision);note='Seclusion interrupted: up to 10 Willpower lost';
 }
 /** @param {number} remaining @param {number} tick */
 const deviate=(remaining,tick=draft.logicalTick)=>{const damage=Math.max(1,Math.floor(p.maxHp*RPG_POLICY.deviationHpPercent/100));p.hp=Math.max(0,p.hp-damage);p.alive=p.hp>0;p.qi=Math.max(0,p.qi-RPG_POLICY.deviationQiLoss);closeSeclusion(draft,'deviation',revision,tick);if(p.alive)r.willpower=recover(r.willpower,r.maxWillpower,remaining,RPG_POLICY.willpowerPerTick);note=`Qi deviation: ${damage} potential HP damage and up to ${RPG_POLICY.deviationQiLoss} Qi lost; seclusion ended`;};
 if(p.alive){
  if(r.meditationDepth>=3&&r.willpower<=RPG_POLICY.seclusionDangerWillpower)deviate(elapsed);
  else if(r.meditationDepth===4){
   const net=RPG_POLICY.seclusionHoldDrain-RPG_POLICY.willpowerPerTick;
   const until=Math.ceil((r.willpower-RPG_POLICY.seclusionDangerWillpower)/net);
   if(elapsed>=until){r.willpower=Math.max(0,r.willpower-until*net);deviate(elapsed-until,safeAdd(before.logicalTick,until));}
   else r.willpower-=elapsed*net;
  }else r.willpower=recover(r.willpower,r.maxWillpower,elapsed,command.kind==='REST_RECOVER'?RPG_POLICY.restWillpowerPerTick:RPG_POLICY.willpowerPerTick);
 }
 const higherMajor=command.kind==='HIGHER_CULTIVATION_ADVANCE'&&draft.higherCultivation?.lastAttempt?.result==='success';
 if(p.alive&&p.realmId!==oldRealm&&(['BREAKTHROUGH','CULTIVATION_ADVANCE'].includes(command.kind)||higherMajor)){
  p.hp=p.maxHp;p.qi=p.maxQi;r.willpower=r.maxWillpower;note=[note,'Major breakthrough restored HP, Qi and Willpower to their new realm capacities'].filter(Boolean).join('; ');
 }
 if(p.alive&&command.kind==='RESOURCE_FULL_REST'&&draft.resourceRecovery){r.willpower=r.maxWillpower;note=[note,'Full rest restored Willpower to capacity'].filter(Boolean).join('; ');}
 if(!p.alive&&r.seclusion)closeSeclusion(draft,'interrupted',revision);
 r.lastSettledRevision=revision;r.lastSettledTick=draft.logicalTick;
 return note?'; '+note:'';
}
/** @param {RpgState|null|undefined} state */
export function rpgProgressionView(state){
 if(!state?.sourceSystems)return null;
 const r=state.rpgProgression;
 /** @param {string} kind @param {Record<string,unknown>} payload */
 const option=(kind,payload={})=>{let reason='',gate=null;try{gate=previewRpgProgression(state,{kind,payload,actorId:'pc_001',origin:'manual-ui'});}catch(e){reason=e instanceof Error?e.message:String(e);}return {kind,payload,ready:!reason,reason,gate};};
 if(!r)return {enabled:false,enable:option('RPG_ENABLE'),options:[option('RPG_ENABLE')]};
 const p=progress(state),traits=rpgEffectiveTraits(state);
 return {enabled:true,format:r.format,policy:r.policy,willpower:r.willpower,maxWillpower:r.maxWillpower,meditationDepth:r.meditationDepth,seclusion:r.seclusion?{...r.seclusion}:null,lastSeclusion:r.lastSeclusion?{...r.lastSeclusion}:null,
  attributes:attributes(state,true),modifiers:rpgCombatModifiers(state),traits,earnedTraits:Object.keys(r.earnedTraits),traitPoints:Math.floor(p.level/10)-Object.keys(r.earnedTraits).length,
  traitOptions:RPG_TRAIT_POOL.map(name=>({name,...option('RPG_SELECT_TRAIT',{name})})),awakeningPrepared:!!r.awakeningPreparation,awakened:!!r.awakening,
  mentor:{name:RPG_AWAKENING_MENTOR,locationId:RPG_AWAKENING_LOCATION,areaId:RPG_AWAKENING_AREA},seclusionAreas:{...RPG_SECLUSION_AREAS},
  options:RPG_KINDS.filter(k=>!['RPG_ENABLE','RPG_SELECT_TRAIT'].includes(k)).map(k=>option(k))};
}
/** Explicit build/test check, never eagerly opens lazy public registry groups. */
export function verifyRpgMappings(){
 const paths=/** @type {Record<string,Record<string,string[]>>} */(AREA_PATHS);
 for(const [location,area] of Object.entries(RPG_SECLUSION_AREAS))if(!paths[location]?.[area])fail('RPG_SECLUSION_MAPPING_DRIFT');
 for(const name of RPG_TRAIT_POOL){const t=REGISTRY.traits[name];if(!t||t.startingItems.length||t.abilities.length)fail('RPG_TRAIT_MAPPING_DRIFT');}
 for(const name of RPG_AWAKENING_ROOTS)if(!Object.hasOwn(REGISTRY.traits,name))fail('RPG_ROOT_MAPPING_DRIFT');
 const mentor=npcPositionAt(RPG_AWAKENING_MENTOR,0);if(mentor?.locationId!==RPG_AWAKENING_LOCATION||mentor.areaId!==RPG_AWAKENING_AREA)fail('RPG_MENTOR_MAPPING_DRIFT');
 return {traits:RPG_TRAIT_POOL.length,seclusionAreas:Object.keys(RPG_SECLUSION_AREAS).length,mentor:RPG_AWAKENING_MENTOR};
}
