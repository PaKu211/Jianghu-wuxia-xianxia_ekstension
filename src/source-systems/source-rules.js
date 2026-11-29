/** Source-derived deterministic rule projections for Jianghu Engine M5.
 * Pure functions, no host storage, no AI calls, no random outcome generation.
 * They do NOT independently commit game state to the Jianghu kernel.
 */
import {REGISTRY,SOURCE_SHA256,PUBLIC_CATALOG_COUNTS} from './data/public-registry.js';

/** @typedef {import('./data/registry-contracts.js').PublicRegistry} PublicRegistry */
/** @typedef {Exclude<keyof PublicRegistry,'settings'|'premadeCharacters'>} CatalogGroup */
/** @typedef {{logicalTick?:number,creatorEnabled?:boolean,learnedAbilities:string[],lastUsed?:Record<string,number>,skills?:Record<string,number>,attributes?:Record<string,number>,traits?:string[],characterLevel?:number,resources?:Record<string,number>}} AbilityProfile */
/** @typedef {{ok:false,code:string,readyTick?:number,type?:string,variable?:string,needed?:number,current?:number|null}|{ok:true,code:'ABILITY_READY',cooldown:number,costs:Record<string,number>,bonus:number}} AbilityGate */
/** @typedef {{storyStart?:string,traits?:string[],skills?:string[],unlockedTraits?:string[]}} StartOptions */
/** @typedef {{owner:string,item:string,quantity:number}} ItemProvenance */
const own=Object.hasOwn;
/** @param {unknown} x @returns {x is Record<string,unknown>} */
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
/** @param {unknown} x @returns {x is number} */
const validInt=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
const clone=structuredClone;
/** @template {CatalogGroup} G @param {G} group @param {unknown} key @returns {PublicRegistry[G][string]|null} */
const get=(group,key)=>typeof key==='string'&&own(REGISTRY[group]||{},key)?/** @type {PublicRegistry[G][string]} */(REGISTRY[group][key]):null;
const grantCap=100_000_000;
export const REGISTRY_HASH=SOURCE_SHA256;
export const catalogCounts=PUBLIC_CATALOG_COUNTS;
/** @param {keyof PublicRegistry} group @param {unknown} name */
export function lookup(group,name){if(!own(REGISTRY,group))return null;const rows=REGISTRY[group];if(typeof name!=='string'||!rows||!own(rows,name))return null;const entry=/** @type {Record<string,unknown>} */(rows)[name];return entry?clone(entry):null;}
/** @param {keyof PublicRegistry} group @param {string} query @param {{limit?:number,category?:string}} options */
export function catalogSearch(group,query='',{limit=30,category=''}={}){
 if(!own(REGISTRY,group)||!object(REGISTRY[group]))throw Error('CATALOG_UNKNOWN_CATEGORY');
 const n=validInt(limit,0,100)?limit:30;
 const needle=String(query).normalize('NFKC').toLowerCase().trim().slice(0,90);
 const categoryFilter=String(category).trim().slice(0,100);
 /** @type {({key:string}&Record<string,unknown>)[]} */
 const hits=[];
 if(n===0)return hits;
 for(const [name,raw] of Object.entries(/** @type {Record<string,unknown>} */(REGISTRY[group]))){
  const item=object(raw)?raw:/** @type {Record<string,unknown>} */(Object.assign({},raw));
  if((!categoryFilter||item.category===categoryFilter)&&(!needle||(name+' '+(item.description||'')).toLowerCase().includes(needle))){
   hits.push({key:name,...clone(item)});
   if(hits.length===n)break;
  }
 }
 return hits;
}

