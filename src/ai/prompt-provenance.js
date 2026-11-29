// @ts-check
/**
 * Prompt ownership is a local capability, never a substring of model-visible
 * text. A player, character card, lore entry or third-party system prompt can
 * quote Jianghu delimiters without pretending to be our injected message.
 *
 * WeakSet branding survives repeat interceptor calls on the same working
 * message array without adding non-standard fields to the API payload.
 * Deliberately do NOT guess ownership of cloned messages: dropping foreign
 * messages by textual similarity would let hostile users erase system prompts.
 */
/** @type {WeakSet<object>} */
const owned = new WeakSet();

/** @param {unknown} message */
export function isOwnedNarratorContext(message){
  // Ownership belongs to the original object, even if a host mutates role.
  // A role value or a copied marker is never an ownership credential.
  return message!==null && typeof message==='object' && owned.has(message);
}

/** @param {unknown} content */
export function makeOwnedNarratorContext(content){
  if(typeof content!=='string'||!content.trim())throw new Error('NARRATOR_CONTEXT_EMPTY');
  const message={role:'system',content};
  owned.add(message);
  return message;
}

/** Modify only the ephemeral generation array, never persistent host chat.
 * @param {unknown} chat */
export function discardOwnedNarratorContext(chat){
  if(!Array.isArray(chat))throw new TypeError('PROMPT_MESSAGES_NOT_ARRAY');
  let removed=0;
  for(let i=chat.length-1;i>=0;i--){
    if(isOwnedNarratorContext(chat[i])){chat.splice(i,1);removed++;}
  }
  return removed;
}

/** @param {unknown[]} chat @param {unknown} content @param {{prepend?:boolean}} [options] */
export function injectOwnedNarratorContext(chat,content,{prepend=true}={}){
  discardOwnedNarratorContext(chat);
  if(typeof content!=='string'||!content.trim())return false;
  const message=makeOwnedNarratorContext(content);
  if(prepend)chat.unshift(message);else chat.push(message);
  return true;
}
