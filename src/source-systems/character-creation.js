import {rpgAwakeningValid} from './rpg-progression.js';
/** E2: explicit beginner character creation. The historical SOURCE_ATTACH
 * command and starter ruleset remain unchanged. All numerical starting policy
 * here is versioned local policy; authored names and item grants stay exact. */
import {canonical,clone} from '../core/crypto.js';
import {AREA_RULES_SHA256} from '../world/area-rules.js';
import {REGISTRY,SOURCE_SHA256,PUBLIC_INDEX_SHA256} from './data/public-registry.js';
import {QUEST_PUBLIC_SHA256} from './data/public-quest-index.js';
import {SOURCE_FORMAT_V4,SOURCE_SCOPE,STARTING_ATTRIBUTES} from './canonical-source.js';
import {previewCharacterStart} from './source-rules.js';
import {getCharacterStart} from './character-starts.js';
import {assertExtendedCharacterCreation,CHARACTER_CREATION_FORMAT_V2} from './extended-character-creation.js';
import {exactKeys as exact,boundedInteger as int} from './gameplay-contracts.js';

export const CHARACTER_CREATION_FORMAT='jianghu-character-start-v1';
export const CHARACTER_CREATION_POLICY='jianghu-beginner-creation-v1';
/** No source setting defines a skill selection cap. Three is explicit local
 * beginner policy; profession selection still uses the source category cap. */
export const CHARACTER_CREATION_SKILL_LIMIT=3;
/** @typedef {{storyStart:string,displayName:string,traits:string[],skills:string[],attributes:Record<string,number>,locationId:string,areaId:string}} CharacterCreationPayload */
/** Immutable origin receipt, not a lock on current position or current realm.
 * @typedef {{format:'jianghu-character-start-v1',policy:string,sourceHash:string,registryHash:string,mapHash:string,storyStart:string,displayName:string,locationId:string,areaId:string,realmId:string,startRevision:number}} LegacyCharacterStartReceipt */
/** @typedef {LegacyCharacterStartReceipt|import('./extended-character-creation.js').CharacterStartReceiptV2} CharacterStartReceipt */
/** @typedef {import('../core/event-contracts.js').CampaignStateCore & {worldMapHash?:string,creatorTools?:import('../creator/items.js').CreatorLedger,sourceSystems?:import('./canonical-contracts.js').SourceLedger,characterStart?:CharacterStartReceipt,rpgProgression?:import('./rpg-contracts.js').RpgProgressionLedger}} CharacterCreationState */
/** @typedef {import('./canonical-contracts.js').StartPlan} SourceStartPlan */
/** @typedef {{payload:CharacterCreationPayload,preset:NonNullable<ReturnType<typeof getCharacterStart>>,sourcePlan:SourceStartPlan,realmId:string,hp:number,maxHp:number,qi:number,maxQi:number,startingStones:number,inventory:Record<string,number>,policy:string}} CharacterCreationPlan */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}

const payloadKeys=['storyStart','displayName','traits','skills','attributes','locationId','areaId'];
const receiptKeys=['format','policy','sourceHash','registryHash','mapHash','storyStart','displayName','locationId','areaId','realmId','startRevision'];
/** @type {{Uncultivated:Set<string>,'Qi Condensation':Set<string>}|undefined} */
let traitSets;
/** Leave the historical lazy registry groups untouched at kernel startup. */
function creationTraits(){
 if(traitSets)return traitSets;
 const categorized=new Set(Object.values(REGISTRY.traitCategories).flatMap(c=>c.traits));
 const realmTraits=new Set(REGISTRY.traitCategories['Cultivation Realm'].traits);
 const milestoneTraits=new Set(REGISTRY.traitCategories['Divine Transformation'].traits);
 const extraordinaryTraits=new Set(REGISTRY.traitCategories['Extraordinary Origin'].traits);
 const available=[...categorized].filter(name=>Object.hasOwn(REGISTRY.traits,name)&&REGISTRY.traits[name].unlockedBy.length===0&&!milestoneTraits.has(name));
 traitSets={
  Uncultivated:new Set(available.filter(name=>(!realmTraits.has(name)||name==='Uncultivated')&&!extraordinaryTraits.has(name))),
  'Qi Condensation':new Set(available.filter(name=>!realmTraits.has(name)||name==='Qi Condensation'))
 };
 return traitSets;
}

