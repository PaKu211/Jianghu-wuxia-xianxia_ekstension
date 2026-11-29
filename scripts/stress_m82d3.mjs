import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {setup,command,targetId,ice,hitId} from './typed_fixture.mjs';
import {disciplineActive} from '../src/source-systems/equipment-discipline.js';
const totals={attempts:0,commits:0,denials:0,retries:0,casts:0,equips:0,unequips:0,imports:0,forks:0};
for(let n=0;n<3;n++){
 const repo=new CampaignRepository(new MemoryStorage());let s=await setup(repo,`d3-stress-${n}`);const before=s.revision;
 async function act(k,p={},expected,actor='pc_001',id){const c=command(s,k,p,id??`d3_${n}_${totals.attempts}`,actor);totals.attempts++;const r=await repo.dispatch(c);if(expected){assert.equal(r.ok,false);assert.equal(r.code,expected);assert.equal((await repo.read()).stateHash,await (await import('../src/core/crypto.js')).hashObject(s));totals.denials++;return;}assert.ok(r.ok,r.code);totals.commits++;s=r.nextState;if(k==='SOURCE_EQUIP')totals.equips++;if(k==='SOURCE_UNEQUIP')totals.unequips++;if(k==='COMBAT_CAST')totals.casts++;if(totals.commits%7===0){assert.equal((await repo.dispatch(c)).revision,r.revision);totals.retries++;}}
 await act('COMBAT_DISCIPLINE_ENABLE');assert.ok(disciplineActive(s));await act('COMBAT_DISCIPLINE_ENABLE',{},'COMBAT_DISCIPLINE_ALREADY_ENABLED');
 // A legitimate combat cast, then a long series of equipment swaps and denials.
 await act('COMBAT_CAST',{name:ice,targetId},'SOURCE_BLADE_NOT_EQUIPPED');await act('SOURCE_EQUIP',{itemId:'Iron Practice Sword'});await act('COMBAT_CAST',{name:ice,targetId},undefined,'pc_001',await hitId(s));
 for(let j=0;j<15;j++){await act('SOURCE_UNEQUIP',{slot:'weapon'});await act('COMBAT_CAST',{name:ice,targetId},'SOURCE_BLADE_NOT_EQUIPPED');await act('SOURCE_EQUIP',{itemId:'Iron Practice Sword'});await act('SOURCE_EQUIP',{itemId:'Iron Practice Sword'},'SOURCE_ALREADY_EQUIPPED');await act('WAIT',{ticks:5});}
 const h=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,h.stateHash);
 for(const format of ['v1','v2']){const dest=new CampaignRepository(new MemoryStorage());assert.equal((await dest.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,h.stateHash);assert.equal((await dest.verifyReplay()).stateHash,h.stateHash);totals.imports++;}
 const f=await repo.fork({fromRevision:before,newBranchId:`d3-legacy-${n}`});assert.equal(disciplineActive(f.state),false);assert.equal((await repo.read()).stateHash,h.stateHash);totals.forks++;
}
console.log(JSON.stringify(totals,null,2));
