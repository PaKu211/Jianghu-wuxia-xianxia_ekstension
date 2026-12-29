/** Host event names used by the extension, without dependency on DOM or native host. */
export const HOST_EVENTS=/** @type {const} */(['CHAT_CHANGED','MESSAGE_SWIPED','MESSAGE_EDITED','MESSAGE_DELETED','MESSAGE_RECEIVED','MESSAGE_SENT','GENERATION_STARTED','GENERATION_ENDED','GENERATION_STOPPED','GENERATION_AFTER_COMMANDS']);
/** @typedef {typeof HOST_EVENTS[number]} HostEvent */
/** @typedef {(...args:unknown[])=>void|Promise<void>} EventHandler */
/** @typedef {{on:(name:unknown,fn:EventHandler)=>unknown,removeListener?:(name:unknown,fn:EventHandler)=>unknown,off?:(name:unknown,fn:EventHandler)=>unknown}} EventBus */
/** @typedef {{eventSource?:unknown,eventTypes?:Partial<Record<HostEvent,unknown>>,event_types?:Partial<Record<HostEvent,unknown>>}} EventContext */
/** @typedef {{isLive:()=>boolean,onChatChanged:()=>void,onMessageChanged:(event:HostEvent)=>void,onAfterCommands?:(type:unknown,options:unknown,dryRun:unknown)=>Promise<void>,onGenerationChanged:(generating:boolean)=>void}} LifecycleCallbacks */
/** @param {unknown} source @returns {source is EventBus} */
function isBus(source){return !!source&&typeof source==='object'&&'on' in source&&typeof source.on==='function';}
export class HostLifecycle {
  /** @param {LifecycleCallbacks} callbacks */
  constructor(callbacks){this.callbacks=callbacks;
    /** @type {EventBus|null} */
    this.source=null;
    /** @type {unknown[]} */
    this.names=[];
    /** @type {(()=>void)[]} */
    this.cleanups=[];this.generating=false;}
  get promptSource(){return this.source&&this.names[HOST_EVENTS.indexOf('GENERATION_STARTED')]&&this.names[HOST_EVENTS.indexOf('GENERATION_ENDED')]?this.source:null;}
  unbind(){for(const off of this.cleanups.splice(0)){try{off();}catch{}}this.source=null;this.names=[];this.generating=false;}
  /** @param {EventContext|null|undefined} ctx */
  bind(ctx){
    const eventTypes=ctx?.eventTypes??ctx?.event_types;
    const source=ctx?.eventSource,names=HOST_EVENTS.map(n=>eventTypes?.[n]);
    if(source===this.source&&names.every((n,i)=>n===this.names[i])&&names.length===this.names.length)return;
    this.unbind();if(!isBus(source))return;
    // Record cleanup before registration: an emitter may attach then throw.
    try{
      for(let i=0;i<names.length;i++){
        const event=HOST_EVENTS[i],t=names[i];if(!t||(event==='GENERATION_AFTER_COMMANDS'&&!this.callbacks.onAfterCommands))continue;
        let live=true;
        /** @type {EventHandler} */
        const guarded=(...args)=>{if(!live||!this.callbacks.isLive())return;if(event==='GENERATION_AFTER_COMMANDS')return this.callbacks.onAfterCommands?.(args[0],args[1],args[2]);
          if(event==='CHAT_CHANGED')this.callbacks.onChatChanged();
          else if(event.startsWith('MESSAGE_'))this.callbacks.onMessageChanged(event);
          else{
          // ST emits STARTED(type, options, true) for prompt previews without a
          // matching ENDED. Clear the prompt but preserve any real generation.
          if(event==='GENERATION_STARTED'&&args[2]===true){this.callbacks.onGenerationChanged(this.generating);return;}
          this.generating=event==='GENERATION_STARTED';this.callbacks.onGenerationChanged(this.generating);
        }};
        this.cleanups.push(()=>{live=false;if(typeof source.removeListener==='function')source.removeListener(t,guarded);else if(typeof source.off==='function')source.off(t,guarded);});
        source.on(t,guarded);
      }
      this.source=source;this.names=names;
    }catch(error){this.unbind();throw error;}
  }
}
