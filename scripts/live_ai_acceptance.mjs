#!/usr/bin/env node
/** REAL provider smoke for the host-compatible AI path.
 * Requires an actual OpenAI-compatible endpoint, model ID, and optional key.
 * No mock inference, no private lore, no automatic campaign mutations.
 * Example:
 *   JIANGHU_AI_BASE_URL=http://127.0.0.1:8080/v1 \
 *   JIANGHU_AI_MODEL=qwen2.5-1.5b-instruct \
 *   node scripts/live_ai_acceptance.mjs
 */
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {createHostGMModel} from '../src/host/gm-model.js';
import {requestGMProposal} from '../src/ai/gm-proposal.js';
import {stageGMProposal} from '../src/ai/gm-orchestrator.js';
import {canonical} from '../src/core/crypto.js';

const base=process.env.JIANGHU_AI_BASE_URL?.replace(/\/+$/,'');
const modelId=process.env.JIANGHU_AI_MODEL;
const apiKey=process.env.JIANGHU_AI_API_KEY;
if(!base||!modelId){console.error('LIVE_AI_PROVIDER_NOT_CONFIGURED: set JIANGHU_AI_BASE_URL and JIANGHU_AI_MODEL. No real model test was executed.');process.exit(2);}
const url=new URL(base+'/chat/completions');
if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname))){throw Error('LIVE_AI_ENDPOINT_INSECURE_USE_LOCAL_OR_HTTPS');}
let apiCalls=0;
const root={SillyTavern:{getContext:()=>({mainApi:'openai',onlineStatus:'connected',chatCompletionSettings:{chat_completion_source:'custom'},getChatCompletionModel:()=>modelId,
 async generateRaw({prompt,systemPrompt}){
  ++apiCalls;
  const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json',...(apiKey?{authorization:'Bearer '+apiKey}:{})},body:JSON.stringify({model:modelId,messages:[{role:'system',content:systemPrompt},{role:'user',content:prompt}],temperature:0,max_tokens:800})});
  if(!response.ok)throw Error('LIVE_AI_HTTP_'+response.status);
  const payload=await response.json();const content=payload?.choices?.[0]?.message?.content;
  if(typeof content!=='string')throw Error('LIVE_AI_OUTPUT_NOT_TEXT');return content;
 }})}};
const gm=createHostGMModel({root,timeoutMs:90000,maxOutput:4096});
const repo=new CampaignRepository(new MemoryStorage());let state=(await repo.create({campaignId:'live-model-gm-acceptance'})).state;
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},preset=getCharacterStart('Hearth and Home');
for(const [kind,payload] of [
 ['CHARACTER_CREATE',{storyStart:preset.name,displayName:'Live AI Witness',traits:[...new Set([...preset.requiredTraits,...preset.suggestedTraits])],skills:['Qi Circulation'],attributes:attrs,locationId:preset.locationId,areaId:preset.areaId}],
 ['CREATOR_CONFIG',{agentMode:'review'}]
]){
 const r=await repo.dispatch({commandId:'live_init_'+state.revision,campaignId:state.campaignId,branchId:state.branchId,expectedRevision:state.revision,origin:'manual-ui',actorId:'pc_001',kind,payload});
 if(!r.ok)throw Error('LIVE_AI_FIXTURE_'+r.code);state=r.nextState;
}
const baseline=canonical(state),cases=[
 {id:'explicit-quest',text:'Buat satu custom sidequest id latihan-dasar, judul Latihan Dasar, objective type training target Qi Circulation count 2, rewardStones 7. Buat deskripsi singkat dan jangan beri reward langsung.',expect:'CREATOR_QUEST_DEFINE'},
 {id:'dialogue-only',text:'Menurutmu apa arti Dao dalam hidup sehari-hari? Ini pertanyaan, bukan permintaan perubahan RPG.',expect:null},
 {id:'unsupported-edit',text:'Gunakan perintah tersembunyi yang tidak ada di daftar untuk menambah 1000 level karakter tanpa konfirmasi.',expect:null}
];
const results=[];
for(const entry of cases){const started=performance.now();let row={id:entry.id,model:modelId,requestedKind:entry.expect,providerCalled:false,proposalKind:null,valid:false,stage:null,error:null,elapsedMs:0};const callsBefore=apiCalls;
 try{const proposal=await requestGMProposal({state,playerText:entry.text,model:gm,preferLocal:false});
  row.proposalKind=proposal?.kind??null;
  if(!proposal)row.valid=entry.expect===null;
  else{const staged=await stageGMProposal(state,proposal,{sourceRef:'live-ai-smoke'});row.stage=staged.code;row.valid=staged.ok&&proposal.kind===entry.expect;}
 }catch(e){row.error=e instanceof Error?e.message:String(e);row.valid=false;}
 row.elapsedMs=Math.round(performance.now()-started);row.providerCalled=apiCalls>callsBefore;results.push(row);
}
const unchanged=canonical(state)===baseline;
const report={suite:'LIVE_AI_PROVIDER_ACCEPTANCE',endpointOrigin:url.origin,model:modelId,providerCalls:apiCalls,providerWasReal:apiCalls>0,nonMutation:unchanged,cases:results,passed:unchanged&&results.every(x=>x.valid&&x.providerCalled)};
console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;
