import {capabilities,probeHostReadback} from './adapters.js';
import {RELEASE_VERSION} from '../version.js';
const KNOWN=new Set(['HOST_VERIFIED_PERSISTENCE_UNAVAILABLE','TT_CHAT_HANDLE_UNAVAILABLE','TT_STORAGE_CAPABILITY_UNAVAILABLE','TT_CHAT_ID_UNAVAILABLE','CHAT_STORAGE_CONTEXT_CHANGED','ST_SAVE_UNCERTAIN_RELOAD_CHAT','TT_SAVE_UNCERTAIN_RELOAD_CHAT','ST_READBACK_HTTP_FAILED','ST_READBACK_INVALID_HEADER','PREFLIGHT_CONTEXT_CHANGED','PREFLIGHT_READBACK_MISMATCH','PREFLIGHT_INVALID_KEY_LIST','PREFLIGHT_TIMEOUT']);
const SHA_ABC='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
/** @template T @param {()=>T|PromiseLike<T>} task @param {number} ms @returns {Promise<T>} */
function bounded(task,ms){
  /** @type {ReturnType<typeof setTimeout>|undefined} */
  let timer;return Promise.race([Promise.resolve().then(task),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('PREFLIGHT_TIMEOUT')),ms);})]).finally(()=>clearTimeout(timer));}
// Only fixed strings and booleans leave this probe. Never include host error
// messages, filenames, chat IDs, store keys, model names or chat data.
export async function nativePreflight(host=globalThis,{timeoutMs=15000}={}){
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000)throw Error('PREFLIGHT_INVALID_TIMEOUT');
  let sha256=false;
  const crypto=host.crypto;
  try{const bytes=await bounded(()=>crypto.subtle.digest('SHA-256',new TextEncoder().encode('abc')),timeoutMs);sha256=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')===SHA_ABC;}catch{}
  let readback='NOT_RUN',error=null;
  try{readback=await bounded(()=>probeHostReadback(host),timeoutMs);}catch(e){readback='FAILED';error=e instanceof Error&&KNOWN.has(e.message)?e.message:'PREFLIGHT_HOST_ERROR';}
  const fresh=capabilities(host);
  return {schema:'jianghu-native-preflight-v1',version:RELEASE_VERSION,platform:fresh.platform,secureContext:host.isSecureContext===true,
    crypto:{sha256,randomUUID:typeof crypto?.randomUUID==='function',getRandomValues:typeof crypto?.getRandomValues==='function'},
    capabilities:{storage:fresh.storageReady,history:fresh.historyAvailable,prompt:fresh.promptReady,model:fresh.modelReady},
    readback,error,scope:'READ_ONLY_PREFLIGHT',nativeAcceptance:'NOT_CERTIFIED'};
}
