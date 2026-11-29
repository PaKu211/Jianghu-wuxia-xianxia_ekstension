import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {CONTRACTS} from '../src/world/contracts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {characterDepartureOption} from '../src/world/character-journey.js';
import {stageGMProposal,approveGMProposal} from '../src/ai/gm-orchestrator.js';
const issuer='Ferry Captain Yoon',job={contractId:'market-day-labor'};
async function fixture(name){const p=getCharacterStart(name),repo=new CampaignRepository(new MemoryStorage());await repo.createCharacter({campaignId:'e2-economy',seed:'00000000000000000000000000000001'},
 {storyStart:name,displayName:'Lin',traits:[...p.requiredTraits],skills:[...p.suggestedSkills],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});return repo;}
async function run(repo,kind,payload={},expected){const s=(await repo.read()).state,r=await repo.dispatch({commandId:`e2-economy-${s.revision}-${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});if(expected){assert.equal(r.ok,false);assert.equal(r.code,expected);assert.equal((await repo.read()).state.revision,s.revision);}else assert.ok(r.ok,r.code);return (await repo.read()).state;}
async function present(repo){for(let i=0;i<33;i++){const s=(await repo.read()).state;if(localScheduledNPCs(s,{limit:32}).some(n=>n.name===issuer))return;await run(repo,'WAIT',{ticks:1});}throw Error('Issuer absent');}
async function arrive(repo){const s=(await repo.read()).state,departure=characterDepartureOption(s);for(const toArea of routeWithinLocation(s.actors.pc_001.locationId,s.actors.pc_001.areaId,departure.departureArea).slice(1))await run(repo,'MOVE_AREA',{toArea});await run(repo,'CHARACTER_DEPART');await run(repo,'WORLD_LIFE_ENABLE');await present(repo);await run(repo,'MEET_NPC',{name:issuer});}

test('E2 mortal can leave authored start and earn without Qi, fares, admin grants or automatic payment',async()=>{
 const repo=await fixture('Turned Away at the Gate'),start=(await repo.read()).state;
 assert.equal(start.actors.pc_001.qi,0);await arrive(repo);
 const before=(await repo.read()).state.wallets.pc_001.spirit_stones;
 await present(repo);await run(repo,'CONTRACT_ACCEPT',job);await present(repo);
 await run(repo,'CONTRACT_CLAIM',job,'CONTRACT_OBJECTIVE_INCOMPLETE');
 const fulfilled=await run(repo,'CONTRACT_FULFILL',job);assert.equal(fulfilled.actors.pc_001.qi,0);assert.equal(fulfilled.wallets.pc_001.spirit_stones,before);
 await present(repo);const paid=await run(repo,'CONTRACT_CLAIM',job);
 assert.equal(paid.wallets.pc_001.spirit_stones,before+4);assert.equal(paid.worldContracts.earned,4);assert.equal(paid.actors.pc_001.maxQi,0);
 await run(repo,'CONTRACT_CLAIM',job,'CONTRACT_NOT_ACTIVE');await present(repo);await run(repo,'CONTRACT_ACCEPT',job,'CONTRACT_COOLDOWN');
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const copy=new CampaignRepository(new MemoryStorage());assert.equal((await copy.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);}
 const bundle=await repo.exportBundle('branch-main',{format:'v1'});assert.equal(bundle.bundle.commits.some(row=>row.event?.kind==='ADMIN_GRANT'),false);
});

test('E2 zero-purse academy character can fund transit through reviewed ordinary work',async()=>{
 const repo=await fixture('White Jade Initiate');assert.equal((await repo.read()).state.wallets.pc_001.spirit_stones,0);await arrive(repo);
 for(let round=0;round<3;round++){
  if(round)await run(repo,'WAIT',{ticks:32});await present(repo);
  const staged=await stageGMProposal((await repo.read()).state,{version:2,kind:'CONTRACT_ACCEPT',payload:job});assert.ok(staged.ok,staged.code);
  const balance=(await repo.read()).state.wallets.pc_001.spirit_stones;
  const approved=await approveGMProposal(repo,staged);assert.ok(approved.ok,approved.code);
  await present(repo);await run(repo,'CONTRACT_FULFILL',job);await present(repo);await run(repo,'CONTRACT_CLAIM',job);
  assert.equal((await repo.read()).state.wallets.pc_001.spirit_stones,balance+4);
 }
 const s=await run(repo,'TRAVEL_LOCATION',{toLocation:'Spirit Herb Market'});
 assert.equal(s.wallets.pc_001.spirit_stones,2);assert.equal(s.actors.pc_001.locationId,'Spirit Herb Market');assert.equal(s.worldContracts.earned,12);
 assert.equal(CONTRACTS['market-assistance'].qi,10);assert.equal(CONTRACTS['market-assistance'].reward,6);
 assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);
});
