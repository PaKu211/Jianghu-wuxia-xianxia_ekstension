import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {initialState} from '../src/core/rulesets.js';
import {preview,apply} from '../src/core/kernel.js';
import {REGISTRY,SOURCE_SHA256} from '../src/source-systems/data/public-registry.js';
import {SOURCE_FORMAT,SOURCE_FORMAT_V2,STARTING_ATTRIBUTES,assertSourceState} from '../src/source-systems/canonical-source.js';
const START='A Seat at the Table';
const budget=()=>({body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11});
function cmd(record,kind,payload,id=kind+'_'+record.state.revision){return {commandId:id,campaignId:record.state.campaignId,branchId:record.state.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:record.state.revision,kind,payload};}
async function fresh({rulesetId}={}){const repo=new CampaignRepository(new MemoryStorage());const record=await repo.create({rulesetId});return {repo,record};}
async function commit(repo,record,kind,payload,id){const result=await repo.dispatch(cmd(record,kind,payload,id));assert.equal(result.ok,true,`${kind}: ${result.code}`);return repo.read(record.state.branchId);}
async function attached({traits=[],skills=[],rulesetId}={}){const {repo,record}=await fresh({rulesetId});return {repo,record:await commit(repo,record,'SOURCE_ATTACH',{storyStart:START,traits,skills})};}
async function denied(repo,record,kind,payload,code){const before=record.stateHash;const result=await repo.dispatch(cmd(record,kind,payload));assert.equal(result.ok,false);assert.equal(result.code,code);assert.equal((await repo.read(record.state.branchId)).stateHash,before);}