/** New creation intentionally excludes milestone/unlocked/uncategorized traits.
 * Existing source profiles retain the historical broader selection semantics.
 * @param {unknown} realmId @returns {string[]} */
export function creationTraitOptions(realmId){
 if(realmId!=='Uncultivated'&&realmId!=='Qi Condensation')return [];
 return [...creationTraits()[realmId]];
}

/** Pure UI preview. It validates the complete proposal and returns an owned
 * snapshot, so callers cannot accidentally share mutable selection arrays.
 * @param {unknown} input @returns {CharacterCreationPlan} */
export function planCharacterCreation(input){
 if(!exact(input,payloadKeys))fail('CHARACTER_PAYLOAD_INVALID');
 const raw=/** @type {Record<string,unknown>} */(input);
 const preset=getCharacterStart(raw.storyStart);
 if(!preset)fail('CHARACTER_STORY_NOT_SUPPORTED');
 if(typeof raw.displayName!=='string'||raw.displayName.length<1||raw.displayName.length>60||raw.displayName.trim()!==raw.displayName||/[\x00-\x1f\x7f\u2028\u2029]/.test(raw.displayName))fail('CHARACTER_NAME_INVALID');
 if(raw.locationId!==preset.locationId||raw.areaId!==preset.areaId)fail('CHARACTER_START_LOCATION_INVALID');
 if(!Array.isArray(raw.traits)||raw.traits.length>32||raw.traits.some(t=>typeof t!=='string'))fail('CHARACTER_TRAITS_INVALID');
 const traits=/** @type {string[]} */(raw.traits);
 const allowed=creationTraits()[preset.realmId];
 if(traits.some(name=>!allowed.has(name)))fail('CHARACTER_TRAIT_NOT_AVAILABLE');
 if(preset.requiredTraits.some(name=>!traits.includes(name)))fail('CHARACTER_REQUIRED_TRAIT');
 if(!Array.isArray(raw.skills)||raw.skills.length>CHARACTER_CREATION_SKILL_LIMIT||raw.skills.some(s=>typeof s!=='string'))fail('CHARACTER_SKILL_LIMIT');
 const attributes=raw.attributes;
 if(!exact(attributes,REGISTRY.settings.attributeNames))fail('CHARACTER_ATTRIBUTE_BUDGET_INVALID');
 const allocation=/** @type {Record<string,unknown>} */(attributes);
 if(!REGISTRY.settings.attributeNames.every(name=>int(allocation[name],STARTING_ATTRIBUTES.base,STARTING_ATTRIBUTES.max))||
  REGISTRY.settings.attributeNames.reduce((sum,name)=>sum+Number(allocation[name])-STARTING_ATTRIBUTES.base,0)!==STARTING_ATTRIBUTES.points)fail('CHARACTER_ATTRIBUTE_BUDGET_INVALID');
 const sourcePlan=previewCharacterStart({storyStart:preset.name,traits,skills:raw.skills});
 if(!sourcePlan.ok)fail('code' in sourcePlan?sourcePlan.code:'CHARACTER_TRAITS_INVALID');
 if(!('items' in sourcePlan)||!sourcePlan.items||!sourcePlan.abilities)fail('CHARACTER_SOURCE_PLAN_INVALID');
 const vitality=100+(sourcePlan.resources.Vitality||0),sourceQi=100+(sourcePlan.resources.Qi||0);
 if(!Number.isSafeInteger(vitality)||!Number.isSafeInteger(sourceQi))fail('CHARACTER_RESOURCE_INVALID');
 const hp=Math.max(1,vitality),qi=preset.realmId==='Uncultivated'?0:Math.max(0,sourceQi);
 const startingStones=sourcePlan.items['Spirit Stones']||0,inventory={...sourcePlan.items};
 if(!int(startingStones,0,100_000_000))fail('CHARACTER_RESOURCE_INVALID');
 delete inventory['Spirit Stones'];
 // Canonical serialization rejects non-JSON values and makes every returned
 // nested object independent from caller-owned input and registry data.
 const payload=/** @type {CharacterCreationPayload} */(JSON.parse(canonical(input)));
 return {payload,preset:clone(preset),sourcePlan:clone(sourcePlan),realmId:preset.realmId,
  hp,maxHp:hp,qi,maxQi:qi,startingStones,inventory,policy:CHARACTER_CREATION_POLICY};
}

