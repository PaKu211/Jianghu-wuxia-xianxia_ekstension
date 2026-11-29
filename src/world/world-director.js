import {huaResponseView} from './mount-hua-response.js';
import {sealFieldView} from './seal-field.js';
import {WAVE_EXIT} from './first-wave.js';
import {canonicalProgressionView,INIT_EVENT,WAVE_EVENT} from './canonical-progression.js';
import {proceduralStoryView} from './procedural-story.js';
import {regionalMarketView,FARMER,MERCHANT} from './regional-market.js';
import {regionalAgricultureView} from './regional-agriculture.js';
import {beastTideView,BEAST_SITE,BEAST_OUTPOST,BEAST_TIDE_QUEST} from './quest-field-event.js';
import {expeditionQuestView,PERMAFROST_QUEST} from './quest-expedition.js';
import {frontierSealView,frontierDefenseView,questResolutionView,mineralQuestView,antidoteQuestView,localQuestWorkView,LOCAL_WORK_TASKS,WARD_QUEST,FORT_QUEST,ANTIDOTE_HQ,ANTIDOTE_CHAMBER,ANTIDOTE_LOTS,MINERAL_LOCATION,MINERAL_AREA,BLIGHT_QUEST,BLIGHT_LOCATION,BLIGHT_AREA} from './quest-resolution.js';
import {triggerQuestsView} from './trigger-quests.js';
import {authoredEventsView} from './authored-event-runtime.js';
import {worldOpportunitiesView} from './dynamic-opportunities.js';
/** Deterministic advisory projection, never a reducer. Candidates come from
 * player-visible journal/local evidence or explicitly available gameplay.
 * No hidden world state, automatic plot, time advance or extra rewards. */
import {preview} from '../core/kernel.js';
import {npcStoryOpportunities,npcStoryJournal} from './npc-story.js';
import {npcArcView} from './npc-arcs.js';
import {localNpcGoals,localNpcGoalCompletions} from './npc-goals.js';
import {localNpcContentions,localNpcCooperation} from './npc-awareness.js';
import {localPeerEvidence} from './npc-activity.js';
import {npcSocialView,localNpcKnowledge} from './npc-social.js';
import {worldExplorationOptions} from './world-exploration.js';
import {worldWorkView} from './world-work.js';
import {questStudioView} from '../creator/quest-studio.js';
import {areaNeighbors,routeWithinLocation} from './geography.js';
import {hasActiveTrainingConflict} from './rest-recovery.js';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('./context-contracts.js').PresentationState} ReadState */
/** @typedef {(action:Action)=>{ok:boolean,code:string}} Validator */
/** @typedef {'all'|'story'|'social'|'economy'|'explore'} Focus */
/** @typedef {'safety'|'story'|'social'|'economy'|'explore'|'reflection'} Category */
/** @typedef {{kind:string,payload:Record<string,unknown>}} Action */
/** @typedef {{id:string,category:Category,title:string,evidence:string,priority:number,action:Action|null,blocked:string}} Lead */
export const DIRECTOR_FOCI=Object.freeze(['all','story','social','economy','explore']);
export const DIRECTOR_LIMIT=5;
/** Exact advisory requests only; embedded phrases must not intercept commands.
 * @param {unknown} input @returns {Focus|null} */
export function directorQuery(input){
 if(typeof input!=='string'||input.length>100)return null;
 const q=input.normalize('NFKC').trim().toLowerCase().replace(/[?.!]+$/,'').trim();
 const m=/^(?:world director|director dunia)(?: (story|social|economy|explore|cerita|sosial|ekonomi|jelajah))?$/.exec(q);
 if(m){const x=m[1];return x==='story'||x==='cerita'?'story':x==='social'||x==='sosial'?'social':x==='economy'||x==='ekonomi'?'economy':x==='explore'||x==='jelajah'?'explore':'all';}
 return /^(?:what next|what should i do next|what should i do|apa selanjutnya|apa yang harus kulakukan|apa yang harus saya lakukan|peluang cerita|story opportunities)$/.test(q)?'all':null;
}
/** @param {string} a @param {string} b */const cmp=(a,b)=>a<b?-1:a>b?1:0;
/** @param {unknown} value */const atom=value=>String(value??'').replace(/[\x00-\x1f\x7f]/g,' ').slice(0,80);
/** @param {State} s @param {Action} action */
function check(s,action){return preview(s,{...action,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,commandId:'director_preview',expectedRevision:s.revision});}
/** Fully previewed manual suggestions for a complete campaign state.
 * @param {State} s @param {{focus?:Focus}} [options] */
