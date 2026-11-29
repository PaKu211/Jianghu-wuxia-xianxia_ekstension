import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {apply,assertState,replay} from '../src/core/kernel.js';
import {canonical,clone} from '../src/core/crypto.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {WORLD_EXPEDITION_LOCATIONS as L} from '../src/world/world-expedition-map.js';
import {planWorldExpedition} from '../src/world/world-exploration.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {CANONICAL_PROGRESSION_CATALOG as C} from '../src/world/canonical-progression-catalog.js';
import {INIT_EVENT,canonicalProgressionView} from '../src/world/canonical-progression.js';
import {BEAST_HEALING_PILL as P,beastHealingReady,verifiedBeastBond,npcResourceCount} from '../src/world/npc-resources.js';
import {roll} from '../src/core/rng.js';
import {parseGMJSON} from '../src/ai/gm-orchestrator.js';
const seed='0123456789abcdef0123456789abcdef';
const cmd=(s,kind,payload={},extra={})=>({commandId:`care_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,kind,payload,...extra});
async function deny(s,kind,payload={},code,extra={}){const before=canonical(s),r=await apply(s,cmd(s,kind,payload,extra));assert.equal(r.ok,false,kind);if(code)assert.equal(r.code,code);assert.equal(canonical(s),before);assert.deepEqual(r.events,[]);assert.equal(canonical(r.nextState),before);}
async function move(f,to){const p=f.s.actors.pc_001;if((p.areaId??null)===to)return;const route=routeWithinLocation(p.locationId,p.areaId,to);assert.ok(route?.length,`${p.locationId}/${p.areaId} -> ${to}`);for(const toArea of route.slice(1))await f.go('MOVE_AREA',{toArea});}
async function travel(f,to){const route=planWorldExpedition(f.s.actors.pc_001.locationId,to);assert.ok(route);for(const toLocation of route.path.slice(1)){await move(f,L[f.s.actors.pc_001.locationId].entryArea);await f.go('WORLD_EXPEDITION_TRAVEL',{toLocation});}}
const event=f=>f.s.eventProgression?.records.find(r=>r.eventId===INIT_EVENT);
const act=(f,kind,extra={})=>f.go('CANON_PROGRESSION_'+kind,{eventId:INIT_EVENT,...extra});
async function fresh(){const store=new MemoryStorage(),repo=new CampaignRepository(store);let s=(await repo.create({campaignId:'beast-care',seed})).state;const f={store,repo,get s(){return s},async go(kind,payload={},extra={}){const c=cmd(s,kind,payload,extra),r=await repo.dispatch(c);assert.ok(r.ok,`${kind}: ${r.code}`);s=r.nextState;return {c,r};}};const p=getCharacterStart('Beast Heart Rising');await f.go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Beast keeper',traits:p.requiredTraits,skills:[],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});assert.equal(f.s.sourceSystems.inventory[P],2);for(const k of ['WORLD_EXPEDITION_ENABLE','NPC_NETWORK_ENABLE','TRIGGER_QUESTS_EXPAND','TRIGGER_QUESTS_EXPEDITIONS','TRIGGER_QUESTS_FIELD_EVENTS','CANON_PROGRESSION_ENABLE','COMBAT_POWER_ENABLE','STUDIO_ENABLE','NPC_COMBAT_ENABLE','NPC_TACTICS_ENABLE','NPC_GROUP_ENABLE','NPC_PARTY_ENABLE','NPC_TRAINING_ENABLE','NPC_RESOURCES_ENABLE'])await f.go(k);for(const slot of Object.keys(f.s.sourceSystems.equipped))await f.go('SOURCE_UNEQUIP',{slot});await travel(f,C.site);return f;}
async function bond(f){await act(f,'ACCEPT');await move(f,C.outpost);for(let i=0;i<64;i++){if(localScheduledNPCs(f.s,{limit:32}).some(n=>n.name==='Yeou-Bi')){await f.go('MEET_NPC',{name:'Yeou-Bi'});break;}await f.go('WAIT',{ticks:1});}await act(f,'REQUEST_SCROLL');await act(f,'TRIAL_START');await move(f,C.rookery);for(let i=0;i<6&&event(f).phase==='active';i++){const v=canonicalProgressionView(f.s);if(v.remaining<12)break;await act(f,'WANDER');const encounter=canonicalProgressionView(f.s).encounter;if(encounter==='approach'){await act(f,'RESPOND',{choice:'bond'});return event(f).terminal.npcId;}if(encounter==='attack')await act(f,'RESPOND',{choice:'back-away'});}throw Error('No bond in fixture');}
async function custom(f,id,role='Wanderer'){await f.go('CREATOR_DEFINE_NPC',{npcId:id,name:id,role,description:'Explicit test fixture, not authored NPC'});await f.go('STUDIO_MEET',{npcId:id});return 'encnpc_c_'+id;}
async function verify(f){const r=await f.repo.read();assert.equal((await f.repo.verifyReplay()).stateHash,r.stateHash);for(const format of ['v1','v2']){const repo=new CampaignRepository(new MemoryStorage());await repo.importBundle(await f.repo.exportBundle('branch-main',{format}));assert.equal(canonical((await repo.read()).state),canonical(f.s));assert.equal((await repo.verifyReplay()).stateHash,r.stateHash);}}


export {fresh,bond,custom,verify,deny,move,travel,act,event,cmd};
