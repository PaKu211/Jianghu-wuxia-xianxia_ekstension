/** Read-only chat-turn bridge. It NEVER sends a model request or commits.
 * User must click Review and Confirm in the panel. All snapshotted messages
 * are hashed for change detection; only a bounded explicit action is displayed.
 * Stable host message IDs are not assumed on either backend.
 */
import {hashObject} from '../core/crypto.js';
/** @typedef {{is_user?:unknown,role?:unknown,mes?:unknown,content?:unknown,send_date?:unknown,swipe_id?:unknown,name?:unknown}} HostMessage */
/** @typedef {{kind?:string,chatId?:string,identity?:unknown,historyReady?:boolean,context?:{chat?:unknown},storage?:{assertCurrent?:()=>unknown,handle?:{history?:{tail?:(options:{limit:number})=>Promise<unknown>}}}}} HostTurnSource */
/** @typedef {{text:string,signature:string,chatId:string,identity:unknown,userIndex:number,userDigest:string}} TurnAnchor */
const LAST_N=24;
/** @param {HostMessage|null|undefined} m */
const isUser=m=>m?.is_user===true||m?.role==='user';
/** @param {HostMessage} m */
const normMessage=m=>({role:isUser(m)?'user':(m?.role||'other'),
  mes:typeof m?.mes==='string'?m.mes:typeof m?.content==='string'?m.content:'',
  send_date:String(m?.send_date??''),swipe_id:String(m?.swipe_id??''),
  name:String(m?.name??'')});
export class ChatAnchorError extends Error{
 /** @param {string} code */
 constructor(code){super(code);this.code=code;}
}
/** Support bounded TauriTavern backend tail; fallback to last N from ST ctx.
 * Do not assume getContext().chat exposes every historical message.
 */
/** @param {HostTurnSource} host @returns {Promise<{messages:HostMessage[],start:number}>} */
async function tail(host){
  if(host?.kind==='tauritavern'&&typeof host.storage?.handle?.history?.tail==='function'){
    const page=await host.storage.handle.history.tail({limit:LAST_N});
    if(!page||typeof page!=='object'||!('messages' in page)||!('startIndex' in page)||!Array.isArray(page.messages)||typeof page.startIndex!=='number'||!Number.isSafeInteger(page.startIndex)||page.startIndex<0||page.messages.length>LAST_N)throw new ChatAnchorError('CHAT_HISTORY_UNAVAILABLE');
    return {messages:page.messages.slice(-LAST_N),start:page.startIndex??null};
  }
  if(host?.kind==='tauritavern'&&host.historyReady===false)throw new Error('CHAT_HISTORY_UNAVAILABLE');
  const arr=host?.context?.chat;
  if(!Array.isArray(arr))throw new ChatAnchorError('CHAT_HISTORY_UNAVAILABLE');
  return {messages:arr.slice(-LAST_N),start:Math.max(0,arr.length-LAST_N)};
}
/** @param {HostTurnSource} host @returns {Promise<TurnAnchor>} */
export async function captureRecentPlayerTurn(host){
  if(!host?.chatId)throw new ChatAnchorError('CHAT_ID_UNAVAILABLE');
  const latest=await tail(host);
  if(!latest.messages.length||latest.messages.some(m=>!m||typeof m!=='object'))throw new ChatAnchorError('CHAT_HISTORY_INCOMPLETE');
  let offset=latest.messages.length-1;
  while(offset>=0&&!isUser(latest.messages[offset]))offset--;
  const user=latest.messages[offset];
  if(!user)throw new ChatAnchorError('CHAT_NO_USER_TURN');
  const text=typeof user.mes==='string'?user.mes:typeof user.content==='string'?user.content:'';
  if(!text.trim()||text.length>600)throw new ChatAnchorError('CHAT_ACTION_TOO_LONG');
  const signature=await hashObject({chatId:host.chatId,start:latest.start,messages:latest.messages.map(normMessage)});
  return {text,signature,chatId:host.chatId,identity:host.identity??null,userIndex:latest.start+offset,userDigest:await hashObject(normMessage(user))};
}
/** @param {HostTurnSource} host @param {TurnAnchor|null|undefined} anchor */
export async function requireSamePlayerTurn(host,anchor){
  if(!anchor||host.chatId!==anchor.chatId||(host.identity??null)!==(anchor.identity??null))throw new ChatAnchorError('CHAT_ANCHOR_CHANGED');
  const fresh=await captureRecentPlayerTurn(host);
  if(fresh.signature!==anchor.signature||fresh.text!==anchor.text)throw new ChatAnchorError('CHAT_ANCHOR_CHANGED');
  return true;
}
