/** Read-only campaign projection used by the GM proposal layer. */
/** @typedef {import('../world/context-contracts.js').PresentationState & import('../source-systems/production-contracts.js').ProductionState & import('../world/transit-contracts.js').TravelState} GMState */
/** @typedef {Record<string,string|number>} GMLiteralPayload */
/** @typedef {{[K in import('./reviewed-actions-v4.js').CreatorActionKind]:{version:4,kind:K,payload:(K extends keyof import('../creator/creator-tools.js').CreatorPayloads ? import('../creator/creator-tools.js').CreatorPayloads[K] : K extends 'CREATOR_NPC_PROFILE' ? import('../world/npc-roster.js').ProfilePayload : K extends 'CREATOR_NPC_VITALS' ? {npcId:string,hp:number,qi:number} : K extends 'CREATOR_QUEST_DEFINE' ? import('../creator/quest-studio.js').QuestDefinition : K extends 'CREATOR_DEFINE_NPC' ? import('../creator/world-studio.js').NPCDefinition : K extends 'CREATOR_DEFINE_ABILITY' ? import('../creator/world-studio.js').TechniqueDefinition : never),explanation?:string}}[import('./reviewed-actions-v4.js').CreatorActionKind]} GMCreatorProposal */
/** @typedef {{version?:2|3,kind:string,payload:GMLiteralPayload,explanation?:string}|GMCreatorProposal} GMProposal */
/** @typedef {import('../core/event-contracts.js').GameCommand} GameCommand */
/** @typedef {{summary:string,dice:import('../core/event-contracts.js').RollReceipt|null,revision:number,expectedNextHash:string,changes:import('../core/event-contracts.js').StatePatch[]}} GMReview */
/** @typedef {{ok:false,code:string,stateHash:string,command:GameCommand,sourceRef:string}|{ok:true,code:'GM_REVIEW_REQUIRED',stateHash:string,command:GameCommand,sourceRef:string,review:GMReview}} GMStage */
/** @typedef {{state:GMState,playerText:string,model?:(prompt:string,options:{signal?:AbortSignal})=>Promise<unknown>,signal?:AbortSignal,preferLocal?:boolean,strategy?:'legacy'|'adaptive'|'wide',scope?:'gameplay'|'creator'}} GMRequest */
/** @typedef {{read:(branchId:string)=>Promise<{state:GMState}|null>,dispatch:(command:GameCommand)=>Promise<{ok:boolean,code:string,stateHash?:string}>}} GMRepository */
export class GMProposalError extends Error {
  /** @param {string} code */
  constructor(code){super(code);this.code=code;}
}
/** @param {unknown} condition @param {string} code @returns {asserts condition} */
export function requireGM(condition,code){if(!condition)throw new GMProposalError(code);}
/** @param {unknown} o @returns {o is Record<string,unknown>} */
export const isObj=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
