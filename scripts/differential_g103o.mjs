/** Usage: node scripts/differential_g103o.mjs /path/to/alpha60/jianghu-engine */
import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL,fileURLToPath} from 'node:url';
const imp=(root,path)=>import(pathToFileURL(resolve(root,'src',path)).href);const load=async root=>({social:await imp(root,'world/social-consequences.js'),intel:await imp(root,'world/npc-intelligence.js'),rel:await imp(root,'world/relationships.js'),pulse:await imp(root,'world/living-world.js'),npc:await imp(root,'world/npc-autonomy.js'),index:await imp(root,'world/living-index.js'),rules:await imp(root,'core/rulesets.js'),repo:await imp(root,'core/repository.js')});
const a=await load(resolve(process.argv[2])),b=await load(fileURLToPath(new URL('..',import.meta.url)));const counts={socialResponses:0,pulses:0,localPulses:0,relationshipViews:0,commandResults:0,saveContinuations:0};const eq=(key,x,y)=>{assert.deepEqual(x,y,key);counts[key]++;};
const start=await a.rules.initialState();const ticks=[0,7,8,15,16,31,32,1234567,Number.MAX_SAFE_INTEGER];
for(const [name,role,loc,area,faction] of a.index.AUTHORED_PRESENCE.npcs){
 const s=structuredClone(start);s.actors.pc_001.locationId=loc;s.actors.pc_001.areaId=area;
 for(const visits of [0,3])for(const reliability of [-3,0,2]){s.npcMemory={contacts:{[name]:{visits}}};s.npcRelationships={contacts:{[name]:{kept:reliability===2?1:0,missed:reliability===-3?1:0,appointment:{trust:0}}}};
 for(const topic of a.social.SOCIAL_TOPICS)eq('socialResponses',a.social.simulateSocialResponse(s,{name,role,faction},topic),b.social.simulateSocialResponse(s,{name,role,faction},topic));
 eq('relationshipViews',a.rel.relationshipView(s),b.rel.relationshipView(s));}
 for(const tick of ticks){s.logicalTick=tick;const p=a.pulse.advanceWorldPulse(start,s);eq('pulses',p,b.pulse.advanceWorldPulse(start,s));s.worldPulse=p;eq('localPulses',a.pulse.localWorldPulse(s),b.pulse.localWorldPulse(s));}
}
const N='Ferry Captain Yoon',saves=[];
for(const outcome of ['KEPT','MISSED','DECLINED']){
 const old=new a.repo.CampaignRepository(new a.repo.MemoryStorage()),cur=new b.repo.CampaignRepository(new b.repo.MemoryStorage());let s=(await old.create({campaignId:`g103o-${outcome}`,seed:'00000000000000000000000000000001'})).state;await cur.create({campaignId:s.campaignId,seed:s.seed});let seq=0;
 const go=async(kind,payload={})=>{const c={campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',commandId:`g103o-${outcome}-${++seq}`,expectedRevision:s.revision,kind,payload};const x=await old.dispatch(c),y=await cur.dispatch(c);eq('commandResults',x,y);assert.ok(x.ok,x.code);s=x.nextState;};
 const present=async()=>{for(let i=0;i<32&&!a.npc.localScheduledNPCs(s,{limit:32}).some(n=>n.name===N);i++)await go('WAIT',{ticks:1});assert.ok(a.npc.localScheduledNPCs(s,{limit:32}).some(n=>n.name===N));};
 await go('WORLD_LIFE_ENABLE');await go('RELATIONSHIPS_ENABLE');await go('MEET_NPC',{name:N});
 if(outcome!=='DECLINED'){for(let j=0;j<3;j++){if(j)await go('WAIT',{ticks:4});await present();await go('SOCIAL_APPROACH',{name:N,topic:'greeting'});}}
 await present();await go('NPC_APPOINTMENT_REQUEST',{npc:N});await go('WAIT',{ticks:4});if(outcome==='KEPT'){await present();await go('NPC_APPOINTMENT_KEEP',{npc:N});}else if(outcome==='MISSED')await go('WAIT',{ticks:16});assert.equal(s.npcRelationships.contacts[N].appointment.status,outcome);
 await go('WAIT',{ticks:32-s.logicalTick%32});await present();const pulse=a.pulse.localWorldPulse(s,1)[0];assert.ok(pulse);await go('SHARE_PUBLIC_REPORT',{name:N,pulseId:pulse.id});
 const head=await old.read();assert.equal((await cur.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const target=new b.repo.CampaignRepository(new b.repo.MemoryStorage()),control=new a.repo.CampaignRepository(new a.repo.MemoryStorage());const bundle=await old.exportBundle(s.branchId,{format});assert.equal((await target.importBundle(bundle)).stateHash,head.stateHash);await control.importBundle(bundle);const c={campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',commandId:'g103o-continuation',expectedRevision:s.revision,kind:'WAIT',payload:{ticks:17}};const x=await control.dispatch(c),y=await target.dispatch(c);eq('saveContinuations',x,y);assert.ok(y.ok);assert.equal((await target.verifyReplay()).stateHash,y.stateHash);saves.push({outcome,format,revision:s.revision,continued:y.revision,hash:y.stateHash});}
}
console.log(JSON.stringify({status:'PASS',counts,saves},null,2));
