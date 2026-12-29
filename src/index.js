import {fightChoices} from './ui/fight.js';
import {retreatStop} from './ui/retreat.js';
import {quickIntent,turnPreview} from './ai/quick-intent.js';
import {parseNarrativePreferences} from './world/narrative-preferences.js';
import {requestEventDesigner} from './ai/event-designer.js';
import {mountRpgAdventure} from './ui/rpg-adventure.js';
import {mountCreatorTools} from './ui/creator-tools.js';
import {mountAdventure} from './ui/adventure.js';
import {firstLessonView} from './world/first-lesson.js';
import {walkingOptions} from './world/walking.js';
import {characterDepartureOption} from './world/character-journey.js';
import {mountCharacterCreation} from './ui/character-creation.js';
import {defaultNarratorPreferences,isContextProfile,defaultContextBudget,selectedContextBudget,latestNarratorQuery,assembleNarratorPrompt} from './ui/narrator-controller.js';
import {renderSourceCampaign} from './ui/source-render.js';
import {dispatchManual,commitReviewed,errorMessage} from './ui/action-controller.js';
import {UIControls,isControlId,delegatedButton,ownedButtons} from './ui/controls.js';
import {SessionLifecycle,sameHostScope,readSessionSnapshot} from './ui/session.js';
import {HostLifecycle} from './ui/host-lifecycle.js';
import {syncOptions,renderOwned,syncMarkup} from './ui/render-stability.js';
import {relationshipView} from './world/relationships.js';
import {ambientEventsView} from './world/canonical-events.js';
import {canonicalQuestView} from './world/canonical-quests.js';
import {contractOptions} from './world/contracts.js';
import {travelOptions} from './world/travel.js';
import {localLife} from './world/life.js';
import {SHOP_MERCHANT} from './source-systems/acquisition.js';
import {capabilities,currentHost} from './host/adapters.js';
import {lazyModule} from './core/lazy-module.js';
import {CampaignRepository} from './core/repository.js';
import {assertSaveFileSize} from './core/storage-contracts.js';
import {AUTHORED_STARTS} from './core/rulesets.js';
import {loadPublicContextIndex} from './world/context.js';
import {projectRoleplay,hudMarkup,sheetMarkup,sceneMarkup} from './ui/roleplay.js';
import {captureRecentPlayerTurn,requireSamePlayerTurn} from './ai/host-turn.js';
import {captureChatCheckpoint,ChatBranchReconciler} from './ai/chat-reconcile.js';
import {localWorldPulse,formatWorldPulse} from './world/living-world.js';
import {localScheduledNPCs} from './world/npc-autonomy.js';
import {localFactionPatronage} from './world/faction-economy.js';
import {localSocialEvidence,SOCIAL_TOPICS} from './world/social-consequences.js';
import {localNPCIntents,localNewsEvidence} from './world/npc-intelligence.js';
import {localTradeOffers} from './world/negotiation.js';
import {getRuleset} from './core/rulesets.js';
import {discardOwnedNarratorContext} from './ai/prompt-provenance.js';
import {NarratorBridge,publishHostPrompt,supportsNarration} from './host/prompt.js';
import {createHostGMModel,modelAvailable,modelInFlight} from './host/gm-model.js';
import {directorQuery,worldDirectorHints} from './world/world-director.js';
import {gmPromptScope} from './ai/adaptive-context.js';
import {RELEASE_VERSION} from './version.js';
import {REGISTRY} from './source-systems/data/public-registry.js';
import {EXTENDED_SKILLS,GENERALIZED_SKILLS} from './source-systems/training.js';
import {combatEffect} from './source-systems/combat-effects.js';

/** @param {import('./core/kernel.js').KernelState} state @param {import('./world/world-director.js').Focus} focus */
function directorAdvice(state,focus){const v=worldDirectorHints(state,{focus});return `World Director - ${v.pacing} | advisory only; nothing saved.\n`+v.leads.map(r=>`${r.title}: ${r.evidence}`).join('\n');}

const ID = 'jianghu';
const loadAtlasModule=lazyModule(()=>import('./ui/map.js'));
const loadBrowserModule=lazyModule(()=>import('./world/browser.js'));
const loadPreflightModule=lazyModule(()=>import('./host/preflight.js'));
const loadGMModule=lazyModule(()=>import('./ai/gm-orchestrator.js'));
const session=new SessionLifecycle();
/** @type {import('./ui/session.js').CurrentHost|null} */
let active=null;
/** @type {CampaignRepository|null} */
let repo=null;
/** @type {Awaited<ReturnType<CampaignRepository['read']>>} */
let record=null;
/** @typedef {import('./core/record-contracts.js').LogicalRecord} LogicalRecord */
/** @type {ChatBranchReconciler<LogicalRecord>|null} */
let chatGuard=null;
/** @type {Awaited<ReturnType<ChatBranchReconciler['reconcile']>>|null} */
let guardStatus=null;
let preferences=defaultNarratorPreferences();
/** @param {Partial<import('./ui/narrator-controller.js').NarratorPreferences>} patch */
function updatePreferences(patch){preferences=Object.freeze({...preferences,...patch});clearPrompt();const preview=qs('jh-prompt-preview');if(preview){preview.hidden=true;preview.textContent='';}}
/** @type {ReturnType<typeof import('./ui/map.js').mountWorldMap>|null} */
let worldMap=null;
const narratorBridge=new NarratorBridge(
  ()=>(/** @type {import('./host/adapter-contracts.js').HostRoot} */(globalThis)).SillyTavern?.getContext?.(),
  ()=>{if(preferences.enabled)narratorStatus('Multihog · turn cancelled or interrupted · context cleared');}
);
/** @type {(()=>void)[]} */
const subscriptions=[];
function clearPrompt(){narratorBridge.clear();}

let actionPending=false,gmPending=false,gmHandoff='',narrativeDraftKey='',archiveRequest=0;
/** @type {import('./ui/action-controller.js').ApprovedReview|null} */
let gmReview=null;
/** @type {{cursor:import('./ai/narrative-plan.js').PlanCursor,repo:CampaignRepository,epoch:number}|null} */
let narrativePlan=null;
/** @type {import('./ui/action-controller.js').ApprovedReview|null} */
let planReview=null;
let memoryRequest=0;
/** @type {LogicalRecord|null} */
let memoryRecord=null;
/** @param {LogicalRecord} row */
const planHead=row=>({branchId:row.state.branchId,campaignId:row.state.campaignId,revision:row.state.revision,stateHash:row.stateHash});
function resetPlan(message='No plan staged.'){narrativePlan=null;planReview=null;const el=qs('jh-plan-status');if(el)el.textContent=message;}
function clearNarrativeDrafts(){resetPlan();resetMemory();const p=qs('jh-plan-input'),m=qs('jh-memory-query');if(p)p.value='';if(m)m.value='';}
function resetMemory(){memoryRequest++;memoryRecord=null;const el=qs('jh-memory-output');if(el)el.textContent='Search committed history (current branch only).';}
/** @param {boolean} disabled */
function syncPlanControls(disabled){
  const plan=narrativePlan;
  if(plan&&(!record||plan.repo!==repo||plan.epoch!==session.epoch||plan.cursor.head.stateHash!==record.stateHash||plan.cursor.head.branchId!==record.state.branchId)){if(planReview)clearGMReview('Plan expired. Review again.');resetPlan('Plan expired after campaign change. Previous commits remain.');}
  for(const id of /** @type {const} */ (['jh-plan-manual','jh-plan-ai','jh-memory-search'])){const b=qs(id);if(b)b.disabled=disabled;}
  const next=qs('jh-plan-next'),cancel=qs('jh-plan-discard');if(next)next.disabled=disabled||!narrativePlan||narrativePlan.cursor.index>=narrativePlan.cursor.steps.length||!!planReview;if(cancel)cancel.disabled=disabled||!narrativePlan;
}
function showPlan(){const el=qs('jh-plan-status');if(!el||!narrativePlan)return;const {cursor}=narrativePlan;el.textContent=`${cursor.index}/${cursor.steps.length} steps committed. Each remaining step needs review and confirmation.\n`+cursor.steps.map((step,i)=>`${i<cursor.index?'COMMITTED':i===cursor.index?'NEXT':'PENDING'} ${i+1}. ${step}`).join('\n');}

/** @type {(import('./ai/host-turn.js').TurnAnchor & {epoch:number,repo:CampaignRepository})|null} */
let chatDraft=null;
/** @type {AbortController|null} */
let gmRequest=null;
/** @type {{manager:ChatBranchReconciler<LogicalRecord>,ticket:number,sourceRecord:LogicalRecord|null,request:number}|null} */
let archiveFlight=null;
function abortGMRequest(){gmRequest?.abort();}
function clearChatDraft({clearInput=false}={}){if((chatDraft||clearInput)&&qs('jh-gm-input'))control('jh-gm-input').value='';chatDraft=null;if(qs('jh-gm-source'))control('jh-gm-source').textContent='Manual input · not bound to chat rollback.';}
function hostBusy(){const stop=document.getElementById('stop_but');return hostLifecycle.generating||!!(stop&&stop.getClientRects().length&&getComputedStyle(stop).visibility!=='hidden');}
/** The visible GM entry points must reflect the same current readiness as their
 * handlers. Recompute after asynchronous work; never restore an old enabled state. */
