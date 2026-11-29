import {cleansingView,cleansingActive} from './cleansing.js';
import {alphaPleaView,alphaActive,CLEANSING_EVENT} from './alpha-plea.js';
import {corruptedDenView,denActive,ALPHA_EVENT} from './corrupted-den.js';
import {firstWaveView,waveActive,DEN_EVENT} from './first-wave.js';
/** Opt-in canonical quest/event progression. Source identity graph, not a script
 * interpreter. Prior field receipts remain authoritative. Generated trial hawks
 * are individual simulation actors, never replacements for authored characters. */
import {CANONICAL_PROGRESSION_CATALOG as C,CANONICAL_PROGRESSION_HASH} from './canonical-progression-catalog.js';
import {safeAdd,canonical} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {playerAction} from '../ai/reviewed-actions.js';
import {applyWorldStudio,previewWorldStudio,STUDIO_LIMIT} from '../creator/world-studio.js';
import {applyNpcCombat,previewNpcCombat} from './npc-combat.js';
import {PARTY_LIMIT} from './npc-roster.js';
import {NPC_VISITS_LIMIT,localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';
import {abilityMovementBlocked} from '../source-systems/ability-catalog.js';
export const INIT_EVENT='nq_beasthall_wander',RISING_EVENT='nq_bt_rising',WAVE_EVENT='nq_bt_firstwave';
export const PROGRESSION_KINDS=Object.freeze(['CANON_PROGRESSION_ENABLE','CANON_PROGRESSION_ACCEPT','CANON_PROGRESSION_DISMISS','CANON_PROGRESSION_WITHDRAW','CANON_PROGRESSION_ATTEST','CANON_PROGRESSION_RETRACT','CANON_PROGRESSION_REQUEST_SCROLL','CANON_PROGRESSION_TRIAL_START','CANON_PROGRESSION_WANDER','CANON_PROGRESSION_RESPOND']);
// Engine pacing adaptation: 72 abstract ticks, not a global hour/day conversion.
export const TRIAL_WINDOW=72, WANDER_TICKS=12, RESPONSE_TICKS=4, ENDURE_HP=6;
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{revision:number,tick:number}} Stamp */
/** @typedef {{kind:'CANON_PROGRESSION_ENABLE',payload:Record<string,never>}|{kind:'CANON_PROGRESSION_ACCEPT'|'CANON_PROGRESSION_DISMISS'|'CANON_PROGRESSION_WITHDRAW'|'CANON_PROGRESSION_RETRACT',payload:{eventId:string}}|{kind:'CANON_PROGRESSION_REQUEST_SCROLL'|'CANON_PROGRESSION_TRIAL_START'|'CANON_PROGRESSION_WANDER',payload:{eventId:'nq_beasthall_wander'}}|{kind:'CANON_PROGRESSION_RESPOND',payload:{eventId:'nq_beasthall_wander',choice:Response}}|{kind:'CANON_PROGRESSION_ATTEST',payload:{eventId:string,outcome:'beast-accepted'|'beast-rejected'|'held-and-proof'}}} CanonicalProgressionAction */
/** @typedef {'offered'|'accepted'|'prepared'|'active'|'dismissed'|'withdrawn'|'rejected'|'failed'|'completed'} Phase */
/** @typedef {'empty'|'approach'|'attack'} Encounter */
/** @typedef {'bond'|'decline'|'back-away'|'endure'} Response */
/** @typedef {{revision:number,tick:number,choice:Response,hpBefore:number,hpCost:number}} ResponseReceipt */
/** @typedef {{revision:number,tick:number,fromTick:number,draw:number,result:Encounter,npcId:string|null,response:ResponseReceipt|null}} Attempt */
/** @typedef {{start:Stamp,deadline:number,attempts:Attempt[]}} Trial */
/** @typedef {{revision:number,tick:number,reason:'dismissed'|'withdrawn'|'timeout'|'defeat'|'violence'|'kit'|'left-forest'|'bonded',npcId:string|null,scrollBefore:number}} Terminal */
/** @typedef {{eventId:string,offered:Stamp & {sourceRevision:number,sourceTick:number},phase:Phase,accepted:Stamp|null,briefing:(Stamp & {npc:string})|null,scrollIssued:(Stamp & {npc:string,quantity:1})|null,survey:Stamp|null,trial:Trial|null,terminal:Terminal|null,story:(Stamp & {outcome:string})|null}} EventRow */
/** @typedef {{version:1,catalogHash:string,enabled:Stamp,records:EventRow[]}} ProgressionLedger */
/** @typedef {Pick<State,'cleansing'|'alphaPlea'|'corruptedDen'|'firstWave'|'eventProgression'|'triggerQuests'|'questResolution'|'actors'|'logicalTick'|'revision'|'sourceSystems'|'worldStudio'|'npcCombat'|'gameMode'|'seed'|'npcMemory'|'worldExploration'>} ReadState */
const RISING_QUEST=C.events[1].questId;
const supportedEvents=new Set([INIT_EVENT,WAVE_EVENT]);
/** @returns {never} */function bad(){throw Error('CANON_PROGRESSION_STATE_INVALID');}
/** @param {ReadState} s @param {string} eventId */
const row=(s,eventId)=>s.eventProgression?.records.find(r=>r.eventId===eventId);
/** @param {ReadState} s */
const rising=s=>s.questResolution?.records.find(r=>r.questId===RISING_QUEST)?.fieldEvent;
/** @param {ReadState} s */
const sharedTrigger=s=>s.triggerQuests?.records.find(r=>r.questId===RISING_QUEST&&r.triggerId===C.events[0].triggerId)?.offered;
/** @param {ReadState} s @param {string} eventId */
function origin(s,eventId){return eventId===INIT_EVENT?sharedTrigger(s):eventId===WAVE_EVENT?rising(s):undefined;}
/** @param {ReadState} s */
const at=s=>({revision:safeAdd(s.revision,1),tick:s.logicalTick});
/** @param {ReadState} s @param {string} area */
const local=(s,area)=>s.actors.pc_001.locationId===C.site&&s.actors.pc_001.areaId===area;
/** @param {State} s */
function calm(s){const p=s.actors.pc_001;return p.alive&&p.hp*2>p.maxHp&&p.meridianIntegrity>=70&&!s.npcCombat?.active&&!s.sourceCombat?.bind&&!s.sourceStatuses?.burn&&!s.sourceStatuses?.frost&&!s.rpgProgression?.seclusion&&!abilityMovementBlocked(s,'pc_001');}
/** @param {State} s */
function kit(s){return !!s.sourceSystems&&Object.keys(s.sourceSystems.equipped).length===0&&(s.sourceSystems.inventory[C.scroll]??0)>0&&!s.sourceCombat?.ward&&!s.abilityEffects?.active?.ward&&!s.worldStudio?.combat?.ward&&!s.npcCombat?.tactics?.guard;}
/** @param {ReadState} s */
function rosterReady(s){return !!s.worldStudio&&!!s.npcCombat?.roster&&Object.keys(s.npcCombat.roster.members).length<PARTY_LIMIT;}
/** @param {Trial} t */const pending=t=>{const a=t.attempts.at(-1);return a&&a.result!=='empty'&&!a.response?a:null;};
/** Fixed independent animal behavior draw; input cannot be supplied by player or model.
 * @param {string} seed @param {number} start @param {number} index */
