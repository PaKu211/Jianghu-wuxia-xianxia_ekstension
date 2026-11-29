import {SessionLifecycle,readSessionSnapshot} from '../../src/ui/session.js';
import {HostLifecycle} from '../../src/ui/host-lifecycle.js';
const session=new SessionLifecycle();
session.isCurrent('1');
session.finishReload(null);
new HostLifecycle({isLive:()=>true,onChatChanged:()=>{},onMessageChanged:()=>{},onGenerationChanged:(n:number)=>{}});
readSessionSnapshot(session,1,{isBound:()=>true,reconcile:()=>1,read:async()=>2,assertScope:()=>{}});
