import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {SOURCE_SHOP,SHOP_MERCHANT,shopStock} from '../src/source-systems/acquisition.js';
let rng=0x82b2026;const random=n=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)%n;};
const names=Object.keys(SOURCE_SHOP),stats={repositories:0,attempts:0,commits:0,denials:0,retries:0,purchases:0,units:0,consumptions:0,expected:{}};
const allowed=new Set(['SOURCE_SHOP_MERCHANT_NOT_PRESENT','SOURCE_SHOP_STOCK_INSUFFICIENT','SOURCE_SHOP_FUNDS_INSUFFICIENT','SOURCE_CONSUMABLE_NOT_OWNED','SOURCE_CONSUMABLE_AT_CAP','SOURCE_CURRENCY_INSUFFICIENT','INSUFFICIENT_QI','ACTOR_INCAPACITATED','TARGET_INCAPACITATED','INVALID_TARGET']);
for(let i=0;i<6;i++){
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({startingLocationId:'Spirit Herb Market',campaignId:`m82b-stress-${i}`})).state,seq=0;
 stats.repositories++;
 async function go(kind,payload,required=false){const old=s,c={commandId:`stress_${i}_${++seq}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload};stats.attempts++;const r=await repo.dispatch(c);
  if(!r.ok){assert.ok(!required&&allowed.has(r.code),`${kind}: ${r.code}`);stats.denials++;stats.expected[r.code]=(stats.expected[r.code]||0)+1;assert.equal((await repo.read()).state.revision,s.revision);return;}
  stats.commits++;s=r.nextState;
  if(kind==='SOURCE_PURCHASE_ITEM'){stats.purchases++;stats.units+=payload.quantity;assert.equal(s.wallets.pc_001.spirit_stones,old.wallets.pc_001.spirit_stones-SOURCE_SHOP[payload.itemId].price*payload.quantity);assert.equal(s.sourceSystems.inventory[payload.itemId],(old.sourceSystems.inventory[payload.itemId]||0)+payload.quantity);assert.equal(shopStock(s,payload.itemId),shopStock(old,payload.itemId)-payload.quantity);}
  if(kind==='SOURCE_CONSUME_ITEM'){stats.consumptions++;assert.equal((s.sourceSystems.inventory[payload.itemId]||0),old.sourceSystems.inventory[payload.itemId]-1);}
  if(random(11)===0){assert.equal((await repo.dispatch(c)).duplicate,true);stats.retries++;}
 }
 await go('SOURCE_ATTACH',{storyStart:'Tavern Brawl Aftermath',traits:[],skills:[]},true);
 await go('MEET_NPC',{name:SHOP_MERCHANT},true);await go('SOCIAL_APPROACH',{name:SHOP_MERCHANT,topic:'trade'},true);
 await go('SOURCE_PURCHASE_ITEM',{merchant:SHOP_MERCHANT,itemId:names[1],quantity:2},true);
 await go('ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'},true);await go('SOURCE_CONSUME_ITEM',{itemId:names[1]},true);
 for(let j=0;j<90;j++){const itemId=names[random(names.length)];switch(random(7)){
  case 0:case 1:await go('SOURCE_PURCHASE_ITEM',{merchant:SHOP_MERCHANT,itemId,quantity:random(3)+1});break;
  case 2:await go('SOURCE_CONSUME_ITEM',{itemId});break;
  case 3:await go('WAIT',{ticks:random(32)+1});break;
  case 4:await go('MEDITATE',{});break;
  case 5:await go('ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'});break;
  case 6:await go('SOURCE_REDEEM_STONES',{quantity:random(10)+1});break;
 }}
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const a=new CampaignRepository(new MemoryStorage());assert.equal((await a.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal((await a.verifyReplay()).stateHash,head.stateHash);}
 const fork=await repo.fork({fromRevision:3,newBranchId:'before-shop'});assert.equal(fork.state.sourceAcquisition,undefined);assert.equal(fork.state.wallets.pc_001.spirit_stones,250);assert.equal((await repo.read()).stateHash,head.stateHash);
}
assert.ok(stats.purchases>=6&&stats.consumptions>=6);console.log(JSON.stringify(stats,null,2));
