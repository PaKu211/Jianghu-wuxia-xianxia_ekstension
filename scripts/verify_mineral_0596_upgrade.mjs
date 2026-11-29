/** Exact legacy replay and optional mineral work after importing real 0.59.6 saves. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {composeNarratorContext} from '../src/world/context.js';
import {worldDirectorView} from '../src/world/world-director.js';
import {questResolutionView,mineralQuestView,MINERAL_QUEST,MINERAL_MINER} from '../src/world/quest-resolution.js';
import {WORLD_EXPEDITION_LOCATIONS as locations} from '../src/world/world-expedition-map.js';
import {WORLD_EXPEDITION_LINKS as links} from '../src/world/world-expedition-network.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
const baseline=resolve(process.env.JIANGHU_BASELINE_0596??'../baseline/jianghu-engine');
const load=p=>import(pathToFileURL(resolve(baseline,p)).href);
const old=await load('src/core/repository.js'),oldCtx=await load('src/world/context.js'),oldDir=await load('src/world/world-director.js'),oldRes=await load('src/world/quest-resolution.js');
const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage());
const same=(x,y,label)=>assert.equal(canonical(x),canonical(y),label);const opts={campaignId:'mineral-diff',seed:'0123456789abcdef0123456789abcdef'};
same(await a.create(opts),await b.create(opts),'genesis');let s=(await b.read()).state,requests=0;
async function go(kind,payload={},ok=true){const c={commandId:`exp_diff_${requests}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,kind,payload};const x=await a.dispatch(c),y=await b.dispatch(c);assert.equal(y.ok,ok,kind+': '+y.code);same(x,y,kind);s=y.nextState;requests++;}
function compare(){for(const query of ['what next?','I look around quietly','apa selanjutnya?'])same(oldCtx.composeNarratorContext(s,{query,budgetTokens:1800}),composeNarratorContext(s,{query,budgetTokens:1800}),'context');for(const focus of ['all','story','social','economy','explore'])same(oldDir.worldDirectorView(s,{focus}),worldDirectorView(s,{focus}),'director');same(oldRes.questResolutionView(s),questResolutionView(s),'resolution');}
function route(from,to){const q=[[from]],seen=new Set([from]);while(q.length){const path=q.shift(),n=path.at(-1);if(n===to)return path;for(const e of links){const x=e.from===n?e.to:e.to===n?e.from:null;if(x&&!seen.has(x)&&locations[x].realm===locations[from].realm){seen.add(x);q.push([...path,x]);}}}throw Error('no route');}
async function move(to){const p=s.actors.pc_001;if(p.areaId===to)return;for(const v of routeWithinLocation(p.locationId,p.areaId,to).slice(1))await go('MOVE_AREA',{toArea:v});}
async function travel(to){for(const n of route(s.actors.pc_001.locationId,to).slice(1)){const entry=locations[s.actors.pc_001.locationId].entryArea;if(entry)await move(entry);await go('WORLD_EXPEDITION_TRAVEL',{toLocation:n});}}
const p=getCharacterStart('Awakening in Foreign Flesh');await go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Legacy scholar',traits:p.requiredTraits,skills:[],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});await go('WORLD_EXPEDITION_ENABLE');await go('NPC_NETWORK_ENABLE');await go('TRIGGER_QUESTS_ENABLE');await go('WAIT',{ticks:3});const farm='Spirit Grain Blight';await go('TRIGGER_QUEST_ACCEPT',{questId:farm});await go('WORLD_EXPEDITION_SURVEY');for(let i=0;i<64&&!localScheduledNPCs(s,{limit:32}).some(n=>n.name==='Farmer Soo-Jin');i++)await go('WAIT',{ticks:1});await go('MEET_NPC',{name:'Farmer Soo-Jin'});await go('QUEST_RESOLUTION_ATTEST',{questId:farm,objectiveId:'examine_the_blight'});compare();
await go('TRIGGER_QUESTS_EXPAND');await travel('Spirit Vein Mine');await go('TRIGGER_QUEST_ACCEPT',{questId:MINERAL_QUEST});await move('Mining Shaft');for(let i=0;i<64&&!localScheduledNPCs(s,{limit:32}).some(n=>n.name===MINERAL_MINER);i++)await go('WAIT',{ticks:1});await go('MEET_NPC',{name:MINERAL_MINER});await go('WORLD_EXPEDITION_SURVEY');compare();
await go('QUEST_RESOLUTION_ATTEST',{questId:MINERAL_QUEST,objectiveId:'hear_gwang_dol'});compare();await go('QUEST_RESOLUTION_ATTEST',{questId:MINERAL_QUEST,objectiveId:'decide_the_stones'});compare();
for(const loc of ['Ashen Frontier Fort','Red Venom Village','Shaolin Temple','Spirit Vein Mine']){await travel(loc);await go('WAIT',{ticks:3});compare();}
await move('Mining Shaft');for(let i=0;i<64&&!localScheduledNPCs(s,{limit:32}).some(n=>n.name===MINERAL_MINER);i++)await go('WAIT',{ticks:1});compare();
const head=await a.read();same(head,await b.read(),'head');same(await a.verifyReplay(),await b.verifyReplay(),'replay');
for(const format of ['v1','v2']){const x=await a.exportBundle('branch-main',{format}),y=await b.exportBundle('branch-main',{format});same(x,y,format);const restored=new CampaignRepository(new MemoryStorage());assert.equal((await restored.importBundle(x)).stateHash,head.stateHash);assert.equal((await restored.verifyReplay()).stateHash,head.stateHash);}
const restored=new CampaignRepository(new MemoryStorage());await restored.importBundle(await a.exportBundle('branch-main',{format:'v2'}));let t=(await restored.read()).state;async function newGo(kind,payload={}){const r=await restored.dispatch({commandId:`mineral_diff_${t.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:t.campaignId,branchId:t.branchId,expectedRevision:t.revision,kind,payload});assert.ok(r.ok,r.code);t=r.nextState;return r;}
assert.equal(mineralQuestView(t).phase,'story-only');await newGo('QUEST_RESOLUTION_RETRACT',{questId:MINERAL_QUEST,objectiveId:'decide_the_stones'});await newGo('QUEST_RESOLUTION_RETRACT',{questId:MINERAL_QUEST,objectiveId:'hear_gwang_dol'});await newGo('QUEST_MINERAL_HEAR');for(let i=0;i<64&&!localScheduledNPCs(t,{limit:32}).some(n=>n.name===MINERAL_MINER);i++)await newGo('WAIT',{ticks:1});await newGo('QUEST_MINERAL_DECIDE',{route:'research'});assert.equal(mineralQuestView(t).custodian,'player');same(t.questResolution.records[0],s.questResolution.records[0],'legacy farm resolution');const r=await restored.read();assert.equal((await restored.verifyReplay()).stateHash,r.stateHash);console.log(JSON.stringify({pass:true,requests,legacyExpandedMineralStoryAttestation:true,contextAndDirectorIdentical:true,saveV1V2ByteIdentical:true,legacyHead:head.stateHash,newMineralOnImportedSaveReplay:r.stateHash},null,2));
