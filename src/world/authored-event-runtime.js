/** Optional public authored openings and delayed bounded-route news. No source script execution,
 * forced story, quest completion, loot, hidden lore, NPC knowledge or remote mutation. */
import {AUTHORED_EVENT_CATALOG,AUTHORED_EVENT_CATALOG_HASH,AUTHORED_CLOCK_NOTCHES} from './authored-event-catalog.js';
import {AREA_RULES_SHA256,AREA_PATHS} from './area-rules.js';
import {WORLD_EXPEDITION_LOCATIONS} from './world-expedition-map.js';
import {WORLD_EXPEDITION_LINKS,WORLD_EXPEDITION_NETWORK_HASH} from './world-expedition-network.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {safeAdd} from '../core/crypto.js';
import {matchesTriggerConditions,triggerFrame} from './trigger-conditions.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';
import {playerAction} from '../ai/reviewed-actions.js';
export const AUTHORED_EVENT_KINDS=Object.freeze(['AUTHORED_EVENTS_ENABLE','AUTHORED_EVENTS_PAUSE','AUTHORED_EVENT_OBSERVE','AUTHORED_EVENT_DISMISS','AUTHORED_EVENT_READ_NEWS','AUTHORED_INVESTIGATION_ENABLE','AUTHORED_EVENT_CHECK_SOURCE','AUTHORED_EVENT_INQUIRE','AUTHORED_KNOWLEDGE_ENABLE','AUTHORED_KNOWLEDGE_NOTE','AUTHORED_KNOWLEDGE_DELETE']);
/** @typedef {typeof AUTHORED_EVENT_CATALOG[number]} Definition */
/** @typedef {{location:string,via:string,arrivedTick:number,revision:number,tick:number}} NewsReceipt */
/** @typedef {{id:string,startedRevision:number,startedTick:number,status:'open'|'observed'|'dismissed'|'expired',closedRevision:number|null,closedTick:number|null,news:NewsReceipt[]}} Opening */
/** @typedef {{version:1,catalogHash:string,networkHash:string,enabledRevision:number,enabledTick:number,paused:boolean,notch:number,openings:Opening[],investigation?:Investigation}} AuthoredEventLedger */
/** @typedef {{eventId:string,name:string,revision:number,tick:number}} Attendance */
/** @typedef {{eventId:string,reportRevision:number,revision:number,tick:number}} SourceCheck */
/** @typedef {{eventId:string,name:string,attendanceRevision:number,revision:number,tick:number,area:string}} Inquiry */
/** @typedef {'unresolved'|'seems-consistent'|'apparent-conflict'} KnowledgeAssessment */
/** @typedef {{eventId:string,first:string,second:string,assessment:KnowledgeAssessment,note:string,revision:number,tick:number}} KnowledgeNote */
/** @typedef {{enabledRevision:number,enabledTick:number,notes:KnowledgeNote[]}} KnowledgeLedger */
/** @typedef {{enabledRevision:number,enabledTick:number,attendance:Attendance[],checks:SourceCheck[],inquiries:Inquiry[],knowledge?:KnowledgeLedger}} Investigation */
/** @typedef {import('./dynamic-opportunities.js').OpportunityState & {authoredEventRuntime?:AuthoredEventLedger,rpgProgression?:{seclusion?:unknown}}} RuntimeState */
/** @typedef {import('../source-systems/gameplay-contracts.js').ActionCommand} Command */
/** @type {Map<string,Definition>} */const definitions=new Map(AUTHORED_EVENT_CATALOG.map(d=>[d.id,d]));
/** @typedef {{delay:number,via:string,hops:1|2}} NewsRoute */
export const AUTHORED_NEWS_MAX_HOPS=2;
/** @type {Map<string,Map<string,NewsRoute>>} */const routes=new Map();
/** @type {Record<string,Record<string,string[]>>} */const areaPaths=AREA_PATHS;
/** @param {string} location */
function neighbors(location){return WORLD_EXPEDITION_LINKS.flatMap(e=>{const to=e.from===location?e.to:e.to===location?e.from:null;return to&&WORLD_EXPEDITION_LOCATIONS[to]?.realm===WORLD_EXPEDITION_LOCATIONS[location]?.realm?[{to,ticks:e.ticks}]:[];});}
for(const d of AUTHORED_EVENT_CATALOG){
 if(!Object.hasOwn(WORLD_EXPEDITION_LOCATIONS,d.location)||!Object.hasOwn(areaPaths[d.location]??{},d.area))throw Error('AUTHORED_EVENT_LOCATION_DRIFT');
 /** @type {Map<string,NewsRoute>} */const relays=new Map();
 // Bounded route search, with deterministic cheapest-path tie breaking. The graph is
 // existing engine transit policy, not a claim of authored roads or a real NPC courier.
 /** @param {string} to @param {NewsRoute} row */
 const add=(to,row)=>{if(to===d.location)return;const old=relays.get(to);if(!old||row.delay<old.delay||row.delay===old.delay&&(row.hops<old.hops||row.hops===old.hops&&row.via<old.via))relays.set(to,row);};
 for(const edge of neighbors(d.location)){
  add(edge.to,{delay:edge.ticks,via:d.location,hops:1});
  for(const next of neighbors(edge.to))add(next.to,{delay:edge.ticks+next.ticks,via:edge.to,hops:2});
 }
 routes.set(d.id,relays);
}
/** Testable public route policy, not a list of delivered or discovered news.
 * @param {string} id @param {string} location */
