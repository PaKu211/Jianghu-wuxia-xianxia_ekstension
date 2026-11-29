import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {preview} from '../src/core/kernel.js';
import {dispatchManual,commitReviewed} from '../src/ui/action-controller.js';
import * as gm from '../src/ai/gm-orchestrator.js';
import {ChatBranchReconciler} from '../src/ai/chat-reconcile.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {creatorToolsView} from '../src/creator/creator-tools.js';
const itemId='Healing Qi Pill';
const quantity=(state,id=itemId)=>state.sourceSystems.inventory[id]??0;
const payload=(n=3,id=itemId,operation='add')=>({itemId:id,operation,quantity:n});
const raw=(p=payload(),kind='CREATOR_ITEM',version=4)=>JSON.stringify({version,action:{kind,payload:p}});
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const digest=storage=>hashObject(Object.fromEntries(storage.data));
async function fixture(id){
 const storage=new MemoryStorage(),repo=new CampaignRepository(storage),p=getCharacterStart('White Jade Initiate');
 const head=await repo.createCharacter({campaignId:id,seed:'0123456789abcdef0123456789abcdef'},{storyStart:p.name,displayName:'Offline Creator QA',traits:[...p.requiredTraits],skills:[],attributes:{...attrs},locationId:p.locationId,areaId:p.areaId});
 return {repo,storage,head};
}
const cmd=(s,p=payload(),extra={})=>({kind:'CREATOR_ITEM',payload:p,actorId:'pc_001',origin:'manual-ui',commandId:'qa-item-'+s.revision,branchId:s.branchId,campaignId:s.campaignId,expectedRevision:s.revision,...extra});
const task=(repo,s,p=payload(),extra={})=>({repo,state:s,kind:'CREATOR_ITEM',payload:p,actorId:'pc_001',commandId:'qa-item-'+s.revision,isCurrent:()=>true,reconcile:async()=>true,...extra});
async function config(repo,mode){const s=(await repo.read()).state;const out=await dispatchManual(task(repo,s,{agentMode:mode},{kind:'CREATOR_CONFIG',commandId:'qa-config-'+s.revision}));assert.ok(out.ok);return out.saved.state;}
async function unchanged(repo,storage,before,hash){assert.deepEqual(await repo.read(),before);assert.equal(await digest(storage),hash);}
async function saves(repo,tag){
 const head=await repo.read();for(const format of ['v1','v2']){const exported=await repo.exportBundle('branch-main',{format}),copy=new CampaignRepository(new MemoryStorage());const loaded=await copy.importBundle(exported);assert.deepEqual(loaded.state,head.state);assert.equal((await copy.verifyReplay()).stateHash,head.stateHash);assert.deepEqual(await copy.exportBundle('branch-main',{format}),exported);if(process.env.JH_CREATOR_QA_FIXTURES){await mkdir(process.env.JH_CREATOR_QA_FIXTURES,{recursive:true});await writeFile(join(process.env.JH_CREATOR_QA_FIXTURES,`${tag}-${format}.json`),JSON.stringify(exported)+'\n');}}
}
test('ITEM-QA01 manual entry controller: read-only preview/discard, deliberate add, idempotent dispatch, V1/V2 and fork',async()=>{
 const {repo,storage,head}=await fixture('creator-item-manual-qa');const s=head.state,h=await digest(storage),n=quantity(s);assert.equal(s.creatorTools,undefined);
 await saves(repo,'before');const view=creatorToolsView(s);assert.ok(view.available);assert.ok(view.items.some(x=>x.itemId===itemId));
 for(const count of [3,5,3])assert.equal(preview(s,cmd(s,payload(count))).ok,true);
 await unchanged(repo,storage,head,h);assert.equal(await dispatchManual(task(repo,s,payload(3),{reconcile:async()=>false})),null);await unchanged(repo,storage,head,h);
 const [a,b]=await Promise.all([dispatchManual(task(repo,s)),dispatchManual(task(repo,s))]);assert.ok(a.ok&&b.ok);assert.equal([a.result,b.result].filter(x=>x.duplicate===true).length,1);
 const after=await repo.read();assert.equal(after.state.revision,s.revision+1);assert.equal(after.state.logicalTick,s.logicalTick);assert.equal(quantity(after.state),n+3);assert.equal(after.state.creatorTools.agentMode,'off');assert.equal(after.state.creatorTools.inventoryAdjustments[itemId],3);assert.equal(after.state.creatorTools.editCount,1);assert.equal(after.event.kind,'CREATOR_ITEM');assert.equal(after.event.payload.origin,'manual-ui');assert.deepEqual(after.event.payload.combatCommand.payload,payload());assert.equal((await repo.verifyReplay()).stateHash,after.stateHash);await saves(repo,'manual-added');
 const fork=await repo.fork({fromRevision:s.revision,newBranchId:'qa-before-edit'});assert.equal(quantity(fork.state),n);assert.equal(fork.state.creatorTools,undefined);assert.equal((await repo.read()).stateHash,after.stateHash);assert.equal((await repo.verifyReplay('qa-before-edit')).ok,true);
 console.log('ITEM-QA01',JSON.stringify({before:{quantity:n,revision:s.revision,tick:s.logicalTick,stateHash:head.stateHash},after:{quantity:quantity(after.state),revision:after.state.revision,tick:after.state.logicalTick,stateHash:after.stateHash},duplicates:1}));
});
test('ITEM-QA02 invalid item/amount/scope/origin rejected atomically in repository, controller and preview',async()=>{
 const {repo,storage,head}=await fixture('creator-item-invalid-qa'),s=head.state,h=await digest(storage);
 const invalid=[payload(-1),payload(1.5),payload('2'),payload(null),payload(Number.MAX_SAFE_INTEGER+1),payload(NaN),payload(Infinity),payload(-0),payload(1,'missing-offline-item'),payload(1,''),payload(1,'__proto__'),payload(1,'constructor'),payload(1,itemId,'invented'),payload(quantity(s)+1,itemId,'remove')];
 const codes=[];for(const p of invalid){const c=cmd(s,p);const result=await repo.dispatch(c);assert.equal(result.ok,false,JSON.stringify(p));assert.equal(result.events?.length??0,0);codes.push(result.code);await unchanged(repo,storage,head,h);}
 for(const extra of [{campaignId:'another-campaign'},{expectedRevision:s.revision+1},{actorId:'other_actor'},{origin:'ai-model'},{origin:'gm-reviewed',gmSchema:4},{origin:'manual-ui',gmSchema:4}]){const r=await repo.dispatch(cmd(s,payload(),extra));assert.equal(r.ok,false,JSON.stringify(extra));await unchanged(repo,storage,head,h);}
 assert.equal(preview(s,cmd(s,payload(-1))).ok,false);assert.equal((await dispatchManual(task(repo,s,payload(1,'missing-offline-item')))).ok,false);await assert.rejects(dispatchManual(task(repo,s,payload(1.5))),/UNSAFE_NUMBER/);await unchanged(repo,storage,head,h);
 console.log('ITEM-QA02',JSON.stringify({invalidPayloads:invalid.length,invalidScopesOrOrigins:6,codes,namespaceUnchanged:true}));
});
test('ITEM-QA03 custom item create/add uses same controller; unknown and canonical collision denied',async()=>{
 const {repo,storage,head}=await fixture('creator-item-custom-qa'),s=head.state,h=await digest(storage);
 const definition={itemId:'Batu Kenangan QA',description:'Synthetic test only',slot:'',bonuses:[],quantity:2};
 const define=(p,id)=>dispatchManual(task(repo,s,p,{kind:'CREATOR_DEFINE_ITEM',commandId:id}));
 assert.equal((await define({...definition,itemId:itemId},'collision')).ok,false);await unchanged(repo,storage,head,h);
 const created=await define(definition,'custom-define');assert.ok(created.ok);assert.equal(quantity(created.saved.state,definition.itemId),2);
 const added=await dispatchManual(task(repo,created.saved.state,payload(4,definition.itemId)));assert.ok(added.ok);assert.equal(quantity(added.saved.state,definition.itemId),6);assert.equal(added.saved.state.creatorTools.agentMode,'off');assert.equal((await repo.verifyReplay()).ok,true);await saves(repo,'custom-added');
});
test('ITEM-QA04 Off does not allow agent item grants or self-enable; normal scope rejects untrusted V4 proposals',async()=>{
 const {repo,storage,head}=await fixture('creator-item-off-qa'),s=head.state,h=await digest(storage);const p=gm.parseGMJSON(raw());
 assert.equal(gm.parseExplicitPlayerAction('tambah item Healing Qi Pill x3',s),null);
 assert.equal((await gm.stageGMProposal(s,p)).ok,false);await assert.rejects(gm.applyCreatorProposal(repo,p),/GM_CREATOR_AUTO_DISABLED/);assert.throws(()=>gm.parseGMJSON(raw({agentMode:'auto'},'CREATOR_CONFIG')),/GM_ACTION_FORBIDDEN/);
 let calls=0;await assert.rejects(gm.requestGMProposal({state:s,playerText:'tambah item Healing Qi Pill x3',scope:'creator',strategy:'adaptive',preferLocal:false,model:async()=>{calls++;return raw();}}),/GM_CREATOR_PERMISSION_REQUIRED/);assert.equal(calls,0);
 await assert.rejects(gm.requestGMProposal({state:s,playerText:'Please wait for one tick',scope:'gameplay',strategy:'adaptive',preferLocal:false,model:async()=>{calls++;return raw();}}),/GM_ACTION_SCOPE_MISMATCH/);assert.equal(calls,1);await unchanged(repo,storage,head,h);
});
test('ITEM-QA05 review: repeat preview, cancel at controller, explicit confirm once, stale approval rejected',async()=>{
 const {repo,storage}=await fixture('creator-item-review-qa');const s=await config(repo,'review'),head=await repo.read(),h=await digest(storage),p=gm.parseExplicitPlayerAction('tambah item Healing Qi Pill x3',s);assert.equal(p.version,4);
 const first=await gm.stageGMProposal(s,p),second=await gm.stageGMProposal(s,p);assert.ok(first.ok);assert.deepEqual(first,second);await unchanged(repo,storage,head,h);await assert.rejects(gm.applyCreatorProposal(repo,p),/GM_CREATOR_AUTO_DISABLED/);await unchanged(repo,storage,head,h);
 const host={kind:'sillytavern',chatId:'synthetic-review',identity:'offline-test',context:{chat:[]}},manager=new ChatBranchReconciler(repo,storage,host.chatId);
 let approved=false;const t={review:{repo,epoch:1,chatId:host.chatId,anchor:null,input:'tambah item Healing Qi Pill x3',staged:first},manager,host,getHost:async()=>host,isCurrent:()=>true,isApproved:()=>approved,isBusy:()=>false,reconcile:async()=>true,loadGM:async()=>gm,sameScope:(a,b)=>a===b,requireTurn:async()=>{},captureCheckpoint:async()=>null};
 await assert.rejects(commitReviewed(t),/GM_STALE_PROPOSAL/);await unchanged(repo,storage,head,h);approved=true;const result=await commitReviewed(t);assert.equal(result.saved.stateHash,first.review.expectedNextHash);assert.equal(quantity(result.saved.state),quantity(s)+3);assert.equal(result.saved.state.revision,s.revision+1);assert.equal(result.saved.state.logicalTick,s.logicalTick);assert.equal(result.saved.state.creatorTools.agentMode,'review');assert.match(result.handoff,/Creator edit authorized/);
 await assert.rejects(commitReviewed(t),/GM_STALE_PROPOSAL/);assert.equal((await repo.read()).stateHash,result.saved.stateHash);await saves(repo,'review-confirmed');
 const fresh=await gm.stageGMProposal((await repo.read()).state,p);await config(repo,'off');const off=await repo.read(),offHash=await digest(storage);await assert.rejects(gm.approveGMProposal(repo,fresh),/GM_STALE_PROPOSAL/);await unchanged(repo,storage,off,offHash);
 console.log('ITEM-QA05',JSON.stringify({cancelUnchanged:true,confirmedQuantity:quantity(result.saved.state),revision:result.saved.state.revision,tick:result.saved.state.logicalTick}));
});
test('ITEM-QA06 Auto existing opt-in only; normal scope, staging and other campaign remain non-mutating',async()=>{
 const {repo,storage}=await fixture('creator-item-auto-qa'),s=await config(repo,'auto'),head=await repo.read(),h=await digest(storage);
 const other=await fixture('creator-item-other-qa'),otherHash=await digest(other.storage);const p=gm.parseExplicitPlayerAction('tambah item Healing Qi Pill x3',s);assert.ok(p);const staged=await gm.stageGMProposal(s,p);assert.ok(staged.ok);await unchanged(repo,storage,head,h);
 await assert.rejects(gm.requestGMProposal({state:s,playerText:'Please wait for one tick',scope:'gameplay',strategy:'adaptive',preferLocal:false,model:async()=>raw()}),/GM_ACTION_SCOPE_MISMATCH/);await unchanged(repo,storage,head,h);
 const out=await gm.applyCreatorProposal(repo,p,{sourceRef:'qa-explicit-creator-request'});assert.ok(out.ok);const after=await repo.read();assert.equal(quantity(after.state),quantity(s)+3);assert.equal(after.state.revision,s.revision+1);assert.equal(after.state.logicalTick,s.logicalTick);assert.equal(after.state.creatorTools.agentMode,'auto');await unchanged(other.repo,other.storage,other.head,otherHash);await saves(repo,'auto-explicit');
 const off=await config(repo,'off'),disabled=await repo.read(),hash=await digest(storage);assert.equal(off.creatorTools.agentMode,'off');await assert.rejects(gm.applyCreatorProposal(repo,p),/GM_CREATOR_AUTO_DISABLED/);await unchanged(repo,storage,disabled,hash);
});
