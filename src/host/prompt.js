// @ts-check
// Host-native named prompt slot. Never insert provider-shaped messages into
// SillyTavern's ephemeral coreChat or touch persistent chat text.
export const PROMPT_KEY='jianghu.engine.v1.narrator';
const MODES=new Set(['normal','swipe','continue','regenerate']);
/** @param {unknown} type */
export function supportsNarration(type){return typeof type==='string'&&MODES.has(type); }
/** @typedef {{setExtensionPrompt?:(key:string,text:string,position:number,depth:number,scan:boolean,role:number,filter?:()=>boolean|Promise<boolean>)=>unknown}} PromptHostContext */
/** @param {PromptHostContext|null|undefined} ctx */
export function clearHostPrompt(ctx){
  if(typeof ctx?.setExtensionPrompt==='function'){for(const key of [PROMPT_KEY,'script_inject_'+PROMPT_KEY])ctx.setExtensionPrompt(key,'',1,0,false,0);}
}
/** @param {PromptHostContext|null|undefined} ctx @param {unknown} text @param {()=>boolean|Promise<boolean>} [filter] */
export function publishHostPrompt(ctx,text,filter,server=false){
  if(typeof ctx?.setExtensionPrompt!=='function'||typeof text!=='string'||!text.trim())return false;
  // IN_CHAT=1, depth=0, scan=false, SYSTEM=0 per ST public API.
  ctx.setExtensionPrompt(server?'script_inject_'+PROMPT_KEY:PROMPT_KEY,text,1,0,false,0,filter);return true;
}

// Server-owned turns serialize values directly without evaluating ST filters.
/** @param {unknown} type @param {unknown} options @param {unknown} dryRun @param {()=>unknown} readId */
export function serverTurnGuard(type,options,dryRun,readId){
  if(!supportsNarration(type)||dryRun!==false||!options||typeof options!=='object')return null;
  const {serverOwned,chatId,skipWIAN,signal}=/** @type {{serverOwned?:unknown,chatId?:unknown,skipWIAN?:unknown,signal?:AbortSignal}} */(options);
  if(serverOwned!==true||skipWIAN||typeof chatId!=='string'||!chatId.trim())return null;
  const current=()=>{try{return !signal?.aborted&&readId()===chatId;}catch{return false;}};
  return current()?current:null;
}