export function authoredNewsRoute(id,location){const row=routes.get(id)?.get(location);return row?{...row}:null;}
/** @param {number} tick */
export const clockNotch=tick=>AUTHORED_CLOCK_NOTCHES.filter(n=>tick>=n.tick).length;
/** @param {RuntimeState} s */
function calm(s){const p=s.actors.pc_001;return !!p?.alive&&p.hp*2>p.maxHp&&(!p.maxQi||p.qi*4>p.maxQi)&&p.meridianIntegrity>=70&&!s.npcCombat?.active&&!s.sourceCombat?.bind&&!s.sourceStatuses?.burn&&!s.sourceStatuses?.frost&&!s.abilityEffects?.active?.bind;}
/** @param {Definition} d @param {Opening} r @param {number} tick */
const live=(d,r,tick)=>tick-r.startedTick<d.duration;
/** @param {Opening} r @param {string} loc @param {number} tick */
function delivered(r,loc,tick){const route=routes.get(r.id)?.get(loc);return !!route&&tick-r.startedTick>=route.delay;}
/** @param {RuntimeState} s */
export function assertAuthoredEventRuntime(s){
 const x=s.authoredEventRuntime;if(x===undefined)return;
 const bad=()=>{throw Error('AUTHORED_EVENT_STATE_INVALID');};
 if(s.worldMapHash!==AREA_RULES_SHA256||!exact(x,['version','catalogHash','networkHash','enabledRevision','enabledTick','paused','notch','openings',...(Object.hasOwn(x,'investigation')?['investigation']:[])])||x.version!==1||x.catalogHash!==AUTHORED_EVENT_CATALOG_HASH||x.networkHash!==WORLD_EXPEDITION_NETWORK_HASH||!int(x.enabledRevision,1,s.revision)||!int(x.enabledTick,0,s.logicalTick)||typeof x.paused!=='boolean'||x.notch!==clockNotch(s.logicalTick)||!Array.isArray(x.openings)||x.openings.length>definitions.size)bad();
 const ids=new Set();let previous=x.enabledRevision,prevTick=x.enabledTick;
 for(const r of x.openings){
  if(!exact(r,['id','startedRevision','startedTick','status','closedRevision','closedTick','news'])||!int(r.startedRevision,previous+1,s.revision)||!int(r.startedTick,prevTick+1,s.logicalTick)||!['open','observed','dismissed','expired'].includes(r.status)||ids.has(r.id))bad();
  const d=definitions.get(r.id);if(!d||r.startedTick<d.first||r.startedTick<=x.enabledTick)throw Error('AUTHORED_EVENT_STATE_INVALID');
  if(r.status==='open'){if(r.closedRevision!==null||r.closedTick!==null||!live(d,r,s.logicalTick))bad();}
  else if(!int(r.closedRevision,r.startedRevision+1,s.revision)||!int(r.closedTick,r.startedTick,s.logicalTick)||(r.status==='expired'?live(d,r,r.closedTick??0):!live(d,r,r.closedTick??0)))bad();
  if(!Array.isArray(r.news)||r.news.length>(routes.get(r.id)?.size??0))bad();
  const seen=new Set();let rev=r.startedRevision,tick=r.startedTick;
  for(const n of r.news){const route=routes.get(r.id)?.get(n?.location);if(!exact(n,['location','via','arrivedTick','revision','tick'])||typeof n.location!=='string'||!route||n.via!==route.via||!int(n.arrivedTick,r.startedTick,n.tick)||n.arrivedTick-r.startedTick!==route.delay||seen.has(n.location)||!int(n.revision,rev+1,s.revision)||!int(n.tick,tick,s.logicalTick)||!delivered(r,n.location,n.tick)||n.revision===r.closedRevision&&r.status!=='expired')bad();seen.add(n.location);rev=n.revision;tick=n.tick;}
  ids.add(r.id);previous=r.startedRevision;prevTick=r.startedTick;
 }
 assertInvestigation(s);
}
/** @param {RuntimeState} s @param {Command} c */
export function previewAuthoredEvent(s,c){
 if(!AUTHORED_EVENT_KINDS.includes(c.kind)||c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))throw Error('AUTHORED_EVENT_PLAYER_REQUIRED');
 if(s.worldMapHash!==AREA_RULES_SHA256)throw Error('AUTHORED_EVENT_MAP_REQUIRED');
 const x=s.authoredEventRuntime,p=s.actors.pc_001,body=c.payload;
 if(c.kind==='AUTHORED_EVENTS_ENABLE'){if(x||!exact(body,[]))throw Error('AUTHORED_EVENT_ENABLE_INVALID');return;}
 if(!x)throw Error('AUTHORED_EVENT_NOT_ENABLED');
 if(INVESTIGATION_KINDS.includes(c.kind)){previewInvestigation(s,c);return;}
 if(c.kind==='AUTHORED_EVENTS_PAUSE'){if(!exact(body,['paused'])||typeof body.paused!=='boolean'||x.paused===body.paused)throw Error('AUTHORED_EVENT_PAUSE_INVALID');return;}
 if(!exact(body,['eventId'])||typeof body.eventId!=='string')throw Error('AUTHORED_EVENT_PAYLOAD_INVALID');
 const r=x.openings.find(r=>r.id===body.eventId),d=definitions.get(body.eventId);if(!r||!d)throw Error('AUTHORED_EVENT_UNKNOWN');
 if(c.kind==='AUTHORED_EVENT_DISMISS'){if(r.status!=='open')throw Error('AUTHORED_EVENT_NOT_OPEN');return;}
 if(!calm(s))throw Error('AUTHORED_EVENT_SCENE_BUSY');
 if(c.kind==='AUTHORED_EVENT_OBSERVE'){
  if(r.status!=='open'||p.locationId!==d.location||p.areaId!==d.area||!live(d,r,safeAdd(s.logicalTick,1)))throw Error('AUTHORED_EVENT_NOT_OBSERVABLE');
 }else if(!delivered(r,p.locationId,s.logicalTick)||r.news.some(n=>n.location===p.locationId))throw Error('AUTHORED_EVENT_NEWS_UNAVAILABLE');
}
/** @param {RuntimeState} s @param {Command} c */
export function applyAuthoredEvent(s,c){
 previewAuthoredEvent(s,c);const rev=safeAdd(s.revision,1);
 if(INVESTIGATION_KINDS.includes(c.kind))return applyInvestigation(s,c);
 if(c.kind==='AUTHORED_EVENTS_ENABLE'){s.authoredEventRuntime={version:1,catalogHash:AUTHORED_EVENT_CATALOG_HASH,networkHash:WORLD_EXPEDITION_NETWORK_HASH,enabledRevision:rev,enabledTick:s.logicalTick,paused:false,notch:clockNotch(s.logicalTick),openings:[]};return 'Enabled optional authored world-event openings and local news';}
 const x=/** @type {AuthoredEventLedger} */(s.authoredEventRuntime);
 if(c.kind==='AUTHORED_EVENTS_PAUSE'){x.paused=/** @type {boolean} */(c.payload.paused);return x.paused?'Paused new authored event openings':'Resumed new authored event openings';}
 const r=/** @type {Opening} */(x.openings.find(r=>r.id===c.payload.eventId)),d=/** @type {Definition} */(definitions.get(r.id));
 if(c.kind==='AUTHORED_EVENT_READ_NEWS'){s.logicalTick=safeAdd(s.logicalTick,1);const location=s.actors.pc_001.locationId,route=/** @type {NewsRoute} */(routes.get(r.id)?.get(location));r.news.push({location,via:route.via,arrivedTick:safeAdd(r.startedTick,route.delay),revision:rev,tick:s.logicalTick});return 'Read local public report: '+d.title+' (report, not new eyewitness evidence)';}
 if(c.kind==='AUTHORED_EVENT_OBSERVE')s.logicalTick=safeAdd(s.logicalTick,1);
 r.status=c.kind==='AUTHORED_EVENT_OBSERVE'?'observed':'dismissed';r.closedRevision=rev;r.closedTick=s.logicalTick;
 return (r.status==='observed'?'Observed authored opening: ':'Dismissed opening invitation: ')+d.title+'; no full arc resolution or reward';
}
/** @param {RuntimeState} before @param {RuntimeState} s @param {Command} c */
export function advanceAuthoredEvents(before,s,c){
 const x=s.authoredEventRuntime;if(!before.authoredEventRuntime||!x)return '';
 x.notch=clockNotch(s.logicalTick);const rev=safeAdd(s.revision,1);
 for(const r of x.openings){const d=definitions.get(r.id);if(d&&r.status==='open'&&!live(d,r,s.logicalTick)){r.status='expired';r.closedRevision=rev;r.closedTick=s.logicalTick;}}
 // Start only from a committed player gameplay endpoint, never creator edits, control actions, or an offscreen assumption.
 if(s.logicalTick<=before.logicalTick||AUTHORED_EVENT_KINDS.includes(c.kind)||c.actorId!=='pc_001'||!playerAction(c)||c.kind.startsWith('CREATOR_')||c.kind==='ADMIN_GRANT'||!calm(s))return '';
 sampleAttendance(s);
 if(x.paused)return '';
 const p=s.actors.pc_001;
 const frame=triggerFrame(p.locationId,s.logicalTick);
 const d=AUTHORED_EVENT_CATALOG.find(d=>matchesTriggerConditions([{type:'party-location',operator:'equals',value:d.location},{type:'game-tick',operator:'greaterThanOrEqual',value:d.first}],frame)&&!x.openings.some(r=>r.id===d.id));
 if(!d)return '';
 x.openings.push({id:d.id,startedRevision:rev,startedTick:s.logicalTick,status:'open',closedRevision:null,closedTick:null,news:[]});
 sampleAttendance(s);
 return '; Optional local authored opening available: '+d.title+' (no forced scene)';
}
/** Bounded, detached public projection. No remote delivery lists or full source beats.
 * @param {RuntimeState} s */
