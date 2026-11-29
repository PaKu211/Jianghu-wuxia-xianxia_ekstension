import {playerAction} from '../ai/reviewed-actions.js';
/** Opt-in mortal cultivation after legacy Foundation breakthrough. Names are source-backed;
 * numbers are Jianghu balancing. No ascension, realm travel, or automatic stat scaling. */
import {REALMS} from '../core/realms.js';
import {safeAdd} from '../core/crypto.js';
import {higherCultivationStage} from './higher-cultivation.js';
import {MORTAL_CULTIVATION_FORMAT_V2,assertMortalOriginCultivation} from './origin-cultivation.js';
import {SOURCE_SHA256} from './data/public-registry.js';
import {skillProgress} from './training.js';
import {effectiveSkillNames} from './skill-access.js';
import {exactKeys as exact,boundedInteger as int} from './gameplay-contracts.js';
/** @typedef {import('./gameplay-contracts.js').CultivationState} CultivationState */
/** @typedef {import('./gameplay-contracts.js').ActionCommand} ActionCommand */
/** @typedef {import('./gameplay-contracts.js').CultivationGate} CultivationGate */
export const CULTIVATION_FORMAT='jianghu-mortal-cultivation-v1';
export const MORTAL_STAGES=Object.freeze(REALMS.slice(2,7));
export const SUBSTAGES=Object.freeze(['Early','Mid','Late','Peak']);
export const CULTIVATION_POLICY=Object.freeze({minQi:80,minProgress:100,minMeridian:70,minorCost:40,majorCost:60,successMin:11,failHpLoss:15,failMeridianLoss:10,pill:'spirit_pill'});
/** @param {number} step */
const skillRequired=step=>2+step;
const MAX_STEP=MORTAL_STAGES.length*SUBSTAGES.length-1;
/** @param {Pick<CultivationState,"sourceCultivation">} state */
export function cultivationStage(state){const c=state.sourceCultivation;if(!c||!int(c.step,0,MAX_STEP))return null;return {realm:MORTAL_STAGES[Math.floor(c.step/4)],substage:SUBSTAGES[c.step%4],step:c.step,complete:c.step===MAX_STEP};}
/** @param {Pick<CultivationState,"sourceCultivation"|"higherCultivation"|"actors">} state */
export function cultivationLabel(state){const c=higherCultivationStage(state)??cultivationStage(state);return c?`${c.realm} (${c.substage})`:state.actors?.pc_001?.realmId;}
/** @param {Pick<CultivationState,"sourceCultivation"|"sourceSystems">} state */
export function cultivationRequirements(state){
 const stage=cultivationStage(state);if(!stage||stage.complete)return null;
 const next=stage.step+1,major=stage.step%4===3,r=CULTIVATION_POLICY;
 return {next:`${MORTAL_STAGES[Math.floor(next/4)]} (${SUBSTAGES[next%4]})`,major,skill:skillRequired(stage.step),earnedSkill:skillProgress(state.sourceSystems?.training?.['Qi Circulation']?.sessions??0).level,qi:r.minQi,meridian:r.minMeridian,progress:r.minProgress,cost:major?r.majorCost:r.minorCost,pill:major?r.pill:null};
}
/** @param {CultivationState} state */
export function assertCultivationState(state){const c=state.sourceCultivation;if(c===undefined)return;
 if(c.format===MORTAL_CULTIVATION_FORMAT_V2){assertMortalOriginCultivation(state);return;}
 if(!exact(c,['format','sourceHash','step','startTick','lastAdvanceTick'])||c.format!==CULTIVATION_FORMAT||c.sourceHash!==SOURCE_SHA256||state.rulesetId!=='murim-starter'||state.sourceSystems?.format!=='jianghu-main-source-v4'||!int(c.step,0,MAX_STEP)||!int(c.startTick,0,state.logicalTick)||!int(c.lastAdvanceTick,c.startTick,state.logicalTick)||c.lastAdvanceTick-c.startTick<c.step||(c.step===0&&c.lastAdvanceTick!==c.startTick)||(state.higherCultivation?(c.step!==MAX_STEP||state.actors.pc_001?.realmId!==higherCultivationStage(state)?.realm):state.actors.pc_001?.realmId!==cultivationStage(state)?.realm)||!effectiveSkillNames(state).includes('Qi Circulation')||(c.step>0&&skillProgress(state.sourceSystems.training?.['Qi Circulation']?.sessions??0).level<skillRequired(c.step-1)))throw Error('CULTIVATION_STATE_INVALID');
}
/** @param {CultivationState} state @param {ActionCommand} command @returns {CultivationGate} */
export function previewCultivation(state,command){
 if(!playerAction(command)||command.actorId!=='pc_001')throw Error('CULTIVATION_REQUIRES_PLAYER_ACTION');
 if(!exact(command.payload,[]))throw Error('CULTIVATION_PAYLOAD_INVALID');
 if(state.rulesetId!=='murim-starter'||state.sourceSystems?.format!=='jianghu-main-source-v4')throw Error('CULTIVATION_PROFILE_REQUIRED');
 const p=state.actors.pc_001,c=state.sourceCultivation,r=CULTIVATION_POLICY;
 if(!p.alive||p.hp===0)throw Error('ACTOR_INCAPACITATED');
 if(command.kind==='CULTIVATION_BEGIN'){
  if(!effectiveSkillNames(state).includes('Qi Circulation'))throw Error('CULTIVATION_SKILL_NOT_SELECTED');
  if(c||p.realmId!==MORTAL_STAGES[0])throw Error('CULTIVATION_BEGIN_REQUIRES_FOUNDATION');
  return {major:false};
 }
 if(!c)throw Error('CULTIVATION_NOT_ENABLED');
 if(c.step===MAX_STEP)throw Error('CULTIVATION_MORTAL_CAP');
 const major=c.step%4===3,requiredSkill=skillRequired(c.step);
 if(skillProgress(state.sourceSystems.training?.['Qi Circulation']?.sessions??0).level<requiredSkill)throw Error('CULTIVATION_PRACTICE_REQUIRED');
 if(p.qi<r.minQi||p.cultivationProgress<r.minProgress||p.meridianIntegrity<r.minMeridian)throw Error('CULTIVATION_PRECONDITION_FAILED');
 if(major&&(state.inventories.pc_001?.items?.[r.pill]??0)<1)throw Error('CULTIVATION_PILL_REQUIRED');
 safeAdd(state.logicalTick,1);return {major,requiredSkill};
}
/** @param {CultivationState} draft @param {ActionCommand} command @param {CultivationGate} gate @param {{face:number}|null} dice */
export function applyCultivation(draft,command,gate,dice){
 if(command.kind==='CULTIVATION_BEGIN'){draft.sourceCultivation={format:CULTIVATION_FORMAT,sourceHash:SOURCE_SHA256,step:0,startTick:draft.logicalTick,lastAdvanceTick:draft.logicalTick};return 'Enabled Foundation Establishment Early; no resource or power grant';}
 const p=draft.actors.pc_001,c=draft.sourceCultivation,r=CULTIVATION_POLICY;
 if(!c)throw Error('CULTIVATION_NOT_ENABLED');
 if(gate.major&&!dice)throw Error('CULTIVATION_ROLL_REQUIRED');
 draft.logicalTick=safeAdd(draft.logicalTick,1);p.qi-=gate.major?r.majorCost:r.minorCost;
 if(gate.major){const bag=draft.inventories.pc_001.items;bag[r.pill]-=1;if(!bag[r.pill])delete bag[r.pill];
  if(dice&&dice.face<r.successMin){p.hp=Math.max(0,p.hp-r.failHpLoss);p.alive=p.hp>0;p.meridianIntegrity=Math.max(0,p.meridianIntegrity-r.failMeridianLoss);return 'Major breakthrough failed; Qi and pill spent; HP and meridian injury';}}
 c.step++;c.lastAdvanceTick=draft.logicalTick;const stage=cultivationStage(draft);if(!stage)throw Error('CULTIVATION_STATE_INVALID');p.realmId=stage.realm;p.cultivationProgress=0;
 return `${gate.major?'Major breakthrough':'Substage refinement'} succeeded: ${cultivationLabel(draft)}`;
}
