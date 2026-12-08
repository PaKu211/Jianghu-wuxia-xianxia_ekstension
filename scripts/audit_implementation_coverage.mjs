/** Independent source-to-runtime coverage audit. This reads private source but
 * writes only names already present in public catalogs, counts and status flags.
 * Exit 0 means the matrix is consistent, not that all source semantics exist.
 */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {REGISTRY,SOURCE_SHA256} from '../src/source-systems/data/public-registry.js';
import {PUBLIC_START_QUESTS} from '../src/source-systems/data/public-quest-index.js';
import {CHARACTER_STARTS} from '../src/source-systems/character-starts.js';
import {allCharacterOpeningNames,verifyExtendedStarts,SOURCE_ORIGIN_POLICY_V2} from '../src/source-systems/extended-starts.js';
import {TRAINABLE_SKILLS,EXTENDED_SKILLS,GENERALIZED_SKILLS} from '../src/source-systems/training.js';
import {CURRICULUM_SKILLS} from '../src/source-systems/skill-curriculum.js';
import {CURRENT_COMBAT_ABILITIES} from '../src/source-systems/combat-effects.js';
import {ABILITY_CATALOG,ITEM_CATALOG,LEGACY_ABILITY_NAMES,implementationCoverage} from '../src/source-systems/ability-catalog.js';
import {JOURNEY_QUESTS} from '../src/world/journey-quests.js';
import {EXPLORATION_LOCATIONS,EXPLORATION_LINKS} from '../src/world/exploration.js';
import {projectEquipmentBonuses} from '../src/source-systems/source-rules.js';
import {RPG_POLICY,RPG_TRAIT_POOL} from '../src/source-systems/rpg-progression.js';
import {RESOURCE_RECOVERY_POLICY,RESOURCE_RECOVERY_TERMS,RESOURCE_RECOVERY_SHELTERS} from '../src/source-systems/resource-recovery.js';
import {HIGHER_REALMS,HIGHER_SUBSTAGES,HIGHER_CULTIVATION_POLICY_ID,verifyHigherCultivationMappings} from '../src/source-systems/higher-cultivation.js';
import {WORLD_EXPEDITION_LOCATIONS,WORLD_EXPEDITION_LINKS,WORLD_EXPLORATION_POLICY} from '../src/world/world-exploration.js';
import {GAME_MODE_NAMES,GAME_MODE_POLICY,verifyGameModeMappings} from '../src/world/game-modes.js';
import {AUTHORED_PRESENCE} from '../src/world/living-index.js';
import {AREA_PATHS} from '../src/world/area-rules.js';
import {NPC_NETWORK_COUNTS,NPC_NETWORK_POLICY,NPC_CONTACT_LIMIT,NPC_CONTACT_LIMIT_V2,NPC_VISITS_LIMIT} from '../src/world/npc-autonomy.js';
import {WORLD_WORK_JOBS,WORLD_WORK_POLICY,WORLD_WORK_TERMS,verifyWorldWorkMappings} from '../src/world/world-work.js';
import {CREATOR_FORMAT,CREATOR_KINDS,CREATOR_EDIT_KINDS,CREATOR_CUSTOM_ITEM_LIMIT,CREATOR_ITEM_SLOTS} from '../src/creator/creator-tools.js';
import {GM_V4_FIELDS} from '../src/ai/reviewed-actions-v4.js';