export function authoredEventsView(s){
 const x=s.authoredEventRuntime,p=s.actors.pc_001;
 const rows=(x?.openings??[]).map(r=>{const d=/** @type {Definition} */(definitions.get(r.id));return {id:r.id,title:d.title,location:d.location,area:d.area,status:r.status,startedTick:r.startedTick,closedTick:r.closedTick,local:p?.locationId===d.location,observable:r.status==='open'&&p?.locationId===d.location&&p.areaId===d.area&&d.duration-(s.logicalTick-r.startedTick)>1&&calm(s),newsRead:r.news.some(n=>n.location===p?.locationId),receipt:r.news.find(n=>n.location===p?.locationId)?{...r.news.find(n=>n.location===p?.locationId)}:null,newsAvailable:!!p&&delivered(r,p.locationId,s.logicalTick)&&!r.news.some(n=>n.location===p.locationId)&&calm(s),opening:(r.status==='observed'&&p?.locationId===d.location&&p.areaId===d.area)||r.news.some(n=>n.location===p?.locationId)?d.opening:''};});
 return {enabled:!!x,paused:x?.paused??false,notch:x?.notch??0,clockHint:x?.notch?AUTHORED_CLOCK_NOTCHES[x.notch-1].hint:'',rows,...(x?.investigation?{investigation:investigationView(s)}:{})};
}

