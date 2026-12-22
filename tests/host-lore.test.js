import{test}from'node:test';import assert from'node:assert/strict';import fs from'node:fs';
import{capabilities,SillyStorage,TauriStorage}from'../src/host/adapters.js';
import{appendContext}from'../src/core/prompt.js';
import{initialState}from'../src/core/rulesets.js';
const load=name=>JSON.parse(fs.readFileSync(new URL(name,import.meta.url),'utf8'));
test('G0-T01 manifest install contract is frontend only',()=>{
 const m=load('../manifest.json');assert.equal(m.js,'src/index.js');assert.ok(m.generate_interceptor);
 assert.equal(m.hooks.activate,'activate');
 assert.ok(fs.existsSync(new URL('../src/ui/style.css',import.meta.url)));
});
test('G0-T02 host capability probe falls back safely',()=>{
 assert.equal(capabilities({}).platform,'unavailable');
 const st={SillyTavern:{getContext:()=>({chatMetadata:{},saveMetadata(){}})}};assert.equal(capabilities(st).platform,'sillytavern');
 const tt={__TAURITAVERN__:{api:{chat:{current:{handle(){}}}}}};assert.equal(capabilities(tt).platform,'tauritavern');
});
test('G0-T23 legacy SillyTavern event_types enables host prompt capability',()=>{
 const st={SillyTavern:{getContext:()=>({eventSource:{on(){}},event_types:{GENERATION_STARTED:'start',GENERATION_ENDED:'end'},setExtensionPrompt(){}})}};
 assert.equal(capabilities(st).promptReady,true);
});
test('G0-T05 ST metadata is namespaced and rollback on failure',async()=>{
 const c={chatMetadata:{other:'safe'},async saveMetadata(){}};const s=new SillyStorage(c,{allowUnverifiedTestStorage:true});
 await s.set('demo',{x:2});assert.deepEqual(await s.get('demo'),{x:2});assert.equal(c.chatMetadata.other,'safe');
 c.saveMetadata=async()=>{throw Error('host offline')};await assert.rejects(s.set('demo',{x:4}),/host offline/);
 assert.deepEqual(await s.get('demo'),{x:2});
});
test('G0-T04 TT adapter uses namespace and current chat handle',async()=>{
 const map=new Map();const handle={store:{async setJson(p){map.set(p.namespace+':'+p.key,p.value)},async getJson(p){return map.get(p.namespace+':'+p.key)||null},async deleteJson(p){map.delete(p.namespace+':'+p.key)},async listKeys(){return [...map.keys()]}}};
 const st=new TauriStorage(handle);await st.set('test',{value:15});assert.deepEqual(await st.get('test'),{value:15});
});
test('G0-T11 prompt projection is read-only and non-duplicating',async()=>{
 const s=await initialState(),source=Object.freeze([{role:'user',content:'Hello'}]);Object.freeze(source[0]);
 const a=appendContext(source,s),b=appendContext(a,s);
 assert.equal(source.length,1);assert.equal(a.length,2);assert.equal(b.length,2);
 assert.ok(a[1].content.includes('[JIANGHU_STATE_READ_ONLY]'));
});
test('G0-T12 core uses no Node server plugins',()=>{
 const m=load('../manifest.json');assert.deepEqual(m.requires,[]);
});
test('G0-T10 history is not scanned for state in read-only projection',async()=>{
 const source=Object.freeze(Array.from({length:5001},(_,i)=> i%11===0?null:{role:'user',content:`Message ${i}`}));
 const res=appendContext(source,await initialState());assert.equal(res.length,5002);assert.equal(source.length,5001);
});
test('source world manifest and lorebook privacy',()=>{
 const m=load('../worldpack/manifest.json');assert.equal(m.sourceCounts.factions,35);assert.equal(m.sourceCounts.npcs,348);
 assert.equal(m.sourceCounts.triggerDefinitions,701);assert.equal(m.sourceKeys,51);
 const world=load('../lorebooks/Jianghu - World & Characters (PUBLIC).json');
 const gm=load('../lorebooks/Jianghu - Secrets (GM PRIVATE).json');
 assert.equal(Object.keys(world.entries).length,980);assert.equal(Object.keys(gm.entries).length,785);
 assert.ok(Object.values(world.entries).some(e=>e.comment.includes('npc')));
 assert.ok(Object.values(gm.entries).every(e=>e.comment.includes('GM PRIVATE')));
});

test('G0-T18 SillyStorage.delete restores prior metadata if host save throws',async()=>{
 const ctx={chatMetadata:{},async saveMetadata(){}};const storage=new SillyStorage(ctx,{allowUnverifiedTestStorage:true});
 await storage.set('save',{old:1});ctx.saveMetadata=async()=>{throw Error('FAILED_DELETE_SAVE');};
 await assert.rejects(storage.del('save'),/FAILED_DELETE_SAVE/);
 assert.deepEqual(await storage.get('save'),{old:1});
});

test('WORLD-T01 initially undiscovered source sites and NPCs are not in public lorebook',()=>{
 const book=load('../lorebooks/Jianghu - World & Characters (PUBLIC).json');
 const names=Object.values(book.entries).map(e=>e.comment);
 for(const secret of ['Wol-Seong','Bleed River','Cinder River','Bone Silence Cave'])
  assert.ok(!names.some(x=>x.includes(': '+secret)),secret);
});