export function trialDraw(seed,start,index){let h=2166136261;for(const ch of `${seed}|beast-hall-trial-v1|${start}|${index}`)h=Math.imul(h^ch.charCodeAt(0),16777619);h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;return (h>>>0)%8;}
/** @param {number} draw @returns {Encounter} */
const behavior=draw=>draw<2?'attack':draw<5?'approach':'empty';
/** @param {number} index */const slug=index=>'beast-hall-trial-hawk-'+index;
/** @param {number} index */const npcId=index=>'encnpc_c_'+slug(index);
/** @param {number} index */const definition=index=>({npcId:slug(index),name:`Frost-qi hawk (trial ${index})`,role:'Spirit Beast',description:'A locally generated frost-qi hawk of the Canopy Rookery. Not an authored named NPC.'});
/** @param {Command} c @param {string} kind @param {Record<string,unknown>} payload */
const internal=(c,kind,payload)=>({...c,kind,payload});
/** @param {ReadState} s @param {number} index */
function untouched(s,index){const n=s.worldStudio?.npcs[slug(index)],p=s.npcCombat?.roster?.profiles[npcId(index)];return !!n&&!!p&&canonical(n.definition)===canonical(definition(index))&&n.createdRevision===n.editedRevision&&n.meetings===0&&n.locationId===C.site&&n.areaId===C.rookery&&p.revision===n.createdRevision&&p.realmId==='Qi Condensation'&&p.abilities.length===0&&!s.npcCombat?.bindings[npcId(index)]&&!s.actors[npcId(index)];}
/** @param {ReadState} s @param {Stamp|null} stamp @param {Stamp} prev @param {number} [minTicks] */
function validStamp(s,stamp,prev,minTicks=0){return !!stamp&&exact(stamp,['revision','tick'])&&int(stamp.revision,prev.revision+1,s.revision)&&int(stamp.tick,prev.tick+minTicks,s.logicalTick);}
/** @param {ReadState} s @param {string} id @param {string} outcome */
function validStory(s,id,outcome){return id===INIT_EVENT?['beast-accepted','beast-rejected'].includes(outcome):id===WAVE_EVENT&&outcome==='held-and-proof';}
/** @param {ReadState} s */
export function assertCanonicalProgression(s){
 const l=s.eventProgression;if(l===undefined)return;
 if(!s.triggerQuests?.fieldEvents||!exact(l,['version','catalogHash','enabled','records'])||l.version!==1||l.catalogHash!==CANONICAL_PROGRESSION_HASH||!validStamp(s,l.enabled,s.triggerQuests.fieldEvents)||!Array.isArray(l.records)||l.records.length>2)bad();
 const seen=new Set();let last=l.enabled.revision;
 for(const r of l.records){
  if(!exact(r,['eventId','offered','phase','accepted','briefing','scrollIssued','survey','trial','terminal','story'])||!supportedEvents.has(r.eventId)||seen.has(r.eventId))bad();seen.add(r.eventId);
  const source=origin(s,r.eventId),o=r.offered;
  if(!source||!exact(o,['revision','tick','sourceRevision','sourceTick'])||o.sourceRevision!==source.revision||o.sourceTick!==source.tick||!int(o.revision,l.enabled.revision+1,s.revision)||o.revision<last||o.revision<source.revision||(r.eventId===WAVE_EVENT&&o.revision===source.revision)||!int(o.tick,Math.max(l.enabled.tick+1,source.tick),s.logicalTick))bad();last=o.revision;
  if(!['offered','accepted','prepared','active','dismissed','withdrawn','rejected','failed','completed'].includes(r.phase))bad();
  if(r.phase==='offered'||r.phase==='dismissed'){if(r.accepted!==null||r.briefing!==null||r.scrollIssued!==null||r.survey!==null||r.trial!==null||r.story!==null)bad();}
  else if(!validStamp(s,r.accepted,o))bad();
  let prev=r.accepted??o;
  if(r.briefing){const b=r.briefing,n=s.npcMemory?.contacts[b.npc];if(!r.accepted||!exact(b,['revision','tick','npc'])||!C.contacts.includes(b.npc)||!validStamp(s,{revision:b.revision,tick:b.tick},prev,1)||!n||n.firstSeenTick>b.tick||n.lastSeenTick<b.tick)bad();prev=b;}
  if(r.scrollIssued){const i=r.scrollIssued;if(r.eventId!==INIT_EVENT||!r.briefing||!exact(i,['revision','tick','npc','quantity'])||i.npc!==r.briefing.npc||i.quantity!==1||!validStamp(s,{revision:i.revision,tick:i.tick},prev,1)||npcPositionAt(i.npc,i.tick-1,{seed:s.seed})?.locationId!==C.site||npcPositionAt(i.npc,i.tick-1,{seed:s.seed})?.areaId!==C.outpost)bad();prev=i;}
  if(r.survey){const v=s.worldExploration?.surveys[JSON.stringify([C.site,C.outpost])];if(r.eventId!==WAVE_EVENT||!r.briefing||!validStamp(s,r.survey,prev,1)||!v||v.lastRevision<r.survey.revision||v.lastTick<r.survey.tick)bad();prev=r.survey;}
  if(r.phase==='prepared'&&(r.eventId!==WAVE_EVENT||!r.survey))bad();
  if(r.eventId===WAVE_EVENT&&(r.trial!==null||['active','rejected','failed','completed'].includes(r.phase)))bad();
  if(r.phase==='accepted'&&r.survey)bad();
  if(r.story){if(!r.accepted||['offered','dismissed','active','completed'].includes(r.phase)||!exact(r.story,['revision','tick','outcome'])||!validStamp(s,{revision:r.story.revision,tick:r.story.tick},r.accepted)||!validStory(s,r.eventId,r.story.outcome))bad();}
  if(r.trial){const t=r.trial;if(r.eventId!==INIT_EVENT||!r.briefing||!exact(t,['start','deadline','attempts'])||!validStamp(s,t.start,prev)||!int(t.deadline,t.start.tick+TRIAL_WINDOW,t.start.tick+TRIAL_WINDOW)||!Array.isArray(t.attempts)||t.attempts.length>Math.floor(TRIAL_WINDOW/WANDER_TICKS))bad();
   prev=t.start;let bonded=false;
   for(const [i,a] of t.attempts.entries()){
    if(!exact(a,['revision','tick','fromTick','draw','result','npcId','response'])||!validStamp(s,{revision:a.revision,tick:a.tick},prev,WANDER_TICKS)||!int(a.fromTick,prev.tick,t.deadline-WANDER_TICKS)||a.tick!==a.fromTick+WANDER_TICKS||a.draw!==trialDraw(s.seed,t.start.revision,i+1)||a.result!==behavior(a.draw)||a.npcId!==(a.result==='empty'?null:npcId(i+1)))bad();
    if(a.npcId){const n=s.worldStudio?.npcs[slug(i+1)],p=s.npcCombat?.roster?.profiles[a.npcId];if(!n||!p||n.createdRevision!==a.revision||n.createdTick!==a.tick||p.revision<a.revision)bad();}
    prev=a;
    if(a.response){const b=a.response,allowed=a.result==='attack'?['back-away','endure']:a.result==='approach'?['bond','decline']:[];const cost=b.choice==='endure'?Math.min(ENDURE_HP,b.hpBefore):0;
     if(!exact(b,['revision','tick','choice','hpBefore','hpCost'])||!allowed.includes(b.choice)||!validStamp(s,{revision:b.revision,tick:b.tick},prev,b.choice==='bond'?1:RESPONSE_TICKS)||b.tick>t.deadline||!int(b.hpBefore,1)||b.hpCost!==cost)bad();prev=b;
     if(b.choice==='bond'){if(i!==t.attempts.length-1||r.phase!=='completed'||!s.actors[a.npcId??'']||!s.npcCombat?.bindings[a.npcId??''])bad();bonded=true;}
    }else if(a.result!=='empty'&&i!==t.attempts.length-1)bad();
   }
   if((r.phase==='completed')!==bonded||!['active','withdrawn','rejected','failed','completed'].includes(r.phase))bad();
   if(r.phase==='active'&&s.logicalTick>=t.deadline)bad();
  }else if(['active','rejected','failed','completed'].includes(r.phase))bad();
  const terminal=['dismissed','withdrawn','rejected','failed','completed'].includes(r.phase);
  if(terminal!==!!r.terminal)bad();
  if(r.terminal){const e=r.terminal;if(!exact(e,['revision','tick','reason','npcId','scrollBefore'])||!int(e.revision,prev.revision,s.revision)||!int(e.tick,prev.tick,s.logicalTick)||(e.revision===prev.revision&&e.tick!==prev.tick))bad();
   if(r.phase==='completed'){const a=r.trial?.attempts.at(-1);if(e.reason!=='bonded'||!a?.response||a.response.choice!=='bond'||e.revision!==a.response.revision||e.tick!==a.response.tick||e.npcId!==a.npcId||!int(e.scrollBefore,1))bad();}
   else if(e.npcId!==null||e.scrollBefore!==0||!(r.phase==='dismissed'?e.reason==='dismissed':r.phase==='withdrawn'?['withdrawn','left-forest'].includes(e.reason):r.phase==='rejected'?e.reason==='timeout'&&!!r.trial&&e.tick>=r.trial.deadline:r.phase==='failed'&&['defeat','violence','kit'].includes(e.reason)))bad();
   if(!r.trial&&e.revision<=prev.revision)bad();
  }
 }
}
/** One explicit Hall-issued trial kit scroll; not a quest reward or repeated shop grant.
 * @param {{eventProgression?:ProgressionLedger}} s @param {Record<string,number>} expected */