const INVESTIGATION_KINDS=['AUTHORED_INVESTIGATION_ENABLE','AUTHORED_EVENT_CHECK_SOURCE','AUTHORED_EVENT_INQUIRE','AUTHORED_KNOWLEDGE_ENABLE','AUTHORED_KNOWLEDGE_NOTE','AUTHORED_KNOWLEDGE_DELETE'];
const ATTENDANCE_CAP=3; // per authored opening, sampled only while player is present
/** @param {RuntimeState} s */
function assertInvestigation(s){const x=s.authoredEventRuntime,i=x?.investigation;if(i===undefined)return;
 const bad=()=>{throw Error('AUTHORED_INVESTIGATION_STATE_INVALID');};
 if(!x||!exact(i,['enabledRevision','enabledTick','attendance','checks','inquiries',...(Object.hasOwn(i,'knowledge')?['knowledge']:[])])||!int(i.enabledRevision,x.enabledRevision+1,s.revision)||!int(i.enabledTick,x.enabledTick,s.logicalTick)||!Array.isArray(i.attendance)||i.attendance.length>definitions.size*ATTENDANCE_CAP||!Array.isArray(i.checks)||i.checks.length>definitions.size||!Array.isArray(i.inquiries)||i.inquiries.length>i.attendance.length)bad();
 const keys=new Set(),count=new Map();let rev=i.enabledRevision,tick=i.enabledTick;
 for(const a of i.attendance){if(!exact(a,['eventId','name','revision','tick']))bad();const r=x?.openings.find(r=>r.id===a.eventId),d=definitions.get(a.eventId),pos=npcPositionAt(a.name,a.tick,{seed:s.seed}),key=JSON.stringify([a.eventId,a.name]);
  if(!exact(a,['eventId','name','revision','tick'])||!r||!d||!int(a.revision,Math.max(rev,i.enabledRevision+1,r.startedRevision),s.revision)||!int(a.tick,Math.max(tick,r.startedTick),s.logicalTick)||!live(d,r,a.tick)||(r.closedRevision!==null&&a.revision>=r.closedRevision)||!pos||pos.locationId!==d.location||pos.areaId!==d.area||keys.has(key)||(count.get(a.eventId)??0)>=ATTENDANCE_CAP)bad();
  keys.add(key);count.set(a.eventId,(count.get(a.eventId)??0)+1);rev=a.revision;tick=a.tick;
 }
 const seen=new Set();rev=i.enabledRevision;tick=i.enabledTick;
 for(const c of i.checks){if(!exact(c,['eventId','reportRevision','revision','tick']))bad();const r=x?.openings.find(r=>r.id===c.eventId),report=r?.news.find(n=>n.revision===c.reportRevision);
  if(!exact(c,['eventId','reportRevision','revision','tick'])||!r||!report||seen.has(c.eventId)||!int(c.revision,Math.max(rev,i.enabledRevision,report.revision)+1,s.revision)||!int(c.tick,Math.max(tick,report.tick)+1,s.logicalTick))bad();seen.add(c.eventId);rev=c.revision;tick=c.tick;
 }
 seen.clear();rev=i.enabledRevision;tick=i.enabledTick;
 for(const q of i.inquiries){if(!exact(q,['eventId','name','attendanceRevision','revision','tick','area']))bad();const a=i.attendance.find(a=>a.eventId===q.eventId&&a.name===q.name&&a.revision===q.attendanceRevision),r=x?.openings.find(r=>r.id===q.eventId),d=definitions.get(q.eventId),key=JSON.stringify([q.eventId,q.name]),pos=npcPositionAt(q.name,q.tick-1,{seed:s.seed});
  if(!exact(q,['eventId','name','attendanceRevision','revision','tick','area'])||!a||!r||!d||seen.has(key)||!int(q.revision,Math.max(rev,a.revision)+1,s.revision)||!int(q.tick,Math.max(tick,a.tick)+1,s.logicalTick)||!(r.status==='observed'&&r.closedRevision!==null&&r.closedRevision<q.revision||r.news.some(n=>n.revision<q.revision))||!pos||pos.locationId!==d.location||pos.areaId!==q.area)bad();seen.add(key);rev=q.revision;tick=q.tick;
 }
 assertKnowledge(s);
}
/** Presence is not independent testimony. Capture only the simulated local
 * attendance visible at a committed gameplay endpoint, not remote or retroactive. @param {RuntimeState} s */
