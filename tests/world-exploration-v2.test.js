import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {listExtendedStarts,requiredTraitsV2} from '../src/source-systems/extended-starts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {npcPositionAt} from '../src/world/npc-autonomy.js';
import {EXPLORATION_LOCATIONS,planExpedition} from '../src/world/exploration.js';
import {journeyQuestView} from '../src/world/journey-quests.js';
import {nextRpgTravelStep} from '../src/ui/rpg-adventure.js';
import {WORLD_EXPEDITION_LOCATIONS as locations,WORLD_EXPEDITION_LINKS as links,WORLD_EXPEDITION_REALMS as realms,WORLD_EXPEDITION_TERMS as terms,WORLD_EXPEDITION_MAP_HASH,WORLD_EXPEDITION_NETWORK_HASH,assertWorldExploration,previewWorldExpedition,applyWorldExpedition,worldExplorationOptions,worldExplorationView,worldRealmAdmission,planWorldExpedition} from '../src/world/world-exploration.js';

const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},extra={})=>({campaignId:s.campaignId,branchId:s.branchId,commandId:`world_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...extra});
async function fixture({repo=null,story='Hearth and Home',skills=['Spirit Brewing'],realmStart=null}={}){
 let state=repo?(await repo.create()).state:await initialState(),genesis=state;const events=[];
 const run=async(kind,payload={},extra={})=>{const command=cmd(state,kind,payload,extra),result=repo?await repo.dispatch(command):await apply(state,command);assert.ok(result.ok,`${kind}: ${result.code}`);state=result.nextState;events.push(...result.events);return result;};
 const preset=getCharacterStart(story);await run('CHARACTER_CREATE',{storyStart:story,displayName:'World expedition witness',traits:[...preset.requiredTraits,...preset.suggestedTraits],skills,attributes,locationId:preset.locationId,areaId:preset.areaId});
 if(realmStart){
  // A synthetic starting checkpoint tests local movement in another realm.
  // It is deliberately not evidence of a mortal crossing or an earned ascent.
  assert.equal(repo,null);await run('WAIT',{ticks:1});state=clone(state);state.actors.pc_001.locationId=realmStart;
  const entry=locations[realmStart].entryArea;if(entry===null)delete state.actors.pc_001.areaId;else state.actors.pc_001.areaId=entry;
  assertState(state);genesis=clone(state);events.length=0;
 }
 return {run,events,get state(){return state;},get genesis(){return genesis;}};
}
async function moveTo(f,area){const pc=f.state.actors.pc_001;if(area===null){assert.equal(pc.areaId,undefined);return;}const path=routeWithinLocation(pc.locationId,pc.areaId,area);assert.ok(path,`${pc.locationId}: mapped local departure required`);for(const toArea of path.slice(1))await f.run('MOVE_AREA',{toArea});}
async function travel(f,to,legacy=false){const plan=legacy?planExpedition(f.state.actors.pc_001.locationId,to):planWorldExpedition(f.state.actors.pc_001.locationId,to);assert.ok(plan);for(const toLocation of plan.path.slice(1)){await moveTo(f,(legacy?EXPLORATION_LOCATIONS:locations)[f.state.actors.pc_001.locationId].entryArea);await f.run(legacy?'EXPEDITION_TRAVEL':'WORLD_EXPEDITION_TRAVEL',{toLocation});}}
async function deny(s,kind,payload,code,extra={}){const before=canonical(s),result=await apply(s,cmd(s,kind,payload,extra));assert.equal(result.ok,false);assert.equal(result.code,code);assert.equal(canonical(s),before);assert.equal(canonical(result.nextState),before);assert.deepEqual(result.events,[]);}

test('WORLD-01 frozen map contains every initially known location and no hidden entry',async()=>{
 const geo=JSON.parse(await readFile(new URL('../worldpack/geography.json',import.meta.url),'utf8'));
 assert.deepEqual(Object.keys(locations).sort(),Object.keys(geo.locations).filter(name=>geo.locations[name].known).sort());assert.equal(Object.keys(locations).length,346);
 let mapped=0,simple=0;
 for(const [name,row] of Object.entries(locations)){
  const source=geo.locations[name],region=geo.regions[source.region];assert.ok(Object.isFrozen(row));
  for(const key of ['x','y','realm','region'])assert.equal(row[key],source[key]);
  assert.equal(row.mapX,region.x*100+source.x);assert.equal(row.mapY,((region.y%4+4)%4)*100+source.y);
  if(row.entryArea===null){simple++;assert.equal(Object.keys(source.areas).length,0);}
  else{mapped++;assert.ok(Object.hasOwn(source.areas,row.entryArea));for(const area of Object.keys(source.areas)){assert.ok(routeWithinLocation(name,row.entryArea,area));assert.ok(routeWithinLocation(name,area,row.entryArea));}}
 }
 assert.equal(mapped,188);assert.equal(simple,158);assert.equal(await hashObject(locations),WORLD_EXPEDITION_MAP_HASH);
 assert.equal(await hashObject({locations,links,terms}),WORLD_EXPEDITION_NETWORK_HASH);
 const result=JSON.parse(execFileSync(process.execPath,['scripts/compile-world-expedition.mjs','--check'],{cwd:new URL('..',import.meta.url),encoding:'utf8'}));assert.equal(result.status,'PASS');assert.equal(result.links,632);
});

test('WORLD-02 every public destination is connected inside its own realm only',()=>{
 assert.equal(links.length,632);assert.ok(Object.isFrozen(links));
 for(const link of links){const a=locations[link.from],b=locations[link.to];assert.equal(a.realm,b.realm);assert.equal(link.squared,(a.mapX-b.mapX)**2+(a.mapY-b.mapY)**2);assert.ok(link.ticks>=8&&link.ticks<=168);assert.ok(Object.isFrozen(link));}
 for(const realm of realms){const names=Object.keys(locations).filter(name=>locations[name].realm===realm),origin=names[0];for(const name of names){const plan=planWorldExpedition(origin,name);assert.ok(plan);assert.equal(plan.realm,realm);assert.equal(plan.path.at(-1),name);}}
 assert.equal(planWorldExpedition('Amber Brew Village','Abyssal Market'),null);assert.equal(planWorldExpedition('Amber Brew Village','not a mapped destination'),null);
});

test('WORLD-03 explicit activation keeps resources and zero-time policy, with strict authority',async()=>{
 const f=await fixture();await f.run('WAIT',{ticks:4});assert.equal(f.state.worldExploration,undefined);
 await deny(f.state,'WORLD_EXPEDITION_ENABLE',{},'WORLD_EXPEDITION_PLAYER_REQUIRED',{origin:'ai-model'});
 await deny(f.state,'WORLD_EXPEDITION_ENABLE',{},'GM_SCHEMA_FORBIDDEN',{origin:'gm-reviewed',gmSchema:3});
 await deny(f.state,'WORLD_EXPEDITION_ENABLE',{reward:1},'WORLD_EXPEDITION_PAYLOAD_INVALID');
 const before=clone(f.state),command=cmd(f.state,'WORLD_EXPEDITION_ENABLE'),gate=previewWorldExpedition(f.state,command);
 assert.throws(()=>applyWorldExpedition(f.state,command,{...gate,arrivalTick:gate.arrivalTick+1}),/WORLD_EXPEDITION_GATE_INVALID/);assert.deepEqual(f.state,before);
 await f.run('WORLD_EXPEDITION_ENABLE');assert.deepEqual(f.state.actors,before.actors);assert.deepEqual(f.state.wallets,before.wallets);assert.equal(f.state.logicalTick,before.logicalTick);assertWorldExploration(f.state);
 await deny(f.state,'WORLD_EXPEDITION_ENABLE',{},'WORLD_EXPEDITION_ALREADY_ENABLED');
 const value=canonical(f.state);worldExplorationView(f.state);worldExplorationOptions(f.state);worldRealmAdmission(f.state,'Earth Realm');assert.equal(canonical(f.state),value);
});

test('WORLD-04 mapped and simple arrivals execute across all three complete public maps',async()=>{
 let totalVisited=0,totalSimple=0;
 for(const realm of realms){
  const names=Object.keys(locations).filter(name=>locations[name].realm===realm),origin=realm==='Mortal Realm'?'Amber Brew Village':names[0],f=await fixture({realmStart:realm==='Mortal Realm'?null:origin});
  await f.run('WORLD_EXPEDITION_ENABLE');await moveTo(f,locations[origin].entryArea);const budget=clone({wallets:f.state.wallets,qi:f.state.actors.pc_001.qi,items:f.state.sourceSystems.inventory});
  const adjacency=new Map(names.map(name=>[name,[]]));for(const link of links)if(locations[link.from].realm===realm){adjacency.get(link.from).push(link.to);adjacency.get(link.to).push(link.from);}
  const visited=new Set();
  const walk=async name=>{
   visited.add(name);const entry=locations[name].entryArea;assert.equal(f.state.actors.pc_001.areaId,entry??undefined);
   await f.run('WORLD_EXPEDITION_SURVEY');const row=f.state.worldExploration.surveys[JSON.stringify([name,entry])];assert.ok(row);assert.equal(row.area,entry);if(entry===null)totalSimple++;
   for(const next of adjacency.get(name).sort()){if(visited.has(next))continue;await f.run('WORLD_EXPEDITION_TRAVEL',{toLocation:next});await walk(next);await f.run('WORLD_EXPEDITION_TRAVEL',{toLocation:name});}
  };
  await walk(origin);assert.equal(visited.size,names.length);assert.equal(Object.keys(f.state.worldExploration.visited).length,names.length);totalVisited+=visited.size;
  assert.deepEqual({wallets:f.state.wallets,qi:f.state.actors.pc_001.qi,items:f.state.sourceSystems.inventory},budget);assertState(f.state);assert.deepEqual(await replay(f.genesis,f.events),f.state);
 }
 assert.equal(totalVisited,346);assert.equal(totalSimple,158);
});

test('WORLD-05 remote hops, hidden targets and every realm crossing fail atomically',async()=>{
 const f=await fixture();await f.run('WORLD_EXPEDITION_ENABLE');
 const option=worldExplorationOptions(f.state)[0];await deny(f.state,'WORLD_EXPEDITION_TRAVEL',{toLocation:option.toLocation},'WORLD_EXPEDITION_DEPARTURE_AREA_REQUIRED');
 await moveTo(f,'Market Square');await deny(f.state,'WORLD_EXPEDITION_TRAVEL',{toLocation:'White Jade Academy'},'WORLD_EXPEDITION_ROUTE_UNSUPPORTED');
 await deny(f.state,'WORLD_EXPEDITION_TRAVEL',{toLocation:'Abyssal Market'},'WORLD_EXPEDITION_REALM_CROSSING_UNSUPPORTED');
 await deny(f.state,'WORLD_EXPEDITION_TRAVEL',{toLocation:option.toLocation,ticks:1},'WORLD_EXPEDITION_PAYLOAD_INVALID');
 const geo=JSON.parse(await readFile(new URL('../worldpack/geography.json',import.meta.url),'utf8'));
 for(const name of Object.keys(geo.locations).filter(name=>!geo.locations[name].known))await deny(f.state,'WORLD_EXPEDITION_TRAVEL',{toLocation:name},'WORLD_EXPEDITION_PAYLOAD_INVALID');
 for(const realm of realms.filter(name=>name!=='Mortal Realm')){const gate=worldRealmAdmission(f.state,realm);assert.equal(gate.crossingSupported,false);assert.equal(gate.ready,false);assert.ok(gate.requirement.length>60);}
});

test('WORLD-06 surveys on simple locations have null evidence, cooldown and no invented area',async()=>{
 const f=await fixture();await f.run('WORLD_EXPEDITION_ENABLE');
 const target=Object.keys(locations).filter(name=>locations[name].realm==='Mortal Realm'&&locations[name].entryArea===null).sort((a,b)=>planWorldExpedition('Amber Brew Village',a).ticks-planWorldExpedition('Amber Brew Village',b).ticks)[0];
 await travel(f,target);assert.equal(Object.hasOwn(f.state.actors.pc_001,'areaId'),false);
 await f.run('WORLD_EXPEDITION_SURVEY',{}, {origin:'gm-reviewed',gmSchema:3});
 await deny(f.state,'WORLD_EXPEDITION_SURVEY',{},'WORLD_EXPEDITION_SURVEY_COOLDOWN');
 await f.run('WAIT',{ticks:8});await f.run('WORLD_EXPEDITION_SURVEY');assert.equal(f.state.worldExploration.surveys[JSON.stringify([target,null])].count,2);
 const nav=nextRpgTravelStep(f.state,'Amber Brew Village','Market Square');assert.equal(nav.action.kind,'WORLD_EXPEDITION_TRAVEL');await travel(f,'Amber Brew Village');assert.equal(f.state.actors.pc_001.areaId,'Market Square');
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('WORLD-07 paid, walking, V1 and V2 receipts preserve their independent histories',async()=>{
 const f=await fixture();await f.run('EXPEDITION_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');await moveTo(f,'Market Square');
 await f.run('TRAVEL_LOCATION',{toLocation:'Spirit Herb Market'});await travel(f,'Eternal Forge Mountain');await travel(f,'White Jade Academy',true);
 await travel(f,'Spirit Herb Market');await f.run('WALK_LOCATION',{toLocation:'Amber Brew Village'});await travel(f,'Azure Summit');await travel(f,'Amber Brew Village');
 assert.ok(f.state.worldTravel&&f.state.worldWalking&&f.state.exploration.lastTrip&&f.state.worldExploration.lastTrip);assertState(f.state);assert.deepEqual(await replay(f.genesis,f.events),f.state);
 const academy=await fixture({story:'White Jade Initiate'});await academy.run('WORLD_EXPEDITION_ENABLE');await travel(academy,'Amber Brew Village');await travel(academy,'White Jade Academy');await moveTo(academy,'Lecture Hall');
 await deny(academy.state,'CHARACTER_DEPART',{},'CHARACTER_DEPART_AFTER_TRAVEL');
});

test('WORLD-08 V2 surveys advance only the accepted matching journey objective',async()=>{
 const f=await fixture();await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');await f.run('JOURNEY_QUEST_ACCEPT',{questId:'brewing-preparation'});
 const npc=npcPositionAt('Brew Sister Yoon',f.state.logicalTick,{seed:f.state.seed});await moveTo(f,npc.areaId);await f.run('MEET_NPC',{name:'Brew Sister Yoon'});await moveTo(f,'Brew House');await f.run('WORLD_EXPEDITION_SURVEY');
 for(let i=0;i<2;i++)await f.run('SOURCE_TRAIN_GENERALIZED',{name:'Spirit Brewing'});
 assert.equal(journeyQuestView(f.state).find(row=>row.id==='brewing-preparation').phase,'READY_TO_FILE');await f.run('JOURNEY_QUEST_CLAIM',{questId:'brewing-preparation'});
 assert.equal(f.state.exploration,undefined);assert.equal(f.state.journeyQuests.records['brewing-preparation'].evidence[1].kind,'WORLD_EXPEDITION_SURVEY');assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('WORLD-09 forged gates, counters, simple areas and rehashed travel events are rejected',async()=>{
 const f=await fixture();await f.run('WORLD_EXPEDITION_ENABLE');await moveTo(f,'Market Square');const toLocation=worldExplorationOptions(f.state)[0].toLocation,command=cmd(f.state,'WORLD_EXPEDITION_TRAVEL',{toLocation}),gate=previewWorldExpedition(f.state,command),before=clone(f.state);
 for(const change of [{toArea:'invented area'},{arrivalTick:gate.arrivalTick-1},{realm:'Heaven Realm'},{revision:gate.revision+1}])assert.throws(()=>applyWorldExpedition(f.state,command,{...gate,...change}),/WORLD_EXPEDITION_GATE_INVALID/);
 assert.deepEqual(f.state,before);const result=await f.run('WORLD_EXPEDITION_TRAVEL',{toLocation});
 for(const mutate of [x=>x.totalTravelTicks++,x=>x.networkHash='forged',x=>x.realm='Heaven Realm',x=>x.visited[toLocation].visits++,x=>x.surveys.bad={location:toLocation,area:'invented area',count:1,lastRevision:1,lastTick:1}]){const copy=clone(f.state);mutate(copy.worldExploration);assert.throws(()=>assertWorldExploration(copy));}
 for(const mutate of [e=>delete e.payload.combatCommand,e=>e.payload.changes.push({path:['actors','pc_001','locationId'],op:'set',value:'Abyssal Market'}),e=>e.payload.changes.push({path:['wallets','pc_001','spirit_stones'],op:'set',value:99999})]){const e=clone(result.events[0]);mutate(e);delete e.eventHash;e.eventHash=await hashObject(e);await assert.rejects(replay(before,[e]));}
 const limit=clone(f.state);limit.revision=Number.MAX_SAFE_INTEGER;assert.throws(()=>previewWorldExpedition(limit,cmd(limit,'WORLD_EXPEDITION_SURVEY')),/INVALID_INTEGER/);
});

test('WORLD-10 repository dedup, export/import, fork and continuation retain world policy',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),f=await fixture({repo});await f.run('WORLD_EXPEDITION_ENABLE');await moveTo(f,'Market Square');
 const command=cmd(f.state,'WORLD_EXPEDITION_TRAVEL',{toLocation:worldExplorationOptions(f.state)[0].toLocation});const result=await repo.dispatch(command);assert.ok(result.ok);const duplicate=await repo.dispatch(command);assert.equal(duplicate.duplicate,true);
 const record=await repo.read('branch-main');
 for(const format of ['v1','v2']){const imported=new CampaignRepository(new MemoryStorage());await imported.importBundle(await repo.exportBundle('branch-main',{format}));assert.deepEqual((await imported.read('branch-main')).state,record.state);assert.equal((await imported.verifyReplay()).stateHash,record.stateHash);}
 const fork=await repo.fork({fromBranchId:'branch-main',fromRevision:record.state.revision,newBranchId:'world-fork'});assert.equal(fork.state.worldExploration.policy,record.state.worldExploration.policy);assert.equal(fork.state.worldExploration.networkHash,WORLD_EXPEDITION_NETWORK_HASH);
 const follow=await repo.dispatch({...cmd(fork.state,'WORLD_EXPEDITION_SURVEY'),commandId:'world_fork_survey'});assert.ok(follow.ok);assert.equal((await repo.read('branch-main')).state.revision,record.state.revision);
 const verified=await repo.verifyReplay('world-fork');assert.equal(verified.ok,true);assert.equal(verified.revision,follow.nextState.revision);
});

test('WORLD-11 all simple source openings and higher-realm source starts can depart legally',async()=>{
 const presets=listExtendedStarts(),simple=presets.filter(p=>p.areaOptions.length===0);assert.equal(simple.length,22);
 const selected=[...new Map([...simple,...presets.filter(p=>['The Verdict Tree','One Question, Prepared'].includes(p.name))].map(p=>[p.name,p])).values()];
 const coveredRealms=new Set();
 for(const preset of selected){
  const genesis=await initialState();let state=genesis;const events=[];
  const run=async(kind,payload={})=>{const result=await apply(state,cmd(state,kind,payload));assert.ok(result.ok,`${preset.name} / ${kind}: ${result.code}`);state=result.nextState;events.push(...result.events);};
  await run('CHARACTER_CREATE_V2',{version:2,storyStart:preset.name,displayName:'Legal source traveler',traits:requiredTraitsV2(preset.name),skills:['Qi Circulation','Meditation','Insight'],attributes,locationId:preset.locationId,areaId:preset.areaOptions[0]??null,realmId:preset.suggestedRealm});
  assert.equal(state.actors.pc_001.locationId,preset.locationId);if(!preset.areaOptions.length)assert.equal(Object.hasOwn(state.actors.pc_001,'areaId'),false);
  await run('WORLD_EXPEDITION_ENABLE');coveredRealms.add(state.worldExploration.realm);
  const entry=locations[preset.locationId].entryArea;if(entry!==null){const path=routeWithinLocation(preset.locationId,state.actors.pc_001.areaId,entry);assert.ok(path);for(const toArea of path.slice(1))await run('MOVE_AREA',{toArea});}
  const option=worldExplorationOptions(state).find(row=>row.ready);assert.ok(option,`${preset.name}: a legal departure must exist`);
  await run('WORLD_EXPEDITION_TRAVEL',{toLocation:option.toLocation});assert.notEqual(state.actors.pc_001.locationId,preset.locationId);assertState(state);assert.deepEqual(await replay(genesis,events),state);
 }
 assert.deepEqual([...coveredRealms].sort(),[...realms].sort());
});
