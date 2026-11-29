import {composeNarratorContext} from '../world/context.js';
import {isOwnedNarratorContext,makeOwnedNarratorContext} from '../ai/prompt-provenance.js';
/** Compact v2 projection; no AI calls and no authority over campaign state. */
/** @param {import('../world/context-contracts.js').PresentationState|null|undefined} state */
export function stateBrief(state){return composeNarratorContext(state,{budgetTokens:360}).text;}
/**
 * Append context without mutating source messages. Deduplication applies ONLY
 * to prompts created by Jianghu itself, never to untrusted delimiter strings.
 */
/** @param {readonly unknown[]} messages @param {import('../world/context-contracts.js').PresentationState|null|undefined} state */
export function appendContext(messages,state){
  if(!Array.isArray(messages))throw new TypeError('PROMPT_MESSAGES_NOT_ARRAY');
  const base=messages.filter(m=>!isOwnedNarratorContext(m)).map(m=>m&&typeof m==='object'?{...m}:m);
  if(state){
    const text=stateBrief(state);
    if(text)base.push(makeOwnedNarratorContext(text));
  }
  return base;
}