/** @param {string[]} traits @param {{unlockedTraits?:string[]}} options */
export function checkTraitSelection(traits,{unlockedTraits=[]}={}){
 if(!Array.isArray(traits)||traits.length>32||!Array.isArray(unlockedTraits)||unlockedTraits.length>800)return {ok:false,code:'INVALID_TRAIT_SELECTION'};
 const selected=new Set();
 for(const name of traits){
  if(!get('traits',name))return {ok:false,code:'UNKNOWN_TRAIT',name};
  if(selected.has(name))return {ok:false,code:'DUPLICATE_TRAIT',name};
  selected.add(name);
 }
 const history=new Set([...unlockedTraits,...selected]);
 for(const name of selected){
  const row=get('traits',name);if(!row)return {ok:false,code:'UNKNOWN_TRAIT',name};
  for(const x of row.unlockedBy||[])if(!history.has(x))return {ok:false,code:'TRAIT_LOCKED',name,requires:x};
  for(const x of row.excludedBy||[])if(selected.has(x))return {ok:false,code:'TRAIT_CONFLICT',name,other:x};
 }
 for(const [category,meta] of Object.entries(REGISTRY.traitCategories)){
  const count=meta.traits.filter(x=>selected.has(x)).length;
  if(validInt(meta.maxSelections)&&count>meta.maxSelections)
   return {ok:false,code:'TRAIT_CATEGORY_CAP',category,max:meta.maxSelections,count};
 }
 return {ok:true,code:'TRAITS_VALID',count:selected.size};
}
/** @param {Record<string,number>} o @param {string} key @param {number} value */
function safeAdd(o,key,value){
 if(!validInt(value,1,grantCap))throw Error('INVALID_GRANT_QUANTITY');
 const next=(o[key]||0)+value;
 if(!validInt(next,0,grantCap))throw Error('GRANT_OVERFLOW');o[key]=next;
}
/** @param {import('./data/registry-contracts.js').ItemGrant[]} itemEntries @param {string} owner @param {Record<string,number>} items @param {ItemProvenance[]} provenance */
function addItems(itemEntries,owner,items,provenance){
 for(const item of itemEntries||[]){
  if(!object(item)||typeof item.item!=='string'||!get('itemTypes',item.item)||!validInt(item.quantity,1,grantCap))throw Error('SOURCE_STARTING_ITEM_INVALID');
  safeAdd(items,item.item,item.quantity);
  provenance.push({owner,item:item.item,quantity:item.quantity});
 }
}
/** Plan only; no save mutation, no hidden quest activation and no free loot. */
/** @param {StartOptions} options */
export function previewCharacterStart({storyStart,traits=[],skills=[],unlockedTraits=[]}={}){
 const start=get('storyStarts',storyStart);
 if(!start)throw Error('UNKNOWN_STORY_START');
 const eligible=checkTraitSelection(traits,{unlockedTraits});
 if(!eligible.ok)return eligible;
 if(!Array.isArray(skills)||skills.length>100||new Set(skills).size!==skills.length||skills.some(s=>!get('skills',s)))throw Error('INVALID_SKILLS');
 /** @type {Record<string,number>} */ const items=Object.create(null);
 /** @type {ItemProvenance[]} */ const provenance=[];
 addItems(start.startingItems,`storyStart:${storyStart}`,items,provenance);
 for(const trait of traits){const row=get('traits',trait);if(!row)throw Error('UNKNOWN_TRAIT');addItems(row.startingItems,`trait:${trait}`,items,provenance);}
 for(const skill of skills){const row=get('skills',skill);if(!row)throw Error('INVALID_SKILLS');addItems(row.startingItems,`skill:${skill}`,items,provenance);}
 /** @type {Record<string,number>} */ const attributeBonuses=Object.create(null);
 /** @type {Record<string,number>} */ const skillBonuses=Object.create(null);
 /** @type {Record<string,number>} */ const resourceBonuses=Object.create(null);
 const grantedAbilities=new Set();
 for(const name of traits){
  const trait=get('traits',name);if(!trait)throw Error('UNKNOWN_TRAIT');
  for(const entry of trait.attributes||[]){if(!REGISTRY.settings.attributeNames.includes(entry.attribute)||!Number.isSafeInteger(entry.modifier))throw Error('SOURCE_TRAIT_BONUS_INVALID');attributeBonuses[entry.attribute]=(attributeBonuses[entry.attribute]||0)+entry.modifier;}
  for(const entry of trait.skills||[]){if(!get('skills',entry.skill)||!Number.isSafeInteger(entry.modifier))throw Error('SOURCE_TRAIT_BONUS_INVALID');skillBonuses[entry.skill]=(skillBonuses[entry.skill]||0)+entry.modifier;}
  for(const entry of trait.resources||[]){if(!REGISTRY.settings.resourceNames.includes(entry.resource)||!Number.isSafeInteger(entry.modifier))throw Error('SOURCE_TRAIT_BONUS_INVALID');resourceBonuses[entry.resource]=(resourceBonuses[entry.resource]||0)+entry.modifier;}
  for(const ability of trait.abilities||[]){if(!get('abilities',ability))throw Error('SOURCE_ABILITY_INVALID');grantedAbilities.add(ability);}
 }
 return {ok:true,source:REGISTRY_HASH,storyStart,locationOptions:clone(start.locations),areaOptions:clone(start.locationAreas),
  items:{...items},itemProvenance:provenance,attributes:{...attributeBonuses},skills:{...skillBonuses},resources:{...resourceBonuses},
  abilities:[...grantedAbilities].sort(),startingQuests:clone(start.startingQuests),startingPartyNPCs:clone(start.startingPartyNPCs),
  warnings:['Planning only: quest availability, NPC attendance and item grants require an authoritative campaign creation commit']};
}

