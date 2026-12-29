/** Structural host bridge contracts. The host is external; capability checks remain runtime checks.
 * @typedef {{scope:string[],path:string,body:Record<string,string>}} STTarget
 * @typedef {{getCurrentChatId?:()=>unknown,chatId?:string|number,groupId?:string|number|null,characterId?:string|number,characters?:Record<string,{avatar?:string,name?:string}>,chatMetadata?:Record<string,unknown>,chat?:unknown[],saveMetadata?:()=>unknown,getRequestHeaders?:()=>HeadersInit,setExtensionPrompt?:import('./prompt.js').PromptHostContext['setExtensionPrompt'],eventSource?:{on?:Function},eventTypes?:{GENERATION_STARTED?:unknown,GENERATION_ENDED?:unknown},event_types?:{GENERATION_STARTED?:unknown,GENERATION_ENDED?:unknown},generateRaw?:Function}} STContext
 * @typedef {{namespace:string,key:string}} StoreKey
 * @typedef {{getJson:(key:StoreKey)=>Promise<unknown>,setJson:(key:StoreKey & {value:unknown})=>Promise<unknown>,deleteJson:(key:StoreKey)=>Promise<unknown>,listKeys:(key:{namespace:string})=>Promise<unknown>}} TTStore
 * @typedef {{kind:'character',characterId:string,fileName:string}|{kind:'group',chatId:string}} TTChatRef
 * @typedef {{ref?:TTChatRef,stableId?:()=>Promise<unknown>,metadata?:{get?:()=>Promise<unknown>},store?:Partial<TTStore>,history?:{tail?:(options:{limit:number})=>Promise<unknown>,before?:(page:import('../ai/reconcile-contracts.js').HistoryPage,options:{limit:number})=>Promise<unknown>}}} TTHandle
 * @typedef {{store:TTStore} & TTHandle} StoreHandle
 * @typedef {{stableId:()=>Promise<unknown>} & StoreHandle} ReadyHandle
 * @typedef {{SillyTavern?:{getContext?:()=>STContext},__TAURITAVERN__?:{ready?:PromiseLike<unknown>,api?:{chat?:{current?:{handle?:()=>TTHandle}}}},__TAURITAVERN_MAIN_READY__?:PromiseLike<unknown>,fetch?:typeof fetch}} HostRoot
 * @typedef {{resolveContext?:()=>STContext|undefined,verify?:((ctx:STContext)=>Promise<unknown>)|null,target?:STTarget|null,blocked?:Set<string>|null,allowUnverifiedTestStorage?:boolean}} STOptions
 * @typedef {{resolveHandle?:(()=>TTHandle)|null,stableId?:string|null,blocked?:Set<string>|null,queue?:import('../core/serial-queue.js').SerialQueue|null,serializationScope?:object|null}} TTOptions
 */
/** @param {unknown} value @returns {value is Record<string,unknown>} */
export const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
/** @param {unknown} key @returns {asserts key is string} */
export function assertKey(key){if(typeof key!=='string'||!key||['__proto__','constructor','prototype'].includes(key))throw Error('INVALID_STORAGE_KEY');}
/** @param {unknown} value @returns {string[]} */
export function checkedKeys(value){if(!Array.isArray(value)||value.some(k=>typeof k!=='string')||new Set(value).size!==value.length)throw Error('PREFLIGHT_INVALID_KEY_LIST');return [...value];}
