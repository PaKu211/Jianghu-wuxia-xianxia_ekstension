/** TauriTavern chat-store keys are native filename components, not paths.
 * All new keys use canonical lowercase ASCII, including case-sensitive logical
 * IDs, so files do not alias on case-insensitive desktop filesystems.
 */
import {assertKey,record} from './adapter-contracts.js';
const PREFIX='jh1.';
const IDS='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
const BASE32='abcdefghijklmnopqrstuvwxyz234567';
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
/** @param {string} id */
function packId(id){
 let bits=0,value=0,out='';
 for(const char of id){value=(value<<6)|IDS.indexOf(char);bits+=6;while(bits>=5){bits-=5;out+=BASE32[(value>>>bits)&31];}value&=(1<<bits)-1;}
 if(bits)out+=BASE32[(value<<(5-bits))&31];return out;
}
/** @param {string} packed */
function unpackId(packed){
 if(!/^[a-z2-7]+$/.test(packed))throw Error('TT_STORAGE_KEY_ENCODING_INVALID');
 let bits=0,value=0,out='';
 for(const char of packed){value=(value<<5)|BASE32.indexOf(char);bits+=5;while(bits>=6){bits-=6;out+=IDS[(value>>>bits)&63];}value&=(1<<bits)-1;}
 if(!/^[A-Za-z0-9_-]{1,80}$/.test(out)||packId(out)!==packed)throw Error('TT_STORAGE_KEY_ENCODING_INVALID');return out;
}
/** @param {string} key */
export function encodeTauriKey(key){
 assertKey(key);if(key.length>167)throw Error('TT_STORAGE_KEY_TOO_LONG');let encoded;
 const index=/^index\/([A-Za-z0-9_-]{1,80})\/([A-Za-z0-9_-]{1,80})$/.exec(key);
 const head=/^head\/([A-Za-z0-9_-]{1,80})$/.exec(key);
 const commit=/^commit\/([A-Za-z0-9_-]{1,80})\/(0|[1-9][0-9]*)$/.exec(key);
 if(index)encoded=PREFIX+'i.'+packId(index[1])+'.'+packId(index[2]);
 else if(head)encoded=PREFIX+'h.'+packId(head[1]);
 else if(commit&&Number.isSafeInteger(Number(commit[2])))encoded=PREFIX+'c.'+packId(commit[1])+'.'+commit[2];
 else{
  const bytes=encoder.encode(key);
  // TextEncoder replaces lone surrogates; reject instead of aliasing their keys.
  if(decoder.decode(bytes)!==key)throw Error('TT_STORAGE_KEY_ENCODING_INVALID');
  encoded=PREFIX+'x.'+[...bytes].map(byte=>byte.toString(16).padStart(2,'0')).join('');
 }
 // Native storage appends .json; keep the complete filename within255bytes.
 if(encoded.length>250)throw Error('TT_STORAGE_KEY_TOO_LONG');
 return encoded;
}
/** Null denotes an old unencoded key. Recognized but malformed encodings fail
 * closed, including alternate padding, uppercase names and alias spellings.
 * @param {string} physical @returns {string|null} */
export function decodeTauriKey(physical){
 if(!physical.toLowerCase().startsWith(PREFIX))return null;
 if(!physical.startsWith(PREFIX)||physical.length>250)throw Error('TT_STORAGE_KEY_ENCODING_INVALID');
 const parts=physical.split('.');let logical;
 if(parts.length===3&&parts[1]==='h')logical='head/'+unpackId(parts[2]);
 else if(parts.length===4&&parts[1]==='i')logical='index/'+unpackId(parts[2])+'/'+unpackId(parts[3]);
 else if(parts.length===4&&parts[1]==='c'&&/^(0|[1-9][0-9]*)$/.test(parts[3])&&Number.isSafeInteger(Number(parts[3])))logical='commit/'+unpackId(parts[2])+'/'+parts[3];
 else if(parts.length===3&&parts[1]==='x'&&/^(?:[0-9a-f]{2})+$/.test(parts[2])){
  try{logical=decoder.decode(Uint8Array.from(parts[2].match(/../g)??[],hex=>parseInt(hex,16)));}catch{throw Error('TT_STORAGE_KEY_ENCODING_INVALID');}
 }else throw Error('TT_STORAGE_KEY_ENCODING_INVALID');
 if(encodeTauriKey(logical)!==physical)throw Error('TT_STORAGE_KEY_ENCODING_INVALID');return logical;
}
/** Normalize only the native structured missing-entry variant. An absent chat,
 * invalid JSON, permission failure or transport error must still reject.
 * @param {unknown} error @param {string} physical */
export function isMissingTauriEntry(error,physical){
 const cause=record(error)&&Object.hasOwn(error,'cause')?error.cause:error;
 if(!record(cause)||Object.keys(cause).length!==1||!Object.hasOwn(cause,'NotFound')||typeof cause.NotFound!=='string')return false;
 const message=cause.NotFound;
 return message.startsWith('Chat store entry not found: ')&&(message.endsWith('/'+physical+'.json')||message.endsWith('\\'+physical+'.json'));
}