const raw=readFileSync(new URL('../worldpack/New World.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),SOURCE_SHA256,'Original world identity changed');
const source=JSON.parse(raw),matrix=implementationCoverage();
const creatorAgentKinds=[...CREATOR_EDIT_KINDS,'CREATOR_NPC_PROFILE','CREATOR_NPC_VITALS','CREATOR_QUEST_DEFINE','CREATOR_DEFINE_NPC','CREATOR_DEFINE_ABILITY'];
assert.deepEqual(Object.keys(GM_V4_FIELDS).sort(),creatorAgentKinds.sort(),'Creator agent vocabulary must match the reviewed edit allowlist');
assert.equal(Object.hasOwn(GM_V4_FIELDS,'CREATOR_CONFIG'),false,'Creator agent vocabulary must exclude permission changes');
assert.equal(CREATOR_KINDS.length,6);assert.equal(CREATOR_EDIT_KINDS.length,5);
assert.deepEqual(LEGACY_ABILITY_NAMES,CURRENT_COMBAT_ABILITIES,'Historical ability coverage drift');
assert.deepEqual(Object.keys(ABILITY_CATALOG).sort(),Object.keys(source.abilities).sort());
assert.deepEqual(Object.keys(ITEM_CATALOG).sort(),Object.keys(source.itemTypes).sort());
for(const [name,a] of Object.entries(source.abilities)){
 const c=ABILITY_CATALOG[name];assert.equal(c.bonus,a.bonus,name);assert.equal(c.cooldown,a.cooldown,name);assert.deepEqual(c.requirements,a.requirements,name);
}
for(const [name,x] of Object.entries(source.itemTypes))assert.deepEqual(ITEM_CATALOG[name].bonuses,x.bonuses,name);
const equipmentBonusTypes={attribute:0,skill:0,resource:0,stat:0};let equipmentBonusEntries=0,equippableItems=0;
for(const [name,item] of Object.entries(source.itemTypes))if(item.slot){
 equippableItems++;const expected={attribute:{},skill:{},resource:{},stat:{}};
 for(const b of item.bonuses){expected[b.type][b.variable]=(expected[b.type][b.variable]??0)+b.value;equipmentBonusTypes[b.type]++;equipmentBonusEntries++;}
 assert.deepEqual(projectEquipmentBonuses({[name]:1},{[item.slot]:name}).bonuses,expected,'Independent equipment arithmetic: '+name);
}
assert.equal(RESOURCE_RECOVERY_TERMS.hpPerTick,source.resourceSettings.Vitality.rechargeRate);
assert.equal(RESOURCE_RECOVERY_TERMS.qiPerTick,source.resourceSettings.Qi.rechargeRate);
assert.equal(RESOURCE_RECOVERY_TERMS.hpRestMultiplier,source.resourceSettings.Vitality.restRechargeMultiplier);
assert.equal(RESOURCE_RECOVERY_TERMS.qiRestMultiplier,source.resourceSettings.Qi.restRechargeMultiplier);
assert.equal(RPG_POLICY.willpowerPerTick,source.resourceSettings.Willpower.rechargeRate);
assert.equal(RPG_POLICY.restWillpowerPerTick,RPG_POLICY.willpowerPerTick*source.resourceSettings.Willpower.restRechargeMultiplier);
verifyHigherCultivationMappings();
verifyGameModeMappings();
const workMappings=verifyWorldWorkMappings();
const openingMappings=verifyExtendedStarts(),openingNames=allCharacterOpeningNames();
assert.deepEqual(openingNames,Object.keys(source.storyStarts).sort(),'Every authored opening has one versioned creation mapping');
const load=name=>JSON.parse(readFileSync(new URL('../worldpack/'+name,import.meta.url)));
const catalog=load('catalog.json'),context=load('context-index.json'),geography=load('geography.json');
function assertNoHiddenFields(value,label){
 if(!value||typeof value!=='object')return;
 assert.equal(Object.hasOwn(value,'hiddenInfo'),false,label+' excludes structured hiddenInfo');
 for(const child of Object.values(value))assertNoHiddenFields(child,label);
}
for(const [label,value] of Object.entries({catalog,context,geography,registry:REGISTRY,publicQuests:PUBLIC_START_QUESTS}))assertNoHiddenFields(value,label);
for(const [category,rows] of Object.entries(catalog))assert.deepEqual(rows.map(r=>r.title).sort(),Object.keys(source[category]).sort(),category+' public catalog identity');
for(const category of ['locations','npcs'])assert.deepEqual(context[category].map(r=>r.title).sort(),Object.entries(source[category]).filter(([,x])=>x.initialKnown!==false).map(([name])=>name).sort(),category+' known-context filter');
const refs=[...new Set(Object.values(source.storyStarts).flatMap(s=>s.startingQuests))].sort();
assert.deepEqual(Object.keys(PUBLIC_START_QUESTS).sort(),refs,'Public first-objective quest subset');
assert.deepEqual(Object.keys(geography.locations).sort(),Object.keys(source.locations).sort());
const publicWorldNames=Object.entries(source.locations).filter(([,x])=>x.initialKnown!==false).map(([name])=>name).sort();
assert.deepEqual(Object.keys(WORLD_EXPEDITION_LOCATIONS).sort(),publicWorldNames,'World movement excludes exactly initially hidden locations');
for(const [name,row] of Object.entries(WORLD_EXPEDITION_LOCATIONS))for(const k of ['realm','region','x','y'])assert.equal(row[k],geography.locations[name][k],name+' public map '+k);
const publicNpcNames=Object.entries(source.npcs).filter(([,npc])=>npc.initialKnown!==false&&source.locations[npc.currentLocation]?.initialKnown!==false).map(([name])=>name).sort();
assert.deepEqual(AUTHORED_PRESENCE.npcs.map(row=>row[0]).sort(),publicNpcNames,'Public presence excludes hidden NPCs and NPCs at hidden locations');
for(const [name,,location,area] of AUTHORED_PRESENCE.npcs){assert.equal(location,source.npcs[name].currentLocation);assert.equal(area,source.npcs[name].currentArea??'');}
const npcKnownAreas=AUTHORED_PRESENCE.npcs.filter(row=>!!row[3]);
for(const row of npcKnownAreas)assert.ok(Object.hasOwn(AREA_PATHS[row[2]]??{},row[3]),'Mapped NPC areas must be source-backed');
const npcSimple=AUTHORED_PRESENCE.npcs.filter(row=>!row[3]&&WORLD_EXPEDITION_LOCATIONS[row[2]]?.entryArea===null&&Object.keys(AREA_PATHS[row[2]]??{}).length===0);
assert.deepEqual(NPC_NETWORK_COUNTS,{publicNPCs:publicNpcNames.length,simpleLocationNPCs:npcSimple.length,unknownAreaNPCs:publicNpcNames.length-npcKnownAreas.length-npcSimple.length});
const legacySkills=[...TRAINABLE_SKILLS,...EXTENDED_SKILLS,...GENERALIZED_SKILLS];
const practiceSkills=[...legacySkills,...CURRICULUM_SKILLS];
assert.equal(new Set(practiceSkills).size,88,'Practice catalog must cover 88 unique skills');
assert.deepEqual(Object.keys(source.skills).filter(n=>!practiceSkills.includes(n)),['Luck'],'Luck remains innate, not trainable');
const sourceCounts=Object.fromEntries(Object.entries(source).filter(([,v])=>v&&typeof v==='object').map(([k,v])=>[k,Object.keys(v).length]));
const result={
 format:'jianghu-implementation-coverage-v1',status:'audited-partial-semantic-coverage',sourceHash:SOURCE_SHA256,
 meaning:'A compiled/cataloged entry is not automatically learnable, reachable, executable, or fully faithful to every prose effect.',
 checks:{sourceIdentity:true,abilityNamesAndRequirements:true,itemNamesAndBonuses:true,equipmentProjectionArithmetic:true,sourceRecoveryRates:true,higherRealmChain:true,publicWorldMapIdentity:true,modePublicIdentities:true,publicNpcPresence:true,publicWorkMappings:true,allOpeningMappings:true,publicCatalogNames:true,knownContextFilter:true,firstObjectiveSubset:true,historical17NameSetPreserved:true,structuredHiddenFieldsExcluded:true},
 sourceCounts,
 publicProjection:{catalog:Object.fromEntries(Object.entries(catalog).map(([k,v])=>[k,v.length])),context:Object.fromEntries(Object.entries(context).map(([k,v])=>[k,v.length])),rawHiddenInfoIncluded:false,privacyCheckScope:'Structured hiddenInfo fields excluded; not a proof that all spoiler semantics are absent.',firstObjectiveQuests:Object.keys(PUBLIC_START_QUESTS).length},
 gameplayDimensions:{
  characterStarts:openingNames.length,legacyCharacterStarts:Object.keys(CHARACTER_STARTS).length,extendedCharacterStarts:openingMappings.extended,sourceStoryStarts:Object.keys(source.storyStarts).length,
  openingCoverage:{...openingMappings,policy:SOURCE_ORIGIN_POLICY_V2,scope:'Origin, placement, initial condition and source starting grants; advanced realm is a genesis fact, not earned history',fullAuthoredStoryAndQuestParity:false,declaredSourceLevelsGrantEarnedXP:false,claim:'94 creation choices do not mean 94 complete story campaigns. Public opening quest and party references remain references; area choices, injury fractions and cultivation substage are explicit local policies.'},
  legacyTrainableSkills:legacySkills.length,curriculumTrainableSkills:CURRICULUM_SKILLS.length,totalTrainableSkills:practiceSkills.length,sourceSkills:Object.keys(source.skills).length,intentionallyInnateSkills:['Luck'],
  gameModes:{metadata:Object.keys(REGISTRY.gameModes).length,selectableGuidancePolicies:GAME_MODE_NAMES.length,activeNumericDifficultyPolicies:0,automaticLootOrSpawnPolicies:0,policy:GAME_MODE_POLICY,claim:'Player-selected modes actively guide narration and intent. Prose rarity/spawn/pacing heuristics remain advisory; no automatic numeric difficulty or reward rule is inferred.'},
  quests:{source:Object.keys(source.quests).length,firstObjectives:Object.keys(PUBLIC_START_QUESTS).length,journeyChapters:Object.keys(JOURNEY_QUESTS).length,verifiedOutcomeChapters:Object.values(JOURNEY_QUESTS).filter(q=>q.scope==='verified-chapter').length,preparationChapters:Object.values(JOURNEY_QUESTS).filter(q=>q.scope==='preparation').length,claim:'Preparation, tracking or player attestation is not full authored-quest completion'},
  exploration:{regionalLocations:Object.keys(EXPLORATION_LOCATIONS).length,regionalLinks:EXPLORATION_LINKS.length,publicWorldLocations:publicWorldNames.length,publicWorldLinks:WORLD_EXPEDITION_LINKS.length,sourceLocations:Object.keys(source.locations).length,excludedInitiallyHidden:Object.keys(source.locations).length-publicWorldNames.length,worldPolicy:WORLD_EXPLORATION_POLICY,locationsByRealm:Object.values(WORLD_EXPEDITION_LOCATIONS).reduce((r,x)=>(r[x.realm]=(r[x.realm]??0)+1,r),{}),crossRealmAdmissionImplemented:false,claim:'Connected itineraries operate inside each realm. Higher cultivation does not itself grant crossing permission; hidden locations and automatic faction entry remain unsupported.'},
  npcMeetings:{source:Object.keys(source.npcs).length,publicPresence:publicNpcNames.length,excludedHiddenNPCsOrLocations:Object.keys(source.npcs).length-publicNpcNames.length,authoredMappedAreas:npcKnownAreas.length,wholeSimpleLocationPresence:npcSimple.length,unknownMappedAreas:NPC_NETWORK_COUNTS.unknownAreaNPCs,locallyProjectable:npcKnownAreas.length+npcSimple.length,legacyContactCapacity:NPC_CONTACT_LIMIT,optInContactCapacity:NPC_CONTACT_LIMIT_V2,visitCounterCap:NPC_VISITS_LIMIT,policy:NPC_NETWORK_POLICY,claim:'V2 records actual local meetings, including whole-location presence only at public simple maps. Capacity is not proof of contact, cross-realm reachability, relationship, NPC combat simulation or quest completion.'},
  paidWork:{...workMappings,policy:WORLD_WORK_POLICY,employers:Object.values(WORLD_WORK_JOBS).map(j=>({name:j.issuer,location:j.locationId,realm:j.realm})),rate:{stones:WORLD_WORK_TERMS.baseStones,ticks:WORLD_WORK_TERMS.baseTicks,allowedShifts:WORLD_WORK_TERMS.shiftTicks},requiresActualLocalMeeting:true,requiresExplicitWorkedTimeAndCollection:true,automaticWages:false,canonicalQuestOrRewardClaim:false,claim:'Versioned local policy provides a renewable, zero-material-cost income route in each public realm, including zero-wallet extended origins. Source canon supplies identities and locations; shift terms and wages are engine policy.'},
  equipment:{equippableItems,structuredBonusEntries:equipmentBonusEntries,bonusTypes:equipmentBonusTypes,sourceSlotlessBonusEntries:matrix.counts.itemBonusEntries-equipmentBonusEntries,activeNumericRoutes:{attribute:'Ability prerequisites and optional RPG attribute combat scaling',skill:'Ability prerequisite projection; not execution of every described skill power',resource:'Optional RPG maximum HP/Qi/Willpower while equipped; no refill',stat:'Optional RPG physical damage and armor'},claim:'Equipping requires actual ownership, acquired through gameplay or an explicit Creator edit. Slotless bonuses and item prose are not automatically executed.'},
  creatorTools:{format:CREATOR_FORMAT,commands:CREATOR_KINDS,agentEditActions:CREATOR_EDIT_KINDS,agentModes:['off','review','auto'],manualActivationRequired:false,agentPermissionControlledByPlayer:true,zeroTickEdits:true,customDefinitionLimit:CREATOR_CUSTOM_ITEM_LIMIT,customBonusLimit:32,equipmentSlots:CREATOR_ITEM_SLOTS,fullSourceEffectParity:false,claim:'Campaign-local authoring and cheats use verified semantic commands. Custom names and descriptions stay literal data, equipment bonuses use existing projections, and edits do not fabricate earned origins, quests or breakthroughs.'},
  recovery:{policy:RESOURCE_RECOVERY_POLICY,requiresExplicitEnable:true,sourceRates:{hp:RESOURCE_RECOVERY_TERMS.hpPerTick,qi:RESOURCE_RECOVERY_TERMS.qiPerTick,willpower:RPG_POLICY.willpowerPerTick,restHp:RESOURCE_RECOVERY_TERMS.hpPerTick*RESOURCE_RECOVERY_TERMS.hpRestMultiplier,restQi:RESOURCE_RECOVERY_TERMS.qiPerTick*RESOURCE_RECOVERY_TERMS.qiRestMultiplier,restWillpower:RPG_POLICY.restWillpowerPerTick},fullRestShelters:Object.keys(RESOURCE_RECOVERY_SHELTERS).length,fullRestTicksLocalPolicy:RESOURCE_RECOVERY_TERMS.fullRestTicks,stoneQi:RESOURCE_RECOVERY_TERMS.stoneQi,secondWind:{hp:RESOURCE_RECOVERY_TERMS.secondWindHp,qi:RESOURCE_RECOVERY_TERMS.secondWindQi,selection:'Fixed low endpoints of source ranges; actual PC kill transition required'},scope:'PC HP/Qi recovery; no resurrection, meridian cure, automatic XP or loot; WP remains with RPG'},
  progression:{traitPointPool:RPG_TRAIT_POOL.length,sourceTraits:Object.keys(source.traits).length,higherCultivation:{policy:HIGHER_CULTIVATION_POLICY_ID,realms:HIGHER_REALMS.length,substeps:HIGHER_REALMS.length*HIGHER_SUBSTAGES.length,entry:'Verified Dao Seeking Peak and explicit enable',sourceCanonical:'Realm names and trait bonus chain',localPolicy:'Costs, thresholds, substage ladder and deterministic major attempts',fullSourceWorldProgression:false}},
  itemPrices:{sourceEstimatedValues:Object.values(source.itemTypes).filter(i=>Object.hasOwn(i,'estimatedValue')).length,claim:'Compiler does not invent acquisition paths or prices for catalog items'}
 },
 ...matrix,
 acceptanceLimitations:['Synthetic prerequisite fixtures are not proof of legal campaign acquisition.','Component execution is not full prose parity.','This audit does not certify native host behavior or provider interpretation.']
};
const args=process.argv.slice(2),outIndex=args.indexOf('--out');
if(args.some((a,i)=>a!=='--out'&&i!==outIndex+1)||outIndex>=0&&!args[outIndex+1])throw Error('Usage: node scripts/audit_implementation_coverage.mjs [--out file.json]');
if(outIndex>=0)writeFileSync(resolve(args[outIndex+1]),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({status:result.status,sourceHash:result.sourceHash,checks:result.checks,counts:matrix.counts,characterStarts:result.gameplayDimensions.characterStarts,trainableSkills:practiceSkills.length,intentionallyInnateSkills:['Luck'],output:outIndex>=0?resolve(args[outIndex+1]):null},null,2));
