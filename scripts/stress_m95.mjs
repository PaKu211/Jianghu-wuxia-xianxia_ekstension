import assert from 'node:assert/strict';import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';import {localScheduledNPCs} from '../src/world/npc-autonomy.js';import {reliabilityAt} from '../src/world/relationships.js';
let seq=0;const N='Ferry Captain Yoon',stats={attempts:0,commits:0,denials:0,kept:0,missed:0,declined:0,retries:0,bundles:0,forks:0};
for(let j=0;j<4;j++){
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:`m95-${j}`,seed:j.toString(16).padStart(32,'0')})).state;
 const send=async(kind,payload={},deny)=>{const c={commandId:`m95-${++seq}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload};const r=await repo.dispatch(c);stats.attempts++;if(deny){assert.equal(r.code,deny);stats.denials++;return;}assert.ok(r.ok,`${kind}: ${r.code}`);s=r.nextState;stats.commits++;if(stats.commits%11===0){assert.equal((await repo.dispatch(c)).duplicate,true);stats.retries++;}};
 const wait=ticks=>send('WAIT',{ticks});const present=async()=>{for(let i=0;i<32;i++){if(localScheduledNPCs(s,{limit:32}).some(n=>n.name===N))return;await wait(1);}throw Error('NPC absent >32 ticks');};
 const a=()=>s.npcRelationships.contacts[N].appointment;
 await send('WORLD_LIFE_ENABLE');await send('RELATIONSHIPS_ENABLE');await present();await send('MEET_NPC',{name:N});await send('NPC_APPOINTMENT_REQUEST',{npc:N});await wait(4);assert.equal(a().status,'DECLINED');stats.declined++;await wait(8);const forkRev=s.revision;
 for(let round=0;round<4;round++){
  for(let i=0;i<7;i++){await present();await send('SOCIAL_APPROACH',{name:N,topic:'greeting'});await wait(4);}
  await present();await send('NPC_APPOINTMENT_REQUEST',{npc:N});await send('NPC_APPOINTMENT_REQUEST',{npc:N},localScheduledNPCs(s,{limit:32}).some(n=>n.name===N)?'APPOINTMENT_ACTIVE':'RELATIONSHIPS_NPC_NOT_PRESENT');await wait(4);assert.equal(a().status,'INVITED');
  if(round%2===0){await present();if(a().status==='INVITED'){await send('NPC_APPOINTMENT_KEEP',{npc:N});stats.kept++;}else{assert.equal(a().status,'MISSED');stats.missed++;}}
  else{await wait(16);assert.equal(a().status,'MISSED');stats.missed++;}
  assert.equal(reliabilityAt(s,N),Math.max(-10,Math.min(10,s.npcRelationships.contacts[N].kept*2-s.npcRelationships.contacts[N].missed*3)));await wait(8);
 }
 const h=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,h.stateHash);
 for(const format of ['v1','v2']){const d=new CampaignRepository(new MemoryStorage());assert.equal((await d.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,h.stateHash);assert.equal((await d.verifyReplay()).stateHash,h.stateHash);stats.bundles++;}
 const f=await repo.fork({fromRevision:forkRev,newBranchId:'rel-fork'});assert.equal(f.state.npcRelationships.contacts[N].appointment.status,'DECLINED');assert.equal((await repo.verifyReplay('rel-fork')).stateHash,f.stateHash);stats.forks++;
}
console.log(JSON.stringify({...stats,unexpectedFailures:0},null,2));
