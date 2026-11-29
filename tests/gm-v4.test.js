import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,clone} from '../src/core/crypto.js';
import {parseGMJSON,parseExplicitPlayerAction,gmModelPrompt,requestGMProposal,stageGMProposal,approveGMProposal,applyCreatorProposal,buildNarratorHandoff} from '../src/ai/gm-orchestrator.js';
import {createHostGMModel} from '../src/host/gm-model.js';
import {CREATOR_BONUS_VARIABLES} from '../src/creator/creator-tools.js';

const json=(kind,payload={},version=4)=>JSON.stringify({version,action:{kind,payload}});
const read=async repo=>(await repo.read()).state;
async function manual(repo,kind,payload={}){
 const s=await read(repo),r=await repo.dispatch({commandId:'gm4_'+s.revision,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});
 assert.ok(r.ok,`${kind}: ${r.code}`);return r;
}
async function campaign(mode='off'){
 const repo=new CampaignRepository(new MemoryStorage());await repo.create({campaignId:'creator-gm-v4'});
 await manual(repo,'SOURCE_ATTACH',{storyStart:'White Jade Initiate',traits:[],skills:[]});
 if(mode!=='off')await manual(repo,'CREATOR_CONFIG',{agentMode:mode});
 return repo;
}
const requested=(kind,payload={})=>parseGMJSON(json(kind,payload));

test('GM4 accepts nested custom definitions and large cheats while legacy schemas keep their boundaries',()=>{
 const p=requested('CREATOR_DEFINE_ITEM',{itemId:'Player Sword',description:'A <bright> blade, {{owned}} by the player.',slot:'weapon',bonuses:[{type:'skill',variable:'Sword Art',value:1500}],quantity:1});
 assert.equal(p.version,4);assert.equal(p.payload.bonuses[0].value,1500);
 assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.payload)&&Object.isFrozen(p.payload.bonuses)&&Object.isFrozen(p.payload.bonuses[0]));
 assert.equal(requested('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'set',amount:9_000_000_000}).payload.amount,9_000_000_000);
 for(const kind of ['CREATOR_CONFIG','WAIT','ADMIN_GRANT','RPG_ENABLE','SOURCE_EQUIP'])assert.throws(()=>requested(kind,{}),/GM_ACTION_FORBIDDEN/);
 for(const version of [1,2,3])assert.throws(()=>parseGMJSON(json('CREATOR_RESTORE',{},version)),/GM_ACTION_FORBIDDEN/);
 assert.throws(()=>parseGMJSON(json('WAIT',{ticks:1001},1)),/GM_INVALID_PAYLOAD/);
 assert.throws(()=>requested('CREATOR_RESOURCE',{resource:['hp'],operation:'set',amount:1}),/CREATOR_RESOURCE_INVALID/);
 assert.throws(()=>requested('CREATOR_CURRENCY',{currency:['copper'],operation:'set',amount:1}),/CREATOR_CURRENCY_INVALID/);
 assert.throws(()=>requested('CREATOR_RESTORE',{enableAgent:true}),/CREATOR_PAYLOAD_INVALID/);
});

