/** M7.3: derived character progression, opt-in; no independently editable XP or points.
 * Local formulas use SHA-pinned source constants; not a claim of upstream runtime parity.
 */
import {skillProgress} from './training.js';
import {REGISTRY} from './data/public-registry.js';
export const PROGRESSION_SETTINGS=Object.freeze({initialRequirement:400,extraPerLevel:200,maxLevel:200,abilityEvery:2,abilityGrant:1,attributeEvery:3,attributeGrant:2,maxAttribute:100,traitEvery:10,traitGrant:1,baseSkillUpgradeXP:75,characterXPPerSkillLevel:5});
const p=PROGRESSION_SETTINGS;
/** @param {unknown} n @returns {n is number} */
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max;
/** @typedef {{training?:Record<string,{sessions:number}>,learnedAbilities:string[],progression?:{attributeIncreases:Record<string,number>}}} ProgressionState */
/** @typedef {{learnedAbilities:string[],skills:Record<string,number>,attributes:Record<string,number>,traits:string[],characterLevel:number,enabledResources?:string[]}} LearningProfile */
/** @param {number} level */
export function characterThreshold(level){
 if(!int(level,1,p.maxLevel))throw Error('SOURCE_CHARACTER_LEVEL_INVALID');
 const n=level-1;return p.initialRequirement*n+p.extraPerLevel*n*(n-1)/2;
}
/** @param {number} skillLevel */
export function earnedCharacterXP(skillLevel){
 if(!int(skillLevel,0,100))throw Error('SOURCE_SKILL_LEVEL_INVALID');
 return p.baseSkillUpgradeXP*skillLevel+p.characterXPPerSkillLevel*skillLevel*(skillLevel+1)/2;
}
/** @param {ProgressionState} x @param {string[]} initialAbilities */
export function characterProgress(x,initialAbilities=[]){
 const xp=Math.min(characterThreshold(p.maxLevel),Object.values(x.training||{}).reduce((sum,row)=>sum+earnedCharacterXP(skillProgress(row.sessions).level),0));
 let lo=1,hi=p.maxLevel;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(characterThreshold(mid)<=xp)lo=mid;else hi=mid-1;}
 const level=lo,abilityEarned=Math.floor(level/p.abilityEvery)*p.abilityGrant,attributeEarned=Math.floor(level/p.attributeEvery)*p.attributeGrant;
 const abilitySpent=x.learnedAbilities.filter(n=>!initialAbilities.includes(n)).length;
 const attributeSpent=Object.values(x.progression?.attributeIncreases||{}).reduce((n,v)=>n+v,0);
 return {level,totalXP:xp,progressXP:xp-characterThreshold(level),nextXP:level===p.maxLevel?null:characterThreshold(level+1)-characterThreshold(level),abilityEarned,abilitySpent,abilityAvailable:abilityEarned-abilitySpent,attributeEarned,attributeSpent,attributeAvailable:attributeEarned-attributeSpent,traitPicksPending:Math.floor(level/p.traitEvery)*p.traitGrant};
}
/** Learning uses permanent prerequisites (no temporary equipment bonuses), no Qi consumption.
 * Only Qi/no-resource techniques are admitted until other canonical resources are mapped.
 */
/** @param {LearningProfile} profile @param {unknown} name */
export function checkAbilityLearning(profile,name){
 if(typeof name!=='string'||!Object.hasOwn(REGISTRY.abilities,name))return {ok:false,code:'UNKNOWN_ABILITY'};
 if(profile.learnedAbilities.includes(name))return {ok:false,code:'ABILITY_ALREADY_LEARNED'};
 for(const r of REGISTRY.abilities[name].requirements){
  if(!int(r.amount))return {ok:false,code:'INVALID_REQUIREMENT'};
  if(r.type==='resource'){if(r.variable!=='Qi'&&!(typeof r.variable==='string'&&profile.enabledResources?.includes(r.variable)&&['Vitality','Willpower'].includes(r.variable)))return {ok:false,code:'SOURCE_UNMAPPED_RESOURCE'};continue;}
  const key=r.variable;
  const current=r.type==='characterLevel'?profile.characterLevel:typeof key!=='string'?undefined:r.type==='skill'?profile.skills[key]:r.type==='attribute'?profile.attributes[key]:r.type==='trait'?(profile.traits.includes(key)?1:0):undefined;
  if(!int(current)||current<r.amount)return {ok:false,code:'ABILITY_REQUIREMENT_UNMET'};
 }
 return {ok:true,code:'ABILITY_LEARNABLE'};
}
