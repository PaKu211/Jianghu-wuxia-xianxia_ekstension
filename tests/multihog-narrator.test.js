import test from 'node:test';
import assert from 'node:assert/strict';
import {HostLifecycle} from '../src/ui/host-lifecycle.js';
import {serverTurnGuard,clearHostPrompt,publishHostPrompt,PROMPT_KEY} from '../src/host/prompt.js';

test('server turn requires an exact live identity, explicit opt-in by host and supported mode',()=>{
 let id='A';const read=()=>id,opts={serverOwned:true,chatId:id};
 const signal=new AbortController();
 const ok=serverTurnGuard('normal',{...opts,signal:signal.signal},false,read);
 assert.ok(ok?.());id='B';assert.equal(ok(),false);id='A';signal.abort();assert.equal(ok(),false);
 for(const patch of [{serverOwned:false},{skipWIAN:true},{chatId:'B'},{chatId:''},{signal:signal.signal}]){
   assert.equal(serverTurnGuard('normal',{...opts,...patch},false,read),null);
 }
 assert.equal(serverTurnGuard('normal',opts,true,read),null);
 assert.equal(serverTurnGuard('quiet',opts,false,read),null);
});
test('Multihog serializes one nonempty script slot and clears it without touching other extensions',()=>{
 const slots=new Map([['script_inject_foreign','keep']]);
 const ctx={setExtensionPrompt:(k,v)=>slots.set(k,v)};
 publishHostPrompt(ctx,'lesson',undefined,true);
 assert.equal(slots.get('script_inject_'+PROMPT_KEY),'lesson');
 clearHostPrompt(ctx);assert.equal(slots.get('script_inject_'+PROMPT_KEY),'');
 assert.equal(slots.get('script_inject_foreign'),'keep');
});
test('event emitter awaits narrator and retires callbacks on teardown',async()=>{
 let calls=0;const listeners=new Map();
 const ctx={eventSource:{on:(k,f)=>listeners.set(k,f),off:k=>listeners.delete(k)},eventTypes:{GENERATION_AFTER_COMMANDS:'after'}};
 const lifecycle=new HostLifecycle({isLive:()=>true,onAfterCommands:async()=>{await Promise.resolve();calls++;}});
 lifecycle.bind(ctx);lifecycle.bind(ctx);const fn=listeners.get('after');
 assert.ok(fn);const result=fn('normal',{serverOwned:true},false);assert.ok(result instanceof Promise);
 await result;assert.equal(calls,1);lifecycle.unbind();await fn();assert.equal(calls,1);assert.equal(listeners.size,0);
});

test('aborted server turn clears its own staged prompt without deleting a later turn',async()=>{
 const {NarratorBridge}=await import('../src/host/prompt.js');
 const slots=new Map(),ctx={getCurrentChatId:()=> 'a',setExtensionPrompt:(k,v)=>slots.set(k,v)};
 let cancelled=0;const bridge=new NarratorBridge(()=>ctx,()=>cancelled++);
 const start=async(signal,text)=>bridge.server('normal',{serverOwned:true,chatId:'a',signal},false,async guard=>{
   assert.ok(guard());publishHostPrompt(ctx,text,undefined,true);
 });
 const a=new AbortController(),b=new AbortController(),key='script_inject_'+PROMPT_KEY;
 await start(a.signal,'old');await start(b.signal,'new');
 a.abort();assert.equal(cancelled,0);assert.equal(slots.get(key),'new');b.abort();assert.equal(slots.get(key),'');assert.equal(cancelled,1);
});
test('late turn cannot pass its guard after teardown or replacement',async()=>{
 const {NarratorBridge}=await import('../src/host/prompt.js');
 const bridge=new NarratorBridge(()=>({getCurrentChatId:()=> 'a'}));
 let check;
 await bridge.server('normal',{serverOwned:true,chatId:'a'},false,async guard=>{check=guard;});
 bridge.clear();assert.equal(check(),false);
});
