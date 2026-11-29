/** Local real repository bridge for Chromium. Not native host/provider. */
import readline from 'node:readline';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {WORLD_EXPEDITION_LOCATIONS as locations} from '../src/world/world-expedition-map.js';
import {WORLD_EXPEDITION_LINKS as links} from '../src/world/world-expedition-network.js';
const repo=new CampaignRepository(new MemoryStorage());const dir=resolve(process.env.JIANGHU_SEAL_FIELD_SAVE_DIR??'../saves'),file=process.argv[2]??'baseline-heal-trace-v2.json';await repo.importBundle(JSON.parse(readFileSync(resolve(dir,file),'utf8')));let state=(await repo.read()).state;
async function dispatch(kind,payload={}){const r=await repo.dispatch({commandId:`seal_ui_${state.revision}_${kind}`,campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',expectedRevision:state.revision,origin:'manual-ui',kind,payload});if(!r.ok)throw Error(kind+': '+r.code);state=r.nextState;return {state,receipt:r.receipt};}
async function move(to){const p=state.actors.pc_001;if(p.areaId===to)return;for(const a of routeWithinLocation(p.locationId,p.areaId,to).slice(1))await dispatch('MOVE_AREA',{toArea:a});}
function route(from,to){const q=[[from]],seen=new Set([from]);while(q.length){const p=q.shift(),n=p.at(-1);if(n===to)return p;for(const e of links){const x=e.from===n?e.to:e.to===n?e.from:null;if(x&&!seen.has(x)&&locations[x].realm===locations[from].realm){seen.add(x);q.push([...p,x]);}}}throw Error('No route');}
async function travel(){for(const a of route(state.actors.pc_001.locationId,'Mount Hua Peak').slice(1)){const e=locations[state.actors.pc_001.locationId].entryArea;if(e)await move(e);await dispatch('WORLD_EXPEDITION_TRAVEL',{toLocation:a});}while(state.logicalTick<400)await dispatch('WAIT',{ticks:Math.min(100,400-state.logicalTick)});}
console.log(JSON.stringify({state}));
for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){try{const q=JSON.parse(line);if(q.verify){const head=await repo.read(),replayed=await repo.verifyReplay(),imported=new CampaignRepository(new MemoryStorage());const r=await imported.importBundle(await repo.exportBundle('branch-main',{format:'v2'}));console.log(JSON.stringify({head:head.stateHash,replay:replayed.stateHash,import:r.stateHash,revision:state.revision}));}else if(q.travel){await travel();console.log(JSON.stringify({state}));}else console.log(JSON.stringify(await dispatch(q.kind,q.payload)));}catch(e){console.log(JSON.stringify({error:e.message}));}}
