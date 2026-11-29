/** Test-only JSON line bridge: browser button actions dispatch against the real
 * repository in Node because the sandbox blocks browser secure navigation. */
import readline from 'node:readline';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {roll} from '../src/core/rng.js';
const repo=new CampaignRepository(new MemoryStorage());let state=(await repo.create({campaignId:'regional-market-ui',seed:'0123456789abcdef0123456789abcdef'})).state;
async function dispatch(kind,payload){let commandId=`studio_ui_${state.revision}_${kind}`;if(kind==='STUDIO_CAST_TARGET'){for(let i=0;i<1000;i++){commandId=`combat_ui_${state.revision}_${i}`;if((await roll({seed:state.seed,branchId:state.branchId,commandId})).face===20)break;}}const r=await repo.dispatch({commandId,campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',expectedRevision:state.revision,origin:'manual-ui',kind,payload});if(!r.ok)throw Error(r.code);state=r.nextState;return {state,receipt:r.receipt};}
await dispatch('CHARACTER_CREATE',{storyStart:'A Field to Tend',displayName:'Grain browser witness',traits:getCharacterStart('A Field to Tend').requiredTraits,skills:[],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:'Spirit Grain Farm',areaId:'farmhouse'});await dispatch('WORLD_EXPEDITION_ENABLE',{});await dispatch('NPC_NETWORK_ENABLE',{});
console.log(JSON.stringify({state}));
for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
 try{const q=JSON.parse(line);if(q.verify){const head=await repo.read(),replayed=await repo.verifyReplay();const imported=new CampaignRepository(new MemoryStorage());const saved=await repo.exportBundle('branch-main',{format:'v2'});const r=await imported.importBundle(saved);console.log(JSON.stringify({head:head.stateHash,replay:replayed.stateHash,import:r.stateHash,revision:state.revision}));}else console.log(JSON.stringify(await dispatch(q.kind,q.payload)));}catch(e){console.log(JSON.stringify({error:e.message}));}
}