export function worldDirectorView(s,options={}){return project(s,options,action=>check(s,action));}
/** Narrator-only leads. No command payload or readiness claim is exported.
 * @param {ReadState} s @param {{focus?:Focus}} [options] */
export function worldDirectorHints(s,options={}){const v=project(s,options);return {...v,leads:v.leads.map(({action,blocked,...row})=>row)};}
/** @param {ReadState} s @param {{focus?:Focus}} options @param {Validator} [validate] */
function project(s,{focus='all'},validate){
 if(!DIRECTOR_FOCI.includes(focus))focus='all';
 const p=s.actors.pc_001,l=s.npcCombat;
 /** @type {Lead[]} */const candidates=[];
 /** @param {string} id @param {Category} category @param {string} title @param {string} evidence @param {number} priority @param {Action|null} [action] */
 const add=(id,category,title,evidence,priority,action=null)=>{if(!candidates.some(r=>r.id===id))candidates.push({id,category,title,evidence,priority,action,blocked:''});};
 const frame={revision:s.revision,tick:s.logicalTick,campaignId:s.campaignId,branchId:s.branchId,head:s.eventHeadHash,focus};
 if(!p?.alive){add('incapacitated','safety','Character incapacitated','Ordinary gameplay is unavailable. Explicit Creator recovery remains your choice.',1000);return {...frame,pacing:'incapacitated',leads:candidates};}
 if(l?.active||hasActiveTrainingConflict(s)||s.abilityEffects?.active.bind){add('encounter','safety','Resolve the current encounter','A committed encounter or conflict effect is active. Use existing combat/recovery controls; no automatic action.',1000);return {...frame,pacing:'encounter',leads:candidates};}
 const recovery=p.hp/p.maxHp<=0.5||p.qi/p.maxQi<=0.25||p.meridianIntegrity<70;
 if(recovery){
  let action=null;
  for(const kind of ['RESOURCE_FULL_REST','REST_RECOVER']){if(kind==='RESOURCE_FULL_REST'&&!s.resourceRecovery)continue;if(kind==='REST_RECOVER'&&p.hp===p.maxHp&&p.meridianIntegrity===100)continue;const a={kind,payload:{}};if(validate?.(a).ok){action=a;break;}}
  add('recover','safety','Recover before taking risks',`HP ${p.hp}/${p.maxHp}; Qi ${p.qi}/${p.maxQi}; meridian ${p.meridianIntegrity}/100. ${action?'Rest is available here; time will advance only if chosen.':'Choose an available recovery or shelter option.'}`,1000,action);
  return {...frame,pacing:'recovery',leads:candidates};
 }
 // All journal entries are already known by the player. Do not inspect the
 // remote NPC's actual location, holdings, or completion to rank these rows.
 const agriculture=regionalAgricultureView(s),food=agriculture.local;
 if(food)add('regional-food','economy','Consider local food conditions',`${food.region}: ${agriculture.paused?'paused snapshot; ':''}${food.pressure}; local abstract food reserve ${food.stock}/${food.capacity}; production ${food.yieldPerCycle}, demand ${food.demandPerCycle} per cycle. No automatic trade, reward or quest completion.`,74);
 const market=regionalMarketView(s),grain=market.local;
 if(grain&&!market.paused){
  if(grain.kind==='farm')add('regional-grain','economy','Review local grain freight',`Prepared freight stock ${grain.stock}/${grain.capacity}; farm ask ${grain.ask} stones per lot. ${grain.shipmentBusy?'Shipment in transit.':'Optional dispatch or farm purchase in market controls; receiving capacity and local contact required.'} No reward for dispatch.`,76,grain.contact&&grain.stock>0&&!grain.shipmentBusy?{kind:'REGIONAL_GRAIN_DISPATCH',payload:{quantity:1}}:!grain.contact?{kind:'MEET_NPC',payload:{name:FARMER}}:null);
  else add('regional-grain','economy','Review grain market quote',`Local stock ${grain.stock}/${grain.capacity}; ask ${grain.ask}, buyback ${grain.bid} stones per trade-only lot. Owned cargo ${market.cargo}. Confirm trades in the grain market controls.`,76,!grain.contact?{kind:'MEET_NPC',payload:{name:MERCHANT}}:null);
 }
 const story=proceduralStoryView(s).active;
 if(story?.local)add('procedural:'+story.id,'story',story.title,story.detail+' Optional story; no extra reward.',94,story.canAccept?{kind:'PROCEDURAL_STORY_ACCEPT',payload:{storyId:story.id}}:story.canObserve?{kind:'PROCEDURAL_STORY_OBSERVE',payload:{storyId:story.id}}:'action' in story?story.action??null:null);
 const opportunity=worldOpportunitiesView(s);
 const current=opportunity.active;
 if(current?.local){const action=current.status==='offered'&&!opportunity.paused?{kind:'WORLD_OPPORTUNITY_ACCEPT',payload:{opportunityId:current.id}}:current.status==='accepted'&&current.available?(current.kind==='collect'?{kind:'WORLD_WORK_COLLECT',payload:{}}:current.kind==='meet'?{kind:'MEET_NPC',payload:{name:current.target}}:{kind:'MOVE_AREA',payload:{toArea:current.target}}):null;
 add('opportunity:'+current.id,current.kind==='collect'?'economy':'story',current.title,`Optional ${current.status}; ${current.parentId?'follows completed '+current.parentId:'local procedural offer'} at t${current.createdTick}. Existing action only; no extra reward.`,93,action);}
 const authored=authoredEventsView(s);
 for(const row of authored.rows){
  if(row.local&&row.status==='open'){
   const path=routeWithinLocation(row.location,p.areaId,row.area);
   const action=row.observable?{kind:'AUTHORED_EVENT_OBSERVE',payload:{eventId:row.id}}:path&&path.length>1?{kind:'MOVE_AREA',payload:{toArea:path[1]}}:null;
   add('authored:'+row.id,'story',row.title,`Optional authored opening at ${row.area}; not yet witnessed. No full event or reward is resolved.`,95,action);
  }else if(row.newsAvailable)add('authored-news:'+row.id,'story','Read report: '+row.title,'A public report has reached the current location through the bounded expedition network. Not eyewitness evidence.',86,{kind:'AUTHORED_EVENT_READ_NEWS',payload:{eventId:row.id}});
 }
 for(const option of authored.investigation?.options??[]){
  if(option.check)add('investigate:'+option.eventId,'story','Check the source venue','A report was read; check its provenance here, not independent proof of event details.',85,{kind:'AUTHORED_EVENT_CHECK_SOURCE',payload:{eventId:option.eventId}});
  else if(option.contacts.length)add('investigate:'+option.eventId,'story','Ask a known local contact','Recorded local attendance can be confirmed, not inferred event details.',85,{kind:'AUTHORED_EVENT_INQUIRE',payload:{eventId:option.eventId,name:option.contacts[0]}});
 }
 const tq=triggerQuestsView(s);
 for(const row of tq.rows){
  if(row.status==='offered'&&row.local&&!tq.paused&&s.gameMode?.name!=='☕ Lotus Hearth')add('trigger-quest:'+row.id,'story','Consider '+row.id,'Discovered optional source quest offer; acceptance starts preparation only.',91,{kind:'TRIGGER_QUEST_ACCEPT',payload:{questId:row.id}});
  if(row.status!=='accepted')continue;
  const objective=row.objectives.find(o=>!o.done&&o.location===p.locationId);if(!objective)continue;
  /** @type {Action|null} */let action=null;
  if(objective.kind==='contact')action={kind:'MEET_NPC',payload:{name:objective.name}};
  else if((p.areaId??null)===objective.area)action=s.worldExploration?{kind:'WORLD_EXPEDITION_SURVEY',payload:{}}:s.exploration?{kind:'EXPEDITION_SURVEY',payload:{}}:null;
  else if(objective.area){const path=routeWithinLocation(p.locationId,p.areaId,objective.area);if(path&&path.length>1)action={kind:'MOVE_AREA',payload:{toArea:path[1]}};}
  add('trigger-preparation:'+row.id,'story',objective.label,`${row.id}: ${row.objectives.filter(o=>o.done).length}/${row.objectives.length} preparation receipts; not a canonical quest resolution.`,90,action);
 }
 const expedition=expeditionQuestView(s,PERMAFROST_QUEST);
 if(expedition?.local){
  if(expedition.phase==='available')add('expedition:open','explore','Explore the outer ruins','Optional expedition; starts the cold and deadline clock. Story-only confirmation remains available.',96,{kind:'QUEST_EXPEDITION_OPEN',payload:{questId:PERMAFROST_QUEST}});
  if(expedition.phase==='outer')add('expedition:press','explore','Press deeper carefully','Cold strain and time pressure; choose careful or bold in the quest journal, or leave early.',97,{kind:'QUEST_EXPEDITION_PRESS',payload:{questId:PERMAFROST_QUEST,approach:'careful'}});
  if(expedition.phase==='deep')for(const route of worldExplorationOptions(s).filter(r=>expedition.safe.includes(r.toLocation)))add('expedition:escape:'+route.toLocation,'explore','Return to '+route.toLocation,`Travel takes ${route.ticks} ticks; ${expedition.remaining} ticks remain. Actual living arrival by deadline is required.`,99,{kind:'WORLD_EXPEDITION_TRAVEL',payload:{toLocation:route.toLocation}});
 }
 const beast=beastTideView(s);
 if(beast?.phase==='available'&&p.locationId===BEAST_SITE){
  if(beast.local)add('beast-tide-help','story','Assist the Beast Hall','Optional local relief; two choices in the quest journal. No forced combat or global resolution.',96,{kind:'QUEST_FIELD_EVENT_HELP',payload:{questId:BEAST_TIDE_QUEST,choice:'path'}});
  else {const route=routeWithinLocation(p.locationId,p.areaId,BEAST_OUTPOST);if(route&&route.length>1)add('beast-tide-outpost','story','Return to the Beast Hall outpost','Survey evidence recorded; actual location required for relief work.',93,{kind:'MOVE_AREA',payload:{toArea:route[1]}});}
 }
 const progression=canonicalProgressionView(s);
 if(progression&&p.locationId===BEAST_SITE){
  const init=progression.rows.find(r=>r.eventId===INIT_EVENT),wave=progression.rows.find(r=>r.eventId===WAVE_EVENT);
  if(init?.phase==='offered')add('canonical-init-offer','story','Optional Beast Hall initiation','Independent of Beast Tide; accept, dismiss or ignore in the quest journal.',93);
  if(init?.phase==='accepted')add('canonical-init-brief','story','Prepare the Forest Chooses trial','Meet a Hall contact, request a trial scroll if needed, set equipment aside and enable persistent party. Trial is optional.',94);
  if(progression.trialActive)add('canonical-init-trial','story','Choose your response to the forest',`${progression.remaining} ticks remain. ${progression.encounter==='attack'?'Back away or endure.':progression.encounter==='approach'?'The hawk approached voluntarily; accept or decline.':'Explore the rookery quietly.'} No forced bond.`,98);
  if(wave?.phase==='offered'||wave?.phase==='accepted')add('canonical-wave','story','First Wave: optional preparation','Verified opening event. Contact the Hall and survey the outpost; no defense or proof completion yet.',94);
  const fw=progression.firstWave;
  if(fw?.canStart&&fw.localOutpost)add('wave-start','story','Start optional frontier defense','Prepared local outpost; independent of initiation. Choose defense or decline; no forced combat.',97,{kind:'FIRST_WAVE_START',payload:{}});
  if(fw?.phase==='defending')add('wave-defend','safety','Protect civilians from the panicked herd',`${fw.roundRemaining} ticks to respond; ${fw.integrity}/12 integrity; ${fw.evacuated}/${fw.total} evacuated. Choose escort, redirect, brace, strike or withdraw in the journal.`,100);
  if(fw?.phase==='evacuate')add('wave-evacuate','safety','Evacuate remaining civilians',`${fw.stranded} civilians still at the outpost; ${fw.remaining} ticks remaining.`,99,{kind:'FIRST_WAVE_EVACUATE',payload:{}});
  if(fw?.phase==='held')add('wave-exit','story','Carry evidence to Eastern Approach','Defense held; actual movement on the reviewed map edge required.',99,{kind:'MOVE_AREA',payload:{toArea:WAVE_EXIT}});
  if(fw?.phase==='proof-ready')add('wave-report','story','Report firsthand flight evidence','Observed panic and wounded flight; report while alive before deadline.',99,{kind:'FIRST_WAVE_REPORT',payload:{}});
  if(fw?.denUnlocked&&!progression.corruptedDen)add('wave-den','story','Corrupted Den lead unlocked','Verified defense and evidence report; optional continuation, not yet playable.',93);
  const den=progression.corruptedDen;
  if(den?.phase==='offered')add('den-offer','story','Optional forest expedition','Accept, decline or ignore the discovered lead in the journal.',94,{kind:'DEN_ACCEPT',payload:{}});
  if(den?.phase==='accepted'&&den.localEntry)add('den-start','story','Begin investigation','Optional route from Eastern Approach; no automatic commitment.',97,{kind:'DEN_START',payload:{}});
  if(den?.phase==='approach')add('den-approach','explore','Follow the frontier route','Move to Outpost Clearing, the anchor of the unmapped interior overlay.',98,{kind:'MOVE_AREA',payload:{toArea:BEAST_OUTPOST}});
  if(den?.phase==='investigate')add('den-investigate','explore','Choose the next investigation approach',`${den.remaining} ticks remain; ${den.evidence.length} observations. Investigate carefully, press onward or withdraw in the journal.`,98);
  if(den?.phase==='return')add('den-return','story','Carry firsthand evidence out','Move to Eastern Approach; report the collected evidence while alive.',99,{kind:'MOVE_AREA',payload:{toArea:WAVE_EXIT}});
  if(den?.phase==='report-ready')add('den-report','story','Interpret and report findings','Return verified; complete the investigation only after reporting.',99,{kind:'DEN_REPORT',payload:{}});
  if(den?.alphaUnlocked&&!progression.alphaPlea)add('den-alpha','story','Next optional lead discovered','Verified expedition completed. The next encounter is not yet playable.',93);
  const av=progression.alphaPlea;
  if(av?.phase==='offered')add('alpha-offer','story','Optional encounter','Accept or decline the discovered lead in the journal.',94,{kind:'ALPHA_ACCEPT',payload:{}});
  if(av?.phase==='accepted'&&av.localCamp&&!av.storyOnly)add('alpha-start','story','Meet at camp','Begin the optional encounter at Outpost Clearing.',96,{kind:'ALPHA_START',payload:{}});
  if(av?.phase==='approach')add('alpha-truce','story','Choose whether to request a truce','The other participant can refuse; use the journal.',98);
  if(av?.phase==='hear-alpha')add('alpha-hear','story','Listen under truce','No agreement is assumed.',99,{kind:'ALPHA_HEAR',payload:{}});
  if(av?.phase==='hear-hall')add('alpha-hall','story','Hear the Hall contact','Find a present Hall contact and listen using the journal.',98);
  if(av?.phase==='choose-plan')add('alpha-plan','story','Choose a plan or defer','Both perspectives recorded; commitment is explicit and optional.',98);
  if(av?.phase==='deferred')add('alpha-resume','story','Resume the deferred decision','Time still passes; refusal remains possible.',98,{kind:'ALPHA_RESUME',payload:{}});
  if(av?.cleansingUnlocked&&!progression.cleansing)add('alpha-next','story','Cleansing lead discovered','Verified plan recorded; the subsequent encounter is not implemented.',93);
  const cl=progression.cleansing;
  if(cl?.phase==='offered')add('vein-offer','story','Optional committed plan','Accept or decline in the journal; no plan switch.',95,{kind:'CLEANSING_ACCEPT',payload:{}});
  if(cl?.phase==='accepted'&&cl.localEntry)add('vein-start','story','Begin the optional expedition','Prepare materials and proceed only voluntarily.',96,{kind:'CLEANSING_START',payload:{}});
  if(cl?.phase==='resolve')add('vein-resolve','story','Execute the chosen plan',`${cl.steps}/3 stages settled. Physical costs and local effects; no automatic outcome.`,98);
  if(cl?.completed&&!cl.discovery&&cl.localAnchor)add('vein-trace','explore','Examine the residual trace','Requires a separate physical action.',96,{kind:'CLEANSING_TRACE',payload:{}});
  const sf=sealFieldView(s);
  if(sf?.witnessReady)add('seal-field-witness','explore','Observe the local phenomenon','Optional firsthand observation at this location; no quest completion.',97,{kind:'SEAL_FIELD_WITNESS',payload:{}});
  if(sf?.surveyReady)add('seal-field-survey','explore','Examine the local aftermath','Follow up on the observed disturbance only.',97,{kind:'SEAL_FIELD_SURVEY',payload:{}});

 }
  const hr=huaResponseView(s);
  if(hr?.assessReady)add('hua-response-assess','explore','Examine local array','Physical inspection only.',97,{kind:'HUA_RESPONSE_ASSESS',payload:{}});
  if(hr?.requestReady)add('hua-response-request','social','Request ward assistance','The present disciple may decline.',97,{kind:'HUA_RESPONSE_REQUEST',payload:{}});
  if(hr?.supportReady)add('hua-response-support','explore','Reinforce local ward','Use Qi with consenting contact.',97,{kind:'HUA_RESPONSE_SUPPORT',payload:{}});
  if(hr?.residualReady)add('hua-response-residual','explore','Examine residual signs','No global Seal repair.',97,{kind:'HUA_RESPONSE_RESIDUAL',payload:{}});
 if(s.questResolution&&p.locationId===BLIGHT_LOCATION&&p.areaId===BLIGHT_AREA){
  const t=questResolutionView(s).find(r=>r.id===BLIGHT_QUEST)?.trial;
  if(t?.phase==='inspected')add('blight-trial','story','Choose a field trial','Local inspection recorded. Choose resistant grain, purification, or adaptation in the quest journal; costs and duration differ.',96);
  if(t?.phase==='growing')add('blight-observe','story','Observe the local trial','Field work completed; wait until t'+t.readyTick+' and meet Farmer Soo-Jin here.',96,s.logicalTick>=Number(t.readyTick)?{kind:'QUEST_BLIGHT_VERIFY',payload:{}}:null);
  if(t?.phase==='verified')add('blight-claim','economy','Collect field-trial payment','Verified local field outcome. One-time engine-policy service reward, not an authored quest payout.',96,{kind:'QUEST_BLIGHT_CLAIM',payload:{}});
 }
 const mineral=mineralQuestView(s);
 if(mineral?.phase==='heard'&&p.locationId===MINERAL_LOCATION&&p.areaId===MINERAL_AREA)add('mineral-choice','story','Consider the mineral decision','Choose a plan in the quest journal; only Alliance and research routes support a sealed reference-sample handover.',96);
 if(mineral?.phase==='carrying'){
  if(p.locationId===mineral.destination)add('mineral-deliver','story','Hand over sealed sample','Meet '+mineral.contact+' here; local handover only, not a faction outcome.',96,{kind:'QUEST_MINERAL_DELIVER',payload:{}});
  else if(p.locationId===MINERAL_LOCATION&&p.areaId===MINERAL_AREA)add('mineral-return','story','Return sealed sample','Return to the miner without additional payout.',96,{kind:'QUEST_MINERAL_RETURN',payload:{}});
  else add('mineral-carry','story','Carry the sealed reference sample','Optional handover at '+mineral.destination+' or return to Spirit Vein Mine. No sale or reward.',85);
 }
 const antidote=antidoteQuestView(s);
 if(antidote?.phase==='collecting')for(const [lot,d] of Object.entries(ANTIDOTE_LOTS))if(!antidote.lots.includes(/** @type {keyof typeof ANTIDOTE_LOTS} */(lot))&&p.locationId===d.location&&(p.areaId??null)===d.area)add('antidote-'+lot,'story','Collect '+d.label,'Local collection strain: '+d.hp+' HP; '+d.ticks+' ticks. No generic poison immunity.',96,{kind:'QUEST_ANTIDOTE_GATHER',payload:{lot}});
 if(antidote?.phase==='gathered'&&p.locationId===ANTIDOTE_HQ&&p.areaId===ANTIDOTE_CHAMBER)add('antidote-brew','story','Assist Mu with preparation','Consumes three sealed lots; no generic recipe or item.',96,{kind:'QUEST_ANTIDOTE_BREW',payload:{}});
 if(antidote?.phase==='brewed'&&p.locationId===ANTIDOTE_HQ&&p.areaId===ANTIDOTE_CHAMBER)add('antidote-treat','story','Assist with local treatment','One prepared dose; treatment is not proof of recovery.',96,{kind:'QUEST_ANTIDOTE_TREAT',payload:{}});
 if(s.localQuestWork)for(const id of [WARD_QUEST,FORT_QUEST]){const v=localQuestWorkView(s,id),task=v?.next;if(!task)continue;const d=LOCAL_WORK_TASKS[task];if(p.locationId===d.location&&p.areaId===d.area)add('local-work-'+task,'story',d.label,'Local evidence only; '+d.ticks+' ticks, '+d.hp+' HP exertion. No global outcome.',96,{kind:'QUEST_LOCAL_WORK',payload:{task}});}
 const frontier=s.npcCombat?.frontier?frontierDefenseView(s):null;
 if(frontier?.phase==='watch'&&frontier.local&&frontier.watchRemaining>0)add('frontier-watch','story','Stand watch until dawn','Local gate assault repelled; remain here '+frontier.watchRemaining+' ticks for the wall objective. Not a full siege victory.',97,{kind:'WAIT',payload:{ticks:frontier.watchRemaining}});
 const seal=frontierSealView(s);
 if(seal?.phase==='inspected'&&seal.local)add('frontier-seal-choice','story','Consider the local ward observation','Choose reinforcement, report, or keep private in the quest journal. No global seal outcome.',96);
 const threads=npcStoryJournal(s),arcView=npcArcView(s);
 for(const arc of arcView?.arcs??[]){if(arc.status==='open')add('continue:'+arc.id,'story','Revisit '+arc.id,`${arc.members.filter(m=>m.status==='open').length}/${arc.members.length} tracked threads open; journal status only.`,82);}
 for(const t of threads.filter(t=>t.status==='open'))add('thread:'+t.id,'story','Continue '+atom(t.name)+' / '+t.kind,`Tracked at revision ${t.openedRevision}; outcome not yet confirmed.`,76);
 for(const r of npcStoryOpportunities(s))add('follow:'+r.id,'story','Follow '+atom(r.name)+' / '+r.kind,`Local observable ${r.kind}${r.mode?' '+r.mode+' '+r.target:''}; source r${r.sourceRevision}.`,r.kind==='grievance'?94:r.kind==='report'?91:85,{kind:'NPC_STORY_FOLLOW',payload:{threadId:r.id}});
 if(arcView){
  // Suggest grouping only when an explicit shared subject exists; grouping
  // is not a causal claim. Stable ordering; no quadratic explosion beyond 64.
  const byId=new Map(threads.map(t=>[t.id,t]));
  for(const arc of arcView.attachable){const subjects=new Set(arc.members.map(m=>byId.get(m.threadId)?.npcId));const t=arcView.eligible.find(e=>subjects.has(byId.get(e.id)?.npcId));if(t)add('attach:'+arc.id,'story','Extend '+arc.id,`Open thread for ${atom(t.name)} shares a journal subject; not a causal link.`,89,{kind:'NPC_ARC_ATTACH',payload:{arcId:arc.id,threadId:t.id}});}
  if(arcView.canCreate){for(const a of arcView.eligible){const b=arcView.eligible.find(t=>t.id>a.id&&byId.get(t.id)?.npcId===byId.get(a.id)?.npcId);if(b){add('group:'+a.id,'story','Group threads for '+atom(a.name),'Two open, unassigned threads share a subject; grouping is optional, not causality.',88,{kind:'NPC_ARC_CREATE',payload:{firstThreadId:a.id,secondThreadId:b.id}});break;}}}
 }
 for(const g of localNpcGoals(s).filter(g=>!g.complete&&!['rest','legacy'].includes(g.mode)))add('goal:'+g.id,'social','Talk about '+atom(g.name)+"'s goal",`${g.mode} ${g.target}; ${g.reason}${g.blockers.length?' ('+g.blockers.join(', ')+')':''}. Local status only.`,g.blockers.length?80:70);
 for(const c of npcSocialView(s)?.relations??[])if(c.grievance>0)add('conflict:'+c.id,'social','Reconcile with '+atom(c.name),`${c.grievance} unresolved direct grievance(s); cooldown and local eligibility apply.`,92,{kind:'NPC_RECONCILE',payload:{npcId:c.id}});
 for(const observer of localNpcKnowledge(s))for(const r of observer.reports)add('mediate:'+r.victimId,'social','Discuss known faction report',`${atom(observer.name)} knows the report about ${atom(r.victim)}. Mediation requires existing witness, trust and cooldown rules.`,90,{kind:'NPC_CONFLICT_MEDIATE',payload:{npcId:r.victimId}});
 for(const c of localNpcContentions(s).slice(0,2))add('contention:'+c.workerId+':'+c.holderId,'social','Discuss witnessed quota competition',`${atom(c.workerName)} missed quota after ${atom(c.holderName)} harvested at t${c.tick}; no inferred intent.`,73);
 for(const c of localNpcCooperation(s).slice(0,2))add('cooperation:'+c.first+':'+c.second,'social','Discuss observed cooperation',`${atom(c.firstName)} and ${atom(c.secondName)} traded in both directions; not loyalty.`,67);
 for(const c of localPeerEvidence(s).slice(0,2))add('exchange:'+c.first+':'+c.second,'economy','Discuss witnessed trade',`${atom(c.firstName)} / ${atom(c.secondName)}: ${c.exchanges} witnessed funded exchange(s); no offscreen evidence.`,65);
 for(const arc of (arcView?.arcs??[]).filter(a=>a.closedTick!==null&&s.logicalTick-a.closedTick<=32&&a.status!=='abandoned').sort((a,b)=>(b.closedRevision??0)-(a.closedRevision??0)).slice(0,2))add('reflect:'+arc.id,'reflection','Reflect on '+arc.id,`Tracked arc concluded as ${arc.status} at t${arc.closedTick}; no extra reward or new event.`,72);
 for(const c of localNpcGoalCompletions(s).slice(0,2))add('achievement:'+c.npcId,'reflection','Acknowledge '+atom(c.name)+"'s progress",`Local NPC achieved ${c.mode} ${c.target}, recognized t${c.completedTick}; no additional reward.`,60);
 for(const q of questStudioView(s).filter(q=>q.phase==='READY'))add('claim:'+q.id,'story','Review reward for '+atom(q.title),'Player-authored sidequest objectives complete; existing claim rules apply.',96,{kind:'CREATOR_QUEST_CLAIM',payload:{questId:q.id}});
 if(s.worldWork){const w=worldWorkView(s);for(const a of w.options.filter(a=>a.ready&&['WORLD_WORK_COLLECT','WORLD_WORK_ACCEPT','WORLD_WORK_SHIFT'].includes(a.kind))){if(a.kind==='WORLD_WORK_SHIFT'&&a.payload.ticks!==32)continue;add('work:'+a.kind+':'+String(a.payload.jobId??''),'economy',a.label,a.kind==='WORLD_WORK_COLLECT'?'Committed pay pending; collection requires existing eligibility.':'Existing local paid-work option; no payment until work and collection.',a.kind==='WORLD_WORK_COLLECT'?95:68,{kind:a.kind,payload:a.payload});}}
 if(s.worldExploration){for(const route of worldExplorationOptions(s).filter(r=>r.ready).slice(0,3))add('travel:'+route.toLocation,'explore','Travel to '+atom(route.toLocation),`Mapped public route; ${route.ticks} ticks, no claim of safety or discovery.`,45,{kind:'WORLD_EXPEDITION_TRAVEL',payload:{toLocation:route.toLocation}});}
 for(const area of areaNeighbors(p.locationId,p.areaId??'').slice(0,3))add('area:'+area,'explore','Explore '+atom(area),'Connected public area; movement only, no invented encounter.',40,{kind:'MOVE_AREA',payload:{toArea:area}});
 if(!candidates.length)add('quiet','reflection','Take a quiet moment','No eligible directed opportunity found. Free roleplay and existing controls remain available.',10);
 // Focus biases selection, never changes safety or authorization. Keep a
 // diverse selection (at most 2 per category), plus deterministic tie-break.
 const ordered=candidates.sort((a,b)=>(b.priority+Number(b.category===focus)*40)-(a.priority+Number(a.category===focus)*40)||cmp(a.id,b.id));
 /** @type {Lead[]} */const leads=[];const counts=new Map();
 for(const row of ordered){if(leads.length>=DIRECTOR_LIMIT)break;if((counts.get(row.category)??0)>=2)continue;
  if(row.action&&validate){const result=validate(row.action);if(!result.ok){row.blocked=result.code;row.action=null;}}
  leads.push(row);counts.set(row.category,(counts.get(row.category)??0)+1);
 }
 const pacing=leads[0]?.category==='story'||leads[0]?.category==='social'?'continuity':leads[0]?.category==='economy'?'livelihood':leads[0]?.category==='explore'?'exploration':'reflection';
 return {...frame,pacing,leads};
}
