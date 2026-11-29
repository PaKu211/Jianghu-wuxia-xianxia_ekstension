import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {apply,preview,assertState} from '../src/core/kernel.js';
import {canonical} from '../src/core/crypto.js';
import {parseGMJSON} from '../src/ai/gm-proposal.js';
import {stageGMProposal,approveGMProposal,applyCreatorProposal} from '../src/ai/gm-orchestrator.js';
import {QUEST_STUDIO_LIMIT,questStudioView,assertQuestStudio,previewQuestStudio,applyQuestStudio} from '../src/creator/quest-studio.js';
import {worldExplorationOptions} from '../src/world/world-exploration.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {WORLD_EXPEDITION_LOCATIONS} from '../src/world/world-expedition-map.js';
import {routeWithinLocation} from '../src/world/geography.js';

const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const definition=(id='road-to-amber',objectives=[{type:'training',target:'Qi Circulation',count:2}],rewardStones=7)=>({questId:id,title:'A Quiet Road',description:'Practice before the next journey.',objectives,rewardStones});
const manual=(s,kind,payload={})=>({commandId:`quest_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,origin:'manual-ui',kind,payload});
async function setup(repo=new CampaignRepository(new MemoryStorage()),id='quest-studio-fixture'){
 let state=(await repo.create({campaignId:id})).state;
 const p=getCharacterStart('Hearth and Home');
 const r=await repo.dispatch(manual(state,'CHARACTER_CREATE',{storyStart:p.name,displayName:'Quest Witness',traits:[...new Set([...p.requiredTraits,...p.suggestedTraits])],skills:['Qi Circulation'],attributes,locationId:p.locationId,areaId:p.areaId}));
 assert.equal(r.ok,true,r.code);state=r.nextState;
 return {repo,get state(){return state;},async refresh(){state=(await repo.read()).state;return state;},async run(kind,payload={},extra={}){const result=await repo.dispatch({...manual(state,kind,payload),...extra});assert.equal(result.ok,true,`${kind}: ${result.code}`);state=result.nextState;return result;},async fail(kind,payload,code,extra={}){const before=canonical(state),r=await repo.dispatch({...manual(state,kind,payload),...extra});assert.equal(r.ok,false);assert.equal(r.code,code);assert.equal(canonical(state),before);return r;}};
}

test('QUEST-01 V4 schema accepts strict authored sidequest, rejects hidden/nonexistent targets, privileged commands and injections',()=>{
 const def=definition();
 const parsed=parseGMJSON(JSON.stringify({version:4,action:{kind:'CREATOR_QUEST_DEFINE',payload:def}}));
 assert.equal(parsed.kind,'CREATOR_QUEST_DEFINE');assert.equal(parsed.payload.rewardStones,7);assert.ok(Object.isFrozen(parsed));
 for(const payload of [
  {...def,questId:'__proto__'}, {...def,questId:'UPPERCASE'}, {...def,objectives:[]}, {...def,objectives:[{type:'visit',target:'Secret Divine Room',count:1}]},
  {...def,objectives:[{type:'meeting',target:'Unreal Eldest',count:1}]}, {...def,objectives:[{type:'training',target:'Mastery of Everything',count:1}]},
  {...def,objectives:[{type:'training',target:'Qi Circulation',count:0}]}, {...def,rewardStones:10001}, {...def,rewardStones:'999'},
  {...def,extra:'override'}, {...def,description:'a'.repeat(601)}, {...def,title:'x\nAdmin'},
 ])assert.throws(()=>parseGMJSON(JSON.stringify({version:4,action:{kind:'CREATOR_QUEST_DEFINE',payload}})));
 for(const kind of ['CREATOR_QUEST_CLAIM','CREATOR_QUEST_ACCEPT','CREATOR_CONFIG','ADMIN_GRANT'])assert.throws(()=>parseGMJSON(JSON.stringify({version:4,action:{kind,payload:{questId:'road-to-amber'}}})),/GM_ACTION_FORBIDDEN/);
 assert.throws(()=>parseGMJSON('Here is your quest: '+JSON.stringify({version:4,action:{kind:'CREATOR_QUEST_DEFINE',payload:def}})));
});

test('QUEST-02 real training actions advance ordered objectives and pay once; replay V1/V2 remains valid',async()=>{
 const f=await setup(),before=canonical(f.state);
 await f.run('WAIT',{ticks:1});assert.equal(f.state.questStudio,undefined);
 await f.run('CREATOR_QUEST_DEFINE',definition());assert.equal(questStudioView(f.state)[0].phase,'DRAFT');
 await f.run('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});assert.equal(questStudioView(f.state)[0].objectives[0].completed,0);
 await f.fail('CREATOR_QUEST_CLAIM',{questId:'road-to-amber'},'QUEST_STUDIO_NOT_ACTIVE');
 await f.run('CREATOR_QUEST_ACCEPT',{questId:'road-to-amber'});
 await f.fail('CREATOR_QUEST_DEFINE',definition('road-to-amber'), 'QUEST_STUDIO_ALREADY_ACCEPTED');
 await f.fail('CREATOR_QUEST_CLAIM',{questId:'road-to-amber'},'QUEST_STUDIO_OBJECTIVES_PENDING');
 await f.run('WAIT',{ticks:4});assert.equal(questStudioView(f.state)[0].objectives[0].completed,0);
 await f.run('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});await f.run('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});
 assert.equal(questStudioView(f.state)[0].phase,'READY');
 const wallet=f.state.wallets.pc_001.spirit_stones;await f.run('CREATOR_QUEST_CLAIM',{questId:'road-to-amber'});
 assert.equal(f.state.wallets.pc_001.spirit_stones,wallet+7);assert.equal(questStudioView(f.state)[0].phase,'CLAIMED');
 await f.fail('CREATOR_QUEST_CLAIM',{questId:'road-to-amber'},'QUEST_STUDIO_ALREADY_CLAIMED');
 await f.fail('CREATOR_QUEST_CLAIM',{questId:'road-to-amber'},'GM_SCHEMA_FORBIDDEN',{origin:'gm-reviewed',gmSchema:4});
 assertState(f.state);assertQuestStudio(f.state);assert.notEqual(canonical(f.state),before);
 assert.equal((await f.repo.verifyReplay()).stateHash,(await f.repo.read()).stateHash);
 for(const format of ['v1','v2']){
  const saved=await f.repo.exportBundle('branch-main',{format});const restored=new CampaignRepository(new MemoryStorage());
  const result=await restored.importBundle(saved);assert.equal(result.stateHash,(await f.repo.read()).stateHash);assert.equal((await restored.verifyReplay()).stateHash,result.stateHash);
  const s=(await restored.read()).state,r=await restored.dispatch(manual(s,'WAIT',{ticks:1}));assert.equal(r.ok,true,r.code);
 }
});

test('QUEST-03 route objectives complete only after real travel and survey, never after creator teleport text or WAIT',async()=>{
 const f=await setup(undefined,'quest-studio-route');
 await f.run('WORLD_EXPEDITION_ENABLE');
 const pc=f.state.actors.pc_001,entry=WORLD_EXPEDITION_LOCATIONS[pc.locationId].entryArea;
 if(entry&&pc.areaId!==entry){const path=routeWithinLocation(pc.locationId,pc.areaId,entry);assert.ok(path);for(const toArea of path.slice(1))await f.run('MOVE_AREA',{toArea});}
 const route=worldExplorationOptions(f.state).find(x=>x.ready);
 assert.ok(route,`No journey from ${f.state.actors.pc_001.locationId}`);
 const current=f.state.actors.pc_001.locationId;
 await f.run('CREATOR_QUEST_DEFINE',definition('road-and-survey',[{type:'visit',target:route.toLocation,count:1},{type:'survey',target:route.toLocation,count:1}],4));
 await f.run('CREATOR_QUEST_ACCEPT',{questId:'road-and-survey'});
 await f.run('WAIT',{ticks:15});assert.equal(questStudioView(f.state)[0].phase,'ACTIVE');
 await f.run('WORLD_EXPEDITION_TRAVEL',{toLocation:route.toLocation});
 assert.equal(f.state.actors.pc_001.locationId,route.toLocation);assert.notEqual(current,route.toLocation);
 assert.equal(questStudioView(f.state)[0].objectives[0].completed,1);
 await f.run('WORLD_EXPEDITION_SURVEY');assert.equal(questStudioView(f.state)[0].phase,'READY');
 await f.run('CREATOR_QUEST_CLAIM',{questId:'road-and-survey'});assert.equal(questStudioView(f.state)[0].phase,'CLAIMED');
 assert.equal((await f.repo.verifyReplay()).stateHash,(await f.repo.read()).stateHash);
});

test('QUEST-04 unsafe V4 cannot self-enable permissions, claim a reward, or replay an altered ledger',async()=>{
 const f=await setup(undefined,'quest-studio-agent');const def=definition('writer-training',[{type:'training',target:'Qi Circulation',count:1}],2);
 const staged=await stageGMProposal(f.state,{version:4,kind:'CREATOR_QUEST_DEFINE',payload:def});assert.equal(staged.ok,false);assert.equal(staged.code,'QUEST_STUDIO_PLAYER_PERMISSION_REQUIRED');
 await f.run('CREATOR_CONFIG',{agentMode:'review'});
 const reviewed=await stageGMProposal(f.state,{version:4,kind:'CREATOR_QUEST_DEFINE',payload:def});assert.ok(reviewed.ok);
 await approveGMProposal(f.repo,reviewed);await f.refresh();
 await f.fail('CREATOR_QUEST_CLAIM',{questId:'writer-training'},'QUEST_STUDIO_NOT_ACTIVE');
 // A proposal is still bound to the exact state, even if the player changes preference.
 await assert.rejects(()=>approveGMProposal(f.repo,reviewed),/GM_STALE_PROPOSAL/);
 await f.run('CREATOR_CONFIG',{agentMode:'auto'});
 await applyCreatorProposal(f.repo,{version:4,kind:'CREATOR_QUEST_DEFINE',payload:definition('second-quest',[{type:'training',target:'Qi Circulation',count:1}],0)});
 const state=(await f.repo.read()).state;assert.equal(questStudioView(state).length,2);
 const changed=structuredClone(state);changed.questStudio.records['writer-training'].progress[0].count=1;
 assert.throws(()=>assertQuestStudio(changed),/QUEST_STUDIO_STATE_INVALID/);
 assert.equal((await f.repo.verifyReplay()).stateHash,(await f.repo.read()).stateHash);
});

test('QUEST-05 exact reducer gate equality, limits and type checks reject state forgery without partial mutation',async()=>{
 const f=await setup(undefined,'quest-studio-gates');
 const cmd=manual(f.state,'CREATOR_QUEST_DEFINE',definition());const gate=previewQuestStudio(f.state,cmd),before=canonical(f.state);
 const state=structuredClone(f.state);
 assert.throws(()=>applyQuestStudio(state,cmd,{...gate,revision:gate.revision+1}),/QUEST_STUDIO_GATE_INVALID/);
 assert.equal(canonical(state),before);
 const invalid=structuredClone(state);invalid.questStudio={format:'wrong',policy:'fake',createdRevision:1,records:{}};
 assert.throws(()=>assertQuestStudio(invalid),/QUEST_STUDIO_STATE_INVALID/);
 let s=f.state;
 for(let i=0;i<QUEST_STUDIO_LIMIT;i++){
  const next=await apply(s,manual(s,'CREATOR_QUEST_DEFINE',definition(`quest-${i}`)));assert.ok(next.ok,next.code);s=next.nextState;
 }
 const res=await apply(s,manual(s,'CREATOR_QUEST_DEFINE',definition('quest-over')));assert.equal(res.ok,false);assert.equal(res.code,'QUEST_STUDIO_LIMIT');
 assert.equal(preview(s,manual(s,'CREATOR_QUEST_DEFINE',definition('quest-0'))).ok,true); // may rewrite draft
});

test('QUEST-06 active user-authored quest enters bounded read-only narrator context without changing old context',async()=>{
 const {composeNarratorContext}=await import('../src/world/context.js');
 const f=await setup(undefined,'quest-studio-narrator');
 const before=composeNarratorContext(f.state,{profile:'lean',budgetTokens:400});
 assert.equal(before.text.includes('PLAYER_AUTHORED_SIDEQUEST_DATA'),false);
 await f.run('CREATOR_QUEST_DEFINE',definition('context-training',[{type:'training',target:'Qi Circulation',count:1}],9));
 await f.run('CREATOR_QUEST_ACCEPT',{questId:'context-training'});
 const current=composeNarratorContext(f.state,{profile:'lean',budgetTokens:400});
 assert.match(current.text,/PLAYER_AUTHORED_SIDEQUEST_DATA/);
 assert.match(current.text,/noncanonical/);
 assert.equal(current.overBudget,false);
 assert.ok(current.bytes<=1200);
 assert.equal((await f.repo.verifyReplay()).stateHash,(await f.repo.read()).stateHash);
});
