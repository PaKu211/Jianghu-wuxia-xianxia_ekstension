/** M7.2: limited deterministic practice. Source constants are pinned by acceptance tests.
 * Session duration and pilot eligibility are local Jianghu rules, not an upstream formula.
 */
export const TRAINING_SETTINGS=Object.freeze({xpPerSession:50,initialRequirement:60,extraPerLevel:25,maxLevel:100,sessionTicks:8});
import {isRecord,isRevision} from '../core/storage-contracts.js';
import {REGISTRY} from './data/public-registry.js';
export const TRAINABLE_SKILLS=Object.freeze(['Qi Circulation','Meditation','Insight','Medical Art']);
// Conservative theoretical drills; no crafting, spells, travel or Luck.
export const EXTENDED_SKILLS=Object.freeze(['Axe Art','Bow Art','Whip Art','Saber Art','Spear Art','Staff Art','Sword Art','Dagger Art','Hammer Art','Shield Art','Chain Fighting','Fist Technique','Body Tempering','Movement Art','Stealth','Survival','Appraisal','Herbalism','Diplomacy','Persuasion','Cartography','Blacksmithing','Alchemy','Talisman Craft'].filter(n=>Object.hasOwn(REGISTRY.skills,n)));
// M9.7: explicit theoretical practice subset; no implied crafting, elemental affinity or social outcome.
export const GENERALIZED_SKILLS=Object.freeze(['Commerce', 'Bureaucracy', 'Architecture', 'Culinary Art', 'Imperial Law', 'Painting Art', 'Rune Carving', 'Investigation', 'Spirit Brewing', 'Spirit Cooking', 'Spirit Farming', 'Spirit Fishing', 'Terrain Reading', 'Artifact Crafting', 'Formation Tactics', 'Siege Engineering', 'Spirit Architecture', 'Calligraphy Art', 'Storytelling Art', 'Dance Art', 'Music Art', 'Fire Qi Cultivation', 'Ice Qi Cultivation', 'Wind Qi Cultivation', 'Wood Qi Cultivation', 'Earth Qi Cultivation', 'Light Qi Cultivation', 'Metal Qi Cultivation', 'Water Qi Cultivation', 'Lightning Qi Cultivation']);
if(GENERALIZED_SKILLS.some(n=>!Object.hasOwn(REGISTRY.skills,n)||TRAINABLE_SKILLS.includes(n)||EXTENDED_SKILLS.includes(n)))throw Error('GENERALIZED_SKILL_MAPPING_DRIFT');
/** @param {unknown} name */
export function canPractice(name,extended=false){return typeof name==='string'&&(TRAINABLE_SKILLS.includes(name)||(extended&&(EXTENDED_SKILLS.includes(name)||GENERALIZED_SKILLS.includes(name))));}
const {xpPerSession,initialRequirement,extraPerLevel,maxLevel,sessionTicks}=TRAINING_SETTINGS;
/** @param {number} level */
export function cumulativeSkillXP(level){
 if(!Number.isSafeInteger(level)||level<0||level>maxLevel)throw Error('SOURCE_SKILL_LEVEL_INVALID');
 return level*initialRequirement+extraPerLevel*level*(level-1)/2;
}
export const MAX_TRAINING_SESSIONS=Math.ceil(cumulativeSkillXP(maxLevel)/xpPerSession);
export function skillProgress(sessions=0){
 if(!Number.isSafeInteger(sessions)||sessions<0||sessions>MAX_TRAINING_SESSIONS)throw Error('SOURCE_TRAINING_INVALID');
 const xp=Math.min(sessions*xpPerSession,cumulativeSkillXP(maxLevel));
 let lo=0,hi=maxLevel;
 while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(cumulativeSkillXP(mid)<=xp)lo=mid;else hi=mid-1;}
 return {level:lo,totalXP:xp,progressXP:xp-cumulativeSkillXP(lo),nextXP:lo===maxLevel?null:initialRequirement+extraPerLevel*lo};
}
/** Validate derived state without storing redundant, independently editable level/XP values. */
/** @param {unknown} x @param {number} tick @param {string[]} acquiredSkills */
export function assertTrainingLedger(x,tick,acquiredSkills=[]){
 if(!isRecord(x)||!Array.isArray(x.selectedSkills))throw Error('SOURCE_STATE_INVALID');
 const ledger=x.training;
 if(!isRecord(ledger)||Object.keys(ledger).length===0||Object.keys(ledger).length>TRAINABLE_SKILLS.length+(x.format==='jianghu-main-source-v4'?EXTENDED_SKILLS.length+GENERALIZED_SKILLS.length:0))throw Error('SOURCE_STATE_INVALID');
 let sessions=0;const ends=[];
 for(const [name,row] of Object.entries(ledger)){
  if(!canPractice(name,x.format==='jianghu-main-source-v4')||(!x.selectedSkills.includes(name)&&!acquiredSkills.includes(name))||!isRecord(row)||Object.keys(row).length!==2||!Object.hasOwn(row,'sessions')||!Object.hasOwn(row,'lastTick')||!isRevision(row.sessions)||row.sessions<1||row.sessions>MAX_TRAINING_SESSIONS||!isRevision(row.lastTick)||row.lastTick<row.sessions*sessionTicks||row.lastTick>tick)throw Error('SOURCE_STATE_INVALID');
  sessions+=row.sessions;ends.push({sessions:row.sessions,lastTick:row.lastTick});
 }
 if(sessions*sessionTicks>tick)throw Error('SOURCE_STATE_INVALID');
 let required=0,previous=0;
 for(const row of ends.sort((a,b)=>a.lastTick-b.lastTick)){
  required+=row.sessions*sessionTicks;
  if(row.lastTick<required||row.lastTick-previous<sessionTicks)throw Error('SOURCE_STATE_INVALID');
  previous=row.lastTick;
 }
}
