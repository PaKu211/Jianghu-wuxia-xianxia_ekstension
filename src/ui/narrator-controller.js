import {composeNarratorContext,shouldRetrieveLore,shouldRecallMemories} from '../world/context.js';
/** @typedef {import('../world/context-contracts.js').ContextProfile} Profile */
/** @typedef {import('../world/context-contracts.js').PresentationState} State */
/** @typedef {import('../world/context-contracts.js').PresentationEvent} Event */
/** @typedef {import('../world/context-contracts.js').MemoryRow} MemoryRow */
/** @typedef {{enabled:boolean,lore:boolean,ambient:boolean,budget:number,profile:Profile,narrative?:import('../world/narrative-preferences.js').NarrativePreferences}} NarratorPreferences */
/** @returns {Readonly<NarratorPreferences>} */
export function defaultNarratorPreferences(){return Object.freeze({enabled:false,lore:false,ambient:false,budget:180,profile:'ultra'});}
/** @param {unknown} value @returns {value is Profile} */
export const isContextProfile=value=>value==='ultra'||value==='lean'||value==='balanced';
/** @param {Profile} profile */
export const defaultContextBudget=profile=>profile==='ultra'?180:profile==='lean'?240:360;
/** @param {unknown} value @returns {number|null} */
export function selectedContextBudget(value){if(typeof value!=='string'||!['120','180','240','360','600'].includes(value))return null;return Number(value);}
/** @param {readonly unknown[]} chat */
export function latestNarratorQuery(chat){for(let i=chat.length-1;i>=0;i--){const m=chat[i];if(!m||typeof m!=='object')continue;const message=/** @type {import('../ai/host-turn.js').HostMessage} */(m);if(message.role==='user'||message.is_user)return typeof message.content==='string'?message.content:typeof message.mes==='string'?message.mes:'';}return '';}
/** Assemble read-only context against immutable preferences. Never publish or write state here.
 * @param {{state:State,event?:Event|null,query:string,preferences:Readonly<NarratorPreferences>,isCurrent:()=>boolean|Promise<boolean>,loadIndex:()=>Promise<unknown>,recall?:(query:string)=>Promise<readonly MemoryRow[]>,onLoreError?:(error:unknown)=>void}} task */
export async function assembleNarratorPrompt(task){
 const {state,event,query,isCurrent,loadIndex,recall,onLoreError}=task;
 const preferences={...task.preferences,...(task.preferences.narrative?{narrative:{...task.preferences.narrative}}:{})};
 if(!await isCurrent())return null;
 let index=null;
 if(preferences.lore&&shouldRetrieveLore(state,{query,lastEvent:event,profile:preferences.profile})){
   try{index=await loadIndex();}catch(e){if(await isCurrent())onLoreError?.(e);}
 }
 if(!await isCurrent())return null;
 /** @type {readonly MemoryRow[]} */ let memories=[];
 if(preferences.ambient&&recall&&shouldRecallMemories(query,{profile:preferences.profile})){
   try{memories=await recall(query);}catch{return null;}
 }
 if(!await isCurrent())return null;
 return composeNarratorContext(state,{index,query,lastEvent:event,memories,budgetTokens:preferences.budget,includeAmbient:preferences.ambient,profile:preferences.profile,narrative:preferences.narrative});
}
