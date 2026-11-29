/** Narrow structural state projections for public events, quests and local jobs. */
/** @typedef {import('../core/event-contracts.js').ActorState} ActorState */
/** @typedef {import('./npc-autonomy.js').NPCMemory} NPCMemory */
/** @typedef {{actorId:string,origin:string,kind?:string,payload:Record<string,unknown>,gmSchema?:2|3|4}} WorldCommand */
/** @typedef {{count:number,lastTick:number}} AmbientRow */
/** @typedef {{version:number,enabledAt:number,fired:Record<string,AmbientRow>}} AmbientLedger */
/** @typedef {{logicalTick:number,worldLife?:{enabledAt:number},ambientEvents?:AmbientLedger}} AmbientState */
/** @typedef {{version:number,acceptedRevision:number,acceptedTick:number,firstAttemptRevision:number|null,firstAttemptTick:number|null,completedRevision:number|null,completedTick:number|null}} QuestLedger */
/** @typedef {{revision:number,logicalTick:number,rulesetId:string,actors:Record<string,ActorState>,sourceSystems?:{storyStart:string,tracked:Record<string,{trackedAt:number}>},canonicalQuest?:QuestLedger,narrativeAdjudication?:NarrativeLedger}} QuestState */
/** @typedef {{revision:number,tick:number}} QuestGate */
/** @typedef {{revision:number,tick:number,note:string}} NarrativeRow */
/** @typedef {{version:number,records:Record<string,NarrativeRow>}} NarrativeLedger */
/** @typedef {{revision:number,id:string,attest:boolean}} NarrativeGate */
/** @typedef {{label:string,issuer:string,recipient:string,mode:string,ticks:number,qi:number,reward:number,cooldown:number}} JobDefinition */
/** @typedef {{id:string,acceptedAt:number,fulfilledAt:number|null}} ActiveJob */
/** @typedef {{version:number,active:ActiveJob|null,paid:Record<string,{count:number,lastPaidAt:number}>,earned:number}} JobLedger */
/** @typedef {{revision:number,logicalTick:number,rulesetId:string,seed:string,worldMapHash?:string,worldLife?:{enabledAt:number},actors:Record<string,ActorState>,wallets:Record<string,Record<string,number>>,npcMemory?:NPCMemory,worldContracts?:JobLedger}} JobState */
/** @typedef {{id:string,def:Readonly<JobDefinition>,tick:number}} JobGate */
/** @param {unknown} x @returns {x is Record<string,unknown>} */
export const plainRecord=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
/** @param {unknown} x @param {readonly string[]} keys */
export const exactKeys=(x,keys)=>plainRecord(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
/** @param {unknown} x @param {number} [min] @param {number} [max] @returns {x is number} */
export const integer=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
