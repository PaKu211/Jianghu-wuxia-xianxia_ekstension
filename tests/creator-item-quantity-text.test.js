import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as items from '../src/creator/items.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {hashObject} from '../src/core/crypto.js';
import {preview} from '../src/core/kernel.js';
import {dispatchManual} from '../src/ui/action-controller.js';
import {parseGMJSON,stageGMProposal,approveGMProposal} from '../src/ai/gm-orchestrator.js';
const ui=readFileSync(new URL('../src/ui/creator-tools.js',import.meta.url),'utf8');
// Before the patch, exercise the actual baseline input converter so the same
// regression is falsifiable on 0.60.12, not merely a missing-export failure.
const legacy=vm.runInNewContext(ui.match(/^const integer=(.*);$/m)[1]);
const fromInput=raw=>items.parseCreatorItemQuantityText?items.parseCreatorItemQuantityText(raw):legacy({value:raw});
const json=(token,key='"quantity"')=>`{"version":4,"action":{"kind":"CREATOR_ITEM","payload":{"itemId":"Healing Qi Pill","operation":"add",${key}:${token}}}}`;
const custom=(token,description='A literal "quantity":1.00000000000000001 must remain text.')=>`{"version":4,"action":{"kind":"CREATOR_DEFINE_ITEM","payload":{"itemId":"QA quantity charm","description":${JSON.stringify(description)},"slot":"","bonuses":[],"quantity":${token}}}}`;
const fractions=['1.00000000000000001','0.99999999999999999','9007199254740990.5','1e-400','1.5','1.0000000000000000000001e0','0.000000000000000000001'];
const otherInvalid=['','-1','-0','9007199254740992','Infinity','NaN','0x2','1e999'];
const valid=[['0',0],['1',1],['1.0',1],['1.0000000000000000000',1],['100e-2',1],['0.5e1',5],['1e2',100],['1.20e1',12],['9007199254740991',Number.MAX_SAFE_INTEGER],['9007199254740991.0',Number.MAX_SAFE_INTEGER],['0e-400',0]];
const count=s=>s.sourceSystems.inventory['Healing Qi Pill']??0;
async function fixture(){const storage=new MemoryStorage(),repo=new CampaignRepository(storage);await repo.create({campaignId:'quantity-text-repro',seed:'0123456789abcdef0123456789abcdef'});const initial=(await repo.read()).state;const res=await dispatchManual({repo,state:initial,kind:'SOURCE_ATTACH',payload:{storyStart:'A Seat at the Table',traits:[],skills:[]},actorId:'pc_001',commandId:'attach',isCurrent:()=>true,reconcile:async()=>true});assert.ok(res.ok);return {repo,storage};}
const digest=storage=>hashObject(Object.fromEntries(storage.data));
const command=(s,quantity)=>({kind:'CREATOR_ITEM',payload:{itemId:'Healing Qi Pill',operation:'add',quantity},actorId:'pc_001',origin:'manual-ui',commandId:'fraction',branchId:s.branchId,campaignId:s.campaignId,expectedRevision:s.revision});
test('ITEM-TEXT01 manual text rejects mathematical fractions and unsafe quantities before Number rounding',()=>{
 for(const token of [...fractions,...otherInvalid])assert.equal(Number.isNaN(fromInput(token)),true,`accepted raw ${token} as ${fromInput(token)}`);
 for(const [token,n] of valid)assert.equal(fromInput(token),n,token);
 assert.equal(fromInput('.5e1'),5);assert.equal(fromInput('0005'),5);
 assert.match(ui,/quantity:parseCreatorItemQuantityText\(input\('item-quantity'\)\.value\)/);assert.match(ui,/quantity:parseCreatorItemQuantityText\(input\('custom-quantity'\)\.value\)/);
});
test('ITEM-TEXT02 raw V4 catalog and custom quantities cannot round or underflow into a grant',()=>{
 for(const token of [...fractions,'-1','-0','9007199254740992','1e999','"1"','null','true']){
  assert.throws(()=>parseGMJSON(json(token)),/CREATOR_AMOUNT_INVALID|UNSAFE_NUMBER/,token);
  assert.throws(()=>parseGMJSON(custom(token)),/CREATOR_ITEM_DEFINITION_INVALID|UNSAFE_NUMBER/,token);
 }
 assert.throws(()=>parseGMJSON(json(fractions[0],'"qu\\u0061ntity"')),/CREATOR_AMOUNT_INVALID/);
 assert.throws(()=>parseGMJSON('```json\n'+json(fractions[0])+'\n```'),/CREATOR_AMOUNT_INVALID/);
});
test('ITEM-TEXT03 exact integers and literal text survive token scan including escaped key and fences',()=>{
 for(const [token,n] of valid){assert.equal(parseGMJSON(json(token)).payload.quantity,n,token);assert.equal(parseGMJSON(custom(token)).payload.quantity,n,token);}
 assert.equal(parseGMJSON(json('2','"qu\\u0061ntity"')).payload.quantity,2);
 assert.equal(parseGMJSON('```json\n'+json('1e2')+'\n```').payload.quantity,100);
 const literal='\\"quantity\\":9.9; emoji ☀; escaped \\; "quantity":1e-400';assert.equal(parseGMJSON(custom('2',literal)).payload.description,literal);
 assert.equal(parseGMJSON('{"version":1,"action":{"kind":"WAIT","payload":{"ticks":1}}}').kind,'WAIT');
});
test('ITEM-TEXT04 invalid textual quantity leaves complete namespace and campaign head unchanged through actual manual and reviewed entry',async()=>{
 const {repo,storage}=await fixture(),before=await repo.read(),h=await digest(storage),raw=fractions[0],qty=fromInput(raw),c=command(before.state,qty);
 assert.equal(preview(before.state,c).ok,false);await assert.rejects(dispatchManual({repo,state:before.state,kind:c.kind,payload:c.payload,actorId:c.actorId,commandId:c.commandId,isCurrent:()=>true,reconcile:async()=>true}),/UNSAFE_NUMBER/);assert.deepEqual(await repo.read(),before);assert.equal(await digest(storage),h);
 const enabled=await dispatchManual({repo,state:before.state,kind:'CREATOR_CONFIG',payload:{agentMode:'review'},actorId:'pc_001',commandId:'review-mode',isCurrent:()=>true,reconcile:async()=>true});assert.ok(enabled.ok);const reviewHead=await repo.read(),reviewHash=await digest(storage);
 assert.throws(()=>parseGMJSON(json(raw)),/CREATOR_AMOUNT_INVALID/);assert.deepEqual(await repo.read(),reviewHead);assert.equal(await digest(storage),reviewHash);
 const p=parseGMJSON(json('3.0')),stage=await stageGMProposal(reviewHead.state,p);assert.ok(stage.ok);assert.deepEqual(await repo.read(),reviewHead);assert.equal(await digest(storage),reviewHash);const result=await approveGMProposal(repo,stage);assert.ok(result.ok);assert.equal(count((await repo.read()).state),count(reviewHead.state)+3);assert.equal((await repo.verifyReplay()).ok,true);
});
