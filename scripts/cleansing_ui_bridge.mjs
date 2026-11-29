/** Local Chromium UI bridge. Actual baseline repository, not native host/provider. */
import readline from 'node:readline';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {hallDraw} from '../src/world/cleansing.js';
const repo=new CampaignRepository(new MemoryStorage());const dir=resolve(process.env.JIANGHU_CLEANSING_SAVE_DIR??'../saves'),file=process.argv[2]??'baseline-heal-v2.json';await repo.importBundle(JSON.parse(readFileSync(resolve(dir,file),'utf8')));let state=(await repo.read()).state;
const contacts=['Yeou-Bi','Hall Master Jang'];
async function dispatch(kind,payload={}){const r=await repo.dispatch({commandId:`vein_ui_${state.revision}_${kind}`,campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',expectedRevision:state.revision,origin:'manual-ui',kind,payload});if(!r.ok)throw Error(kind+': '+r.code);state=r.nextState;return {state,receipt:r.receipt};}
async function move(to){const p=state.actors.pc_001;if(p.areaId===to)return;for(const a of routeWithinLocation(p.locationId,p.areaId,to).slice(1))await dispatch('MOVE_AREA',{toArea:a});}
console.log(JSON.stringify({state}));
for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
 try{const q=JSON.parse(line);if(q.verify){const head=await repo.read(),replayed=await repo.verifyReplay(),imported=new CampaignRepository(new MemoryStorage());const r=await imported.importBundle(await repo.exportBundle('branch-main',{format:'v2'}));console.log(JSON.stringify({head:head.stateHash,replay:replayed.stateHash,import:r.stateHash,revision:state.revision}));}
 else if(q.present){const npc=state.cleansing.run.consents.find(c=>c.accepted)?.npc??contacts.find(n=>hallDraw(state,state.cleansing.run.start,n)<85);if(!npc)throw Error('No consenting Hall contact');for(let i=0;i<48&&!localScheduledNPCs(state,{limit:32}).some(n=>n.name===npc);i++)await dispatch('WAIT',{ticks:1});if(!localScheduledNPCs(state,{limit:32}).some(n=>n.name===npc))throw Error('Contact absent');console.log(JSON.stringify({state,npc}));}
 else if(q.acceptedDraw){for(let i=0;i<100&&!contacts.some(n=>hallDraw(state,{revision:state.revision+1,tick:state.logicalTick},n)<85);i++)await dispatch('WAIT',{ticks:1});console.log(JSON.stringify({state}));}
 else if(q.move){await move(q.move);console.log(JSON.stringify({state}));}else console.log(JSON.stringify(await dispatch(q.kind,q.payload)));}catch(e){console.log(JSON.stringify({error:e.message}));}
}
