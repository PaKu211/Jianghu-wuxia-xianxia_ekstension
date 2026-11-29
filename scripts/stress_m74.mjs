/** M7.4 real CampaignRepository mixed stress, six seeded campaigns, no test-only grants. */
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {preview} from '../src/core/kernel.js';
import {hashObject} from '../src/core/crypto.js';
const start=performance.now(),attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},skills=['Qi Circulation','Insight','Meditation'];
const counts={},denials={},outcomes={wardCast:0,wardAbsorbed:0,wardEndedWithoutAbsorption:0,burstHit:0,burstMiss:0,deadTarget:0};
let attempts=0,commits=0,denied=0,retries=0;const reports=[];
for(let i=0;i<6;i++){
 let random=(0xb9214381+i)>>>0;const rand=n=>{random=(Math.imul(random,1664525)+1013904223)>>>0;return (random>>>8)%n;};
 const storage=new MemoryStorage(),repo=new CampaignRepository(storage);let state=(await repo.create({campaignId:'m74-'+i,seed:(BigInt(i+1)*0x123456789abcdefn).toString(16).padStart(32,'0')})).state;
 async function call(kind,payload,{actorId='pc_001',origin='manual-ui',expect=null,retry=false}={}){
  const cmd={commandId:`s${i}_${attempts++}`,campaignId:state.campaignId,branchId:state.branchId,actorId,origin,expectedRevision:state.revision,kind,payload};
  const old=state,hash=await hashObject(old),gate=preview(old,cmd),r=await repo.dispatch(cmd);
  assert.equal(r.ok,expect??gate.ok,`${kind}: ${r.code}`);
  if(!r.ok){denied++;denials[r.code]=(denials[r.code]||0)+1;assert.equal((await repo.read()).stateHash,hash);return r;}
  commits++;counts[kind]=(counts[kind]||0)+1;state=r.nextState;
  assert.ok(state.actors.pc_001.hp>=0&&state.actors.pc_001.qi>=0&&state.actors.npc_001.hp>=0&&state.actors.npc_001.meridianIntegrity>=0);
  assert.equal(state.revision,old.revision+1);
  if(kind==='COMBAT_CAST'&&payload.name==='Qi Ward')outcomes.wardCast++;
  if(kind==='COMBAT_CAST'&&payload.name==='Qi Burst')outcomes[r.receipt.summary.includes(' missed ')?'burstMiss':'burstHit']++;
  if(old.sourceCombat?.ward&&!state.sourceCombat?.ward){if(r.receipt.summary.includes('Ward absorbed'))outcomes.wardAbsorbed++;else outcomes.wardEndedWithoutAbsorption++;}
  if(old.actors.npc_001.alive&&!state.actors.npc_001.alive)outcomes.deadTarget++;
  if(retry){const dupe=await repo.dispatch(cmd);assert.equal(dupe.duplicate,true);assert.equal(dupe.stateHash,r.stateHash);retries++;}
  return r;
 }
 await call('SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills},{expect:true});await call('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs},{expect:true});await call('SOURCE_ENABLE_PROGRESSION',{},{expect:true});
 for(const name of skills)for(let n=0;n<20;n++)await call('SOURCE_TRAIN_SKILL',{name},{expect:true});
 await call('SOURCE_LEARN_ABILITY',{name:'Qi Ward'},{expect:true});await call('SOURCE_LEARN_ABILITY',{name:'Qi Burst'},{expect:true});
 const pre=state.revision;await call('COMBAT_CAST',{name:'Qi Ward'},{expect:true,retry:true});
 await call('COMBAT_CAST',{name:'Qi Ward'},{expect:false});
 await call('ATTACK',{targetId:'pc_001',techniqueId:'basic_sword'},{actorId:'npc_001',expect:true});
 await call('COMBAT_CAST',{name:'Qi Burst',targetId:'pc_001'},{expect:false});
 for(let n=0;n<180;n++){
  const k=rand(12);
  // Ward-heavy seeds exercise prolonged combat. Other seeds exercise Burst and lethal hits.
  if(k===0||k===1)await call('COMBAT_CAST',{name:'Qi Ward'},{retry:n%17===0});
  else if(k===2&&i>=3)await call('COMBAT_CAST',{name:'Qi Burst',targetId:'npc_001'},{retry:n%13===0});
  else if(k===3||k===4)await call('ATTACK',{targetId:'pc_001',techniqueId:'basic_sword'},{actorId:'npc_001'});
  else if(k===5)await call('MEDITATE',{},{});
  else if(k===6)await call('MEDITATE',{},{actorId:'npc_001'});
  else if(k===7)await call('WAIT',{ticks:1+rand(8)});
  else if(k===8)await call('SOURCE_TRAIN_SKILL',{name:skills[rand(3)]});
  else if(k===9)await call('COMBAT_CAST',{name:'Qi Burst',targetId:'missing'},{expect:false});
  else if(k===10)await call('COMBAT_CAST',{name:'Qi Ward'},{origin:'ai-model',expect:false});
  else if(k===11&&i>=3)await call('ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'});
  else await call('WAIT',{ticks:1});
 }
 const head=await repo.read(),verified=await repo.verifyReplay();assert.equal(verified.stateHash,head.stateHash);
 const restored=new CampaignRepository(new MemoryStorage());assert.equal((await restored.importBundle(await repo.exportBundle('branch-main',{format:i%2?'v1':'v2'}))).stateHash,head.stateHash);assert.equal((await restored.verifyReplay()).stateHash,head.stateHash);
 const fork=await repo.fork({fromRevision:pre,newBranchId:'pre-combat'});assert.equal(fork.state.sourceCombat,undefined);assert.equal((await repo.verifyReplay('pre-combat')).ok,true);
 assert.equal((await repo.read()).stateHash,head.stateHash);
 reports.push({seed:i+1,revision:state.revision,tick:state.logicalTick,pcHp:state.actors.pc_001.hp,npcHp:state.actors.npc_001.hp,hash:head.stateHash});
}
assert.ok(outcomes.wardCast>=6&&outcomes.wardAbsorbed>0&&outcomes.wardEndedWithoutAbsorption>0&&outcomes.burstHit>0&&outcomes.burstMiss>0&&outcomes.deadTarget>0,JSON.stringify(outcomes));
console.log(JSON.stringify({status:'PASS',attempts,commits,expectedDenials:denied,idempotentRetries:retries,counts,denials,outcomes,campaigns:reports,elapsedMs:Math.round(performance.now()-start)},null,2));