export function addTrialScroll(s,expected){const i=s.eventProgression?.records?.find(r=>r.eventId===INIT_EVENT)?.scrollIssued;if(i){if(i.quantity!==1)bad();expected[C.scroll]=safeAdd(expected[C.scroll]??0,1);}}
/** Inventory provenance: a successful, explicitly accepted bond consumes one
 * real scroll. No story claim or encounter changes inventory.
 * @param {{eventProgression?:ProgressionLedger}} s @param {Record<string,number>} expected */
export function subtractTrialScroll(s,expected){if(s.eventProgression?.records?.some(r=>r.eventId===INIT_EVENT&&r.phase==='completed')){if(!int(expected[C.scroll],1))bad();if(--expected[C.scroll]===0)delete expected[C.scroll];}}
/** @param {State} s @param {Command} c */
export function previewCanonicalProgression(s,c){
 if(c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!PROGRESSION_KINDS.includes(c.kind))throw Error('CANON_PROGRESSION_PLAYER_REQUIRED');
 const l=s.eventProgression,p=c.payload;
 if(c.kind==='CANON_PROGRESSION_ENABLE'){if(l||!s.triggerQuests?.fieldEvents||!exact(p,[]))throw Error('CANON_PROGRESSION_ENABLE_INVALID');return;}
 if(!l)throw Error('CANON_PROGRESSION_NOT_ENABLED');
 const fields=c.kind==='CANON_PROGRESSION_ATTEST'?['eventId','outcome']:c.kind==='CANON_PROGRESSION_RESPOND'?['eventId','choice']:['eventId'];
 if(!exact(p,fields)||typeof p.eventId!=='string'||!supportedEvents.has(p.eventId))throw Error('CANON_PROGRESSION_PAYLOAD_INVALID');
 const r=row(s,p.eventId);if(!r)throw Error('CANON_PROGRESSION_NOT_OFFERED');
 // The new policy owns its execution and terminal records; the old preparation is historical.
 if(p.eventId===WAVE_EVENT&&s.firstWave?.run&&(c.kind==='CANON_PROGRESSION_WITHDRAW'||(c.kind==='CANON_PROGRESSION_ATTEST'&&(waveActive(s)||s.firstWave.run.terminal?.phase==='completed'))))throw Error('FIRST_WAVE_POLICY_OWNS_OUTCOME');
 if(c.kind==='CANON_PROGRESSION_TRIAL_START'&&cleansingActive(s))throw Error('CLEANSING_SCENE_BUSY');
 if(c.kind==='CANON_PROGRESSION_TRIAL_START'&&(waveActive(s)||denActive(s)||alphaActive(s)))throw Error('FIRST_WAVE_SCENE_BUSY');
 if(c.kind==='CANON_PROGRESSION_ACCEPT'||c.kind==='CANON_PROGRESSION_DISMISS'){if(r.phase!=='offered')throw Error('CANON_PROGRESSION_NOT_OFFERED');if(c.kind==='CANON_PROGRESSION_ACCEPT'&&!calm(s))throw Error('CANON_PROGRESSION_SCENE_BUSY');return;}
 if(c.kind==='CANON_PROGRESSION_WITHDRAW'){if(!['accepted','prepared','active'].includes(r.phase))throw Error('CANON_PROGRESSION_NOT_ACTIVE');return;}
 if(c.kind==='CANON_PROGRESSION_ATTEST'){if(!r.accepted||['active','completed'].includes(r.phase)||r.story||typeof p.outcome!=='string'||!validStory(s,r.eventId,p.outcome))throw Error('CANON_PROGRESSION_STORY_INVALID');return;}
 if(c.kind==='CANON_PROGRESSION_RETRACT'){if(!r.story)throw Error('CANON_PROGRESSION_STORY_INVALID');return;}
 if(r.eventId!==INIT_EVENT||r.story)throw Error('CANON_PROGRESSION_TRIAL_REQUIRED');
 if(c.kind==='CANON_PROGRESSION_REQUEST_SCROLL'){
  if(r.phase!=='accepted'||!r.briefing||r.scrollIssued||!local(s,C.outpost)||!calm(s)||!s.sourceSystems||(s.sourceSystems.inventory[C.scroll]??0)!==0||!localScheduledNPCs(s,{limit:32}).some(n=>n.name===r.briefing?.npc))throw Error('CANON_PROGRESSION_SCROLL_UNAVAILABLE');
  safeAdd(s.logicalTick,1);return;
 }
 if(c.kind==='CANON_PROGRESSION_TRIAL_START'){
  if(r.phase!=='accepted'||!r.briefing||!local(s,C.outpost)||!calm(s)||!kit(s)||!rosterReady(s))throw Error('CANON_PROGRESSION_TRIAL_PREPARATION');
  safeAdd(s.logicalTick,TRIAL_WINDOW);return;
 }
 const t=r.trial;if(r.phase!=='active'||!t||!local(s,C.rookery)||!kit(s)||!s.actors.pc_001.alive||s.npcCombat?.active||abilityMovementBlocked(s,'pc_001'))throw Error('CANON_PROGRESSION_TRIAL_REQUIRED');
 if(c.kind==='CANON_PROGRESSION_WANDER'){
  if(pending(t)||safeAdd(s.logicalTick,WANDER_TICKS)>t.deadline)throw Error('CANON_PROGRESSION_TRIAL_WAIT_OR_RESPOND');
  const i=t.attempts.length+1,kind=behavior(trialDraw(s.seed,t.start.revision,i));
  if(kind!=='empty'){
   if(!s.worldStudio||!s.npcCombat?.roster||Object.keys(s.worldStudio.npcs).length>=STUDIO_LIMIT||Object.hasOwn(s.worldStudio.npcs,slug(i))||Object.hasOwn(s.npcCombat.roster.profiles,npcId(i))||Object.hasOwn(s.actors,npcId(i)))throw Error('CANON_PROGRESSION_ACTOR_CONFLICT');
   previewWorldStudio(s,internal(c,'CREATOR_DEFINE_NPC',definition(i)));
  }return;
 }
 const a=pending(t),choice=p.choice;if(!a||typeof choice!=='string'||!(a.result==='attack'?['back-away','endure']:['bond','decline']).includes(choice))throw Error('CANON_PROGRESSION_RESPONSE_INVALID');
 const dt=choice==='bond'?1:RESPONSE_TICKS;if(safeAdd(s.logicalTick,dt)>t.deadline)throw Error('CANON_PROGRESSION_DEADLINE');
 if(choice==='bond'&&(!rosterReady(s)||!untouched(s,t.attempts.length)))throw Error('CANON_PROGRESSION_BOND_UNAVAILABLE');
}
/** @param {State} s @param {EventRow} r @param {Phase} phase @param {Terminal['reason']} reason @param {string|null} [id] @param {number} [scrollBefore] */
function close(s,r,phase,reason,id=null,scrollBefore=0){r.phase=phase;r.terminal={...at(s),reason,npcId:id,scrollBefore};}
/** @param {State} s @param {Command} c */
export function applyCanonicalProgression(s,c){
 previewCanonicalProgression(s,c);const p=c.payload;
 if(c.kind==='CANON_PROGRESSION_ENABLE'){s.eventProgression={version:1,catalogHash:CANONICAL_PROGRESSION_HASH,enabled:at(s),records:[]};return 'Enabled canonical event progression; no quest, companion or reward automatically granted.';}
 const r=/** @type {EventRow} */(row(s,String(p.eventId)));
 if(c.kind==='CANON_PROGRESSION_ACCEPT'){r.phase='accepted';r.accepted=at(s);return 'Accepted optional event preparation: '+r.eventId;}
 if(c.kind==='CANON_PROGRESSION_DISMISS'){close(s,r,'dismissed','dismissed');return 'Dismissed event offer; no completion.';}
 if(c.kind==='CANON_PROGRESSION_WITHDRAW'){close(s,r,'withdrawn','withdrawn');return 'Withdrew from optional event; no completion.';}
 if(c.kind==='CANON_PROGRESSION_ATTEST'){r.story={...at(s),outcome:String(p.outcome)};return 'Recorded player story outcome only; no canonical mechanical event completion, companion or next-event unlock.';}
 if(c.kind==='CANON_PROGRESSION_RETRACT'){r.story=null;return 'Retracted story-only outcome; mechanical history unchanged.';}
 if(c.kind==='CANON_PROGRESSION_REQUEST_SCROLL'){const source=/** @type {NonNullable<State['sourceSystems']>} */(s.sourceSystems);s.logicalTick=safeAdd(s.logicalTick,1);source.inventory[C.scroll]=1;r.scrollIssued={...at(s),npc:/** @type {NonNullable<EventRow['briefing']>} */(r.briefing).npc,quantity:1};return 'Accepted one trial Contract Scroll from the Hall contact. One-time preparation item, not a completion reward.';}
 if(c.kind==='CANON_PROGRESSION_TRIAL_START'){r.phase='active';r.trial={start:at(s),deadline:safeAdd(s.logicalTick,TRIAL_WINDOW),attempts:[]};return 'The Forest Chooses: trial started voluntarily. Keep equipment and Qi techniques set aside; carry the scroll, enter Canopy Rookery and wait for a beast to choose. 72 abstract ticks.';}
 const t=/** @type {Trial} */(r.trial),pc=s.actors.pc_001;
 if(c.kind==='CANON_PROGRESSION_WANDER'){
  const i=t.attempts.length+1,draw=trialDraw(s.seed,t.start.revision,i),result=behavior(draw),fromTick=s.logicalTick;
  s.logicalTick=safeAdd(fromTick,WANDER_TICKS);
  if(result!=='empty'){
   applyWorldStudio(s,internal(c,'CREATOR_DEFINE_NPC',definition(i)));
   applyNpcCombat(s,internal(c,'CREATOR_NPC_PROFILE',{npcId:npcId(i),realmId:'Qi Condensation',abilities:[]}),null);
  }
  t.attempts.push({...at(s),fromTick,draw,result,npcId:result==='empty'?null:npcId(i),response:null});
  return result==='empty'?'Wandered quietly; no spirit beast approached.':result==='attack'?'A generated frost-qi hawk dives toward you defensively. Back away or endure; fighting forfeits the trial.':'A generated frost-qi hawk approaches voluntarily. Accept the bond or decline; no automatic companion.';
 }
 const a=/** @type {Attempt} */(pending(t)),choice=/** @type {Response} */(p.choice),hpBefore=pc.hp;
 const hpCost=choice==='endure'?Math.min(ENDURE_HP,hpBefore):0;
 if(choice==='bond'){
  const i=t.attempts.length;
  applyWorldStudio(s,internal(c,'STUDIO_MEET',{npcId:slug(i)}));
  const join=internal(c,'NPC_PARTY_RECRUIT',{npcId:npcId(i)});previewNpcCombat(s,join);applyNpcCombat(s,join,null);
  const inv=/** @type {NonNullable<State['sourceSystems']>} */(s.sourceSystems).inventory,before=inv[C.scroll];if(--inv[C.scroll]===0)delete inv[C.scroll];
  a.response={...at(s),choice,hpBefore,hpCost};close(s,r,'completed','bonded',npcId(i),before);
  return 'The hawk voluntarily accepted; player consent recorded. One Contract Scroll consumed, actual persistent party companion joined. Initiation event completed; no automatic faction rank or tide outcome.';
 }
 s.logicalTick=safeAdd(s.logicalTick,RESPONSE_TICKS);pc.hp-=hpCost;pc.alive=pc.hp>0;a.response={...at(s),choice,hpBefore,hpCost};
 if(!pc.alive)close(s,r,'failed','defeat');
 return choice==='endure'?`Endured the attack without striking; ${hpCost} HP lost.`:choice==='back-away'?'Backed away without harming the beast.':'Declined the voluntary approach; no bond formed.';
}
const forbidden=new Set(['ATTACK','COMBAT_EQUIPPED_ATTACK','COMBAT_CAST','ABILITY_EXECUTE','STUDIO_CAST','STUDIO_CAST_TARGET','NPC_COMBAT_BEGIN','NPC_GROUP_BEGIN','NPC_COMBAT_STRIKE','SOURCE_ACTIVATE_ABILITY','SOURCE_EQUIP','SOURCE_CONSUME_ITEM','USE_ITEM','MEDITATE','CULTIVATION_BEGIN','CULTIVATION_ADVANCE','HIGHER_CULTIVATION_ADVANCE','RPG_AWAKEN','SECLUSION_ENTER','SECLUSION_ADVANCE','RESOURCE_CONSUME_STONE','QUEST_FRONTIER_BEGIN','BREAKTHROUGH','SPAR_TRAINING','NPC_PARTY_RECRUIT']);
/** @param {State} before @param {State} s @param {Command} c */
export function advanceCanonicalProgression(before,s,c){
 const l=s.eventProgression;if(!before.eventProgression||!l)return '';
 const notes=[],p=s.actors.pc_001,stamp=at(s),r=row(s,INIT_EVENT),old=row(before,INIT_EVENT);
 if(r?.phase==='active'&&r.trial){
  if(!p.alive){close(s,r,'failed','defeat');notes.push('Initiation failed: incapacitated.');}
  else if(p.locationId!==C.site){close(s,r,'withdrawn','left-forest');notes.push('Left the forest; initiation withdrawn.');}
  else if(old?.phase==='active'&&forbidden.has(c.kind)){close(s,r,'failed','violence');notes.push('Initiation forfeited: weapon, technique, combat or non-trial recruitment used.');}
  else if(!kit(s)){close(s,r,'failed','kit');notes.push('Initiation forfeited: required unarmed kit no longer present.');}
  else if(s.logicalTick>=r.trial.deadline){close(s,r,'rejected','timeout');notes.push('The trial window expired without an accepted bond; no successful quest completion.');}
  else {const a=pending(r.trial);if(a&&p.areaId!==C.rookery){/* Normal movement is not a scripted response receipt. */close(s,r,'withdrawn','withdrawn');notes.push('Left the unresolved beast encounter; trial withdrawn.');}}
 }
 // Record evidence only from real time-advancing player actions, not edits or proposals.
 if(c.actorId!=='pc_001'||!playerAction(c)||c.kind.startsWith('CREATOR_')||c.kind==='ADMIN_GRANT'||PROGRESSION_KINDS.includes(c.kind)||s.logicalTick<=before.logicalTick)return notes.length?'; '+notes.join(' '):'';
 for(const a of l.records){if(a.phase!=='accepted')continue;
  if(!a.briefing&&c.kind==='MEET_NPC'&&typeof c.payload.name==='string'&&C.contacts.includes(c.payload.name)&&local(before,C.outpost)&&local(s,C.outpost)){
   const n=c.payload.name,prev=before.npcMemory?.contacts[n],next=s.npcMemory?.contacts[n];if(next&&next.lastSeenTick===s.logicalTick&&next.visits===Math.min(NPC_VISITS_LIMIT,(prev?.visits??0)+1)){a.briefing={...stamp,npc:n};notes.push('Beast Hall contact recorded for '+a.eventId+'; no automatic event resolution.');}
  }else if(a.eventId===WAVE_EVENT&&a.briefing&&!a.survey&&c.kind==='WORLD_EXPEDITION_SURVEY'&&local(s,C.outpost)){
   const key=JSON.stringify([C.site,C.outpost]),v=s.worldExploration?.surveys[key],prev=before.worldExploration?.surveys[key];if(v&&v.count===(prev?.count??0)+1&&v.lastRevision===stamp.revision&&v.lastTick===stamp.tick){a.survey=stamp;a.phase='prepared';notes.push('First Wave preparation recorded; actual defense and proof still required.');}
  }
 }
 if(!s.triggerQuests?.paused&&s.gameMode?.name!=='☕ Lotus Hearth'&&calm(s)){
  for(const id of [INIT_EVENT,WAVE_EVENT]){
   const source=origin(s,id);if(!source||row(s,id)||id===INIT_EVENT&&p.locationId!==C.site||id===WAVE_EVENT&&source.revision>=stamp.revision)continue;
   l.records.push({eventId:id,offered:{...stamp,sourceRevision:source.revision,sourceTick:source.tick},phase:'offered',accepted:null,briefing:null,scrollIssued:null,survey:null,trial:null,terminal:null,story:null});
   notes.push(id===INIT_EVENT?'Optional Beast Hall initiation offer linked to the original shared trigger (not a second trigger firing).':'Verified Beast Tide opening unlocked the optional First Wave offer.');
  }
 }
 return notes.length?'; '+notes.join(' '):'';
}
/** Player-facing projection. Locked nodes do not expose hidden future beats.
 * @param {ReadState} s */
