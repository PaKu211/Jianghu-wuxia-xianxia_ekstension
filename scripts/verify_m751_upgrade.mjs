/** Compatibility against an unmodified predecessor root. No synthetic legacy records. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
if(!process.argv[2])throw Error('M7.5 source root required');
const old=await import(pathToFileURL(resolve(process.argv[2],'src/core/repository.js')).href);
const previous=new old.CampaignRepository(new old.MemoryStorage());let rec=await previous.create({campaignId:'m751-upgrade',seed:'0123456789abcdef0123456789abcdef'});
const cases=[];
async function step(repo,r,kind,payload){const s=r.state;const out=await repo.dispatch({commandId:`upgrade_${s.revision}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,origin:'manual-ui',kind,payload});assert.equal(out.ok,true,out.code);return repo.read(s.branchId);}
async function check(label){for(const format of ['v1','v2']){const next=new CampaignRepository(new MemoryStorage());const fresh=await next.importBundle(await previous.exportBundle('branch-main',{format}));assert.deepEqual(fresh.state,rec.state);assert.equal(fresh.stateHash,rec.stateHash);assert.equal((await next.verifyReplay()).stateHash,rec.stateHash);const a=await step(next,fresh,'WAIT',{ticks:1});const b=await step(previousClone(await previous.exportBundle('branch-main',{format})),fresh,'WAIT',{ticks:1});assert.equal(a.stateHash,b.stateHash);assert.equal((await next.verifyReplay()).stateHash,a.stateHash);cases.push({label,format,revision:rec.state.revision,oldHash:rec.stateHash,continuedHash:a.stateHash});}}
function previousClone(bundle){const p=new old.CampaignRepository(new old.MemoryStorage());return {async dispatch(c){await p.importBundle(bundle);return p.dispatch(c);},read:id=>p.read(id)};}
await check('genesis');
for(let i=0;i<20;i++)rec=await step(previous,rec,'WAIT',{ticks:1});
await check('delta checkpoint chain');
// A separate canon source-attached genesis is required (legacy attachment only at rev 0).
const combat=new old.CampaignRepository(new old.MemoryStorage());let c=await combat.create({campaignId:'m751-source-combat'});
c=await step(combat,c,'SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:['Qi Circulation','Insight','Medical Art']});
c=await step(combat,c,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});
c=await step(combat,c,'SOURCE_ENABLE_PROGRESSION',{});
for(const name of ['Qi Circulation','Insight'])for(let i=0;i<35;i++)c=await step(combat,c,'SOURCE_TRAIN_SKILL',{name});
c=await step(combat,c,'SOURCE_LEARN_ABILITY',{name:'Qi Ward'});c=await step(combat,c,'SOURCE_LEARN_ABILITY',{name:'Qi Reinforcement'});
c=await step(combat,c,'COMBAT_CAST',{name:'Qi Ward'});c=await step(combat,c,'COMBAT_CAST',{name:'Qi Reinforcement'});
for(const format of ['v1','v2']){const bundle=await combat.exportBundle('branch-main',{format}),next=new CampaignRepository(new MemoryStorage()),fresh=await next.importBundle(bundle);assert.deepEqual(fresh.state,c.state);assert.equal((await next.verifyReplay()).stateHash,c.stateHash);const a=await step(next,fresh,'WAIT',{ticks:1}),b=await step(previousClone(bundle),fresh,'WAIT',{ticks:1});assert.equal(a.stateHash,b.stateHash);assert.equal((await next.verifyReplay()).stateHash,a.stateHash);cases.push({label:'M7.5 active ward/reinforcement',format,revision:c.state.revision,oldHash:c.stateHash,continuedHash:a.stateHash});}
console.log(JSON.stringify({status:'PASS',cases},null,2));