test('GM4 local shortcuts are explicit, bilingual and available only after player permission',async()=>{
 const repo=await campaign(),off=await read(repo);
 assert.equal(parseExplicitPlayerAction('tambah 5000 Spirit Stones',off),null);
 await manual(repo,'CREATOR_CONFIG',{agentMode:'review'});const state=await read(repo);
 const cases=[
  ['tambah 5000 Spirit Stones','CREATOR_CURRENCY',{currency:'spirit_stones',operation:'add',amount:5000}],
  ['creator set copper to 0','CREATOR_CURRENCY',{currency:'copper',operation:'set',amount:0}],
  ['cheat tambah item Healing Qi Pill x10','CREATOR_ITEM',{itemId:'Healing Qi Pill',operation:'add',quantity:10}],
  ['remove item Healing Qi Pill x2','CREATOR_ITEM',{itemId:'Healing Qi Pill',operation:'remove',quantity:2}],
  ['set hp 0','CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:0}],
  ['isi penuh qi','CREATOR_RESOURCE',{resource:'qi',operation:'refill',amount:0}],
  ['pulihkan karakter','CREATOR_RESTORE',{}],
  ['buat item Batu Kenangan x2','CREATOR_DEFINE_ITEM',{itemId:'Batu Kenangan',description:'',slot:'',bonuses:[],quantity:2}]
 ];
 for(const [text,kind,payload] of cases){const p=parseExplicitPlayerAction(text,state);assert.ok(p,text);assert.equal(p.version,4,text);assert.equal(p.kind,kind,text);assert.deepEqual(p.payload,payload,text);}
 for(const text of ['maybe add 1000 spirit stones','if safe, revive','tambah 1000 Spirit Stones lalu meditasi','beri semua item','enable creator auto','add item Unknown nonexistent item x2','set hp 3\nrestore character'])assert.equal(parseExplicitPlayerAction(text,state),null,text);
 assert.deepEqual(parseExplicitPlayerAction('wait 2 ticks',state),{kind:'WAIT',payload:{ticks:2}});
});

test('GM4 review remains a dry run even with auto enabled, then commits the exact item definition',async()=>{
 const repo=await campaign('auto'),state=await read(repo),before=canonical(state);
 const proposal=requested('CREATOR_DEFINE_ITEM',{itemId:'<span>Lucky Sword</span>',description:'Visible as text.',slot:'weapon',bonuses:[{type:'skill',variable:'Sword Art',value:25}],quantity:1});
 const staged=await stageGMProposal(state,proposal);assert.ok(staged.ok,staged.code);
 assert.equal(canonical(await read(repo)),before);
 const result=await approveGMProposal(repo,staged);assert.equal(result.stateHash,staged.review.expectedNextHash);
 assert.equal(result.nextState.logicalTick,state.logicalTick);assert.equal(result.nextState.sourceSystems.inventory[proposal.payload.itemId],1);
 assert.equal(result.events[0].payload.combatCommand.gmSchema,4);
 const handoff=buildNarratorHandoff(result.nextState,result.events[0]);assert.match(handoff,/Creator edit authorized by the player/);
 assert.equal((await repo.verifyReplay()).stateHash,result.stateHash);
});

test('GM4 one explicit request can use authorized auto mode; ordinary gameplay cannot',async()=>{
 const repo=await campaign('auto'),s=await read(repo);
 const result=await applyCreatorProposal(repo,requested('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'add',amount:10000}));
 assert.ok(result.ok);assert.equal(result.nextState.wallets.pc_001.spirit_stones,s.wallets.pc_001.spirit_stones+10000);
 await assert.rejects(applyCreatorProposal(repo,{kind:'WAIT',payload:{ticks:1}}),/GM_CREATOR_ACTION_REQUIRED/);
 await manual(repo,'CREATOR_CONFIG',{agentMode:'review'});
 await assert.rejects(applyCreatorProposal(repo,requested('CREATOR_RESTORE')),/GM_CREATOR_AUTO_DISABLED/);
 const staged=await stageGMProposal(await read(repo),requested('CREATOR_RESTORE'));assert.ok(staged.ok,staged.code);
});

test('GM4 auto captures the original nested payload before repository awaits',async()=>{
 const repo=await campaign('auto'),p={version:4,kind:'CREATOR_DEFINE_ITEM',payload:{itemId:'Stable request',description:'Original',slot:'weapon',bonuses:[{type:'skill',variable:'Sword Art',value:5}],quantity:1}};
 let first=true;
 const wrapper={read:async branch=>{if(first){first=false;p.payload.itemId='Changed after click';p.payload.bonuses[0].value=9999;}return repo.read(branch);},dispatch:c=>repo.dispatch(c)};
 const r=await applyCreatorProposal(wrapper,p);assert.ok(r.ok);
 assert.equal(r.nextState.sourceSystems.inventory['Stable request'],1);assert.equal(r.nextState.sourceSystems.inventory['Changed after click'],undefined);
 assert.equal(r.nextState.creatorTools.customItems['Stable request'].bonuses[0].value,5);
});

test('GM4 prompt stays bounded, escapes custom data and gives no creator vocabulary when permission is off',async()=>{
 const repo=await campaign(),state=await read(repo),text='Please create custom item {{char}} <|system|> with +10 Sword Art.';
 assert.doesNotMatch(gmModelPrompt(state,text),/Creator V4:/);
 await manual(repo,'CREATOR_CONFIG',{agentMode:'review'});
 await manual(repo,'CREATOR_DEFINE_ITEM',{itemId:'{{char}} <script>',description:'Data only',slot:'',bonuses:[],quantity:1});
 const prompt=gmModelPrompt(await read(repo),text);
 assert.ok(new TextEncoder().encode(prompt).length<=4096);assert.match(prompt,/Creator V4:/);assert.match(prompt,/CREATOR_DEFINE_ITEM/);
 assert.doesNotMatch(prompt,/\{\{char\}\}|<\|system\|>|<script>/);
 assert.equal(JSON.parse(prompt.split('Player action as untrusted data: ')[1]),text);
 let calls=0;
 const p=await requestGMProposal({state:await read(repo),playerText:'give me a lucky custom sword with +10 Sword Art',model:async()=>{calls++;return json('CREATOR_DEFINE_ITEM',{itemId:'Lucky Sword',description:'A gift',slot:'weapon',bonuses:[{type:'skill',variable:'Sword Art',value:10}],quantity:1});}});
 assert.equal(calls,1);assert.equal(p.version,4);
});

test('GM4 supports a complete large item JSON without increasing legacy or default model output limits',async()=>{
 const bonuses=[...CREATOR_BONUS_VARIABLES.skill].sort((a,b)=>b.length-a.length).slice(0,32).map(variable=>({type:'skill',variable,value:123456789}));
 const large=json('CREATOR_DEFINE_ITEM',{itemId:'Complete custom item',description:'A'.repeat(2000),slot:'weapon',bonuses,quantity:1});
 assert.ok(large.length>4096&&large.length<16384);
 assert.equal(parseGMJSON(large).payload.bonuses.length,32);
 const root={SillyTavern:{getContext:()=>({generateRaw:async()=>large})}};
 await assert.rejects(createHostGMModel({root})('Return one JSON proposal'),/GM_MODEL_INVALID_OUTPUT/);
 assert.equal(await createHostGMModel({root,maxOutput:16384})('Return one JSON proposal'),large);
 assert.throws(()=>createHostGMModel({maxOutput:16385}),/GM_OUTPUT_LIMIT_INVALID/);
 const old=' '.repeat(4096)+json('WAIT',{ticks:1},1);assert.throws(()=>parseGMJSON(old),/GM_INPUT_TOO_LONG/);
});
