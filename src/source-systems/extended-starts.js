/** Versioned opening choices and narrow genesis realm permissions. Only public
 * fields and audited mappings are exposed; prose never grants an effect. */
import {REGISTRY} from './data/public-registry.js';
import {REALMS} from '../core/realms.js';
import {AREA_PATHS} from '../world/area-rules.js';
import {getCharacterStart,listCharacterStarts} from './character-starts.js';
import {EXTENDED_START_ROWS} from './extended-start-mapping.js';
import {exactKeys as exact} from './gameplay-contracts.js';

export const SOURCE_ORIGIN_FORMAT_V2='jianghu-source-origin-v2';
export const SOURCE_ORIGIN_POLICY_V2='jianghu-source-starts-v2';
/** @typedef {{format:string,policy:string,storyStart:string,realmId:string,locationId:string,areaId:string|null}} SourceOriginV2 */
/** @typedef {{format:string,storyStart:string,selectedTraits:string[],originV2?:SourceOriginV2}} OriginSource */
/** @typedef {{name:string,locationId:string,areaOptions:readonly string[],realmOptions:readonly string[],suggestedRealm:string,requiredTraits:readonly string[],suggestedTraits:readonly string[],suggestedSkills:readonly string[],condition:string,declaredLevels:readonly number[]|null,fixedLevel:number|null,note:string,readonly description:string}} ExtendedStart */
/** @type {Readonly<Record<string,ExtendedStart>>} */
export const EXTENDED_STARTS=Object.freeze(Object.fromEntries(Object.entries(EXTENDED_START_ROWS).map(([name,row])=>[name,Object.freeze({...row,name,suggestedRealm:row.realmOptions[0],
 areaOptions:Object.freeze([...row.areaOptions]),realmOptions:Object.freeze([...row.realmOptions]),requiredTraits:Object.freeze([...row.requiredTraits]),suggestedTraits:Object.freeze([...row.suggestedTraits]),suggestedSkills:Object.freeze([...row.suggestedSkills]),declaredLevels:row.declaredLevels?Object.freeze([...row.declaredLevels]):null,
 get description(){return REGISTRY.storyStarts[name]?.description??'';}
})])));
/** @param {unknown} name @returns {ExtendedStart|null} */
export function getExtendedStart(name){return typeof name==='string'&&Object.hasOwn(EXTENDED_STARTS,name)?EXTENDED_STARTS[name]:null;}
export function listExtendedStarts(){return Object.values(EXTENDED_STARTS);}
/** @param {unknown} name */
export function creationCommandKind(name){return getCharacterStart(name)?'CHARACTER_CREATE':getExtendedStart(name)?'CHARACTER_CREATE_V2':null;}
/** @param {ExtendedStart} preset @param {string} realmId */
export function extendedRequiredTraits(preset,realmId){return [...new Set([realmId,...preset.requiredTraits])];}
/** @param {OriginSource} source @returns {string[]} */
export function sourceOriginUnlocks(source){
 const o=source.originV2;if(o===undefined)return [];
 const p=getExtendedStart(o?.storyStart);
 if(source.format!=='jianghu-main-source-v4'||!p||!exact(o,['format','policy','storyStart','realmId','locationId','areaId'])||o.format!==SOURCE_ORIGIN_FORMAT_V2||o.policy!==SOURCE_ORIGIN_POLICY_V2||source.storyStart!==o.storyStart||o.locationId!==p.locationId||!p.realmOptions.includes(o.realmId)||
  (p.areaOptions.length?typeof o.areaId!=='string'||!p.areaOptions.includes(o.areaId):o.areaId!==null)||!Array.isArray(source.selectedTraits)||extendedRequiredTraits(p,o.realmId).some(n=>!source.selectedTraits.includes(n))||source.selectedTraits.filter(n=>REALMS.includes(n)).length!==1)throw Error('SOURCE_ORIGIN_V2_INVALID');
 return REALMS.slice(1,REALMS.indexOf(o.realmId));
}
/** @param {OriginSource|undefined} source */
export function sourceOriginV2Valid(source){if(!source?.originV2)return false;try{sourceOriginUnlocks(source);return true;}catch{return false;}}
/** Category membership and pre-existing unlocks remain source controlled. The
 * advertised mortal openings cannot silently receive an extraordinary origin.
 * @param {string} realmId */
export function extendedTraitOptions(realmId){
 if(!REALMS.includes(realmId))return [];
 const realms=new Set(REGISTRY.traitCategories['Cultivation Realm'].traits),milestones=new Set(REGISTRY.traitCategories['Divine Transformation'].traits),extraordinary=new Set(REGISTRY.traitCategories['Extraordinary Origin'].traits);
 return [...new Set(Object.values(REGISTRY.traitCategories).flatMap(x=>x.traits))].filter(name=>{const t=REGISTRY.traits[name];return !!t&&(realms.has(name)?name===realmId:t.unlockedBy.length===0&&!milestones.has(name)&&(realmId!=='Uncultivated'||!extraordinary.has(name)));});
}
/** @param {unknown} name @param {string|undefined} realmId */
export function creationTraitOptionsV2(name,realmId=undefined){const p=getExtendedStart(name),realm=realmId??p?.suggestedRealm;return p&&realm&&p.realmOptions.includes(realm)?extendedTraitOptions(realm):[];}
/** @param {unknown} name @param {string|undefined} realmId */
export function requiredTraitsV2(name,realmId=undefined){const p=getExtendedStart(name),realm=realmId??p?.suggestedRealm;return p&&realm&&p.realmOptions.includes(realm)?extendedRequiredTraits(p,realm):[];}
/** All 94 origin names can be audited without activating or changing a save. */
export function allCharacterOpeningNames(){return [...listCharacterStarts().map(x=>x.name),...listExtendedStarts().map(x=>x.name)].sort();}
export function verifyExtendedStarts(){
 let exactAreas=0,chosenAreas=0,simple=0;
 const paths=/** @type {Record<string,Record<string,string[]>>} */(AREA_PATHS);
 for(const p of listExtendedStarts()){
  const raw=REGISTRY.storyStarts[p.name],actual=Object.keys(paths[p.locationId]??{});
  if(getCharacterStart(p.name)||!raw||raw.locations.length!==1||raw.locations[0]!==p.locationId||p.realmOptions.some(r=>!REALMS.includes(r))||p.suggestedSkills.some(n=>!Object.hasOwn(REGISTRY.skills,n))||[...p.requiredTraits,...p.suggestedTraits].some(n=>!Object.hasOwn(REGISTRY.traits,n)))throw Error('EXTENDED_START_MAPPING_DRIFT');
  if(raw.locationAreas.length){exactAreas++;if(raw.locationAreas.length!==1||p.areaOptions.length!==1||raw.locationAreas[0]!==p.areaOptions[0])throw Error('EXTENDED_START_MAPPING_DRIFT');}
  else if(actual.length)chosenAreas++;else simple++;
  if(p.areaOptions.some(a=>!actual.includes(a))||(!raw.locationAreas.length&&(p.areaOptions.length!==actual.length)))throw Error('EXTENDED_START_MAPPING_DRIFT');
 }
 if(allCharacterOpeningNames().length!==Object.keys(REGISTRY.storyStarts).length)throw Error('EXTENDED_START_MAPPING_DRIFT');
 return {extended:listExtendedStarts().length,legacy:listCharacterStarts().length,total:allCharacterOpeningNames().length,exactAreas,chosenAreas,simple};
}