function sampleAttendance(s){const x=s.authoredEventRuntime,i=x?.investigation,p=s.actors.pc_001;if(!i||!x||s.rpgProgression?.seclusion)return;
 const r=x.openings.find(r=>{const d=definitions.get(r.id);return r.status==='open'&&d?.location===p.locationId&&d.area===p.areaId;});if(!r)return;
 const count=i.attendance.filter(a=>a.eventId===r.id).length;if(count>=ATTENDANCE_CAP)return;
 for(const n of localScheduledNPCs(s,{limit:32}).filter(n=>!i.attendance.some(a=>a.eventId===r.id&&a.name===n.name)).slice(0,ATTENDANCE_CAP-count))i.attendance.push({eventId:r.id,name:n.name,revision:safeAdd(s.revision,1),tick:s.logicalTick});
}
/** @param {RuntimeState} s @param {Command} c */
function previewInvestigation(s,c){const x=s.authoredEventRuntime,i=x?.investigation,p=s.actors.pc_001,b=c.payload;
 if(c.kind==='AUTHORED_INVESTIGATION_ENABLE'){if(i||!exact(b,[]))throw Error('AUTHORED_INVESTIGATION_ENABLE_INVALID');return;}
 if(!i||!x)throw Error('AUTHORED_INVESTIGATION_NOT_ENABLED');
 if(!calm(s)||s.rpgProgression?.seclusion)throw Error('AUTHORED_EVENT_SCENE_BUSY');
 if(KNOWLEDGE_KINDS.includes(c.kind)){previewKnowledge(s,c);return;}
 if(!exact(b,c.kind==='AUTHORED_EVENT_INQUIRE'?['eventId','name']:['eventId'])||typeof b.eventId!=='string')throw Error('AUTHORED_INVESTIGATION_PAYLOAD_INVALID');
 const r=x.openings.find(r=>r.id===b.eventId),d=definitions.get(b.eventId);if(!r||!d||p.locationId!==d.location)throw Error('AUTHORED_INVESTIGATION_SOURCE_REQUIRED');
 if(c.kind==='AUTHORED_EVENT_CHECK_SOURCE'){if(p.areaId!==d.area||!r.news.length||i.checks.some(q=>q.eventId===r.id))throw Error('AUTHORED_INVESTIGATION_CHECK_UNAVAILABLE');return;}
 if(typeof b.name!=='string'||!Object.hasOwn(s.npcMemory?.contacts??{},b.name)||!localScheduledNPCs(s,{limit:32}).some(n=>n.name===b.name)||!(r.status==='observed'||r.news.length)||!i.attendance.some(a=>a.eventId===r.id&&a.name===b.name)||i.inquiries.some(a=>a.eventId===r.id&&a.name===b.name))throw Error('AUTHORED_INVESTIGATION_CONTACT_UNAVAILABLE');
}
/** @param {RuntimeState} s @param {Command} c */
function applyInvestigation(s,c){const x=/** @type {AuthoredEventLedger} */(s.authoredEventRuntime),revision=safeAdd(s.revision,1);
 if(c.kind==='AUTHORED_INVESTIGATION_ENABLE'){x.investigation={enabledRevision:revision,enabledTick:s.logicalTick,attendance:[],checks:[],inquiries:[]};return 'Enabled optional local source investigation; no retroactive NPC attendance';}
 if(KNOWLEDGE_KINDS.includes(c.kind))return applyKnowledge(s,c,revision);
 const i=/** @type {Investigation} */(x.investigation),r=/** @type {Opening} */(x.openings.find(r=>r.id===c.payload.eventId));s.logicalTick=safeAdd(s.logicalTick,1);
 if(c.kind==='AUTHORED_EVENT_CHECK_SOURCE'){i.checks.push({eventId:r.id,reportRevision:r.news[0].revision,revision,tick:s.logicalTick});return 'Checked the report at its recorded source venue; location matches, no independent confirmation of story details';}
 const a=/** @type {Attendance} */(i.attendance.find(a=>a.eventId===r.id&&a.name===c.payload.name));i.inquiries.push({eventId:r.id,name:a.name,attendanceRevision:a.revision,revision,tick:s.logicalTick,area:/** @type {string} */(s.actors.pc_001.areaId)});return 'Asked a local known contact about recorded attendance; confirms presence only, not an independent account of event details';
}
/** Local options and already learned facts. Do not reveal remote attendance or
 * names of contacts the player has not met. @param {RuntimeState} s */
