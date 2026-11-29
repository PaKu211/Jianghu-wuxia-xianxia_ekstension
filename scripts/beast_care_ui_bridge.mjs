// Test-only bridge. No real host, network, or provider.
import readline from 'node:readline';
import {fresh,bond,custom} from './beast_care_fixture.mjs';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
const f=await fresh();const id=await bond(f);const fake=await custom(f,'ui-not-a-beast','Spirit Beast');await f.go('NPC_PARTY_RECRUIT',{npcId:fake});await f.go('CREATOR_NPC_VITALS',{npcId:fake,hp:1,qi:0});
if((f.s.logicalTick+1)%4===0)await f.go('WAIT',{ticks:1});
const a=f.s.actors[id];await f.go('CREATOR_NPC_VITALS',{npcId:id,hp:a.maxHp-20,qi:a.qi});
console.log(JSON.stringify({state:f.s,id,fake}));
for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
 try{const q=JSON.parse(line);if(q.verify){const h=await f.repo.read(),p=await f.repo.verifyReplay();const imported=new CampaignRepository(new MemoryStorage());const r=await imported.importBundle(await f.repo.exportBundle('branch-main',{format:'v2'}));console.log(JSON.stringify({head:h.stateHash,replay:p.stateHash,import:r.stateHash}));}else{await f.go(q.kind,q.payload);console.log(JSON.stringify({state:f.s}));}}catch(e){console.log(JSON.stringify({error:e.message}));}
}
