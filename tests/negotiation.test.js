import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay} from '../src/core/kernel.js';
import {checkTradeOffer,emptyNegotiationEvidence,validateNegotiationEvidence,OFFER_COOLDOWN,localTradeOffers} from '../src/world/negotiation.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
let id=0;const mk=()=>initialState({campaignId:'negotiation-test',startingLocationId:'Spirit Herb Market'});
const c=(s,kind,payload,origin='manual-ui')=>({commandId:`offer_${++id}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,kind,payload,origin});
const go=async(s,k,p,o)=>apply(s,c(s,k,p,o));
const yes=async(s,k,p)=>{const r=await go(s,k,p);assert.equal(r.ok,true,`${r.code}:${k}`);return r.nextState;};
const offer={name:'Noh Su-Ah',itemId:'training_herb',quantity:1,offer:20};
const begin=async()=>{let s=await mk();s=await yes(s,'MEET_NPC',{name:offer.name});s=await yes(s,'SOCIAL_APPROACH',{name:offer.name,topic:'trade'});return s;};

test('NG-01 negotiation evidence initialized versioned and public',async()=>{
 const s=await mk();assert.deepEqual(s.negotiationEvidence,emptyNegotiationEvidence());
 assert.equal(validateNegotiationEvidence(s.negotiationEvidence,s.logicalTick,s.rulesetId),true);
});
test('NG-02 trade offer is a record only, with no money or item transfers',async()=>{
 const s=await begin();const copy=structuredClone(s);const r=await go(s,'NEGOTIATE_TRADE',offer);
 assert.equal(r.ok,true,r.code);assert.equal(r.nextState.logicalTick,s.logicalTick+1);
 assert.equal(r.nextState.negotiationEvidence.recent[0].status,'AT_OR_ABOVE_REFERENCE');
 assert.deepEqual(r.nextState.wallets,s.wallets);assert.deepEqual(r.nextState.inventories,s.inventories);
 assert.deepEqual(r.nextState.factionPatronage,s.factionPatronage);assert.deepEqual(s,copy);
 assert.deepEqual(await replay(s,r.events),r.nextState);
});
test('NG-03 low offer is NOT acceptance, only below-reference label',async()=>{
 const s=await begin(),r=await go(s,'NEGOTIATE_TRADE',{...offer,offer:1});
 assert.equal(r.ok,true);assert.equal(r.nextState.negotiationEvidence.recent[0].status,'BELOW_REFERENCE');
 assert.match(r.receipt.summary,/no agreement or transfer/);
});
test('NG-04 offer requires prior trade conversation with local NPC',async()=>{
 let s=await mk();s=await yes(s,'MEET_NPC',{name:offer.name});
 assert.equal((await go(s,'NEGOTIATE_TRADE',offer)).code,'OFFER_TRADE_DISCUSSION_REQUIRED');
});
test('NG-05 not even a gift confers right to negotiate',async()=>{
 let s=await mk();s=await yes(s,'GIFT_SPIRIT_STONES',{name:offer.name,amount:20});
 assert.equal((await go(s,'NEGOTIATE_TRADE',offer)).code,'OFFER_MEETING_REQUIRED');
});
test('NG-06 distant NPC cannot receive offers',async()=>{
 const s=await begin();assert.equal((await go(s,'NEGOTIATE_TRADE',{...offer,name:'Ferry Captain Yoon'})).code,'OFFER_MERCHANT_NOT_PRESENT');
});
test('NG-07 GM is forbidden from negotiating, even for valid prepared offer',async()=>{
 const s=await begin();assert.equal((await go(s,'NEGOTIATE_TRADE',offer,'gm-reviewed')).code,'OFFER_REQUIRES_PLAYER_ACTION');
});
test('NG-08 underfunded, fake item, wrong currency, impossible quantity rejected atomically',async()=>{
 const s=await begin();const checks=[
 [{...offer,offer:999},'OFFER_FUNDS_NOT_AVAILABLE'],
 [{...offer,itemId:'divine_relic'},'OFFER_ITEM_NOT_LISTED'],
 [{...offer,quantity:11},'OFFER_INVALID'],
 [{...offer,offer:0},'OFFER_INVALID'],
 [{...offer,quantity:1.5},'OFFER_INVALID'],
 ];for(const [input,code] of checks){const r=await go(s,'NEGOTIATE_TRADE',input);assert.equal(r.code,code);assert.deepEqual(r.nextState,s);}
});
test('NG-09 cooldown prevents repetitive offers',async()=>{
 const s=await begin(),a=await yes(s,'NEGOTIATE_TRADE',offer);
 assert.equal((await go(a,'NEGOTIATE_TRADE',offer)).code,'OFFER_COOLDOWN');
 const later=await yes(a,'WAIT',{ticks:OFFER_COOLDOWN});
 const b=await go(later,'NEGOTIATE_TRADE',offer);assert.equal(b.ok,true,b.code);
});
test('NG-10 strict validation refuses forged prices and unknown fields',async()=>{
 const s=await begin(),next=await yes(s,'NEGOTIATE_TRADE',offer);const valid=next.negotiationEvidence;
 for(const bogus of [
  {...valid,extra:'secret'},
  {...valid,recent:[{...valid.recent[0],referenceTotal:1}]},
  {...valid,recent:[{...valid.recent[0],status:'ACCEPTED'}]},
  {...valid,contacts:{'Hidden Master':{offers:1,lastTick:3}}},
 ])assert.throws(()=>validateNegotiationEvidence(bogus,next.logicalTick,next.rulesetId),/NEGOTIATION_EVIDENCE_INVALID/);
});
test('NG-11 zero-limit narrator retrieval returns zero and no hiddenInfo',async()=>{
 const s=await begin(),next=await yes(s,'NEGOTIATE_TRADE',offer);
 assert.deepEqual(localTradeOffers(next,{limit:0}),[]);
 assert.equal(localTradeOffers(next,{limit:1}).length,1);
 assert.equal(JSON.stringify(next.negotiationEvidence).includes('hiddenInfo'),false);
});
test('NG-12 old social-only save migrates even after a mundane action',async()=>{
 const s=await begin();delete s.informationEvidence;delete s.negotiationEvidence;
 const next=await yes(s,'WAIT',{ticks:1});assert.deepEqual(next.negotiationEvidence,emptyNegotiationEvidence());
});
test('NG-13 duplicate commandId does not create duplicate offer',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());let row=await repo.create({campaignId:'offer-repo',startingLocationId:'Spirit Herb Market'});
 for(const [k,p] of [['MEET_NPC',{name:offer.name}],['SOCIAL_APPROACH',{name:offer.name,topic:'trade'}]]){
  const r=await repo.dispatch(c(row.state,k,p));assert.equal(r.ok,true,r.code);row=await repo.read();
 }
 const req=c(row.state,'NEGOTIATE_TRADE',offer);const a=await repo.dispatch(req);assert.equal(a.ok,true);
 const b=await repo.dispatch(req);assert.equal(b.ok,true);assert.equal(b.duplicate,true);
 assert.equal((await repo.read()).state.negotiationEvidence.recent.length,1);
 assert.equal((await repo.verifyReplay()).ok,true);
});
test('NG-14 stale proposal and wrong shape rejected',async()=>{
 const s=await begin();const stale={...c(s,'NEGOTIATE_TRADE',offer),expectedRevision:0};
 assert.equal((await apply(s,stale)).code,'REVISION_CONFLICT');
 assert.equal((await go(s,'NEGOTIATE_TRADE',{...offer,accepted:true})).code,'OFFER_INVALID');
});
test('NG-15 branch copy cannot leak new offers into old history',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());let row=await repo.create({campaignId:'ng-branch',startingLocationId:'Spirit Herb Market'});
 for(const [k,p] of [['MEET_NPC',{name:offer.name}],['SOCIAL_APPROACH',{name:offer.name,topic:'trade'}]]){
  const result=await repo.dispatch(c(row.state,k,p));assert.equal(result.ok,true);row=await repo.read();
 }
 const fork=await repo.fork({fromRevision:2,newBranchId:'branch-negotiation'});
 const r=await repo.dispatch(c(fork.state,'NEGOTIATE_TRADE',offer));assert.equal(r.ok,true);
 assert.equal((await repo.read()).state.negotiationEvidence.recent.length,0);
 assert.equal((await repo.read('branch-negotiation')).state.negotiationEvidence.recent.length,1);
});
