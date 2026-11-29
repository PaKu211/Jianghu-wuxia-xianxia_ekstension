/** Test-only JSON line bridge: browser button actions dispatch against the real
 * repository in Node because the sandbox blocks browser secure navigation. */
import readline from 'node:readline';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
const repo=new CampaignRepository(new MemoryStorage());let state=(await repo.create({campaignId:'studio-ui-offline'})).state;
async function dispatch(kind,payload){const r=await repo.dispatch({commandId:`studio_ui_${state.revision}_${kind}`,campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',expectedRevision:state.revision,origin:'manual-ui',kind,payload});if(!r.ok)throw Error(r.code);state=r.nextState;return {state,receipt:r.receipt};}
const p=getCharacterStart('Hearth and Home');await dispatch('CHARACTER_CREATE',{storyStart:p.name,displayName:'Studio UI Witness',traits:[...new Set([...p.requiredTraits,...p.suggestedTraits])],skills:['Qi Circulation'],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});
console.log(JSON.stringify({state}));
for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
 try{const q=JSON.parse(line);if(q.verify){const head=await repo.read(),replayed=await repo.verifyReplay();const imported=new CampaignRepository(new MemoryStorage());const saved=await repo.exportBundle('branch-main',{format:'v2'});const r=await imported.importBundle(saved);console.log(JSON.stringify({head:head.stateHash,replay:replayed.stateHash,import:r.stateHash,revision:state.revision}));}else console.log(JSON.stringify(await dispatch(q.kind,q.payload)));}catch(e){console.log(JSON.stringify({error:e.message}));}
}