/** Explicit signed state supplied by the host kernel. Null/missing values fail closed. */
/** @param {AbilityProfile|null|undefined} profile @param {string} abilityName @param {{tick?:number}} options @returns {AbilityGate} */
export function checkAbilityUse(profile,abilityName,{tick=profile?.logicalTick}={}){
 const ability=get('abilities',abilityName);
 if(!ability)return {ok:false,code:'UNKNOWN_ABILITY'};
 if(!profile||!object(profile)||!Array.isArray(profile.learnedAbilities)||!profile.learnedAbilities.includes(abilityName))return {ok:false,code:'ABILITY_NOT_LEARNED'};
 if(!validInt(tick))return {ok:false,code:'INVALID_TICK'};
 const used=profile.lastUsed?.[abilityName];
 if(used!==undefined){
  if(!validInt(used)||used>tick)return {ok:false,code:'INVALID_LAST_USE'};
  if(tick-used<ability.cooldown)return {ok:false,code:'ABILITY_COOLDOWN',readyTick:used+ability.cooldown};
 }
 /** @type {Record<string,number>} */ const costs={};
 for(const requirement of ability.requirements){
  if(!validInt(requirement.amount))return {ok:false,code:'INVALID_REQUIREMENT'};
  const needed=requirement.amount,k=requirement.variable;
  if(requirement.type!=='characterLevel'&&typeof k!=='string')return {ok:false,code:'INVALID_REQUIREMENT'};
  let current;
  switch(requirement.type){
   case 'skill':current=typeof k==='string'?profile.skills?.[k]:undefined;break;
   case 'attribute':current=typeof k==='string'?profile.attributes?.[k]:undefined;break;
   case 'trait':current=Array.isArray(profile.traits)&&typeof k==='string'&&profile.traits.includes(k)?1:0;break;
   case 'characterLevel':current=profile.characterLevel;break;
   case 'resource':current=typeof k==='string'?profile.resources?.[k]:undefined;break;
   default:return {ok:false,code:'UNKNOWN_REQUIREMENT_TYPE'};
  }
  if(!validInt(current,0,profile.creatorEnabled?Number.MAX_SAFE_INTEGER:grantCap)||current<needed)return {ok:false,code:'ABILITY_REQUIREMENT_UNMET',type:requirement.type,variable:k,needed,current:validInt(current)?current:null};
  if(requirement.type==='resource'&&typeof k==='string')costs[k]=(costs[k]||0)+needed;
 }
 for(const [k,n] of Object.entries(costs))if((profile.resources?.[k]??0)<n)return {ok:false,code:'ABILITY_REQUIREMENT_UNMET',type:'resource',variable:k,needed:n};
 return {ok:true,code:'ABILITY_READY',cooldown:ability.cooldown,costs,bonus:ability.bonus};
}
/** Atomically simulate a legal usage. This is a proposal for the kernel, not a combat strike. */
/** @param {AbilityProfile} profile @param {string} abilityName @param {{tick?:number}} options */
export function simulateAbilityUse(profile,abilityName,options={}){
 const gate=checkAbilityUse(profile,abilityName,options);
 if(!gate.ok)return gate;
 const next=clone(profile),tick=options.tick??profile.logicalTick;
 if(!validInt(tick))throw Error('INVALID_TICK');
 next.resources={...next.resources};
 for(const [k,v] of Object.entries(gate.costs))next.resources[k]-=v;
 next.lastUsed={...next.lastUsed,[abilityName]:tick};
 return {ok:true,code:'ABILITY_SIMULATED',next,receipt:{ability:abilityName,tick,costs:gate.costs,cooldown:gate.cooldown,
   disclaimer:'No damage, buffs, AI action, or campaign state was committed'}};
}
/** @param {Record<string,number>} inventory @param {Record<string,string>} equipped @param {Record<string,import('../creator/items.js').CustomItem>} [customItems] */
export function projectEquipmentBonuses(inventory,equipped,customItems){
 if(!object(inventory)||!object(equipped))throw Error('INVALID_EQUIPMENT');
 /** @type {Record<string,Record<string,number>>} */ const output={attribute:{},skill:{},resource:{},stat:{}};
 const worn=[];
 for(const [slot,itemId] of Object.entries(equipped)){
  if(typeof itemId!=='string'||slot.length>50)throw Error('INVALID_EQUIPMENT');
  const item=get('itemTypes',itemId)??(customItems&&Object.hasOwn(customItems,itemId)?customItems[itemId]:null);
  if(!item||item.slot!==slot||!validInt(inventory[itemId],1,customItems?Number.MAX_SAFE_INTEGER:grantCap))throw Error('EQUIPMENT_NOT_OWNED_OR_SLOT_MISMATCH');
  worn.push(itemId);
  for(const bonus of item.bonuses||[]){
   if(!own(output,bonus.type)||typeof bonus.variable!=='string'||!Number.isSafeInteger(bonus.value))throw Error('UNSUPPORTED_ITEM_BONUS');
   const next=(output[bonus.type][bonus.variable]||0)+bonus.value;if(!Number.isSafeInteger(next))throw Error('EQUIPMENT_BONUS_OVERFLOW');output[bonus.type][bonus.variable]=next;
  }
 }
 return {equipped:worn,bonuses:output,source:REGISTRY_HASH};
}
