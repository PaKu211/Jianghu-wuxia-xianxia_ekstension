/** Real repository multi-seed stress. All progression earned via legal commands. */
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {preview} from '../src/core/kernel.js';
import {hashObject} from '../src/core/crypto.js';
import {areaNeighbors} from '../src/world/geography.js';
import {assertCombatState} from '../src/source-systems/combat-effects.js';
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const ward={name:'Qi Ward'},reinforce={name:'Qi Reinforcement'},heal={name:'Qi Healing Circulation'},bind={name:'Ice Prison Bind',targetId:'npc_001'},burst={name:'Qi Burst',targetId:'npc_001'},incoming={targetId:'pc_001',techniqueId:'basic_sword'};
const outcomes={resistanceCast:0,reducedHits:0,healingCast:0,hpHealed:0,bindHit:0,bindMiss:0,blockedMove:0,stacked:0,expired:0};
let attempts=0,commits=0,denied=0,retries=0;const campaigns=[],counts={},denials={};
for(let i=0;i<6;i++){
 let random=(0x66112a9d+i)>>>0;const rand=n=>{random=(Math.imul(random,1664525)+1013904223)>>>0;return (random>>>8)%n;};
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:'m75-'+i,seed:(BigInt(i+1)*0x123456789abcdefn).toString(16).padStart(32,'0')})).state;
 async function call(kind,payload,{actorId='pc_001',origin='manual-ui',expect=null,retry=false}={}){
  const c={commandId:`s${i}_${attempts++}`,campaignId:s.campaignId,branchId:s.branchId,actorId,origin,expectedRevision:s.revision,kind,payload};const old=s,gate=preview(s,c),r=await repo.dispatch(c);assert.equal(r.ok,expect??gate.ok,`${kind}: ${r.code}`);
  if(!r.ok){denied++;denials[r.code]=(denials[r.code]||0)+1;if(r.code==='COMBAT_IMMOBILIZED')outcomes.blockedMove++;assert.equal((await repo.read()).stateHash,await hashObject(old));return r;}
  commits++;counts[kind]=(counts[kind]||0)+1;s=r.nextState;assertCombatState(s);assert.equal(s.revision,old.revision+1);
  for(const a of Object.values(s.actors)){assert.ok(a.hp>=0&&a.hp<=a.maxHp&&a.qi>=0&&a.qi<=a.maxQi&&a.meridianIntegrity>=0&&a.meridianIntegrity<=100);assert.equal(a.alive,a.hp>0);}
  if(kind==='COMBAT_CAST'&&payload.name===reinforce.name)outcomes.resistanceCast++;
  if(r.receipt.summary.includes('Reinforcement reduced'))outcomes.reducedHits++;
  if(kind==='COMBAT_CAST'&&payload.name===heal.name){outcomes.healingCast++;outcomes.hpHealed+=s.actors.pc_001.hp-old.actors.pc_001.hp;assert.equal(s.actors.pc_001.qi,old.actors.pc_001.qi-20);}
  if(kind==='COMBAT_CAST'&&payload.name===bind.name)outcomes[r.receipt.summary.includes(' missed ')?'bindMiss':'bindHit']++;
  if(s.sourceCombat?.ward&&s.sourceCombat?.reinforcement)outcomes.stacked++;
  if((old.sourceCombat?.bind&&!s.sourceCombat?.bind)||(old.sourceCombat?.reinforcement&&!s.sourceCombat?.reinforcement))outcomes.expired++;
  if(retry){const d=await repo.dispatch(c);assert.equal(d.duplicate,true);assert.equal(d.stateHash,r.stateHash);retries++;}
  return r;
 }
 // Three kinds of campaigns: defensive stack, healing, immobilization. No free XP or developer grants.
 const skills=['Qi Circulation','Medical Art','Insight'];await call('SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills},{expect:true});await call('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs},{expect:true});await call('SOURCE_ENABLE_PROGRESSION',{},{expect:true});
 const group=i%3;
 for(const [name,n] of (group===0?[[skills[0],48],[skills[2],30]]:group===1?[[skills[0],48],[skills[1],30]]:[[skills[0],48],[skills[2],30]]))for(let j=0;j<n;j++)await call('SOURCE_TRAIN_SKILL',{name},{expect:true});
 const learned=group===0?[ward,reinforce]:group===1?[heal,reinforce]:[bind,burst];for(const p of learned)await call('SOURCE_LEARN_ABILITY',{name:p.name},{expect:true});
 const pre=s.revision;
 if(group===0){await call('COMBAT_CAST',ward,{expect:true});await call('COMBAT_CAST',reinforce,{expect:true,retry:true});}
 if(group===1){await call('ATTACK',incoming,{actorId:'npc_001',expect:true});await call('COMBAT_CAST',heal,{expect:true,retry:true});}
 if(group===2){await call('COMBAT_CAST',bind,{expect:true,retry:true});if(s.sourceCombat.bind){const toArea=areaNeighbors(s.actors.npc_001.locationId,s.actors.npc_001.areaId)[0];await call('MOVE_AREA',{toArea},{actorId:'npc_001',expect:false});}}
 for(let n=0;n<180;n++){
  const k=rand(12);
  if(k<3)await call('COMBAT_CAST',learned[rand(2)],{retry:n%19===0});
  else if(k===3||k===4)await call('ATTACK',incoming,{actorId:'npc_001'});
  else if(k===5)await call('MEDITATE',{});
  else if(k===6)await call('MEDITATE',{},{actorId:'npc_001'});
  else if(k===7)await call('WAIT',{ticks:1+rand(6)});
  else if(k===8)await call('SOURCE_TRAIN_SKILL',{name:skills[rand(3)]});
  else if(k===9)await call('COMBAT_CAST',learned[0],{origin:'ai-model',expect:false});
  else if(k===10&&group===2&&s.sourceCombat?.bind){const toArea=areaNeighbors(s.actors.npc_001.locationId,s.actors.npc_001.areaId)[0];await call('MOVE_AREA',{toArea},{actorId:'npc_001'});}
  else await call('COMBAT_CAST',{name:'unsupported',amount:999},{expect:false});
 }
 const h=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,h.stateHash);
 for(const format of ['v1','v2']){const r=new CampaignRepository(new MemoryStorage());assert.equal((await r.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,h.stateHash);assert.equal((await r.verifyReplay()).stateHash,h.stateHash);}
 const f=await repo.fork({fromRevision:pre,newBranchId:'pre-effect'});assert.equal(f.state.sourceCombat,undefined);assert.equal((await repo.verifyReplay('pre-effect')).ok,true);assert.equal((await repo.read()).stateHash,h.stateHash);
 campaigns.push({seed:i+1,group,revision:s.revision,tick:s.logicalTick,hash:h.stateHash,pcHp:s.actors.pc_001.hp,npcHp:s.actors.npc_001.hp});
}
for(const [k,v] of Object.entries(outcomes))assert.ok(v>0,`Missing stress coverage: ${k}`);
console.log(JSON.stringify({status:'PASS',attempts,commits,expectedDenials:denied,idempotentRetries:retries,counts,denials,outcomes,campaigns},null,2));
