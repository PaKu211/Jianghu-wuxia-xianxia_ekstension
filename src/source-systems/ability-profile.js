import {rpgProfileAdjustment,rpgResourcePool} from './rpg-progression.js';
import {sourceOriginUnlocks} from './extended-starts.js';
import {REGISTRY} from './data/public-registry.js';
import {skillProgress} from './training.js';
import {characterProgress} from './progression.js';
import {effectiveSkillNames,effectiveTraining} from './skill-access.js';
import {previewCharacterStart,projectEquipmentBonuses} from './source-rules.js';
/** @typedef {{format:string,storyStart:string,selectedTraits:string[],selectedSkills:string[],inventory:Record<string,number>,equipped:Record<string,string>,learnedAbilities:string[],lastUsed:Record<string,number>,training?:Record<string,{sessions:number}>,attributeAllocation?:Record<string,number>|null,progression?:{attributeIncreases:Record<string,number>},originV2?:import('./extended-starts.js').SourceOriginV2}} SourceProfileState */
/** @typedef {{logicalTick:number,creatorTools?:import('../creator/items.js').CreatorLedger,actors:Record<string,import('../core/event-contracts.js').ActorState>,sourceSystems?:SourceProfileState,skillLearning?:import('./skill-access.js').SkillLearningLedger,skillCurriculum?:import('./skill-curriculum.js').CurriculumLedger,rpgProgression?:import('./rpg-contracts.js').RpgProgressionLedger}} ProfileState */
/** Shared prerequisite projection; old formats retain historical semantics.
 * @param {ProfileState} state @param {{permanent?:boolean}} options */
export function sourceAbilityProfile(state,{permanent=false}={}){
 const x=state.sourceSystems;if(!x)throw Error('SOURCE_NOT_ATTACHED');
 const plan=previewCharacterStart({storyStart:x.storyStart,traits:x.selectedTraits,skills:x.selectedSkills,unlockedTraits:sourceOriginUnlocks(x)});
 if(!plan.ok||!('attributes' in plan)||!plan.attributes||!plan.skills||!plan.abilities)throw Error('SOURCE_STATE_INVALID');
 const rpg=rpgProfileAdjustment(state);
 const a=state.actors.pc_001,upgraded=['jianghu-main-source-v2','jianghu-main-source-v3','jianghu-main-source-v4'].includes(x.format);
 const equipment=upgraded&&!permanent?projectEquipmentBonuses(x.inventory,x.equipped,state.creatorTools?.customItems).bonuses:null;
 /** @param {...number} values */
 const sum=(...values)=>{if(!state.creatorTools)return Math.max(0,values.reduce((a,b)=>a+b,0));let total=0n;for(const n of values){if(!Number.isSafeInteger(n))throw Error('CREATOR_NUMERIC_OVERFLOW');total+=BigInt(n);}if(total>BigInt(Number.MAX_SAFE_INTEGER)||total<BigInt(Number.MIN_SAFE_INTEGER))throw Error('CREATOR_NUMERIC_OVERFLOW');return Math.max(0,Number(total));};
 const attrs=Object.fromEntries(REGISTRY.settings.attributeNames.map(k=>[k,sum(upgraded&&x.attributeAllocation?x.attributeAllocation[k]:0,x.progression?.attributeIncreases[k]||0,plan.attributes[k]||0,equipment?.attribute[k]||0,rpg.attributes[k]||0)]));
 const training=effectiveTraining(state);
 const skills=Object.fromEntries(effectiveSkillNames(state).map(s=>[s,skillProgress(training[s]?.sessions||0).level]));
 for(const [k,v] of Object.entries(plan.skills))skills[k]=sum(skills[k]||0,v);
 for(const [k,v] of Object.entries(rpg.skills))skills[k]=sum(skills[k]||0,v);
 if(equipment)for(const [k,v] of Object.entries(equipment.skill))skills[k]=sum(skills[k]||0,v);
 return {logicalTick:state.logicalTick,...(state.creatorTools?{creatorEnabled:true}:{}),characterLevel:x.format==='jianghu-main-source-v4'?characterProgress({...x,training},plan.abilities).level:0,attributes:attrs,skills,resources:state.rpgProgression?rpgResourcePool(state):{Qi:a.qi},traits:state.rpgProgression?rpg.traits:x.selectedTraits,...(state.rpgProgression?{enabledResources:['Qi','Vitality','Willpower']}:{} ),learnedAbilities:x.learnedAbilities,lastUsed:x.lastUsed};
}
