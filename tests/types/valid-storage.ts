import {MemoryStorage,isHead,isIndex,snapshotBundle} from '../../src/core/storage-contracts.js';
import type {StorageAdapter,HeadRecord,CommandIndex,SaveEnvelope} from '../../src/core/storage-contracts.js';
const storage:StorageAdapter=new MemoryStorage();
export async function readHead():Promise<HeadRecord|null>{const raw=await storage.get('head/branch-main');return isHead(raw)?raw:null;}
export function readIndex(raw:unknown):CommandIndex|null{return isIndex(raw)?raw:null;}
export function capture(raw:unknown):SaveEnvelope{return snapshotBundle(raw);}
