/** E3: acquired access is separate from immutable character creation choices.
 * No starting-item, trait or currency grant is derived from learned skills. */
/** @typedef {{learnedTick:number,learnedRevision:number,method:'paid-study'|'first-lesson'}} SkillLearningRow */
/** @typedef {{format:string,policy:string,sourceHash:string,lessons:Record<string,SkillLearningRow>,spent:number}} SkillLearningLedger */
/** @typedef {{sourceSystems?:{selectedSkills:string[],training?:Record<string,{sessions:number}>},skillLearning?:SkillLearningLedger,skillCurriculum?:{lessons:Record<string,{revision:number,tick:number}>,training:Record<string,{sessions:number,lastTick:number}>}}} SkillAccessState */
/** @param {SkillAccessState} state @returns {string[]} */
export function effectiveSkillNames(state){
 const initial=state.sourceSystems?.selectedSkills??[];
 return [...initial,...[...Object.keys(state.skillLearning?.lessons??{}),...Object.keys(state.skillCurriculum?.lessons??{})].sort().filter(name=>!initial.includes(name))];
}
/** Both versioned ledgers contribute earned skill levels; starting grants stay immutable.
 * @param {Pick<SkillAccessState,'sourceSystems'|'skillCurriculum'>} state */
export function effectiveTraining(state){return state.skillCurriculum?{...state.sourceSystems?.training,...state.skillCurriculum.training}:(state.sourceSystems?.training??{});}
