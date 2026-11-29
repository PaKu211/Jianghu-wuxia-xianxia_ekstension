/** UI session generation clock. A ticket is not host authorization: storage must still
 * assert its own scope. Invalidation retires pending reloads immediately. */
export class SessionLifecycle {
  constructor(){this.mounted=false;this.suspended=false;this.epoch=0;this.loadingTicket=0;}
  mount(){this.mounted=true;this.suspended=false;}
  resume(){if(!this.mounted)throw Error('UI_NOT_MOUNTED');this.suspended=false;}
  invalidate(){this.loadingTicket=0;return ++this.epoch;}
  suspend(){this.suspended=true;this.invalidate();}
  unmount(){this.mounted=false;this.invalidate();}
  beginReload(){if(!this.mounted||this.suspended)throw Error('UI_NOT_ACTIVE');return this.loadingTicket=this.invalidate();}
  /** @param {number} ticket */
  isCurrent(ticket){return this.mounted&&!this.suspended&&this.epoch===ticket;}
  /** @param {number} ticket */
  finishReload(ticket){if(this.loadingTicket===ticket)this.loadingTicket=0;}
}
/** @typedef {Awaited<ReturnType<typeof import('../host/adapters.js').currentHost>>} CurrentHost */
/** Compare scope, including ST metadata reference. TT scope is limited to the stable chat ID exposed by host.
 * @param {CurrentHost|null} a @param {CurrentHost|null} b */
export function sameHostScope(a,b){return !!a&&!!b&&a.kind===b.kind&&a.chatId===b.chatId&&a.identity===b.identity&&(a.kind!=='sillytavern'||a.context?.chatMetadata===b.context?.chatMetadata);}
/** Read a coherent session snapshot without publishing stale intermediate results.
 * @template S,R
 * @param {SessionLifecycle} session @param {number} ticket
 * @param {{isBound:()=>boolean,reconcile:()=>Promise<S>,read:()=>Promise<R>,assertScope:()=>unknown}} source
 * @returns {Promise<{status:S,record:R}|null>} */
export async function readSessionSnapshot(session,ticket,source){
  const valid=()=>session.isCurrent(ticket)&&source.isBound();
  if(!valid())return null;
  const status=await source.reconcile();if(!valid())return null;
  const record=await source.read();if(!valid())return null;
  await source.assertScope();if(!valid())return null;
  return {status,record};
}
