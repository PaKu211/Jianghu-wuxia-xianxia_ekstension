import test from 'node:test';
import assert from 'node:assert/strict';
import {lazyModule} from '../src/core/lazy-module.js';
test('G103G-01 lazy module invokes importer only on demand and coalesces callers',async()=>{
 let calls=0,release;const data={ready:true};const load=lazyModule(()=>{calls++;return new Promise(r=>release=r);});
 assert.equal(calls,0);const one=load(),two=load();assert.equal(one,two);await Promise.resolve();assert.equal(calls,1);release(data);assert.equal(await one,data);assert.equal(await load(),data);assert.equal(calls,1);
});
test('G103G-02 rejection and synchronous throw allow retry',async()=>{
 let calls=0;const load=lazyModule(()=>{calls++;if(calls===1)throw Error('sync');if(calls===2)return Promise.reject(Error('async'));return Promise.resolve(42);});
 await assert.rejects(load(),/sync/);const p=load();assert.equal(p,load());await assert.rejects(p,/async/);assert.equal(await load(),42);assert.equal(calls,3);
});
import {searchPublicCatalog} from '../src/world/browser.js';
test('G103G-03 catalog accepts unknown data without treating malformed rows as documents',()=>{
 const good={id:'x',title:'Jade',text:'Jade river'};assert.deepEqual(searchPublicCatalog({broken:null,items:[null,{title:'Jade'},good]},'jade'),[{...good,kind:'items',rank:0}]);assert.deepEqual(searchPublicCatalog(null,'jade'),[]);
});
