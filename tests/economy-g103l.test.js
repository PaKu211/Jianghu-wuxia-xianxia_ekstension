import test from 'node:test';
import assert from 'node:assert/strict';
import {applySourcePurchase,SHOP_MERCHANT,SHOP_FORMAT,COMPACT_SHOP_FORMAT,shopStock} from '../src/source-systems/acquisition.js';
import {SOURCE_SHA256} from '../src/source-systems/data/public-registry.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {localFactionPatronage,recordPurchase,emptyEconomyLedger} from '../src/world/faction-economy.js';
import {observeLife,localLife} from '../src/world/life.js';
const itemId='Healing Qi Pill',cmd={kind:'SOURCE_PURCHASE_ITEM',actorId:'pc_001',origin:'manual-ui',payload:{merchant:SHOP_MERCHANT,itemId,quantity:1}},gate={total:15,tick:1};
const fixture=()=>({logicalTick:0,wallets:{pc_001:{spirit_stones:100}},sourceSystems:{inventory:{}},actors:{pc_001:{locationId:'Spirit Herb Market',areaId:'Main Market'}},rulesetId:'murim-starter'});
function unchanged(s,fn,pattern){const before=structuredClone(s);assert.throws(fn,pattern);assert.deepEqual(s,before);}
test('G103L-01 retail rejects wrong price, stale tick, missing profile and insufficient balance without mutation',()=>{
 const s=fixture();unchanged(s,()=>applySourcePurchase(s,cmd,{...gate,total:-15}),/SOURCE_SHOP_GATE_INVALID/);unchanged(s,()=>applySourcePurchase(s,cmd,{...gate,tick:2}),/SOURCE_SHOP_GATE_INVALID/);
 s.wallets.pc_001.spirit_stones=1;unchanged(s,()=>applySourcePurchase(s,cmd,gate),/SOURCE_SHOP_GATE_INVALID/);delete s.sourceSystems;unchanged(s,()=>applySourcePurchase(s,cmd,gate),/SOURCE_SHOP_GATE_INVALID/);
});
test('G103L-02 inventory overflow and compact count overflow cannot debit wallet or mutate ledger',()=>{
 const s=fixture();s.sourceSystems.inventory[itemId]=Number.MAX_SAFE_INTEGER;unchanged(s,()=>applySourcePurchase(s,cmd,gate),/INVALID_INTEGER/);
 s.sourceSystems.inventory[itemId]=0;s.sourceAcquisition={format:COMPACT_SHOP_FORMAT,sourceHash:SOURCE_SHA256,records:Number.MAX_SAFE_INTEGER,counts:{[itemId]:0},cycle:0,cycleBought:{[itemId]:0},lastTick:null,productionRevenue:0};unchanged(s,()=>applySourcePurchase(s,cmd,gate),/INVALID_INTEGER/);
});
test('G103L-03 successful direct purchase preserves historical row and stock',()=>{
 const s=fixture();applySourcePurchase(s,cmd,gate);assert.deepEqual(s.sourceAcquisition,{format:SHOP_FORMAT,sourceHash:SOURCE_SHA256,purchases:[{merchant:SHOP_MERCHANT,itemId,quantity:1,total:15,tick:1}]});assert.equal(s.wallets.pc_001.spirit_stones,85);assert.equal(s.sourceSystems.inventory[itemId],1);assert.equal(shopStock(s,itemId),5);
});
test('G103L-04 zero NPC limit and invalid location yield empty projection; economy remains read only',()=>{
 const s=fixture();assert.deepEqual(localScheduledNPCs(s,{limit:0}),[]);assert.ok(localScheduledNPCs(s).some(n=>n.name===SHOP_MERCHANT));s.actors.pc_001.locationId='constructor';assert.deepEqual(localFactionPatronage(s),[]);s.economyLedger=emptyEconomyLedger();const copy=structuredClone(s);const ledger=recordPurchase(s,{itemId:'herb',currency:'copper',amount:5,quantity:1},1);assert.equal(ledger.spent.copper,5);assert.deepEqual(s,copy);
});
test('G103L-05 life observation fails explicitly when simulation is disabled',()=>{const s=fixture();assert.equal(localLife(s),null);unchanged(s,()=>observeLife(s,{name:SHOP_MERCHANT,epoch:0,goal:'WORK',locationId:'Spirit Herb Market',areaId:'Main Market'}),/WORLD_LIFE_NOT_ENABLED/);});
import {initialState} from '../src/core/rulesets.js';
import {apply,preview} from '../src/core/kernel.js';
test('G103L-06 canonical observation rejects array ID while historical untrack remains replayable',async()=>{
 let s=await initialState();const make=(kind,payload)=>({kind,payload,actorId:'pc_001',origin:'manual-ui',commandId:`g103l-${s.revision}`,campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision});
 const quest='Culinary Dao - The Rare Ingredient';for(const [kind,payload] of [['SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:[]}],['SOURCE_TRACK_QUEST',{questId:quest}]]){const r=await apply(s,make(kind,payload));assert.ok(r.ok,r.code);s=r.nextState;}
 for(const [kind,payload,code] of [['SOURCE_RECORD_OBSERVATION',{questId:[quest],kind:'OTHER',text:'Test'},'SOURCE_OBSERVATION_INVALID']]){const c=make(kind,payload);assert.equal(preview(s,c).code,code);const r=await apply(s,c);assert.equal(r.ok,false);assert.equal(r.events.length,0);assert.deepEqual(r.nextState,s);}
 const r=await apply(s,make('SOURCE_UNTRACK_QUEST',{questId:[quest]}));assert.ok(r.ok,r.code);assert.deepEqual(r.nextState.sourceSystems.tracked,{});
});
