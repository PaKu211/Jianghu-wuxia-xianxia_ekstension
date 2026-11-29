import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,clone} from '../src/core/crypto.js';
import {CREATOR_CUSTOM_ITEM_LIMIT,CREATOR_ITEM_SLOTS,CREATOR_BONUS_VARIABLES,validateCreatorPayload,previewCreatorCommand,applyCreatorCommand,creatorToolsView,assertCreatorState} from '../src/creator/creator-tools.js';
import {REGISTRY} from '../src/source-systems/data/public-registry.js';

const custom=(itemId='Pocket talisman',extra={})=>({itemId,description:'',slot:'accessory',bonuses:[],quantity:1,...extra});
const edit=(kind,payload)=>({kind,payload,actorId:'pc_001',origin:'manual-ui'});
async function fixture(){
 const repo=new CampaignRepository(new MemoryStorage());let r=await repo.create({campaignId:'creator-core-boundaries'});
 const c={...edit('SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:[]}),commandId:'source_attach',campaignId:r.state.campaignId,branchId:r.state.branchId,expectedRevision:r.state.revision};
 assert.equal((await repo.dispatch(c)).ok,true);return (await repo.read()).state;
}
function perform(state,kind,payload){const c=edit(kind,payload),gate=previewCreatorCommand(state,c),next=clone(state);applyCreatorCommand(next,c,gate);next.revision++;assertCreatorState(next);return next;}

test('CREATOR-CORE01 schema validation preserves typed user values and rejects coercion, malformed bonuses and prototype keys',()=>{
 for(const key of ['currency','resource'])for(const value of [['copper'],['hp'],{toString(){return 'hp';}},null,true,7]){
  const kind=key==='currency'?'CREATOR_CURRENCY':'CREATOR_RESOURCE';assert.throws(()=>validateCreatorPayload(kind,{[key]:value,operation:'set',amount:1}));
 }
 for(const p of [custom('__proto__'),custom('prototype'),custom('constructor'),custom(' x '),custom('a\nb'),custom('x'.repeat(81)),custom('Healing Qi Pill'),custom('valid',{slot:'invented-slot'}),custom('valid',{quantity:1.5}),custom('valid',{description:'\0'}),custom('valid',{bonuses:[{type:'stat',variable:'damage',value:-1}]}),custom('valid',{bonuses:[{type:'resource',variable:'Qi',value:1},{type:'resource',variable:'Qi',value:2}]}),custom('valid',{bonuses:[{type:'skill',variable:'Insight',value:1,extra:0}]})])assert.throws(()=>validateCreatorPayload('CREATOR_DEFINE_ITEM',p));
 for(const itemId of ['toString','valueOf','hasOwnProperty','Pedang Langit 🌙'])assert.doesNotThrow(()=>validateCreatorPayload('CREATOR_DEFINE_ITEM',custom(itemId,{bonuses:[{type:'attribute',variable:'body',value:-4},{type:'resource',variable:'Qi',value:50}]})));
 assert.deepEqual(CREATOR_ITEM_SLOTS,[...new Set(Object.values(REGISTRY.itemTypes).map(i=>i.slot).filter(Boolean))].sort());
 assert.deepEqual(CREATOR_BONUS_VARIABLES.skill,Object.keys(REGISTRY.skills));
});

test('CREATOR-CORE02 stale or altered reducer gates cannot partly create definitions, currency or permissions',async()=>{
 const s=await fixture(),c=edit('CREATOR_DEFINE_ITEM',custom()),g=previewCreatorCommand(s,c);
 const changes=[{...g,revision:g.revision+1},{...g,next:g.next+1},{...g,adjustment:g.adjustment+1},{...g,definition:{...g.definition,description:'Changed after preview'}},{...g,command:{...g.command,payload:{...g.command.payload,quantity:200}}}];
 for(const gate of changes){const d=clone(s),before=canonical(d);assert.throws(()=>applyCreatorCommand(d,c,gate),/CREATOR_GATE_INVALID/);assert.equal(canonical(d),before);}
 const later=perform(s,'CREATOR_CURRENCY',{currency:'copper',operation:'set',amount:55}),before=canonical(later);assert.throws(()=>applyCreatorCommand(later,c,g),/CREATOR_GATE_INVALID/);assert.equal(canonical(later),before);
});

test('CREATOR-CORE03 UI projection detaches mutable item bonuses from canonical data and campaign definitions',async()=>{
 const s=perform(await fixture(),'CREATOR_DEFINE_ITEM',custom('Talisman',{bonuses:[{type:'resource',variable:'Qi',value:20}]})),before=canonical(s),catalogBefore=canonical(REGISTRY.itemTypes);
 const view=creatorToolsView(s),local=view.items.find(i=>i.itemId==='Talisman'),catalog=view.items.find(i=>!i.custom&&i.bonuses.length);
 local.bonuses[0].value=999;local.bonuses.push({type:'stat',variable:'damage',value:33});catalog.bonuses[0].value=888;
 assert.equal(canonical(s),before);assert.equal(canonical(REGISTRY.itemTypes),catalogBefore);
 assert.equal(creatorToolsView(null).available,false);assert.equal(creatorToolsView(s).items.find(i=>i.itemId==='Talisman').bonuses[0].value,20);
});

test('CREATOR-CORE04 custom definition capacity remains bounded while existing entries can be edited at capacity',async()=>{
 let s=await fixture();
 for(let n=0;n<CREATOR_CUSTOM_ITEM_LIMIT;n++)s=perform(s,'CREATOR_DEFINE_ITEM',custom(`Item ${n}`,{quantity:0}));
 const before=canonical(s);assert.throws(()=>previewCreatorCommand(s,edit('CREATOR_DEFINE_ITEM',custom('Overflow item'))),/CREATOR_CUSTOM_ITEM_LIMIT/);assert.equal(canonical(s),before);
 s=perform(s,'CREATOR_DEFINE_ITEM',custom('Item 0',{quantity:7,description:'Updated at capacity'}));assert.equal(s.sourceSystems.inventory['Item 0'],7);assert.equal(Object.keys(s.creatorTools.customItems).length,CREATOR_CUSTOM_ITEM_LIMIT);
 assert.equal(s.creatorTools.editCount,CREATOR_CUSTOM_ITEM_LIMIT+1);assert.equal(s.logicalTick,0);
});
