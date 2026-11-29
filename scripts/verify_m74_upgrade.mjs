/** Build old saves using actual M7.3 source, then verify exact hash preservation. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
if(!process.argv[2])throw Error('M7.3 source root required');
const old=await import(pathToFileURL(resolve(process.argv[2],'src/core/repository.js')).href);
const o=new old.CampaignRepository(new old.MemoryStorage());let r=await o.create();
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
async function go(repo,record,kind,payload){const s=record.state,a=await repo.dispatch({commandId:'upgrade_'+s.revision,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});assert.equal(a.ok,true,`${kind}: ${a.code}`);return repo.read(s.branchId);}
const cases=[];
async function check(cast=false){for(const format of ['v1','v2']){const repo=new CampaignRepository(new MemoryStorage());let a=await repo.importBundle(await o.exportBundle('branch-main',{format}));assert.deepEqual(a.state,r.state);assert.equal(a.stateHash,r.stateHash);assert.equal((await repo.verifyReplay()).stateHash,r.stateHash);assert.equal(a.state.sourceCombat,undefined);if(cast){a=await go(repo,a,'WAIT',{ticks:5});a=await go(repo,a,'COMBAT_CAST',{name:'Qi Ward'});assert.ok(a.state.sourceCombat.ward);assert.equal(a.state.actors.pc_001.qi,r.state.actors.pc_001.qi-10);}else{a=await go(repo,a,'WAIT',{ticks:1});assert.equal(a.state.sourceCombat,undefined);}assert.equal((await repo.verifyReplay()).stateHash,a.stateHash);cases.push({format,source:r.state.sourceSystems?.format??'absent',legacyHash:r.stateHash,newHash:a.stateHash,cast});}}
await check();r=await go(o,r,'SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:['Qi Circulation']});await check();r=await go(o,r,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await check();for(let i=0;i<11;i++)r=await go(o,r,'SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});await check();r=await go(o,r,'SOURCE_ENABLE_PROGRESSION',{});r=await go(o,r,'SOURCE_LEARN_ABILITY',{name:'Qi Ward'});r=await go(o,r,'SOURCE_ACTIVATE_ABILITY',{name:'Qi Ward'});await check(true);console.log(JSON.stringify({status:'PASS',cases},null,2));
