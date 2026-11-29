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
  if(typeof ctx?.setExtensionPrompt==='function')ctx.setExtensionPrompt(PROMPT_KEY,'',1,0,false,0);
}
/** @param {PromptHostContext|null|undefined} ctx @param {unknown} text @param {()=>boolean|Promise<boolean>} [filter] */
export function publishHostPrompt(ctx,text,filter){
  if(typeof ctx?.setExtensionPrompt!=='function'||typeof text!=='string'||!text.trim())return false;
  // IN_CHAT=1, depth=0, scan=false, SYSTEM=0 per ST public API.
  ctx.setExtensionPrompt(PROMPT_KEY,text,1,0,false,0,filter);return true;
}