export function investigationView(s){const x=s.authoredEventRuntime,i=x?.investigation,p=s.actors.pc_001;
 if(!x||!i)return null;
 const ready=calm(s)&&!s.rpgProgression?.seclusion,local=ready?localScheduledNPCs(s,{limit:32}):[];
 return {checks:i.checks.map(q=>({...q})),inquiries:i.inquiries.map(q=>{const a=i.attendance.find(a=>a.eventId===q.eventId&&a.name===q.name);return {...q,attendanceTick:a?.tick??0};}),options:x.openings.flatMap(r=>{const d=definitions.get(r.id);if(!d||d.location!==p.locationId||!ready)return [];
  const check=r.news.length>0&&d.area===p.areaId&&!i.checks.some(q=>q.eventId===r.id);
  const contacts=(r.status==='observed'||r.news.length)?i.attendance.filter(a=>a.eventId===r.id&&Object.hasOwn(s.npcMemory?.contacts??{},a.name)&&local.some(n=>n.name===a.name)&&!i.inquiries.some(q=>q.eventId===r.id&&q.name===a.name)).map(a=>a.name):[];
  return [{eventId:r.id,check,contacts}];}),...(i.knowledge?{knowledge:{notes:i.knowledge.notes.map(n=>({...n})),evidence:x.openings.flatMap(r=>knownEvidence(s,r.id)),capacity:KNOWLEDGE_CAP}}:{})};
}

