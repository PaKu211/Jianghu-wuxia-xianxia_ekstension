/** E2 curated character openings, grounded in public source fields.
 * Exact location/area/realm choices are deliberate, not inferred at runtime from
 * prose or map coordinates. The 71 other catalog starts remain planning data.
 * Suggested skills are editable local practice choices (maximum three), not
 * authored skill levels, technique grants, or implied professional mastery.
 */
import {REGISTRY} from './data/public-registry.js';
import {AREA_PATHS} from '../world/area-rules.js';

/** @typedef {{readonly name:string,readonly locationId:string,readonly areaId:string,readonly realmId:'Qi Condensation'|'Uncultivated',readonly requiredTraits:readonly string[],readonly suggestedTraits:readonly string[],readonly suggestedSkills:readonly string[],readonly description:string}} CharacterStart */
/** @typedef {[name:string,locationId:string,areaId:string,suggestedTraits:string[],suggestedSkills:string[]]} StartRow */
const qi=Object.freeze(['Qi Condensation']);
const mortal=Object.freeze(['Uncultivated','Broken Spirit Root','Uncultivated Born','Mortal Frame']);
/** The source explicitly prescribes these four traits for the mortal openings. */
export const UNCULTIVATED_START_TRAITS=mortal;

/** @type {StartRow[]} */
const qiRows=[
 ['A Seat at the Table','Spice Quarter','Noodle Row',[],['Spirit Cooking','Culinary Art','Qi Circulation']],
 ['Alliance Logistics','Murim Alliance Headquarters','Main Hall',[],['Spirit Brewing','Spirit Cooking','Qi Circulation']],
 ['Awakening in Foreign Flesh','Everspring Gardens','Garden of Ages',['Foreign Soul'],['Qi Circulation','Meditation','Insight']],
 ['Beast Heart Rising','Spirit Beast Sanctuary','Beast Meadow',[],['Survival','Medical Art','Qi Circulation']],
 ['Bowing to Your Own Tablet','Red River Junction','Market Street',['Reincarnated Soul','Market Born','Age - Newly Adult'],['Qi Circulation','Commerce','Insight']],
 ['Hearth and Home','Amber Brew Village','cottage',[],['Survival','Qi Circulation','Meditation']],
 ['Iron Body Acolyte','Shaolin Temple','Training Courtyard',[],['Body Tempering','Fist Technique','Qi Circulation']],
 ['Minding the Family Stall','Spirit Herb Market','Main Market',['Farmer','Herbalist','Age - Newly Adult'],['Herbalism','Commerce','Qi Circulation']],
 ['Pill Tower Apprentice','Celestial Pill Tower','Refinement Tower',[],['Alchemy','Herbalism','Qi Circulation']],
 ['Plum Blossom Disciple','Mount Hua Peak','Plum Grove',[],['Sword Art','Movement Art','Qi Circulation']],
 ['The Assessment Line','White Jade Academy','Lecture Hall',[],['Qi Circulation','Meditation','Insight']],
 ['The Corrupted Harvest','Spirit Grain Farm','Main Field',[],['Spirit Farming','Herbalism','Qi Circulation']],
 ['The Flame Said Your Name','Eternal Forge Mountain','Main Forge',['Forge Born','Blacksmith','Age - Newly Adult'],['Blacksmithing','Appraisal','Qi Circulation']],
 ['The Heir Who Cultivates','Jade Throne City','Imperial Palace',['Imperial Citizen','Face - Respected','Age - Newly Adult'],['Imperial Law','Diplomacy','Qi Circulation']],
 ['Thirty Years East of the River','Cloud Bridge Pavilion','Main Hall',['Sealed Spirit Root','Clan Prodigy','Face - Ruined','Age - Young Adult'],['Sword Art','Qi Circulation','Insight']],
 ["Wayfarer's Dawn","Wayfarer's Rest Inn",'Common Room',[],['Qi Circulation','Survival','Insight']],
 ['White Jade Initiate','White Jade Academy','Lecture Hall',[],['Qi Circulation','Meditation','Insight']]
];
/** @type {StartRow[]} */
const mortalRows=[
 ['A Field to Tend','Spirit Grain Farm','farmhouse',[],['Survival','Insight','Persuasion']],
 ['A Place by the Stove','Spice Quarter','Noodle Row',[],['Persuasion','Survival','Insight']],
 ['A Room for the Week',"Wayfarer's Rest Inn",'Common Room',[],['Survival','Persuasion','Insight']],
 ['Letters for a Living','The Inkwell','Shop Floor',[],['Insight','Persuasion','Meditation']],
 ["The Smith's Spare Hands",'Black Anvil Roadhouse','Forge Floor',[],['Survival','Meditation','Insight']],
 ['Turned Away at the Gate','White Jade Academy','Lecture Hall',[],['Survival','Insight','Persuasion']]
];
/** @param {StartRow} row @param {'Qi Condensation'|'Uncultivated'} realmId @returns {CharacterStart} */
function makeStart([name,locationId,areaId,suggestedTraits,suggestedSkills],realmId){
 return Object.freeze({name,locationId,areaId,realmId,
  requiredTraits:realmId==='Uncultivated'?mortal:qi,
  suggestedTraits:Object.freeze([...suggestedTraits]),suggestedSkills:Object.freeze([...suggestedSkills]),
  get description(){
   const source=Object.hasOwn(REGISTRY.storyStarts,name)?REGISTRY.storyStarts[name]:null;
   if(!source)throw Error('CHARACTER_START_MAPPING_DRIFT');
   return source.description;
  }});
}
/** @type {Readonly<Record<string,CharacterStart>>} */
export const CHARACTER_STARTS=Object.freeze(Object.fromEntries([
 ...qiRows.map(row=>makeStart(row,'Qi Condensation')),...mortalRows.map(row=>makeStart(row,'Uncultivated'))
].sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0).map(start=>[start.name,start])));

/** New callers receive their own list; each entry and nested choice list is immutable. */
export function listCharacterStarts(){return Object.values(CHARACTER_STARTS);}
/** @param {unknown} name @returns {CharacterStart|null} */
export function getCharacterStart(name){return typeof name==='string'&&Object.hasOwn(CHARACTER_STARTS,name)?CHARACTER_STARTS[name]:null;}

/** Lightweight public projection drift check, callable by release tests.
 * Raw source geography and description conflicts are audited separately; this
 * function never loads private world data or reparses prose into mechanics.
 */
export function verifyCharacterStarts(){
 /** @type {Record<string,Record<string,string[]>>} */const areas=AREA_PATHS;
 for(const start of listCharacterStarts()){
  const source=REGISTRY.storyStarts[start.name];
  if(!source||source.locations.length!==1||source.locations[0]!==start.locationId||source.locationAreas.length!==1||source.locationAreas[0]!==start.areaId||
   !Object.hasOwn(areas,start.locationId)||!Object.hasOwn(areas[start.locationId],start.areaId)||
   start.requiredTraits.some(name=>!Object.hasOwn(REGISTRY.traits,name))||start.suggestedTraits.some(name=>!Object.hasOwn(REGISTRY.traits,name))||
   start.suggestedSkills.length>3||start.suggestedSkills.some(name=>!Object.hasOwn(REGISTRY.skills,name)))throw Error('CHARACTER_START_MAPPING_DRIFT');
 }
 return {total:Object.keys(CHARACTER_STARTS).length,qi:qiRows.length,uncultivated:mortalRows.length};
}