/** @param {CharacterCreationState} state */
function requireGenesis(state){
 if(state.characterStart!==undefined||state.sourceSystems!==undefined)fail('CHARACTER_ALREADY_CREATED');
 if(state.revision!==0||state.logicalTick!==0)fail('CHARACTER_REQUIRES_GENESIS');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256)fail('CHARACTER_WORLD_NOT_SUPPORTED');
 if(!Object.hasOwn(state.actors,'pc_001')||!state.actors.pc_001.alive||state.actors.pc_001.hp<1||
  !Object.hasOwn(state.wallets,'pc_001')||!Object.hasOwn(state.inventories,'pc_001'))fail('CHARACTER_PLAYER_REQUIRED');
}

/** @param {CharacterCreationState} state @param {import('./gameplay-contracts.js').ActionCommand} command @returns {CharacterCreationPlan} */
export function previewCharacterCreation(state,command){
 if(command.kind!=='CHARACTER_CREATE')fail('CHARACTER_COMMAND_UNKNOWN');
 if(command.actorId!=='pc_001'||command.origin!=='manual-ui'||Object.hasOwn(command,'gmSchema'))fail('CHARACTER_REQUIRES_PLAYER');
 requireGenesis(state);
 return planCharacterCreation(command.payload);
}

/** Apply only a revalidated, unchanged plan. All checks happen before mutation.
 * The kernel owns the revision, event hash, journal, and transaction boundary.
 * @param {CharacterCreationState} draft @param {CharacterCreationPlan} plan */
export function applyCharacterCreation(draft,plan){
 requireGenesis(draft);
 const checked=planCharacterCreation(plan?.payload);
 if(canonical(plan)!==canonical(checked))fail('CHARACTER_PLAN_INVALID');
 const p=checked.payload,pc=draft.actors.pc_001;
 /** @type {import('./canonical-contracts.js').SourceLedger} */
 const source={format:SOURCE_FORMAT_V4,scope:SOURCE_SCOPE,sourceHash:SOURCE_SHA256,registryHash:PUBLIC_INDEX_SHA256,
  questHash:QUEST_PUBLIC_SHA256,storyStart:p.storyStart,selectedTraits:clone(p.traits),selectedSkills:clone(p.skills),
  startRevision:1,inventory:clone(checked.inventory),equipped:{},learnedAbilities:clone(checked.sourcePlan.abilities),
  lastUsed:{},tracked:{},observations:[],attributeAllocation:clone(p.attributes),currencyRedeemed:checked.startingStones,
  training:{},progression:{attributeIncreases:{}}};
 /** @type {CharacterStartReceipt} */
 const receipt={format:CHARACTER_CREATION_FORMAT,policy:CHARACTER_CREATION_POLICY,sourceHash:SOURCE_SHA256,
  registryHash:PUBLIC_INDEX_SHA256,mapHash:AREA_RULES_SHA256,storyStart:p.storyStart,displayName:p.displayName,
  locationId:p.locationId,areaId:p.areaId,realmId:checked.realmId,startRevision:1};
 pc.displayName=p.displayName;pc.locationId=p.locationId;pc.areaId=p.areaId;pc.realmId=checked.realmId;
 pc.hp=checked.hp;pc.maxHp=checked.maxHp;pc.qi=checked.qi;pc.maxQi=checked.maxQi;pc.cultivationProgress=0;
 draft.wallets.pc_001={spirit_stones:checked.startingStones};
 draft.inventories.pc_001={capacity:5,items:{}};
 draft.sourceSystems=source;draft.characterStart=receipt;
 return `Created ${p.displayName}: ${p.storyStart}, ${p.locationId} / ${p.areaId}; ${checked.realmId}; authored starting grants, ${checked.startingStones} Spirit Stones, no tutorial supplies`;
}

