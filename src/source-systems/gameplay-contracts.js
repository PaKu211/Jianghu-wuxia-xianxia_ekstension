/** Structural contracts for the combat/cultivation boundaries. No runtime state schema change. */
/** @typedef {import('../core/event-contracts.js').ActorState} ActorState */
/** @typedef {import('../core/event-contracts.js').InventoryState} InventoryState */
/** @typedef {{format:string,sourceHash:string}} PowerState */
/** @typedef {{format:string,sourceHash:string,step:number,startTick:number,lastAdvanceTick:number}} LegacyCultivationLedger */
/** @typedef {LegacyCultivationLedger|import('./origin-cultivation.js').MortalOriginLedger} CultivationLedger */
/** @typedef {{format:string,training?:Record<string,{sessions:number}>,selectedSkills:string[]}} TrainingProfile */
/** @typedef {{rulesetId:string,actors:Record<string,ActorState>,sourcePower?:PowerState,sourceSystems?:TrainingProfile,sourceCombat?:{bind?:unknown},skillCurriculum?:import('./skill-curriculum.js').CurriculumLedger,rpgProgression?:{format:string},abilityEffects?:{format:string}}} CombatPowerState */
/** @typedef {{logicalTick:number,rulesetId:string,actors:Record<string,ActorState>,inventories:Record<string,InventoryState>,sourceCultivation?:CultivationLedger,higherCultivation?:import('./higher-cultivation.js').HigherCultivationLedger,sourceSystems?:import('./canonical-contracts.js').SourceLedger,skillLearning?:import('./skill-access.js').SkillLearningLedger,skillCurriculum?:import('./skill-curriculum.js').CurriculumLedger}} CultivationState */
/** @typedef {{actorId:string,origin:string,kind:string,payload:Record<string,unknown>,gmSchema?:2|3|4}} ActionCommand */
/** @typedef {{gap:number,hit:number,damage:number,masteryLevel:number}} PowerModifiers */
/** @typedef {{major:boolean,requiredSkill?:number}} CultivationGate */
/** @param {unknown} x @param {readonly string[]} keys */
export function exactKeys(x,keys){return x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));}
/** @param {unknown} n @param {number} min @param {number} max @returns {n is number} */
export function boundedInteger(n,min,max){return typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max;}
/** @typedef {'burn'|'frost'} StatusSlot */
/** @typedef {{kind:'typed-strike',target:'enemy',damageType:'fire'|'ice',bonus:number,meridian:number,status:StatusSlot,duration:number,amount:number,field:'hp'|'meridianIntegrity',masterySkill:string}} TypedEffect */
/** @typedef {{ability:string,targetId:string,castTick:number,expiresAt:number}} StatusRow */
/** @typedef {{format:string,burn:StatusRow|null,frost:StatusRow|null}} StatusLedger */
/** @typedef {CombatPowerState & {logicalTick:number,sourceSystems?:TrainingProfile & {learnedAbilities:string[],lastUsed:Record<string,number>},sourceStatuses?:StatusLedger}} StatusState */
/** @typedef {{field:'hp'|'qi',cap:'maxHp'|'maxQi',amount:number}} ConsumableEffect */
/** @typedef {{logicalTick:number,actors:Record<string,ActorState>,sourceSystems?:{inventory:Record<string,number>},sourceConsumables?:{format:string,used:Record<string,number>}}} ConsumableState */
/** @typedef {{effect:ConsumableEffect,restored:number,tick:number}} ConsumableGate */
