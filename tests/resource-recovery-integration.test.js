import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {replay} from '../src/core/kernel.js';
import {clone,hashObject} from '../src/core/crypto.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {parseGMJSON,parseExplicitPlayerAction,stageGMProposal,approveGMProposal,gmModelPrompt} from '../src/ai/gm-orchestrator.js';
import {dispatch,command} from './fixtures/ability-v1.mjs';

async function setup({shelter=true,spendQi=true}={}){
 const repo=new CampaignRepository(new MemoryStorage());await repo.create({campaignId:'resource-recovery-integration'});
 await dispatch(repo,'SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Qi Circulation','Meditation']});
 await dispatch(repo,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});await dispatch(repo,'SOURCE_ENABLE_PROGRESSION');
 if(spendQi)await dispatch(repo,'ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'});
 if(shelter){const s=(await repo.read()).state,p=s.actors.pc_001;for(const toArea of routeWithinLocation(p.locationId,p.areaId,'cottage').slice(1))await dispatch(repo,'MOVE_AREA',{toArea});}
 await dispatch(repo,'RPG_ENABLE');return repo;
}
const p=(kind)=>parseGMJSON(JSON.stringify({version:3,action:{kind,payload:{}}}));

test('RECINT-01 reviewed stone/full rest commit once, export both formats and leave pre-enable forks unchanged',async()=>{
 const repo=await setup(),legacy=(await repo.read()).state,at=legacy.revision;
 await dispatch(repo,'RESOURCE_RECOVERY_ENABLE');const enabled=(await repo.read()).state;
 assert.equal(enabled.logicalTick,legacy.logicalTick);assert.deepEqual(enabled.actors,legacy.actors);assert.equal(enabled.resourceRecovery.stonesConsumed,0);
 assert.deepEqual(parseExplicitPlayerAction('consume one spirit stone',enabled),{version:3,kind:'RESOURCE_CONSUME_STONE',payload:{}});
 const stage=await stageGMProposal(enabled,p('RESOURCE_CONSUME_STONE'));assert.equal(stage.ok,true,stage.code);assert.equal(stage.command.gmSchema,3);assert.equal((await repo.read()).state.revision,enabled.revision);
 const out=await approveGMProposal(repo,stage);assert.equal(out.stateHash,stage.review.expectedNextHash);assert.equal(out.nextState.wallets.pc_001.spirit_stones,enabled.wallets.pc_001.spirit_stones-1);assert.equal(out.nextState.resourceRecovery.stonesConsumed,1);
 assert.equal(out.nextState.actors.pc_001.qi,Math.min(enabled.actors.pc_001.maxQi,enabled.actors.pc_001.qi+40));assert.deepEqual(await replay(enabled,out.events),out.nextState);
 assert.equal((await repo.dispatch(stage.command)).duplicate,true);await assert.rejects(approveGMProposal(repo,stage),/GM_STALE_PROPOSAL/);
 const beforeRest=(await repo.read()).state;assert.deepEqual(parseExplicitPlayerAction('tidur penuh',beforeRest),{version:3,kind:'RESOURCE_FULL_REST',payload:{}});assert.match(gmModelPrompt(beforeRest,'full rest'),/RESOURCE_FULL_REST/);
 const rest=await stageGMProposal(beforeRest,p('RESOURCE_FULL_REST'));assert.equal(rest.ok,true,rest.code);await approveGMProposal(repo,rest);
 const head=await repo.read(),pc=head.state.actors.pc_001;assert.equal(pc.hp,pc.maxHp);assert.equal(pc.qi,pc.maxQi);assert.equal(head.state.rpgProgression.willpower,head.state.rpgProgression.maxWillpower);assert.equal(head.state.resourceRecovery.fullRests,1);assert.deepEqual(head.state.sourceSystems.inventory,legacy.sourceSystems.inventory);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage());assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal((await target.verifyReplay()).stateHash,head.stateHash);}
 const fork=await repo.fork({fromRevision:at,newBranchId:'recovery-disabled'});assert.equal(fork.state.resourceRecovery,undefined);const c={...command(fork.state,'WAIT',{ticks:20}),branchId:'recovery-disabled'};const waited=await repo.dispatch(c);assert.equal(waited.ok,true,waited.code);assert.equal(waited.nextState.actors.pc_001.hp,fork.state.actors.pc_001.hp);assert.equal(waited.nextState.actors.pc_001.qi,fork.state.actors.pc_001.qi);assert.equal((await repo.read()).stateHash,head.stateHash);assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
});

test('RECINT-02 actual lethal attacks earn one second wind; dead-target retries and waiting cannot repeat it',async()=>{
 const repo=await setup({shelter:false,spendQi:false});await dispatch(repo,'RESOURCE_RECOVERY_ENABLE');const original=(await repo.read()).state;let before,done;
 for(let i=0;i<80;i++){
  before=(await repo.read()).state;if(!before.actors.npc_001.alive)break;
  done=await dispatch(repo,'ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'});
  if(!done.nextState.actors.npc_001.alive)break;
 }
 assert.equal(done.nextState.actors.npc_001.alive,false);assert.equal(before.actors.npc_001.alive,true);assert.equal(done.nextState.resourceRecovery.victories,1);assert.equal(done.nextState.resourceRecovery.lastVictory.targetId,'npc_001');assert.equal(done.nextState.resourceRecovery.lastVictory.hp,10);
 assert.equal(done.nextState.actors.pc_001.hp,Math.min(before.actors.pc_001.maxHp,before.actors.pc_001.hp+11));assert.deepEqual(done.nextState.sourceSystems.progression,original.sourceSystems.progression);assert.deepEqual(done.nextState.wallets,original.wallets);assert.deepEqual(done.nextState.inventories,original.inventories);assert.deepEqual(await replay(before,done.events),done.nextState);
 const head=await repo.read(),bad=await repo.dispatch(command(head.state,'ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'}));assert.equal(bad.ok,false);assert.equal((await repo.read()).stateHash,head.stateHash);
 const waited=await dispatch(repo,'WAIT',{ticks:50});assert.equal(waited.nextState.resourceRecovery.victories,1);assert.equal(waited.nextState.actors.npc_001.alive,false);assert.equal((await repo.verifyReplay()).stateHash,waited.stateHash);
});

test('RECINT-03 malformed actions and rehashed recovery edits fail without authoritative writes',async()=>{
 const repo=await setup();await dispatch(repo,'RESOURCE_RECOVERY_ENABLE');const before=(await repo.read()).state,hash=await hashObject(before);
 for(const extra of [{origin:'ai-model'},{origin:'gm-reviewed',gmSchema:2},{origin:'manual-ui',gmSchema:3},{payload:{amount:999}},{actorId:'npc_001'}]){const r=await repo.dispatch({...command(before,'RESOURCE_CONSUME_STONE'),...extra});assert.equal(r.ok,false);assert.equal((await repo.read()).stateHash,hash);}
 const r=await dispatch(repo,'RESOURCE_CONSUME_STONE');
 for(const edit of [e=>e.payload.changes.push({op:'set',path:['resourceRecovery','stonesConsumed'],value:0}),e=>e.payload.changes.push({op:'set',path:['actors','pc_001','qi'],value:999}),e=>delete e.payload.combatCommand]){const e=clone(r.events[0]);edit(e);delete e.eventHash;e.eventHash=await hashObject(e);await assert.rejects(replay(before,[e]));}
 assert.equal((await repo.read()).stateHash,r.stateHash);
});
