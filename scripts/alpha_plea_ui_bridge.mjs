/** Local Chromium test bridge using an actual imported 0.60.6 save. */
import readline from 'node:readline';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {alphaDraw} from '../src/world/alpha-plea.js';
const repo=new CampaignRepository(new MemoryStorage());const dir=resolve(process.env.JIANGHU_ALPHA_SAVE_DIR??'../saves'),file=process.argv[2]??'baseline-success-v2.json';await repo.importBundle(JSON.parse(readFileSync(resolve(dir,file),'utf8')));let state=(await repo.read()).state;
async function dispatch(kind,payload={}){const r=await repo.dispatch({commandId:`alpha_ui_${state.revision}_${kind}`,campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',expectedRevision:state.revision,origin:'manual-ui',kind,payload});if(!r.ok)throw Error(kind+': '+r.code);state=r.nextState;return {state,receipt:r.receipt};}
async function move(to){const p=state.actors.pc_001;if(p.areaId===to)return;for(const a of routeWithinLocation(p.locationId,p.areaId,to).slice(1))await dispatch('MOVE_AREA',{toArea:a});}
console.log(JSON.stringify({state}));
for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
 try{const q=JSON.parse(line);if(q.verify){const head=await repo.read(),replayed=await repo.verifyReplay(),imported=new CampaignRepository(new MemoryStorage());const r=await imported.importBundle(await repo.exportBundle('branch-main',{format:'v2'}));console.log(JSON.stringify({head:head.stateHash,replay:replayed.stateHash,import:r.stateHash,revision:state.revision}));}
 else if(q.present){let npc;for(let i=0;i<48;i++){npc=localScheduledNPCs(state,{limit:32}).find(n=>['Yeou-Bi','Hall Master Jang'].includes(n.name));if(npc)break;await dispatch('WAIT',{ticks:1});}if(!npc)throw Error('No Hall contact');console.log(JSON.stringify({state,npc:npc.name}));}
 else if(q.respectfulDraw){for(let i=0;i<100&&alphaDraw(state,{revision:state.revision+1,tick:state.logicalTick})>=90;i++)await dispatch('WAIT',{ticks:1});console.log(JSON.stringify({state}));}
 else if(q.move){await move(q.move);console.log(JSON.stringify({state}));}else console.log(JSON.stringify(await dispatch(q.kind,q.payload)));}catch(e){console.log(JSON.stringify({error:e.message}));}
}
