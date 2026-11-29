import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialState} from '../src/core/rulesets.js';
import {apply,assertState,replay} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {AUTHORED_PRESENCE} from '../src/world/living-index.js';
import {AREA_PATHS} from '../src/world/area-rules.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {WORLD_EXPEDITION_LOCATIONS as locations,planWorldExpedition} from '../src/world/world-exploration.js';
import {WORLD_EXPEDITION_MAP_HASH} from '../src/world/world-expedition-map.js';
import {WORLD_EXPEDITION_NETWORK_HASH} from '../src/world/world-expedition-network.js';
import {NPC_NETWORK_COUNTS,NPC_CONTACT_LIMIT,NPC_CONTACT_LIMIT_V2,NPC_VISITS_LIMIT,emptyNPCMemory,localScheduledNPCs,npcPositionAt,npcContactLimit,recordNPCMeeting,recentLocalAcquaintances,validateNPCMemory,validateNpcNetworkState} from '../src/world/npc-autonomy.js';
import {assertNpcNetwork,previewNpcNetwork,applyNpcNetwork,npcNetworkView} from '../src/world/npc-network.js';
import {parseGMJSON,stageGMProposal,approveGMProposal} from '../src/ai/gm-orchestrator.js';

const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},extra={})=>({campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,commandId:`npc_network_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',kind,payload,...extra});
async function fixture({repo=null,world=true,network=true}={}){
 let state=repo?(await repo.create({campaignId:'npc-network-campaign'})).state:await initialState({campaignId:'npc-network-campaign'});
 const genesis=clone(state),events=[];let lastCommand;
 const run=async(kind,payload={},extra={})=>{const command=cmd(state,kind,payload,extra),result=repo?await repo.dispatch(command):await apply(state,command);assert.ok(result.ok,`${kind}: ${result.code}`);state=result.nextState;lastCommand=command;events.push(...result.events);return result;};
 const preset=getCharacterStart('Hearth and Home');
 await run('CHARACTER_CREATE',{storyStart:preset.name,displayName:'Public network witness',traits:[...preset.requiredTraits,...preset.suggestedTraits],skills:[],attributes,locationId:preset.locationId,areaId:preset.areaId});
 if(world)await run('WORLD_EXPEDITION_ENABLE');
 if(network)await run('NPC_NETWORK_ENABLE');
 return {run,events,genesis,get state(){return state;},get lastCommand(){return lastCommand;}};
}
async function moveTo(f,toArea){
 const p=f.state.actors.pc_001;if(toArea===null||toArea===''){assert.equal(p.areaId,undefined);return;}
 const path=routeWithinLocation(p.locationId,p.areaId,toArea);assert.ok(path,`Mapped path required at ${p.locationId}`);
 for(const toArea of path.slice(1))await f.run('MOVE_AREA',{toArea});
}
async function travel(f,to){
 const plan=planWorldExpedition(f.state.actors.pc_001.locationId,to);assert.ok(plan);
 for(const toLocation of plan.path.slice(1)){await moveTo(f,locations[f.state.actors.pc_001.locationId].entryArea);await f.run('WORLD_EXPEDITION_TRAVEL',{toLocation});}
}
async function meet(f,name){
 for(let i=0;i<8;i++){
  const position=npcPositionAt(name,f.state.logicalTick,{seed:f.state.seed});assert.equal(position.locationId,f.state.actors.pc_001.locationId);
  await moveTo(f,position.areaId||null);
  if(!localScheduledNPCs(f.state,{limit:32}).some(x=>x.name===name))continue;
  return f.run('MEET_NPC',{name});
 }
 assert.fail('NPC routine fixture did not converge');
}
async function deny(state,kind,payload,code,extra={}){
 const before=canonical(state),result=await apply(state,cmd(state,kind,payload,extra));assert.equal(result.ok,false);if(code)assert.equal(result.code,code);assert.equal(canonical(state),before);assert.equal(canonical(result.nextState),before);assert.deepEqual(result.events,[]);
}

test('NPCV2-01 public roster and simple-location scope are independently source counted',()=>{
 const source=JSON.parse(readFileSync(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const publicNames=Object.entries(source.npcs).filter(([,row])=>row.initialKnown!==false&&source.locations[row.currentLocation]?.initialKnown!==false).map(([name])=>name);
 assert.equal(Object.keys(source.npcs).length,348);assert.equal(publicNames.length,343);assert.equal(NPC_CONTACT_LIMIT,64);assert.equal(NPC_CONTACT_LIMIT_V2,343);
 assert.deepEqual(AUTHORED_PRESENCE.npcs.map(x=>x[0]).sort(),publicNames.sort());
 const empty=AUTHORED_PRESENCE.npcs.filter(x=>!x[3]),simple=empty.filter(x=>locations[x[2]]?.entryArea===null&&Object.keys(AREA_PATHS[x[2]]??{}).length===0);
 assert.equal(empty.length,99);assert.equal(simple.length,77);assert.deepEqual(NPC_NETWORK_COUNTS,{publicNPCs:343,simpleLocationNPCs:77,unknownAreaNPCs:22});
});

test('NPCV2-02 activation is explicit, zero tick, preserves V1 contacts and grants nothing',async()=>{
 const f=await fixture({network:false});await meet(f,'Brew Sister Yoon');const before=clone(f.state),command=cmd(before,'NPC_NETWORK_ENABLE'),gate=previewNpcNetwork(before,command);
 assert.equal(npcContactLimit(before),64);assert.equal(before.npcMemory.version,1);assert.equal(npcNetworkView(before).ready,true);
 for(const change of [{tick:gate.tick+1},{revision:gate.revision+1},{contacts:gate.contacts+1}])assert.throws(()=>applyNpcNetwork(f.state,command,{...gate,...change}),/NPC_NETWORK_GATE_INVALID/);
 assert.deepEqual(f.state,before);await f.run('NPC_NETWORK_ENABLE');
 const after=f.state;assert.equal(after.logicalTick,before.logicalTick);assert.equal(after.revision,before.revision+1);assert.deepEqual(after.npcMemory.contacts,before.npcMemory.contacts);
 assert.equal(after.npcMemory.version,2);assert.equal(after.npcMemory.network.worldMapHash,WORLD_EXPEDITION_NETWORK_HASH);assert.notEqual(WORLD_EXPEDITION_NETWORK_HASH,WORLD_EXPEDITION_MAP_HASH);
 for(const key of ['actors','wallets','inventories','sourceSystems'])assert.deepEqual(after[key],before[key]);
 assert.equal(npcContactLimit(after),343);assertNpcNetwork(after);assert.deepEqual(await replay(before,f.events.slice(-1)),after);
 await deny(after,'NPC_NETWORK_ENABLE',{},'NPC_NETWORK_ALREADY_ENABLED');
 const hash=canonical(after);npcNetworkView(after);recentLocalAcquaintances(after);assert.equal(canonical(after),hash);
});

test('NPCV2-03 wrong authority, unbacked activation and malformed payloads reject atomically',async()=>{
 const f=await fixture({world:false,network:false});await deny(f.state,'NPC_NETWORK_ENABLE',{},'NPC_NETWORK_WORLD_REQUIRED');
 await f.run('WORLD_EXPEDITION_ENABLE');
 for(const extra of [{origin:'ai-model'},{origin:'gm-reviewed',gmSchema:3},{origin:'manual-ui',gmSchema:3},{actorId:'npc_001'}])await deny(f.state,'NPC_NETWORK_ENABLE',{},null,extra);
 await deny(f.state,'NPC_NETWORK_ENABLE',{capacity:999},'NPC_NETWORK_PAYLOAD_INVALID');
 for(const version of [1,2,3])assert.throws(()=>parseGMJSON(JSON.stringify({version,action:{kind:'NPC_NETWORK_ENABLE',payload:{}}})),/GM_ACTION_FORBIDDEN/);
 const raw=await initialState();assert.throws(()=>previewNpcNetwork(raw,cmd(raw,'NPC_NETWORK_ENABLE')),/NPC_NETWORK_PROFILE_REQUIRED/);
 const dead=clone(f.state);dead.actors.pc_001.alive=false;dead.actors.pc_001.hp=0;assert.throws(()=>previewNpcNetwork(dead,cmd(dead,'NPC_NETWORK_ENABLE')),/ACTOR_INCAPACITATED/);
});

test('NPCV2-04 whole-location co-presence requires V2, a public simple map and absent PC area',async()=>{
 const f=await fixture({network:false});await travel(f,'Cloud Recess Tavern');assert.equal(f.state.actors.pc_001.areaId,undefined);
 assert.deepEqual(localScheduledNPCs(f.state),[]);await deny(f.state,'MEET_NPC',{name:'Auntie Dan-Bi'},'NPC_NOT_PRESENT');
 await f.run('NPC_NETWORK_ENABLE');const rows=localScheduledNPCs(f.state,{limit:32});assert.equal(rows.length,7);assert.ok(rows.every(x=>x.presenceScope==='whole-location'&&x.homeArea===''&&x.areaId===''));
 const before=clone(f.state);await meet(f,'Auntie Dan-Bi');assert.deepEqual(f.state.npcMemory.contacts['Auntie Dan-Bi'],{firstSeenTick:before.logicalTick+1,lastSeenTick:before.logicalTick+1,visits:1});
 assert.deepEqual(f.state.wallets,before.wallets);assert.deepEqual(f.state.inventories,before.inventories);assert.deepEqual(f.state.actors,before.actors);
 for(const areaId of ['', 'Invented meeting room']){const spoof=clone(f.state);spoof.actors.pc_001.areaId=areaId;assert.deepEqual(localScheduledNPCs(spoof),[]);}
 await travel(f,'Heavenly Market City');const unknown=AUTHORED_PRESENCE.npcs.find(x=>x[2]==='Heavenly Market City'&&!x[3]);assert.ok(unknown);
 const projected=clone(f.state);delete projected.actors.pc_001.areaId;assert.deepEqual(localScheduledNPCs(projected),[]);
 for(const area of Object.keys(AREA_PATHS['Heavenly Market City'])){projected.actors.pc_001.areaId=area;assert.ok(!localScheduledNPCs(projected,{limit:32}).some(x=>x.name===unknown[0]));}
 await deny(f.state,'MEET_NPC',{name:unknown[0]},'NPC_NOT_PRESENT');assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('NPCV2-05 every V2 reader validates identity, receipt, exact rows and backing graph',async()=>{
 const f=await fixture();await meet(f,'Brew Sister Yoon');const name='Brew Sister Yoon';
 const readers=[assertNpcNetwork,validateNpcNetworkState,npcContactLimit,localScheduledNPCs,recentLocalAcquaintances,npcNetworkView,s=>recordNPCMeeting(s,name,s.logicalTick+1)];
 const mutations=[s=>s.npcMemory.network.worldMapHash=WORLD_EXPEDITION_MAP_HASH,s=>s.npcMemory.network.policy='invented',s=>s.npcMemory.network.sourceHash='0'.repeat(64),s=>s.npcMemory.network.enabledRevision=s.revision+1,s=>s.npcMemory.network.enabledTick=s.logicalTick+1,s=>s.npcMemory.contacts[name].visits=256,s=>s.npcMemory.contacts[name].trust=100,s=>s.npcMemory.contacts['Fabricated private NPC']={firstSeenTick:0,lastSeenTick:0,visits:1},s=>s.npcMemory.contacts[name].lastSeenTick=s.logicalTick+1,s=>s.npcMemory.hiddenInfo='forged',s=>delete s.worldExploration,s=>s.worldExploration.networkHash=WORLD_EXPEDITION_MAP_HASH,s=>s.worldExploration.enabledRevision=s.npcMemory.network.enabledRevision];
 for(const mutate of mutations){const copy=clone(f.state);mutate(copy);for(const read of readers)assert.throws(()=>read(copy),/NPC_(MEMORY|NETWORK_STATE)_INVALID/);}
 const rows=clone(f.state);rows.npcMemory.contacts=Object.fromEntries(AUTHORED_PRESENCE.npcs.map(([name])=>[name,{firstSeenTick:0,lastSeenTick:0,visits:1}]));
 assert.equal(validateNPCMemory(rows.npcMemory,rows.logicalTick),true);rows.npcMemory.contacts[name].visits=NPC_VISITS_LIMIT;
 assert.equal(recordNPCMeeting(rows,name,rows.logicalTick+1).contacts[name].visits,255);
 const old=clone(rows.npcMemory);old.version=1;delete old.network;assert.throws(()=>validateNPCMemory(old,rows.logicalTick),/NPC_MEMORY_INVALID/);
});

test('NPCV2-06 real travel and meetings exceed 64 unique contacts; repository replay, both saves, dedup and fork retain proof',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),f=await fixture({repo,network:false});await meet(f,'Brew Sister Yoon');const oldRevision=f.state.revision;await f.run('NPC_NETWORK_ENABLE');
 const groups=new Map();for(const [name,,location,area] of AUTHORED_PRESENCE.npcs)if(locations[location]?.realm==='Mortal Realm'&&(area||locations[location].entryArea===null)){if(!groups.has(location))groups.set(location,[]);groups.get(location).push(name);}
 let last;
 for(const [location,names] of [...groups].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]))){
  await travel(f,location);
  for(const name of names){if(f.state.npcMemory.contacts[name])continue;last=await meet(f,name);if(Object.keys(f.state.npcMemory.contacts).length>=70)break;}
  if(Object.keys(f.state.npcMemory.contacts).length>=70)break;
 }
 const head=await repo.read();assert.equal(Object.keys(head.state.npcMemory.contacts).length,70);assert.equal(head.state.npcMemory.version,2);assertState(head.state);
 const meetingEvents=f.events.filter(x=>x.kind==='MEET_NPC');assert.equal(meetingEvents.length,70);assert.equal(new Set(meetingEvents.map(x=>x.payload.combatCommand.payload.name)).size,70);
 assert.ok(f.events.some(x=>x.kind==='WORLD_EXPEDITION_TRAVEL'));assert.ok(f.events.some(x=>x.kind==='MOVE_AREA'));
 const duplicate=await repo.dispatch(f.lastCommand);assert.equal(duplicate.duplicate,true);assert.equal((await repo.read()).stateHash,head.stateHash);
 assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const restored=new CampaignRepository(new MemoryStorage());await restored.importBundle(await repo.exportBundle('branch-main',{format}));assert.deepEqual((await restored.read()).state.npcMemory,head.state.npcMemory);assert.equal((await restored.verifyReplay()).stateHash,head.stateHash);}
 const fork=await repo.fork({fromRevision:oldRevision,newBranchId:'npc-legacy-fork'});assert.equal(fork.state.npcMemory.version,1);assert.equal(npcContactLimit(fork.state),64);assert.equal(Object.keys(fork.state.npcMemory.contacts).length,1);assert.equal((await repo.read()).stateHash,head.stateHash);
});

test('NPCV2-07 reviewed V2 meetings at simple locations preserve proposal authority and fixed command behavior',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),f=await fixture({repo});await travel(f,'Cloud Recess Tavern');
 const before=clone(f.state),proposal=parseGMJSON(JSON.stringify({version:2,action:{kind:'MEET_NPC',payload:{name:'Auntie Dan-Bi'}}}));
 const staged=await stageGMProposal(before,proposal);assert.equal(staged.ok,true,staged.code);assert.equal((await repo.read()).state.revision,before.revision);
 const done=await approveGMProposal(repo,staged);assert.equal(done.stateHash,staged.review.expectedNextHash);assert.equal(done.nextState.npcMemory.contacts['Auntie Dan-Bi'].visits,1);assert.deepEqual(await replay(before,done.events),done.nextState);
});

test('NPCV2-08 rehashed opt-in and contact patches cannot fabricate memory or bypass semantic replay',async()=>{
 const f=await fixture({network:false}),before=clone(f.state),enabled=await f.run('NPC_NETWORK_ENABLE');
 for(const edit of [e=>delete e.payload.combatCommand,e=>e.payload.changes.push({op:'set',path:['npcMemory','contacts','Auntie Dan-Bi'],value:{firstSeenTick:before.logicalTick,lastSeenTick:before.logicalTick,visits:1}}),e=>e.payload.changes.push({op:'set',path:['npcMemory','network','worldMapHash'],value:WORLD_EXPEDITION_MAP_HASH})]){
  const event=clone(enabled.events[0]);edit(event);delete event.eventHash;event.eventHash=await hashObject(event);await assert.rejects(replay(before,[event]));
 }
 const contactBefore=clone(f.state),met=await meet(f,'Brew Sister Yoon');const event=clone(met.events[0]);event.payload.changes.push({op:'set',path:['npcMemory','contacts','Brew Sister Yoon','visits'],value:255});delete event.eventHash;event.eventHash=await hashObject(event);await assert.rejects(replay(contactBefore,[event]));
});
