import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {getCharacterStart,listCharacterStarts} from '../src/source-systems/character-starts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {characterDepartureOption} from '../src/world/character-journey.js';
import {previewRestRecovery,applyRestRecovery,RECOVERY_SHELTERS,verifyRecoveryShelters} from '../src/world/rest-recovery.js';
import {previewTrainingSpar,applyTrainingSpar,verifyTrainingOpponents} from '../src/world/training-spar.js';
import {previewWalking,applyWalking,walkingOptions} from '../src/world/walking.js';

const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
function payload(name){const p=getCharacterStart(name);return {storyStart:name,displayName:'Lin',traits:[...p.requiredTraits],skills:[...p.suggestedSkills],attributes:{...attrs},locationId:p.locationId,areaId:p.areaId};}
const command=(s,kind,data={},extra={})=>({campaignId:s.campaignId,branchId:s.branchId,commandId:`e3-${s.revision}-${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload:data,...extra});
async function success(s,kind,data={},extra={}){const result=await apply(s,command(s,kind,data,extra));assert.ok(result.ok,`${kind}: ${result.code}`);return result;}
async function deny(s,kind,data,code,extra={}){const before=canonical(s),result=await apply(s,command(s,kind,data,extra));assert.equal(result.ok,false);if(code)assert.equal(result.code,code);assert.equal(canonical(s),before);assert.equal(canonical(result.nextState),before);assert.equal(result.events.length,0);}
async function run(repo,kind,data={}){const s=(await repo.read()).state,r=await repo.dispatch(command(s,kind,data));assert.ok(r.ok,`${kind}: ${r.code}`);return (await repo.read()).state;}
async function forgery(before,event,edit){const copy=clone(event);edit(copy);delete copy.eventHash;copy.eventHash=await hashObject(copy);await assert.rejects(replay(before,[copy]));}

test('E3R-01 shelter and opponent names exist; every beginner can reach a recovery shelter',()=>{
 assert.deepEqual(verifyRecoveryShelters(),{shelters:10,ticks:16});assert.deepEqual(verifyTrainingOpponents(),{opponents:2,ticks:8});
 for(const p of listCharacterStarts()){
  if(p.locationId==='Amber Brew Village'){assert.ok(routeWithinLocation(p.locationId,p.areaId,RECOVERY_SHELTERS[p.locationId]));continue;}
  // All other starts already have a verified fare-free departure to Amber.
  const s={characterStart:{storyStart:p.name},actors:{pc_001:{locationId:p.locationId,areaId:p.areaId}}};
  const option=characterDepartureOption(s);assert.ok(option,p.name);
  assert.ok(routeWithinLocation(p.locationId,p.areaId,option.departureArea),p.name);
 }
 assert.deepEqual(routeWithinLocation('Amber Brew Village','Market Square','cottage'),['Market Square','cottage']);
});

test('E3R-02 free rest restores only bounded living HP/meridians and replays exactly',async()=>{
 const s=await initialState();s.actors.pc_001.areaId='cottage';s.actors.pc_001.hp=67;s.actors.pc_001.qi=0;s.actors.pc_001.meridianIntegrity=58;s.wallets.pc_001.spirit_stones=0;
 const before=clone(s),r=await success(s,'REST_RECOVER'),a=r.nextState.actors.pc_001;
 assert.equal(a.hp,87);assert.equal(a.meridianIntegrity,68);assert.equal(a.qi,0);assert.equal(a.cultivationProgress,before.actors.pc_001.cultivationProgress);assert.equal(r.nextState.logicalTick,16);
 assert.deepEqual(r.nextState.wallets,before.wallets);assert.deepEqual(r.nextState.inventories,before.inventories);assert.deepEqual(r.nextState.actors.npc_001,before.actors.npc_001);assert.equal(r.events[0].rollReceipt,null);
 assert.deepEqual(await replay(s,r.events),r.nextState);assert.deepEqual(s,before);
});

test('E3R-03 recovery cannot resurrect, run remotely, waste a full rest or accept hidden payloads',async()=>{
 const s=await initialState();s.actors.pc_001.areaId='cottage';s.actors.pc_001.hp=90;
 await deny(s,'REST_RECOVER',{hp:999},'REST_RECOVERY_PAYLOAD_INVALID');
 await deny(s,'REST_RECOVER',{},'REST_RECOVERY_REQUIRES_PLAYER',{origin:'gm-reviewed'});
 await deny(s,'REST_RECOVER',{},'REST_RECOVERY_REQUIRES_PLAYER',{actorId:'npc_001'});
 const dead=clone(s);dead.actors.pc_001.hp=0;dead.actors.pc_001.alive=false;await deny(dead,'REST_RECOVER',{},'ACTOR_INCAPACITATED');
 const full=clone(s);full.actors.pc_001.hp=100;full.actors.pc_001.meridianIntegrity=100;await deny(full,'REST_RECOVER',{},'REST_RECOVERY_NO_EFFECT');
 const street=clone(s);street.actors.pc_001.areaId='Market Square';await deny(street,'REST_RECOVER',{},'REST_RECOVERY_SHELTER_REQUIRED');
 const conflict=clone(s);conflict.sourceCombat={bind:{targetId:'npc_001'}};
 assert.throws(()=>previewRestRecovery(conflict,{actorId:'pc_001',origin:'manual-ui',kind:'REST_RECOVER',payload:{}}),/ACTIVE_ENCOUNTER/);
 const gate=previewRestRecovery(s,{actorId:'pc_001',origin:'manual-ui',kind:'REST_RECOVER',payload:{}}),snapshot=canonical(s);
 assert.throws(()=>applyRestRecovery(s,{...gate,hp:1000}),/GATE_INVALID/);assert.equal(canonical(s),snapshot);
});

test('E3R-04 repeated practice is nonlethal and independent of an already-dead legacy NPC',async()=>{
 const genesis=await initialState();genesis.actors.npc_001.hp=0;genesis.actors.npc_001.alive=false;genesis.actors.pc_001.qi=0;
 let s=genesis;const events=[];
 for(let i=0;i<25;i++){const r=await success(s,'SPAR_TRAINING',{opponent:'Practice partner'});events.push(...r.events);s=r.nextState;}
 assert.equal(s.actors.pc_001.hp,1);assert.equal(s.actors.pc_001.alive,true);assert.equal(s.actors.pc_001.qi,0);assert.deepEqual(s.actors.npc_001,genesis.actors.npc_001);
 assert.equal(s.trainingSpar.bouts['Practice partner'].count,25);assert.equal(s.logicalTick,200);assert.deepEqual(s.wallets,genesis.wallets);assert.deepEqual(s.actors.pc_001.masteryByTechnique,genesis.actors.pc_001.masteryByTechnique);
 await deny(s,'SPAR_TRAINING',{opponent:'Practice partner'},'TRAINING_SPAR_RECOVERY_REQUIRED');
 assert.deepEqual(await replay(genesis,events),s);
 s=(await success(s,'MOVE_AREA',{toArea:'cottage'})).nextState;s=(await success(s,'REST_RECOVER')).nextState;
 assert.equal(s.actors.pc_001.hp,21);assert.equal(s.actors.npc_001.alive,false);
});

test('E3R-05 Yeon-Ah practice requires an actual local meeting and preserves NPC state',async()=>{
 const genesis=await initialState();let s=(await success(genesis,'CHARACTER_CREATE',payload('White Jade Initiate'))).nextState;
 s=(await success(s,'MOVE_AREA',{toArea:'Meditation Gardens'})).nextState;
 await deny(s,'SPAR_TRAINING',{opponent:'Disciple Yeon-Ah'},'TRAINING_SPAR_MEETING_REQUIRED');
 s=(await success(s,'MEET_NPC',{name:'Disciple Yeon-Ah'})).nextState;
 const before=s,r=await success(s,'SPAR_TRAINING',{opponent:'Disciple Yeon-Ah'}),row=r.nextState.trainingSpar.bouts['Disciple Yeon-Ah'];
 assert.equal(row.lastRevision,s.revision+1);assert.equal(row.lastTick,s.logicalTick+8);assert.equal(row.locationId,'White Jade Academy');assert.equal(row.areaId,'Meditation Gardens');
 assert.equal(r.nextState.actors.pc_001.hp,s.actors.pc_001.hp-4);assert.deepEqual(r.nextState.actors.npc_001,s.actors.npc_001);assert.equal(Object.keys(r.nextState.actors).length,2);assert.equal(r.nextState.sourceSystems.training['Qi Circulation'],undefined);
 assert.deepEqual(await replay(before,r.events),r.nextState);
 const away=(await success(r.nextState,'MOVE_AREA',{toArea:'Lecture Hall'})).nextState;
 await deny(away,'SPAR_TRAINING',{opponent:'Disciple Yeon-Ah'},'TRAINING_SPAR_NPC_NOT_PRESENT');
});

test('E3R-06 forged spar gates, roll or receipt cannot create reward or fake lesson evidence',async()=>{
 const s=await initialState(),c=command(s,'SPAR_TRAINING',{opponent:'Practice partner'}),gate=previewTrainingSpar(s,c),before=canonical(s);
 assert.throws(()=>applyTrainingSpar(s,c,{...gate,fatigue:0},{face:20}),/GATE_INVALID/);assert.throws(()=>applyTrainingSpar(s,c,gate,{face:21}),/ROLL_INVALID/);assert.equal(canonical(s),before);
 const r=await success(s,'SPAR_TRAINING',{opponent:'Practice partner'});
 await forgery(s,r.events[0],e=>{e.payload.changes.push({path:['wallets','pc_001','spirit_stones'],op:'set',value:999});});
 await forgery(s,r.events[0],e=>{delete e.payload.combatCommand;});
 await forgery(s,r.events[0],e=>{e.rollReceipt.face=e.rollReceipt.face===20?19:20;});
 await forgery(s,r.events[0],e=>{const patch=e.payload.changes.find(x=>x.path[0]==='trainingSpar');patch.value.bouts['Practice partner'].count=2;});
});

test('E3R-07 a zero-Qi mortal can return after spending the last fare, then spar/rest/save/fork',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());await repo.createCharacter({campaignId:'e3-poor-traveler'},payload('A Field to Tend'));
 let s=(await repo.read()).state;const departure=characterDepartureOption(s);
 for(const toArea of routeWithinLocation(s.actors.pc_001.locationId,s.actors.pc_001.areaId,departure.departureArea).slice(1))s=await run(repo,'MOVE_AREA',{toArea});
 s=await run(repo,'CHARACTER_DEPART');assert.equal(s.wallets.pc_001.spirit_stones,5);
 s=await run(repo,'TRAVEL_LOCATION',{toLocation:'Verdant Exchange'});assert.equal(s.wallets.pc_001.spirit_stones,0);
 await deny(s,'TRAVEL_LOCATION',{toLocation:'Amber Brew Village'},'TRAVEL_FUNDS_INSUFFICIENT');
 const tick=s.logicalTick;s=await run(repo,'WALK_LOCATION',{toLocation:'Amber Brew Village'});assert.equal(s.logicalTick,tick+24);assert.equal(s.wallets.pc_001.spirit_stones,0);assert.equal(s.actors.pc_001.qi,0);
 s=await run(repo,'SPAR_TRAINING',{opponent:'Practice partner'});s=await run(repo,'MOVE_AREA',{toArea:'cottage'});s=await run(repo,'REST_RECOVER');assert.equal(s.actors.pc_001.hp,s.actors.pc_001.maxHp);assert.equal(s.actors.pc_001.maxQi,0);
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage());assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal((await target.verifyReplay()).stateHash,head.stateHash);}
 const fork=await repo.fork({fromBranchId:'branch-main',fromRevision:s.revision,newBranchId:'rested-branch'});assert.equal(fork.state.actors.pc_001.hp,s.actors.pc_001.hp);assert.equal((await repo.verifyReplay('rested-branch')).stateHash,fork.stateHash);
});

test('E3R-08 paid and walking receipts alternate without invalidating earlier journeys',async()=>{
 const genesis=await initialState();let s=genesis;const events=[];
 for(const [kind,toLocation] of [['TRAVEL_LOCATION','Verdant Exchange'],['WALK_LOCATION','Amber Brew Village'],['TRAVEL_LOCATION','Spirit Herb Market'],['WALK_LOCATION','Cloud Bridge Pavilion'],['TRAVEL_LOCATION','Moonveil Teahouse'],['WALK_LOCATION','Cloud Bridge Pavilion'],['TRAVEL_LOCATION','Spirit Herb Market']]){
  const r=await success(s,kind,{toLocation});s=r.nextState;events.push(...r.events);assertState(s);
 }
 assert.equal(s.worldWalking.trips,3);assert.equal(s.worldWalking.totalTicks,72);assert.equal(s.worldTravel.trips,4);assert.equal(s.worldTravel.totalFare,25);assert.equal(s.wallets.pc_001.spirit_stones,225);
 assert.deepEqual(await replay(genesis,events),s);
 const stale=clone(s);stale.worldWalking.last.arrivalTick=s.logicalTick+1;assert.throws(()=>assertState(stale),/WALKING_STATE_INVALID/);
});

test('E3R-09 walking keeps curated routes, exact payload, manual ownership and movement gates',async()=>{
 const s=await initialState();s.wallets.pc_001.spirit_stones=0;
 assert.equal(walkingOptions(s).find(o=>o.toLocation==='Verdant Exchange').ready,true);
 await deny(s,'WALK_LOCATION',{toLocation:'White Jade Academy'},'WALKING_LINK_NOT_SUPPORTED');
 await deny(s,'WALK_LOCATION',{toLocation:'Verdant Exchange',fare:-1},'WALKING_PAYLOAD_INVALID');
 await deny(s,'WALK_LOCATION',{toLocation:'Verdant Exchange'},'WALKING_REQUIRES_PLAYER',{origin:'gm-reviewed'});
 await deny(s,'WALK_LOCATION',{toLocation:'Verdant Exchange'},'WALKING_REQUIRES_PLAYER',{actorId:'npc_001'});
 const wrong=clone(s);wrong.actors.pc_001.areaId='cottage';await deny(wrong,'WALK_LOCATION',{toLocation:'Verdant Exchange'},'WALKING_DEPARTURE_AREA_REQUIRED');
 const c=command(s,'WALK_LOCATION',{toLocation:'Verdant Exchange'}),gate=previewWalking(s,c),before=canonical(s);
 assert.throws(()=>applyWalking(s,{...gate,ticks:1,arrivalTick:1}),/GATE_INVALID/);assert.equal(canonical(s),before);
 const bound=clone(s);bound.sourceCombat={format:'jianghu-source-combat-v2',ward:null,reinforcement:null,bind:{targetId:'pc_001',castTick:0,expiresAt:100}};
 assert.throws(()=>previewWalking(bound,c),/COMBAT_IMMOBILIZED/);
 const high=clone(s);high.logicalTick=Number.MAX_SAFE_INTEGER;assert.throws(()=>previewWalking(high,c),/INVALID_INTEGER/);
});

test('E3R-10 rehashed walking and later receipt removal fail semantic replay',async()=>{
 const s=await initialState(),r=await success(s,'WALK_LOCATION',{toLocation:'Verdant Exchange'});
 await forgery(s,r.events[0],e=>{e.payload.changes.push({path:['wallets','pc_001','spirit_stones'],op:'set',value:999});});
 await forgery(s,r.events[0],e=>{delete e.payload.combatCommand;});
 const wait=await success(r.nextState,'WAIT',{ticks:1});
 await forgery(r.nextState,wait.events[0],e=>{e.payload.changes.push({path:['worldWalking'],op:'remove'});});
});

test('E3R-11 prior walking cannot be laundered into an unused one-time character departure',async()=>{
 let s=(await success(await initialState(),'CHARACTER_CREATE',payload('A Field to Tend'))).nextState;
 const hub='Main Field';for(const toArea of routeWithinLocation(s.actors.pc_001.locationId,s.actors.pc_001.areaId,hub).slice(1))s=(await success(s,'MOVE_AREA',{toArea})).nextState;
 s=(await success(s,'WALK_LOCATION',{toLocation:"Wayfarer's Rest Inn"})).nextState;
 s=(await success(s,'WALK_LOCATION',{toLocation:'Spirit Grain Farm'})).nextState;
 await deny(s,'CHARACTER_DEPART',{},'CHARACTER_DEPART_AFTER_TRAVEL');
});

test('E3R-12 new recovery ledgers force semantic replay for later legacy-shaped actions',async()=>{
 const s=await initialState();s.actors.pc_001.areaId='cottage';const r=await success(s,'REST_RECOVER');
 const wait=await success(r.nextState,'WAIT',{ticks:1});assert.ok(wait.events[0].payload.combatCommand);
 await forgery(r.nextState,wait.events[0],e=>{e.payload.changes.push({path:['restRecovery'],op:'remove'});});
 await forgery(s,r.events[0],e=>{e.payload.changes.push({path:['actors','pc_001','meridianIntegrity'],op:'set',value:100});});
});