/** Validate the persistent origin without preventing ordinary movement or
 * progression. Full semantic replay proves the state transitions after genesis.
 * @param {CharacterCreationState} state */
export function assertCharacterCreation(state){
 const receipt=state.characterStart;if(receipt===undefined)return;
 if(receipt.format===CHARACTER_CREATION_FORMAT_V2){assertExtendedCharacterCreation(state);return;}
 const source=state.sourceSystems;
 if(!exact(receipt,receiptKeys)||receipt.format!==CHARACTER_CREATION_FORMAT||receipt.policy!==CHARACTER_CREATION_POLICY||
  receipt.sourceHash!==SOURCE_SHA256||receipt.registryHash!==PUBLIC_INDEX_SHA256||receipt.mapHash!==AREA_RULES_SHA256||
  state.worldMapHash!==AREA_RULES_SHA256||state.rulesetId!=='murim-starter'||receipt.startRevision!==1||
  !int(state.revision,1,Number.MAX_SAFE_INTEGER)||!source||source.format!==SOURCE_FORMAT_V4||source.startRevision!==1||
  source.storyStart!==receipt.storyStart||!source.attributeAllocation||state.actors.pc_001?.displayName!==receipt.displayName)fail('CHARACTER_START_STATE_INVALID');
 let plan;
 try{plan=planCharacterCreation({storyStart:receipt.storyStart,displayName:receipt.displayName,traits:source.selectedTraits,
  skills:source.selectedSkills,attributes:source.attributeAllocation,locationId:receipt.locationId,areaId:receipt.areaId});}
 catch{fail('CHARACTER_START_STATE_INVALID');}
 if(plan.realmId!==receipt.realmId||(state.creatorTools?!int(source.currencyRedeemed,plan.startingStones,Number.MAX_SAFE_INTEGER):source.currencyRedeemed!==plan.startingStones))fail('CHARACTER_START_STATE_INVALID');
 // The authored Uncultivated premise remains mortal gameplay in E2. No rule
 // silently creates qi through meditation, imported caps, or acquired equipment.
 if(receipt.realmId==='Uncultivated'&&!rpgAwakeningValid(state)&&(state.actors.pc_001.realmId!=='Uncultivated'||state.actors.pc_001.qi!==0||state.actors.pc_001.maxQi!==0))fail('CHARACTER_START_STATE_INVALID');
 if(state.revision===1){
  const pc=state.actors.pc_001;
  if(pc.locationId!==receipt.locationId||pc.areaId!==receipt.areaId||pc.realmId!==receipt.realmId||pc.hp!==plan.hp||pc.maxHp!==plan.maxHp||
   pc.qi!==plan.qi||pc.maxQi!==plan.maxQi||pc.cultivationProgress!==0||state.logicalTick!==0||
   canonical(state.wallets.pc_001)!==canonical({spirit_stones:plan.startingStones})||
   canonical(state.inventories.pc_001)!==canonical({capacity:5,items:{}}))fail('CHARACTER_START_STATE_INVALID');
 }
}