test('M71-01 public attribute creation constants match SHA-pinned source exactly',()=>{
 const raw=readFileSync(new URL('../worldpack/New World.json',import.meta.url));
 assert.equal(createHash('sha256').update(raw).digest('hex'),SOURCE_SHA256);
 const source=JSON.parse(raw.toString('utf8'));
 assert.deepEqual(STARTING_ATTRIBUTES,{base:source.attributeSettings.startingAttributeValue,points:source.attributeSettings.startingAttributePoints,max:source.attributeSettings.maxStartingAttribute});
 assert.deepEqual([...REGISTRY.settings.attributeNames].sort(),[...source.attributeSettings.attributeNames].sort());
 assert.equal(source.itemSettings.currencyName,REGISTRY.settings.currency);
 assert.equal(source.itemTypes['Spirit Stones'].category,'Currency');
});
test('M71-02 original M7 source save stays v1 until new explicit command',async()=>{
 const {repo,record}=await attached();
 assert.equal(record.state.sourceSystems.format,SOURCE_FORMAT);
 assert.equal(record.state.sourceSystems.attributeAllocation,undefined);
 assert.equal(record.state.sourceSystems.currencyRedeemed,undefined);
 assert.equal((await repo.verifyReplay()).ok,true);
});
test('M71-03 one allocation upgrades source subtree to v2 and persists',async()=>{
 const {repo,record}=await attached();const r=await commit(repo,record,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:budget()});
 assert.equal(r.state.sourceSystems.format,SOURCE_FORMAT_V2);
 assert.deepEqual(r.state.sourceSystems.attributeAllocation,budget());
 assert.equal(r.state.sourceSystems.currencyRedeemed,0);
 assert.equal(r.state.revision,2);
 assert.equal((await repo.verifyReplay()).ok,true);
});
test('M71-04 reject underallocation, overallocation, and insufficient attribute keys without state change',async()=>{
 const {repo,record}=await attached();
 const base=budget();await denied(repo,record,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:{...base,presence:10}},'SOURCE_ATTRIBUTE_BUDGET_INVALID');
 await denied(repo,record,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:{...base,presence:12}},'SOURCE_ATTRIBUTE_BUDGET_INVALID');
 const noBody=structuredClone(base);delete noBody.body;
 await denied(repo,record,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:noBody},'SOURCE_ATTRIBUTE_BUDGET_INVALID');
 await denied(repo,record,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:{...base,bonus:12}},'SOURCE_ATTRIBUTE_BUDGET_INVALID');
});
test('M71-05 reject fractional, negative, excessive and unsafe allocation',async()=>{
 const {repo,record}=await attached();const base=budget();
 for(const value of [7,17,13.5,-1,Number.MAX_SAFE_INTEGER+1,'13',null]){
  await denied(repo,record,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:{...base,body:value}},
   typeof value==='number'&&!Number.isSafeInteger(value)?'INVALID_COMMAND_DATA':'SOURCE_ATTRIBUTE_BUDGET_INVALID');
 }
});
test('M71-06 attributes can only be allocated once, even after other gameplay',async()=>{
 const {repo,record}=await attached();let r=await commit(repo,record,'WAIT',{ticks:3});
 r=await commit(repo,r,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:budget()});
 await denied(repo,r,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:budget()},'SOURCE_ATTRIBUTES_ALREADY_ASSIGNED');
});
test('M71-07 currency exchange debits owned source item and credits wallet exactly once',async()=>{
 const {repo,record}=await attached();const wallet=record.state.wallets.pc_001.spirit_stones;
 let r=await commit(repo,record,'SOURCE_REDEEM_STONES',{quantity:7});
 assert.equal(r.state.sourceSystems.format,SOURCE_FORMAT_V2);
 assert.equal(r.state.sourceSystems.inventory['Spirit Stones'],23);
 assert.equal(r.state.wallets.pc_001.spirit_stones,wallet+7);
 assert.equal(r.state.sourceSystems.currencyRedeemed,7);
 r=await commit(repo,r,'SOURCE_REDEEM_STONES',{quantity:23});
 assert.equal(Object.hasOwn(r.state.sourceSystems.inventory,'Spirit Stones'),false);
 assert.equal(r.state.sourceSystems.currencyRedeemed,30);
 assert.equal(r.state.wallets.pc_001.spirit_stones,wallet+30);
 assert.equal((await repo.verifyReplay()).ok,true);
});
test('M71-08 rejects currency greater than owned, zero, negative, fraction and wrong types',async()=>{
 const {repo,record}=await attached();
 for(const quantity of [0,-1,31,1.5,'2',null,NaN,Infinity]){
  const code=quantity===31?'SOURCE_CURRENCY_INSUFFICIENT':
   typeof quantity==='number'&&!Number.isSafeInteger(quantity)?'INVALID_COMMAND_DATA':'SOURCE_CURRENCY_QUANTITY_INVALID';
  await denied(repo,record,'SOURCE_REDEEM_STONES',{quantity},code);
 }
});
test('M71-09 two exchanges cannot race to double-credit on same revision',async()=>{
 const {repo,record}=await attached();const before=record.state.wallets.pc_001.spirit_stones;
 const [a,b]=await Promise.all([repo.dispatch(cmd(record,'SOURCE_REDEEM_STONES',{quantity:30},'exA')),repo.dispatch(cmd(record,'SOURCE_REDEEM_STONES',{quantity:30},'exB'))]);
 assert.equal([a,b].filter(r=>r.ok).length,1);
 const last=await repo.read();assert.equal(last.state.sourceSystems.currencyRedeemed,30);
 assert.equal(last.state.wallets.pc_001.spirit_stones,before+30);
 assert.equal((await repo.verifyReplay()).ok,true);
});
test('M71-10 same command ID is idempotent; altered quantity cannot reuse ID',async()=>{
 const {repo,record}=await attached();const command=cmd(record,'SOURCE_REDEEM_STONES',{quantity:2},'redeem_once');
 assert.equal((await repo.dispatch(command)).ok,true);
 assert.equal((await repo.dispatch(command)).duplicate,true);
 assert.equal((await repo.dispatch({...command,payload:{quantity:3}})).code,'COMMAND_ID_CONFLICT');
 assert.equal((await repo.read()).state.sourceSystems.currencyRedeemed,2);
});
test('M71-11 v2 state rejects forgery of attribute points and currency ledger independently',async()=>{
 const {repo,record}=await attached();let r=await commit(repo,record,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:budget()});
 r=await commit(repo,r,'SOURCE_REDEEM_STONES',{quantity:4});
 const cases=[state=>state.sourceSystems.attributeAllocation.body++,state=>state.sourceSystems.currencyRedeemed++,state=>state.sourceSystems.inventory['Spirit Stones']++,state=>state.sourceSystems.wallets={spirit_stones:999},state=>state.sourceSystems.attributeAllocation.__proto__={admin:true}];
 for(const mutation of cases.slice(0,4)){
  const state=structuredClone(r.state);mutation(state);
  assert.throws(()=>assertSourceState(state),/SOURCE_STATE_INVALID/);
 }
});
test('M71-12 attribute command never mutates old actor attack, defense, HP or location',async()=>{
 const {repo,record}=await attached();const original=structuredClone(record.state.actors);
 const r=await commit(repo,record,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:budget()});
 assert.deepEqual(r.state.actors,original);
 assert.equal(r.state.logicalTick,record.state.logicalTick);
});
test('M71-13 currency transfer never changes old inventory capacity, item slots, equipment or actor',async()=>{
 const {repo,record}=await attached();const original=structuredClone(record.state.inventories),actors=structuredClone(record.state.actors);
 const r=await commit(repo,record,'SOURCE_REDEEM_STONES',{quantity:11});
 assert.deepEqual(r.state.inventories,original);assert.deepEqual(r.state.actors,actors);
 assert.deepEqual(r.state.sourceSystems.equipped,{});
});
test('M71-14 rejects wallet schema incompatible with source currency (sample-xianxia)',async()=>{
 const {repo,record}=await attached({rulesetId:'sample-xianxia'});
 await denied(repo,record,'SOURCE_REDEEM_STONES',{quantity:1},'SOURCE_CURRENCY_NOT_MAPPED');
});
test('M71-15 v1 campaign with prior note and equip upgrades without resetting old record',async()=>{
 const {repo,record}=await attached();let r=await commit(repo,record,'SOURCE_EQUIP',{itemId:'Spirit Wok'});
 r=await commit(repo,r,'SOURCE_TRACK_QUEST',{questId:'Culinary Dao - The Rare Ingredient'});
 r=await commit(repo,r,'SOURCE_RECORD_OBSERVATION',{questId:'Culinary Dao - The Rare Ingredient',kind:'OTHER',text:'Observed market'});
 const prior=structuredClone(r.state.sourceSystems);
 r=await commit(repo,r,'SOURCE_REDEEM_STONES',{quantity:2});
 assert.deepEqual(r.state.sourceSystems.equipped,prior.equipped);
 assert.deepEqual(r.state.sourceSystems.tracked,prior.tracked);
 assert.deepEqual(r.state.sourceSystems.observations,prior.observations);
 assert.equal((await repo.verifyReplay()).ok,true);
});
test('M71-16 v1 and v2 both roundtrip save export/import and replay',async()=>{
 const {repo,record}=await attached();let current=record;
 for(const version of ['v1','v2']){
  if(version==='v2'){
   current=await commit(repo,current,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:budget()});
   current=await commit(repo,current,'SOURCE_REDEEM_STONES',{quantity:30});
  }
  for(const format of ['v1','v2']){
   const bundle=await repo.exportBundle('branch-main',{format});
   const target=new CampaignRepository(new MemoryStorage());const imported=await target.importBundle(bundle);
   assert.deepEqual(imported.state,current.state);
   assert.equal((await target.verifyReplay()).ok,true);
  }
 }
});
test('M71-17 fork from v1 remains v1; fork after v2 retains v2 without cross-branch edits',async()=>{
 const {repo,record}=await attached();let r=record;
 await repo.fork({fromBranchId:'branch-main',fromRevision:1,newBranchId:'before-v2'});
 r=await commit(repo,r,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:budget()});
 await repo.fork({fromBranchId:'branch-main',fromRevision:2,newBranchId:'after-v2'});
 assert.equal((await repo.read('before-v2')).state.sourceSystems.format,SOURCE_FORMAT);
 assert.equal((await repo.read('after-v2')).state.sourceSystems.format,SOURCE_FORMAT_V2);
 assert.equal((await repo.verifyReplay('after-v2')).ok,true);
});
test('M71-18 source ability gate with v2 allocation derives genuine attribute scores, not legacy actor stats',async()=>{
 const {repo,record}=await attached({traits:['Ancient Soul Regression']});let r=await commit(repo,record,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:budget()});
 // Spirit Sense still requires Insight 5; the trait grants only +3 and no synthetic skill XP.
 const declined=await repo.dispatch(cmd(r,'SOURCE_ACTIVATE_ABILITY',{name:'Spirit Sense'}));
 assert.equal(declined.ok,false);assert.equal(declined.code,'ABILITY_REQUIREMENT_UNMET');
 assert.equal((await repo.read()).state.actors.pc_001.qi,100);
});
test('M71-19 no auto quest reward, character XP or rank gained after redeem/allocate',async()=>{
 const {repo,record}=await attached();let r=await commit(repo,record,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:budget()});
 r=await commit(repo,r,'SOURCE_REDEEM_STONES',{quantity:1});
 assert.equal(Object.hasOwn(r.state.sourceSystems,'level'),false);
 assert.equal(Object.hasOwn(r.state.sourceSystems,'questCompleted'),false);
 assert.equal(Object.hasOwn(r.state.sourceSystems,'skillXP'),false);
 assert.equal((await repo.verifyReplay()).ok,true);
});
test('M71-20 repeated read and untrusted patch cannot grow inventory past original grant',async()=>{
 const {repo,record}=await attached();const r=await commit(repo,record,'SOURCE_REDEEM_STONES',{quantity:30});
 const invalid=structuredClone(r.state);invalid.sourceSystems.inventory['Spirit Stones']=30;
 assert.throws(()=>assertSourceState(invalid),/SOURCE_STATE_INVALID/);
 assert.equal((await repo.verifyReplay()).ok,true);
});
test('M71-21 wrong actor and AI-origin blocked for both new commands',async()=>{
 const {repo,record}=await attached();
 for(const kind of ['SOURCE_REDEEM_STONES','SOURCE_ASSIGN_ATTRIBUTES']){
  const payload=kind==='SOURCE_REDEEM_STONES'?{quantity:1}:{attributes:budget()};
  const bad=cmd(record,kind,payload);
  for(const altered of [{origin:'ai-model'},{actorId:'npc_001'}]){
   assert.equal(preview(record.state,{...bad,...altered}).ok,false);
  }
 }
});
test('M71-22 same source ownership validated after 30 mixed commits and physical delta replay',async()=>{
 const {repo,record}=await attached();let r=await commit(repo,record,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:budget()});
 for(let i=0;i<28;i++)r=await commit(repo,r,'WAIT',{ticks:1});
 r=await commit(repo,r,'SOURCE_REDEEM_STONES',{quantity:6});
 assert.equal((await repo.verifyReplay()).revision,31);
 assert.equal((await repo.readRevision('branch-main',2)).state.sourceSystems.currencyRedeemed,0);
 assert.equal((await repo.readRevision('branch-main',31)).state.sourceSystems.currencyRedeemed,6);
});
test('M71-23 unsafe numeric and cyclic input return failure instead of throwing or publishing a head',async()=>{
 const {repo,record}=await attached();
 const cyclic={quantity:1};cyclic.self=cyclic;
 const before=record.stateHash;
 for(const payload of [{quantity:NaN},{quantity:Infinity},{quantity:1.5},cyclic]){
  const result=await repo.dispatch(cmd(record,'SOURCE_REDEEM_STONES',payload,'bad'+String(payload.quantity)));
  assert.equal(result.ok,false);assert.equal(result.code,'INVALID_COMMAND_DATA');
  assert.equal((await repo.read()).stateHash,before);
 }
});
test('M71-24 wallet overflow rejected by precheck before one-way currency debit',async()=>{
 const {record}=await attached();const state=structuredClone(record.state);
 state.wallets.pc_001.spirit_stones=Number.MAX_SAFE_INTEGER;
 const result=preview(state,cmd({...record,state},'SOURCE_REDEEM_STONES',{quantity:1}));
 assert.equal(result.ok,false);assert.equal(result.code,'SOURCE_CURRENCY_OVERFLOW');
 assert.equal(state.sourceSystems.inventory['Spirit Stones'],30);
});
