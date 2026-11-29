/** Browser test bridge: real Node repository, no native host or live model. */
import readline from 'node:readline';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {WORLD_EXPEDITION_LOCATIONS as locations} from '../src/world/world-expedition-map.js';
import {WORLD_EXPEDITION_LINKS as links} from '../src/world/world-expedition-network.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {npcPositionAt,localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {WARD_QUEST,FORT_QUEST} from '../src/world/quest-resolution.js';
const repo=new CampaignRepository(new MemoryStorage());let state=(await repo.create({campaignId:'local-work-browser',seed:'0123456789abcdef0123456789abcdef'})).state;
async function dispatch(kind,payload={}){const r=await repo.dispatch({commandId:`local_work_ui_${state.revision}_${kind}`,campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',expectedRevision:state.revision,origin:'manual-ui',kind,payload});if(!r.ok)throw Error(kind+': '+r.code);state=r.nextState;return {state,receipt:r.receipt};}
function route(from,to){const q=[[from]],seen=new Set([from]);while(q.length){const p=q.shift(),n=p.at(-1);if(n===to)return p;for(const e of links){const x=e.from===n?e.to:e.to===n?e.from:null;if(x&&!seen.has(x)&&locations[x].realm===locations[from].realm){seen.add(x);q.push([...p,x]);}}}throw Error('no route');}
async function move(to){const p=state.actors.pc_001;if(!to||p.areaId===to)return;for(const a of routeWithinLocation(p.locationId,p.areaId,to).slice(1))await dispatch('MOVE_AREA',{toArea:a});}
async function travel(to){for(const n of route(state.actors.pc_001.locationId,to).slice(1)){await move(locations[state.actors.pc_001.locationId].entryArea);await dispatch('WORLD_EXPEDITION_TRAVEL',{toLocation:n});}}
async function present(name,area){await move(area);for(let i=0;i<64;i++){if(localScheduledNPCs(state,{limit:32}).some(n=>n.name===name))return;await dispatch('WAIT',{ticks:1});}throw Error('NPC unavailable '+name);}
async function meet(name,area){await present(name,area);await dispatch('MEET_NPC',{name});await present(name,area);}
const start=getCharacterStart('Iron Body Acolyte');await dispatch('CHARACTER_CREATE',{storyStart:start.name,displayName:'Field apprentice',traits:start.requiredTraits,skills:[],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:start.locationId,areaId:start.areaId});
for(const k of ['WORLD_EXPEDITION_ENABLE','NPC_NETWORK_ENABLE','TRIGGER_QUESTS_EXPAND'])await dispatch(k);
await dispatch('WAIT',{ticks:1});await dispatch('TRIGGER_QUEST_ACCEPT',{questId:WARD_QUEST});await move('Demon Pagoda');await dispatch('WORLD_EXPEDITION_SURVEY');await move('Main Hall');await dispatch('WORLD_EXPEDITION_SURVEY');await meet('Monk Jin-Tae','Training Courtyard');
console.log(JSON.stringify({state}));
for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
 try{const q=JSON.parse(line);if(q.verify){const head=await repo.read(),replayed=await repo.verifyReplay(),imported=new CampaignRepository(new MemoryStorage());const r=await imported.importBundle(await repo.exportBundle('branch-main',{format:'v2'}));console.log(JSON.stringify({head:head.stateHash,replay:replayed.stateHash,import:r.stateHash,revision:state.revision}));}
 else if(q.pagoda){await move('Demon Pagoda');console.log(JSON.stringify({state}));}
 else if(q.fort){await travel('Ashen Frontier Fort');await dispatch('TRIGGER_QUEST_ACCEPT',{questId:FORT_QUEST});await meet('Captain Yeo-Ra Shingun','gate');await move('War Room');await dispatch('WORLD_EXPEDITION_SURVEY');await present('Captain Yeo-Ra Shingun','gate');console.log(JSON.stringify({state}));}
 else if(q.courtyard){await move('courtyard');console.log(JSON.stringify({state}));}
 else if(q.gate){await move('gate');console.log(JSON.stringify({state}));}
 else console.log(JSON.stringify(await dispatch(q.kind,q.payload)));}catch(e){console.log(JSON.stringify({error:e.message}));}
}
