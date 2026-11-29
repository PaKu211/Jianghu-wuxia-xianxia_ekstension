import {SillyStorage,TauriStorage} from '../../src/host/adapters.js';
import {preview} from '../../src/core/kernel.js';
import type {KernelState,GameCommand} from '../../src/core/kernel.js';
declare const s:KernelState,c:GameCommand,st:SillyStorage,tt:TauriStorage;
st.set(123,{});
tt.del(false);
preview({...s,logicalTick:'1'},c);
preview(s,{...c,expectedRevision:'1'});
preview(s,{...c,payload:[]});
