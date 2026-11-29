/** Deterministic Creator campaign stress. Every gameplay state originates from
 * real repository commands; no patched heads, fabricated receipts or dice. */
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {creatorToolsView} from '../src/creator/creator-tools.js';
import {sourceAbilityProfile} from '../src/source-systems/ability-profile.js';
import {rpgCombatModifiers} from '../src/source-systems/rpg-progression.js';

const started=performance.now(),repo=new CampaignRepository(new MemoryStorage());
let record=await repo.create({campaignId:'creator-stress',seed:'creator-stress-v1'}),state=record.state;
const latencies=[],counts={},checkpoints=[];
let commits=0,duplicateChecks=0,rejectedChecks=0;
function command(kind,payload={},agent=false){return {commandId:`creator_stress_${state.revision}_${kind}`,campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',origin:agent?'gm-reviewed':'manual-ui',expectedRevision:state.revision,kind,payload,...(agent?{gmSchema:4}:{})};}
async function execute(kind,payload={},agent=false){
 const c=command(kind,payload,agent),time=performance.now(),result=await repo.dispatch(c);
 assert.equal(result.ok,true,`${kind} at ${state.revision}: ${result.code}`);latencies.push(performance.now()-time);
 assert.equal(result.receipt.dice,null,`Unexpected dice for ${kind}`);state=result.nextState;commits++;counts[kind]=(counts[kind]??0)+1;
 if(commits%100===0){
  const duplicate=await repo.dispatch(c);assert.equal(duplicate.ok,true);assert.equal((await repo.read()).state.revision,state.revision);duplicateChecks++;
  const old=canonical(state),bad=command('CREATOR_CURRENCY',{currency:'copper',operation:'remove',amount:Number.MAX_SAFE_INTEGER}),rejected=await repo.dispatch(bad);assert.equal(rejected.ok,false);assert.equal(canonical((await repo.read()).state),old);rejectedChecks++;
 }
 return result;
}
const preset=getCharacterStart('White Jade Initiate');
await execute('CHARACTER_CREATE',{storyStart:preset.name,displayName:'Creator stress player',traits:[...preset.requiredTraits],skills:[],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:preset.locationId,areaId:preset.areaId});
await execute('RPG_ENABLE');
const origin=canonical(state.characterStart),earned=canonical(state.sourceSystems.progression),initialWallet=state.wallets.pc_001.spirit_stones;
const definition=n=>({itemId:'Stress talisman',description:`Player-authored stress talisman ${n}`,slot:'accessory',quantity:1,bonuses:[{type:'resource',variable:'Qi',value:50+n%20},{type:'skill',variable:'Insight',value:1+n%10}]});
await execute('CREATOR_DEFINE_ITEM',definition(0));await execute('SOURCE_EQUIP',{itemId:'Stress talisman'});
let firstLedgerBytes=0;
for(let cycle=0;cycle<50;cycle++){
 await execute('CREATOR_ITEM',{itemId:'Healing Qi Pill',operation:'add',quantity:3});
 await execute('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:Math.floor(state.actors.pc_001.maxHp/2)});
 await execute('SOURCE_CONSUME_ITEM',{itemId:'Healing Qi Pill'});
 await execute('CREATOR_CURRENCY',{currency:'copper',operation:'add',amount:11});
 await execute('CREATOR_CURRENCY',{currency:'copper',operation:'remove',amount:3});
 await execute('CREATOR_DEFINE_ITEM',definition(cycle+1));
 await execute('CREATOR_CONFIG',{agentMode:cycle%2?'auto':'review'});
 await execute('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'add',amount:17},true);
 await execute('CREATOR_ITEM',{itemId:'Spirit Stones',operation:'add',quantity:5},true);
 await execute('SOURCE_REDEEM_STONES',{quantity:5});
 await execute('CREATOR_RESOURCE',{resource:'willpower',operation:'set',amount:Math.floor(state.rpgProgression.maxWillpower/2)});
 await execute('CREATOR_RESTORE',{},true);
 await execute('CREATOR_ITEM',{itemId:'Spirit Herb Bundle',operation:'add',quantity:2});
 await execute('CREATOR_ITEM',{itemId:'Spirit Herb Bundle',operation:'remove',quantity:1});
 await execute('CREATOR_ITEM',{itemId:'Iron Practice Sword',operation:'set',quantity:cycle+1});
 await execute('SOURCE_EQUIP',{itemId:'Iron Practice Sword'});
 await execute('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:0});
 assert.equal(state.actors.pc_001.alive,false);
 await execute('CREATOR_RESTORE');
 await execute('SOURCE_UNEQUIP',{slot:'weapon'});
 await execute('WAIT',{ticks:1});
 assert.equal(canonical(state.characterStart),origin);assert.equal(canonical(state.sourceSystems.progression),earned);
 assert.equal(creatorToolsView(state).available,true);sourceAbilityProfile(state);rpgCombatModifiers(state);
 const ledgerBytes=Buffer.byteLength(canonical(state.creatorTools));if(cycle===0)firstLedgerBytes=ledgerBytes;
 assert.equal(Object.keys(state.creatorTools.customItems).length,1);assert.ok(Object.keys(state.creatorTools.inventoryAdjustments).length<=5);assert.ok(ledgerBytes<1400);
 if((cycle+1)%10===0){
  const verified=await repo.verifyReplay();assert.equal(verified.ok,true);assert.equal(verified.stateHash,(await repo.read()).stateHash);
  const checkpoint={commits,revision:state.revision,logicalTick:state.logicalTick,creatorLedgerBytes:ledgerBytes,stateBytes:Buffer.byteLength(canonical(state)),elapsedMs:Math.round(performance.now()-started)};checkpoints.push(checkpoint);console.log(JSON.stringify({checkpoint}));
 }
}
assert.equal(state.sourceSystems.inventory['Healing Qi Pill'],100);assert.equal(state.sourceConsumables.used['Healing Qi Pill'],50);
assert.equal(state.sourceSystems.inventory['Spirit Herb Bundle'],50);assert.equal(state.sourceSystems.inventory['Iron Practice Sword'],50);
assert.equal(state.wallets.pc_001.copper,400);assert.equal(state.wallets.pc_001.spirit_stones,initialWallet+1100);
const formats=[];
for(const format of ['v1','v2']){
 const exported=await repo.exportBundle('branch-main',{format}),copy=new CampaignRepository(new MemoryStorage()),head=await copy.importBundle(exported);
 assert.deepEqual(head.state,state);assert.equal((await copy.verifyReplay()).stateHash,head.stateHash);
 formats.push({format,bundleBytes:Buffer.byteLength(JSON.stringify(exported)),revision:head.state.revision,stateHash:head.stateHash});
}
const parentHash=(await repo.read()).stateHash,fork=await repo.fork({fromRevision:state.revision,newBranchId:'creator-stress-side-story'});
assert.deepEqual(fork.state.creatorTools,state.creatorTools);assert.deepEqual(fork.state.sourceSystems.inventory,state.sourceSystems.inventory);
assert.equal((await repo.verifyReplay('creator-stress-side-story')).ok,true);assert.equal((await repo.read('branch-main')).stateHash,parentHash);
latencies.sort((a,b)=>a-b);
const output={format:'jianghu-creator-stress-v1',ok:true,commits,mixedLoopCommits:1000,duplicateChecks,rejectedChecks,counts,checkpoints,bundleFormats:formats,forkVerified:true,finalRevision:state.revision,logicalTick:state.logicalTick,stateHash:parentHash,creatorLedgerBytes:Buffer.byteLength(canonical(state.creatorTools)),creatorLedgerGrowthBytes:Buffer.byteLength(canonical(state.creatorTools))-firstLedgerBytes,customDefinitions:Object.keys(state.creatorTools.customItems).length,inventoryAdjustmentKeys:Object.keys(state.creatorTools.inventoryAdjustments).length,elapsedMs:Math.round(performance.now()-started),dispatchLatencyMs:{p50:Math.round(latencies[Math.floor(latencies.length*.5)]),p95:Math.round(latencies[Math.floor(latencies.length*.95)]),max:Math.round(latencies.at(-1))}};
if(process.argv[2]){const target=resolve(process.argv[2]);await mkdir(dirname(target),{recursive:true});await writeFile(target,JSON.stringify(output,null,2)+'\n');}
console.log(JSON.stringify(output,null,2));
