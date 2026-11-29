/** Cold differential against the actual 0.52.1 source archive. Controlled
 * proposal outputs, not live model inference. All actions through real repositories. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import * as gm from '../src/ai/gm-orchestrator.js';
import {canonical} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
const baseline=resolve(process.env.JIANGHU_BASELINE_0521??'../baseline_0521/jianghu-engine');
const load=p=>import(pathToFileURL(resolve(baseline,p)).href);
const old=await load('src/core/repository.js'),oldGM=await load('src/ai/gm-orchestrator.js');
const seed='0123456789abcdef0123456789abcdef',opts={campaignId:'adaptive-cold-differential',seed};
const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage());
let manual=0,reviewed=0,calls=0;
const same=(x,y,label)=>assert.equal(canonical(x),canonical(y),label);
same(await a.create(opts),await b.create(opts),'create');
const get=async()=>{const x=await a.read(),y=await b.read();same(x,y,'read');return y.state;};
async function go(kind,payload={}){const s=await get(),cmd={commandId:`adaptive_cold_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,origin:'manual-ui',kind,payload};const x=await a.dispatch(cmd),y=await b.dispatch(cmd);assert.ok(y.ok,kind+': '+y.code);same(x,y,kind);manual++;return y;}
async function review(text,version,kind,payload={},scope='gameplay'){const s=await get(),raw=JSON.stringify({version,action:{kind,payload}}),o=await oldGM.requestGMProposal({state:s,playerText:text,preferLocal:false,model:async()=>{calls++;return raw;}}),n=await gm.requestGMProposal({state:s,playerText:text,preferLocal:false,strategy:'adaptive',scope,model:async()=>{calls++;return raw;}});same(o,n,'proposal '+kind);const x=await oldGM.stageGMProposal(s,o),y=await gm.stageGMProposal(s,n);same(x,y,'dry run '+kind);assert.ok(y.ok,kind+': '+y.code);same(await get(),s,'dry run read-only');const r=await oldGM.approveGMProposal(a,x),t=await gm.approveGMProposal(b,y);same(r,t,'review '+kind);reviewed++;return t;}
const p=getCharacterStart('Hearth and Home');await go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Cold adaptive witness',traits:[...p.requiredTraits],skills:['Qi Circulation','Alchemy'],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});
for(const kind of ['COMBAT_POWER_ENABLE','STUDIO_ENABLE','NPC_COMBAT_ENABLE','NPC_TACTICS_ENABLE','NPC_SOCIAL_ENABLE','NPC_GROUP_ENABLE','NPC_PARTY_ENABLE','NPC_TRAINING_ENABLE','NPC_RESOURCES_ENABLE','NPC_ACTIVITY_ENABLE','NPC_WITNESSES_ENABLE'])await go(kind);
await go('CREATOR_CONFIG',{agentMode:'review'});await go('MOVE_AREA',{toArea:'Market Square'});await go('MOVE_AREA',{toArea:'Spring Path'});
for(const [slug,name] of [['buyer','Buyer Friend'],['seller','Seller Friend'],['rival-one','Rival One'],['rival-two','Rival Two']])await go('CREATOR_DEFINE_NPC',{npcId:slug,name,role:'Wanderer',description:'Cold differential fixture.'});
const buyer='encnpc_c_buyer',seller='encnpc_c_seller';
for(const [slug,id,name] of [['buyer',buyer,'Buyer Friend'],['seller',seller,'Seller Friend']]){await review('creator: set NPC '+name+' profile realm Qi Condensation',4,'CREATOR_NPC_PROFILE',{npcId:id,realmId:'Qi Condensation',abilities:[]},'creator');await go('STUDIO_MEET',{npcId:slug});await review('Please recruit '+name+' to the party',3,'NPC_PARTY_RECRUIT',{npcId:id});await review('Please assign '+name+' to herb gathering work',3,'NPC_ACTIVITY_START',{npcId:id});}
await review('Please pause work for Seller Friend',3,'NPC_ACTIVITY_PAUSE',{npcId:seller});
await review('I choose to wait for 128 ticks.',1,'WAIT',{ticks:128});
await review('Please buy 3 Spirit Herb Bundle from Buyer Friend',3,'NPC_ACTIVITY_TRADE',{npcId:buyer,direction:'buy_herb',itemId:'Spirit Herb Bundle',quantity:3});
await review('I choose to wait for 128 ticks.',1,'WAIT',{ticks:128});
await review('Please buy 2 Spirit Herb Bundle from Buyer Friend',3,'NPC_ACTIVITY_TRADE',{npcId:buyer,direction:'buy_herb',itemId:'Spirit Herb Bundle',quantity:2});
await review('cheat: add 3 Healing Qi Pill items',4,'CREATOR_ITEM',{itemId:'Healing Qi Pill',operation:'add',quantity:3},'creator');
await review('Please give Seller Friend 3 Healing Qi Pill',3,'NPC_RESOURCE_GIVE',{npcId:seller,itemId:'Healing Qi Pill',quantity:3});
await go('NPC_MARKET_ENABLE');const until=16-(await get()).logicalTick%16;
await review(`I choose to wait for ${until} ticks.`,1,'WAIT',{ticks:until});assert.equal((await get()).npcCombat.activity.market.receipts.length,1);
await review('Please pause work for Buyer Friend',3,'NPC_ACTIVITY_PAUSE',{npcId:buyer});
await review('Please start cultivation training for Buyer Friend',3,'NPC_TRAINING_START',{npcId:buyer});
await review('I choose to wait for 64 ticks.',1,'WAIT',{ticks:64});
await review('Please pause cultivation training for Buyer Friend',3,'NPC_TRAINING_PAUSE',{npcId:buyer});
await review('I want to fight a group with Rival One and Rival Two and Buyer Friend',3,'NPC_GROUP_BEGIN',{npcId:'encnpc_c_rival-one',secondId:'encnpc_c_rival-two',thirdId:'none',companionId:buyer});
await review('Change focus to Rival Two',3,'NPC_GROUP_FOCUS',{targetId:'encnpc_c_rival-two'});
await review('Please retreat from combat',3,'NPC_COMBAT_RETREAT');
const s=await get();assert.ok(s.npcCombat.social.witnesses);assert.equal(s.npcCombat.activity.market.receipts.length,1);
for(const format of ['v1','v2']){const x=await a.exportBundle('branch-main',{format}),y=await b.exportBundle('branch-main',{format});same(x,y,'export '+format);const imported=new CampaignRepository(new MemoryStorage());const r=await imported.importBundle(x);assert.equal(r.stateHash,(await b.read()).stateHash);assert.equal((await imported.verifyReplay()).stateHash,r.stateHash);}
const head=await b.read();assert.equal((await a.verifyReplay()).stateHash,head.stateHash);assert.equal((await b.verifyReplay()).stateHash,head.stateHash);
console.log(JSON.stringify({status:'PASS',manual,reviewed,requests:manual+reviewed,controlledModelCalls:calls,marketReceipts:s.npcCombat.activity.market.receipts.length,eyewitnessOptIn:true,head:head.stateHash,revision:s.revision,saveV1V2Identical:true},null,2));
