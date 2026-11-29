import {MemoryStorage} from '../../src/core/storage-contracts.js';
import type {StorageAdapter,HeadRecord,CommandIndex,SaveBundle} from '../../src/core/storage-contracts.js';
declare const storage:StorageAdapter;
const h:HeadRecord={revision:'1',recordHash:'hash'};
const i:CommandIndex={revision:1,recordHash:'hash',fingerprint:3};
const b:SaveBundle={format:'v3',namespace:'jianghu.engine.v1',branchId:'branch-main',commits:[]};
new MemoryStorage().get(3);
const raw=await storage.get('head');raw.revision;
