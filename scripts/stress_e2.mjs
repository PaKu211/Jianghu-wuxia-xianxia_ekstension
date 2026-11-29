/** Real E2 commands: mortal origin, walking, jobs, practice and paid transit.
 * No injected resources, admin grants, AI provider, or native-device claim. */
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {characterDepartureOption} from '../src/world/character-journey.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {TRAINABLE_SKILLS,EXTENDED_SKILLS,GENERALIZED_SKILLS} from '../src/source-systems/training.js';
const cycles=Number(process.env.JH_E2_CYCLES??100);assert.ok(Number.isSafeInteger(cycles)&&cycles>=1&&cycles<=500);
const start=performance.now(),kv=new MemoryStorage(),repo=new CampaignRepository(kv),preset=getCharacterStart('Letters for a Living');
let s=(await repo.createCharacter({campaignId:'e2-mortal-long',seed:'00000000000000000000000000000001'},
 {storyStart:preset.name,displayName:'Lin the Scribe',traits:[...preset.requiredTraits],skills:[...preset.suggestedSkills],
  attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:preset.locationId,areaId:preset.areaId})).state;
const initialPurse=s.wallets.pc_001.spirit_stones,kinds={CHARACTER_CREATE:1},times=[],job={contractId:'market-day-labor'},issuer='Ferry Captain Yoon';
async function go(kind,payload={}){const t=performance.now();const r=await repo.dispatch({commandId:`e2-long-${s.revision}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});assert.ok(r.ok,`${kind}: ${r.code}`);times.push(performance.now()-t);s=r.nextState;kinds[kind]=(kinds[kind]??0)+1;assert.equal(s.actors.pc_001.qi,0);assert.equal(s.actors.pc_001.maxQi,0);return r;}
async function present(){for(let i=0;i<33;i++){if(localScheduledNPCs(s,{limit:32}).some(n=>n.name===issuer))return;await go('WAIT',{ticks:1});}throw Error('NPC absent for bounded schedule');}
const departure=characterDepartureOption(s);for(const toArea of routeWithinLocation(s.actors.pc_001.locationId,s.actors.pc_001.areaId,departure.departureArea).slice(1))await go('MOVE_AREA',{toArea});
await go('CHARACTER_DEPART');await go('WORLD_LIFE_ENABLE');await present();await go('MEET_NPC',{name:issuer});
for(let i=0;i<cycles;i++){
 const last=s.worldContracts?.paid?.[job.contractId];if(last&&s.logicalTick-last.lastPaidAt<32)await go('WAIT',{ticks:32-(s.logicalTick-last.lastPaidAt)});
 await present();await go('CONTRACT_ACCEPT',job);await present();const purse=s.wallets.pc_001.spirit_stones;
 await go('CONTRACT_FULFILL',job);assert.equal(s.wallets.pc_001.spirit_stones,purse);await present();await go('CONTRACT_CLAIM',job);
 assert.equal(s.wallets.pc_001.spirit_stones,purse+4);
 const skill=preset.suggestedSkills[i%preset.suggestedSkills.length];
 const kind=TRAINABLE_SKILLS.includes(skill)?'SOURCE_TRAIN_SKILL':EXTENDED_SKILLS.includes(skill)?'SOURCE_TRAIN_EXTENDED':GENERALIZED_SKILLS.includes(skill)?'SOURCE_TRAIN_GENERALIZED':null;
 assert.ok(kind);await go(kind,{name:skill});await go('MEDITATE');
 if(i%10===9){await go('TRAVEL_LOCATION',{toLocation:'Spirit Herb Market'});await go('TRAVEL_LOCATION',{toLocation:'Amber Brew Village'});}
}
assert.equal(kinds.ADMIN_GRANT,undefined);assert.equal(s.worldContracts.earned,cycles*4);
assert.equal(s.wallets.pc_001.spirit_stones,initialPurse+cycles*4-Math.floor(cycles/10)*20);
const head=await repo.read(),executionMs=performance.now()-start,rt=performance.now();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);const replayMs=performance.now()-rt;
const formats={};for(const format of ['v1','v2']){const bundle=await repo.exportBundle('branch-main',{format}),copy=new CampaignRepository(new MemoryStorage());assert.equal((await copy.importBundle(bundle)).stateHash,head.stateHash);assert.equal((await copy.verifyReplay()).stateHash,head.stateHash);formats[format]={bytes:Buffer.byteLength(JSON.stringify(bundle)),hash:head.stateHash};}
const ft=performance.now(),fork=await repo.fork({fromRevision:2,newBranchId:'e2-after-walk'});const forkMs=performance.now()-ft;assert.equal((await repo.verifyReplay('e2-after-walk')).stateHash,fork.stateHash);assert.equal((await repo.read()).stateHash,head.stateHash);
const sorted=[...times].sort((a,b)=>a-b);
console.log(JSON.stringify({suite:'E2_MORTAL_MIXED',cycles,commits:s.revision,logicalTick:s.logicalTick,failures:0,kinds,initialPurse,wallet:s.wallets.pc_001.spirit_stones,qi:s.actors.pc_001.qi,earned:s.worldContracts.earned,headHash:head.stateHash,executionMs,replayMs,forkMs,medianMs:sorted[Math.floor(sorted.length/2)],p95Ms:sorted[Math.floor(sorted.length*.95)],rssBytes:process.memoryUsage().rss,formats},null,2));