let turnCheck=0;
function syncGMControls(){
  const disabled=!session.mounted||session.suspended||!!session.loadingTicket||actionPending||gmPending||hostBusy()||!record||!repo||!active||!chatGuard;
  for(const id of /** @type {const} */ (['jh-gm-from-chat','jh-gm-chat-review','jh-gm-propose','jh-gm-ai','jh-gm-contract','jh-gm-strategy'])){const button=qs(id);if(button)button.disabled=disabled;}
  const quick=qs('jh-turn-review'),launcher=qs('jianghu-launcher'),check=++turnCheck;
  if(quick&&launcher){
    quick.hidden=true;
    quick.disabled=true;
    delete launcher.dataset.turn;
    launcher.setAttribute('aria-label','Open Jianghu Engine');
    const host=active,manager=chatGuard;
    if(!disabled&&preferences.enabled&&host&&manager&&Array.isArray(host.context?.chat)){
      const text=latestNarratorQuery(host.context.chat.slice(-24)),intent=quickIntent(text);
      if(intent)void captureRecentPlayerTurn(host).then(async draft=>{
        if(draft.text!==text||check!==turnCheck)return;
        await manager.assertUnconsumedTurn(draft);
        if(check!==turnCheck||active!==host||!preferences.enabled||!session.mounted||session.suspended)return;
        quick.textContent='Review last turn · '+intent.label;
        quick.hidden=false;
        quick.disabled=false;
        launcher.dataset.turn=intent.label;
        launcher.setAttribute('aria-label','Open Jianghu to review '+intent.label);
      }).catch(()=>{ /* Unavailable or already consumed turns stay hidden. */ });
    }
  }
  syncFight();
  const train=qs('jh-retreat-run');if(train)train.disabled=disabled;
  syncPlanControls(disabled);
}
/** @type {UIControls|null} */
let controls=null;
/** @type {ReturnType<typeof mountCharacterCreation>|null} */
let characterCreation=null;
/** @type {ReturnType<typeof mountAdventure>|null} */
let adventure=null;
/** @type {ReturnType<typeof mountRpgAdventure>|null} */
let rpgAdventure=null;
/** @type {ReturnType<typeof mountCreatorTools>|null} */
let creatorTools=null;
/** @template {import('./ui/controls.js').ControlId} K @param {K} id */
const qs = id => controls?.find(id)??null;
/** @template {import('./ui/controls.js').ControlId} K @param {K} id */
const control = id => {if(!controls)throw Error('UI_NOT_MOUNTED');return controls.require(id);};
/** @param {string} key */
function attributeControl(key){const id='jh-attr-'+key;if(!isControlId(id))throw Error('UI_ATTRIBUTE_UNKNOWN');const node=control(id);if(!(node instanceof HTMLInputElement))throw Error('UI_ATTRIBUTE_INVALID');return node;}
/** @param {unknown} text */
const safe = text=>String(text??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]??ch));
/** @param {string} p */
const newId = p=>`${p}_${crypto.randomUUID().replaceAll('-','').slice(0,20)}`;
const seed = ()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const panel = ()=>qs('jianghu-panel');
/** @param {string} message */
function status(message,error=false){const el=qs('jianghu-status');if(el){el.className=error?'jh-error':'jh-ok';el.textContent=message;}}
function activate(){
  if(session.mounted){if(session.suspended){session.resume();control("jianghu-launcher").hidden=false;control("jh-injection").checked=false;narratorStatus("Narrator context off");void reload();}return;}
  const launcher=document.createElement('button');launcher.id='jianghu-launcher';launcher.type='button';launcher.setAttribute('aria-label','Open Jianghu Engine');launcher.textContent='江';
  const windowEl=document.createElement('section');windowEl.id='jianghu-panel';windowEl.setAttribute('role','dialog');windowEl.setAttribute('aria-modal','false');windowEl.setAttribute('aria-label','Jianghu Engine');windowEl.hidden=true;
  windowEl.innerHTML=`<div class="jh-head"><h2>Jianghu Engine <small>v${RELEASE_VERSION} · Stories, journeys &amp; cultivation</small></h2><div class="jh-head-buttons"><button type="button" id="jh-overview" aria-label="Back to roleplay overview">Overview</button><button type="button" id="jianghu-close" aria-label="Close panel">✕</button></div></div>
   <div id="jianghu-host" class="jh-muted">Host detection...</div><div id="jianghu-status" role="status" class="jh-muted">Ready.</div>
   <div class="jh-cell">
     <label><input type="checkbox" id="jh-injection"> Share campaign context with narrator</label>
     <p class="jh-muted" id="jh-narrator-link" role="status">Narrator context off</p>
   </div>
   <button type="button" class="jh-primary" id="jh-turn-review" hidden>Review last turn</button>
   <div id="jianghu-state"></div>
   <details id="jh-fight"><summary>Combat · choose one exchange</summary>
    <p class="jh-muted">A live attack can injure or kill. A controlled spar is nonlethal. Each choice resolves one action and any immediate response.</p>
    <label>Available moves <select id="jh-fight-choice"></select></label>
    <button type="button" id="jh-fight-run" disabled>Resolve move</button>
    <p id="jh-fight-result" role="status"></p>
   </details>
   <details id="jh-retreat"><summary>Cultivation · train to a target</summary>
    <label>Target progress (%) <input id="jh-retreat-target" type="number" min="1" max="100" step="1" value="100"></label>
    <p class="jh-muted">Each session advances world time and saves separately. Stops at the target or an interruption. Breakthrough stays manual.</p>
    <div class="jh-btns"><button type="button" id="jh-retreat-run">Train offline</button><button type="button" id="jh-retreat-stop" disabled>Stop after session</button></div>
    <p role="status" id="jh-retreat-result"></p>
   </details>
   <details id="jh-character-setup"><summary>Create a character · choose your story</summary>
   <p class="jh-muted">Begin at the story’s actual location with its items, chosen traits and skills. Review the starting resources before creating your character.</p>
   <label>Character name <input id="jh-character-name" type="text" value="Jianghu Wanderer" maxlength="60" autocomplete="off"></label>
   <label>Story <select id="jh-character-story" aria-label="Character story"></select></label>
   <p id="jh-character-description" class="jh-muted"></p>
   <div class="jh-creation-grid"><label>Starting location <select id="jh-character-location"></select></label><label>Starting area <select id="jh-character-area"></select></label><label>Starting cultivation realm <select id="jh-character-realm"></select></label></div>
   <p id="jh-character-required" class="jh-muted"></p>
   <div id="jh-character-traits"></div>
   <fieldset><legend>Starting skills</legend><p class="jh-muted">Choose up to three skills. Skills begin with their source bonuses and can be trained where supported.</p><div id="jh-character-skills" class="jh-creation-grid"></div></fieldset>
   <fieldset><legend>Starting attributes</legend><p class="jh-muted">Each attribute starts at 8. Spend exactly 28 points; each may be raised to 16. Attributes support skill and technique requirements. The RPG policy also applies bounded combat modifiers; its activation is stated in the creation preview.</p><div id="jh-character-attributes" class="jh-creation-grid"></div><output id="jh-character-budget" aria-live="polite"></output></fieldset>
   <pre id="jh-character-preview" class="jh-result" aria-live="polite"></pre>
   <div class="jh-btns"><button id="jh-character-create" class="jh-primary" type="button" disabled>Create character</button><button id="jh-character-reset" type="button">Restore story defaults</button></div>
   <p class="jh-muted">Story companions and quest rewards are not granted automatically. Available training, encounters and travel depend on the current gameplay systems.</p>
   </details>
   <details id="jh-adventure-panel" open><summary>Your adventure · next steps</summary><div id="jh-adventure-root"></div></details>
   <details id="jh-rpg-adventure-panel"><summary>RPG progression &amp; journeys</summary><div id="jh-rpg-adventure-root"></div></details>
   <details id="jh-creator-panel"><summary>Creator Tools · items &amp; cheats</summary><div id="jh-creator-root"></div></details>
   <nav id="jh-roleplay-nav" aria-label="Jianghu roleplay shortcuts" class="jh-roleplay-nav">
   <button type="button" data-jump="jh-adventure-panel">Adventure</button><button type="button" data-jump="jh-rpg-adventure-panel">Progression &amp; journeys</button><button type="button" data-jump="jh-creator-panel">Creator Tools</button><button type="button" data-jump="jh-gm-panel">Action review</button><button type="button" data-jump="jh-character-sheet">Character</button><button type="button" data-jump="jh-scene-sheet">Scene &amp; NPCs</button><button type="button" data-jump="jh-map-panel">Atlas</button><button type="button" data-jump="jh-source-panel">RPG actions</button><button type="button" data-jump="jh-config-panel">Settings</button></nav>
   <details id="jh-character-sheet"><summary>Character sheet · inventory &amp; cultivation</summary><div id="jh-character-view"></div></details>
   <details id="jh-scene-sheet"><summary>Scene tracker · nearby NPCs &amp; public activity</summary><div id="jh-scene-view"></div><button id="jh-life-enable" type="button" disabled>Enable living world (permanent for this branch)</button><p class="jh-muted">Attach a source profile first if desired; this activation is a committed action.</p><select id="jh-life-npc" aria-label="Observe nearby NPC"></select><button id="jh-life-observe" type="button" disabled>Observe activity (1 tick)</button><pre id="jh-life-view" class="jh-result jh-muted" aria-live="polite"></pre><button id="jh-rel-enable" type="button" disabled>Enable NPC appointments</button><div class="jh-btns"><button id="jh-rel-request" type="button" disabled>Request appointment with selected NPC</button><button id="jh-rel-keep" type="button" disabled>Keep appointment</button></div><pre id="jh-rel-view" class="jh-result jh-muted" aria-live="polite"></pre><div class="jh-btns"><button type="button" data-jump="jh-npc-panel">Meet nearby NPCs</button><button type="button" data-jump="jh-social-panel">Social approaches</button></div></details>
   <details id="jh-worldpulse-panel"><summary>Living World · authored NPC presence (M3)</summary><div id="jh-worldpulse" class="jh-result jh-muted">World time has not advanced.</div></details>
   <details id="jh-npc-panel"><summary>NPC local routines & meeting memory · M3.2</summary>
   <p class="jh-muted">Simulated local activity only. No new canon, quests, faction politics, relationships, or cross-location travel. A meeting records familiarity, not NPC affection or consent.</p>
   <div id="jh-local-roster" class="jh-result jh-muted" aria-live="polite">Create a campaign to see nearby authored people.</div>
   </details>
   <details id="jh-factions-panel"><summary>Spirit Stones & faction patronage · M3.3</summary>
   <p class="jh-muted">Player-confirmed gifts to public NPCs currently in the same area. Faction patronage is a bounded simulation of recorded support, NOT official NPC approval, political control or a mutable Face trait. No invented faction treasury.</p>
   <label>Nearby recipient <select id="jh-gift-recipient" aria-label="Gift recipient" disabled><option>No nearby NPC</option></select></label>
   <label>Spirit Stones (1–1000) <input id="jh-gift-amount" type="number" value="20" min="1" max="1000" step="1" aria-label="Gift amount"></label>
   <div class="jh-btns"><button id="jh-gift-stones" disabled>Give Spirit Stones (confirmed action)</button></div>
   <pre class="jh-result jh-muted" id="jh-economy-summary">No campaign economy recorded.</pre>
   </details>
   <details id="jh-social-panel"><summary>Local social approaches · M3.4</summary>
   <p class="jh-muted">You must meet the public, co-located NPC first. This engine-simulated response records only conversational opportunity, never approval, quests, faction membership, secrets, or binding NPC consent. Each approach costs 1 tick and has a 4-tick per-NPC cooldown.</p>
   <label>Known nearby NPC <select id="jh-social-recipient" aria-label="Social approach recipient" disabled><option>Meet an NPC first</option></select></label>
   <label>Conversation topic <select id="jh-social-topic" aria-label="Social topic"><option value="greeting">Greeting</option><option value="local_guidance">Ask for local guidance</option><option value="trade">Ask about trade</option><option value="audience">Request an audience</option></select></label>
   <div class="jh-btns"><button id="jh-social-approach" disabled>Approach NPC (1 tick)</button></div>
   <pre id="jh-social-summary" class="jh-result jh-muted" aria-live="polite">No social evidence recorded.</pre>
   </details>
   <details id="jh-intelligence-panel"><summary>Public reports, intents & trade offers · M3.5</summary>
   <p class="jh-muted">Reports reference local public events only. NPC-to-NPC relays are marked as simulations; neither a report nor an intent proves belief, dialogue, agreement or hidden knowledge. Trade offers never transfer currency or grant items.</p>
   <label>Report recipient (met NPC nearby) <select id="jh-news-recipient" disabled><option>Meet a nearby NPC first</option></select></label>
   <label>Observed public activity <select id="jh-news-pulse" disabled><option>Wait for a local public pulse</option></select></label>
   <div class="jh-btns"><button id="jh-share-report" disabled>Share public report (1 tick)</button></div>
   <pre id="jh-news-summary" class="jh-result jh-muted" aria-live="polite">No player-shared public reports.</pre>
   <pre id="jh-npc-intents" class="jh-result jh-muted">No local NPC intent hints.</pre>
   <label>Merchant (met and trade discussed) <select id="jh-trade-recipient" disabled><option>Discuss trade first</option></select></label>
   <label>Listed starter item <select id="jh-trade-item" disabled><option>No item</option></select></label>
   <label>Quantity <input type="number" id="jh-trade-quantity" min="1" max="10" step="1" value="1"></label>
   <label>Offered Spirit Stones <input type="number" id="jh-trade-offer" min="1" max="3000" step="1" value="20"></label>
   <div class="jh-btns"><button id="jh-negotiate" disabled>Record offer (1 tick, no purchase)</button></div>
   <pre id="jh-trade-summary" class="jh-result jh-muted" aria-live="polite">No trade offers recorded.</pre>
   </details>
   <details id="jh-reconcile-panel"><summary>Chat history · branch-safe rollback (M3.1)</summary>
   <p class="jh-muted">Committed GM actions imported from chat follow the observed message history. An edit/swipe to a proven earlier message creates a new branch at the last valid revision. Old branches are preserved. If the old transcript is no longer accessible, the engine pauses automatic reconciliation instead of guessing.</p>
   <div id="jh-reconcile-result" class="jh-result jh-muted">No chat binding verified yet.</div>
   <div class="jh-btns"><button id="jh-reconcile-now">Sync chat timeline</button></div>
   <label>Preserved older branch <select id="jh-archive-select" disabled><option>No archived branches</option></select></label>
   <div class="jh-btns"><button id="jh-export-archive" disabled>Export preserved branch</button></div>
   </details>
   <label>Authored starting location <select id="jh-start-location"><option value="Amber Brew Village">Amber Brew Village · peaceful start</option><option value="Spirit Herb Market">Spirit Herb Market · trade start</option><option value="Azure Summit">Azure Summit · cultivation start</option></select></label>
   <div class="jh-btns"><button id="jh-create" class="jh-primary">New campaign</button><button id="jh-refresh">Refresh</button><button id="jh-export">Export save</button><button id="jh-optimize-save" title="Compress legacy history after verifying replay">Optimize history</button><button id="jh-import">Import save</button><input id="jh-file" type="file" accept=".json,application/json" hidden></div>
   <details open><summary>Manual RPG actions — offline rules</summary><div class="jh-btns" id="jh-actions">
   <button data-kind="MEDITATE" data-payload="{}">Meditate</button>
   <button data-kind="WAIT" data-payload='{"ticks":1}'>Wait 1 tick</button>
   <button data-kind="BREAKTHROUGH" data-payload="{}">Breakthrough</button>

   <button data-kind="PURCHASE" data-payload='{"itemId":"training_herb","quantity":1}'>Buy training herb</button>
   <button data-kind="USE_ITEM" data-payload='{"itemId":"training_herb"}'>Use training herb</button>
   </div></details>
   <details id="jh-gm-panel"><summary>Action review · gameplay &amp; Creator requests</summary>
   <p class="jh-muted">Write one action in Indonesian/English or paste JSON. Local review uses no AI. Interpret with AI uses your active host connection only if local parsing fails; your action and limited public game context are sent to that model. Review before confirming.</p>
   <p id="jh-gm-source" class="jh-muted">Manual input · not bound to chat rollback.</p>
   <textarea id="jh-gm-input" rows="3" maxlength="16384" placeholder="meditasi | minta audiensi dengan NPC | kumpulkan herbal | racik pil penyembuh | JSON" aria-label="Untrusted GM proposal"></textarea>
   <label>AI context <select id="jh-gm-strategy" aria-label="GM context strategy"><option value="adaptive">Adaptive (focused)</option><option value="wide">Wide (reviewed discovery)</option></select></label>
   <p class="jh-muted">Adaptive selects relevant action families. Use Wide if an unusual action is missing. For AI-assisted edits use Creator Tools or prefix the request with cheat: (review only here).</p>
   <div class="jh-btns"><button id="jh-gm-from-chat">Use latest player message</button><button id="jh-gm-chat-review">Review latest player message with AI if needed</button><button id="jh-gm-propose">Review proposal (dry-run)</button><button id="jh-gm-ai">Interpret with AI &amp; review</button><button id="jh-gm-stop" disabled>Discard pending AI result</button><button id="jh-gm-contract">Show compact GM prompt</button></div>
   <pre class="jh-result" id="jh-gm-output" aria-live="polite">No proposal staged.</pre>
   <div class="jh-btns"><button id="jh-gm-confirm" class="jh-primary" disabled>Confirm & commit</button><button id="jh-gm-cancel" disabled>Discard proposal</button><button id="jh-gm-copy" disabled>Copy result for narrator</button></div>
   <details><summary>Multi-step plan (manual session)</summary>
   <p class="jh-muted">Enter 2–4 separate actions, one per line, or ask AI to suggest steps from a goal. Suggestions do not execute. Review and confirm each step against the current state; earlier confirmed steps are not undone by cancellation. Plans are not bound to chat rollback or saved.</p>
   <textarea id="jh-plan-input" rows="4" maxlength="1204" aria-label="Plan steps or goal" placeholder="wait 2 ticks&#10;meditate"></textarea>
   <div class="jh-btns"><button id="jh-plan-manual">Load manual plan</button><button id="jh-plan-ai">Suggest plan with AI</button><button id="jh-plan-next" disabled>Review next step (AI if needed)</button><button id="jh-plan-discard" disabled>Discard plan</button></div>
   <pre class="jh-result" id="jh-plan-status" aria-live="polite">No plan staged.</pre></details>
   <details><summary>Narrative memory · committed history</summary><p class="jh-muted">Player journal, not NPC knowledge. Search the last 64 revisions in this branch or leave blank for recent events. Creator edits are labelled; invented dialogue is not stored as fact.</p><input id="jh-memory-query" maxlength="256" aria-label="Search narrative memory" placeholder="NPC name, quest, action…"/><button id="jh-memory-search">Search committed history</button><pre id="jh-memory-output" class="jh-result" aria-live="polite">Search committed history (current branch only).</pre></details>
   <p class="jh-muted">Review creates a preview; Confirm applies it. Creator Auto uses the separate Apply creator request button. NO_ACTION, invalid or cancelled results do not advance state. Cancel discards the result; the host request may still finish and incur cost. Enable narrator injection and use the host’s normal generation after confirming.</p>
   </details>
   <details id="jh-public-events"><summary>Public world opportunities</summary><p class="jh-muted">Timed public rumors only. No forced encounter, reward or canon event completion. Future thresholds after activation.</p><button id="jh-events-enable" type="button">Enable timed world opportunities</button><pre id="jh-events-view" class="jh-result jh-muted"></pre></details><details id="jh-contract-panel"><summary>Local jobs · earn Spirit Stones</summary><p class="jh-muted">Jianghu contracts, not authored quests. Enable living world and meet the issuer. Reward only after objective and collection.</p><div id="jh-contract-options" aria-live="polite"></div></details><details id="jh-map-panel"><summary>World map · region / location / area routes</summary><div id="jh-character-departure" class="jh-result" hidden><p id="jh-character-departure-status"></p><button id="jh-character-depart" type="button">Begin journey to Amber Brew Village</button></div><div id="jh-transit" class="jh-result"><p>Local hub transit (not authored roads)</p><div id="jh-transit-options"></div><div id="jh-walking-options"></div></div><div id="jh-map-root"></div></details>
   <details id="jh-source-panel"><summary>Source Systems · main campaign RPG</summary>
   <p class="jh-muted">World-backed source catalog, equipment, ability resource costs, and player quest notes use the SAME CampaignRepository journal. Source item slots are a separate catalog namespace from starter-shop inventory. Pilot combat effects are explicit actions below. No automatic teleport, NPC approval or reward. Only explicitly mapped quest conditions can complete a quest.</p>
   <div id="jh-source-setup">
   <label>Story start <select id="jh-source-start" aria-label="Story start"></select></label>
   <label>Selected source traits (exact names separated by |) <input id="jh-source-traits" placeholder="Optional source traits" /></label>
   <label>Selected source skills (exact names separated by |) <input id="jh-source-skills" placeholder="Optional source skills" /></label>
   <div class="jh-btns"><button id="jh-source-attach" type="button">Attach story profile (revision 0 only)</button></div>
   </div>
   <div id="jh-source-active" hidden>
   <fieldset id="jh-source-attributes-box"><legend>Character creation attributes (source-backed · one allocation)</legend>
   <p class="jh-muted">World rule: each starts at 8; distribute exactly 28 points, maximum 16 each. Source attributes affect source ability requirements, not legacy attack/defense.</p>
   <div class="jh-grid" id="jh-source-attribute-fields">
   <label>body <input id="jh-attr-body" type="number" min="8" max="16" step="1" value="13"></label>
   <label>agility <input id="jh-attr-agility" type="number" min="8" max="16" step="1" value="13"></label>
   <label>endurance <input id="jh-attr-endurance" type="number" min="8" max="16" step="1" value="13"></label>
   <label>spirit <input id="jh-attr-spirit" type="number" min="8" max="16" step="1" value="13"></label>
   <label>comprehension <input id="jh-attr-comprehension" type="number" min="8" max="16" step="1" value="13"></label>
   <label>presence <input id="jh-attr-presence" type="number" min="8" max="16" step="1" value="11"></label>
   </div>
   <output id="jh-source-budget" aria-live="polite">Points remaining: 0</output>
   <button id="jh-source-assign-attributes" type="button">Allocate 28 starting points (one time)</button>
   <pre id="jh-source-attribute-summary" class="jh-result jh-muted"></pre></fieldset>
   <label>Convert source Spirit Stones into wallet (1:1, irreversible on this branch) <input id="jh-source-stone-quantity" type="number" min="1" step="1" value="1"></label>
   <div class="jh-btns"><button id="jh-source-redeem" type="button">Redeem owned stones</button></div>
   <label>Owned equippable item <select id="jh-source-item" aria-label="Source item"></select></label>
   <div class="jh-btns"><button id="jh-source-equip">Equip source item</button></div>
   <label>Equipped slot <select id="jh-source-slot" aria-label="Equipped source slot"></select></label>
   <div class="jh-btns"><button id="jh-source-unequip">Unequip</button></div>
   <pre id="jh-source-bonuses" class="jh-result jh-muted">No source equipment bonuses projected.</pre>
   <fieldset id="jh-source-practice-box"><legend>Skill practice · M8.2C</legend>
   <p class="jh-muted">Four original skills; extended theoretical practice requires character progression enabled. One session advances 8 ticks; 50 XP before cap. No currency or item consumption. Character XP requires explicit progression activation.</p>
   <label>Practice skill <select id="jh-source-practice-skill"></select></label>
   <button id="jh-source-practice" type="button">Practice selected skill</button>
   <pre id="jh-source-practice-summary" class="jh-result jh-muted"></pre></fieldset>
   <fieldset><legend>Mortal cultivation · M8.2C</legend><p class="jh-muted">Opt-in after legacy Foundation breakthrough and character progression. Train Qi Circulation, meditate, then refine. Major advancement consumes a starter spirit pill and may fail. No ascension.</p><button id="jh-cultivation-begin" type="button">Enable mortal substages</button><button id="jh-cultivation-advance" type="button">Attempt cultivation advancement</button><pre id="jh-cultivation-status" class="jh-result jh-muted"></pre></fieldset><fieldset id="jh-source-progression-box"><legend>Character progression · M7.3</legend>
   <p class="jh-muted">Optional upgrade after starting attribute allocation. Earned base skill levels determine XP; bonuses do not. Existing trained levels count on activation. No quest or combat rewards.</p>
   <button id="jh-source-progress-enable" type="button">Enable character progression</button>
   <pre id="jh-source-progress-summary" class="jh-result jh-muted"></pre>
   <label>Learnable technique (permanent requirements) <select id="jh-source-learn-ability"></select></label>
   <button id="jh-source-learn" type="button">Learn for 1 ability point</button>
   <label>Increase base attribute <select id="jh-source-increase-attribute"></select></label>
   <button id="jh-source-increase" type="button">Increase for 1 attribute point</button>
   </fieldset>
   <label>Learned source ability <select id="jh-source-ability" aria-label="Learned source ability"></select></label>
   <div class="jh-btns"><button id="jh-source-cast">Use ability cost/cooldown only</button></div>
   <fieldset id="jh-source-combat-box"><legend>Ability effects &amp; realm combat · M8.2D3</legend><button id="jh-power-enable" type="button">Enable realm combat hierarchy (permanent for this branch)</button><p id="jh-power-status" class="jh-muted"></p><button id="jh-discipline-enable" type="button">Enable equipment discipline (permanent for this branch)</button><p id="jh-discipline-status" class="jh-muted"></p>
   <p class="jh-muted">Qi Ward: 12 HP absorption on one incoming hit, expires after 5 ticks. Qi Burst: targeted strike, +8 damage and up to 8 meridian loss on hit. Local balancing, not upstream formulas. Qi Reinforcement reduces incoming attack damage by 3 for 3 ticks. Qi Healing Circulation restores up to 16 HP and 8 meridian (self). Ice Prison Bind blocks target movement for 4 ticks on hit. Qi Infusion Strike: +7 damage on hit (no armor bypass yet). Emergency Meridian Reset: restores up to 4 meridian. Typed combat requires realm hierarchy: Flame Palm Strike and Flame Blade apply burn (3 HP/tick, 3 ticks); Frozen Star Slash applies frost (2 meridian/tick, 3 ticks). Same status refreshes, fire can thaw Ice Prison Bind; no upward status or remote effect. Additional mapped techniques are available in RPG progression &amp; journeys; unmapped techniques remain cost/cooldown only.</p>
   <label>Local target <select id="jh-combat-target"></select></label>
   <div class="jh-btns"><button id="jh-combat-cast" type="button">Cast selected combat ability</button><button id="jh-equipped-attack" type="button">Attack with equipped source sword</button><button id="jh-combat-spar" type="button">NPC attacks player · can injure or kill</button></div>
   <pre id="jh-combat-summary" class="jh-result jh-muted"></pre></fieldset>
   <fieldset><legend>Source pill shop · local retail pilot</legend><p class="jh-muted">Noh Su-Ah at Spirit Herb Market / Main Market. Meet her and discuss trade first. Stock and prices are Jianghu rules, not authored listings. Optional replenishment every 64 ticks.</p><button id="jh-restock-enable" type="button">Enable periodic replenishment (permanent for branch)</button><button id="jh-shop-compact" type="button" disabled>Compact purchase ledger (permanent for branch)</button><p id="jh-restock-status" class="jh-muted"></p><label>Item <select id="jh-source-shop-item"></select></label><label>Quantity <input id="jh-source-shop-qty" type="number" min="1" max="3" step="1" value="1"></label><button id="jh-source-shop-buy" type="button">Buy with Spirit Stones</button><pre id="jh-source-shop-status" class="jh-result jh-muted" aria-live="polite"></pre></fieldset>
   <fieldset><legend>Local gathering &amp; alchemy</legend><p class="jh-muted">Spring Path: gather herbs (5 Qi, 4 ticks, 16 tick cooldown); refine one Healing Qi Pill (10 Qi, 8 ticks, Alchemy level 1 and equipped cauldron). Sell herbs to Noh Su-Ah for 3 stones from shop receipts only.</p><button id="jh-production-enable" type="button">Enable production</button><button id="jh-herb-gather" type="button">Gather herbs</button><button id="jh-pill-craft" type="button">Refine healing pill</button><button id="jh-herb-sell" type="button">Sell herbs</button><button id="jh-produced-buy" type="button">Buy merchant-refined pill</button><pre id="jh-production-status" class="jh-result jh-muted" aria-live="polite"></pre></fieldset>
   <fieldset><legend>Local faction supply fund</legend><p class="jh-muted">Optional: Celestial Pill Tower procurement from Noh Su-Ah. Explicit contributions fund purchases at WORK boundaries. No retroactive funds, allegiance or canon treasury. Refined pill prices vary with stock.</p><button id="jh-supply-enable" type="button" disabled>Enable faction supply</button><label>Contribution (Spirit Stones)<input id="jh-supply-amount" type="number" min="1" max="1000" step="1" value="15"></label><button id="jh-supply-contribute" type="button" disabled>Contribute to supply fund</button><pre id="jh-supply-status" class="jh-result jh-muted" aria-live="polite"></pre></fieldset>
   <fieldset><legend>Source recovery pills</legend><p class="jh-muted">Consume one owned source pill. Restores HP or Qi from source values; no effect at cap, no starter inventory use.</p><label>Owned pill <select id="jh-source-consumable"></select></label><button id="jh-source-consume" type="button">Consume selected pill</button></fieldset>
   <label>Starter quest <select id="jh-source-quest" aria-label="Source quest"></select></label>
   <div class="jh-btns"><button id="jh-source-track">Track quest</button><button id="jh-source-untrack">Untrack quest</button></div>
   <div id="jh-canon-quest-status" class="jh-result jh-muted"></div><button id="jh-canon-quest-accept" type="button" hidden>Review canon quest acceptance</button>
   <fieldset id="jh-narrative-review" hidden><legend>Player-adjudicated narrative resolution</legend><p id="jh-narrative-status" class="jh-muted"></p><label>Evidence summary (player attestation, not engine proof) <input id="jh-narrative-note" maxlength="160" /></label><label><input id="jh-narrative-confirm" type="checkbox" /> I reviewed the story outcome; no mechanical reward or event execution.</label><div class="jh-btns"><button id="jh-narrative-attest" type="button" disabled>Record player attestation</button><button id="jh-narrative-retract" type="button" disabled>Retract attestation</button></div></fieldset>
   <label>Player observation <input id="jh-source-note" maxlength="160" placeholder="Player note (unverified)"></label>
   <div class="jh-btns"><button id="jh-source-note-add">Record note</button></div>
   <label>Recorded note <select id="jh-source-note-select" aria-label="Recorded source note"></select></label>
   <div class="jh-btns"><button id="jh-source-note-retract">Retract note</button></div>
   </div>
   <pre id="jh-source-summary" class="jh-result jh-muted" aria-live="polite">Create a campaign to enable source-backed actions.</pre>
   </details>
   <details><summary>Lorebook / world references</summary>
   <p class="jh-muted">The world is supplied from your JSON. Public lorebooks are exported separately. GM-private secrets are never searched or injected by this panel.</p>
   <input id="jh-search" type="search" placeholder="Search character, sect, place, ability..." aria-label="Search Jianghu world"/>
   <div id="jh-world-results" class="jh-result jh-muted">Enter a search phrase (two characters or more).</div>
   </details>
   <details id="jh-config-panel"><summary>Configuration & diagnostics</summary>
   <label><input type="checkbox" id="jh-public-lore"> Include matching public lore when needed (no GM secrets)</label>
   <label><input type="checkbox" id="jh-ambient"> Include local world hints and query-matched history (optional; costs prompt budget)</label>
   <label>Context profile <select id="jh-context-profile" aria-label="Narrator context profile"><option value="ultra" selected>Ultra · adaptive minimal context</option><option value="lean">Lean · contextual details</option><option value="balanced">Balanced · full compatibility</option></select></label>
   <label>Context ceiling <select id="jh-token-budget"><option value="120">120 estimate units*</option><option value="180" selected>180 estimate units*</option><option value="240">240 estimate units*</option><option value="360">360 estimate units*</option><option value="600">600 estimate units*</option></select></label>
   <p class="jh-muted">Narrative style (session only; no mechanical effects or extra AI calls). Defaults preserve existing prompts. Style is omitted if context is too tight.</p>
   <label>Tone <select id="jh-style-tone"><option value="default">Default</option><option value="grounded">Grounded</option><option value="lyrical">Lyrical</option><option value="humorous">Light humor</option><option value="solemn">Solemn</option></select></label>
   <label>Focus <select id="jh-style-focus"><option value="default">Default</option><option value="character">Characters</option><option value="exploration">Exploration</option><option value="daily">Daily life</option><option value="cultivation">Cultivation</option></select></label>
   <label>Pacing <select id="jh-style-pacing"><option value="default">Default</option><option value="slow">Unhurried</option><option value="balanced">Balanced</option><option value="fast">Concise progression</option></select></label>
   <label>Narrative latitude <select id="jh-style-latitude"><option value="default">Default</option><option value="player">Player-led</option><option value="collaborative">Collaborative flavor</option><option value="surprise">Optional surprises</option></select></label>
   <p class="jh-muted">*Conservative UTF-8 byte estimate, not model-specific tokenizer count. No extra API calls.</p>
   <p class="jh-muted">GM AI review remains opt-in per click; there is no automatic AI model request. Source-bound GM commits can fork safely after a verified chat edit or swipe. Real device event compatibility remains unverified.</p>
   <div class="jh-btns"><button id="jh-preview-context">Preview narrator context & cost</button></div><pre class="jh-result" id="jh-prompt-preview" hidden></pre>
   <pre class="jh-result" id="jh-diagnostics"></pre>
   <button id="jh-native-preflight" type="button">Run native preflight (read-only)</button>
   <p class="jh-muted">Checks host APIs, Web Crypto and storage readback. No campaign writes, AI calls or private chat data in report. Not native certification.</p>
   <pre class="jh-result" id="jh-native-report" aria-live="polite" hidden></pre>
   <button id="jh-native-download" type="button" disabled>Download preflight JSON</button>
   <button id="jh-verify">Verify event replay</button>
   <button id="jh-recover-index" type="button">Recover missing command indexes</button>
   <p class="jh-muted">Audits the entire active branch before repairing missing indexes. Does not replay actions or overwrite conflicting indexes. Refresh after recovery.</p>
   </details>`;
  const mountedControls=new UIControls(windowEl,launcher);
  document.body.append(launcher,windowEl);controls=mountedControls;session.mount();syncGMControls();
  characterCreation=mountCharacterCreation({require:control,onCreate:createCharacter});
  adventure=mountAdventure(control('jh-adventure-root'),{onAction:action});
  rpgAdventure=mountRpgAdventure(control('jh-rpg-adventure-root'),{onAction:action,getStatus:rpgAdventureStatus});
  creatorTools=mountCreatorTools(control('jh-creator-root'),{onAction:action,getStatus:rpgAdventureStatus,onAgentRequest:runCreatorRequest,onStoryDesign:runEventDesigner});
  const jumpTargets=new Set(['jh-creator-panel','jh-rpg-adventure-panel','jh-character-setup','jh-adventure-panel','jh-contract-panel','jh-gm-panel','jh-character-sheet','jh-scene-sheet','jh-map-panel','jh-source-panel','jh-config-panel','jh-npc-panel','jh-social-panel']);
  windowEl.addEventListener('click',e=>{const id=delegatedButton(e,'button[data-jump]')?.dataset.jump;if(!id||!jumpTargets.has(id)||!isControlId(id))return;const target=qs(id);if(!(target instanceof HTMLDetailsElement))return;target.open=true;target.querySelector('summary')?.focus({preventScroll:true});target.scrollIntoView({block:'start'});});
  renderRoleplay();
  launcher.addEventListener('click',async()=>{windowEl.hidden=!windowEl.hidden;if(!windowEl.hidden)await reload();});
  control('jh-overview').addEventListener('click',()=>{windowEl.scrollTop=0;});
  control('jianghu-close').addEventListener('click',()=>{windowEl.hidden=true;launcher.focus();});
  control('jh-refresh').addEventListener('click',reload);
  const sourceStarts=control('jh-source-start');
  for(const name of Object.keys(REGISTRY.storyStarts).sort())sourceStarts.add(new Option(name,name));
  control('jh-source-attach').addEventListener('click',()=>{
    const names=/** @param {'jh-source-traits'|'jh-source-skills'} id */ id=>control(id).value.split('|').map(v=>v.trim()).filter(Boolean);
    return action('SOURCE_ATTACH',{storyStart:sourceStarts.value,traits:names('jh-source-traits'),skills:names('jh-source-skills')});
  });
  const updateBudget=()=>{
    const keys=REGISTRY.settings.attributeNames;
    const values=keys.map(k=>Number(attributeControl(k).value));
    const valid=values.every(n=>Number.isSafeInteger(n)&&n>=8&&n<=16);
    const remaining=28-values.reduce((n,v)=>n+(v-8),0);
    control('jh-source-budget').textContent=valid?`Points remaining: ${remaining}`:'Attributes must be 8–16.';
    const allocated=Boolean(record?.state?.sourceSystems?.attributeAllocation);
    control('jh-source-assign-attributes').disabled=allocated||!valid||remaining!==0||actionPending||gmPending;
  };
  for(const key of REGISTRY.settings.attributeNames)attributeControl(key).addEventListener('input',updateBudget);
  updateBudget();
  control('jh-source-assign-attributes').addEventListener('click',()=>{
    /** @type {Record<string,number>} */
    const attrs={};
    for(const key of REGISTRY.settings.attributeNames){
      const raw=attributeControl(key).value;
      if(!/^\d+$/.test(raw))return status('All attributes must be whole numbers.',true);
      attrs[key]=Number(raw);
    }
    return action('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});
  });
  control('jh-source-redeem').addEventListener('click',()=>{
    const raw=control('jh-source-stone-quantity').value;
    if(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw)))return status('Enter a whole number of Spirit Stones.',true);
    return action('SOURCE_REDEEM_STONES',{quantity:Number(raw)});
  });
  control('jh-source-equip').addEventListener('click',()=>action('SOURCE_EQUIP',{itemId:control('jh-source-item').value}));
  control('jh-source-unequip').addEventListener('click',()=>action('SOURCE_UNEQUIP',{slot:control('jh-source-slot').value}));
  control('jh-source-practice').addEventListener('click',()=>{const name=control('jh-source-practice-skill').value;return action(GENERALIZED_SKILLS.includes(name)?'SOURCE_TRAIN_GENERALIZED':EXTENDED_SKILLS.includes(name)?'SOURCE_TRAIN_EXTENDED':'SOURCE_TRAIN_SKILL',{name});});
  control('jh-cultivation-begin').addEventListener('click',()=>action('CULTIVATION_BEGIN',{}));
  control('jh-cultivation-advance').addEventListener('click',()=>action('CULTIVATION_ADVANCE',{}));
  control('jh-source-practice-skill').addEventListener('change',()=>renderSource(record?.state??null));
  control('jh-source-progress-enable').addEventListener('click',()=>action('SOURCE_ENABLE_PROGRESSION',{}));
  control('jh-source-learn').addEventListener('click',()=>action('SOURCE_LEARN_ABILITY',{name:control('jh-source-learn-ability').value}));
  control('jh-source-increase').addEventListener('click',()=>action('SOURCE_INCREASE_ATTRIBUTE',{attribute:control('jh-source-increase-attribute').value}));
  control('jh-source-cast').addEventListener('click',()=>action('SOURCE_ACTIVATE_ABILITY',{name:control('jh-source-ability').value}));
  control('jh-source-ability').addEventListener('change',()=>renderSource(record?.state??null));
  control('jh-life-observe').addEventListener('click',()=>action('WORLD_LIFE_OBSERVE',{npc:control('jh-life-npc').value}));
  control('jh-rel-enable').addEventListener('click',()=>action('RELATIONSHIPS_ENABLE',{}));
  control('jh-rel-request').addEventListener('click',()=>action('NPC_APPOINTMENT_REQUEST',{npc:control('jh-life-npc').value}));
  control('jh-rel-keep').addEventListener('click',()=>action('NPC_APPOINTMENT_KEEP',{npc:control('jh-life-npc').value}));
  control('jh-life-enable').addEventListener('click',()=>action('WORLD_LIFE_ENABLE',{}));
  control('jh-discipline-enable').addEventListener('click',()=>action('COMBAT_DISCIPLINE_ENABLE',{}));
  control('jh-power-enable').addEventListener('click',()=>action('COMBAT_POWER_ENABLE',{}));
  control('jh-combat-cast').addEventListener('click',()=>{const name=control('jh-source-ability').value;return action('COMBAT_CAST',combatEffect(name)?.target==='self'?{name}:{name,targetId:control('jh-combat-target').value});});
  for(const [id,kind] of /** @type {const} */ ([['jh-production-enable','PRODUCTION_ENABLE'],['jh-herb-gather','HERB_GATHER'],['jh-pill-craft','PILL_CRAFT'],['jh-herb-sell','HERB_SELL'],['jh-produced-buy','PRODUCED_PILL_BUY']]))control(id).addEventListener('click',()=>action(kind,{}));
  control('jh-supply-enable').addEventListener('click',()=>action('FACTION_SUPPLY_ENABLE',{}));
  control('jh-supply-contribute').addEventListener('click',()=>action('FACTION_SUPPLY_CONTRIBUTE',{amount:Number(control('jh-supply-amount').value)}));
  control('jh-supply-amount').addEventListener('input',()=>renderSource(record?.state??null));
  control('jh-restock-enable').addEventListener('click',()=>action('SHOP_RESTOCK_ENABLE',{}));
  control('jh-shop-compact').addEventListener('click',()=>action('SHOP_LEDGER_COMPACT',{}));
  control('jh-source-shop-buy').addEventListener('click',()=>action('SOURCE_PURCHASE_ITEM',{merchant:SHOP_MERCHANT,itemId:control('jh-source-shop-item').value,quantity:Number(control('jh-source-shop-qty').value)}));
  for(const id of /** @type {const} */ (['jh-source-shop-item','jh-source-shop-qty']))control(id).addEventListener('change',()=>renderSource(record?.state??null));
  control('jh-source-shop-qty').addEventListener('input',()=>renderSource(record?.state??null));
  control('jh-source-consume').addEventListener('click',()=>action('SOURCE_CONSUME_ITEM',{itemId:control('jh-source-consumable').value}));
  control('jh-source-consumable').addEventListener('change',()=>renderSource(record?.state??null));
  control('jh-equipped-attack').addEventListener('click',()=>action('COMBAT_EQUIPPED_ATTACK',{targetId:control('jh-combat-target').value}));
  control('jh-combat-spar').addEventListener('click',()=>action('ATTACK',{targetId:'pc_001',techniqueId:'basic_sword'},'npc_001'));
  control('jh-source-track').addEventListener('click',()=>action('SOURCE_TRACK_QUEST',{questId:control('jh-source-quest').value}));
  control('jh-source-untrack').addEventListener('click',()=>action('SOURCE_UNTRACK_QUEST',{questId:control('jh-source-quest').value}));
  control('jh-canon-quest-accept').addEventListener('click',()=>{const v=canonicalQuestView(record?.state);if(!v?.ready||gmPending||actionPending||session.suspended||session.loadingTicket)return;clearChatDraft();clearGMReview();gmHandoff='';control('jh-gm-input').value='accept canon quest '+v.questId;control('jh-gm-panel').open=true;control('jh-gm-panel').scrollIntoView({block:'start'});void reviewGMAction(false);});
  control('jh-source-quest').addEventListener('change',()=>{control('jh-narrative-note').value='';control('jh-narrative-confirm').checked=false;renderSource(record?.state??null);});
  for(const id of /** @type {const} */ (['jh-narrative-note','jh-narrative-confirm']))control(id).addEventListener('input',()=>renderSource(record?.state??null));
  control('jh-narrative-attest').addEventListener('click',()=>{if(!control('jh-narrative-confirm').checked||control('jh-narrative-attest').disabled)return;const note=control('jh-narrative-note').value.trim(),questId=control('jh-source-quest').value;control('jh-narrative-confirm').checked=false;control('jh-narrative-note').value='';void action('NARRATIVE_QUEST_ATTEST',{questId,note});});
  control('jh-narrative-retract').addEventListener('click',()=>{if(control('jh-narrative-retract').disabled)return;control('jh-narrative-confirm').checked=false;control('jh-narrative-note').value='';void action('NARRATIVE_QUEST_RETRACT',{questId:control('jh-source-quest').value});});
  control('jh-source-note-retract').addEventListener('click',()=>action('SOURCE_RETRACT_OBSERVATION',{noteId:control('jh-source-note-select').value}));
  control('jh-source-note-add').addEventListener('click',()=>action('SOURCE_RECORD_OBSERVATION',{
    questId:control('jh-source-quest').value,kind:'OTHER',text:control('jh-source-note').value
  }));

  control('jh-reconcile-now').addEventListener('click',reload);
  control('jh-gift-stones').addEventListener('click',async()=>{
    const recipient=control('jh-gift-recipient').value,raw=control('jh-gift-amount').value;
    const amount=Number(raw);
    if(!recipient||!/^\d+$/.test(raw)||!Number.isSafeInteger(amount)||amount<1||amount>1000){status('Choose a present NPC and an amount of 1–1000.',true);return;}
    if(!actionPending&&!gmPending)await action('GIFT_SPIRIT_STONES',{name:recipient,amount});
  });
  control('jh-social-approach').addEventListener('click',async()=>{
    const name=control('jh-social-recipient').value,topic=control('jh-social-topic').value;
    if(!name||!SOCIAL_TOPICS.includes(topic)){status('Meet a nearby NPC and choose a valid topic.',true);return;}
    if(!actionPending&&!gmPending)await action('SOCIAL_APPROACH',{name,topic});
  });
  control('jh-share-report').addEventListener('click',async()=>{
    const name=control('jh-news-recipient').value,pulseId=control('jh-news-pulse').value;
    if(!name||!pulseId){status('Select a witnessed local report and a met recipient.',true);return;}
    if(!actionPending&&!gmPending)await action('SHARE_PUBLIC_REPORT',{name,pulseId});
  });
  control('jh-negotiate').addEventListener('click',async()=>{
    const name=control('jh-trade-recipient').value,itemId=control('jh-trade-item').value;
    const rawQuantity=control('jh-trade-quantity').value,rawOffer=control('jh-trade-offer').value;
    if(!/^\d+$/.test(rawQuantity)||!/^\d+$/.test(rawOffer)||!name||!itemId){status('Select a merchant, listed item, quantity, and offer.',true);return;}
    const quantity=Number(rawQuantity),offer=Number(rawOffer);
    if(!Number.isSafeInteger(quantity)||quantity<1||quantity>10||!Number.isSafeInteger(offer)||offer<1||offer>3000){status('Quantity 1–10, offer 1–3000 Spirit Stones.',true);return;}
    if(!actionPending&&!gmPending)await action('NEGOTIATE_TRADE',{name,itemId,quantity,offer});
  });
  control('jh-local-roster').addEventListener('click',async e=>{
    const b=delegatedButton(e,'button[data-npc]');
    if(b?.dataset.npc && !actionPending && !gmPending)await action('MEET_NPC',{name:b.dataset.npc});
  });
  control('jh-export-archive').addEventListener('click',exportArchivedCampaign);
  control('jh-create').addEventListener('click',create);
  control('jh-character-depart').addEventListener('click',()=>action('CHARACTER_DEPART',{}));
  control('jh-export').addEventListener('click',exportCampaign);
  control('jh-optimize-save').addEventListener('click',optimizeSaveHistory);
  control('jh-import').addEventListener('click',()=>control('jh-file').click());
  control('jh-file').addEventListener('change',importCampaign);
  control('jh-fight').addEventListener('toggle',syncFight);
  control('jh-fight-choice').addEventListener('change',syncFight);
  control('jh-fight-run').addEventListener('click',async()=>{
    if(!record||session.loadingTicket||gmPending||actionPending||hostBusy()||session.suspended)return;
    const key=control('jh-fight-choice').value,move=fightChoices(record.state).find(row=>JSON.stringify(row)===key);
    if(!move){syncFight();return;}
    control('jh-fight-choice').value='';
    await action(move.kind,move.payload);
  });
  control('jh-retreat-run').addEventListener('click',runRetreat);
  control('jh-retreat-stop').addEventListener('click',()=>{stopRetreat=true;});
  control('jh-turn-review').addEventListener('click',async()=>{
    const host=active;
    if(!preferences.enabled||!host||!Array.isArray(host.context?.chat)||hostBusy())return;
    const text=latestNarratorQuery(host.context.chat.slice(-24));
    if(!quickIntent(text))return;
    const draft=await importLastPlayerMessage();
    if(!draft||draft!==chatDraft||draft.text!==text||active!==host||!preferences.enabled)return;
    await reviewGMAction(false);
    if(draft!==chatDraft||active!==host)return;
    control('jh-gm-panel').open=true;
    control('jh-gm-output').scrollIntoView({block:'center'});
  });
  control('jh-injection').addEventListener('change',()=>{updatePreferences({enabled:control('jh-injection').checked});syncGMControls();narratorStatus(preferences.enabled?'Ready for next turn':'Narrator context off');status(`Read-only injection ${preferences.enabled?'ON':'OFF'}`);});
  control('jh-public-lore').addEventListener('change',()=>{updatePreferences({lore:control('jh-public-lore').checked});status(`Context public lore ${preferences.lore?'ON':'OFF'}`);});
  control('jh-ambient').addEventListener('change',()=>{updatePreferences({ambient:control('jh-ambient').checked});});
  control('jh-token-budget').addEventListener('change',()=>{const node=control('jh-token-budget'),value=selectedContextBudget(node.value);if(value===null){node.value=String(preferences.budget);return;}updatePreferences({budget:value});});
  control('jh-context-profile').addEventListener('change',e=>{
    const target=e.target;if(!(target instanceof HTMLSelectElement))return;
    const value=target.value;if(!isContextProfile(value)){target.value=preferences.profile;return;}
    updatePreferences({profile:value,budget:defaultContextBudget(value)});
    control('jh-token-budget').value=String(preferences.budget);
    status(`Context projection: ${preferences.profile} · ${preferences.budget} byte-proxy units.`);
  });
  for(const id of /** @type {const} */ (['jh-style-tone','jh-style-focus','jh-style-pacing','jh-style-latitude']))control(id).addEventListener('change',()=>{
    const narrative=parseNarrativePreferences({tone:control('jh-style-tone').value,focus:control('jh-style-focus').value,pacing:control('jh-style-pacing').value,latitude:control('jh-style-latitude').value});
    if(narrative)updatePreferences({narrative:Object.freeze(narrative)});
  });
  const mapRoot=control('jh-map-root');if(!mapRoot)throw new Error('ATLAS_ROOT_MISSING');
  // Mount optional atlas only on first open. Bind to this DOM instance, not a
  // chat epoch: the map follows the currently authoritative player state.
  const mapPanel=control('jh-map-panel');if(!(mapPanel instanceof HTMLDetailsElement))throw Error('ATLAS_PANEL_MISSING');
  mapPanel.addEventListener('toggle',async()=>{
    if(!mapPanel.open||session.suspended)return;
    try{
      if(!worldMap){
        mapRoot.textContent='Loading atlas…';
        const {mountWorldMap}=await loadAtlasModule();
        if(!session.mounted||session.suspended||mapRoot!==qs('jh-map-root')||!mapPanel.open)return;
        if(!worldMap){mapRoot.replaceChildren();worldMap=mountWorldMap(mapRoot,{getState:()=>record?.state??null,onMove:async toArea=>action('MOVE_AREA',{toArea})});}
      }
      await worldMap.open();
    }catch{if(mapRoot===qs('jh-map-root')&&!worldMap)mapRoot.textContent='Atlas unavailable. Close and reopen to retry.';}
  });
  control('jh-actions').addEventListener('click',async e=>{const b=delegatedButton(e,'button[data-kind]');if(!b?.dataset.kind||!b.dataset.payload)return;let payload;try{payload=JSON.parse(b.dataset.payload);}catch{return;}await action(b.dataset.kind,payload);});
  control('jh-search').addEventListener('input',onSearch);
  control('jh-preview-context').addEventListener('click',previewNarratorPrompt);
  control('jh-events-enable').addEventListener('click',()=>action('WORLD_EVENTS_ENABLE',{}));
  control('jh-contract-options').addEventListener('click',e=>{const b=delegatedButton(e,'button[data-contract]');if(!b||b.disabled||!record||gmPending||actionPending||session.loadingTicket||session.suspended)return;const verbs={CONTRACT_ACCEPT:'accept job',CONTRACT_FULFILL:'do job',CONTRACT_CLAIM:'claim job',CONTRACT_ABANDON:'abandon job'};const kind=b.dataset.kind;if(!kind||!Object.hasOwn(verbs,kind)||!b.dataset.contract)return;const verb=verbs[/** @type {keyof typeof verbs} */ (kind)];clearChatDraft();clearGMReview();gmHandoff='';control('jh-gm-input').value=verb+' '+b.dataset.contract;control('jh-gm-panel').open=true;control('jh-gm-panel').scrollIntoView({block:'start'});void reviewGMAction(false);});
  control('jh-transit-options').addEventListener('click',e=>{const b=delegatedButton(e,'button[data-transit]');if(!b?.dataset.transit||!record||gmPending||actionPending||session.loadingTicket||session.suspended)return;clearChatDraft();clearGMReview();gmHandoff='';control('jh-gm-input').value='travel to '+b.dataset.transit;control('jh-gm-panel').open=true;control('jh-gm-panel').scrollIntoView({block:'start'});void reviewGMAction(false);});
  control('jh-walking-options').addEventListener('click',e=>{const button=delegatedButton(e,'button[data-walk]');if(button?.dataset.walk)void action('WALK_LOCATION',{toLocation:button.dataset.walk});});
  control('jh-plan-manual').addEventListener('click',()=>void loadNarrativePlan(false));
  control('jh-plan-ai').addEventListener('click',()=>void loadNarrativePlan(true));
  control('jh-plan-next').addEventListener('click',()=>void reviewNextPlanStep());
  control('jh-plan-discard').addEventListener('click',()=>{if(gmPending||actionPending)return;if(planReview)clearGMReview('Plan discarded.');resetPlan('Plan discarded. Confirmed steps remain.');syncGMControls();});
  control('jh-plan-input').addEventListener('input',()=>{if(gmPending)abortGMRequest();if(planReview)clearGMReview('Plan input changed.');resetPlan();syncGMControls();});
  control('jh-memory-search').addEventListener('click',()=>void searchNarrativeMemory());
  control('jh-memory-query').addEventListener('input',resetMemory);
  control('jh-gm-propose').addEventListener('click',()=>void reviewGMAction(false));
  control('jh-gm-ai').addEventListener('click',()=>void reviewGMAction(true));
  control('jh-gm-stop').addEventListener('click',abortGMRequest);
  control('jh-gm-strategy').addEventListener('change',()=>{abortGMRequest();gmHandoff='';clearGMReview('Context strategy changed. Review again.');syncGMControls();});
  control('jh-gm-input').addEventListener('input',()=>{abortGMRequest();chatDraft=null;control('jh-gm-source').textContent='Manual input · not bound to chat rollback.';gmHandoff='';clearGMReview('Input changed. Review again.');syncGMControls();});
  control('jh-gm-from-chat').addEventListener('click',importLastPlayerMessage);
  control('jh-gm-chat-review').addEventListener('click',async()=>{const imported=await importLastPlayerMessage();if(imported&&imported===chatDraft)await reviewGMAction(true);});
  control('jh-gm-confirm').addEventListener('click',confirmGMAction);
  control('jh-gm-cancel').addEventListener('click',()=>{clearChatDraft();clearGMReview('Proposal discarded.');syncGMControls();});
  control('jh-gm-copy').addEventListener('click',async()=>{
    if(!gmHandoff)return;
    try{await navigator.clipboard.writeText(gmHandoff);status('Authoritative outcome copied for narrator.');}
    catch{control('jh-gm-output').textContent=gmHandoff;status('Clipboard unavailable. Copy the handoff text above.',true);}
  });
  control('jh-gm-contract').addEventListener('click',async()=>{
    if(gmPending||actionPending)return;gmHandoff='';
    const el=control('jh-gm-output'),field=control('jh-gm-input');if(!el||!(field instanceof HTMLTextAreaElement))return;if(!record){el.textContent='Create a campaign first.';return;}
    clearGMReview();const original=record,start=session.epoch,rawInput=field.value,input=rawInput.trim(),strategy=control('jh-gm-strategy').value==='wide'?'wide':'adaptive';
    const valid=()=>session.mounted&&!session.suspended&&session.epoch===start&&record===original&&el===qs('jh-gm-output')&&!gmPending&&!actionPending&&field===qs('jh-gm-input')&&field.value===rawInput&&qs('jh-gm-strategy')?.value===strategy;
    const focus=directorQuery(input);if(focus!==null){if(valid())el.textContent=directorAdvice(original.state,focus);return;}
    try{const {adaptiveGMPlan}=await loadGMModule();if(valid()){const plan=adaptiveGMPlan(original.state,input,{strategy});el.textContent=`${plan.route} / ${plan.scope} | ${plan.bytes}/${plan.limit} UTF-8 bytes\nIncluded: ${plan.included.join(', ')}\nOmitted: ${plan.omitted.join(', ')}\n\n${plan.prompt}`;}}catch(e){if(valid())el.textContent=errorMessage(e);}
  });
  control('jh-native-preflight').addEventListener('click',async()=>{
    const button=control('jh-native-preflight'),output=control('jh-native-report'),download=control('jh-native-download'),start=session.epoch;
    if(!(button instanceof HTMLButtonElement)||!(download instanceof HTMLButtonElement)||!output)return;
    if(actionPending||gmPending||hostBusy()||session.loadingTicket){output.hidden=false;output.textContent='Wait until the current host operation finishes.';download.disabled=true;return;}
    button.disabled=true;download.disabled=true;output.hidden=false;output.textContent='Running read-only preflight…';
    try{const {nativePreflight}=await loadPreflightModule();if(!session.mounted||session.suspended||session.epoch!==start||output!==qs('jh-native-report'))return;const report=await nativePreflight();if(session.mounted&&!session.suspended&&session.epoch===start&&output===qs('jh-native-report')){output.textContent=JSON.stringify(report,null,2);download.disabled=false;}else if(output===qs('jh-native-report'))output.textContent='Host scope changed; run preflight again.';}
    catch{if(output===qs('jh-native-report'))output.textContent='Preflight could not complete.';}finally{button.disabled=false;}
  });
  control('jh-native-download').addEventListener('click',()=>{const text=control('jh-native-report').textContent;if(!text||control('jh-native-download').disabled)return;try{const report=JSON.parse(text);if(report.schema!=='jianghu-native-preflight-v1')return;const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='jianghu-native-preflight.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{}});
  control('jh-recover-index').addEventListener('click',recoverIndexes);
  control('jh-verify').addEventListener('click',async()=>{const ticket=session.epoch,boundRepo=repo,manager=chatGuard;try{if(!boundRepo||!manager)throw Error('NO_CAMPAIGN');const branch=await manager.activeBranch();if(!session.isCurrent(ticket)||boundRepo!==repo||manager!==chatGuard)return;const result=await boundRepo.verifyReplay(branch);if(session.isCurrent(ticket)&&boundRepo===repo&&manager===chatGuard)status(`Replay verified, revision ${result.revision}`);}catch(e){if(session.isCurrent(ticket))status(errorMessage(e),true);}});
  try{hostLifecycle.bind((/** @type {import('./host/adapter-contracts.js').HostRoot} */(globalThis)).SillyTavern?.getContext?.());}catch{}
  const focus=()=>{if(session.mounted&&!session.suspended&&!windowEl.hidden)void reload();};
  window.addEventListener('focus',focus);subscriptions.push(()=>window.removeEventListener('focus',focus));
  const hide=()=>{abortGMRequest();clearPrompt();};window.addEventListener('pagehide',hide);subscriptions.push(()=>window.removeEventListener('pagehide',hide));
}
// Host contexts may become available only after the Tauri readiness promise.
// Rebind on a changed event bus or event vocabulary; never accumulate handlers.
const hostLifecycle=new HostLifecycle({
  isLive:()=>session.mounted&&!session.suspended,
  onAfterCommands:async(type,options,dryRun)=>{
    if(preferences.enabled&&options&&typeof options==='object'&&'serverOwned' in options&&options.serverOwned===true){
      narratorStatus(!record?'Multihog · open or create a campaign first':'Multihog · context skipped');
    }
    // Pending input is not in chat yet. Never treat the preceding message as a new query.
    await narratorBridge.server(type,options,dryRun,guard=>stageNarrator([],type,guard));
  },
  onChatChanged:()=>{control('jh-fight-choice').value='';stopRetreat=true;control('jh-retreat-result').textContent='';narratorStatus(preferences.enabled?'Chat changed · waiting for next turn':'Narrator context off');session.invalidate();clearNarrativeDrafts();control('jh-native-download').disabled=true;control('jh-native-report').hidden=true;control('jh-narrative-note').value='';control('jh-narrative-confirm').checked=false;abortGMRequest();clearPrompt();gmHandoff='';clearChatDraft({clearInput:true});clearGMReview();record=null;active=null;repo=null;chatGuard=null;guardStatus=null;render();status('Chat changed. Checking campaign…');if(!panel()?.hidden||preferences.enabled)void reload();},
  onMessageChanged:event=>{
    if(event==='MESSAGE_RECEIVED'&&preferences.enabled)narratorStatus('Host received a message · model use of context unverified');
    abortGMRequest();clearPrompt();if((!panel()?.hidden||preferences.enabled)&&!gmPending&&!actionPending)void reload();},
  onGenerationChanged:generating=>{if(generating)abortGMRequest();clearPrompt();syncGMControls();rpgAdventure?.refresh(rpgAdventureStatus());creatorTools?.refresh(rpgAdventureStatus());}
});
// Public teardown for integration testing / host adapters; host native disable
// semantics remain host-specific. Refuse teardown during an in-flight mutation.
function deactivate(){
  clearNarrativeDrafts();abortGMRequest();clearPrompt();session.suspend();syncGMControls();preferences=Object.freeze({...preferences,enabled:false});if(actionPending||gmPending){control("jianghu-panel").hidden=true;control("jianghu-launcher").hidden=true;return false;}
  session.unmount();hostLifecycle.unbind();for(const off of subscriptions.splice(0)){try{off();}catch{}}
  preferences=defaultNarratorPreferences();
  rpgAdventure?.dispose();rpgAdventure=null;
  creatorTools?.dispose();creatorTools=null;
  record=null;active=null;repo=null;chatGuard=null;guardStatus=null;worldMap=null;gmReview=null;gmHandoff='';chatDraft=null;characterCreation=null;adventure=null;
  qs('jianghu-panel')?.remove();qs('jianghu-launcher')?.remove();controls=null;return true;
}
function renderHostCapabilities(){const cap=capabilities();control('jianghu-host').textContent=`Host: ${cap.platform} | storage ${cap.storageReady?'capable':'unavailable'} | prompt ${cap.promptReady?'capable':'unavailable'} | AI ${cap.modelReady?'capable':'unavailable'} | Core rules: Balanced RPG · Default context: Ultra`;}
async function reload(){
  if(!session.mounted||session.suspended)return;clearNarrativeDrafts();abortGMRequest();clearPrompt();
  control('jh-native-download').disabled=true;control('jh-native-report').hidden=true;
  control('jh-narrative-confirm').checked=false;control('jh-narrative-note').value='';narrativeDraftKey='';
  gmHandoff='';clearChatDraft();
  clearGMReview();
  const ticket=session.beginReload();syncGMControls();renderRoleplay(null);
  renderHostCapabilities();
  try{
    const host=await currentHost();
    if(!session.isCurrent(ticket))return;
    hostLifecycle.bind(host.context);
    if(!session.isCurrent(ticket))return;
    renderHostCapabilities();
    const switched=!repo||!chatGuard||!sameHostScope(active,host);
    if(switched){active=host;repo=new CampaignRepository(host.storage);chatGuard=new ChatBranchReconciler(repo,host.storage,host.chatId);record=null;guardStatus=null;render();}
    const manager=chatGuard;if(!manager)throw Error('CHAT_MANAGER_NOT_READY');
    const snapshot=await readSessionSnapshot(session,ticket,{isBound:()=>manager===chatGuard,reconcile:()=>manager.reconcile(host),read:()=>manager.readActive(),assertScope:()=>host.storage.assertCurrent()});
    if(!snapshot||!session.isCurrent(ticket)||manager!==chatGuard)return;
    guardStatus=snapshot.status;record=snapshot.record;render();if(switched||guardStatus.status==='rewound')worldMap?.followPlayer();else worldMap?.refresh();
    if(guardStatus.status==='rewound')status(`Chat history changed: restored revision ${guardStatus.restoredRevision} on a new branch. Old branch retained.`);
    if(guardStatus.status==='unverifiable')status('Older chat message history is not fully readable: automatic reconciliation paused, no rollback assumed.',true);
    if(qs('jianghu-status')?.textContent==='Chat changed. Checking campaign…')status(record?'Campaign ready.':'No campaign in this chat. Create a character or import a save.');
  }catch(e){if(session.isCurrent(ticket)){repo=null;record=null;active=null;chatGuard=null;guardStatus=null;clearPrompt();const reason=errorMessage(e);status(reason==='TT_CHAT_NOT_PERSISTED'?'Chat is still being saved. Save or select a chat, then Refresh.':`Host not ready: ${reason}`,true);render();}}
  finally{session.finishReload(ticket);syncGMControls();if(session.isCurrent(ticket)){characterCreation?.refresh({state:record?.state??null,busy:actionPending||gmPending||!repo||!chatGuard});refreshAdventure();}}
}
/** @param {import('./world/context-contracts.js').PresentationState|null} s */
function renderSource(s){
  renderSourceCampaign(s,{find:qs,require:control,attributeControl,actionPending,gmPending,resetDraft:key=>{if(narrativeDraftKey!==key){narrativeDraftKey=key;control('jh-narrative-note').value='';control('jh-narrative-confirm').checked=false;}}});
}

function renderRoleplay(value=record){
  const v=projectRoleplay(value);
  for(const [id,markup] of /** @type {const} */ ([['jianghu-state',hudMarkup(v)],['jh-character-view',sheetMarkup(v)],['jh-scene-view',sceneMarkup(v)]])){const node=qs(id);if(node)syncMarkup(node,markup);}
}
function rpgAdventureStatus(){return {state:record?.state??null,scopeKey:active?active.kind+'/'+(active.identity??active.chatId):'',busy:actionPending||gmPending||!!session.loadingTicket||session.suspended||hostBusy()||!repo||!chatGuard};}
function refreshAdventure(){rpgAdventure?.refresh(rpgAdventureStatus());creatorTools?.refresh(rpgAdventureStatus());adventure?.refresh({state:record?.state??null,scopeKey:active?active.kind+'/'+(active.identity??active.chatId):'',busy:actionPending||gmPending||!!session.loadingTicket||session.suspended||!repo||!chatGuard});}
function render(){
  if(!panel())return;
  if(memoryRecord&&memoryRecord!==record)resetMemory();
  syncGMControls();
  refreshAdventure();
  characterCreation?.refresh({state:record?.state??null,busy:actionPending||gmPending||!!session.loadingTicket||session.suspended||!repo||!chatGuard});
  const ev=qs('jh-events-view'),eb=qs('jh-events-enable'),es=record?.state;if(eb)eb.disabled=!es?.worldLife||!!es.ambientEvents||!es.actors.pc_001.alive||actionPending||gmPending||session.suspended;if(ev)ev.textContent=es?.ambientEvents?(ambientEventsView(es).map(r=>`${r.id}: ${r.count} occurrence(s), latest t${r.lastTick}. ${r.hint}`).join('\n')||'No public opportunities due yet.'):'Enable living world first, then timed opportunities.';
  const jobs=qs('jh-contract-options');if(jobs){const state=record?.state,rows=contractOptions(state);renderOwned(jobs,JSON.stringify([!!state?.worldLife,state?.worldContracts?.earned??0,rows,gmPending,actionPending,session.suspended]),()=>{jobs.replaceChildren();const note=document.createElement('p');note.textContent=state?.worldLife?`Local job earnings: ${state.worldContracts?.earned??0} Spirit Stones. ${rows.length?'':'No local issuer present or active job.'}`:'Enable living world to access local jobs.';jobs.append(note);for(const r of rows){const info=document.createElement('p');info.textContent=`${r.label} · ${r.stage} · ${r.reward} stones · issuer ${r.issuer} · objective at ${r.recipient} (${r.ticks} ticks, ${r.qi} Qi) · ${r.cooldown} tick cooldown after payment`;jobs.append(info);for(const a of r.actions){const b=document.createElement('button');b.type='button';b.dataset.contract=r.id;b.dataset.kind=a.kind;b.textContent=`Review ${a.kind.replace('CONTRACT_','').toLowerCase()}${a.reason?' · '+a.reason:''}`;b.disabled=!a.ready||gmPending||actionPending||session.suspended;jobs.append(b);}}});}
  const departure=characterDepartureOption(record?.state),departureBox=control('jh-character-departure');departureBox.hidden=!departure;
  if(departure){const lesson=firstLessonView(record?.state),unfinished=!!lesson&&lesson.phase!=='COMPLETED';control('jh-character-departure-status').textContent=`One-time walking journey: ${departure.from} / ${departure.departureArea} → ${departure.to} / ${departure.toArea} · ${departure.ticks} ticks · no fare. ${departure.ready?'Ready to depart.':departure.reason}${unfinished?' Your First Lesson is unfinished. Finish it before leaving: the legacy map has no return route to White Jade Academy. Regional Expeditions provide a return journey when enabled.':''}`;control('jh-character-depart').textContent=unfinished?'Leave academy with lesson unfinished':'Begin journey to Amber Brew Village';control('jh-character-depart').disabled=!departure.ready||actionPending||gmPending||session.suspended;}
  const transit=qs('jh-transit-options');if(transit){const state=record?.state,rows=travelOptions(state);renderOwned(transit,JSON.stringify([rows,gmPending,actionPending]),()=>{transit.replaceChildren();if(!rows.length)transit.textContent='No supported public-hub transit from here.';for(const r of rows){const b=document.createElement('button');b.type='button';b.dataset.transit=r.toLocation;b.textContent=`Review travel to ${r.toLocation} · ${r.ticks} ticks · ${r.fare} Spirit Stones`;b.disabled=!r.ready||gmPending||actionPending;transit.append(b);}if(rows.length){const note=document.createElement('p');note.textContent=`Departure area: ${rows[0].departureArea}. Local simulation policy, not a verified canon road.`;transit.append(note);}});}
  const walking=control('jh-walking-options'),walks=walkingOptions(record?.state);renderOwned(walking,JSON.stringify([walks,actionPending,gmPending,session.suspended,!!session.loadingTicket]),()=>{walking.replaceChildren();if(walks.length){const note=document.createElement('p');note.textContent='Walk the same supported hub routes for no fare or Qi. Walking takes three times as many ticks as paid travel.';walking.append(note);for(const row of walks){const button=document.createElement('button');button.type='button';button.dataset.walk=row.toLocation;button.textContent=`Walk to ${row.toLocation} · ${row.ticks} ticks · free`;button.disabled=!row.ready||actionPending||gmPending||session.suspended||!!session.loadingTicket;walking.append(button);}}});
  renderRoleplay();
  const life=localLife(record?.state);const lifeButton=qs('jh-life-enable'),lifeView=qs('jh-life-view');
  if(lifeButton)lifeButton.disabled=!record||!!life||actionPending||gmPending||!record.state.actors.pc_001.alive;
  const lifeSelect=qs('jh-life-npc'),observe=qs('jh-life-observe');if(lifeSelect){syncOptions(lifeSelect,(life?.locals??[]).map(n=>({label:n.name,value:n.name}))); lifeSelect.disabled=!life?.locals.length;}if(observe)observe.disabled=!life?.locals.length||actionPending||gmPending||!record?.state.actors.pc_001.alive;
  if(lifeView)lifeView.textContent=life?[`Simulated world epoch ${life.epoch}`,...life.locals.map(n=>`${n.name}: ${n.goal}; energy ${n.energy}/100; familiarity ${n.familiarity}/25`),...life.factions.filter(f=>f!==null).map(f=>`${f.name}: ${Object.entries(f.counts).map(([k,v])=>`${k} ${v}`).join(', ')||'no indexed members'}`),...life.observations.map(o=>`Observed t${o.tick}: ${o.npc} / ${o.goal}`),...life.leads.map(l=>`Witnessed lead: ${l.quest} (not completed)`)].join('\n'):'Living world inactive. Enable to simulate role-based goals and record familiarity.';
  const rs=record?.state,rels=relationshipView(rs),busy=actionPending||gmPending||session.suspended||!rs?.actors.pc_001.alive;
  const refreshRel=()=>{const name=qs('jh-life-npc')?.value,row=rels.find(r=>r.name===name),met=name?rs?.npcMemory?.contacts?.[name]?.visits:0;control('jh-rel-enable').disabled=busy||!rs?.worldLife||!!rs?.npcRelationships;control('jh-rel-request').disabled=busy||!rs?.npcRelationships||!met||!name||!!(row&&(['PENDING','INVITED'].includes(row.status)||(row.resolvedAt!==null&&rs.logicalTick-row.resolvedAt<8)||row.kept>=255||row.missed>=255));control('jh-rel-keep').disabled=busy||!rs?.npcRelationships||!met||row?.status!=='INVITED';};
  refreshRel();if(lifeSelect)lifeSelect.onchange=refreshRel;
  control('jh-rel-view').textContent=rs?.npcRelationships?(rels.map(r=>`${r.name}: ${r.status}; reliability ${r.trust}; kept ${r.kept}; missed ${r.missed}; decision t${r.decisionAt}, deadline t${r.deadline}`).join('\n')||'No appointments. Meet an NPC and build familiarity first.'):'NPC appointments inactive. Enable living world first.';
  const el=qs('jianghu-state');if(!el)return;
  if(!record){if(qs('jh-reconcile-result'))control('jh-reconcile-result').textContent='No active campaign.';if(qs('jh-diagnostics'))control('jh-diagnostics').textContent='No active campaign.';if(qs('jh-prompt-preview')){control('jh-prompt-preview').textContent='';control('jh-prompt-preview').hidden=true;}const pulseEl=qs('jh-worldpulse');if(pulseEl)pulseEl.textContent='No campaign. Living world is inactive.';const roster=qs('jh-local-roster');if(roster)renderOwned(roster,'no-campaign',()=>{roster.textContent='Create a campaign to see local residents.';});
    const economy=qs('jh-economy-summary');if(economy)economy.textContent='No campaign economy recorded.';
    const social=qs('jh-social-approach');if(social)social.disabled=true;
    const socialSelect=qs('jh-social-recipient');if(socialSelect){syncOptions(socialSelect,[{label:'Meet an NPC first',value:''}]);socialSelect.disabled=true;}
    if(qs('jh-social-summary'))control('jh-social-summary').textContent='No social evidence recorded.';
    for(const id of /** @type {const} */ (['jh-share-report','jh-negotiate','jh-news-recipient','jh-news-pulse','jh-trade-recipient','jh-trade-item']))if(qs(id))control(id).disabled=true;
    for(const id of /** @type {const} */ (['jh-news-summary','jh-npc-intents','jh-trade-summary']))if(qs(id))control(id).textContent='No campaign active.';
    renderSource(null);
    const gift=qs('jh-gift-stones');if(gift)gift.disabled=true;const select=qs('jh-archive-select');if(select){syncOptions(select,[{label:'No archived branches',value:''}]);select.disabled=true;control('jh-export-archive').disabled=true;}return;}
  /** @type {import('./world/context-contracts.js').PresentationState} */ const s=record.state;const p=s.actors.pc_001;
  const nearby=localScheduledNPCs(s,{limit:32}),known=nearby.filter(n=>Boolean(s.npcMemory?.contacts?.[n.name]?.visits));
  void refreshArchivedBranchList();
  const reconciliation=qs('jh-reconcile-result');
  if(reconciliation)reconciliation.textContent=`Active: ${s.branchId} | revision ${s.revision} | timeline: ${guardStatus?.status??'not checked'}`;
  const pulse=localWorldPulse(s,3);
  const pulseEl=qs('jh-worldpulse');
  if(pulseEl)pulseEl.textContent=pulse.length?pulse.map(e=>`Tick ${e.tick}: ${formatWorldPulse(e)}`).join('\n'):'No public local activity recorded yet. Advance time to the next eight-tick pulse.';
  const roster=qs('jh-local-roster');
  if(roster){
    const visible=nearby;
    const rosterLimit=s.npcMemory?.version===2?32:8;
    renderOwned(roster,JSON.stringify([s.logicalTick,rosterLimit,visible.map(n=>[n.name,n.role,n.kind,s.npcMemory?.contacts?.[n.name]?.visits??0])]),()=>{
    roster.replaceChildren();
    if(!visible.length)roster.textContent='No known NPC is projected in your current area. The index does not invent extra inhabitants.';
    else{
      const caption=document.createElement('p');
      caption.className='jh-muted';caption.textContent=`${visible.length} public NPC(s) nearby · tick ${s.logicalTick} · source-verified local paths`;
      roster.appendChild(caption);
      for(const npc of visible.slice(0,rosterLimit)){
        const line=document.createElement('div');line.className='jh-npc-line';
        const info=document.createElement('span');
        const visits=s.npcMemory?.contacts?.[npc.name]?.visits??0;
        info.textContent=`${npc.name} · ${npc.role}${npc.kind==='SIMULATED_LOCAL_ERRAND'?' · simulated visit':''}${visits?` · met ${visits}×`:''}`;
        const button=document.createElement('button');button.type='button';button.dataset.npc=npc.name;
        button.textContent='Meet (1 tick)'; // commit handlers already guard re-entrancy
        line.append(info,button);roster.appendChild(line);
      }
      if(visible.length>rosterLimit){const more=document.createElement('p');more.className='jh-muted';more.textContent=`+${visible.length-rosterLimit} additional known NPCs; list capped for performance.`;roster.appendChild(more);}
    }
    });
  }

  const giftSelect=qs('jh-gift-recipient'),giftButton=qs('jh-gift-stones'),economy=qs('jh-economy-summary');
  if(giftSelect&&giftButton&&economy){
    const previousGift=giftSelect.value;
    const recipients=nearby;
    syncOptions(giftSelect,[{label:'Choose nearby NPC…',value:''},...recipients.map(npc=>({label:`${npc.name}${npc.faction?' · '+npc.faction:''}`,value:npc.name}))]);
    giftSelect.value=recipients.some(n=>n.name===previousGift)?previousGift:'';
    giftSelect.disabled=!recipients.length;
    giftButton.disabled=!recipients.length||actionPending||gmPending;
    const ledger=s.economyLedger;
    const standings=localFactionPatronage(s,{limit:5});
    const recent=ledger?.transactions?.slice(-4).map(t=>t.kind==='PURCHASE'
      ?`Tick ${t.tick}: spent ${t.amount} ${t.currency} on ${t.quantity}× ${t.itemId}`
      :`Tick ${t.tick}: gave ${t.amount} Spirit Stones to ${t.npc}${t.faction?' ('+t.faction+')':''}`)??[];
    economy.textContent=`Spent (recorded): ${ledger?.spent?.spirit_stones??0} Spirit Stones, ${ledger?.spent?.copper??0} copper.\n`+
      `Nearby source-backed patronage (recorded player support, NOT faction approval):\n`+
      (standings.length?standings.map(x=>`${x.faction}: support ${x.support}/30 · ${x.gifts} gifts · ${x.stonesGifted} stones`).join('\n'):'None recorded here.')+
      (recent.length?'\nRecent transactions:\n'+recent.join('\n'):'');
  }
  const socialSelect=qs('jh-social-recipient'),socialButton=qs('jh-social-approach'),socialSummary=qs('jh-social-summary');
  if(socialSelect&&socialButton&&socialSummary){
    const previous=socialSelect.value;
    const local=known;
    syncOptions(socialSelect,[{label:local.length?'Choose met NPC…':'Meet an NPC first',value:''},...local.map(npc=>({label:npc.name,value:npc.name}))]);
    socialSelect.value=local.some(n=>n.name===previous)?previous:'';
    socialSelect.disabled=!local.length;
    socialButton.disabled=!local.length||actionPending||gmPending;
    const recent=localSocialEvidence(s,{limit:4});
    socialSummary.textContent=recent.length?recent.map(row=>
      `Tick ${row.tick}: ${row.name} · ${row.topic} → ${row.response} (simulated; no promise)`
    ).join('\n'):'No verified local conversation evidence yet. Meeting alone is not trust.';
  }
  // M3.5: source-gated, read-only local information and offer panels.
  const met=known;
  const newsRecipient=control('jh-news-recipient'),newsPulse=control('jh-news-pulse');
  const priorRecipient=newsRecipient.value,priorPulse=newsPulse.value;
  syncOptions(newsRecipient,[{label:'Choose known nearby NPC…',value:''},...met.map(npc=>({label:npc.name,value:npc.name}))]);
  newsRecipient.value=met.some(n=>n.name===priorRecipient)?priorRecipient:'';
  const pulses=localWorldPulse(s,1);
  syncOptions(newsPulse,[{label:'Choose observed public pulse…',value:''},...pulses.map(pulse=>({label:`Tick ${pulse.tick}: ${pulse.kind==='FACTION_PRESENCE'?'Faction':'Local presence'} · ${pulse.name}`,value:pulse.id}))]);
  newsPulse.value=pulses.some(p=>p.id===priorPulse)?priorPulse:'';
  newsRecipient.disabled=!met.length;
  newsPulse.disabled=!pulses.length;
  control('jh-share-report').disabled=actionPending||gmPending||!met.length||!pulses.length;
  const reports=localNewsEvidence(s,{limit:3});
  control('jh-news-summary').textContent=reports.length?reports.map(row=>
    `Tick ${row.tick}: ${row.from} → ${row.to}: ${row.pulseId} [${row.channel}; unverified]`).join('\n'):
    'No recent local public reports. New reports require a witnessed pulse and a met recipient.';
  const intents=localNPCIntents(s,{limit:3});
  control('jh-npc-intents').textContent=intents.length?intents.map(i=>`${i.name}: ${i.kind}${i.pulseId?' / '+i.pulseId:''} [simulated possibility, not speech]`).join('\n'):'No locally met NPCs to project intents for.';
  const tradeSelect=control('jh-trade-recipient'),itemSelect=control('jh-trade-item');
  const oldTrade=tradeSelect.value,oldItem=itemSelect.value;
  const merchants=met.filter(n=>s.socialEvidence?.contacts?.[n.name]?.lastTopic==='trade'&&s.socialEvidence.contacts[n.name].lastResponse==='WILL_DISCUSS');
  syncOptions(tradeSelect,[{label:'Discuss trade with a merchant first…',value:''},...merchants.map(npc=>({label:npc.name,value:npc.name}))]);
  tradeSelect.value=merchants.some(n=>n.name===oldTrade)?oldTrade:'';
  const rules=getRuleset(s.rulesetId),goods=Object.entries(rules.shop).filter(([,x])=>x.currency==='spirit_stones');
  syncOptions(itemSelect,[{label:'Choose listed starter item…',value:''},...goods.map(([id,row])=>({label:`${id} · reference ${row.price} stones`,value:id}))]);
  itemSelect.value=goods.some(([id])=>id===oldItem)?oldItem:'';
  tradeSelect.disabled=!merchants.length;itemSelect.disabled=!goods.length;
  control('jh-negotiate').disabled=!merchants.length||!goods.length||actionPending||gmPending;
  const offers=localTradeOffers(s,{limit:3});
  control('jh-trade-summary').textContent=offers.length?offers.map(x=>
    `Tick ${x.tick}: ${x.name}: ${x.quantity} × ${x.itemId} for ${x.offer} stones (${x.status}; no acceptance)`).join('\n'):
    'No offers on record. This is a non-binding proposal, never an automatic purchase.';
  renderSource(s);
  control('jh-diagnostics').textContent=JSON.stringify({host:active?.kind,chatId:active?.chatId,mode:'balanced',ruleset:s.rulesetId,revision:s.revision,eventHead:s.eventHeadHash,readOnlyInjection:preferences.enabled,publicLore:preferences.lore,tokenBudget:preferences.budget,contextProfile:preferences.profile,includeAmbient:preferences.ambient},null,2);
}
/** @param {import('./ui/character-creation.js').CharacterPayload} payload */
async function createCharacter(payload){
  if(!session.mounted||session.suspended||actionPending||gmPending||session.loadingTicket)return;
  if(record){await action('version' in payload&&payload.version===2?'CHARACTER_CREATE_V2':'CHARACTER_CREATE',payload);return;}
  if(!repo||!chatGuard){status('Storage is not ready. Refresh the current chat first.',true);return;}
  const captured=structuredClone(payload),boundRepo=repo,boundGuard=chatGuard,boundEpoch=session.epoch,campaignId=newId('campaign');
  const valid=()=>session.isCurrent(boundEpoch)&&boundRepo===repo&&boundGuard===chatGuard;
  clearPrompt();actionPending=true;render();
  try{
    const existing=await boundGuard.readActive();if(!valid())return;
    if(existing)throw Error('CAMPAIGN_EXISTS');
    const created=await boundRepo.createCharacter({campaignId,seed:seed()},captured);
    if(!valid())return;
    clearGMReview();gmHandoff='';record=created;render();worldMap?.followPlayer();
    control('jh-character-setup').open=false;
    status('Character saved. Your story begins at the selected location.');const currentPanel=panel();if(currentPanel)currentPanel.scrollTop=0;
  }catch(error){
    if(valid()){
      const message=errorMessage(error),recovery=reload(),ticket=session.epoch;
      await recovery;
      if(session.isCurrent(ticket)&&boundRepo===repo&&boundGuard===chatGuard){
        if(record?.state.campaignId===campaignId&&record.state.characterStart){
          control('jh-character-setup').open=false;worldMap?.followPlayer();
          status('Saved character recovered after a storage check. Verify or export the save before continuing.');
        }else status(message,true);
      }
    }
  }
  finally{actionPending=false;if(session.mounted&&!session.suspended)render();}
}
async function create(){
  if(!session.mounted||session.suspended||actionPending||gmPending||session.loadingTicket)return;
  const startingLocationId=control('jh-start-location').value;
  let boundEpoch=session.epoch;
  clearPrompt();actionPending=true;render();
  try{
    if(!repo){const loading=reload(),ticket=session.epoch;await loading;if(!session.isCurrent(ticket))return;boundEpoch=ticket;}
    if(!session.isCurrent(boundEpoch))return;
    if(!repo||!chatGuard)throw Error('STORAGE_UNAVAILABLE');
    const boundRepo=repo,boundGuard=chatGuard;
    const existing=await boundGuard.readActive();
    if(boundRepo!==repo||boundGuard!==chatGuard||!session.isCurrent(boundEpoch))return;
    if(existing)throw Error('CAMPAIGN_EXISTS');
    const id=newId('campaign');
    if(!Object.hasOwn(AUTHORED_STARTS,startingLocationId))throw Error('UNKNOWN_START_LOCATION');
    const created=await boundRepo.create({campaignId:id,seed:seed(),startingLocationId});
    if(boundRepo!==repo||boundGuard!==chatGuard||!session.isCurrent(boundEpoch))return;
    clearGMReview();gmHandoff='';record=created;render();worldMap?.followPlayer();status('Campaign saved. Rules operate offline.');const currentPanel=panel();if(currentPanel)currentPanel.scrollTop=0;
  }catch(e){if(session.isCurrent(boundEpoch))status(errorMessage(e),true);}
  finally{actionPending=false;if(session.mounted&&!session.suspended)render();}
}
/** Refuse to commit on an unverified or already invalidated chat timeline.
 * A proven edit causes a safe fork before any new mechanics are applied. */
async function syncGuardBeforeMutation(){
  if(!chatGuard||!active)return false;
  const originalEpoch=session.epoch,manager=chatGuard,scope=active;
  const valid=()=>session.isCurrent(originalEpoch)&&manager===chatGuard&&scope===active;
  const host=await currentHost();
  if(!valid()||!sameHostScope(scope,host))throw Error('CHAT_CHANGED_DURING_ACTION');
  const result=await manager.reconcile(host);
  if(!valid())throw Error('CHAT_CHANGED_DURING_ACTION');
  guardStatus=result;
  if(result.status==='rewound'){
    const restored=await manager.readActive();if(!valid())throw Error('CHAT_CHANGED_DURING_ACTION');record=restored;clearGMReview();gmHandoff='';render();worldMap?.followPlayer();
    status(`Chat timeline rewound to revision ${result.restoredRevision}. Review restored state before acting.`,true);
    return false;
  }
  if(result.status==='unverifiable'){
    status('Timeline out of available history. Save was not changed; no automatic rollback or new GM commit.',true);
    return false;
  }
  return true;
}
/** @param {string} kind @param {Record<string,unknown>} payload */
async function action(kind,payload,actorId='pc_001'){
  if(!session.mounted||session.suspended||session.loadingTicket)return;
  if(!record||!repo){status('Create a campaign first.',true);return;}
  if(actionPending||gmPending){status('An action is still being saved. Avoid duplicate moves.',true);return;}
  clearPrompt();actionPending=true;render();
  const buttons=ownedButtons(control('jianghu-panel'),'#jh-actions button, #jh-gift-stones, #jh-social-approach, #jh-share-report, #jh-negotiate, #jh-life-enable, #jh-life-observe, #jh-rel-enable, #jh-rel-request, #jh-rel-keep');
  for(const button of buttons)button.disabled=true;
  const actionEpoch=session.epoch;
  try{
    const boundRepo=repo,boundChat=active?.chatId,boundEpoch=actionEpoch,boundRecord=record,boundGuard=chatGuard;
    const isCurrent=()=>session.isCurrent(boundEpoch)&&boundRepo===repo&&boundChat===active?.chatId&&boundGuard===chatGuard&&boundRecord===record;
    const outcome=await dispatchManual({repo:boundRepo,state:boundRecord.state,kind,payload,actorId,commandId:newId(kind==='ATTACK'?'exchange_v1':'cmd'),isCurrent,reconcile:syncGuardBeforeMutation});
    if(!outcome||!isCurrent())return;
    if(!outcome.ok){status(`Action rejected: ${outcome.code}`,true);return;}
    const {result,saved}=outcome;
    clearGMReview();gmHandoff='';record=saved;
    render();if(kind==='WORLD_EXPEDITION_TRAVEL'||kind==='EXPEDITION_TRAVEL'||kind==='TRAVEL_LOCATION'||kind==='WALK_LOCATION'||kind==='CHARACTER_CREATE'||kind==='CHARACTER_CREATE_V2'||kind==='CHARACTER_DEPART')worldMap?.followPlayer();else worldMap?.refresh();status(`${result.receipt.summary} (revision ${result.revision})`);
  }catch(e){if(session.isCurrent(actionEpoch)){status(errorMessage(e),true);await reload();}}
  finally{actionPending=false;for(const button of (panel()?ownedButtons(control('jianghu-panel'),'#jh-actions button'):[]))button.disabled=!record||gmPending;if(record)render();}
}
function syncFight(){
  const box=qs('jh-fight');
  if(!box?.open)return;
  const list=control('jh-fight-choice'),button=control('jh-fight-run'),result=control('jh-fight-result');
  const rows=record?fightChoices(record.state):[];
  const event=record?.event;
  const busy=!record||actionPending||gmPending||!!session.loadingTicket||session.suspended||hostBusy();
  syncOptions(list,[{label:rows.length?'Choose your move':'No available move here',value:''},...rows.map(row=>({label:row.label,value:JSON.stringify(row)}))]);
  list.disabled=busy||!rows.length;
  button.disabled=busy||!list.value;
  const move=rows.find(row=>JSON.stringify(row)===list.value);
  button.textContent=move?.kind==='ATTACK'||move?.kind==='COMBAT_EQUIPPED_ATTACK'?'Attack · potentially lethal':'Resolve move';
  result.textContent=event&&['ATTACK','SPAR_TRAINING','COMBAT_EQUIPPED_ATTACK','NPC_COMBAT_STRIKE','NPC_COMBAT_BEGIN','NPC_COMBAT_YIELD','NPC_COMBAT_RETREAT'].includes(event.kind)
    ?String(event.payload.summary):'';
}
let stopRetreat=false;
async function runRetreat(){
  if(!record||!repo||!active||!chatGuard||actionPending||gmPending||hostBusy()||session.loadingTicket||session.suspended)return;
  const target=control('jh-retreat-target').valueAsNumber,initial=record.state,epoch=session.epoch;
  const output=control('jh-retreat-result'),stop=control('jh-retreat-stop'),field=control('jh-retreat-target');
  const store=repo,scope=active,manager=chatGuard;
  const current=()=>session.isCurrent(epoch)&&scope===active&&store===repo&&manager===chatGuard;
  const reason=retreatStop(initial,target);if(reason){output.textContent=reason;return;}
  let count=0,note='';
  stopRetreat=false;actionPending=true;stop.disabled=false;field.disabled=true;
  clearPrompt();clearGMReview();render();
  try{
    while(current()&&record&&!stopRetreat&&!hostBusy()){
      const before=record.state,pc=before.actors.pc_001;
      note=retreatStop(before,target);if(note)break;
      const outcome=await dispatchManual({repo:store,state:before,actorId:'pc_001',kind:'MEDITATE',payload:{},
        commandId:newId('cmd'),isCurrent:current,reconcile:async()=>await syncGuardBeforeMutation()&&!stopRetreat&&!hostBusy()&&record?.state===before});
      if(!outcome||!current())break;
      if(!outcome.ok){note=outcome.code;break;}
      record=outcome.saved;count++;
      const next=record.state,p=next.actors.pc_001;
      output.textContent=`Sessions ${count} · ${p.cultivationProgress}% · Qi ${p.qi} · Time +${next.logicalTick-initial.logicalTick}`;
      if(next.revision!==before.revision+1||p.hp<pc.hp||!p.alive||p.locationId!==pc.locationId||p.areaId!==pc.areaId||p.realmId!==pc.realmId||outcome.result.receipt.summary!=='Meditated'){
        note='Paused · '+outcome.result.receipt.summary;break;
      }
      if(p.cultivationProgress<=pc.cultivationProgress){note='Progress stalled.';break;}
      note=retreatStop(next,target);if(note)break;
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    if(current())output.textContent=(count?output.textContent+' · ':'')+(note||'Training paused.');
  }catch(e){if(current()){output.textContent=errorMessage(e);await reload();}}
  finally{
    actionPending=false;stop.disabled=true;field.disabled=false;
    if(session.mounted&&!session.suspended){render();worldMap?.refresh();}
  }
}
async function refreshArchivedBranchList(){
  if(!chatGuard)return;
  const ticket=session.epoch,manager=chatGuard,sourceRecord=record;
  if(archiveFlight?.manager===manager&&archiveFlight.ticket===ticket&&archiveFlight.sourceRecord===sourceRecord)return;
  const request=++archiveRequest;
  archiveFlight={manager,ticket,sourceRecord,request};
  try{
    const list=await manager.archivedBranches();
    if(ticket!==session.epoch||manager!==chatGuard||request!==archiveRequest||record!==sourceRecord||!record)return;
    const select=qs('jh-archive-select');if(!select)return;
    if(!list.length){syncOptions(select,[{label:'No archived branches',value:''}]);select.disabled=true;control('jh-export-archive').disabled=true;return;}
    syncOptions(select,[...list].reverse().map(b=>({label:`${b.branchId} · rev ${b.revision}`,value:b.branchId}))); 
    select.disabled=false;control('jh-export-archive').disabled=false;
  }catch(e){if(ticket===session.epoch&&manager===chatGuard&&request===archiveRequest&&record===sourceRecord)status('Archived branch list unavailable: '+errorMessage(e),true);}
  finally{if(archiveFlight?.request===request)archiveFlight=null;}
}
async function exportArchivedCampaign(){
  try{
    if(!chatGuard)throw Error('NO_ACTIVE_CAMPAIGN');
    const branchId=qs('jh-archive-select')?.value;
    if(!branchId)throw Error('NO_ARCHIVED_BRANCH');
    const manager=chatGuard,runEpoch=session.epoch;
    const wrapper=await manager.exportArchivedBranch(branchId);
    if(manager!==chatGuard||runEpoch!==session.epoch)return;
    const blob=new Blob([JSON.stringify(wrapper)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`jianghu-preserved-${branchId}.json`;
    a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    status(`Preserved branch ${branchId} exported. Current campaign is unchanged.`);
  }catch(e){status('Could not export preserved branch: '+errorMessage(e),true);}
}
async function exportCampaign(){
  try{if(!repo||!record)throw Error('NO_CAMPAIGN');const boundRepo=repo,boundEpoch=session.epoch;const wrapper=await boundRepo.exportBundle(record.state.branchId);if(boundRepo!==repo||boundEpoch!==session.epoch)return;const blob=new Blob([JSON.stringify(wrapper)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='jianghu-campaign-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Export downloaded');}catch(e){status(errorMessage(e),true);}
}
/** @param {Event} e */
async function importCampaign(e){
  const input=e.target;if(!(input instanceof HTMLInputElement)||input!==qs('jh-file'))return;
  if(!session.mounted||session.suspended||session.loadingTicket||actionPending||gmPending){input.value='';return;}
  clearPrompt();actionPending=true;syncGMControls();
  try{
    if(!repo||!chatGuard)throw Error('STORAGE_UNAVAILABLE');const file=input.files?.[0];if(!file)return;
    const boundRepo=repo,boundEpoch=session.epoch,boundGuard=chatGuard;
    assertSaveFileSize(file.size);
    const wrapper=JSON.parse(await file.text());
    if(boundRepo!==repo||boundEpoch!==session.epoch)return;
    if(await boundGuard.readActive())throw Error('A campaign already exists. Import into an empty chat to prevent unsafe overwrite.');
    if(boundRepo!==repo||boundEpoch!==session.epoch)return;
    const imported=await boundRepo.importBundle(wrapper);
    if(boundRepo!==repo||boundEpoch!==session.epoch||boundGuard!==chatGuard)return;
    if(!imported)throw Error('IMPORT_HEAD_MISSING');
    if(imported.state.branchId!=='branch-main')await boundGuard.selectImportedBranch(imported.state.branchId);
    if(boundRepo!==repo||boundEpoch!==session.epoch)return;
    clearGMReview();gmHandoff='';record=imported;render();worldMap?.followPlayer();status('Save imported and verified');
  }catch(err){status(`Import failed: ${errorMessage(err)}`,true);}finally{input.value='';actionPending=false;syncGMControls();if(record)render();}
}
/** Proposal UI is deliberately separate from the raw chat generation stream. */
function clearGMReview(message='No proposal staged.'){
  gmReview=null;planReview=null;
  if(typeof document!=='undefined'){
    const yes=qs('jh-gm-confirm'),no=qs('jh-gm-cancel'),output=qs('jh-gm-output'),copy=qs('jh-gm-copy');
    if(yes)yes.disabled=true;if(no)no.disabled=true;if(copy)copy.disabled=!gmHandoff;
    if(output)output.textContent=message;
  }
}
async function importLastPlayerMessage(){
  if(!session.mounted||session.suspended||session.loadingTicket)return;
  if(!record||!repo){status('Create a campaign first.',true);return;}
  if(gmPending||actionPending)return;
  const ticket=session.epoch,boundRepo=repo,boundActive=active;
  try{
    const host=await currentHost();
    if(!active||!sameHostScope(active,host))throw Error('GM_CHAT_CHANGED');
    const draft=await captureRecentPlayerTurn(host);
    if(ticket!==session.epoch||boundRepo!==repo||boundActive!==active||host.chatId!==active?.chatId)throw Error('GM_CHAT_CHANGED');
    chatDraft={...draft,epoch:session.epoch,repo};
    control('jh-gm-input').value=draft.text;control('jh-gm-source').textContent='Imported player message · bound to chat rollback.';
    clearGMReview('Last player message imported. Review explicitly; no mechanical effects yet.');
    status('Latest player message imported. Review and confirm separately.');
    return chatDraft;
  }catch(e){if(ticket===session.epoch){clearChatDraft();clearGMReview();status(errorMessage(e),true);}}
}
/** The dedicated creator button may use an already enabled auto-edit setting.
 * Existing review/dry-run buttons never save a proposal automatically.
 * @param {boolean} useAI @param {boolean} creatorRequest @param {boolean} planned */
async function reviewGMAction(useAI=false,creatorRequest=false,planned=false){
  if(!session.mounted||session.suspended||session.loadingTicket)return;
  if(!record||!repo||!active||!chatGuard){status('Create a campaign first.',true);return;}
  if(actionPending||gmPending){status('A transaction is already running.',true);return;}
  gmPending=true;gmHandoff='';clearGMReview();clearPrompt();
  creatorTools?.refresh(rpgAdventureStatus());
  /** @type {import('./ui/action-controller.js').ApprovedReview|null} */
  let autoReview=null;
  let failureCode='';
  const controller=new AbortController();gmRequest=controller;
  const boundRepo=repo,boundEpoch=session.epoch,boundRecord=record,boundActive=active,boundChat=active.chatId,boundManager=chatGuard;
  const input=control('jh-gm-input').value.trim(),strategy=control('jh-gm-strategy').value==='wide'?'wide':'adaptive',scope=planned?'gameplay':creatorRequest?'creator':gmPromptScope(input);
  const boundPlan=planned?narrativePlan:null;
  const anchor=chatDraft?.epoch===boundEpoch&&chatDraft?.repo===boundRepo&&chatDraft.text.trim()===input?chatDraft:null;
  const valid=()=>session.mounted&&!session.suspended&&(!planned||boundPlan===narrativePlan)&&boundRepo===repo&&boundEpoch===session.epoch&&boundRecord===record&&boundActive===active&&boundManager===chatGuard&&qs('jh-gm-input')?.value.trim()===input&&qs('jh-gm-strategy')?.value===strategy;
  const check=()=>{if(!valid()||controller.signal.aborted)throw Error('GM_ABORTED');};
  const assertFresh=async()=>{
    check();const host=await currentHost();check();
    if(!sameHostScope(boundActive,host))throw Error('GM_CHAT_CHANGED');
    await boundActive.storage.assertCurrent();check();
    if(anchor){await requireSamePlayerTurn(host,anchor);check();await boundManager.assertUnconsumedTurn(anchor);check();}
    const fresh=await boundManager.readActive();check();
    if(!fresh||fresh.stateHash!==boundRecord.stateHash)throw Error('GM_STALE_PROPOSAL');
  };
  syncGMControls();
  control('jh-gm-stop').disabled=!useAI;
  try{
    if(!input)throw Error('GM_EMPTY_INPUT');
    if(planned&&(!boundPlan||anchor||boundPlan.cursor.steps[boundPlan.cursor.index]!==input||boundPlan.cursor.head.stateHash!==boundRecord.stateHash))throw Error('PLAN_STALE_HEAD');
    if(creatorRequest&&(!boundRecord.state.creatorTools||boundRecord.state.creatorTools.agentMode==='off'))throw Error('CREATOR_AGENT_PERMISSION_REQUIRED');
    await assertFresh();
    const timeline=await boundManager.inspect(await currentHost());check();
    if(timeline.status!=='intact')throw Error('GM_CHAT_TIMELINE_NOT_SAFE');
    const focus=scope==='gameplay'?directorQuery(input):null;if(focus!==null){clearGMReview(directorAdvice(boundRecord.state,focus));status('Advisory only. No mechanical action proposed.');return {ok:false,code:'GM_NO_ACTION'};}
    const {parseGMJSON,parseExplicitPlayerAction,stageGMProposal,requestGMProposal}=await loadGMModule();check();
    const isJSON=input.startsWith('{')||input.startsWith('```');
    let proposal=isJSON?parseGMJSON(input):parseExplicitPlayerAction(input,boundRecord.state),source=isJSON?'pasted JSON':'local';
    if(!proposal&&useAI){
      if(input.length>600)throw Error('GM_PLAYER_INPUT_INVALID');
      if(!modelAvailable())throw Error('GM_MODEL_NOT_CONFIGURED');
      if(!hostLifecycle.promptSource||(/** @type {import('./host/adapter-contracts.js').HostRoot} */(globalThis)).SillyTavern?.getContext?.()?.eventSource!==hostLifecycle.promptSource)throw Error('GM_HOST_LIFECYCLE_UNAVAILABLE');
      if(modelInFlight())throw Error('GM_MODEL_IN_FLIGHT');
      if(hostBusy())throw Error('GM_HOST_GENERATING');
      status(creatorRequest&&boundRecord.state.creatorTools?.agentMode==='auto'?'Interpreting the requested creator edit…':'Interpreting via active host AI. No state changes until confirmed.');
      control('jh-gm-output').textContent='Waiting for one model proposal…';
      proposal=await requestGMProposal({state:boundRecord.state,playerText:input,model:createHostGMModel({assertFresh,isBusy:hostBusy,...(scope==='creator'?{maxOutput:16384}:{})}),signal:controller.signal,preferLocal:false,strategy,scope});
      source='host AI';
      if(!proposal){check();clearGMReview('NO_ACTION — continue roleplay normally. Nothing saved.');status('No mechanical action proposed.');return {ok:false,code:'GM_NO_ACTION'};}
    }
    if(!proposal)throw Error('GM_NO_EXPLICIT_ACTION');
    if(creatorRequest&&proposal.version!==4)throw Error('GM_CREATOR_ACTION_REQUIRED');
    if(planned&&proposal.version===4)throw Error('PLAN_GAMEPLAY_ONLY');
    await assertFresh();
    const sourceRef=`gm-turn:${boundRecord.state.revision+1}`;
    const staged=await stageGMProposal(boundRecord.state,proposal,{sourceRef});
    await assertFresh();
    if(!staged.ok)throw Error(staged.code);
    gmReview={staged,repo:boundRepo,epoch:boundEpoch,chatId:boundChat,anchor,input};
    if(planned)planReview=gmReview;
    if(creatorRequest&&staged.command.gmSchema===4&&boundRecord.state.creatorTools?.agentMode==='auto')autoReview=gmReview;
    const preview=anchor&&quickIntent(input)&&['MEDITATE','WAIT'].includes(staged.command.kind)
      ?turnPreview(staged.review.changes,boundRecord.state):'';
    control('jh-gm-output').textContent=(boundPlan?`Plan step ${boundPlan.cursor.index+1}/${boundPlan.cursor.steps.length}\n`:'')+`${staged.command.kind} · ${autoReview?'CREATOR REQUEST':'REVIEW ONLY'} (${source})\n`+
      `Outcome: ${staged.review.summary}\n`+
      `Next revision: ${staged.review.revision}\n`+
      (staged.review.dice?`D20: ${staged.review.dice.face}\n`:'')+
      (preview?preview+'\n':`State changes:\n${JSON.stringify(staged.review.changes,null,2)}\n`)+
      (autoReview?'Creator Auto is enabled. Applying this requested edit…':'Nothing has been saved. Press Confirm to commit.');
    control('jh-gm-confirm').disabled=false;control('jh-gm-cancel').disabled=false;
    if(!autoReview)status('Dry-run passed. Confirm the proposed outcome or discard it.');
  }catch(e){failureCode=errorMessage(e);if(valid()){clearGMReview(`Proposal not accepted: ${failureCode}`);status(failureCode,true);}}
  finally{
    if(gmRequest===controller)gmRequest=null;
    gmPending=false;
    syncGMControls();
    if(qs('jh-gm-stop'))control('jh-gm-stop').disabled=true;
    creatorTools?.refresh(rpgAdventureStatus());
  }
  if(failureCode)return {ok:false,code:failureCode};
  if(autoReview){if(gmReview!==autoReview||!valid()||controller.signal.aborted)return {ok:false,code:'GM_ABORTED'};return confirmGMAction();}
  return gmReview?{ok:true,review:true}:{ok:false,code:'GM_ABORTED'};
}
/** User-triggered read-only proposal. The creator UI separately reviews and
 * publishes through the ordinary revision-bound manual command path. */
async function runEventDesigner(){
 if(!record||!repo||!active||!chatGuard||gmPending||actionPending||hostBusy()||session.loadingTicket||session.suspended||!session.mounted)throw Error('GM_HOST_GENERATING');
 const start=session.epoch,original=record,repository=repo,host=active,manager=chatGuard;
 gmPending=true;const controller=new AbortController();gmRequest=controller;
 const check=()=>{if(!session.isCurrent(start)||session.suspended||record!==original||repo!==repository||active!==host||chatGuard!==manager||controller.signal.aborted)throw Error('GM_ABORTED');};
 const assertFresh=async()=>{check();const fresh=await currentHost();check();if(!sameHostScope(host,fresh))throw Error('GM_CHAT_CHANGED');await host.storage.assertCurrent();check();if((await manager.inspect(fresh)).status!=='intact')throw Error('GM_CHAT_TIMELINE_NOT_SAFE');if((await manager.readActive())?.stateHash!==original.stateHash)throw Error('STORY_DESIGNER_STALE');check();};
 syncGMControls();if(qs('jh-gm-stop'))control('jh-gm-stop').disabled=false;refreshAdventure();
 try{await assertFresh();const result=await requestEventDesigner({state:original.state,model:async(prompt,options)=>{if(!modelAvailable()||!hostLifecycle.promptSource||(/** @type {import('./host/adapter-contracts.js').HostRoot} */(globalThis)).SillyTavern?.getContext?.()?.eventSource!==hostLifecycle.promptSource)throw Error('GM_MODEL_NOT_CONFIGURED');return createHostGMModel({purpose:'story-designer',maxOutput:1024,assertFresh,isBusy:hostBusy})(prompt,options);},signal:controller.signal});await assertFresh();return result;}
 finally{if(gmRequest===controller)gmRequest=null;gmPending=false;syncGMControls();if(qs('jh-gm-stop'))control('jh-gm-stop').disabled=true;refreshAdventure();}
}
/** @param {boolean} useAI */
async function loadNarrativePlan(useAI){
  if(!record||!repo||!active||!chatGuard||gmPending||actionPending||hostBusy()||session.loadingTicket||session.suspended||!session.mounted)return;
  const start=session.epoch,original=record,repository=repo,host=active,manager=chatGuard,input=control('jh-plan-input').value;
  resetPlan();clearGMReview();clearChatDraft();gmHandoff='';clearPrompt();gmPending=true;
  const controller=new AbortController();gmRequest=controller;
  const valid=()=>session.isCurrent(start)&&!session.suspended&&record===original&&repo===repository&&active===host&&chatGuard===manager&&qs('jh-plan-input')?.value===input&&!controller.signal.aborted;
  const check=()=>{if(!valid())throw Error('GM_ABORTED');};
  const assertFresh=async()=>{check();const fresh=await currentHost();check();if(!sameHostScope(host,fresh))throw Error('GM_CHAT_CHANGED');await host.storage.assertCurrent();check();if((await manager.inspect(fresh)).status!=='intact')throw Error('GM_CHAT_TIMELINE_NOT_SAFE');if((await manager.readActive())?.stateHash!==original.stateHash)throw Error('PLAN_STALE_HEAD');check();};
  syncGMControls();control('jh-gm-stop').disabled=!useAI;
  try{
    await assertFresh();const api=await loadGMModule();check();
    if(useAI&&(!modelAvailable()||!hostLifecycle.promptSource||(/** @type {import('./host/adapter-contracts.js').HostRoot} */(globalThis)).SillyTavern?.getContext?.()?.eventSource!==hostLifecycle.promptSource))throw Error('GM_MODEL_NOT_CONFIGURED');
    control('jh-plan-status').textContent=useAI?'Requesting suggestions only…':'Checking plan…';
    const steps=useAI?await api.requestNarrativePlan({state:original.state,goal:input.trim(),model:createHostGMModel({purpose:'plan',maxOutput:2048,assertFresh,isBusy:hostBusy}),signal:controller.signal}):api.parseManualPlan(input);
    await assertFresh();if(!steps){resetPlan('NO_ACTION — no plan suggested.');return;}
    narrativePlan={cursor:api.createPlanCursor(planHead(original),steps),repo:repository,epoch:start};showPlan();
  }catch(e){if(session.isCurrent(start)&&qs('jh-plan-input')?.value===input)resetPlan('Plan not loaded: '+errorMessage(e));}
  finally{if(gmRequest===controller)gmRequest=null;gmPending=false;syncGMControls();if(qs('jh-gm-stop'))control('jh-gm-stop').disabled=true;creatorTools?.refresh(rpgAdventureStatus());}
}
async function reviewNextPlanStep(){
  const plan=narrativePlan;if(!plan||!record||!repo||gmPending||actionPending||session.suspended||session.loadingTicket||hostBusy()||planReview)return;
  if(plan.repo!==repo||plan.epoch!==session.epoch||plan.cursor.head.stateHash!==record.stateHash||plan.cursor.head.branchId!==record.state.branchId||plan.cursor.index>=plan.cursor.steps.length){resetPlan('Plan expired.');syncGMControls();return;}
  clearChatDraft();control('jh-gm-input').value=plan.cursor.steps[plan.cursor.index];await reviewGMAction(true,false,true);
}
async function searchNarrativeMemory(){
  if(!record||!repo||!active||!chatGuard||gmPending||actionPending||session.suspended||session.loadingTicket)return;
  const original=record,repository=repo,host=active,manager=chatGuard,start=session.epoch,query=control('jh-memory-query').value.trim(),request=++memoryRequest;
  const valid=()=>session.isCurrent(start)&&!session.suspended&&record===original&&repo===repository&&active===host&&chatGuard===manager&&request===memoryRequest&&qs('jh-memory-query')?.value.trim()===query;
  memoryRecord=original;control('jh-memory-output').textContent='Reading committed journal…';
  try{await host.storage.assertCurrent();if(!valid())return;const fresh=await currentHost();if(!sameHostScope(host,fresh)||(await manager.inspect(fresh)).status!=='intact'||(await manager.readActive())?.stateHash!==original.stateHash)throw Error('MEMORY_STALE_HEAD');if(!valid())return;
    const rows=await repository.narrativeTimeline(original.state.branchId,{query,expectedHeadHash:original.stateHash});
    await host.storage.assertCurrent();if(!valid())return;const finalHost=await currentHost();if(!sameHostScope(host,finalHost)||(await manager.inspect(finalHost)).status!=='intact'||(await manager.readActive())?.stateHash!==original.stateHash)throw Error('MEMORY_STALE_HEAD');if(!valid())return;
    control('jh-memory-output').textContent=rows.length?rows.map(r=>`r${r.revision} / t${r.tick} ${r.kind}${r.creatorEdit?' [Creator edit — not earned]':''}: ${r.summary}`).join('\n'):'No matching committed event in this branch window.';
  }catch(e){if(valid())control('jh-memory-output').textContent='Memory unavailable: '+errorMessage(e);}
}
/** A creator request is explicit player input, independent of the chat stream.
 * @param {string} text */
async function runCreatorRequest(text){
  if(!record||!repo||rpgAdventureStatus().busy)return {ok:false,code:'CREATOR_BUSY_OR_NO_CAMPAIGN'};
  if(!record.state.creatorTools||record.state.creatorTools.agentMode==='off')return {ok:false,code:'CREATOR_AGENT_PERMISSION_REQUIRED'};
  clearChatDraft();clearGMReview();control('jh-gm-input').value=text.trim();
  const outcome=await reviewGMAction(true,true);
  if(outcome?.ok&&'review' in outcome){control('jh-gm-panel').open=true;control('jh-gm-confirm').focus({preventScroll:true});control('jh-gm-panel').scrollIntoView({block:'start'});}
  return outcome??{ok:false,code:'GM_ABORTED'};
}
async function confirmGMAction(){
  if(!session.mounted||session.suspended||session.loadingTicket)return;
  const bound=gmReview,manager=chatGuard,boundPlan=planReview===gmReview?narrativePlan:null;
  if(!bound||gmPending||actionPending||hostBusy()||bound.input!==control('jh-gm-input').value.trim()){status('No approved proposal available.',true);return;}
  gmPending=true;actionPending=true;
  control('jh-gm-confirm').disabled=true;control('jh-gm-cancel').disabled=true;
  syncGMControls();
  const manual=ownedButtons(control('jianghu-panel'),'#jh-actions button, #jh-gift-stones, #jh-social-approach, #jh-share-report, #jh-negotiate, #jh-life-enable, #jh-life-observe, #jh-rel-enable, #jh-rel-request, #jh-rel-keep');manual.forEach(b=>b.disabled=true);
  try{
    const host=active;if(!host||!manager)throw Error('GM_CHAT_CHANGED');
    const isCurrent=()=>session.isCurrent(bound.epoch)&&bound.repo===repo&&bound.chatId===active?.chatId&&host===active&&manager===chatGuard;
    const outcome=await commitReviewed({review:bound,manager,host,getHost:currentHost,isCurrent,isApproved:()=>bound===gmReview&&bound.input===qs('jh-gm-input')?.value.trim(),isBusy:hostBusy,reconcile:syncGuardBeforeMutation,loadGM:loadGMModule,sameScope:sameHostScope,requireTurn:requireSamePlayerTurn,captureCheckpoint:captureChatCheckpoint});
    if(!outcome||!isCurrent())return;
    const {result,saved,handoff,warning:bindingWarning}=outcome;
    gmHandoff=handoff;
    if(boundPlan&&boundPlan===narrativePlan){try{const {advancePlanCursor}=await loadGMModule();if(!isCurrent())return;if(boundPlan===narrativePlan){narrativePlan={...boundPlan,cursor:advancePlanCursor(boundPlan.cursor,bound.staged,planHead(saved))};showPlan();}}catch{resetPlan('Step committed, but plan could not advance. Review the journal.');}}
    clearChatDraft();clearGMReview(`Committed: ${result.receipt.summary} (revision ${result.revision}).\n\n${gmHandoff}`);
    record=saved;render();if(['TRAVEL_LOCATION','WALK_LOCATION','EXPEDITION_TRAVEL','WORLD_EXPEDITION_TRAVEL'].includes(bound.staged.command.kind))worldMap?.followPlayer();else worldMap?.refresh();status(`GM committed: ${result.receipt.summary}${bindingWarning}`,!!bindingWarning);
    return {ok:true,revision:result.revision};
  }catch(e){const code=errorMessage(e);if(bound.epoch===session.epoch&&bound.repo===repo){clearChatDraft();clearGMReview(`Proposal expired or failed: ${code}`);status(code,true);}return {ok:false,code};}
  finally{
    gmPending=false;actionPending=false;
    syncGMControls();
    for(const button of (panel()?ownedButtons(control('jianghu-panel'),'#jh-actions button'):[]))button.disabled=!record||actionPending;if(record)render();
  }
}
async function previewNarratorPrompt(){
  const output=qs('jh-prompt-preview');if(!output)return;output.hidden=false;
  if(!record){output.textContent='No active campaign.';return;}
  const runEpoch=session.epoch,oldRecord=record,settings=preferences;
  const valid=()=>runEpoch===session.epoch&&oldRecord===record&&settings===preferences&&qs('jh-prompt-preview')===output;
  const data=await assembleNarratorPrompt({state:oldRecord.state,event:oldRecord.event,query:'',preferences:settings,isCurrent:valid,loadIndex:loadPublicContextIndex,onLoreError:e=>status('Lore index unavailable: '+errorMessage(e),true)});
  if(!data||!valid())return;
  output.textContent=`Profile: ${data.profile}${data.fallbackProfile?` (compact ${data.fallbackProfile} fallback)`:``} | estimated ${data.estimatedTokens}/${settings.budget} byte-proxy units${data.overBudget?` (essential state needs ${data.minimumBudget})`:``} | ${data.bytes} UTF-8 bytes | ${data.loreCount} lore snippets\n\n${data.text}`;
}
/** Explicit repair; never retry the player's original action. */
async function recoverIndexes(){
  const button=qs('jh-recover-index');
  if(!button||!session.mounted||session.suspended||session.loadingTicket||actionPending||gmPending||hostBusy()){status('Wait until the current host operation finishes.',true);return;}
  const ticket=session.epoch,originalRepo=repo,originalManager=chatGuard,scope=active;
  const valid=()=>session.isCurrent(ticket)&&repo===originalRepo&&chatGuard===originalManager&&button===qs('jh-recover-index');
  actionPending=true;button.disabled=true;syncGMControls();clearPrompt();clearGMReview();gmHandoff='';
  try{
    const host=await currentHost();if(!valid()||(scope&&!sameHostScope(scope,host)))return;
    const boundRepo=originalRepo??new CampaignRepository(host.storage);
    const manager=originalManager??new ChatBranchReconciler(boundRepo,host.storage,host.chatId);
    const branch=await manager.activeBranch();if(!valid())return;
    await host.storage.assertCurrent();if(!valid())return;
    status('Auditing branch before index recovery…');
    const result=await boundRepo.recoverCommandIndexes(branch);
    if(valid())status(`Index recovery verified: ${result.recovered} restored, revision ${result.revision}. Refresh before acting.`);
  }catch(e){if(valid())status(`Index recovery refused: ${errorMessage(e)}`,true);}
  finally{actionPending=false;syncGMControls();if(button===qs('jh-recover-index'))button.disabled=false;if(valid())render();}
}
/** Explicit offline migration. Never delete commits or rewrite a branch pointer. */
async function optimizeSaveHistory(){
  const button=qs('jh-optimize-save');
  if(!button||!record||!repo||!chatGuard||actionPending||gmPending){status('No ready campaign or another operation is running.',true);return;}
  const boundRepo=repo,runEpoch=session.epoch,expected=record.stateHash;
  actionPending=true;button.disabled=true;syncGMControls();
  try{
    const branch=await chatGuard.activeBranch();
    const result=await boundRepo.compactHistory(branch);
    if(boundRepo!==repo||runEpoch!==session.epoch)return;
    const fresh=await boundRepo.read(branch);
    if(!fresh||fresh.stateHash!==expected)throw Error('STATE_CHANGED_DURING_OPTIMIZATION');
    record=fresh;
    status(`History optimized: ${result.optimized} legacy records converted; ${result.checkpoints} checkpoints retained.`);
  }catch(e){if(boundRepo===repo&&runEpoch===session.epoch)status(`History optimization failed safely: ${errorMessage(e)}`,true);}
  finally{actionPending=false;syncGMControls();if(button)button.disabled=false;if(boundRepo===repo&&runEpoch===session.epoch)render();}
}
let searchRequest=0;
/** @param {Event} e */
async function onSearch(e){
  const el=qs('jh-world-results'),input=e.target;if(!el||!(input instanceof HTMLInputElement))return;
  const q=input.value,request=++searchRequest;
  const valid=()=>session.mounted&&!session.suspended&&request===searchRequest&&el===qs('jh-world-results')&&input.value===q;
  if(q.length<2){el.textContent='Enter at least two characters.';return;}
  try{
    const [{searchPublicCatalog},catalog]=await Promise.all([loadBrowserModule(),loadPublicContextIndex()]);
    if(!valid())return;
    const hits=searchPublicCatalog(catalog,q,10);
    el.innerHTML=hits.map(x=>`<details><summary>${safe(x.title)} <small>(${safe(x.kind)})</small></summary><p>${safe(x.text.slice(0,1700))}</p></details>`).join('')||'No matches.';
  }catch(err){if(valid())el.textContent=`Worldpack unavailable: ${errorMessage(err)}`;}
}

// Host-native generation injection. Clear first, then stage only after a
// fresh campaign/host check. No API request or campaign write from interceptor.
/** @param {unknown} chat @param {unknown} _maxContext @param {unknown} _abort @param {unknown} type */
async function generateInterceptor(chat,_maxContext,_abort,type){
  return stageNarrator(chat,type);
}
/** @param {string} message */
function narratorStatus(message){
  const el=qs('jh-narrator-link');if(el)el.textContent=message;
}
/** @param {unknown} chat @param {unknown} type @param {null|(()=>boolean)} [serverGuard] */
async function stageNarrator(chat,type,serverGuard=null){
  if(!serverGuard)clearPrompt();
  const generation=narratorBridge.epoch;
  if(!Array.isArray(chat))return;
  discardOwnedNarratorContext(chat);
  if(!session.mounted||session.suspended||session.loadingTicket||actionPending||gmPending||!preferences.enabled||!supportsNarration(type)||!record||!active)return;
  const current=record,scope=active,runEpoch=session.epoch,settings=preferences,repository=repo,manager=chatGuard;
  const valid=()=>(!serverGuard||serverGuard())&&session.mounted&&!session.suspended&&!session.loadingTicket&&!actionPending&&!gmPending&&generation===narratorBridge.epoch&&session.epoch===runEpoch&&record===current&&active===scope&&preferences===settings&&repo===repository&&chatGuard===manager&&settings.enabled;
  const isCurrent=async()=>{if(!valid())return false;try{await scope.storage.assertCurrent();return valid();}catch{return false;}};
  if(!await isCurrent())return;
  if(manager){try{const check=await manager.inspect(await currentHost());if(check.status!=='intact')return;}catch{return;}}
  const result=await assembleNarratorPrompt({state:current.state,event:current.event,query:latestNarratorQuery(chat),preferences:settings,isCurrent,loadIndex:loadPublicContextIndex,recall:repository?async query=>(await repository.narrativeTimeline(current.state.branchId,{query:query.slice(0,256),lookback:64,limit:3,expectedHeadHash:current.stateHash})).filter(r=>r.revision<current.state.revision).slice(0,2):undefined});
  if(!result||!valid())return;
  const ctx=(/** @type {import('./host/adapter-contracts.js').HostRoot} */(globalThis)).SillyTavern?.getContext?.();
  if(!capabilities().promptReady||!hostLifecycle.promptSource||ctx?.eventSource!==hostLifecycle.promptSource)return;
  if(valid()&&publishHostPrompt(ctx,result.text,isCurrent,!!serverGuard)){
    narratorStatus((serverGuard?'Multihog':'SillyTavern')+` · context staged · Rev ${current.state.revision} · ${result.bytes} bytes (delivery unverified)`);
  }
}
/** @type {typeof globalThis & {jianghuGenerateInterceptor?:typeof generateInterceptor}} */
const generationHost=globalThis;
generationHost.jianghuGenerateInterceptor=generateInterceptor;

if(typeof document!=='undefined'){
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',activate,{once:true});
  else activate();
}
export {activate,deactivate,activate as enable,deactivate as disable};