export function canonicalProgressionView(s){
 if(!s.eventProgression)return null;
 const fw=firstWaveView(s),dv=corruptedDenView(s),av=s.alphaPlea?alphaPleaView(s):null,cl=cleansingView(s);
 const rows=C.events.map(d=>{const r=row(s,d.eventId),opening=d.eventId===RISING_EVENT?rising(s):null;
  const wave=d.eventId===WAVE_EVENT&&s.firstWave?.run?fw:null,den=d.eventId===DEN_EVENT?s.firstWave?.denOffer:null,alpha=d.eventId===ALPHA_EVENT?s.corruptedDen?.alphaOffer:null,cleansing=d.eventId===CLEANSING_EVENT?s.alphaPlea?.cleansingOffer:null;
  const completed=!!opening||r?.phase==='completed'||wave?.phase==='completed'||!!(den&&dv?.completed)||!!(alpha&&av?.completed)||!!(cleansing&&cl?.completed);
  const phase=completed?'completed':wave?(wave.phase==='failed'||wave.phase==='withdrawn'?wave.phase:'active'):den?(dv?.phase??'unlocked'):alpha?(av?.phase??'unlocked'):cleansing?(cl?.phase??'unlocked'):r?.phase??'locked';
  return {eventId:d.eventId,questId:d.questId,phase,mechanicallyCompleted:completed,storyOnly:!!r?.story||!!(alpha&&av?.storyOnly),briefing:!!r?.briefing,sourceRevision:r?.offered.sourceRevision??opening?.revision??den?.sourceRevision??alpha?.sourceRevision??cleansing?.sourceRevision??null,objectiveCount:d.objectives.length,prepared:!!r?.survey};});
 const init=row(s,INIT_EVENT),t=init?.trial,a=t?pending(t):null;
 return {rows:rows.filter(r=>r.phase!=='locked'),lockedCount:rows.filter(r=>r.phase==='locked').length,localOutpost:local(s,C.outpost),localRookery:local(s,C.rookery),remaining:t&&init?.phase==='active'?Math.max(0,t.deadline-s.logicalTick):null,encounter:a?.result??null,bondedNpcId:init?.terminal?.reason==='bonded'?init.terminal.npcId:null,trialActive:init?.phase==='active',scrollCount:s.sourceSystems?.inventory[C.scroll]??0,scrollIssued:!!init?.scrollIssued,rosterReady:rosterReady(s),...(fw?{firstWave:fw}:{}),...(s.corruptedDen&&dv?{corruptedDen:dv}:{}),...(av?{alphaPlea:av}:{}),...(cl?{cleansing:cl}:{})};
}