// Player-owned notes compare already learned evidence. They never modify
// source receipts, reveal raw attendance, or become facts/prompts for AI.
const KNOWLEDGE_KINDS=['AUTHORED_KNOWLEDGE_ENABLE','AUTHORED_KNOWLEDGE_NOTE','AUTHORED_KNOWLEDGE_DELETE'];
export const KNOWLEDGE_CAP=24;
/** @typedef {{id:string,eventId:string,kind:'eyewitness'|'report'|'source-check'|'presence-inquiry',revision:number,tick:number,label:string}} KnownEvidence */
/** @param {RuntimeState} s @param {string} eventId @returns {KnownEvidence[]} */
export function knownEvidence(s,eventId){const x=s.authoredEventRuntime,i=x?.investigation,r=x?.openings.find(r=>r.id===eventId);if(!r||!i)return [];
 /** @type {KnownEvidence[]} */const rows=[];
 if(r.status==='observed'&&r.closedRevision!==null&&r.closedTick!==null)rows.push({id:'eyewitness:'+r.closedRevision,eventId,kind:'eyewitness',revision:r.closedRevision,tick:r.closedTick,label:'Observed opening (not full event resolution)'});
 for(const n of r.news)rows.push({id:'report:'+n.revision,eventId,kind:'report',revision:n.revision,tick:n.tick,label:'Read report at '+n.location+' via '+n.via+' (relay, not independent testimony)'});
 for(const q of i.checks.filter(q=>q.eventId===eventId))rows.push({id:'source-check:'+q.revision,eventId,kind:'source-check',revision:q.revision,tick:q.tick,label:'Source venue check for report r'+q.reportRevision+' (provenance only)'});
 for(const q of i.inquiries.filter(q=>q.eventId===eventId))rows.push({id:'presence-inquiry:'+q.revision,eventId,kind:'presence-inquiry',revision:q.revision,tick:q.tick,label:'Inquiry with '+q.name+' (recorded presence only)'});
 return rows.sort((a,b)=>a.revision-b.revision);
}
/** @param {unknown} v @returns {v is KnowledgeAssessment} */
function validAssessment(v){return v==='unresolved'||v==='seems-consistent'||v==='apparent-conflict';}
/** @param {unknown} v @returns {v is string} */
function validNote(v){return typeof v==='string'&&v.length<=240&&v===v.trim()&&!/[\x00-\x1f\x7f-\x9f]/.test(v);}
/** @param {RuntimeState} s */
function assertKnowledge(s){const i=s.authoredEventRuntime?.investigation,k=i?.knowledge;if(k===undefined)return;
 const bad=()=>{throw Error('AUTHORED_KNOWLEDGE_STATE_INVALID');};
 if(!i||!exact(k,['enabledRevision','enabledTick','notes'])||!int(k.enabledRevision,i.enabledRevision+1,s.revision)||!int(k.enabledTick,i.enabledTick,s.logicalTick)||!Array.isArray(k.notes)||k.notes.length>KNOWLEDGE_CAP)bad();
 let rev=k.enabledRevision,tick=k.enabledTick;const keys=new Set();
 for(const n of k.notes){if(!exact(n,['eventId','first','second','assessment','note','revision','tick'])||typeof n.eventId!=='string'||typeof n.first!=='string'||typeof n.second!=='string'||n.first>=n.second||!validAssessment(n.assessment)||!validNote(n.note)||!int(n.revision,rev+1,s.revision)||!int(n.tick,tick,s.logicalTick))bad();
  const rows=knownEvidence(s,n.eventId),a=rows.find(r=>r.id===n.first),b=rows.find(r=>r.id===n.second),key=JSON.stringify([n.eventId,n.first,n.second]);
  if(!a||!b||a.revision>=n.revision||b.revision>=n.revision||a.tick>n.tick||b.tick>n.tick||keys.has(key))bad();keys.add(key);rev=n.revision;tick=n.tick;
 }
}
/** @param {RuntimeState} s @param {Command} c */
function previewKnowledge(s,c){const k=s.authoredEventRuntime?.investigation?.knowledge,p=c.payload;
 if(c.kind==='AUTHORED_KNOWLEDGE_ENABLE'){if(k||!exact(p,[]))throw Error('AUTHORED_KNOWLEDGE_ENABLE_INVALID');return;}
 if(!k)throw Error('AUTHORED_KNOWLEDGE_NOT_ENABLED');
 if(!exact(p,c.kind==='AUTHORED_KNOWLEDGE_DELETE'?['eventId','first','second']:['eventId','first','second','assessment','note'])||typeof p.eventId!=='string'||typeof p.first!=='string'||typeof p.second!=='string'||p.first===p.second)throw Error('AUTHORED_KNOWLEDGE_PAYLOAD_INVALID');
 const [first,second]=[p.first,p.second].sort(),rows=knownEvidence(s,p.eventId),existing=k.notes.some(n=>n.eventId===p.eventId&&n.first===first&&n.second===second);
 if(!rows.some(r=>r.id===first)||!rows.some(r=>r.id===second))throw Error('AUTHORED_KNOWLEDGE_EVIDENCE_UNKNOWN');
 if(c.kind==='AUTHORED_KNOWLEDGE_DELETE'){if(!existing)throw Error('AUTHORED_KNOWLEDGE_NOTE_UNKNOWN');return;}
 if(!validAssessment(p.assessment)||!validNote(p.note))throw Error('AUTHORED_KNOWLEDGE_PAYLOAD_INVALID');
 if(!existing&&k.notes.length>=KNOWLEDGE_CAP)throw Error('AUTHORED_KNOWLEDGE_CAPACITY');
}
/** @param {RuntimeState} s @param {Command} c @param {number} revision */
function applyKnowledge(s,c,revision){const i=/** @type {Investigation} */(s.authoredEventRuntime?.investigation),p=c.payload;
 if(c.kind==='AUTHORED_KNOWLEDGE_ENABLE'){i.knowledge={enabledRevision:revision,enabledTick:s.logicalTick,notes:[]};return 'Enabled optional player evidence notebook; no facts changed';}
 const k=/** @type {KnowledgeLedger} */(i.knowledge),eventId=String(p.eventId),[first,second]=[String(p.first),String(p.second)].sort();k.notes=k.notes.filter(n=>n.eventId!==eventId||n.first!==first||n.second!==second);
 if(c.kind==='AUTHORED_KNOWLEDGE_DELETE')return 'Removed player evidence note; source receipts unchanged';
 k.notes.push({eventId,first,second,assessment:/** @type {KnowledgeAssessment} */(p.assessment),note:String(p.note),revision,tick:s.logicalTick});return 'Saved player assessment of known evidence; hypothesis only, source receipts unchanged';
}
