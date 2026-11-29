/** A genesis realm is an origin fact, not a history of breakthroughs. These
 * anchors admit subsequent genuine actions without inventing past attempts. */
import {REALMS} from '../core/realms.js';
import {SOURCE_SHA256} from './data/public-registry.js';
import {exactKeys as exact,boundedInteger as int} from './gameplay-contracts.js';
import {sourceOriginV2Valid} from './extended-starts.js';
import {effectiveTraining,effectiveSkillNames} from './skill-access.js';
import {skillProgress} from './training.js';

export const MORTAL_CULTIVATION_FORMAT_V2='jianghu-mortal-cultivation-v2';
export const MORTAL_ORIGIN_POLICY='jianghu-origin-cultivation-v1';
/** @typedef {{format:string,policy:string,sourceHash:string,originStory:string,originRealm:string,startStep:number,step:number,startTick:number,lastAdvanceTick:number}} MortalOriginLedger */
/** @typedef {{logicalTick:number,rulesetId:string,actors:Record<string,import('../core/event-contracts.js').ActorState>,sourceSystems?:import('./canonical-contracts.js').SourceLedger,sourceCultivation?:import('./gameplay-contracts.js').CultivationLedger|MortalOriginLedger,higherCultivation?:import('./higher-cultivation.js').HigherCultivationLedger,skillLearning?:import('./skill-access.js').SkillLearningLedger,skillCurriculum?:import('./skill-curriculum.js').CurriculumLedger}} OriginCultivationState */
/** @param {string} realm */
export function mortalOriginStartStep(realm){const i=REALMS.slice(2,7).indexOf(realm);return i<0?null:i*4;}
/** @param {OriginCultivationState} state */
export function assertMortalOriginCultivation(state){
 const raw=state.sourceCultivation;if(raw?.format!==MORTAL_CULTIVATION_FORMAT_V2)return;
 const c=/** @type {MortalOriginLedger} */(raw),o=state.sourceSystems?.originV2;
 if(!sourceOriginV2Valid(state.sourceSystems)||!o||state.rulesetId!=='murim-starter'||!exact(c,['format','policy','sourceHash','originStory','originRealm','startStep','step','startTick','lastAdvanceTick'])||c.policy!==MORTAL_ORIGIN_POLICY||c.sourceHash!==SOURCE_SHA256||c.originStory!==o.storyStart||c.originRealm!==o.realmId||c.startStep!==mortalOriginStartStep(o.realmId)||!int(c.startStep,0,16)||!int(c.step,c.startStep,19)||c.startTick!==0||!int(c.lastAdvanceTick,c.step-c.startStep,state.logicalTick)||(c.step===c.startStep&&c.lastAdvanceTick!==0))throw Error('CULTIVATION_ORIGIN_V2_INVALID');
 const h=state.higherCultivation,expected=c.step===19&&h&&int(h.step,1,24)?REALMS[7+Math.floor((h.step-1)/4)]:REALMS[2+Math.floor(c.step/4)];
 if(state.actors.pc_001?.realmId!==expected)throw Error('CULTIVATION_ORIGIN_V2_INVALID');
 if(c.step>c.startStep&&(!effectiveSkillNames(state).includes('Qi Circulation')||skillProgress(effectiveTraining(state)['Qi Circulation']?.sessions??0).level<2+c.step-1))throw Error('CULTIVATION_ORIGIN_V2_INVALID');
}
/** @param {OriginCultivationState} state */
export function mortalOriginCultivationValid(state){if(state.sourceCultivation?.format!==MORTAL_CULTIVATION_FORMAT_V2)return false;try{assertMortalOriginCultivation(state);return true;}catch{return false;}}
/** @param {import('./extended-starts.js').SourceOriginV2} origin @returns {MortalOriginLedger|null} */
export function createMortalOriginAnchor(origin){
 const startStep=mortalOriginStartStep(origin.realmId);if(startStep===null)return null;
 return {format:MORTAL_CULTIVATION_FORMAT_V2,policy:MORTAL_ORIGIN_POLICY,sourceHash:SOURCE_SHA256,originStory:origin.storyStart,originRealm:origin.realmId,startStep,step:startStep,startTick:0,lastAdvanceTick:0};
}
