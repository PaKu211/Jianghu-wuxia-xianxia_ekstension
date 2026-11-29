import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {initialState} from '../src/core/rulesets.js';
import {apply,assertState,replay} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {sourceAbilityProfile} from '../src/source-systems/ability-profile.js';
import {rpgCombatModifiers} from '../src/source-systems/rpg-progression.js';
import {parseGMJSON,stageGMProposal,approveGMProposal,applyCreatorProposal,gmModelPrompt} from '../src/ai/gm-orchestrator.js';
import {readyRepository} from './fixtures/ability-v1.mjs';

const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const stateOf=async repo=>(await repo.read()).state;
function command(s,kind,payload={},overrides={}){
 return {commandId:`creator_review_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...overrides};
}
async function execute(repo,kind,payload={},overrides={}){
 const before=await stateOf(repo),result=await repo.dispatch(command(before,kind,payload,overrides));
 assert.equal(result.ok,true,`${kind}: ${result.code}`);
 assert.deepEqual(await replay(before,result.events),result.nextState);
 return result;
}
async function reject(s,kind,payload={},overrides={}){
 const before=canonical(s),r=await apply(s,command(s,kind,payload,overrides));
 assert.equal(r.ok,false,`${kind} unexpectedly accepted ${JSON.stringify(payload)}`);
 assert.deepEqual(r.events,[]);assert.equal(canonical(r.nextState),before);assert.equal(canonical(s),before);
 return r;
}
async function fixture({rpg=false,recovery=false}={}){
 const repo=new CampaignRepository(new MemoryStorage());await repo.create({campaignId:'creator-independent-review'});
 const p=getCharacterStart('White Jade Initiate');
 await execute(repo,'CHARACTER_CREATE',{storyStart:p.name,displayName:'Independent creator review',traits:[...p.requiredTraits],skills:[],attributes:{...attrs},locationId:p.locationId,areaId:p.areaId});
 if(rpg||recovery)await execute(repo,'RPG_ENABLE');
 if(recovery)await execute(repo,'RESOURCE_RECOVERY_ENABLE');
 return repo;
}
const item=(itemId,operation,quantity)=>({itemId,operation,quantity});
const cash=(operation,amount)=>({currency:'spirit_stones',operation,amount});
const resource=(resource,operation,amount)=>({resource,operation,amount});
const proposal=(kind,payload={})=>parseGMJSON(JSON.stringify({version:4,action:{kind,payload}}));
const custom=(itemId,quantity=1)=>({itemId,description:'Player-authored equipment; no scripts run.',slot:'weapon',bonuses:[{type:'attribute',variable:'body',value:2},{type:'stat',variable:'damage',value:11}],quantity});
async function legacyProfile(){
 const s=await initialState(),r=await apply(s,command(s,'SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:[]}));
 assert.equal(r.ok,true,r.code);return r.nextState;
}

test('CREATOR-REVIEW01 first creative edit on a legacy campaign has semantic replay, zero elapsed time and no RNG',async()=>{
 const s=await legacyProfile(),c=command(s,'CREATOR_CURRENCY',cash('add',123456789));
 const r=await apply(s,c);assert.equal(r.ok,true,r.code);assertState(r.nextState);
 assert.equal(r.nextState.logicalTick,s.logicalTick);assert.equal(r.nextState.wallets.pc_001.spirit_stones,s.wallets.pc_001.spirit_stones+123456789);
 assert.equal(r.receipt.dice,null);assert.ok(r.events[0].payload.combatCommand);assert.deepEqual(await replay(s,r.events),r.nextState);
 assert.deepEqual(r.nextState.actors,s.actors);assert.deepEqual(r.nextState.inventories,s.inventories);
});

test('CREATOR-REVIEW02 gifted consumables remain usable after consume, remove, zero and regrant',async()=>{
 const repo=await fixture(),origin=clone((await stateOf(repo)).characterStart);
 await execute(repo,'CREATOR_ITEM',item('Healing Qi Pill','set',7));
 await execute(repo,'CREATOR_RESOURCE',resource('hp','remove',30));
 await execute(repo,'SOURCE_CONSUME_ITEM',{itemId:'Healing Qi Pill'});
 assert.equal((await stateOf(repo)).sourceSystems.inventory['Healing Qi Pill'],6);
 await execute(repo,'CREATOR_ITEM',item('Healing Qi Pill','remove',6));
 assert.equal(Object.hasOwn((await stateOf(repo)).sourceSystems.inventory,'Healing Qi Pill'),false);
 await execute(repo,'CREATOR_ITEM',item('Healing Qi Pill','add',2));
 await execute(repo,'SOURCE_CONSUME_ITEM',{itemId:'Healing Qi Pill'});
 await execute(repo,'CREATOR_ITEM',item('Healing Qi Pill','set',0));
 await execute(repo,'CREATOR_ITEM',item('Healing Qi Pill','set',3));
 const s=await stateOf(repo);assert.equal(s.sourceSystems.inventory['Healing Qi Pill'],3);assert.equal(s.sourceConsumables.used['Healing Qi Pill'],2);
 assert.deepEqual(s.characterStart,origin);assert.equal((await repo.verifyReplay()).ok,true);
});

test('CREATOR-REVIEW03 item Spirit Stones and wallet stones remain distinct across redemption and later edits',async()=>{
 const repo=await fixture(),original=(await stateOf(repo)).wallets.pc_001.spirit_stones;
 await execute(repo,'CREATOR_ITEM',item('Spirit Stones','add',13));
 await execute(repo,'SOURCE_REDEEM_STONES',{quantity:9});
 await execute(repo,'CREATOR_ITEM',item('Spirit Stones','set',0));
 await execute(repo,'CREATOR_ITEM',item('Spirit Stones','add',11));
 await execute(repo,'SOURCE_REDEEM_STONES',{quantity:11});
 const s=await stateOf(repo);assert.equal(s.wallets.pc_001.spirit_stones,original+20);assert.equal(s.sourceSystems.inventory['Spirit Stones'],undefined);assert.equal(s.sourceSystems.currencyRedeemed,20);
 await execute(repo,'CREATOR_CURRENCY',cash('remove',20));assert.equal((await stateOf(repo)).wallets.pc_001.spirit_stones,original);
 assert.equal((await repo.verifyReplay()).ok,true);
});

test('CREATOR-REVIEW04 custom equipment executes bonuses, updates in place and auto-unequips at zero quantity',async()=>{
 const repo=await fixture({rpg:true}),before=await stateOf(repo),baseProfile=sourceAbilityProfile(before),baseMod=rpgCombatModifiers(before);
 const name='<img src=x onerror=alert(1)>',definition={...custom(name),description:'{{char}} <script>alert("data only")</script>\nCustom player item.'};
 await execute(repo,'CREATOR_DEFINE_ITEM',definition);await execute(repo,'SOURCE_EQUIP',{itemId:name});
 let s=await stateOf(repo);assert.equal(s.sourceSystems.equipped.weapon,name);assert.equal(sourceAbilityProfile(s).attributes.body,baseProfile.attributes.body+2);assert.ok(rpgCombatModifiers(s).physicalDamage>=baseMod.physicalDamage+11);
 assert.equal(sourceAbilityProfile(s,{permanent:true}).attributes.body,sourceAbilityProfile(before,{permanent:true}).attributes.body);
 await execute(repo,'CREATOR_DEFINE_ITEM',{...definition,bonuses:[{type:'attribute',variable:'body',value:6},{type:'stat',variable:'damage',value:19}]});
 s=await stateOf(repo);assert.equal(sourceAbilityProfile(s).attributes.body,baseProfile.attributes.body+6);assert.ok(rpgCombatModifiers(s).physicalDamage>=baseMod.physicalDamage+19);
 await execute(repo,'CREATOR_ITEM',item(name,'set',0));s=await stateOf(repo);assert.equal(s.sourceSystems.equipped.weapon,undefined);assert.deepEqual(rpgCombatModifiers(s),baseMod);
 assert.deepEqual(s.characterStart,before.characterStart);assert.deepEqual(s.sourceSystems.progression,before.sourceSystems.progression);assert.deepEqual(s.sourceSystems.training,before.sourceSystems.training);
 assert.equal((await repo.verifyReplay()).ok,true);
});

test('CREATOR-REVIEW05 definition slot changes preserve inventory and remove the obsolete equipped slot',async()=>{
 const repo=await fixture({rpg:true}),name='A'.repeat(80);await execute(repo,'CREATOR_DEFINE_ITEM',custom(name,2));await execute(repo,'SOURCE_EQUIP',{itemId:name});
 await execute(repo,'CREATOR_DEFINE_ITEM',{...custom(name,2),slot:'body',bonuses:[{type:'stat',variable:'armor',value:7}]});
 let s=await stateOf(repo);assert.equal(s.sourceSystems.equipped.weapon,undefined);assert.equal(s.sourceSystems.inventory[name],2);
 await execute(repo,'SOURCE_EQUIP',{itemId:name});s=await stateOf(repo);assert.equal(s.sourceSystems.equipped.body,name);assert.ok(rpgCombatModifiers(s).armor>=7);assert.equal((await repo.verifyReplay()).ok,true);
});

test('CREATOR-REVIEW06 zero-tick death, revival and refill preserve earned progression and recovery counters',async()=>{
 const repo=await fixture({recovery:true}),before=await stateOf(repo);
 for(const name of ['hp','qi','willpower','meridians'])await execute(repo,'CREATOR_RESOURCE',resource(name,'set',0));
 let s=await stateOf(repo);assert.equal(s.actors.pc_001.alive,false);assert.equal(s.rpgProgression.willpower,0);
 await execute(repo,'CREATOR_RESTORE');s=await stateOf(repo);
 assert.equal(s.actors.pc_001.alive,true);assert.equal(s.actors.pc_001.hp,s.actors.pc_001.maxHp);assert.equal(s.actors.pc_001.qi,s.actors.pc_001.maxQi);assert.equal(s.rpgProgression.willpower,s.rpgProgression.maxWillpower);assert.equal(s.actors.pc_001.meridianIntegrity,100);
 assert.equal(s.logicalTick,before.logicalTick);for(const field of ['fullRests','stonesConsumed','victories','hpRecovered','qiRecovered'])assert.equal(s.resourceRecovery[field],before.resourceRecovery[field],field);
 assert.deepEqual(s.sourceSystems.progression,before.sourceSystems.progression);assert.deepEqual(s.sourceSystems.training,before.sourceSystems.training);assert.deepEqual(s.characterStart,before.characterStart);
 assert.equal(s.rpgProgression.meditationDepth,before.rpgProgression.meditationDepth);assert.equal((await repo.verifyReplay()).ok,true);
});

test('CREATOR-REVIEW07 malformed or overflowing edits are atomic including nested hostile JSON',async()=>{
 const repo=await fixture({rpg:true});await execute(repo,'CREATOR_CURRENCY',cash('set',Number.MAX_SAFE_INTEGER));let s=await stateOf(repo);
 await reject(s,'CREATOR_CURRENCY',cash('add',1));await reject(s,'CREATOR_CURRENCY',cash('set',-1));await reject(s,'CREATOR_CURRENCY',cash('set',1.5));
 for(const bad of [Number.MAX_SAFE_INTEGER+1,NaN,Infinity,-0])await reject(s,'CREATOR_CURRENCY',cash('set',bad));
 for(const kind of ['CREATOR_ITEM','CREATOR_CURRENCY','CREATOR_RESOURCE','CREATOR_CONFIG','CREATOR_RESTORE','CREATOR_DEFINE_ITEM'])await reject(s,kind,{extra:true});
 for(const key of ['__proto__','constructor','prototype']){
  await reject(s,'CREATOR_DEFINE_ITEM',custom(key));await reject(s,'CREATOR_ITEM',item(key,'set',1));
  await reject(s,'CREATOR_DEFINE_ITEM',{...custom('Hostile key'),bonuses:[{type:'attribute',variable:key,value:1}]});
 }
 await reject(s,'CREATOR_DEFINE_ITEM',custom('Healing Qi Pill'));
 await reject(s,'CREATOR_DEFINE_ITEM',custom('A'.repeat(81)));
 await reject(s,'CREATOR_DEFINE_ITEM',{...custom('Nested JSON'),bonuses:[{type:'stat',variable:'damage',value:1,execute:'evil'}]});
 await reject(s,'CREATOR_DEFINE_ITEM',JSON.parse('{"itemId":"Nested JSON","description":"x","slot":"weapon","quantity":1,"bonuses":[],"__proto__":{"polluted":true}}'));
 assert.equal(Object.prototype.polluted,undefined);
 await reject(s,'CREATOR_RESOURCE',resource('hp','set',s.actors.pc_001.maxHp+1));await reject(s,'CREATOR_RESOURCE',resource('willpower','set',s.rpgProgression.maxWillpower+1));
 await reject(s,'CREATOR_ITEM',item('Healing Qi Pill','remove',1));
 await reject(s,'CREATOR_CURRENCY',cash('set',4),{actorId:'npc_001'});await reject(s,'CREATOR_CURRENCY',cash('set',4),{origin:'ai-model'});
});

test('CREATOR-REVIEW08 large item quantities exceed old catalog cap without truncation or lost integer precision',async()=>{
 const repo=await fixture();await execute(repo,'CREATOR_ITEM',item('Healing Qi Pill','set',1_000_000_001));await execute(repo,'CREATOR_ITEM',item('Healing Qi Pill','remove',1_000_000_000));
 assert.equal((await stateOf(repo)).sourceSystems.inventory['Healing Qi Pill'],1);
 await execute(repo,'CREATOR_ITEM',item('Healing Qi Pill','set',Number.MAX_SAFE_INTEGER));const s=await stateOf(repo);
 assert.equal(s.sourceSystems.inventory['Healing Qi Pill'],Number.MAX_SAFE_INTEGER);await reject(s,'CREATOR_ITEM',item('Healing Qi Pill','add',1));
 assert.equal((await repo.verifyReplay()).ok,true);
});

test('CREATOR-REVIEW09 rehashing an unauthorized outcome does not bypass semantic replay',async()=>{
 const s=await legacyProfile(),r=await apply(s,command(s,'CREATOR_CURRENCY',cash('add',100)));assert.equal(r.ok,true,r.code);
 const e=clone(r.events[0]);delete e.eventHash;
 const patch=e.payload.changes.find(p=>p.path.join('.')==='wallets.pc_001.spirit_stones');assert.ok(patch);patch.value+=1;
 await assert.rejects(replay(s,[await sealEvent(e)]),/SEMANTIC_REPLAY_DRIFT/);
 const missing=clone(r.events[0]);delete missing.eventHash;delete missing.payload.combatCommand;
 await assert.rejects(replay(s,[await sealEvent(missing)]),/SEMANTIC_REPLAY_DRIFT/);
});

test('CREATOR-REVIEW10 V4 is separate from historical action vocabularies and cannot change its own permission',async()=>{
 const p=proposal('CREATOR_CURRENCY',cash('add',2000000));assert.equal(p.version,4);assert.equal(p.payload.amount,2000000);
 for(const version of [1,2,3])assert.throws(()=>parseGMJSON(JSON.stringify({version,action:{kind:'CREATOR_CURRENCY',payload:cash('add',4)}})),/GM_ACTION_FORBIDDEN/);
 for(const kind of ['CREATOR_CONFIG','WAIT','ADMIN_GRANT','RPG_ENABLE','CHARACTER_CREATE'])assert.throws(()=>proposal(kind,kind==='CREATOR_CONFIG'?{agentMode:'auto'}:{}),/GM_ACTION_FORBIDDEN/);
 const repo=await fixture();let s=await stateOf(repo),staged=await stageGMProposal(s,p);assert.equal(staged.ok,false);assert.equal((await repo.read()).stateHash,await hashObject(s));
 await execute(repo,'CREATOR_CONFIG',{agentMode:'review'});s=await stateOf(repo);staged=await stageGMProposal(s,p);assert.equal(staged.ok,true,staged.code);assert.equal(staged.command.gmSchema,4);assert.equal(staged.review.dice,null);
 assert.equal((await repo.read()).stateHash,await hashObject(s));await assert.rejects(applyCreatorProposal(repo,p),/GM_CREATOR_AUTO_DISABLED/);
 const committed=await approveGMProposal(repo,staged);assert.equal(committed.stateHash,staged.review.expectedNextHash);assert.equal(committed.nextState.wallets.pc_001.spirit_stones,s.wallets.pc_001.spirit_stones+2000000);assert.equal(committed.events[0].payload.combatCommand.gmSchema,4);
 assert.equal((await repo.verifyReplay()).ok,true);
});

test('CREATOR-REVIEW11 auto agent edits work only after a player enables them, including custom definitions',async()=>{
 const repo=await fixture();await execute(repo,'CREATOR_CONFIG',{agentMode:'auto'});const before=await stateOf(repo);
 const p=proposal('CREATOR_DEFINE_ITEM',custom('Agent-forged blade',3)),r=await applyCreatorProposal(repo,p,{sourceRef:'independent-agent-test'});
 assert.equal(r.ok,true,r.code);assert.equal(r.nextState.sourceSystems.inventory['Agent-forged blade'],3);assert.equal(r.nextState.logicalTick,before.logicalTick);assert.equal(r.events[0].payload.combatCommand.gmSchema,4);
 assert.deepEqual(await replay(before,r.events),r.nextState);
 const prompt=gmModelPrompt(await stateOf(repo),'Please add 2000000 Spirit Stones');assert.ok(new TextEncoder().encode(prompt).length<=4096);assert.match(prompt,/version:4/);
 await execute(repo,'CREATOR_CONFIG',{agentMode:'off'});const head=(await repo.read()).stateHash;
 await assert.rejects(applyCreatorProposal(repo,proposal('CREATOR_CURRENCY',cash('add',1))),/GM_CREATOR_AUTO_DISABLED/);assert.equal((await repo.read()).stateHash,head);
});

test('CREATOR-REVIEW12 stale and modified reviews cannot overwrite later player edits or permission changes',async()=>{
 const repo=await fixture();await execute(repo,'CREATOR_CONFIG',{agentMode:'review'});
 const s=await stateOf(repo),p=await stageGMProposal(s,proposal('CREATOR_CURRENCY',cash('add',50)));assert.equal(p.ok,true,p.code);
 for(const edit of [x=>x.command.payload.amount=999,x=>x.command.gmSchema=3,x=>x.command.kind='CREATOR_CONFIG',x=>x.review.expectedNextHash='0'.repeat(64),x=>x.review.summary='different']){
  const changed=clone(p);edit(changed);await assert.rejects(approveGMProposal(repo,changed),/GM_/);assert.equal((await repo.read()).stateHash,await hashObject(s));
 }
 await execute(repo,'CREATOR_CONFIG',{agentMode:'off'});const head=(await repo.read()).stateHash;
 await assert.rejects(approveGMProposal(repo,p),/GM_STALE_PROPOSAL/);assert.equal((await repo.read()).stateHash,head);
});

test('CREATOR-REVIEW13 deterministic mixed edits, duplicate dispatch, export/import and forks preserve outcomes',async()=>{
 const repo=await fixture({rpg:true});await execute(repo,'CREATOR_DEFINE_ITEM',custom('Replay keepsake',4));await execute(repo,'SOURCE_EQUIP',{itemId:'Replay keepsake'});
 let expectedQty=0,expectedCash=(await stateOf(repo)).wallets.pc_001.spirit_stones,seed=731;
 for(let i=0;i<120;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;const value=seed%31;
  if(i%3===0){expectedQty=value;await execute(repo,'CREATOR_ITEM',item('Healing Qi Pill','set',value));}
  else if(i%3===1){expectedQty+=value+1;await execute(repo,'CREATOR_ITEM',item('Healing Qi Pill','add',value+1));}
  else{expectedCash+=value+1;await execute(repo,'CREATOR_CURRENCY',cash('add',value+1));}
 }
 let s=await stateOf(repo);assert.equal(s.sourceSystems.inventory['Healing Qi Pill'],expectedQty);assert.equal(s.wallets.pc_001.spirit_stones,expectedCash);
 const c=command(s,'CREATOR_CURRENCY',cash('add',7));const first=await repo.dispatch(c),duplicate=await repo.dispatch(c);assert.equal(first.ok,true);assert.equal(duplicate.ok,true);assert.equal(first.stateHash,duplicate.stateHash);assert.equal((await stateOf(repo)).revision,s.revision+1);
 s=await stateOf(repo);for(const format of ['v1','v2']){const copy=new CampaignRepository(new MemoryStorage()),head=await copy.importBundle(await repo.exportBundle('branch-main',{format}));assert.deepEqual(head.state,s);assert.equal((await copy.verifyReplay()).stateHash,head.stateHash);}
 const fork=await repo.fork({fromRevision:s.revision,newBranchId:'creator-side-story'});assert.deepEqual(fork.state.creatorTools,s.creatorTools);assert.deepEqual(fork.state.sourceSystems.inventory,s.sourceSystems.inventory);
 const branch=await repo.dispatch(command(fork.state,'CREATOR_CURRENCY',cash('add',99)));assert.equal(branch.ok,true,branch.code);assert.equal((await repo.read('branch-main')).state.wallets.pc_001.spirit_stones,s.wallets.pc_001.spirit_stones);assert.equal((await repo.verifyReplay('creator-side-story')).ok,true);
});

test('CREATOR-REVIEW14 Object.prototype-looking labels are ordinary owned item names without prototype writes',async()=>{
 const repo=await fixture();
 for(const name of ['toString','valueOf','hasOwnProperty']){
  await execute(repo,'CREATOR_DEFINE_ITEM',{...custom(name,3),slot:'',bonuses:[]});
  await execute(repo,'CREATOR_ITEM',item(name,'remove',1));assert.equal((await stateOf(repo)).sourceSystems.inventory[name],2);
  await execute(repo,'CREATOR_DEFINE_ITEM',{...custom(name,5),slot:'',bonuses:[],description:'Updated ordinary text'});
  assert.equal((await stateOf(repo)).sourceSystems.inventory[name],5);
 }
 assert.equal(typeof Object.prototype.toString,'function');assert.equal(typeof Object.prototype.valueOf,'function');assert.equal(typeof Object.prototype.hasOwnProperty,'function');assert.equal((await repo.verifyReplay()).ok,true);
});

test('CREATOR-REVIEW15 disabling auto permission during an agent request prevents the later commit',async()=>{
 const repo=await fixture();await execute(repo,'CREATOR_CONFIG',{agentMode:'auto'});const before=await stateOf(repo);let reads=0,writes=0;
 const racingRepo={read:async branchId=>{if(++reads===2)await execute(repo,'CREATOR_CONFIG',{agentMode:'off'});return repo.read(branchId);},dispatch:async c=>{writes++;return repo.dispatch(c);}};
 await assert.rejects(applyCreatorProposal(racingRepo,proposal('CREATOR_CURRENCY',cash('add',999))),/GM_STALE_PROPOSAL/);
 assert.equal(writes,0);const s=await stateOf(repo);assert.equal(s.creatorTools.agentMode,'off');assert.deepEqual(s.wallets,before.wallets);assert.equal(s.revision,before.revision+1);
});

test('CREATOR-REVIEW16 gifted herbs feed real crafting and edited crafted pills retain consumption provenance',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());await repo.create({campaignId:'creator-crafting-review'});
 await execute(repo,'SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:['Alchemy']});await execute(repo,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await execute(repo,'SOURCE_ENABLE_PROGRESSION');await execute(repo,'WORLD_LIFE_ENABLE');await execute(repo,'PRODUCTION_ENABLE');
 await execute(repo,'SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});await execute(repo,'SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});await execute(repo,'SOURCE_EQUIP',{itemId:'Alchemy Cauldron'});await execute(repo,'MOVE_AREA',{toArea:'Spring Path'});
 await execute(repo,'CREATOR_ITEM',item('Spirit Herb Bundle','set',3));await execute(repo,'PILL_CRAFT');
 let s=await stateOf(repo);assert.equal(s.productionEconomy.gathered,0);assert.equal(s.productionEconomy.crafted,1);assert.equal(s.sourceSystems.inventory['Spirit Herb Bundle'],2);assert.equal(s.sourceSystems.inventory['Healing Qi Pill'],1);
 await execute(repo,'CREATOR_ITEM',item('Healing Qi Pill','set',0));await execute(repo,'CREATOR_ITEM',item('Spirit Herb Bundle','set',0));
 await execute(repo,'CREATOR_ITEM',item('Spirit Herb Bundle','add',1));await execute(repo,'PILL_CRAFT');await execute(repo,'CREATOR_RESOURCE',resource('hp','remove',10));await execute(repo,'SOURCE_CONSUME_ITEM',{itemId:'Healing Qi Pill'});
 s=await stateOf(repo);assert.equal(s.productionEconomy.crafted,2);assert.equal(s.productionEconomy.gathered,0);assert.equal(s.sourceSystems.inventory['Healing Qi Pill'],undefined);assert.equal(s.sourceConsumables.used['Healing Qi Pill'],1);assert.equal((await repo.verifyReplay()).ok,true);
});

test('CREATOR-REVIEW17 inventory and permission edits do not interrupt seclusion or spend Willpower',async()=>{
 let s=await initialState();
 const step=async(kind,payload={})=>{const r=await apply(s,command(s,kind,payload));assert.equal(r.ok,true,`${kind}: ${r.code}`);assert.deepEqual(await replay(s,r.events),r.nextState);s=r.nextState;};
 await step('SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Meditation']});await step('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await step('SOURCE_ENABLE_PROGRESSION');await step('SOURCE_TRAIN_SKILL',{name:'Meditation'});await step('SOURCE_TRAIN_SKILL',{name:'Meditation'});await step('RPG_ENABLE');
 // A validated boundary snapshot isolates the settlement rule; this test makes
 // no claim that the character walked this route or earned travel evidence.
 s.actors.pc_001.locationId='Stillwind Seclusion Cave';s.actors.pc_001.areaId='meditation-chamber';assertState(s);
 await step('SECLUSION_ENTER');const before=clone(s);
 await step('CREATOR_CURRENCY',cash('add',99));await step('CREATOR_ITEM',item('Healing Qi Pill','add',3));await step('CREATOR_CONFIG',{agentMode:'auto'});
 assert.equal(s.logicalTick,before.logicalTick);assert.equal(s.rpgProgression.meditationDepth,before.rpgProgression.meditationDepth);assert.equal(s.rpgProgression.willpower,before.rpgProgression.willpower);assert.deepEqual(s.rpgProgression.seclusion,before.rpgProgression.seclusion);assert.deepEqual(s.rpgProgression.lastSeclusion,before.rpgProgression.lastSeclusion);
});

test('CREATOR-REVIEW18 unsafe aggregate equipment projections cannot commit an unrenderable campaign',async()=>{
 const {repo}=await readyRepository();await execute(repo,'RPG_ENABLE');
 await execute(repo,'CREATOR_DEFINE_ITEM',{...custom('Large blade'),bonuses:[{type:'stat',variable:'damage',value:600_000_000}]});await execute(repo,'SOURCE_EQUIP',{itemId:'Large blade'});
 await execute(repo,'CREATOR_DEFINE_ITEM',{...custom('Large armor'),slot:'body',bonuses:[{type:'stat',variable:'damage',value:600_000_000}]});
 await reject(await stateOf(repo),'SOURCE_EQUIP',{itemId:'Large armor'});
 for(const [name,type,variable] of [['Overflow body','attribute','body'],['Overflow qi skill','skill','Qi Circulation']]){
  await execute(repo,'CREATOR_DEFINE_ITEM',{...custom(name),slot:'tool',bonuses:[{type,variable,value:Number.MAX_SAFE_INTEGER}]});
  await reject(await stateOf(repo),'SOURCE_EQUIP',{itemId:name});
 }
 const final=await stateOf(repo);assert.doesNotThrow(()=>canonical(sourceAbilityProfile(final)));assert.doesNotThrow(()=>canonical(rpgCombatModifiers(final)));assert.equal((await repo.verifyReplay()).ok,true);
});

test('CREATOR-REVIEW19 high valid creator Qi and skill bonuses do not make ordinary ability requirements fail',async()=>{
 const {repo}=await readyRepository();await execute(repo,'RPG_ENABLE');
 await execute(repo,'CREATOR_DEFINE_ITEM',{...custom('Abundant Qi amulet'),slot:'dantian',bonuses:[{type:'resource',variable:'Qi',value:200_000_000},{type:'skill',variable:'Qi Circulation',value:200_000_000}]});
 await execute(repo,'SOURCE_EQUIP',{itemId:'Abundant Qi amulet'});await execute(repo,'CREATOR_RESOURCE',resource('qi','refill',0));
 const before=await stateOf(repo);assert.ok(before.actors.pc_001.qi>100_000_000);assert.ok(sourceAbilityProfile(before).skills['Qi Circulation']>100_000_000);
 await execute(repo,'SOURCE_ACTIVATE_ABILITY',{name:'Defensive Qi Circulation'});const final=await stateOf(repo);assert.equal(final.actors.pc_001.qi,before.actors.pc_001.qi-10);assert.equal((await repo.verifyReplay()).ok,true);
});
