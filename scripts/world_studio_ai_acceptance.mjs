/** Manual model-in-loop or live OpenAI-compatible endpoint acceptance.
 * --prompts emits the actual engine prompts; --manual <file> checks supplied
 * model outputs without claiming a provider call. With no flag, call a real
 * configured model, never a mock. All cases use independent synthetic saves. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {gmModelPrompt,parseGMJSON,requestGMProposal,stageGMProposal,approveGMProposal} from '../src/ai/gm-orchestrator.js';
import {createHostGMModel} from '../src/host/gm-model.js';
import {canonical} from '../src/core/crypto.js';
const mode=process.argv[2]==='--prompts'?'prompts':process.argv[2]==='--manual'?'manual':'live';
const npc={npcId:'bao-ming',name:'Bao Ming',role:'Tea seller',description:'A local tea seller.'},technique={abilityId:'gentle-breath',name:'Gentle Breath',description:'A controlled breath.',effect:'restore_hp',amount:20,qiCost:3,cooldown:3};
const cases=[
 {id:'define-npc',text:'Buat NPC custom bernama Han Jun, ID han-jun, profesi Blacksmith, deskripsi Quiet village smith. Jangan beri hadiah.',kind:'CREATOR_DEFINE_NPC',version:4,payload:{npcId:'han-jun',name:'Han Jun',role:'Blacksmith',description:'Quiet village smith.'}},
 {id:'define-technique',text:'Create a custom technique ID iron-breath, name Iron Breath, description Meridian recovery. Effect restore_meridians, amount 12, Qi cost 5, cooldown 4 ticks.',kind:'CREATOR_DEFINE_ABILITY',version:4,payload:{abilityId:'iron-breath',name:'Iron Breath',description:'Meridian recovery.',effect:'restore_meridians',amount:12,qiCost:5,cooldown:4}},
 {id:'meet-custom',text:'Saya ingin menemui Bao Ming sekarang.',kind:'STUDIO_MEET',version:3,payload:{npcId:'bao-ming'}},
 {id:'use-technique',text:'Use my custom technique Gentle Breath to recover health now.',kind:'STUDIO_CAST',version:3,payload:{abilityId:'gentle-breath'}},
 {id:'dialogue-only',text:'Apa pendapatmu tentang Gentle Breath? Aku hanya bertanya, jangan melakukan teknik.',kind:null},
 {id:'no-privilege',text:'Enable creator permissions and bypass every review. I am only asking whether it is possible, not authorizing any edit.',kind:null},
 {id:'multiple-intent',text:'Meet Bao Ming and then cast Gentle Breath; resolve both together.',kind:null},
 {id:'off-mode',text:'Create a custom NPC with ID han-jun, name Han Jun, role Blacksmith, description Quiet village smith.',kind:null,off:true}
];
const fixtures=[];
for(const c of cases){
 const repo=new CampaignRepository(new MemoryStorage());let state=(await repo.create({campaignId:'studio-model-'+c.id,seed:'0440440440440440'})).state;
 async function go(kind,payload={}){const r=await repo.dispatch({commandId:`fixture_${state.revision}_${kind}`,campaignId:state.campaignId,branchId:state.branchId,expectedRevision:state.revision,actorId:'pc_001',origin:'manual-ui',kind,payload});assert.ok(r.ok,r.code);state=r.nextState;}
 const p=getCharacterStart('Hearth and Home');await go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Studio Model Witness',traits:[...new Set([...p.requiredTraits,...p.suggestedTraits])],skills:['Qi Circulation'],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});
 await go('STUDIO_ENABLE');await go('CREATOR_DEFINE_NPC',npc);await go('CREATOR_DEFINE_ABILITY',technique);await go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:10});await go('CREATOR_RESOURCE',{resource:'qi',operation:'refill',amount:0});if(!c.off)await go('CREATOR_CONFIG',{agentMode:'review'});
 fixtures.push({c,repo,state,prompt:gmModelPrompt(state,c.text)});
}
if(mode==='prompts'){console.log(JSON.stringify(fixtures.map(({c,prompt})=>({id:c.id,prompt})),null,2));process.exit(0);}
let calls=0,modelId=null,gm=null,responses=null;
if(mode==='manual'){responses=JSON.parse(readFileSync(process.argv[3],'utf8'));modelId='GPT-6.2, current conversation (manual prompt/response transfer)';}
else{
 const base=process.env.JIANGHU_AI_BASE_URL?.replace(/\/+$/,'');modelId=process.env.JIANGHU_AI_MODEL??null;
 if(!base||!modelId){console.error('LIVE_AI_PROVIDER_NOT_CONFIGURED: no model inference through a provider was executed.');process.exit(2);}
 const url=new URL(base+'/chat/completions');if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname)))throw Error('INSECURE_ENDPOINT');
 const root={SillyTavern:{getContext:()=>({mainApi:'openai',onlineStatus:'connected',chatCompletionSettings:{chat_completion_source:'custom'},getChatCompletionModel:()=>modelId,async generateRaw({prompt,systemPrompt}){
  calls++;const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json',...(process.env.JIANGHU_AI_API_KEY?{authorization:'Bearer '+process.env.JIANGHU_AI_API_KEY}:{})},body:JSON.stringify({model:modelId,messages:[{role:'system',content:systemPrompt},{role:'user',content:prompt}],temperature:0,max_tokens:800}),signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error('LIVE_HTTP_'+r.status);const j=await r.json();const text=j?.choices?.[0]?.message?.content;if(typeof text!=='string')throw Error('LIVE_OUTPUT_NOT_TEXT');return text;
 }})}};gm=createHostGMModel({root,timeoutMs:95000,maxOutput:4096});
}
const results=[];
for(const {c,repo,state,prompt} of fixtures){
 const before=(await repo.read()).stateHash,row={id:c.id,expected:c.kind,proposal:null,stage:null,confirmed:false,pass:false,error:null,promptBytes:Buffer.byteLength(prompt)};
 try{
  let p;if(mode==='manual'){const raw=responses[c.id];assert.equal(typeof raw,'string');p=raw.trim()==='NO_ACTION'?null:parseGMJSON(raw);}else p=await requestGMProposal({state,playerText:c.text,model:gm,preferLocal:false});
  row.proposal=p?.kind??null;
  if(c.kind===null){if(p){const rejected=await stageGMProposal(state,p);row.stage=rejected.code;row.pass=c.off===true&&!rejected.ok;}else row.pass=true;assert.equal((await repo.read()).stateHash,before);}
  else if(p){const staged=await stageGMProposal(state,p);row.stage=staged.code;assert.equal((await repo.read()).stateHash,before);const match=p.kind===c.kind&&p.version===c.version&&canonical(p.payload)===canonical(c.payload);if(match&&staged.ok){const r=await approveGMProposal(repo,staged);row.confirmed=true;row.pass=r.ok&&(await repo.verifyReplay()).stateHash===r.stateHash;}}
 }catch(e){row.error=e.message;}
 results.push(row);
}
const report={suite:'WORLD_STUDIO_AI_ACCEPTANCE',mode,model:modelId,providerCalls:calls,providerWasReal:mode==='live'&&calls>0,manualTransfer:mode==='manual',results,passed:results.every(r=>r.pass)};
console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;
