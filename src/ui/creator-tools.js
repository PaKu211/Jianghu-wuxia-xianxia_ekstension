import {huaCultivationView} from '../world/mount-hua-cultivation.js';
import {huaResponseEligible,huaResponseView} from '../world/mount-hua-response.js';
import {sealFieldEligible,sealFieldView} from '../world/seal-field.js';
import {cleansingView} from '../world/cleansing.js';
import {alphaPleaView,CLEANSING_EVENT} from '../world/alpha-plea.js';
import {ALPHA_EVENT,corruptedDenView} from '../world/corrupted-den.js';
import {DEN_EVENT,WAVE_EXIT} from '../world/first-wave.js';
import {canonicalProgressionView,INIT_EVENT,WAVE_EVENT} from '../world/canonical-progression.js';
import {campaignPresetView} from './campaign-presets.js';
import {proceduralStoryView,storyDesignerCandidates,makeDesignerProposal,validStoryFraming,validateDesignerProposal} from '../world/procedural-story.js';
import {regionalMarketView,SHIPMENT_CAP,GRAIN_LOT,TRANSIT_TICKS,FARM_PRICE} from '../world/regional-market.js';
import {regionalAgricultureView,FOOD_CYCLE} from '../world/regional-agriculture.js';
import {frontierSealView,SEAL_CHOICES,frontierDefenseView,FRONTIER_ENEMY_ID,FORT_QUEST,questResolutionView,mineralQuestView,antidoteQuestView,localQuestWorkView,LOCAL_WORK_TASKS,ANTIDOTE_QUEST,ANTIDOTE_LOTS,MINERAL_QUEST,MINERAL_ROUTES,BLIGHT_CHOICES,BLIGHT_REWARD} from '../world/quest-resolution.js';
import {beastTideView,BEAST_TIDE_QUEST,FIELD_HELP} from '../world/quest-field-event.js';
import {expeditionQuestView,PERMAFROST_QUEST} from '../world/quest-expedition.js';
import {triggerQuestsView} from '../world/trigger-quests.js';
import {authoredEventsView} from '../world/authored-event-runtime.js';
import {worldOpportunitiesView} from '../world/dynamic-opportunities.js';
import {worldDirectorView} from '../world/world-director.js';
import {localNpcContentions,localNpcCooperation} from '../world/npc-awareness.js';
import {npcArcView} from '../world/npc-arcs.js';
import {npcStoryView} from '../world/npc-story.js';
import {localNpcGoals,npcGoalDecision,localNpcGoalCompletions} from '../world/npc-goals.js';
import {SOURCE_SHOP} from '../source-systems/acquisition.js';
import {atNpcPlot,NPC_ACTIVITY_TERMS,npcActivityBalance,localPeerEvidence,peerAgreementsView} from '../world/npc-activity.js';
import {NPC_RESOURCE_ITEMS,npcResourceCount,localResourceMember,FOUNDATION_PILL,beastHealingReady,verifiedBeastBond,BEAST_HEALING_PILL} from '../world/npc-resources.js';
import {trainingComplete,trainingCap} from '../world/npc-cultivation.js';
import {partyCandidate,partyMember,npcLoadout,PARTY_LIMIT} from '../world/npc-roster.js';
import {NPC_TACTIC_PROFILES} from '../world/npc-tactics-index.js';
import {REALMS} from '../core/realms.js';
import {activeGroup,pendingEnemies} from '../world/npc-party.js';
import {npcSocialView} from '../world/npc-social.js';
import {npcCombatView} from '../world/npc-combat.js';
/** Campaign-local edits and cheats. Every edit uses the normal command journal;
 * text entered here is never evaluated as markup or JavaScript. */
import {preview} from '../core/kernel.js';
import {parseCreatorNumericText} from '../creator/numeric-input.js';
import {creatorToolsView} from '../creator/creator-tools.js';
import {CREATOR_ITEM_SLOTS,CREATOR_BONUS_VARIABLES,parseCreatorItemQuantityText} from '../creator/items.js';
import {studioTargetsEnemy,studioCombatTargets} from '../creator/studio-combat.js';
import {worldStudioView,STUDIO_LIMIT} from '../creator/world-studio.js';
import {questStudioView,QUEST_STUDIO_LIMIT,QUEST_STUDIO_TRAINABLE_SKILLS,QUEST_STUDIO_PRODUCTION_TARGETS} from '../creator/quest-studio.js';
import {WORLD_EXPEDITION_LOCATIONS} from '../world/world-expedition-map.js';
import {REGISTRY} from '../source-systems/data/public-registry.js';
import {AUTHORED_PRESENCE} from '../world/living-index.js';
import {delegatedButton} from './controls.js';
import {syncOptions} from './render-stability.js';

/** @typedef {import('../core/kernel.js').KernelState} CreatorState */
/** @typedef {{state:CreatorState|null,busy:boolean,scopeKey:string}} CreatorStatus */
/** @typedef {{kind:string,payload:Record<string,unknown>}} CreatorAction */
/** @typedef {{root:HTMLElement,type:HTMLSelectElement,variable:HTMLSelectElement,value:HTMLInputElement,remove:HTMLButtonElement}} BonusControls */
/** @type {Record<string,string>} */
const reasons={
 CREATOR_SOURCE_REQUIRED:'Create a source character before editing inventory.',
 CREATOR_PROFILE_REQUIRED:'Create a source character before using these tools.',
 CREATOR_RESOURCE_UNAVAILABLE:'Enable RPG progression to edit Willpower.',
 CREATOR_RPG_REQUIRED:'Enable RPG progression to edit Willpower.',
 CREATOR_WILLPOWER_REQUIRES_RPG:'Enable RPG progression to edit Willpower.',
 CREATOR_ITEM_UNKNOWN:'Choose an item from the catalog, or define a custom item below.',
 CREATOR_UNKNOWN_ITEM:'Choose an item from the catalog, or define a custom item below.',
 CREATOR_ITEM_INSUFFICIENT:'The inventory does not contain that many items.',
 CREATOR_INSUFFICIENT_ITEMS:'The inventory does not contain that many items.',
 CREATOR_CURRENCY_INSUFFICIENT:'The wallet does not contain that amount.',
 CREATOR_AGENT_DISABLED:'Choose Review or Apply requested edits to use the agent.',
 CREATOR_AGENT_PERMISSION_REQUIRED:'Save Review or Apply requested edits as the agent preference first.',
 CREATOR_AMOUNT_INVALID:'Enter a whole number from 0 to 9,007,199,254,740,991.',
 CREATOR_VALUE_OUT_OF_RANGE:'The resulting value must be nonnegative and within the displayed resource maximum.',
 CREATOR_NUMERIC_OVERFLOW:'This change is larger than the number format can store exactly. Choose a smaller value.',
 CREATOR_ITEM_DEFINITION_INVALID:'Use a new custom name of up to 80 characters, a valid slot and a whole-number quantity.',
 CREATOR_ITEM_BONUSES_INVALID:'Choose a variable and whole-number amount for each bonus. Each variable can appear once per type; damage and armor must be nonnegative.',
 CREATOR_CUSTOM_ITEM_LIMIT:'This campaign already has 256 custom item definitions. Edit one of your existing items.',
 GM_MODEL_NOT_CONFIGURED:'No model is configured in this host. Use the simple request examples or the player controls above.',
 PROCEDURAL_STORY_PREREQUISITES:'Enable world expeditions, public NPC network and regional agriculture first.',
 PROCEDURAL_STORY_SCENE_BUSY:'Finish the current encounter or recover first.',
 PROCEDURAL_STORY_NOT_AVAILABLE:'This local offer is no longer available or new stories are paused.',
 PROCEDURAL_STORY_NOT_OBSERVABLE:'The required local evidence has not yet been observed.',
 PROCEDURAL_STORY_NOT_OPEN:'This optional story is already closed.',
 REGIONAL_MARKET_PREREQUISITES:'Enable world expeditions, public NPC network and regional agriculture first.',
 REGIONAL_MARKET_HOSTILITY:'Resolve the trader’s existing grievance or known conflict first.',
 REGIONAL_MARKET_SCENE_BUSY:'Finish combat or seclusion first.',
 REGIONAL_MARKET_PAUSED:'Resume the grain market first.',
 REGIONAL_MARKET_FARM_CONTACT:'Meet Grain Master Bo-Ri in the current area of Spirit Grain Farm.',
 REGIONAL_MARKET_MERCHANT_CONTACT:'Meet Grain Master Ho Taek at Grain Market Town.',
 REGIONAL_MARKET_TRANSIT_BUSY:'One shipment is already on the road.',
 REGIONAL_MARKET_DESTINATION_CAPACITY:'The receiving warehouse has insufficient unreserved space.',
 REGIONAL_MARKET_FARM_STOCK:'Not enough prepared grain lots at the farm.',
 REGIONAL_MARKET_STOCK:'Not enough grain lots for this order.',
 REGIONAL_MARKET_CARGO_STOCK:'Not enough owned cargo lots.',
 REGIONAL_MARKET_CARGO_CAPACITY:'The cargo capacity is insufficient.',
 REGIONAL_MARKET_FUNDS:'Not enough Spirit Stones.',
 REGIONAL_MARKET_MERCHANT_FUNDS:'The market cannot fund that buyback.',
 REGIONAL_MARKET_QUOTE_CHANGED:'The quote has changed; review the current price.',
 AGRICULTURE_PROFILE_REQUIRED:'Requires a supported Sealed Heavens source campaign.',
 AGRICULTURE_SCENE_BUSY:'Finish the active encounter first.',
 QUEST_FIELD_PREPARATION_REQUIRED:'Accept the optional Beast Tide quest and survey both forest areas first.',
 QUEST_FIELD_OUTPOST_REQUIRED:'Return to Outpost Clearing to assist.',
 QUEST_FIELD_ALREADY_RECORDED:'A result is already recorded. Retract a story confirmation before doing field work.',
 QUEST_FIELD_SCENE_BUSY:'Recover Vitality and finish the conflicting scene before helping.',
 TRIGGER_QUEST_FIELD_ENABLE_INVALID:'Enable multi-objective expeditions first; field events are optional.',
 QUEST_EXPEDITION_PREPARATION_REQUIRED:'Accept and survey the ruins first.',
 QUEST_EXPEDITION_SITE_OR_SCENE_REQUIRED:'Return to the ruins and finish the current conflicting scene.',
 QUEST_EXPEDITION_OPEN_INVALID:'Retract story confirmations first or recover enough Vitality.',
 QUEST_EXPEDITION_NOT_ACTIVE:'The expedition has not started or is already closed.',
 QUEST_EXPEDITION_PRESS_INVALID:'Choose a valid deeper route only once.',
 QUEST_EXPEDITION_MECHANICAL_ACTIVE:'Mechanical expedition receipts cannot be replaced by story confirmation.',
 QUEST_RESOLUTION_PREPARATION_REQUIRED:'Finish the preparation receipts first.',
 QUEST_RESOLUTION_SCENE_BUSY:'Resolve the current dangerous scene and recover first.',
 QUEST_BLIGHT_PLOT_REQUIRED:'Return to Garden of Ages at Everspring Gardens.',
 QUEST_BLIGHT_FARMER_REQUIRED:'Wait for Farmer Soo-Jin to be in your current area.',
 QUEST_BLIGHT_OBSERVATION_PENDING:'Allow the plot to grow until the displayed observation tick.',
 QUEST_BLIGHT_FUNDS:'Not enough Spirit Stones for this field trial.',
 QUEST_BLIGHT_QI:'Not enough usable Qi for purification.',
 QUEST_MINERAL_LOCATION_REQUIRED:'Travel to the stated handover location.',
 QUEST_MINERAL_CONTACT_REQUIRED:'Meet the named living contact in your current area.',
 QUEST_MINERAL_HOSTILITY:'Resolve outstanding hostility before asking this contact.',
 QUEST_MINERAL_NO_CARGO:'No sealed sample is available to transfer.',
 QUEST_FRONTIER_DUSK_REQUIRED:'Return during dusk (tick 72–79 of each 96-tick cycle).',
 QUEST_FRONTIER_PREPARATION_REQUIRED:'Complete the three fort field tasks and enable NPC Combat first.',
 QUEST_FRONTIER_GATE_REQUIRED:'Go to Ashen Frontier Fort gate.',
 QUEST_FRONTIER_RETRACT_STORY:'Retract the conflicting story objective before starting the encounter.',
 QUEST_FRONTIER_ALREADY_ATTEMPTED:'This branch already attempted the gate defense.',
 QUEST_FRONTIER_CAPTAIN_UNAVAILABLE:'The captain is unavailable or hostile.',
 QUEST_FRONTIER_SCENARIO_VITALS:'Scenario opponent vitals are not editable; player Creator Tools remain available.',
 QUEST_SEAL_DEFENSE_REQUIRED:'Complete the verified gate defense and watch first.',
 QUEST_SEAL_SITE_REQUIRED:'Return to the Ashen Frontier Fort gate.',
 QUEST_SEAL_INSPECTION_REQUIRED:'Inspect the exterior support first.',
 QUEST_SEAL_ALREADY_INSPECTED:'The local observation has already been recorded.',
 QUEST_SEAL_ALREADY_RESOLVED_OR_RETRACT_STORY:'Already resolved; retract a story-only confirmation to choose a mechanical outcome.',
 QUEST_SEAL_FUNDS:'Reinforcement costs 4 Spirit Stones.',
 QUEST_SEAL_QI:'Reinforcement requires 12 usable Qi.',
 QUEST_LOCAL_WORK_SITE_REQUIRED:'Go to the location and area named for the next field task.',
 QUEST_LOCAL_WORK_EXERTION_LIMIT:'Recover health before the drill; more than half your maximum HP must remain.',
 QUEST_LOCAL_WORK_RETRACT_STORY:'Retract conflicting ward story confirmation first.',
 QUEST_LOCAL_WORK_PREREQUISITE:'Complete the preceding field task first.',
 QUEST_ANTIDOTE_SITE_REQUIRED:'Travel to the collection site named in the case journal.',
 QUEST_ANTIDOTE_EXPOSURE_LIMIT:'Recover health before collecting; more than half your maximum HP must remain after the collection strain.',
 QUEST_ANTIDOTE_RETRACT_STORY:'Retract the conflicting story confirmation before recording a mechanical receipt.',
 QUEST_ANTIDOTE_CONSULT_REQUIRED:'Consult Mu in the Alchemy Chamber first.',
 QUEST_ANTIDOTE_LOTS_REQUIRED:'Collect all three sealed lots first.',
 QUEST_ANTIDOTE_BREW_REQUIRED:'Assist Mu with the preparation first.',
 QUEST_STUDIO_DEFINITION_INVALID:'Use an exact public target name, 1-3 objectives, a slug ID, and a reward up to 10000 Spirit Stones.',
 QUEST_STUDIO_CUSTOM_TARGET_UNKNOWN:'Define that custom NPC or technique in World Studio before creating a quest.',
 QUEST_STUDIO_ALREADY_ACCEPTED:'This quest has already started and cannot be rewritten.',
 QUEST_STUDIO_OBJECTIVES_PENDING:'Finish the listed objectives through gameplay before claiming the reward.',
 QUEST_STUDIO_LIMIT:'This campaign already contains 32 custom sidequests.',
 QUEST_STUDIO_ALREADY_CLAIMED:'This reward was already claimed.',
 STUDIO_NOT_ENABLED:'Enable World Studio first.',
 STUDIO_LOCATION_UNSUPPORTED:'Choose a mapped public area or a public location without subareas.',
 STUDIO_NPC_NOT_PRESENT:'This NPC is not at your current area.',
 STUDIO_COOLDOWN:'Wait until the displayed ready tick.',
 STUDIO_RPG_REQUIRED:'Enable RPG progression before using a Willpower recovery technique.',
 ABILITY_QI_RECOVERY_BLOCKED:'A Qi recovery seal prevents this technique.',
 STUDIO_COMBAT_POWER_REQUIRED:'Enable realm combat hierarchy in the combat panel first.',
 STUDIO_COMBAT_TARGET_INVALID:'Choose a living combat actor in your area.',
 STUDIO_TARGET_REQUIRED:'This technique needs the matching self or targeted action.',
 STUDIO_NO_EFFECT:'This resource is already full.',
 STUDIO_NAME_EXISTS:'Choose a different name or edit the same definition ID.',
 STUDIO_NPC_DEFINITION_INVALID:'Use a unique NPC name, lowercase slug ID and short single-line role and description.',
 STUDIO_ABILITY_DEFINITION_INVALID:'Use a unique technique name, lowercase slug ID and valid effect, amount, Qi cost and cooldown.',
 NPC_SOCIAL_RECONCILE_COOLDOWN:'Give the other party time before another apology.',
 NPC_SOCIAL_MEDIATION_COOLDOWN:'Wait for the local report to relay and the mediation cooldown to finish.',
 NPC_SOCIAL_MEDIATION_TRUST_REQUIRED:'Earn the report witness\'s trust through existing interactions before mediating.',
 STORY_ACTIONABLE_REAL_ACTION_REQUIRED:'Use the existing reconciliation or mediation action; observation alone cannot resolve this objective.',
 GM_CREATOR_ACTION_REQUIRED:'Ask for one creative edit in this panel.',
 CREATOR_NO_EFFECT:'This value is already set. Choose another amount.',
 CREATOR_ITEM_CANONICAL:'Choose a new custom name; source item names stay in the catalog.',
 SOURCE_ITEM_NOT_OWNED:'Add this item before equipping it.',
 SOURCE_ITEM_NOT_EQUIPPABLE:'This item has no equipment slot.',
 SOURCE_SLOT_EMPTY:'There is no equipped item in this slot.',
};
/** @param {string} code */
export const explainCreatorReason=code=>reasons[code]??code.replaceAll('_',' ').toLowerCase();
/** @param {CreatorStatus} status */
const stamp=status=>status.state?`${status.scopeKey}/${status.state.campaignId}/${status.state.branchId}/${status.state.revision}/${status.state.eventHeadHash}`:'';
/** @param {CreatorStatus} status */
const scopeOf=status=>status.state?`${status.scopeKey}/${status.state.campaignId}/${status.state.branchId}`:'';
/** @param {HTMLInputElement} node */
const integer=node=>node.value.trim()===''?NaN:Number(node.value);
/** @param {string} value */
const label=value=>value==='hp'?'HP':value==='qi'?'Qi':value==='willpower'?'Willpower':value==='meridians'?'Meridian integrity':value==='spirit_stones'?'Spirit Stones':value==='copper'?'Copper':value;

/** @param {HTMLElement} root @param {{onAction:(kind:string,payload:Record<string,unknown>)=>Promise<void>,getStatus:()=>CreatorStatus,onAgentRequest?:(text:string)=>Promise<unknown>,onStoryDesign?:()=>Promise<Awaited<ReturnType<typeof import('../ai/event-designer.js').requestEventDesigner>>>}} ui */
export function mountCreatorTools(root,ui){
 root.innerHTML=`<p data-creator-part="empty" class="jh-muted">Create a character to add items, adjust resources and make your own equipment.</p>
 <div data-creator-part="body" hidden>
 <p data-creator-part="status"></p><p class="jh-muted">Your campaign, your rules. Edits take no game time and are included in saves and replay. Use any of these tools whenever you want.</p>
 <div class="jh-creator-grid">
 <article class="jh-creator-card"><h3>Items and equipment</h3>
 <label>Find an item <input data-creator-field="search" type="search" maxlength="90" placeholder="Sword, pill, cauldron…" autocomplete="off"></label>
 <label class="jh-creator-check"><input data-creator-field="owned-only" type="checkbox"> Show only owned items</label>
 <label>Item <select data-creator-select="item" aria-label="Creator item"></select></label>
 <p data-creator-part="item-description" class="jh-muted"></p><p data-creator-part="item-current"></p><p data-creator-part="item-bonuses" class="jh-muted"></p>
 <div class="jh-creator-fields"><label>Change <select data-creator-select="item-operation"><option value="add">Add</option><option value="remove">Remove</option><option value="set">Set total to</option></select></label><label>Quantity <input data-creator-field="item-quantity" type="number" min="0" step="1" value="1" inputmode="numeric"></label></div>
 <div class="jh-btns"><button type="button" data-creator-action="item">Apply item change</button><button type="button" data-creator-action="equip">Equip item</button><button type="button" data-creator-action="unequip">Unequip item</button><button type="button" data-creator-local="load-item">Edit this custom item</button></div><p data-creator-part="item-note" class="jh-muted"></p>
 </article>
 <article class="jh-creator-card"><h3>Money</h3><p data-creator-part="wallet"></p>
 <div class="jh-creator-fields"><label>Currency <select data-creator-select="currency" aria-label="Creator currency"></select></label><label>Change <select data-creator-select="currency-operation"><option value="add">Add</option><option value="remove">Remove</option><option value="set">Set balance to</option></select></label></div>
 <label>Amount <input data-creator-field="currency-amount" type="number" min="0" step="1" value="1000" inputmode="numeric"></label><button type="button" data-creator-action="currency">Apply money change</button><p data-creator-part="currency-note" class="jh-muted"></p>
 <h3>Health and resources</h3><p data-creator-part="resources"></p>
 <div class="jh-creator-fields"><label>Resource <select data-creator-select="resource" aria-label="Creator resource"></select></label><label>Change <select data-creator-select="resource-operation"><option value="set">Set to</option><option value="add">Add</option><option value="remove">Remove</option><option value="refill">Fill to maximum</option></select></label></div>
 <label data-creator-part="resource-amount-label">Amount <input data-creator-field="resource-amount" type="number" min="0" step="1" value="100" inputmode="numeric"></label>
 <div class="jh-btns"><button type="button" data-creator-action="resource">Apply resource change</button><button type="button" data-creator-action="restore">Restore everything / revive</button></div><p data-creator-part="resource-note" class="jh-muted"></p>
 </article>
 </div>
 <details class="jh-creator-card" data-creator-part="custom-panel"><summary>Create or edit your own item</summary>
 <p class="jh-muted">Give your item a name and description. Choose a slot and numeric bonuses if it should work as equipment. You can update your custom items later.</p>
 <div class="jh-creator-fields"><label>Custom item name <input data-creator-field="custom-name" maxlength="80" autocomplete="off" placeholder="Wanderer’s lucky sword"></label><label>Equipment slot <select data-creator-select="custom-slot" aria-label="Custom equipment slot"></select></label></div>
 <label>Description <textarea data-creator-field="custom-description" maxlength="2000" rows="3" placeholder="Describe the item in your own words."></textarea></label>
 <p class="jh-muted">Bonuses apply while equipped. Descriptions remain story text; describe effects in these numeric fields to make them mechanical.</p>
 <div data-creator-part="bonuses"></div><button type="button" data-creator-local="add-bonus">Add numeric bonus</button>
 <label>Quantity after saving <input data-creator-field="custom-quantity" type="number" min="0" step="1" value="1" inputmode="numeric"></label>
 <div class="jh-btns"><button type="button" data-creator-action="define-item">Save custom item</button><button type="button" data-creator-local="new-item">Clear for a new item</button></div><p data-creator-part="custom-note" class="jh-muted"></p>
 </details>
 <details class="jh-creator-card" data-creator-part="quest-panel"><summary>Quest Studio · create sidequests</summary>
 <p class="jh-muted">Make your own evidence-tracked sidequest. Objectives only progress after real gameplay actions. Rewards are authored Spirit Stones; this does not complete a canonical quest.</p>
 <div class="jh-creator-fields"><label>Quest ID <input data-creator-field="quest-id" maxlength="48" autocomplete="off" placeholder="tea-road-journey"></label><label>Title <input data-creator-field="quest-title" maxlength="80" autocomplete="off" placeholder="The Road to Amber Brew"></label></div>
 <label>Description <textarea data-creator-field="quest-description" maxlength="600" rows="2" placeholder="A short quest hook."></textarea></label>
 <div class="jh-creator-fields"><label>Objective <select data-creator-select="quest-type"><option value="visit">Visit location</option><option value="training">Train skill</option><option value="meeting">Meet NPC</option><option value="survey">Survey location</option><option value="custom_meeting">Meet custom NPC (ID)</option><option value="custom_technique">Use custom technique (ID)</option><option value="gather">Gather herb</option><option value="craft">Craft pill</option><option value="consume">Consume pill</option></select></label>
 <label>Exact target name or custom ID <input data-creator-field="quest-target" list="jh-quest-targets" maxlength="120" autocomplete="off" placeholder="Amber Brew Village"></label><datalist id="jh-quest-targets"></datalist>
 <label>Repetitions (1-5) <input data-creator-field="quest-count" type="number" min="1" max="5" step="1" value="1"></label></div>
 <div class="jh-creator-fields"><label>Objective 2 (optional) <select data-creator-select="quest-type-2"><option value="">None</option><option value="visit">Visit location</option><option value="training">Train skill</option><option value="meeting">Meet NPC</option><option value="survey">Survey location</option><option value="custom_meeting">Meet custom NPC (ID)</option><option value="custom_technique">Use custom technique (ID)</option><option value="gather">Gather herb</option><option value="craft">Craft pill</option><option value="consume">Consume pill</option></select></label>
 <label>Exact target name or custom ID <input data-creator-field="quest-target-2" list="jh-quest-targets-2" maxlength="120" autocomplete="off" placeholder="Amber Brew Village"></label><datalist id="jh-quest-targets-2"></datalist>
 <label>Repetitions (1-5) <input data-creator-field="quest-count-2" type="number" min="1" max="5" step="1" value="1"></label></div>
 <div class="jh-creator-fields"><label>Objective 3 (optional) <select data-creator-select="quest-type-3"><option value="">None</option><option value="visit">Visit location</option><option value="training">Train skill</option><option value="meeting">Meet NPC</option><option value="survey">Survey location</option><option value="custom_meeting">Meet custom NPC (ID)</option><option value="custom_technique">Use custom technique (ID)</option><option value="gather">Gather herb</option><option value="craft">Craft pill</option><option value="consume">Consume pill</option></select></label>
 <label>Exact target name or custom ID <input data-creator-field="quest-target-3" list="jh-quest-targets-3" maxlength="120" autocomplete="off" placeholder="Amber Brew Village"></label><datalist id="jh-quest-targets-3"></datalist>
 <label>Repetitions (1-5) <input data-creator-field="quest-count-3" type="number" min="1" max="5" step="1" value="1"></label></div>
 <div class="jh-creator-fields"><label>Reward · Spirit Stones <input data-creator-field="quest-reward" type="number" min="0" max="10000" step="1" value="4"></label></div>
 <button type="button" data-creator-action="quest-define">Create sidequest</button><p data-creator-part="quest-note" class="jh-muted"></p>
 <h3>Custom sidequests</h3><div data-creator-part="quest-list"></div>
 <p class="jh-muted">Create one to three consecutive objectives; empty optional steps are skipped only at the end. The agent supports the same objective types. Start a quest, complete the real actions, then claim once.</p>
 </details>
 <details class="jh-creator-card" data-creator-part="studio-panel"><summary>World Studio · NPCs & techniques</summary>
 <p class="jh-muted">Optional campaign simulation: activity shifts accrue with time. Custom NPCs stay at their original local anchor. Custom techniques are creative recovery abilities, not canonical techniques. All changes are replayable.</p>
 <button type="button" data-creator-action="studio-enable">Enable World Studio</button>
 <div data-creator-part="studio-body" hidden>
 <h3>Living NPC activity</h3><label>Public NPC here <select data-creator-select="studio-public"></select></label>
 <p data-creator-part="studio-activity" class="jh-muted"></p><button type="button" data-creator-action="studio-observe">Observe activity · 1 tick</button>
 <h3>Custom NPC</h3><div class="jh-creator-fields"><label>ID <input data-creator-field="studio-npc-id" maxlength="48" placeholder="tea-keeper"></label><label>Name <input data-creator-field="studio-npc-name" maxlength="80" placeholder="A new character"></label></div>
 <label>Role <input data-creator-field="studio-npc-role" maxlength="80" placeholder="Tea seller"></label><label>Description <input data-creator-field="studio-npc-desc" maxlength="600"></label>
 <button type="button" data-creator-action="studio-npc-define">Save custom NPC</button><p data-creator-part="studio-npc-note" class="jh-muted"></p>
 <label>Saved NPC <select data-creator-select="studio-npc"></select></label><p data-creator-part="studio-npc-status"></p>
 <div class="jh-btns"><button type="button" data-creator-action="studio-meet">Meet · 1 tick</button><button type="button" data-creator-local="studio-load-npc">Load NPC for edit</button></div>
 <h3>Custom technique · Combat Studio</h3><button type="button" data-creator-action="studio-power">Enable realm combat hierarchy</button><div class="jh-creator-fields"><label>ID <input data-creator-field="studio-ability-id" maxlength="48" placeholder="gentle-breath"></label><label>Name <input data-creator-field="studio-ability-name" maxlength="80" placeholder="Gentle Breath"></label></div>
 <label>Description <input data-creator-field="studio-ability-desc" maxlength="600"></label>
 <div class="jh-creator-fields"><label>Effect <select data-creator-select="studio-effect"><option value="restore_hp">Restore HP</option><option value="restore_meridians">Restore meridians</option><option value="restore_qi">Restore Qi (cost 0)</option><option value="restore_willpower">Restore Willpower (RPG)</option><option value="damage_physical">Physical damage</option><option value="damage_qi">Qi damage</option><option value="drain_qi">Drain target Qi</option><option value="damage_meridians">Damage meridians</option><option value="ward">Ward · 1 hit / 4 ticks</option><option value="weaken">Weaken · max 12 / 4 ticks</option></select></label><label>Amount <input data-creator-field="studio-amount" type="number" min="1" max="1000000" value="20"></label><label>Qi cost <input data-creator-field="studio-cost" type="number" min="0" max="1000000" value="5"></label><label>Cooldown (ticks) <input data-creator-field="studio-cooldown" type="number" min="1" max="1000" value="3"></label></div>
 <button type="button" data-creator-action="studio-ability-define">Save custom technique</button><p data-creator-part="studio-ability-note" class="jh-muted"></p>
 <label>Saved technique <select data-creator-select="studio-ability"></select></label><p data-creator-part="studio-ability-status"></p>
 <label data-creator-part="studio-target-row">Combat target <select data-creator-select="studio-target"></select></label><p data-creator-part="studio-combat-status" class="jh-muted"></p>
 <div class="jh-btns"><button type="button" data-creator-action="studio-cast">Use technique · 1 tick</button><button type="button" data-creator-local="studio-load-ability">Load technique for edit</button></div>
 <p data-creator-part="studio-action-note" class="jh-muted"></p></div></details>
 <details class="jh-creator-card" data-creator-part="npc-combat-panel"><summary>NPC Combat &amp; Loot</summary>
 <p class="jh-muted">Choose explicit stakes. Duel is nonlethal. Hostile kills create one lifetime orb per NPC. Every combat round allows an opponent reply.</p>
 <button type="button" data-creator-action="npc-combat-power">Enable realm combat hierarchy</button><button type="button" data-creator-action="npc-combat-enable">Enable NPC Combat</button>
 <div data-creator-part="npc-combat-body"><div class="jh-btns"><button type="button" data-creator-action="npc-tactics-enable">Enable NPC tactics &amp; downtime</button></div><p data-creator-part="npc-tactics-status" class="jh-muted" role="status"></p><label>Local NPC <select data-creator-select="npc-combat-candidate"></select></label><label>Stakes <select data-creator-select="npc-combat-stakes"><option value="duel">Duel · nonlethal</option><option value="hostile">Hostile · lethal</option></select></label><button type="button" data-creator-action="npc-combat-begin">Begin selected encounter</button>
 <h3>Group combat · hostile</h3><button type="button" data-creator-action="npc-group-enable">Enable group encounters</button>
  <div data-creator-part="npc-group-body"><p class="jh-muted">Choose one local enemy with a custom companion, or two or three enemies with an optional companion. One player action, then companion and enemy replies.</p><label>Second opponent <select data-creator-select="npc-group-second"></select></label><label>Third opponent (optional) <select data-creator-select="npc-group-third"></select></label><label>Custom companion (optional) <select data-creator-select="npc-group-ally"></select></label><button type="button" data-creator-action="npc-group-begin">Begin hostile group (first opponent above)</button>
 <p data-creator-part="npc-group-status" role="status"></p><label>Focus target <select data-creator-select="npc-group-focus"></select></label><button type="button" data-creator-action="npc-group-focus">Change focus · no tick</button><p data-creator-part="npc-group-round"></p></div>
 <h3>Persistent custom party</h3><button type="button" data-creator-action="npc-roster-enable">Enable persistent party</button>
 <div data-creator-part="npc-roster-body" hidden><p class="jh-muted">Meet a local custom NPC before recruitment. Up to four members; choose one for group combat. Living co-present members travel with you. Dismissal leaves them where they are.</p>
 <label>Met local recruit <select data-creator-select="npc-roster-recruit"></select></label><button type="button" data-creator-action="npc-roster-recruit">Recruit NPC</button>
 <label>Party member <select data-creator-select="npc-roster-member"></select></label><button type="button" data-creator-action="npc-roster-dismiss">Dismiss NPC</button><p data-creator-part="npc-roster-status" role="status"></p>
 <h3>Explicit custom NPC combat profile</h3><p class="jh-muted">Set a realm and up to three supported techniques before this custom NPC is first recruited or fought. Profile is frozen on binding; no items or earned rewards are granted.</p>
 <label>Unbound custom NPC <select data-creator-select="npc-profile-id"></select></label><label>Realm <select data-creator-select="npc-profile-realm"></select></label>
 <label>Technique 1 <select data-creator-select="npc-profile-1"></select></label><label>Technique 2 <select data-creator-select="npc-profile-2"></select></label><label>Technique 3 <select data-creator-select="npc-profile-3"></select></label>
 <p data-creator-part="npc-profile-status"></p><button type="button" data-creator-action="npc-profile-save">Save explicit profile</button></div>
 <h3>Autonomous NPC cultivation</h3><button type="button" data-creator-action="npc-training-enable">Enable autonomous cultivation</button>
 <div data-creator-part="npc-training-body" hidden><p class="jh-muted">Local recruited custom NPCs can start low-realm practice. Every 8 eligible stationary downtime ticks: HP or Qi is spent. Training pauses in combat, while travelling or when dead. Initial Qi Condensation caps at level 25; the optional resource module supports a material-gated Foundation attempt.</p>
 <label>Party trainee <select data-creator-select="npc-training-start"></select></label><button type="button" data-creator-action="npc-training-start">Start / resume training</button>
 <label>Enrolled NPC <select data-creator-select="npc-training-pause"></select></label><button type="button" data-creator-action="npc-training-pause">Pause training</button><p data-creator-part="npc-training-status" role="status"></p></div>
 <h3>NPC personal resources &amp; Foundation</h3><button type="button" data-creator-action="npc-resource-enable">Enable NPC resources</button>
 <div data-creator-part="npc-resource-body" hidden><p class="jh-muted">Only living local recruited custom NPCs can transfer supported items. Recovery pills may also be used automatically when needed for eligible training. Death and dismissal retain custody. A Foundation attempt spends 1 Meridian Opening Pill, 60 Qi and 1 tick; requires level 25, meridian 90+, HP 16+, and 8 ticks between attempts. Success unlocks training to level 40; failure spends the resources.</p>
 <label>Party member <select data-creator-select="npc-resource-id"></select></label><label>Item <select data-creator-select="npc-resource-item"></select></label><label>Quantity <input type="number" min="1" max="1000" step="1" data-creator-field="npc-resource-quantity" value="1"></label>
 <p data-creator-part="npc-resource-status"></p><div class="jh-btns"><button type="button" data-creator-action="npc-resource-give">Give from inventory</button><button type="button" data-creator-action="npc-resource-return">Return to inventory</button><button type="button" data-creator-action="npc-resource-use">Use one recovery pill</button><button type="button" data-creator-action="npc-foundation-attempt">Attempt Foundation</button><button type="button" data-creator-action="npc-beast-heal">Use Beast Healing Pill on bonded companion</button></div><p data-creator-part="npc-resource-ledger" role="status"></p></div>
 <h3>NPC livelihood &amp; local gathering</h3><button type="button" data-creator-action="npc-activity-enable">Enable NPC livelihood</button>
 <div data-creator-part="npc-activity-body" hidden><p class="jh-muted">At Amber Brew Village / Spring Path, assign a local recruited NPC to gather herbs. Every 16 eligible stationary ticks, up to 2 bundles per 32-tick shared NPC plot epoch, costs 5 Qi on success. Stops gathering at 3 held herbs, pauses during combat, travel or death. Assigned livelihood replaces cultivation until paused unless an explicit goal schedules training; no automatic item transfer. The player plot is separate. Requires a Qi-capable NPC.</p>
 <label>Available party member <select data-creator-select="npc-activity-start"></select></label><button type="button" data-creator-action="npc-activity-start">Assign gathering</button>
 <label>Assigned NPC <select data-creator-select="npc-activity-pause"></select></label><button type="button" data-creator-action="npc-activity-pause">Pause gathering / release training</button><p data-creator-part="npc-activity-status" role="status"></p>
 <h4>Autonomous peer market</h4><button type="button" data-creator-action="npc-market-enable">Enable autonomous peer exchange</button><p class="jh-muted" data-creator-part="npc-market-status"></p><h4>Peer agreements</h4><button type="button" data-creator-action="peer-agreement-enable">Enable peer agreements</button><p data-creator-part="peer-agreement-status" class="jh-muted"></p><div data-creator-part="peer-agreement-body" hidden><button type="button" data-creator-action="peer-agreement-archive">Enable rolling agreement archive</button><label>Buyer <select data-creator-select="peer-agreement-buyer"></select></label><label>Seller <select data-creator-select="peer-agreement-seller"></select></label><label>One recovery pill <select data-creator-select="peer-agreement-item"></select></label><div class="jh-btns"><button type="button" data-creator-action="peer-agreement-offer">Propose exchange</button><button type="button" data-creator-action="peer-agreement-resolve">Ask both NPCs to decide</button><button type="button" data-creator-action="peer-agreement-cancel">Cancel proposal</button></div></div><h4>Funded local exchange</h4><label>Local worker <select data-creator-select="npc-trade-id"></select></label><label>Recovery pill <select data-creator-select="npc-trade-pill"></select></label><label>Quantity <input type="number" min="1" max="1000" step="1" data-creator-field="npc-trade-quantity" value="1"></label><p data-creator-part="npc-trade-status"></p><div class="jh-btns"><button type="button" data-creator-action="npc-trade-buy">Buy earned herbs · 3 stones each</button><button type="button" data-creator-action="npc-trade-sell">Sell recovery pills to NPC</button></div></div>
 <h3>Persistent NPC goals &amp; motivation</h3><button type="button" data-creator-action="npc-goals-enable">Enable persistent NPC goals</button>
 <div data-creator-part="npc-goals-body" hidden><p class="jh-muted">Goals coordinate existing training and work assignments only. Balanced gathers to 3 herbs then trains to the chosen level; cultivate and gather focus on one task; rest suspends both; legacy restores historical priority. Auto personality lets the NPC select its own bounded objective from enrolled tasks; risk can suspend work until recovery. Dormant auto profiles adopt a newly available task. Select again for a new objective, or explicitly enable automatic succession. Paused tasks never resume automatically. No reward or advancement on setting a goal.</p>
 <button type="button" data-creator-action="npc-intelligence-enable">Enable autonomous succession &amp; peer familiarity</button><p data-creator-part="npc-intelligence-status" role="status"></p><button type="button" data-creator-action="npc-awareness-enable">Enable social &amp; area awareness</button><p data-creator-part="npc-awareness-status" role="status"></p><label>Local party member <select data-creator-select="npc-goal-id"></select></label><label>Motivation <select data-creator-select="npc-goal-mode"><option value="balanced">Balanced</option><option value="cultivate">Cultivate</option><option value="gather">Gather</option><option value="rest">Rest</option><option value="legacy">Legacy</option><option value="auto-ambitious">Auto: Ambitious</option><option value="auto-industrious">Auto: Industrious</option><option value="auto-cautious">Auto: Cautious</option></select></label><label>Target level (3-40) or herb stock (1-3) <input type="number" min="0" max="40" step="1" data-creator-field="npc-goal-target" value="15"></label><button type="button" data-creator-action="npc-goal-set">Set goal · no tick</button><p data-creator-part="npc-goal-status" role="status"></p></div>
 <h3>Emergent story threads</h3><button type="button" data-creator-action="npc-story-enable">Enable story journal</button>
 <div data-creator-part="npc-story-body" hidden><p class="jh-muted">Follow verified local goals, direct grievances, or known faction reports. Completion is determined by existing gameplay; no added reward. Offscreen goal completion is observed on return.</p><label>Local opportunity <select data-creator-select="npc-story-follow"></select></label><button type="button" data-creator-action="npc-story-follow">Follow thread</button><label>Open thread <select data-creator-select="npc-story-abandon"></select></label><button type="button" data-creator-action="npc-story-abandon">Abandon thread</button><p data-creator-part="npc-story-status" role="status"></p></div>
 <h3>Dynamic story arcs</h3><button type="button" data-creator-action="npc-arc-enable">Enable story arcs</button>
 <div data-creator-part="npc-arc-body" hidden><p class="jh-muted">Group two open, unassigned threads, then attach up to two more. Grouping is your journal, not proof of causality. Resolved means all members resolved; mixed means some resolved; interrupted means none resolved. Abandoning an arc leaves its threads unchanged. No extra rewards.</p>
 <label>First thread <select data-creator-select="npc-arc-first"></select></label><label>Second thread <select data-creator-select="npc-arc-second"></select></label><button type="button" data-creator-action="npc-arc-create">Create arc</button>
 <label>Expandable arc <select data-creator-select="npc-arc-attach-id"></select></label><label>Unassigned thread <select data-creator-select="npc-arc-attach-thread"></select></label><button type="button" data-creator-action="npc-arc-attach">Attach thread</button>
 <label>Open arc <select data-creator-select="npc-arc-abandon"></select></label><button type="button" data-creator-action="npc-arc-abandon">Abandon arc</button><p data-creator-part="npc-arc-status" role="status"></p></div>
 <p data-creator-part="npc-combat-status" role="status"></p><div class="jh-btns"><button type="button" data-creator-action="npc-combat-strike">Physical strike · 0 Qi</button><button type="button" data-creator-action="npc-combat-wait">Wait · 1 round (opponent may strike)</button><button type="button" data-creator-action="npc-combat-yield">Accept surrender</button><button type="button" data-creator-action="npc-combat-retreat">Retreat</button></div>
 <p data-creator-part="npc-combat-outcome"></p><label>Unclaimed local orb <select data-creator-select="npc-combat-orb"></select></label><p data-creator-part="npc-combat-loot"></p><button type="button" data-creator-action="npc-combat-claim">Claim orb once</button>
 <h3>Living NPC relationships</h3><button type="button" data-creator-action="npc-social-enable">Enable relationships &amp; local conflict news</button>
 <div data-creator-part="npc-social-body" hidden><p class="jh-muted">Reconcile one grievance after 8 ticks. Faction news requires an explicit report to a met local member; local relay takes 8 ticks. Mediation needs familiarity 3 or appointment reliability 2 (Living World), plus 16 more ticks. None of these actions erase combat or loot history.</p>
 <button type="button" data-creator-action="npc-witnesses-enable">Enable local eyewitness reports</button><p data-creator-part="npc-witnesses-status" class="jh-muted"></p><label>Local relationship <select data-creator-select="npc-social-target"></select></label><p data-creator-part="npc-social-relation"></p><button type="button" data-creator-action="npc-social-reconcile">Reconcile one grievance · 1 tick</button>
 <label>Report earned hostile kill <select data-creator-select="npc-social-victim"></select></label><label>Met faction member here <select data-creator-select="npc-social-witness"></select></label><button type="button" data-creator-action="npc-social-report">Report conflict · 1 tick</button>
 <label>Recorded conflict <select data-creator-select="npc-social-report"></select></label><p data-creator-part="npc-social-report-status"></p><button type="button" data-creator-action="npc-social-mediate">Mediate local conflict · 1 tick</button><p data-creator-part="npc-social-local"></p></div>
 <h3>Explicit NPC vitals edit</h3><label>Bound NPC <select data-creator-select="npc-combat-edit-id"></select></label><p data-creator-part="npc-combat-edit-status"></p><div class="jh-creator-fields"><label>HP <input type="number" min="0" data-creator-field="npc-combat-edit-hp" value="1"></label><label>Qi <input type="number" min="0" data-creator-field="npc-combat-edit-qi" value="0"></label></div><button type="button" data-creator-action="npc-combat-edit">Apply explicit edit (not an earned reward)</button><p data-creator-part="npc-combat-note" class="jh-muted"></p></div></details>
 <details class="jh-creator-card" data-creator-part="director-panel"><summary>World Director · optional leads</summary>
 <p class="jh-muted">Read-only advice from your current state, local evidence and known journal. No automatic plot, reward or time advance. Ask the narrator “what next?” for a bounded hint.</p>
 <h4>Guided campaign setup</h4><p class="jh-muted">Choose a setup to preview its feature dependencies. Enable one step at a time. Existing pauses and choices are preserved; nothing is enabled automatically.</p>
 <label>Optional setup <select data-creator-select="campaign-preset"><option value="">Choose a setup</option><option value="exploration">Authored exploration</option><option value="investigation">Local investigation</option><option value="economy">Regional trade</option><option value="story">Reviewed procedural stories</option></select></label>
 <p class="jh-muted" data-creator-part="preset-status" role="status"></p><button type="button" data-creator-action="preset-next">Enable next step</button>
 <p data-creator-part="opportunity-status" role="status"></p><p class="jh-muted" data-creator-part="opportunity-history"></p>
 <div class="jh-btns"><button type="button" data-creator-action="opportunity-toggle">Enable dynamic opportunities</button><button type="button" data-creator-action="opportunity-accept">Accept opportunity</button><button type="button" data-creator-action="opportunity-dismiss">Dismiss opportunity</button><button type="button" data-creator-action="opportunity-perform">Perform objective</button></div>
 <p data-creator-part="authored-status" role="status"></p>
 <button type="button" data-creator-action="authored-toggle">Enable authored events</button>
 <label>Authored event journal <select data-creator-select="authored-event"></select></label>
 <p data-creator-part="authored-detail" class="jh-muted"></p>
 <div class="jh-btns"><button type="button" data-creator-action="authored-observe">Observe opening</button><button type="button" data-creator-action="authored-dismiss">Dismiss invitation</button><button type="button" data-creator-action="authored-news">Read local report</button></div>
 <h4>Local investigation</h4><button type="button" data-creator-action="investigation-enable">Enable source investigation</button><p data-creator-part="investigation-status" class="jh-muted"></p><div data-creator-part="investigation-body" hidden><button type="button" data-creator-action="investigation-check">Check report at source venue</button><label>Met local contact <select data-creator-select="investigation-contact"></select></label><button type="button" data-creator-action="investigation-inquire">Ask about recorded attendance</button><h4>Evidence notebook</h4><button type="button" data-creator-action="knowledge-enable">Enable evidence notebook</button><div data-creator-part="knowledge-body" hidden><p class="jh-muted">Compare two receipts already learned for this event. Your note is a hypothesis, not proof or an instruction to AI.</p><label>First evidence <select data-creator-select="knowledge-first"></select></label><label>Second evidence <select data-creator-select="knowledge-second"></select></label><label>Assessment <select data-creator-select="knowledge-assessment"><option value="unresolved">Unresolved</option><option value="seems-consistent">Seems consistent</option><option value="apparent-conflict">Apparent conflict</option></select></label><label>Player journal note (included in saves) <input data-creator-field="knowledge-note" maxlength="240" placeholder="Optional, 240 characters"></label><div class="jh-btns"><button type="button" data-creator-action="knowledge-save">Save or update assessment</button><button type="button" data-creator-action="knowledge-delete">Delete assessment</button></div><p data-creator-part="knowledge-status" class="jh-muted"></p><p data-creator-part="knowledge-history"></p></div></div>
 <p data-creator-part="trigger-status" role="status"></p>
 <button type="button" data-creator-action="trigger-toggle">Enable authored quest triggers</button><button type="button" data-creator-action="trigger-expand">Enable four additional authored quests</button><button type="button" data-creator-action="trigger-expeditions">Enable multi-objective expeditions</button><button type="button" data-creator-action="trigger-field-events">Enable reviewed field events</button><p class="jh-muted" data-creator-part="trigger-expansion-status"></p>
 <label>Authored quest preparation <select data-creator-select="trigger-quest"></select></label>
 <p data-creator-part="trigger-detail" class="jh-muted"></p>
 <div class="jh-btns"><button type="button" data-creator-action="trigger-accept">Accept preparation</button><button type="button" data-creator-action="trigger-dismiss">Dismiss offer</button><button type="button" data-creator-action="trigger-abandon">Abandon preparation</button></div>
 <p data-creator-part="resolution-detail" class="jh-muted"></p>
 <div class="jh-btns"><button type="button" data-creator-action="resolution-inspect">Inspect blight with farmer</button><button type="button" data-creator-action="resolution-attest">Confirm story objective</button><button type="button" data-creator-action="resolution-retract">Retract last story confirmation</button></div>
 <div data-creator-part="resolution-field" hidden><label>Field trial <select data-creator-select="resolution-choice">${Object.entries(BLIGHT_CHOICES).map(([id,d])=>`<option value="${id}">${d.label} · ${d.stones?d.stones+' stones':d.qi+' Qi'} · ${d.ticks} ticks</option>`).join('')}</select></label><button type="button" data-creator-action="resolution-intervene">Start field trial</button></div>
 <div class="jh-btns"><button type="button" data-creator-action="resolution-verify">Verify local plot</button><button type="button" data-creator-action="resolution-claim">Collect field-trial reward</button></div>
 <div data-creator-part="mineral-body" hidden><h4>Sealed mineral sample</h4><p data-creator-part="mineral-status" class="jh-muted"></p><button type="button" data-creator-action="mineral-hear">Discuss discovery with Gwang-Dol</button><div data-creator-part="mineral-choice-body" hidden><label>Decision <select data-creator-select="mineral-route">${Object.entries(MINERAL_ROUTES).map(([id,r])=>`<option value="${id}">${r.label}</option>`).join('')}</select></label><button type="button" data-creator-action="mineral-decide">Record decision</button></div><div class="jh-btns"><button type="button" data-creator-action="mineral-deliver">Hand over sealed sample</button><button type="button" data-creator-action="mineral-return">Return sample to Gwang-Dol</button></div></div>
 <div data-creator-part="local-work-body" hidden><h4>Local investigation and defensive preparation</h4><p data-creator-part="local-work-status" class="jh-muted"></p><div class="jh-btns">${Object.entries(LOCAL_WORK_TASKS).map(([task,d])=>`<button type="button" data-creator-action="local-work-${task}">${d.label} (${d.ticks} ticks${d.hp?', '+d.hp+' HP':''})</button>`).join('')}</div></div>
 <div data-creator-part="frontier-body" hidden><h4>Dusk gate defense (scenario pilot)</h4><p data-creator-part="frontier-status" class="jh-muted"></p><div class="jh-btns"><button type="button" data-creator-action="frontier-begin">Begin dusk defense</button><button type="button" data-creator-action="frontier-strike">Strike vanguard</button><button type="button" data-creator-action="frontier-yield">Demand surrender</button><button type="button" data-creator-action="frontier-retreat">Retreat</button><button type="button" data-creator-action="frontier-watch">Stand watch until dawn</button></div></div>
 <div data-creator-part="beast-tide-body" hidden><h4>Beast Tide Rising</h4><p class="jh-muted" data-creator-part="beast-tide-status"></p><div class="jh-btns"><button type="button" data-creator-action="beast-tide-supplies">Carry relief supplies (8 ticks, 2 HP)</button><button type="button" data-creator-action="beast-tide-path">Clear a safe passage (12 ticks)</button></div></div>
 <div data-creator-part="canonical-progression-body"><h4>Canonical event progression</h4><p class="jh-muted" data-creator-part="canonical-status"></p><button type="button" data-creator-action="canonical-enable">Enable canonical event progression</button><div data-creator-part="canonical-rows" hidden><label>Discovered event <select data-creator-select="canonical-event"></select></label><p class="jh-muted" data-creator-part="canonical-detail"></p><div class="jh-btns"><button type="button" data-creator-action="canonical-accept">Accept</button><button type="button" data-creator-action="canonical-dismiss">Dismiss</button><button type="button" data-creator-action="canonical-withdraw">Withdraw</button><button type="button" data-creator-action="canonical-attest">Record story outcome only</button><button type="button" data-creator-action="canonical-rejected">Record story rejection only</button><button type="button" data-creator-action="canonical-retract">Retract story outcome</button></div><div class="jh-btns"><button type="button" data-creator-action="canonical-scroll">Request one trial scroll from the Hall (1 tick)</button><button type="button" data-creator-action="canonical-start">Start the Forest Chooses trial</button><button type="button" data-creator-action="canonical-wander">Wander quietly (12 ticks)</button><button type="button" data-creator-action="canonical-bond">Accept voluntary bond (1 scroll)</button><button type="button" data-creator-action="canonical-decline">Decline bond</button><button type="button" data-creator-action="canonical-back">Back away without harm</button><button type="button" data-creator-action="canonical-endure">Endure (up to 6 HP)</button></div><div data-creator-part="first-wave-body" hidden><h4>First Wave defense</h4><p class="jh-muted" data-creator-part="first-wave-detail"></p><div class="jh-btns"><button type="button" data-creator-action="wave-enable">Enable First Wave defense policy</button><button type="button" data-creator-action="wave-start">Start optional defense</button><button type="button" data-creator-action="wave-escort">Escort civilians</button><button type="button" data-creator-action="wave-redirect">Redirect the herd</button><button type="button" data-creator-action="wave-brace">Brace the defenses</button><button type="button" data-creator-action="wave-strike">Defensive strike</button><button type="button" data-creator-action="wave-evacuate">Evacuate remaining civilians</button><button type="button" data-creator-action="wave-exit">Carry evidence to Eastern Approach</button><button type="button" data-creator-action="wave-report">Report firsthand proof</button><button type="button" data-creator-action="wave-withdraw">Withdraw from defense</button></div><p class="jh-muted" data-creator-part="first-wave-proof"></p></div><div data-creator-part="den-body" hidden><h4>Forest investigation</h4><p class="jh-muted" data-creator-part="den-detail"></p><p data-creator-part="den-evidence"></p><div class="jh-btns"><button type="button" data-creator-action="den-enable">Enable investigation policy</button><button type="button" data-creator-action="den-accept">Accept optional expedition</button><button type="button" data-creator-action="den-dismiss">Decline expedition</button><button type="button" data-creator-action="den-start">Start at Eastern Approach</button><button type="button" data-creator-action="den-approach">Move to Outpost Clearing</button><button type="button" data-creator-action="den-careful">Investigate carefully</button><button type="button" data-creator-action="den-press">Press onward</button><button type="button" data-creator-action="den-return">Return to Eastern Approach</button><button type="button" data-creator-action="den-report">Interpret and report findings</button><button type="button" data-creator-action="den-withdraw">Withdraw from expedition</button></div></div><div data-creator-part="alpha-body" hidden><h4>Optional negotiation</h4><p class="jh-muted" data-creator-part="alpha-detail"></p><p data-creator-part="alpha-evidence"></p><div class="jh-btns"><button type="button" data-creator-action="alpha-enable">Enable negotiation policy</button><button type="button" data-creator-action="alpha-accept">Accept optional encounter</button><button type="button" data-creator-action="alpha-dismiss">Decline encounter</button><button type="button" data-creator-action="alpha-start">Begin encounter at Outpost Clearing</button><button type="button" data-creator-action="alpha-respectful">Request respectful truce</button><button type="button" data-creator-action="alpha-demanding">Demand cooperation</button><button type="button" data-creator-action="alpha-hear">Listen to Alpha</button><button type="button" data-creator-action="alpha-hall-yeou">Hear Yeou-Bi</button><button type="button" data-creator-action="alpha-hall-jang">Hear Hall Master Jang</button><button type="button" data-creator-action="alpha-heal">Commit to healing</button><button type="button" data-creator-action="alpha-destroy">Commit to destruction</button><button type="button" data-creator-action="alpha-defer">Defer the decision</button><button type="button" data-creator-action="alpha-resume">Resume decision</button><button type="button" data-creator-action="alpha-refuse">Refuse and end encounter</button><button type="button" data-creator-action="alpha-break">Break truce</button><button type="button" data-creator-action="alpha-attest">Confirm story-only outcome</button><button type="button" data-creator-action="alpha-retract">Retract story confirmation</button></div></div><div data-creator-part="cleansing-body" hidden><h4>Optional committed-plan resolution</h4><p data-creator-part="cleansing-detail"></p><p data-creator-part="cleansing-evidence"></p><div class="jh-btns"><button type="button" data-creator-action="cleansing-enable">Enable committed-plan policy</button><button type="button" data-creator-action="cleansing-accept">Accept optional expedition</button><button type="button" data-creator-action="cleansing-dismiss">Decline expedition</button><button type="button" data-creator-action="cleansing-start">Begin at Eastern Approach</button><button type="button" data-creator-action="cleansing-approach">Move to Outpost Clearing</button><button type="button" data-creator-action="cleansing-consent-yeou">Ask Yeou-Bi to join strike</button><button type="button" data-creator-action="cleansing-consent-jang">Ask Hall Master Jang to join strike</button><button type="button" data-creator-action="cleansing-reach">Reach the vein (4 ticks)</button><button type="button" data-creator-action="cleansing-heal">Channel cleansing (1 herb, 6 ticks)</button><button type="button" data-creator-action="cleansing-strike">Lead joint strike (6 ticks)</button><button type="button" data-creator-action="cleansing-withdraw">Withdraw from expedition</button><button type="button" data-creator-action="cleansing-trace">Examine residual trace</button></div><div data-creator-part="seal-field-body" hidden><h4>Optional independent Seal inquiry</h4><p data-creator-part="seal-field-detail"></p><p data-creator-part="seal-field-evidence"></p><div class="jh-btns"><button type="button" data-creator-action="seal-field-enable">Pursue the thread (optional)</button><button type="button" data-creator-action="seal-field-witness">Observe local phenomenon</button><button type="button" data-creator-action="seal-field-survey">Examine local aftermath</button><button type="button" data-creator-action="seal-field-withdraw">Set inquiry aside</button><div data-creator-part="hua-response-body"><h4>Local emergency response</h4><p data-creator-part="hua-response-detail"></p><p data-creator-part="hua-response-evidence"></p><button type="button" data-creator-action="hua-response-enable">Continue verified survey</button><button type="button" data-creator-action="hua-response-assess">Inspect array (4 ticks)</button><button type="button" data-creator-action="hua-response-request">Request Yeon’s assistance (2 ticks)</button><button type="button" data-creator-action="hua-response-support">Support ward (6 ticks, 12 Qi)</button><button type="button" data-creator-action="hua-response-residual">Examine residual signs (4 ticks; closes response)</button><button type="button" data-creator-action="hua-response-withdraw">Withdraw response</button><div data-creator-part="hua-cultivation-body" hidden><h4>Optional local meditation disturbance</h4><p data-creator-part="hua-cultivation-detail"></p><p data-creator-part="hua-cultivation-evidence"></p><button type="button" data-creator-action="hua-cultivation-enable">Enable local meditation disturbance</button><button type="button" data-creator-action="hua-cultivation-meditate">Meditate (1 tick)</button></div></div></div></div></div></div></div>
 <div data-creator-part="expedition-body" hidden><h4>Permafrost expedition</h4><p data-creator-part="expedition-status" class="jh-muted"></p><div class="jh-btns"><button type="button" data-creator-action="expedition-open">Explore outer ruins (8 ticks)</button><button type="button" data-creator-action="expedition-careful">Press deeper carefully (16 ticks)</button><button type="button" data-creator-action="expedition-bold">Press deeper boldly (8 ticks)</button><button type="button" data-creator-action="expedition-abandon">Abandon expedition</button><button type="button" data-creator-action="expedition-escape-town">Travel to Grain Market Town (64 ticks)</button><button type="button" data-creator-action="expedition-escape-market">Travel to Spirit Herb Market (52 ticks)</button></div></div>
 <div data-creator-part="seal-body" hidden><h4>Local Mandate Seal investigation</h4><p data-creator-part="seal-status" class="jh-muted"></p><div class="jh-btns"><button type="button" data-creator-action="seal-inspect">Inspect exterior support (8 ticks)</button><button type="button" data-creator-action="seal-repair">Reinforce (4 stones, 12 Qi, 24 ticks)</button><button type="button" data-creator-action="seal-report">Report to captain (4 ticks)</button><button type="button" data-creator-action="seal-conceal">Keep private (2 ticks)</button></div></div>
 <div data-creator-part="antidote-body" hidden><h4>Supervised antidote case</h4><p data-creator-part="antidote-status" class="jh-muted"></p><button type="button" data-creator-action="antidote-consult">Consult Poison Sage Mu</button><div class="jh-btns">${Object.entries(ANTIDOTE_LOTS).map(([id,d])=>`<button type="button" data-creator-action="antidote-${id}">Collect ${d.label} (${d.hp} HP, ${d.ticks} ticks)</button>`).join('')}</div><button type="button" data-creator-action="antidote-brew">Assist Mu with preparation</button><button type="button" data-creator-action="antidote-treat">Assist with local treatment</button></div>
 <p data-creator-part="agriculture-status" role="status"></p>
 <button type="button" data-creator-action="agriculture-toggle">Enable regional agriculture</button>
 <p data-creator-part="market-status" role="status"></p>
 <button type="button" data-creator-action="market-toggle">Enable regional grain market</button>
 <div data-creator-part="market-local" hidden><label>Grain lot quantity <select data-creator-select="market-quantity">${Array.from({length:SHIPMENT_CAP},(_,i)=>`<option value="${i+1}">${i+1}</option>`).join('')}</select></label>
 <div class="jh-btns"><button type="button" data-creator-action="market-dispatch">Dispatch lots</button><button type="button" data-creator-action="market-farm-buy">Buy farm lots</button><button type="button" data-creator-action="market-buy">Buy lots</button><button type="button" data-creator-action="market-sell">Sell lots back</button></div></div>
 <h4>Procedural stories</h4><p data-creator-part="story-status" role="status"></p><button type="button" data-creator-action="story-toggle">Enable procedural stories</button>
 <p data-creator-part="story-detail"></p><div class="jh-btns"><button type="button" data-creator-action="story-accept">Accept optional story</button><button type="button" data-creator-action="story-dismiss">Dismiss story</button><button type="button" data-creator-action="story-observe">Verify local outcome</button><button type="button" data-creator-action="story-perform" hidden>Perform social objective</button></div><p data-creator-part="story-history"></p>
 <h4>Story Designer · reviewed offers</h4>
 <button type="button" data-creator-action="designer-mode">Enable reviewed story offers</button>
 <div data-creator-part="designer-body" hidden><p class="jh-muted">Choose an eligible local fact or ask the configured AI for an optional draft. The framing is a player-only suggestion, not a world fact, effect or instruction to the narrator. Publish creates an offer; accept it separately. Switching back restores automatic economic offers.</p>
 <button type="button" data-creator-action="causal-enable">Enable causal follow-ups and known reports</button><p data-creator-part="causal-status" class="jh-muted"></p><button type="button" data-creator-action="actionable-enable">Enable actionable social quests</button><p data-creator-part="actionable-status" class="jh-muted"></p><button type="button" data-creator-action="negotiated-enable">Enable negotiated story arcs</button><p data-creator-part="negotiated-status" class="jh-muted"></p>
 <label>Local evidence <select data-creator-select="designer-candidate"></select></label><p data-creator-part="designer-evidence" class="jh-muted"></p>
 <label>Optional story framing <input data-creator-field="designer-framing" maxlength="240" autocomplete="off"></label><div class="jh-btns"><button type="button" data-creator-local="designer-ai">Suggest with AI</button><button type="button" data-creator-action="designer-publish">Publish reviewed offer</button></div><p data-creator-part="designer-status" role="status"></p></div>
 <label>Focus <select data-creator-select="director-focus"><option value="all">Balanced</option><option value="story">Story</option><option value="social">Social</option><option value="economy">Economy</option><option value="explore">Exploration</option></select></label>
 <p data-creator-part="director-pacing" role="status"></p><label>Suggested lead <select data-creator-select="director-lead"></select></label><p data-creator-part="director-evidence"></p><button type="button" data-creator-action="director-act">Perform selected action</button>
 </details>
 <details class="jh-creator-card" data-creator-part="agent-panel"><summary>Ask the agent to edit</summary>
 <label>Agent editing <select data-creator-select="agent-mode" aria-label="Agent creator permission"><option value="off">Off · player edits only</option><option value="review">Review · check the proposed edit first</option><option value="auto">Apply requested edits · one click</option></select></label><button type="button" data-creator-action="config">Save agent preference</button>
 <p data-creator-part="agent-note" class="jh-muted"></p>
 <label>Your request <textarea data-creator-field="agent-request" rows="4" maxlength="16384" placeholder="tambah item Healing Qi Pill x10"></textarea></label>
 <div class="jh-btns"><button type="button" data-creator-local="agent-request">Review creator request</button><button type="button" data-creator-local="copy-request">Copy request</button></div>
 <p class="jh-muted">Try a request in Indonesian or English:</p><div class="jh-btns"><button type="button" data-creator-example="items">Add items</button><button type="button" data-creator-example="money">Add Spirit Stones</button><button type="button" data-creator-example="restore">Restore / revive</button><button type="button" data-creator-example="custom">Create a custom sword</button></div>
 <p data-creator-part="agent-result" class="jh-muted" role="status"></p>
 </details>
 </div><p data-creator-part="feedback" class="jh-creator-feedback" role="status" hidden></p><p data-creator-part="error" class="jh-creator-error" role="alert" hidden></p>`;
 /** @type {Map<string,HTMLElement>} */const parts=new Map();
 /** @type {Map<string,HTMLSelectElement>} */const selects=new Map();
 /** @type {Map<string,HTMLInputElement|HTMLTextAreaElement>} */const fields=new Map();
 /** @type {Map<string,HTMLButtonElement>} */const buttons=new Map();
 for(const node of Array.from(root.querySelectorAll('[data-creator-part]')))if(node instanceof HTMLElement&&node.dataset.creatorPart)parts.set(node.dataset.creatorPart,node);
 for(const node of Array.from(root.querySelectorAll('select[data-creator-select]')))if(node instanceof HTMLSelectElement&&node.dataset.creatorSelect)selects.set(node.dataset.creatorSelect,node);
 for(const node of Array.from(root.querySelectorAll('[data-creator-field]')))if((node instanceof HTMLInputElement||node instanceof HTMLTextAreaElement)&&node.dataset.creatorField)fields.set(node.dataset.creatorField,node);
 for(const node of Array.from(root.querySelectorAll('button[data-creator-action]')))if(node instanceof HTMLButtonElement&&node.dataset.creatorAction)buttons.set(node.dataset.creatorAction,node);
 /** @param {string} key */const part=key=>{const node=parts.get(key);if(!node)throw Error('CREATOR_UI_PART_MISSING');return node;};
 /** @param {string} key */const select=key=>{const node=selects.get(key);if(!node)throw Error('CREATOR_UI_SELECT_MISSING');return node;};
 /** @param {string} key */const field=key=>{const node=fields.get(key);if(!node)throw Error('CREATOR_UI_FIELD_MISSING');return node;};
 /** @param {string} key */const input=key=>{const node=field(key);if(!(node instanceof HTMLInputElement))throw Error('CREATOR_UI_INPUT_MISSING');return node;};
 /** @param {string} key @param {string} value */const text=(key,value)=>{const node=part(key);if(node.textContent!==value)node.textContent=value;};
 /** @param {HTMLSelectElement} node @param {{value:string,label:string}[]} rows */const options=(node,rows)=>{syncOptions(node,rows);if(node.selectedIndex<0&&node.options.length)node.selectedIndex=0;};
 /** @type {BonusControls[]} */const bonusRows=[];
 /** @type {Map<string,CreatorAction>} */const actions=new Map();
 let current=ui.getStatus(),scope='',renderedStamp='',disposed=false,inFlight=false,error='',feedback='',agentResult='';
 let modeSynced='',designerKey='',designerResult='',knowledgeKey='';
 /** Host commits replace the immutable state object. Keep the catalog and
  * unchanged command previews across typing, focus and busy-state refreshes. */
 /** @type {CreatorState|null} */let projectedState=null;
 /** @type {ReturnType<typeof creatorToolsView>|null} */let projectedView=null;
 let projectedRevision=-1,checkedRevision=-1;
 /** @type {CreatorState|null} */let checkedState=null;
 /** @type {Map<string,{key:string,result:ReturnType<typeof preview>}>} */const previewCache=new Map();
 /** @param {CreatorState} state */
 function viewFor(state){if(projectedState!==state||projectedRevision!==state.revision||!projectedView){projectedState=state;projectedRevision=state.revision;projectedView=creatorToolsView(state);}return projectedView;}
 /** @param {{type:string,variable:string,value:number}=} initial */
 function addBonus(initial){
  if(bonusRows.length>=32)return;
  const row=document.createElement('div');row.className='jh-creator-bonus';
  const type=document.createElement('select'),variable=document.createElement('select'),value=document.createElement('input'),remove=document.createElement('button');
  type.setAttribute('aria-label','Bonus type');variable.setAttribute('aria-label','Bonus variable');value.setAttribute('aria-label','Bonus amount');value.type='number';value.step='1';value.value=String(initial?.value??1);value.inputMode='numeric';
  options(type,[{value:'',label:'No bonus'},...Object.keys(CREATOR_BONUS_VARIABLES).map(key=>({value:key,label:key[0].toUpperCase()+key.slice(1)}))]);type.value=initial?.type??'';
  remove.type='button';remove.textContent='Remove bonus';remove.dataset.creatorLocal='remove-bonus';
  row.append(type,variable,value,remove);part('bonuses').append(row);bonusRows.push({root:row,type,variable,value,remove});
  syncBonus(bonusRows[bonusRows.length-1]);if(initial)variable.value=initial.variable;
 }
 /** @param {BonusControls} row */
 function syncBonus(row){
  const key=/** @type {keyof typeof CREATOR_BONUS_VARIABLES} */(row.type.value);
  const variables=Object.hasOwn(CREATOR_BONUS_VARIABLES,key)?CREATOR_BONUS_VARIABLES[key]:[];
  options(row.variable,variables.map(value=>({value,label:value})));
  row.variable.disabled=current.busy||inFlight||!variables.length;row.value.disabled=current.busy||inFlight||!variables.length;
 }
 function resetCustom(){field('custom-name').value='';field('custom-description').value='';field('custom-quantity').value='1';select('custom-slot').value='';for(const row of bonusRows)row.root.remove();bonusRows.length=0;addBonus();}
 /** @param {CreatorState} state @param {CreatorAction} action */
 function ready(state,action){
  if(checkedState!==state||checkedRevision!==state.revision){checkedState=state;checkedRevision=state.revision;previewCache.clear();}
  const key=JSON.stringify(action.payload),cached=previewCache.get(action.kind);if(cached?.key===key)return cached.result;
  const result=preview(state,{...action,actorId:'pc_001',origin:'manual-ui',campaignId:state.campaignId,branchId:state.branchId,commandId:'creator_ui_preview',expectedRevision:state.revision});previewCache.set(action.kind,{key,result});return result;
 }
 /** @param {string} key @param {CreatorAction|null} action @param {string=} caption */
 function button(key,action,caption){
  const node=buttons.get(key);if(!node)throw Error('CREATOR_UI_BUTTON_MISSING');if(caption)node.textContent=caption;
  node.hidden=!action;node.disabled=true;node.title='';if(!action||!current.state)return '';
  const result=ready(current.state,action),reason=result.ok?'':explainCreatorReason(result.code);node.title=reason;node.disabled=current.busy||inFlight||!result.ok;actions.set(key,action);return reason;
 }
 /** @type {{state:CreatorState,focus:string,value:ReturnType<typeof worldDirectorView>}|null} */let directorCache=null;
 function render(){
  if(disposed)return;
  const nextScope=scopeOf(current),state=current.state;
  if(scope!==nextScope){
   scope=nextScope;modeSynced='';designerKey='';designerResult='';error='';feedback='';agentResult='';
   for(const node of selects.values())node.selectedIndex=0;
   for(const k of ['npc-id','npc-name','npc-role','npc-desc','ability-id','ability-name','ability-desc'])field('studio-'+k).value='';input('studio-amount').value='20';input('studio-cost').value='5';input('studio-cooldown').value='3';
   input('quest-id').value='';input('quest-title').value='';field('quest-description').value='';input('quest-target').value='';input('quest-count').value='1';input('quest-reward').value='4';select('quest-type').value='visit';for(const suffix of ['-2','-3']){select('quest-type'+suffix).value='';input('quest-target'+suffix).value='';input('quest-count'+suffix).value='1';}input('search').value='';input('owned-only').checked=false;input('item-quantity').value='1';input('currency-amount').value='1000';input('resource-amount').value='100';field('agent-request').value='';resetCustom();
  }
  actions.clear();renderedStamp=stamp(current);text('error',error);part('error').hidden=!error;text('feedback',feedback);part('feedback').hidden=!feedback;text('agent-result',agentResult);
  const view=state?viewFor(state):null,available=!!view?.available;
  part('empty').hidden=available;part('body').hidden=!available;
  for(const node of buttons.values()){node.disabled=true;node.hidden=true;}
  for(const node of [...fields.values(),...selects.values()])node.disabled=current.busy||inFlight||!available;
  for(const node of Array.from(root.querySelectorAll('button[data-creator-local],button[data-creator-example]')))if(node instanceof HTMLButtonElement)node.disabled=current.busy||inFlight||!available;
  if(!state||!view||!available){directorCache=null;options(select('director-lead'),[]);text('director-pacing','');text('director-evidence','');text('opportunity-status','');text('opportunity-history','');options(select('authored-event'),[]);text('authored-status','');text('authored-detail','');options(select('trigger-quest'),[]);text('trigger-status','');text('trigger-detail','');text('trigger-expansion-status','');text('preset-status','');text('resolution-detail','');text('agriculture-status','');text('market-status','');text('story-status','');text('story-detail','');text('story-history','');text('designer-evidence','');text('designer-status','');text('causal-status','');text('actionable-status','');text('negotiated-status','');part('designer-body').hidden=true;part('market-local').hidden=true;part('resolution-field').hidden=true;part('mineral-body').hidden=true;part('antidote-body').hidden=true;part('local-work-body').hidden=true;part('frontier-body').hidden=true;part('seal-body').hidden=true;text('antidote-status','');return;}
  const directorPanel=/** @type {HTMLDetailsElement} */(part('director-panel'));
  if(directorPanel.open){
  const setup=campaignPresetView(state,select('campaign-preset').value),next=setup.next;
  const reason=button('preset-next',next?.action??null,next?'Enable '+next.label:'Enable next step');
  text('preset-status',setup.steps.length?setup.steps.map(r=>r.label+': '+r.status).join(' · ')+(reason?' · Blocked: '+reason:next?' · Next: '+next.label:' · Setup complete (paused features remain paused).'):'No setup selected.');
  const ov=worldOpportunitiesView(state),active=ov.active;
  text('opportunity-status',!ov.enabled?'Dynamic opportunities: optional, disabled.':`${ov.paused?'Paused':'Active'} · ${active?active.title+' · '+active.status+(active.local?' · local':' · remembered elsewhere'):'No open offer'} · ${ov.history.length} recent closed records`);
  text('opportunity-history',ov.history.map(r=>`${r.id}: ${r.kind} ${r.target} · ${r.status}${r.parentId?' (after '+r.parentId+')':''}`).join(' | '));
  button('opportunity-toggle',ov.enabled?{kind:'WORLD_OPPORTUNITIES_PAUSE',payload:{paused:!ov.paused}}:{kind:'WORLD_OPPORTUNITIES_ENABLE',payload:{}},ov.enabled?(ov.paused?'Resume new opportunities':'Pause new opportunities'):'Enable dynamic opportunities');
  button('opportunity-accept',active?.status==='offered'&&!ov.paused?{kind:'WORLD_OPPORTUNITY_ACCEPT',payload:{opportunityId:active.id}}:null);
  button('opportunity-dismiss',active?{kind:'WORLD_OPPORTUNITY_DISMISS',payload:{opportunityId:active.id}}:null);
  button('opportunity-perform',active?.status==='accepted'&&active.available?(active.kind==='collect'?{kind:'WORLD_WORK_COLLECT',payload:{}}:active.kind==='meet'?{kind:'MEET_NPC',payload:{name:active.target}}:{kind:'MOVE_AREA',payload:{toArea:active.target}}):null);
  const authored=authoredEventsView(state);
  text('authored-status',authored.enabled?`${authored.paused?'Paused new openings':'Authored openings enabled'} · World clock ${authored.notch}/6 · ${authored.clockHint||'No clock notch yet.'}`:'Authored world events: optional, disabled.');
  options(select('authored-event'),authored.rows.map(r=>({value:r.id,label:r.title+' · '+r.status+(r.newsAvailable?' · report available':'')})));
  const selected=authored.rows.find(r=>r.id===select('authored-event').value);
  text('authored-detail',selected?`${selected.location} / ${selected.area} · ${selected.status} since t${selected.startedTick}${selected.local?' · local':' · remembered'}${selected.newsRead?' · local report read'+(selected.receipt?' · relay '+selected.receipt.via+' at t'+selected.receipt.arrivedTick:''):selected.newsAvailable?' · local report available':''}${selected.opening?' · '+selected.opening:''}. Opening only; no automatic quest or reward.`:'No authored opening recorded.');
  button('authored-toggle',authored.enabled?{kind:'AUTHORED_EVENTS_PAUSE',payload:{paused:!authored.paused}}:{kind:'AUTHORED_EVENTS_ENABLE',payload:{}},authored.enabled?(authored.paused?'Resume new authored openings':'Pause new authored openings'):'Enable authored events');
  button('authored-observe',selected?.observable?{kind:'AUTHORED_EVENT_OBSERVE',payload:{eventId:selected.id}}:null);
  button('authored-dismiss',selected?.status==='open'?{kind:'AUTHORED_EVENT_DISMISS',payload:{eventId:selected.id}}:null);
  button('authored-news',selected?.newsAvailable?{kind:'AUTHORED_EVENT_READ_NEWS',payload:{eventId:selected.id}}:null);
  const investigation=authored.investigation,option=investigation?.options.find(r=>r.eventId===selected?.id);
  part('investigation-body').hidden=!investigation;
  button('investigation-enable',authored.enabled&&!investigation?{kind:'AUTHORED_INVESTIGATION_ENABLE',payload:{}}:null);
  options(select('investigation-contact'),(option?.contacts??[]).map(name=>({value:name,label:name})));
  const contact=select('investigation-contact').value;
  button('investigation-check',option?.check?{kind:'AUTHORED_EVENT_CHECK_SOURCE',payload:{eventId:option.eventId}}:null);
  button('investigation-inquire',option&&contact?{kind:'AUTHORED_EVENT_INQUIRE',payload:{eventId:option.eventId,name:contact}}:null);
  const checked=investigation?.checks.filter(r=>r.eventId===selected?.id)??[],inquiries=investigation?.inquiries.filter(r=>r.eventId===selected?.id)??[];
  text('investigation-status',investigation?`${checked.length?'Source venue checked; provenance only. ':''}${inquiries.map(r=>r.name+' confirmed recorded presence at t'+r.attendanceTick+' (not event details)').join('; ')}${!checked.length&&!inquiries.length?'No completed investigation for this event. ':''} Return to the source venue with a read report, or ask a met local contact with recorded attendance. No independent proof of story details.`:'Optional source checks and limited local contact inquiries.');
  const knowledge=investigation?.knowledge;
  part('knowledge-body').hidden=!knowledge;
  button('knowledge-enable',investigation&&!knowledge?{kind:'AUTHORED_KNOWLEDGE_ENABLE',payload:{}}:null);
  const evidence=(knowledge?.evidence??[]).filter(r=>r.eventId===selected?.id),choices=evidence.map(r=>({value:r.id,label:'r'+r.revision+' · '+r.label}));
  options(select('knowledge-first'),choices);const first=select('knowledge-first').value;
  options(select('knowledge-second'),choices.filter(r=>r.value!==first));const second=select('knowledge-second').value;
  const pair=[first,second].sort(),known=knowledge?.notes.find(n=>n.eventId===selected?.id&&n.first===pair[0]&&n.second===pair[1]);
  const key=renderedStamp+'/'+(selected?.id??'')+'/'+pair.join('/');
  if(knowledgeKey!==key){knowledgeKey=key;field('knowledge-note').value=known?.note??'';select('knowledge-assessment').value=known?.assessment??'unresolved';}
  button('knowledge-save',knowledge&&selected&&first&&second?{kind:'AUTHORED_KNOWLEDGE_NOTE',payload:{eventId:selected.id,first,second,assessment:select('knowledge-assessment').value,note:field('knowledge-note').value.trim()}}:null);
  button('knowledge-delete',selected&&known?{kind:'AUTHORED_KNOWLEDGE_DELETE',payload:{eventId:selected.id,first,second}}:null);
  text('knowledge-status',knowledge?`${knowledge.notes.length}/${knowledge.capacity} notes · ${evidence.length} learned receipts for selected event. ${evidence.length<2?'At least two distinct receipts needed.':'Player assessments only; no independent testimony created.'}`:'');
  text('knowledge-history',(knowledge?.notes??[]).filter(n=>n.eventId===selected?.id).map(n=>n.first+' / '+n.second+' · '+n.assessment+(n.note?': '+n.note:'')).join(' | '));
  const tq=triggerQuestsView(state);
  text('trigger-status',tq.enabled?`${tq.paused?'Paused new quest offers':'Authored quest triggers enabled'} · ${tq.rows.length} discovered · preparation only`:'Authored quest triggers: optional, disabled.');
  options(select('trigger-quest'),tq.rows.map(r=>({value:r.id,label:r.id+' · '+r.status})));
  const quest=tq.rows.find(r=>r.id===select('trigger-quest').value);
  text('trigger-detail',quest?`${quest.hint} Discovered at ${quest.discoveredAt}, t${quest.offeredTick}. ${quest.status}. ${quest.objectives.map(o=>(o.done?'Done: ':'Pending: ')+o.label).join('; ')}. Use normal NPC contact and expedition survey actions. No authored objective completion or reward from preparation.`:'No quest offer discovered. New offers require normal time-advancing play.');
  button('trigger-toggle',tq.enabled?{kind:'TRIGGER_QUESTS_PAUSE',payload:{paused:!tq.paused}}:{kind:'TRIGGER_QUESTS_ENABLE',payload:{}},tq.enabled?(tq.paused?'Resume new quest offers':'Pause new quest offers'):'Enable authored quest triggers');
  const expanded=!!state.triggerQuests?.expanded;
  const expansionReason=button('trigger-expand',expanded?null:{kind:'TRIGGER_QUESTS_EXPAND',payload:{}});
  const expeditions=!!state.triggerQuests?.expeditions;
  button('trigger-expeditions',expanded&&!expeditions?{kind:'TRIGGER_QUESTS_EXPEDITIONS',payload:{}}:null);
  const fieldEvents=!!state.triggerQuests?.fieldEvents;
  button('trigger-field-events',expeditions&&!fieldEvents?{kind:'TRIGGER_QUESTS_FIELD_EVENTS',payload:{}}:null);
  text('trigger-expansion-status',fieldEvents?'Field event catalog enabled: twelve reviewed quests, Beast Tide opening optional.':expeditions?'Multi-objective catalog enabled: eleven reviewed preparations; Permafrost expedition optional.':expanded?'Expanded catalog enabled: ten reviewed quest preparations.':'Optional catalog expansion: four additional preparations. Requires World Expeditions; preserves the existing journal. '+expansionReason);
  button('trigger-accept',quest?.status==='offered'?{kind:'TRIGGER_QUEST_ACCEPT',payload:{questId:quest.id}}:null);
  button('trigger-dismiss',quest?.status==='offered'?{kind:'TRIGGER_QUEST_DISMISS',payload:{questId:quest.id}}:null);
  button('trigger-abandon',quest?.status==='accepted'?{kind:'TRIGGER_QUEST_ABANDON',payload:{questId:quest.id}}:null);
  const resolution=questResolutionView(state).find(r=>r.id===quest?.id),trial=resolution?.trial;
  const expedition=quest?.id===PERMAFROST_QUEST?expeditionQuestView(state,PERMAFROST_QUEST):null;
  const beastTide=quest?.id===BEAST_TIDE_QUEST?beastTideView(state):null;
  const activeExpedition=expedition?.phase==='outer'||expedition?.phase==='deep';
  text('resolution-detail',resolution?`${resolution.objectives.map(o=>o.label+': '+o.status).join('; ')}. ${resolution.storyRecorded?(beastTide?.completed?'Local opening event completed; cause remains unknown. No automatic reward.':beastTide?'Story confirmation only; no mechanical event completion.':expedition?.completed?'All three source event receipts recorded; escaped alive to a reviewed safe destination. No automatic reward.':expedition?'Player-attested story only; escape event NOT mechanically completed.':resolution.objectives.some(o=>o.status==='antidote-treated')?'Local treatment administered; recovery not established.':resolution.objectives.some(o=>o.status==='mineral-decision')?'Local decision recorded; delivery and global outcome separate.':'Story resolution recorded by player; not a verified global outcome.'):'Confirm only an objective you actually resolved in roleplay. Confirmation alone never pays a reward.'}${trial?' Local trial: '+trial.phase+(trial.crop?' · '+trial.crop:'')+(trial.phase==='growing'?' · observe after t'+trial.readyTick:'')+(trial.reward?' · '+trial.reward+' stones collected':'')+'. Field work is a separate local adaptation, not a basin-wide simulation.':''}`:'Prepare the quest first to unlock optional resolution controls.');
  button('resolution-attest',resolution?.nextObjective&&(!expedition||['available','story-only'].includes(expedition.phase))?{kind:'QUEST_RESOLUTION_ATTEST',payload:{questId:resolution.id,objectiveId:resolution.nextObjective}}:null,'Confirm story objective (no reward)');
  part('beast-tide-body').hidden=!beastTide;
  text('beast-tide-status',beastTide?beastTide.completed?'Opening event completed: '+FIELD_HELP[beastTide.choice??'path'].label+'. Cause unknown; no animal simulation, reward, initiation or faction outcome.':beastTide.phase==='story-only'?'Story-only confirmation; no mechanical event receipt. Retract it to do field work.':(beastTide.local?'Choose how to assist at the outpost.':'Return to Outpost Clearing to help.')+' Optional local relief; survey evidence does not prove the cause. No forced combat or automatic reward.':'');
  button('beast-tide-supplies',beastTide?.phase==='available'&&beastTide.local?{kind:'QUEST_FIELD_EVENT_HELP',payload:{questId:BEAST_TIDE_QUEST,choice:'supplies'}}:null);
  button('beast-tide-path',beastTide?.phase==='available'&&beastTide.local?{kind:'QUEST_FIELD_EVENT_HELP',payload:{questId:BEAST_TIDE_QUEST,choice:'path'}}:null);
  const cp=canonicalProgressionView(state);
  part('canonical-progression-body').hidden=!fieldEvents;
  button('canonical-enable',fieldEvents&&!cp?{kind:'CANON_PROGRESSION_ENABLE',payload:{}}:null);
  part('canonical-rows').hidden=!cp;
  text('canonical-status',cp?'Optional, independent Beast Hall initiation and verified event links. First Wave preparation is not defense completion.':'Opt-in progression; existing quest receipts and saves remain unchanged.');
  options(select('canonical-event'),(cp?.rows??[]).filter(r=>r.phase!=='locked'&&(r.eventId===INIT_EVENT||r.eventId===WAVE_EVENT||r.eventId===DEN_EVENT||r.eventId===ALPHA_EVENT||r.eventId===CLEANSING_EVENT)).map(r=>({value:r.eventId,label:r.questId+' · '+r.phase})));
  const cr=cp?.rows.find(r=>r.eventId===select('canonical-event').value),isInit=cr?.eventId===INIT_EVENT,isWave=cr?.eventId===WAVE_EVENT,isDen=cr?.eventId===DEN_EVENT,isAlpha=cr?.eventId===ALPHA_EVENT,isCleansing=cr?.eventId===CLEANSING_EVENT,av=state?alphaPleaView(state):null,fw=cp?.firstWave,den=state?corruptedDenView(state):null,ep=cr&&!isDen&&!isAlpha&&!isCleansing?{eventId:cr.eventId}:null;
  text('canonical-detail',isCleansing?'Optional committed-plan expedition; see resolution controls below.':isAlpha?'Optional encounter after verified investigation; see negotiation controls below.':isDen?'Corrupted Den unlocked by the verified First Wave report. Optional investigation; see controls below.':cr?(cr.questId+' · '+cr.phase+'. '+(cr.storyOnly?'Story-only outcome; no mechanical event unlock. ':'')+(isInit?(cp?.trialActive?`Trial remaining: ${cp.remaining} ticks. ${cp.encounter==='approach'?'Hawk voluntarily approached; accept or decline.':cp.encounter==='attack'?'Defensive attack; back away or endure.':cp.localRookery?'Wander quietly.':'Move to Canopy Rookery.'}`:cr.mechanicallyCompleted?'Voluntary bond recorded; no automatic faction rank.':`Meet Yeou-Bi or Hall Master Jang at Outpost Clearing. Enable World Studio and persistent NPC party; unequip gear, request one trial scroll if needed. Scrolls: ${cp?.scrollCount??0}. ${cr.briefing?'Briefing recorded.':''}`):cr.prepared?(fw?'Local preparation recorded; see First Wave defense below.':'Local preparation recorded; actual defense and proof not implemented. You may enable the new defense policy.'):'Meet a Hall contact and survey the outpost; optional preparation only.')):'No event offer discovered. Continue normal play; a verified Rising receipt is required for First Wave.');
  button('canonical-accept',cr?.phase==='offered'&&ep?{kind:'CANON_PROGRESSION_ACCEPT',payload:ep}:null);
  button('canonical-dismiss',cr?.phase==='offered'&&ep?{kind:'CANON_PROGRESSION_DISMISS',payload:ep}:null);
  button('canonical-withdraw',cr&&ep&&!(isWave&&fw&&fw.phase!=='available')&&['accepted','prepared','active'].includes(cr.phase)?{kind:'CANON_PROGRESSION_WITHDRAW',payload:ep}:null);
  const mayAttest=cr&&ep&&!cr.storyOnly&&!['offered','dismissed','completed','active'].includes(cr.phase);
  button('canonical-attest',mayAttest&&ep?{kind:'CANON_PROGRESSION_ATTEST',payload:{...ep,outcome:isInit?'beast-accepted':'held-and-proof'}}:null);
  button('canonical-rejected',mayAttest&&ep&&isInit?{kind:'CANON_PROGRESSION_ATTEST',payload:{...ep,outcome:'beast-rejected'}}:null);
  button('canonical-retract',cr?.storyOnly&&ep?{kind:'CANON_PROGRESSION_RETRACT',payload:ep}:null);
  button('canonical-scroll',isInit&&ep&&cr?.phase==='accepted'&&cr.briefing&&!cp?.scrollIssued&&!cp?.scrollCount&&!cr.storyOnly?{kind:'CANON_PROGRESSION_REQUEST_SCROLL',payload:ep}:null);
  button('canonical-start',isInit&&ep&&cr?.phase==='accepted'&&cr.briefing?{kind:'CANON_PROGRESSION_TRIAL_START',payload:ep}:null);
  button('canonical-wander',isInit&&ep&&cp?.trialActive&&!cp.encounter?{kind:'CANON_PROGRESSION_WANDER',payload:ep}:null);
  button('canonical-bond',isInit&&ep&&cp?.trialActive&&cp.encounter==='approach'?{kind:'CANON_PROGRESSION_RESPOND',payload:{...ep,choice:'bond'}}:null);
  button('canonical-decline',isInit&&ep&&cp?.trialActive&&cp.encounter==='approach'?{kind:'CANON_PROGRESSION_RESPOND',payload:{...ep,choice:'decline'}}:null);
  button('canonical-back',isInit&&ep&&cp?.trialActive&&cp.encounter==='attack'?{kind:'CANON_PROGRESSION_RESPOND',payload:{...ep,choice:'back-away'}}:null);
  button('canonical-endure',isInit&&ep&&cp?.trialActive&&cp.encounter==='attack'?{kind:'CANON_PROGRESSION_RESPOND',payload:{...ep,choice:'endure'}}:null);
  part('first-wave-body').hidden=!isWave;
  text('first-wave-detail',!fw?'Opt-in defense policy, separate from the Hall initiation.':fw.phase==='available'?'Prepare the First Wave with a Hall contact and survey. Start only when ready.':`${fw.phase}${fw.reason?' ('+fw.reason+')':''}. Defense ${fw.integrity}/12; civilians evacuated ${fw.evacuated}/${fw.total}; ${fw.stranded} not evacuated; cohorts ${fw.rounds}/${fw.totalRounds}. ${fw.remaining===null?'':fw.remaining+' ticks remaining. '}${fw.roundRemaining===null?'':fw.roundRemaining+' ticks to answer this cohort; pressure '+fw.pressure+'. '}${fw.phase==='held'?'Move to Eastern Approach via the existing route.':fw.phase==='proof-ready'?'Report the evidence before the deadline.':''}`);
  text('first-wave-proof',fw?.proof?'Verified firsthand proof: leader panicked, wounded beasts fled past defenders. '+(fw.denUnlocked?'Corrupted Den unlocked.':'A subsequent eligible action can reveal the next lead.'):(fw?.observations??[]).map(x=>x.disposition==='panic-flight'?(x.leader?'Leader drove the herd straight past the defense.':x.wounded?'Wounded beasts fled past the defense.':'Cohort fled past the defense.'):'The cohort was not contained.').join(' '));
  button('wave-enable',isWave&&!fw?{kind:'FIRST_WAVE_ENABLE',payload:{}}:null);
  button('wave-start',isWave&&fw?.canStart&&fw.localOutpost?{kind:'FIRST_WAVE_START',payload:{}}:null);
  for(const choice of /** @type {const} */ (['escort','redirect','brace','strike'])){const cost=fw?.choices.find(x=>x.choice===choice);button('wave-'+choice,isWave&&fw?.phase==='defending'&&cost?{kind:'FIRST_WAVE_DEFEND',payload:{choice}}:null,cost?`${choice==='escort'?'Escort civilians':choice==='redirect'?'Redirect the herd':choice==='brace'?'Brace defenses':'Defensive strike'} (${cost.ticks} ticks, up to ${cost.hp} HP, ${cost.loss} integrity, ${cost.rescue} civilians)`:undefined);}
  button('wave-evacuate',isWave&&fw?.phase==='evacuate'?{kind:'FIRST_WAVE_EVACUATE',payload:{}}:null,fw?.cleanupTicks?`Evacuate remaining civilians (${fw.cleanupTicks} ticks)`:undefined);
  button('wave-exit',isWave&&fw?.phase==='held'&&fw.localOutpost?{kind:'MOVE_AREA',payload:{toArea:WAVE_EXIT}}:null);
  button('wave-report',isWave&&fw?.phase==='proof-ready'&&fw.localExit?{kind:'FIRST_WAVE_REPORT',payload:{}}:null);
  button('wave-withdraw',isWave&&fw&&['defending','evacuate','held','proof-ready'].includes(fw.phase)?{kind:'FIRST_WAVE_WITHDRAW',payload:{}}:null);
  part('den-body').hidden=!isDen;
  text('den-detail',isDen&&den?`${den.phase}${den.reason?' ('+den.reason+')':''}. ${den.remaining===null?'':den.remaining+' ticks remain. '}${den.phase==='accepted'?'Begin at Eastern Approach.':den.phase==='approach'?'Use the real route to Outpost Clearing.':den.phase==='investigate'?'Choose how to investigate the unmapped interior.':den.phase==='return'?'Return along the real route.':den.phase==='report-ready'?'Interpret and report firsthand evidence.':''} No automatic reward or future commitment.`:'');
  text('den-evidence',isDen&&den?den.evidence.map(e=>`t${e.tick}: ${e.text}`).join(' '):'');
  button('den-enable',isDen&&den&&!den.enabled?{kind:'DEN_ENABLE',payload:{}}:null);
  button('den-accept',isDen&&den?.phase==='offered'?{kind:'DEN_ACCEPT',payload:{}}:null);
  button('den-dismiss',isDen&&den?.phase==='offered'?{kind:'DEN_DISMISS',payload:{}}:null);
  button('den-start',isDen&&den?.phase==='accepted'&&den.localEntry?{kind:'DEN_START',payload:{}}:null);
  button('den-approach',isDen&&den?.phase==='approach'&&den.localEntry?{kind:'MOVE_AREA',payload:{toArea:'Outpost Clearing'}}:null);
  for(const approach of /** @type {const} */ (['careful','press'])){const cost=den?.choices.find(x=>x.approach===approach);button('den-'+approach,isDen&&den?.phase==='investigate'&&den.localAnchor&&cost?{kind:'DEN_INVESTIGATE',payload:{approach}}:null,cost?`${approach==='careful'?'Investigate carefully':'Press onward'} (${cost.ticks} ticks, ${cost.hp} HP)`:undefined);}
  button('den-return',isDen&&den?.phase==='return'&&den.localAnchor?{kind:'MOVE_AREA',payload:{toArea:'Eastern Approach'}}:null);
  button('den-report',isDen&&den?.phase==='report-ready'&&den.localEntry?{kind:'DEN_REPORT',payload:{}}:null);
  button('den-withdraw',isDen&&den&&['approach','investigate','return','report-ready'].includes(den.phase)?{kind:'DEN_WITHDRAW',payload:{}}:null);
  part('alpha-body').hidden=!isAlpha;
  text('alpha-detail',isAlpha&&av?`${av.phase}${av.reason?' ('+av.reason+')':''}. ${av.remaining===null?'':av.remaining+' ticks remain. '}${av.truceText?av.truceText+' '+(av.truceActive?'Truce active. ':'Truce no longer active. '):''}${av.storyOnly?'Story only; no mechanical completion. ':''}${av.phase==='accepted'?'Meet at Outpost Clearing. ':''}${av.plan?'Chosen plan: '+av.plan+'; Alpha response: '+av.alphaResponse+'. ':''}No automatic alliance, reward or subsequent execution.`:'');
  text('alpha-evidence',isAlpha&&av?av.communications.map(e=>`t${e.tick}: ${e.text}`).join(' '):'');
  const aphase=isAlpha?av?.phase:null,live=!!aphase&&['approach','hear-alpha','hear-hall','choose-plan','deferred'].includes(aphase);
  button('alpha-enable',isAlpha&&av&&!av.enabled?{kind:'ALPHA_ENABLE',payload:{}}:null);
  button('alpha-accept',aphase==='offered'?{kind:'ALPHA_ACCEPT',payload:{}}:null);
  button('alpha-dismiss',aphase==='offered'?{kind:'ALPHA_DISMISS',payload:{}}:null);
  button('alpha-start',aphase==='accepted'&&av?.localCamp&&!av.storyOnly?{kind:'ALPHA_START',payload:{}}:null);
  button('alpha-respectful',aphase==='approach'?{kind:'ALPHA_TRUCE',payload:{stance:'respectful'}}:null);
  button('alpha-demanding',aphase==='approach'?{kind:'ALPHA_TRUCE',payload:{stance:'demanding'}}:null);
  button('alpha-hear',aphase==='hear-alpha'?{kind:'ALPHA_HEAR',payload:{}}:null);
  button('alpha-hall-yeou',aphase==='hear-hall'?{kind:'ALPHA_HEAR_HALL',payload:{npc:'Yeou-Bi'}}:null);
  button('alpha-hall-jang',aphase==='hear-hall'?{kind:'ALPHA_HEAR_HALL',payload:{npc:'Hall Master Jang'}}:null);
  button('alpha-heal',aphase==='choose-plan'?{kind:'ALPHA_PLAN',payload:{plan:'heal'}}:null);
  button('alpha-destroy',aphase==='choose-plan'?{kind:'ALPHA_PLAN',payload:{plan:'destroy'}}:null);
  button('alpha-defer',aphase==='choose-plan'?{kind:'ALPHA_DEFER',payload:{}}:null);
  button('alpha-resume',aphase==='deferred'?{kind:'ALPHA_RESUME',payload:{}}:null);
  button('alpha-refuse',live?{kind:'ALPHA_REFUSE',payload:{}}:null);
  button('alpha-break',live&&av?.truce==='accepted'?{kind:'ALPHA_BREAK_TRUCE',payload:{}}:null);
  button('alpha-attest',isAlpha&&av&&!av.storyOnly&&!av.completed&&['accepted','dismissed','refused','broken','failed'].includes(av.phase)?{kind:'ALPHA_ATTEST',payload:{}}:null);
  button('alpha-retract',isAlpha&&av?.storyOnly?{kind:'ALPHA_RETRACT',payload:{}}:null);
  const cl=state?cleansingView(state):null,clphase=isCleansing?cl?.phase:null;
  part('cleansing-body').hidden=!isCleansing;
  text('cleansing-detail',isCleansing?(cl?`${cl.plan} · ${cl.phase}${cl.reason?' ('+cl.reason+')':''}. ${cl.remaining===null?'':cl.remaining+' ticks remain. '}${cl.phase==='accepted'?'Begin at Eastern Approach. ':''}${cl.plan==='heal'?cl.ingredients+' Spirit Herb Bundle(s) held; '+cl.spent+' spent. ':''}${cl.participant?'Consenting Hall contact: '+cl.participant+'. ':''}${cl.consents.map(c=>c.npc+': '+(c.accepted?'agreed':'refused')).join('; ')} ${cl.steps}/3 stages settled. ${cl.roots?'Local roots '+cl.roots.join('/')+' · pressure '+cl.localPressure+'.':'Root condition not measured.'} Meridian loss ${cl.meridianSpent}; additional injury ${cl.corruptionInjury}. No global ecology or alliance implied.`:'Verified plan lead. Enable explicitly; you may ignore or decline. Healing uses three Spirit Herb Bundles; gather via local production at Amber Brew Village before departure.'):'');
  text('cleansing-evidence',isCleansing&&cl?.discovery?`t${cl.discovery.tick}: ${cl.discovery.text}`:'');
  button('cleansing-enable',isCleansing&&!cl?{kind:'CLEANSING_ENABLE',payload:{}}:null);
  button('cleansing-accept',clphase==='offered'?{kind:'CLEANSING_ACCEPT',payload:{}}:null);
  button('cleansing-dismiss',clphase==='offered'?{kind:'CLEANSING_DISMISS',payload:{}}:null);
  button('cleansing-start',clphase==='accepted'&&cl?.localEntry?{kind:'CLEANSING_START',payload:{}}:null);
  button('cleansing-approach',clphase==='approach'?{kind:'MOVE_AREA',payload:{toArea:'Outpost Clearing'}}:null);
  button('cleansing-consent-yeou',clphase==='consent'&&!cl?.consents.some(c=>c.npc==='Yeou-Bi')?{kind:'CLEANSING_CONSENT',payload:{npc:'Yeou-Bi'}}:null);
  button('cleansing-consent-jang',clphase==='consent'&&!cl?.consents.some(c=>c.npc==='Hall Master Jang')?{kind:'CLEANSING_CONSENT',payload:{npc:'Hall Master Jang'}}:null);
  button('cleansing-reach',clphase==='reach'?{kind:'CLEANSING_REACH',payload:{}}:null);
  button('cleansing-heal',clphase==='resolve'&&cl?.plan==='heal'?{kind:'CLEANSING_HEAL',payload:{}}:null);
  button('cleansing-strike',clphase==='resolve'&&cl?.plan==='destroy'?{kind:'CLEANSING_STRIKE',payload:{}}:null);
  button('cleansing-withdraw',clphase&&['approach','consent','reach','resolve'].includes(clphase)?{kind:'CLEANSING_WITHDRAW',payload:{}}:null);
  button('cleansing-trace',clphase==='completed'&&cl?.localAnchor&&!cl.discovery?{kind:'CLEANSING_TRACE',payload:{}}:null);
  const sf=state?sealFieldView(state):null,sfEligible=!!state&&sealFieldEligible(state);
  part('seal-field-body').hidden=!isCleansing||!sfEligible;
  text('seal-field-detail',isCleansing&&sfEligible?(sf?`${sf.phase}. ${sf.phase==='seeking'?'The trace gives no destination. Independent observation: travel normally to Mount Hua Peak at or after tick 400 (gameplay availability, not a clue). ':''}${sf.phase==='witnessed'?'Optional follow-up at Plum Grove. ':''}No authored event closure or quest granted.`:'The residual trace permits an optional independent inquiry; it does not name a destination.'):'');
  text('seal-field-evidence',isCleansing&&sf?sf.evidence.map(e=>`t${e.tick}: ${e.text}`).join(' '):'');
  button('seal-field-enable',isCleansing&&sfEligible&&!sf?{kind:'SEAL_FIELD_ENABLE',payload:{}}:null);
  button('seal-field-witness',isCleansing&&sf?.witnessReady?{kind:'SEAL_FIELD_WITNESS',payload:{}}:null);
  button('seal-field-survey',isCleansing&&sf?.surveyReady?{kind:'SEAL_FIELD_SURVEY',payload:{}}:null);
  button('seal-field-withdraw',isCleansing&&sf&&['seeking','witnessed'].includes(sf.phase)?{kind:'SEAL_FIELD_WITHDRAW',payload:{}}:null);
  const hr=state?huaResponseView(state):null,hrEligible=!!state&&huaResponseEligible(state);
  part('hua-response-body').hidden=!isCleansing||!hrEligible;
  text('hua-response-detail',isCleansing&&hrEligible?(hr?`${hr.phase}; deadline t${hr.deadline}. ${hr.phase==='assessment'?'Visit Sword Trial Grounds to assess the array. ':''}${hr.phase==='contact'||hr.phase==='support'?'Return to Plum Grove; Yeon must be present. ':''}${hr.condition?`Array integrity ${hr.condition.arrayIntegrity}/100; ward support ${hr.condition.wardSupport}; exposure ${hr.condition.exposure}; residual survey ${Math.ceil(hr.condition.exposure/10)} Qi. `:''}No Seal chronology, event completion or quest grant.`:'Optional response at Plum Grove after the verified survey.'):'');
  text('hua-response-evidence',isCleansing&&hr?hr.evidence.map(e=>`t${e.tick}: ${e.text}`).join(' '):'');
  button('hua-response-enable',isCleansing&&hrEligible&&!hr&&state?.actors.pc_001.locationId==='Mount Hua Peak'&&state.actors.pc_001.areaId==='Plum Grove'?{kind:'HUA_RESPONSE_ENABLE',payload:{}}:null);
  button('hua-response-assess',isCleansing&&hr?.assessReady?{kind:'HUA_RESPONSE_ASSESS',payload:{}}:null);
  button('hua-response-request',isCleansing&&hr?.requestReady?{kind:'HUA_RESPONSE_REQUEST',payload:{}}:null);
  button('hua-response-support',isCleansing&&hr?.supportReady?{kind:'HUA_RESPONSE_SUPPORT',payload:{}}:null);
  button('hua-response-residual',isCleansing&&hr?.residualReady?{kind:'HUA_RESPONSE_RESIDUAL',payload:{}}:null);
  button('hua-response-withdraw',isCleansing&&hr?.canWithdraw?{kind:'HUA_RESPONSE_WITHDRAW',payload:{}}:null);
  const hc=state?huaCultivationView(state):null;
  part('hua-cultivation-body').hidden=!isCleansing||!hc;
  text('hua-cultivation-detail',isCleansing&&hc?(hc.enabled?`Enabled. Sword Trial Grounds only, below Core Formation: up to +${hc.rates.qi} Qi / +${hc.rates.progress} progress per meditation tick. ${hc.affected?'Disturbance applies here.':'Current location or realm unaffected.'} Engine balancing, not global Seal ecology.`:'Optional after local closure; enable at Plum Grove. Ordinary meditation elsewhere unchanged.'):'');
  text('hua-cultivation-evidence',isCleansing&&hc?.last?`t${hc.last.tick}: recorded local meditation +${hc.last.qiGain} Qi, +${hc.last.progressGain} progress (before ordinary settlement).`:'');
  button('hua-cultivation-enable',isCleansing&&hc?.enableReady?{kind:'HUA_CULTIVATION_ENABLE',payload:{}}:null);
  button('hua-cultivation-meditate',isCleansing&&hc?.enabled&&hc.local?{kind:'MEDITATE',payload:{}}:null);
  part('expedition-body').hidden=!expedition;
  text('expedition-status',expedition?`${expedition.phase}. ${expedition.completed?'Escape event completed; quest complete.':expedition.phase==='story-only'?'Story confirmations only, no escape event.':activeExpedition?'Deadline t'+expedition.deadline+' ('+expedition.remaining+' ticks remaining). '+(expedition.resistant?'Cold-resistant cultivation realm.':'Cold strain: outer 1 HP / 8 ticks, deep 2 HP / 8 ticks; crossing the deadline fails the expedition.')+' Reach a reviewed safe destination by the deadline.':expedition.phase==='available'?'Optional whole-location expedition; no invented chambers.':'Expedition closed without escape completion. Ordinary travel and roleplay remain available.'} No automatic treasure or payout.`:'');
  button('expedition-open',expedition?.phase==='available'&&expedition.local?{kind:'QUEST_EXPEDITION_OPEN',payload:{questId:PERMAFROST_QUEST}}:null,`Explore outer ruins (8 ticks${expedition?.resistant?'':', 2 HP'})`);
  button('expedition-careful',expedition?.phase==='outer'&&expedition.local?{kind:'QUEST_EXPEDITION_PRESS',payload:{questId:PERMAFROST_QUEST,approach:'careful'}}:null,`Press carefully (16 ticks${expedition?.resistant?'':', 3 HP'})`);
  button('expedition-bold',expedition?.phase==='outer'&&expedition.local?{kind:'QUEST_EXPEDITION_PRESS',payload:{questId:PERMAFROST_QUEST,approach:'bold'}}:null,`Press boldly (8 ticks${expedition?.resistant?'':', 9 HP'})`);
  button('expedition-abandon',activeExpedition&&expedition?.local?{kind:'QUEST_EXPEDITION_ABANDON',payload:{questId:PERMAFROST_QUEST}}:null);
  button('expedition-escape-town',activeExpedition&&expedition?.local?{kind:'WORLD_EXPEDITION_TRAVEL',payload:{toLocation:'Grain Market Town'}}:null);
  button('expedition-escape-market',activeExpedition&&expedition?.local?{kind:'WORLD_EXPEDITION_TRAVEL',payload:{toLocation:'Spirit Herb Market'}}:null);
  button('resolution-retract',resolution?.retractableObjective?{kind:'QUEST_RESOLUTION_RETRACT',payload:{questId:resolution.id,objectiveId:resolution.retractableObjective}}:null);
  button('resolution-inspect',trial?.phase==='available'?{kind:'QUEST_BLIGHT_INSPECT',payload:{}}:null);
  part('resolution-field').hidden=trial?.phase!=='inspected';
  const choice=select('resolution-choice').value;
  button('resolution-intervene',trial?.phase==='inspected'&&Object.hasOwn(BLIGHT_CHOICES,choice)?{kind:'QUEST_BLIGHT_INTERVENE',payload:{choice}}:null);
  button('resolution-verify',trial?.phase==='growing'?{kind:'QUEST_BLIGHT_VERIFY',payload:{}}:null);
  button('resolution-claim',trial?.phase==='verified'?{kind:'QUEST_BLIGHT_CLAIM',payload:{}}:null,`Collect ${BLIGHT_REWARD} Spirit Stones (local work)`);
  const mineral=quest?.id===MINERAL_QUEST?mineralQuestView(state):null,route=select('mineral-route').value;
  part('mineral-body').hidden=!mineral;
  part('mineral-choice-body').hidden=mineral?.phase!=='heard';
  text('mineral-status',mineral?`${mineral.phase}${mineral.quantity?' · one sealed reference sample; last recorded custody: '+mineral.custodian:''}${mineral.phase==='carrying'?' · optional handover to '+mineral.contact+' at '+mineral.destination+' or return to Gwang-Dol':''}. ${mineral.phase==='plan-only'?'Black-market plan recorded only; vetted buyer and funded sale not modeled.':'Local adaptation only. No loose stone, exposure, reward or faction-wide outcome.'}`:'');
  button('mineral-hear',mineral?.phase==='available'?{kind:'QUEST_MINERAL_HEAR',payload:{}}:null);
  button('mineral-decide',mineral?.phase==='heard'&&Object.hasOwn(MINERAL_ROUTES,route)?{kind:'QUEST_MINERAL_DECIDE',payload:{route}}:null);
  button('mineral-deliver',mineral?.phase==='carrying'?{kind:'QUEST_MINERAL_DELIVER',payload:{}}:null);
  button('mineral-return',mineral?.phase==='carrying'?{kind:'QUEST_MINERAL_RETURN',payload:{}}:null);
  const antidote=quest?.id===ANTIDOTE_QUEST?antidoteQuestView(state):null;
  part('antidote-body').hidden=!antidote;
  text('antidote-status',antidote?`${antidote.phase} · ${antidote.lots.length}/3 collected · ${antidote.held} held · ${antidote.dose} prepared dose · ${antidote.exposure} HP total collection strain. Local supervised adaptation, not a canonical recipe or a verified cure. Consult Mu at Alchemy Chamber; garden lots in Inner Garden, marsh lot at Miasma Bog edge.`:'');
  button('antidote-consult',antidote?.phase==='available'?{kind:'QUEST_ANTIDOTE_CONSULT',payload:{}}:null);
  for(const lot of /** @type {(keyof typeof ANTIDOTE_LOTS)[]} */(Object.keys(ANTIDOTE_LOTS)))button('antidote-'+lot,antidote?.phase==='collecting'&&!antidote.lots.includes(lot)?{kind:'QUEST_ANTIDOTE_GATHER',payload:{lot}}:null);
  button('antidote-brew',antidote?.phase==='gathered'?{kind:'QUEST_ANTIDOTE_BREW',payload:{}}:null);
  button('antidote-treat',antidote?.phase==='brewed'?{kind:'QUEST_ANTIDOTE_TREAT',payload:{}}:null);
  const frontier=quest?.id===FORT_QUEST?frontierDefenseView(state):null;part('frontier-body').hidden=!frontier;
  text('frontier-status',frontier?`${frontier.phase}. ${frontier.phase==='ready'?(frontier.dusk?'Dusk now.':'Next dusk in '+frontier.ticksUntilDusk+' ticks.'):''} ${frontier.phase==='active'?'HP: '+state.actors.pc_001.hp+'/'+state.actors.pc_001.maxHp+'; Vanguard HP: '+state.actors[FRONTIER_ENEMY_ID].hp+'/'+state.actors[FRONTIER_ENEMY_ID].maxHp+'. ':''} ${frontier.resourceEdited?'Player resource edits recorded during fight. ':''}${frontier.closed?'Outcome: '+frontier.closed.outcome+'. ':''}${frontier.phase==='watch'?frontier.watchRemaining+' ticks until dawn. Stay at the gate. ':''}${frontier.watch?'Watch: '+frontier.watch.status+' ('+frontier.watch.reason+'). ':''}One local gate assault only; no full siege or seal resolution.`:'');
  button('frontier-begin',frontier?.phase==='ready'?{kind:'QUEST_FRONTIER_BEGIN',payload:{}}:null);const fighting=frontier?.phase==='active'&&state.npcCombat?.active?.npcId===FRONTIER_ENEMY_ID;
  button('frontier-strike',fighting?{kind:'NPC_COMBAT_STRIKE',payload:{targetId:FRONTIER_ENEMY_ID}}:null);button('frontier-yield',fighting?{kind:'NPC_COMBAT_YIELD',payload:{}}:null);button('frontier-retreat',fighting?{kind:'NPC_COMBAT_RETREAT',payload:{}}:null);button('frontier-watch',frontier?.phase==='watch'&&frontier.watchRemaining>0?{kind:'WAIT',payload:{ticks:frontier.watchRemaining}}:null);
  const seal=quest?.id===FORT_QUEST?frontierSealView(state):null;part('seal-body').hidden=!seal;
  text('seal-status',seal?`${seal.phase}. ${seal.local?'At the gate.':'Return to the gate.'} ${seal.inspection?'Local exterior support disturbance observed. ':''}${seal.choice?SEAL_CHOICES[seal.choice].label+' recorded. ':''}Local decision only; no entire Mandate Seal repair or global faction effect. Report requires Captain Yeo-Ra Shingun present.`:'');
  button('seal-inspect',seal?.phase==='available'&&seal.local?{kind:'QUEST_SEAL_INSPECT',payload:{}}:null);
  for(const choice of Object.keys(SEAL_CHOICES))button('seal-'+choice,seal?.phase==='inspected'&&seal.local?{kind:'QUEST_SEAL_RESOLVE',payload:{choice}}:null);
  const work=quest?localQuestWorkView(state,quest.id):null;
  part('local-work-body').hidden=!work;
  text('local-work-status',work?`${work.done.length}/${work.tasks.length} local tasks recorded. ${work.next?'Next: '+LOCAL_WORK_TASKS[work.next].label+' at '+LOCAL_WORK_TASKS[work.next].area:'Local work complete'}. No siege victory, hidden seal diagnosis, repair or fate of the master established.`:'');
  for(const task of Object.keys(LOCAL_WORK_TASKS))button('local-work-'+task,work?.next===task?{kind:'QUEST_LOCAL_WORK',payload:{task}}:null);
  const agriculture=regionalAgricultureView(state),food=agriculture.local;
  text('agriculture-status',!agriculture.enabled?'Regional food balance: optional, disabled.':`${agriculture.paused?'Paused':'Active'} regional food balance. ${food?`${food.region}: ${food.stock}/${food.capacity} food units; ${food.pressure}; production ${food.yieldPerCycle}, demand ${food.demandPerCycle} per ${FOOD_CYCLE} active ticks; unmet demand ${food.unmet}, spoilage ${food.waste}${'diverted' in food?' · overflow captured '+food.diverted:''}; indicative price index ${food.priceIndex} (100 = reference)${food.adopted?' · verified trial adopted: '+food.adopted+(food.adoptionPending?' (after current cycle; new yield '+food.nextYield+')':''):''}. Abstract food balance, not shop stock or a completed quest.`:'Local report available at a modeled farming or grain-market site only.'}`);
  button('agriculture-toggle',agriculture.enabled?{kind:'REGIONAL_AGRICULTURE_PAUSE',payload:{paused:!agriculture.paused}}:{kind:'REGIONAL_AGRICULTURE_ENABLE',payload:{}},agriculture.enabled?(agriculture.paused?'Resume regional agriculture':'Pause regional agriculture'):'Enable regional agriculture');
  const market=regionalMarketView(state),localMarket=market.local,quantity=Number(select('market-quantity').value);
  text('market-status',!market.enabled?'Regional grain freight: optional, disabled.':`${market.paused?'Paused':'Active'} · Owned cargo: ${market.cargo} ${GRAIN_LOT}(s) (trade-only, separate from item inventory). ${localMarket?localMarket.kind==='farm'?`Farm stock ${localMarket.stock}/${localMarket.capacity}. Farm ask ${FARM_PRICE} stones per lot. ${localMarket.shipmentBusy?'A shipment is on the road.':`Local route: ${TRANSIT_TICKS} ticks; destination capacity checked at dispatch.`} ${localMarket.contact?'Bo-Ri present; check action readiness.':'Meet Bo-Ri here to request freight.'}`:`Market stock ${localMarket.stock}/${localMarket.capacity}. Ask ${localMarket.ask}, buyback ${localMarket.bid} stones per lot. ${localMarket.contact?'Ho Taek present; check action readiness.':'Meet Ho Taek here to trade.'}`:'Local reports available only at the farm or grain market.'}`);
  button('market-toggle',market.enabled?{kind:'REGIONAL_MARKET_PAUSE',payload:{paused:!market.paused}}:agriculture.enabled?{kind:'REGIONAL_MARKET_ENABLE',payload:{}}:null,market.enabled?(market.paused?'Resume regional grain market':'Pause regional grain market'):'Enable regional grain market');
  part('market-local').hidden=!localMarket;
  button('market-dispatch',localMarket?.kind==='farm'?{kind:'REGIONAL_GRAIN_DISPATCH',payload:{quantity}}:null,`Dispatch ${quantity} lot(s) (${TRANSIT_TICKS} ticks transit)`);
  button('market-farm-buy',localMarket?.kind==='farm'?{kind:'REGIONAL_GRAIN_FARM_BUY',payload:{quantity,unitPrice:FARM_PRICE}}:null,`Buy ${quantity} farm lot(s) for ${quantity*FARM_PRICE} stones`);
  button('market-buy',localMarket?.kind==='market'?{kind:'REGIONAL_GRAIN_BUY',payload:{quantity,unitPrice:localMarket.ask}}:null,localMarket?.kind==='market'?`Buy ${quantity} lot(s) for ${quantity*localMarket.ask} stones`:undefined);
  button('market-sell',localMarket?.kind==='market'?{kind:'REGIONAL_GRAIN_SELL',payload:{quantity,unitPrice:localMarket.bid}}:null,localMarket?.kind==='market'?`Sell ${quantity} lot(s) for ${quantity*localMarket.bid} stones`:undefined);
  const stories=proceduralStoryView(state),story=stories.active;
  text('story-status',stories.enabled?(stories.paused?'New story offers paused; accepted stories still progress.':'Optional procedural stories enabled.'):'Enable regional agriculture and public NPC network to use evidence-driven story offers.');
  text('story-detail',story?`${story.title} · ${story.status} · ${story.detail}${story.framing?' · Player-reviewed framing (not a fact): '+story.framing:''}`:'No active procedural story.');
  text('story-history',stories.history.map(r=>`${r.title} · ${r.status}: ${r.detail}${r.framing?' · Reviewed framing: '+r.framing:''}`).join(' | '));
  button('story-toggle',stories.enabled?{kind:'PROCEDURAL_STORY_PAUSE',payload:{paused:!stories.paused}}:agriculture.enabled?{kind:'PROCEDURAL_STORY_ENABLE',payload:{}}:null,stories.enabled?(stories.paused?'Resume new story offers':'Pause new story offers'):'Enable procedural stories');
  button('story-accept',story?.canAccept?{kind:'PROCEDURAL_STORY_ACCEPT',payload:{storyId:story.id}}:null);
  button('story-dismiss',story?{kind:'PROCEDURAL_STORY_DISMISS',payload:{storyId:story.id}}:null);
  button('story-observe',story?.canObserve?{kind:'PROCEDURAL_STORY_OBSERVE',payload:{storyId:story.id}}:null);
  button('story-perform',story&&'action' in story?story.action??null:null,story?.kind==='negotiation'?'Ask both NPCs to decide':story?.kind==='reconciliation'?'Reconcile one grievance':'Mediate reported conflict');
  const performStory=root.querySelector('[data-creator-action=story-perform]');if(performStory instanceof HTMLButtonElement)performStory.hidden=!(story&&'action' in story);
  const manual=state.proceduralStory?.designer?.manual??false,candidates=storyDesignerCandidates(state);
  button('designer-mode',stories.enabled?{kind:'STORY_DESIGNER_MODE',payload:{manual:!manual}}:null,manual?'Use automatic economic offers':'Enable reviewed story offers');
  part('designer-body').hidden=!manual;
  const causal=state.proceduralStory?.designer?.causal;
  text('causal-status',causal?'Causal follow-ups enabled. Later observed exchanges and read reports may continue a completed act.':'Optional causal follow-ups require separate opt-in.');
  button('causal-enable',manual&&!causal&&!story?{kind:'STORY_CAUSAL_ENABLE',payload:{}}:null,causal?'Causal follow-ups enabled':'Enable causal follow-ups and known reports');
  const actionable=state.proceduralStory?.designer?.actionable;
  text('actionable-status',actionable?(story&&'blocked' in story&&story.blocked?'Social objective blocked: '+explainCreatorReason(story.blocked):'Actionable local social quests enabled. Existing social actions own all effects.'):'Optional; requires NPC social relations and causal follow-ups.');
  button('actionable-enable',manual&&causal&&!actionable&&!story&&state.npcCombat?.social?{kind:'STORY_ACTIONABLE_ENABLE',payload:{}}:null,actionable?'Actionable social quests enabled':'Enable actionable social quests');
  const negotiated=state.proceduralStory?.designer?.negotiated;
  text('negotiated-status',negotiated?'Negotiated stories bind a new pending agreement. Both NPCs can refuse; no extra rewards.':'Optional; requires enabled peer agreements and reviewed story offers.');
  button('negotiated-enable',manual&&!negotiated&&!story&&state.npcCombat?.activity?.market?.agreements?{kind:'STORY_NEGOTIATED_ENABLE',payload:{}}:null,negotiated?'Negotiated stories enabled':'Enable negotiated story arcs');
  options(select('designer-candidate'),candidates.map(row=>({value:row.candidateId,label:row.defaultFraming+' · '+row.template})));
  const chosen=candidates.find(row=>row.candidateId===select('designer-candidate').value),draftKey=renderedStamp+'/'+(chosen?.candidateId??'');
  if(designerKey!==draftKey){designerKey=draftKey;field('designer-framing').value=chosen?.defaultFraming??'';designerResult='';}
  text('designer-evidence',chosen?`${chosen.description} Current local participants: ${chosen.npcIds.map(id=>state.npcCombat?.bindings?.[id]?.name??id).join(', ')}. No effects are editable.`:'No fresh local candidate. Wait, travel, or close the active story; ordinary play remains available.');
  text('designer-status',designerResult||'Draft only; nothing is saved until you publish.');
  button('designer-publish',chosen&&validStoryFraming(field('designer-framing').value)?{kind:'STORY_DESIGNER_PUBLISH',payload:makeDesignerProposal(state,chosen.candidateId,field('designer-framing').value)}:null);
  const suggest=root.querySelector('[data-creator-local="designer-ai"]');if(suggest instanceof HTMLButtonElement)suggest.disabled=current.busy||inFlight||!chosen||!ui.onStoryDesign;
  const focus=/** @type {import('../world/world-director.js').Focus} */(select('director-focus').value);
  if(!directorCache||directorCache.state!==state||directorCache.focus!==focus||directorCache.value.head!==state.eventHeadHash)directorCache={state,focus,value:worldDirectorView(state,{focus})};
  const director=directorCache.value;
  text('director-pacing',`Pacing: ${director.pacing} · ${director.leads.length} optional leads · r${director.revision}`);
  options(select('director-lead'),director.leads.map(row=>({value:row.id,label:row.title})));
  const lead=director.leads.find(row=>row.id===select('director-lead').value);
  text('director-evidence',lead?lead.evidence+(lead.blocked?' · Not currently available: '+explainCreatorReason(lead.blocked):''):'No lead selected.');
  button('director-act',lead?.action??null,lead?.action?'Perform: '+lead.title:'Perform selected action');
  }else{directorCache=null;options(select('director-lead'),[]);text('director-pacing','');text('director-evidence','');text('opportunity-status','');text('opportunity-history','');options(select('authored-event'),[]);text('authored-status','');text('authored-detail','');options(select('trigger-quest'),[]);text('trigger-status','');text('trigger-detail','');text('trigger-expansion-status','');text('preset-status','');text('resolution-detail','');text('agriculture-status','');text('market-status','');text('story-status','');text('story-detail','');text('story-history','');text('designer-evidence','');text('designer-status','');text('causal-status','');text('actionable-status','');text('negotiated-status','');part('designer-body').hidden=true;part('market-local').hidden=true;part('resolution-field').hidden=true;}
  const pc=state.actors.pc_001;
  text('status',`${pc.displayName??'Your character'} · ${view.editCount} creative edits · ${pc.alive?'Ready to play':'Restore / revive is available'}`);
  const query=input('search').value.normalize('NFKC').trim().toLowerCase(),owned=input('owned-only').checked;
  const items=view.items.filter(row=>(!owned||row.quantity>0)&&(!query||`${row.name} ${row.description}`.toLowerCase().includes(query)));
  options(select('item'),items.map(row=>({value:row.itemId,label:`${row.name}${row.custom?' · custom':''} · owned ${row.quantity}`})));
  const item=items.find(row=>row.itemId===select('item').value);
  text('item-description',item?.description??'No items match this search.');
  text('item-current',item?`Owned: ${item.quantity}${item.slot?' · slot: '+item.slot:''}${item.equipped?' · equipped':''}`:'');
  text('item-bonuses',item?.bonuses.length?item.bonuses.map(b=>`${b.value>=0?'+':''}${b.value} ${b.variable}`).join(' · '):'');
  const itemNote=button('item',item?{kind:'CREATOR_ITEM',payload:{itemId:item.itemId,operation:select('item-operation').value,quantity:parseCreatorItemQuantityText(input('item-quantity').value)}}:null);
  button('equip',item?.slot?{kind:'SOURCE_EQUIP',payload:{itemId:item.itemId}}:null);
  button('unequip',item?.equipped&&item.slot?{kind:'SOURCE_UNEQUIP',payload:{slot:item.slot}}:null);
  const editButton=root.querySelector('[data-creator-local="load-item"]');if(editButton instanceof HTMLButtonElement)editButton.hidden=!item?.custom;
  text('item-note',itemNote);
  options(select('currency'),view.currencies.map(row=>({value:row.currency,label:label(row.currency)})));
  text('wallet',view.currencies.map(row=>`${row.amount} ${label(row.currency)}`).join(' · '));
  text('currency-note',button('currency',view.currencies.length?{kind:'CREATOR_CURRENCY',payload:{currency:select('currency').value,operation:select('currency-operation').value,amount:parseCreatorNumericText(input('currency-amount').value)}}:null));
  options(select('resource'),view.resources.map(row=>({value:row.resource,label:label(row.resource)})));
  text('resources',view.resources.map(row=>`${label(row.resource)} ${row.current}/${row.max}`).join(' · '));
  const refill=select('resource-operation').value==='refill';part('resource-amount-label').hidden=refill;
  const resourceNote=button('resource',{kind:'CREATOR_RESOURCE',payload:{resource:select('resource').value,operation:select('resource-operation').value,amount:refill?0:parseCreatorNumericText(input('resource-amount').value)}});
  button('restore',{kind:'CREATOR_RESTORE',payload:{}});
  text('resource-note',resourceNote||'Resource changes stay within the displayed maximum. Restore everything also restores a fallen character.');
  options(select('custom-slot'),[{value:'',label:'No equipment slot'},...CREATOR_ITEM_SLOTS.filter((/** @type {string|null|undefined} */ slot)=>typeof slot==='string'&&slot!=='').map(slot=>({value:/** @type {string} */(slot),label:/** @type {string} */(slot)}))]);
  for(const row of bonusRows){row.type.disabled=current.busy||inFlight;row.remove.disabled=current.busy||inFlight;syncBonus(row);}
  const bonuses=bonusRows.filter(row=>row.type.value).map(row=>({type:row.type.value,variable:row.variable.value,value:parseCreatorNumericText(row.value.value)}));
  const customName=field('custom-name').value.trim();
  const customNote=button('define-item',customName?{kind:'CREATOR_DEFINE_ITEM',payload:{itemId:customName,description:field('custom-description').value,slot:select('custom-slot').value,bonuses,quantity:parseCreatorItemQuantityText(input('custom-quantity').value)}}:null,view.items.some(row=>row.custom&&row.itemId===customName)?'Update custom item':'Create custom item');
  text('custom-note',customNote||(!customName?'Enter a name to create a custom item.':`${view.items.filter(row=>row.custom).length}/${view.customItemLimit} custom item definitions. Saving sets the quantity to the value above.`));
  for(const suffix of ['','-2','-3']){
   const questTargetList=root.querySelector('#jh-quest-targets'+suffix);if(!questTargetList)continue;
   const questKind=select('quest-type'+suffix).value;
   const enabled=!!questKind&&!current.busy&&!inFlight;input('quest-target'+suffix).disabled=!enabled;input('quest-count'+suffix).disabled=!enabled;
   const targets=questKind==='custom_meeting'?Object.keys(state.worldStudio?.npcs??{}):questKind==='custom_technique'?Object.keys(state.worldStudio?.abilities??{}):questKind==='meeting'?AUTHORED_PRESENCE.npcs.map(row=>row[0]):questKind==='training'?QUEST_STUDIO_TRAINABLE_SKILLS:questKind==='gather'||questKind==='craft'||questKind==='consume'?QUEST_STUDIO_PRODUCTION_TARGETS[questKind]:questKind?Object.keys(WORLD_EXPEDITION_LOCATIONS):[];
   const stamp=questKind.startsWith('custom_')?questKind+':'+targets.join(','):questKind;const previous=questTargetList.getAttribute('data-kind');
   if(previous!==stamp){questTargetList.replaceChildren();for(const name of targets){const opt=document.createElement('option');opt.value=name;questTargetList.append(opt);}questTargetList.setAttribute('data-kind',stamp);}
  }
  const quests=questStudioView(state),questId=input('quest-id').value.trim(),questTitle=input('quest-title').value.trim();
  const questTarget=input('quest-target').value.trim();
  const objectives=['','-2','-3'].map(suffix=>({type:select('quest-type'+suffix).value,target:input('quest-target'+suffix).value.trim(),count:parseCreatorNumericText(input('quest-count'+suffix).value)}));
  const gap=!objectives[1].type&&!!objectives[2].type,complete=objectives.filter(o=>o.type).every(o=>o.target);
  const questPayload={questId,title:questTitle,description:field('quest-description').value,objectives:objectives.filter(o=>o.type),rewardStones:parseCreatorNumericText(input('quest-reward').value)};
  const questNote=button('quest-define',questId&&questTitle&&questTarget&&complete&&!gap?{kind:'CREATOR_QUEST_DEFINE',payload:questPayload}:null);
  text('quest-note',questNote||(gap?'Fill objective 2 before objective 3.':!questId||!questTitle||!questTarget||!complete?`Fill the quest ID, title and every selected target · ${quests.length}/${QUEST_STUDIO_LIMIT} saved`:''));
  const questList=part('quest-list');questList.replaceChildren();
  for(const q of quests){
   const box=document.createElement('article'),heading=document.createElement('strong'),description=document.createElement('p'),progress=document.createElement('p');
   box.className='jh-creator-quest-row';heading.textContent=q.title+' · '+q.phase;
   description.textContent=q.description;progress.className='jh-muted';
   progress.textContent=q.objectives.map(o=>`${o.type}: ${o.target} (${o.completed}/${o.count})`).join(' · ')+` · reward ${q.rewardStones} Spirit Stones`;
   box.append(heading,description,progress);
   const kind=q.phase==='DRAFT'?'CREATOR_QUEST_ACCEPT':q.phase==='READY'?'CREATOR_QUEST_CLAIM':null;
   if(kind){const action={kind,payload:{questId:q.id}},key='quest-'+q.id,buttonNode=document.createElement('button');
    buttonNode.type='button';buttonNode.dataset.creatorAction=key;buttonNode.textContent=kind==='CREATOR_QUEST_ACCEPT'?'Start sidequest':'Claim reward';
    const gate=ready(state,action);buttonNode.disabled=current.busy||inFlight||!gate.ok;buttonNode.title=gate.ok?'':explainCreatorReason(gate.code);
    actions.set(key,action);box.append(buttonNode);
   }
   questList.append(box);
  }
  const studio=worldStudioView(state);part('studio-body').hidden=!studio;
  button('studio-enable',studio?null:{kind:'STUDIO_ENABLE',payload:{}});
  if(studio){
   options(select('studio-public'),studio.locals.map(n=>({value:n.name,label:n.name})));
   const pub=studio.locals.find(n=>n.name===select('studio-public').value);
   const describe=(/** @type {import('../creator/world-studio.js').Activity} */ a)=>`work ${a.work} · training ${a.training} · rest ${a.rest} shifts`;
   text('studio-activity',pub?describe(pub.activity)+(pub.observed?` · last observed at tick ${pub.observed.tick}: ${describe(pub.observed.activity)}`:' · not yet observed'):'No scheduled public NPC in this area.');
   const observation=button('studio-observe',pub?{kind:'STUDIO_OBSERVE',payload:{name:pub.name}}:null);
   const nid=field('studio-npc-id').value.trim(),nname=field('studio-npc-name').value.trim();
   const nerr=button('studio-npc-define',nid&&nname?{kind:'CREATOR_DEFINE_NPC',payload:{npcId:nid,name:nname,role:field('studio-npc-role').value.trim(),description:field('studio-npc-desc').value.trim()}}:null);
   text('studio-npc-note',nerr||`${studio.npcs.length}/${STUDIO_LIMIT} definitions. Reuse an ID to update it without moving its anchor.`);
   options(select('studio-npc'),studio.npcs.map(n=>({value:n.definition.npcId,label:n.definition.name+(n.local?' · here':' · away')})));
   const npc=studio.npcs.find(n=>n.definition.npcId===select('studio-npc').value);
   text('studio-npc-status',npc?`${npc.definition.role} · ${npc.locationId}${npc.areaId?' / '+npc.areaId:''} · ${npc.meetings} meetings · ${describe(npc.activity)} · ${npc.definition.description}`:'No custom NPC yet.');
   const meetNote=button('studio-meet',npc?{kind:'STUDIO_MEET',payload:{npcId:npc.definition.npcId}}:null);
   button('studio-power',state.sourcePower?null:{kind:'COMBAT_POWER_ENABLE',payload:{}});
   const aid=field('studio-ability-id').value.trim(),aname=field('studio-ability-name').value.trim();
   const aerr=button('studio-ability-define',aid&&aname?{kind:'CREATOR_DEFINE_ABILITY',payload:{abilityId:aid,name:aname,description:field('studio-ability-desc').value.trim(),effect:select('studio-effect').value,amount:parseCreatorNumericText(input('studio-amount').value),qiCost:parseCreatorNumericText(input('studio-cost').value),cooldown:parseCreatorNumericText(input('studio-cooldown').value)}}:null);
   text('studio-ability-note',aerr||`${studio.abilities.length}/${STUDIO_LIMIT} definitions. Edits do not reset cooldown.`);
   options(select('studio-ability'),studio.abilities.map(a=>({value:a.definition.abilityId,label:a.definition.name})));
   const ability=studio.abilities.find(a=>a.definition.abilityId===select('studio-ability').value);
   text('studio-ability-status',ability?`${ability.definition.effect} ${ability.definition.amount} · costs ${ability.definition.qiCost} Qi · used ${ability.uses} · ready at tick ${ability.readyTick} (now ${state.logicalTick}) · ${ability.definition.description}`:'No custom technique yet.');
   const targeted=studioTargetsEnemy(ability?.definition.effect);part('studio-target-row').hidden=!targeted;
   options(select('studio-target'),studioCombatTargets(state).map(a=>({value:a.id,label:a.displayName+' · HP '+a.hp+'/'+a.maxHp})));
   const targetId=select('studio-target').value;
   const statuses=state.worldStudio?.combat;
   text('studio-combat-status',statuses?Object.entries(statuses).map(([slot,r])=>`${slot}: ${r.amount} · ${r.targetId} · expires tick ${r.expiresAt}`).join(' · '):'Combat techniques require realm combat hierarchy. Only living local combat actors can be targeted.');
   const castNote=button('studio-cast',ability?targeted?targetId?{kind:'STUDIO_CAST_TARGET',payload:{abilityId:ability.definition.abilityId,targetId}}:null:{kind:'STUDIO_CAST',payload:{abilityId:ability.definition.abilityId}}:null);
   text('studio-action-note',[observation,meetNote,castNote].filter(Boolean).join(' · '));
   for(const [key,available] of [['studio-load-npc',!!npc],['studio-load-ability',!!ability]]){const node=root.querySelector(`[data-creator-local="${key}"]`);if(node instanceof HTMLButtonElement)node.disabled=current.busy||inFlight||!available;}
  }
  const nc=npcCombatView(state);part('npc-combat-body').hidden=!nc?.enabled;
  button('npc-combat-power',state.sourcePower?null:{kind:'COMBAT_POWER_ENABLE',payload:{}});
  button('npc-combat-enable',nc?.enabled?null:{kind:'NPC_COMBAT_ENABLE',payload:{}});
  if(nc?.enabled){
   button('npc-tactics-enable',!nc.tactics&&!nc.active?{kind:'NPC_TACTICS_ENABLE',payload:{}}:null);
   const decision=nc.tactics?.lastDecision;
   text('npc-tactics-status',nc.tactics?`Tactics active · ${decision?`${decision.ability??decision.kind} · Qi spent ${decision.qiCost} · damage ${decision.damage} · healing ${decision.healed}`:'No tactical reply yet'}${nc.tactics.guard?' · guard '+nc.tactics.guard.capacity+' HP, next tick only':''} · downtime recovery every 4 ticks.`:'Optional: enable authored NPC tactics and recovery outside combat. Old encounters keep their original replay policy.');
   options(select('npc-combat-candidate'),nc.candidates.filter(n=>!partyMember(state.npcCombat,n.id)).map(n=>({value:n.id,label:`${n.name} · ${n.realmId} · HP ${n.hp}/${n.maxHp}`})));
   const target=select('npc-combat-candidate').value,active=nc.active,foe=active?state.actors[active.npcId]:null;
   const errs=[button('npc-combat-begin',target&&!active?{kind:'NPC_COMBAT_BEGIN',payload:{npcId:target,stakes:select('npc-combat-stakes').value}}:null)];
   const group=activeGroup(state.npcCombat),lastGroup=nc.party?.encounter;
   part('npc-group-body').hidden=!nc.party;
   errs.push(button('npc-group-enable',nc.tactics&&!nc.party&&!active?{kind:'NPC_GROUP_ENABLE',payload:{}}:null));
   if(nc.party){
    const candidates=nc.candidates.map(n=>({value:n.id,label:n.name+' · HP '+n.hp})),none={value:'none',label:'None'};
     options(select('npc-group-second'),[none,...candidates.filter(n=>n.value!==target&&!partyMember(state.npcCombat,n.value))]);options(select('npc-group-third'),[none,...candidates.filter(n=>n.value!==target&&!partyMember(state.npcCombat,n.value))]);options(select('npc-group-ally'),[none,...candidates.filter(n=>n.value.startsWith('encnpc_c_')&&(!nc.roster||partyMember(state.npcCombat,n.value)))]);
     const second=select('npc-group-second').value,third=select('npc-group-third').value,ally=select('npc-group-ally').value;
     const validGroupSize=second!=='none'||(third==='none'&&ally!=='none');
     errs.push(button('npc-group-begin',!active&&target&&second&&third&&ally&&validGroupSize?{kind:'NPC_GROUP_BEGIN',payload:{npcId:target,secondId:second,thirdId:third,companionId:ally}}:null));
    options(select('npc-group-focus'),group?pendingEnemies(group).map(id=>({value:id,label:state.actors[id].displayName+' · HP '+state.actors[id].hp})):[]);
    const focus=select('npc-group-focus').value;errs.push(button('npc-group-focus',group&&focus&&focus!==active?.npcId?{kind:'NPC_GROUP_FOCUS',payload:{targetId:focus}}:null));
    text('npc-group-status',lastGroup?`Group ${lastGroup.status} · round ${lastGroup.rounds} · ${lastGroup.enemyIds.map(id=>state.actors[id].displayName+' '+(lastGroup.outcomes[id]?.outcome??('HP '+state.actors[id].hp+'/'+state.actors[id].maxHp))).join('; ')}${lastGroup.companionId?' · companion '+state.actors[lastGroup.companionId].displayName+' HP '+state.actors[lastGroup.companionId].hp:''}`:'No group encounter yet.');
    text('npc-group-round',lastGroup?.lastRound?lastGroup.lastRound.actions.map(a=>`${state.actors[a.attackerId].displayName}: ${a.ability??a.kind} → ${state.actors[a.targetId].displayName}, ${a.damage} damage${a.healed?' / healed '+a.healed:''}`).join('; '):'');
   }
   part('npc-roster-body').hidden=!nc.roster;
   errs.push(button('npc-roster-enable',nc.party&&!nc.roster&&!active?{kind:'NPC_PARTY_ENABLE',payload:{}}:null));
   if(nc.roster){
    const members=Object.keys(nc.roster.members).sort(),pc=state.actors.pc_001;
    options(select('npc-roster-recruit'),nc.candidates.filter(n=>!partyMember(state.npcCombat,n.id)&&partyCandidate(state,n.id)).map(n=>({value:n.id,label:n.name})));
    options(select('npc-roster-member'),members.map(id=>({value:id,label:state.actors[id].displayName})));
    const recruit=select('npc-roster-recruit').value,member=select('npc-roster-member').value;
    errs.push(button('npc-roster-recruit',!active&&recruit&&members.length<PARTY_LIMIT?{kind:'NPC_PARTY_RECRUIT',payload:{npcId:recruit}}:null),button('npc-roster-dismiss',!active&&member?{kind:'NPC_PARTY_DISMISS',payload:{npcId:member}}:null));
    text('npc-roster-status',`${members.length}/${PARTY_LIMIT} members · `+members.map(id=>{const a=state.actors[id];return `${a.displayName}: ${a.alive?'HP '+a.hp+'/'+a.maxHp:'dead'} · ${a.locationId===pc.locationId&&a.areaId===pc.areaId?'here':a.locationId+' / '+(a.areaId??'whole location')}`;}).join('; '));
    options(select('npc-profile-id'),Object.values(state.worldStudio?.npcs??{}).filter(n=>!Object.hasOwn(state.npcCombat?.bindings??{},'encnpc_c_'+n.definition.npcId)).map(n=>({value:'encnpc_c_'+n.definition.npcId,label:n.definition.name})));
    options(select('npc-profile-realm'),REALMS.map(r=>({value:r,label:r})));
    const moves=[{value:'none',label:'None'},...Object.keys(NPC_TACTIC_PROFILES).sort().map(n=>({value:n,label:n+' · Qi '+NPC_TACTIC_PROFILES[n][1]}))];
    for(const slot of ['npc-profile-1','npc-profile-2','npc-profile-3'])options(select(slot),moves);
    const id=select('npc-profile-id').value,realm=select('npc-profile-realm').value,abilities=['npc-profile-1','npc-profile-2','npc-profile-3'].map(slot=>select(slot).value).filter(v=>v&&v!=='none'),profile=nc.roster.profiles[id];
    text('npc-profile-status',profile?`Saved: ${profile.realmId} · ${profile.abilities.join(', ')||'physical only'}`:'No custom combat profile saved.');
    errs.push(button('npc-profile-save',!active&&id&&realm?{kind:'CREATOR_NPC_PROFILE',payload:{npcId:id,realmId:realm,abilities}}:null));
   }
   part('npc-training-body').hidden=!nc.cultivation;
   errs.push(button('npc-training-enable',nc.roster&&!nc.cultivation&&!active?{kind:'NPC_TRAINING_ENABLE',payload:{}}:null));
   if(nc.cultivation){const records=nc.cultivation.records,members=Object.keys(nc.roster?.members??{}),pc=state.actors.pc_001;
    options(select('npc-training-start'),members.filter(id=>{const t=records[id],a=state.actors[id];return a.alive&&a.locationId===pc.locationId&&a.areaId===pc.areaId&&(t?!t.active&&!trainingComplete(t):!!state.npcCombat&&state.npcCombat.bindings[id].level<=26);}).map(id=>({value:id,label:state.actors[id].displayName})));
    options(select('npc-training-pause'),Object.keys(records).filter(id=>records[id].active&&!trainingComplete(records[id])).sort().map(id=>({value:id,label:state.actors[id].displayName})));
    const trainee=select('npc-training-start').value,paused=select('npc-training-pause').value;
    errs.push(button('npc-training-start',!active&&trainee?{kind:'NPC_TRAINING_START',payload:{npcId:trainee}}:null),button('npc-training-pause',!active&&paused?{kind:'NPC_TRAINING_PAUSE',payload:{npcId:paused}}:null));
    text('npc-training-status',Object.entries(records).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([id,t])=>`${state.actors[id].displayName}: ${state.actors[id].realmId} level ${t.level}/${trainingCap(t.baseLevel,t.level>=26)} · ${t.progress}% · ${trainingComplete(t)?'cap reached':!state.actors[id].alive?'dead':t.active?(npcGoalDecision(state,id)==='legacy'?'training':npcGoalDecision(state,id)==='train'?'training':'goal suspended'):'paused'} · ${t.sessions} sessions (${t.credit}/8 ticks toward next), ${t.failures} failed breakthrough(s) · ${npcLoadout(state.npcCombat,id).join(', ')||'physical only'}`).join('; ')||'No NPC enrolled yet.');
   }
   part('npc-resource-body').hidden=!nc.resources;
   errs.push(button('npc-resource-enable',nc.cultivation&&!nc.resources&&!active?{kind:'NPC_RESOURCES_ENABLE',payload:{}}:null));
   if(nc.resources){const x=nc.resources;
    options(select('npc-resource-id'),Object.keys(nc.roster?.members??{}).filter(id=>localResourceMember(state,id)).map(id=>({value:id,label:state.actors[id].displayName})));
    const id=select('npc-resource-id').value;options(select('npc-resource-item'),NPC_RESOURCE_ITEMS.map(value=>({value,label:value+' · player '+(state.sourceSystems?.inventory[value]??0)+' / NPC '+npcResourceCount(x,id,value)})));
    const itemId=select('npc-resource-item').value,quantity=Number(field('npc-resource-quantity').value),last=x.foundation[id];
    text('npc-resource-status',id?`${verifiedBeastBond(state,id)?`Beast Healing Pills in player inventory: ${state.sourceSystems?.inventory[BEAST_HEALING_PILL]??0}. `:''}Player holds ${state.sourceSystems?.inventory[itemId]??0}; NPC holds ${npcResourceCount(x,id,itemId)}. Foundation pills: ${npcResourceCount(x,id,FOUNDATION_PILL)}. ${last?'Last attempt: '+(last.success?'success':'failure')+' (d20 '+last.roll.face+', tick '+last.tick+')':''}`:'No eligible local party member.');
    errs.push(button('npc-resource-give',!active&&id&&itemId?{kind:'NPC_RESOURCE_GIVE',payload:{npcId:id,itemId,quantity}}:null),button('npc-resource-return',!active&&id&&itemId?{kind:'NPC_RESOURCE_RETURN',payload:{npcId:id,itemId,quantity}}:null),button('npc-resource-use',!active&&id&&itemId?{kind:'NPC_RESOURCE_USE',payload:{npcId:id,itemId}}:null),button('npc-foundation-attempt',!active&&id?{kind:'NPC_FOUNDATION_ATTEMPT',payload:{npcId:id}}:null),button('npc-beast-heal',id&&beastHealingReady(state,id)?{kind:'NPC_BEAST_HEAL',payload:{npcId:id}}:null));
    text('npc-resource-ledger',Object.entries(x.holdings).sort(([a],[b])=>a.localeCompare(b)).map(([id,rows])=>state.actors[id].displayName+': '+Object.entries(rows).map(([item,r])=>`${item} ${npcResourceCount(x,id,item)} held, ${r.consumed} consumed, ${r.returned} returned`).join(', ')).join('; ')||'No resources transferred.');
   }
   part('npc-activity-body').hidden=!nc.activity;
   errs.push(button('npc-activity-enable',nc.resources&&!nc.activity&&!active?{kind:'NPC_ACTIVITY_ENABLE',payload:{}}:null));
   if(nc.activity){const x=nc.activity,T=NPC_ACTIVITY_TERMS;
    errs.push(button('npc-market-enable',!x.market&&!active?{kind:'NPC_MARKET_ENABLE',payload:{}}:null));
    const m=x.market,local=state.actors.pc_001,latest=m?.receipts.filter(r=>r.locationId===local.locationId&&r.areaId===(local.areaId??null)).slice(-1)[0];
    text('npc-market-status',m?`${m.receipts.length}/512 exchanges · one possible trade per 16 ticks; enrolled workers buy owned surplus pills with earned stones. ${latest?'Last local trade: '+state.actors[latest.buyer].displayName+' bought '+latest.itemId+' from '+state.actors[latest.seller].displayName+' at tick '+latest.tick:'No local trade yet.'}`:'Optional: enrolled NPCs can exchange surplus recovery pills without player inventory or wallet involvement.');
    const agreements=peerAgreementsView(state),pending=agreements.active;
    part('peer-agreement-body').hidden=!agreements.enabled;
    errs.push(button('peer-agreement-enable',m&&!agreements.enabled&&!active?{kind:'NPC_AGREEMENTS_ENABLE',payload:{}}:null));
    errs.push(button('peer-agreement-archive',agreements.enabled&&!agreements.archive&&!pending&&!active?{kind:'NPC_AGREEMENTS_ARCHIVE_ENABLE',payload:{}}:null));
    const participants=agreements.participants.map(r=>({value:r.id,label:r.name}));
    options(select('peer-agreement-buyer'),participants);const buyer=select('peer-agreement-buyer').value;
    options(select('peer-agreement-seller'),participants.filter(r=>r.value!==buyer));const seller=select('peer-agreement-seller').value;
    options(select('peer-agreement-item'),Object.entries(SOURCE_SHOP).map(([value,v])=>({value,label:value+' · '+v.price+' stones'})));const item=select('peer-agreement-item').value;
    text('peer-agreement-status',!agreements.enabled?'Optional, separate from autonomous exchange. Both parties decide using owned resources and demand.':`${agreements.archive?`Rolling archive: ${agreements.archive.retained} recent, ${agreements.archive.archived} archived (${agreements.archive.completed} paid). Old individual receipts remain in replay history. `:`${agreements.remaining} proposal slots remaining. `}${pending?'Pending: '+state.actors[pending.buyer].displayName+' / '+state.actors[pending.seller].displayName+' · '+pending.itemId+' · resolve or cancel. ':''}${agreements.history.map(r=>r.id+' '+r.status+' ('+r.closed?.reason+')').join(' | ')}`);
    errs.push(button('peer-agreement-offer',!active&&!pending&&buyer&&seller&&item&&(agreements.remaining===null||agreements.remaining>0)?{kind:'NPC_AGREEMENT_OFFER',payload:{buyer,seller,itemId:item}}:null),button('peer-agreement-resolve',!active&&pending?{kind:'NPC_AGREEMENT_RESOLVE',payload:{agreementId:pending.id}}:null),button('peer-agreement-cancel',!active&&pending?{kind:'NPC_AGREEMENT_CANCEL',payload:{agreementId:pending.id}}:null));
    options(select('npc-activity-start'),Object.keys(nc.roster?.members??{}).filter(id=>localResourceMember(state,id)&&atNpcPlot(state.actors[id])&&state.actors[id].maxQi>=T.cost&&!x.records[id]?.active&&(x.records[id]?.harvested??0)<T.lifetime).map(id=>({value:id,label:state.actors[id].displayName})));
    options(select('npc-activity-pause'),Object.keys(x.records).filter(id=>x.records[id].active).sort().map(id=>({value:id,label:state.actors[id].displayName})));
    const start=select('npc-activity-start').value,pause=select('npc-activity-pause').value;
    errs.push(button('npc-activity-start',!active&&start?{kind:'NPC_ACTIVITY_START',payload:{npcId:start}}:null),button('npc-activity-pause',!active&&pause?{kind:'NPC_ACTIVITY_PAUSE',payload:{npcId:pause}}:null));
    options(select('npc-trade-id'),Object.keys(x.records).filter(id=>localResourceMember(state,id)).sort().map(id=>({value:id,label:state.actors[id].displayName})));
    options(select('npc-trade-pill'),Object.entries(SOURCE_SHOP).map(([value,v])=>({value,label:value+' · '+v.price+' stones'})));
    const trader=select('npc-trade-id').value,pill=select('npc-trade-pill').value,q=Number(field('npc-trade-quantity').value),r=x.records[trader];
    text('npc-trade-status',r?`NPC: ${npcActivityBalance(r,x.market,trader)} Spirit Stones · ${r.herbsSold} earned herbs sold · player ${state.wallets.pc_001.spirit_stones??0} stones`:'No local livelihood trader.');
    errs.push(button('npc-trade-buy',!active&&trader?{kind:'NPC_ACTIVITY_TRADE',payload:{npcId:trader,direction:'buy_herb',itemId:T.item,quantity:q}}:null),button('npc-trade-sell',!active&&trader&&pill?{kind:'NPC_ACTIVITY_TRADE',payload:{npcId:trader,direction:'sell_pill',itemId:pill,quantity:q}}:null));
    const epoch=Math.floor(state.logicalTick/T.epochTicks),used=x.pool?.epoch===epoch?x.pool.used:0;
    text('npc-activity-status',`Current NPC plot epoch: ${T.quota-used}/${T.quota} available. `+(Object.entries(x.records).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([id,r])=>`${state.actors[id].displayName}: ${!r.active?'paused':!state.actors[id].alive?'dead':!['legacy','gather'].includes(npcGoalDecision(state,id))?'goal suspended':!atNpcPlot(state.actors[id])?'away from plot':r.harvested>=T.lifetime?'lifetime cap':npcResourceCount(nc.resources??undefined,id,T.item)>=T.target?'stocked / resting':'gathering'} · ${r.harvested} earned · ${r.credit}/${T.ticks} eligible ticks · ${npcResourceCount(nc.resources??undefined,id,T.item)} held`).join('; ')||'No NPC assigned.'));
   }
   part('npc-goals-body').hidden=!nc.goals;
   errs.push(button('npc-goals-enable',nc.activity&&!nc.goals&&!active?{kind:'NPC_GOALS_ENABLE',payload:{}}:null));
   if(nc.goals){
    errs.push(button('npc-intelligence-enable',!active&&!nc.goals.intelligence?{kind:'NPC_SOCIAL_INTELLIGENCE_ENABLE',payload:{}}:null));
    const intelligence=nc.goals.intelligence;
    errs.push(button('npc-awareness-enable',!active&&intelligence&&!intelligence.awareness?{kind:'NPC_AWARENESS_ENABLE',payload:{}}:null));
    text('npc-awareness-status',intelligence?.awareness?`Enabled: local hostile risk, direct conflict and evidenced peer competition. ${intelligence.awareness.contentions.length>=512?'Contention archive full. ':''}${[...localNpcContentions(state).map(r=>`${r.workerName} missed quota after ${r.holderName} harvested (tick ${r.tick})`),...localNpcCooperation(state).map(r=>`${r.firstName} / ${r.secondName}: witnessed two-way trade`)].join('; ')}`:'Optional: personality-based local risk and evidence-based trade preference. Manual goals remain available.');
    text('npc-intelligence-status',intelligence?`Enabled: auto goals succeed on verified completion (archive ${intelligence.completions.length>=512?'full':'available'}). Manual goals unchanged. `+[...localNpcGoalCompletions(state).slice(0,4).map(r=>`${r.name}: achieved ${r.mode} ${r.target} (recognized tick ${r.completedTick})`),...localPeerEvidence(state).map(r=>`${r.firstName} / ${r.secondName}: ${r.exchanges} witnessed exchanges`)].join('; '):'Optional: completed auto goals select a successor; local witnessed trade evidence only.');
    options(select('npc-goal-id'),Object.keys(nc.roster?.members??{}).filter(id=>localResourceMember(state,id)).map(id=>({value:id,label:state.actors[id].displayName})));
    const id=select('npc-goal-id').value,mode=select('npc-goal-mode').value,target=mode==='rest'||mode==='legacy'||mode.startsWith('auto-')?0:integer(input('npc-goal-target'));
    input('npc-goal-target').disabled=mode==='rest'||mode==='legacy'||mode.startsWith('auto-')||current.busy||inFlight;
    errs.push(button('npc-goal-set',!active&&id?{kind:'NPC_GOAL_SET',payload:{npcId:id,mode,target}}:null));
    text('npc-goal-status',localNpcGoals(state).map(r=>`${r.name}: ${r.mode} ${r.target}${r.personality?' · auto '+r.personality:''} · level ${r.level}, herbs ${r.stock} · ${r.complete?'target met':r.reason}${r.blockers.length?' · '+r.blockers.join(', '):''} · set at revision ${r.revision}`).join('; ')||'No local NPC goals yet.');
   }
   const story=npcStoryView(state);part('npc-story-body').hidden=!story;
   errs.push(button('npc-story-enable',nc.goals&&!story&&!active?{kind:'NPC_STORY_ENABLE',payload:{}}:null));
   if(story){
    options(select('npc-story-follow'),story.opportunities.map(r=>({value:r.id,label:r.name+' · '+r.kind+(r.mode?' '+r.mode+' '+r.target:'')})));
    options(select('npc-story-abandon'),story.threads.filter(r=>r.status==='open').map(r=>({value:r.id,label:r.name+' · '+r.kind})));
    const follow=select('npc-story-follow').value,abandon=select('npc-story-abandon').value;
    errs.push(button('npc-story-follow',!active&&follow?{kind:'NPC_STORY_FOLLOW',payload:{threadId:follow}}:null),button('npc-story-abandon',!active&&abandon?{kind:'NPC_STORY_ABANDON',payload:{threadId:abandon}}:null));
    text('npc-story-status',story.threads.map(r=>`${r.name}: ${r.kind}${r.mode?' '+r.mode+' '+r.target:''} · ${r.status} · source r${r.sourceRevision}${r.closedRevision!==null?' · closed r'+r.closedRevision:''}`).join('; ')||'No tracked threads.');
   }
   const arcs=npcArcView(state);part('npc-arc-body').hidden=!arcs;
   errs.push(button('npc-arc-enable',story&&!arcs&&!active?{kind:'NPC_ARC_ENABLE',payload:{}}:null));
   if(arcs){
    const eligible=arcs.eligible.map(t=>({value:t.id,label:t.name+' · '+t.kind}));
    options(select('npc-arc-first'),eligible);const first=select('npc-arc-first').value;
    options(select('npc-arc-second'),eligible.filter(t=>t.value!==first));const second=select('npc-arc-second').value;
    options(select('npc-arc-attach-id'),arcs.attachable.map(a=>({value:a.id,label:a.id+' · '+a.members.length+' threads'})));
    options(select('npc-arc-attach-thread'),eligible);options(select('npc-arc-abandon'),arcs.arcs.filter(a=>a.status==='open').map(a=>({value:a.id,label:a.id+' · '+a.members.length+' threads'})));
    const attach=select('npc-arc-attach-id').value,threadId=select('npc-arc-attach-thread').value,abandonArc=select('npc-arc-abandon').value;
    errs.push(button('npc-arc-create',!active&&arcs.canCreate&&first&&second?{kind:'NPC_ARC_CREATE',payload:{firstThreadId:first,secondThreadId:second}}:null),button('npc-arc-attach',!active&&attach&&threadId?{kind:'NPC_ARC_ATTACH',payload:{arcId:attach,threadId}}:null),button('npc-arc-abandon',!active&&abandonArc?{kind:'NPC_ARC_ABANDON',payload:{arcId:abandonArc}}:null));
    text('npc-arc-status',arcs.arcs.map(a=>`${a.id}: ${a.status} · ${a.members.map(m=>m.name+' '+m.kind+' '+m.status).join(', ')}${a.closedRevision!==null?' · closed r'+a.closedRevision:''}`).join('; ')||'No tracked arcs.');
   }
   text('npc-combat-status',foe&&active?`${active.stakes} · ${foe.displayName} HP ${foe.hp}/${foe.maxHp} · your HP ${state.actors.pc_001.hp}/${state.actors.pc_001.maxHp} · Qi ${foe.qi}/${foe.maxQi} · rounds ${active.rounds}${nc.lastReply?' · last reply '+nc.lastReply.damage+' damage':''}`:'No active NPC encounter.');
   errs.push(button('npc-combat-strike',active?{kind:'NPC_COMBAT_STRIKE',payload:{targetId:active.npcId}}:null),button('npc-combat-wait',active?{kind:'WAIT',payload:{ticks:1}}:null),button('npc-combat-yield',active?{kind:'NPC_COMBAT_YIELD',payload:{}}:null),button('npc-combat-retreat',active?{kind:'NPC_COMBAT_RETREAT',payload:{}}:null));
   const memory=nc.lastOutcome&&nc.tactics?.memory[nc.lastOutcome.npcId];
   text('npc-combat-outcome',nc.lastOutcome?`Last outcome: ${state.npcCombat?.bindings[nc.lastOutcome.npcId].name} · ${nc.lastOutcome.outcome}${nc.lastOutcome.rewardCreated?' · orb created':''}${memory?` · memory: ${memory.duels} duel(s), ${memory.hostile} hostile encounter(s)` : ''}${Object.keys(nc.factionLosses).length?' · recorded first hostile kills by faction: '+Object.entries(nc.factionLosses).map(([f,n])=>f+' '+n).join(', '):''}`:'No settled encounter.');
   const pending=nc.rewards.filter(r=>r.claimedRevision===null&&r.locationId===state.actors.pc_001.locationId&&r.areaId===(state.actors.pc_001.areaId??null));
   options(select('npc-combat-orb'),pending.map(r=>({value:r.id,label:r.name+' · grade '+r.rarity})));const orb=pending.find(r=>r.id===select('npc-combat-orb').value);
   text('npc-combat-loot',orb?`${orb.stones} Spirit Stones · ${orb.materialQuantity} ${orb.materialId} · ${orb.itemId??'no available unique item'} · XP recorded ${orb.xp}`:'No local unclaimed orb.');errs.push(button('npc-combat-claim',orb?{kind:'NPC_LOOT_CLAIM',payload:{npcId:orb.id}}:null));
   const social=npcSocialView(state);part('npc-social-body').hidden=!social;
   errs.push(button('npc-social-enable',nc.tactics&&!social&&!active?{kind:'NPC_SOCIAL_ENABLE',payload:{}}:null));
   if(social){
    const witnesses=state.npcCombat?.social?.witnesses;errs.push(button('npc-witnesses-enable',!witnesses&&!active?{kind:'NPC_WITNESSES_ENABLE',payload:{}}:null));text('npc-witnesses-status',witnesses?'Local eyewitness reports enabled; a living available same-faction bystander must be present at the kill. No retroactive news.':'Optional: witnessed first hostile kills can create local reports without player disclosure.');
    options(select('npc-social-target'),social.relations.map(n=>({value:n.id,label:n.name+' · grievances '+n.grievance})));const relation=social.relations.find(n=>n.id===select('npc-social-target').value);
    text('npc-social-relation',relation?`${relation.duels} duel(s), ${relation.hostile} hostile encounter(s), ${relation.forgiven} reconciled · next reconciliation tick ${relation.readyAt}.`:'No local encounter memory.');
    errs.push(button('npc-social-reconcile',relation&&!active?{kind:'NPC_RECONCILE',payload:{npcId:relation.id}}:null));
    options(select('npc-social-victim'),social.reportable.map(n=>({value:n.id,label:n.name+' · '+n.faction})));const victim=social.reportable.find(n=>n.id===select('npc-social-victim').value);
    options(select('npc-social-witness'),social.witnesses.filter(n=>n.id!==victim?.id&&n.faction===victim?.faction).map(n=>({value:n.id,label:n.name})));const witness=select('npc-social-witness').value;
    errs.push(button('npc-social-report',victim&&witness&&!active?{kind:'NPC_CONFLICT_REPORT',payload:{npcId:victim.id,witnessId:witness}}:null));
    options(select('npc-social-report'),social.reports.map(n=>({value:n.id,label:n.name+' · '+n.status})));const report=social.reports.find(n=>n.id===select('npc-social-report').value);
    text('npc-social-report-status',report?`${report.status}${report.witnessed?" · eyewitness":" · player report"} · ${report.witness} · ${report.locationId} · local relay tick ${report.publicAt} · mediation from tick ${report.publicAt+16}.`:'No reported faction conflicts.');
    errs.push(button('npc-social-mediate',report&&!active&&report.mediatedAt===null?{kind:'NPC_CONFLICT_MEDIATE',payload:{npcId:report.id}}:null));
    text('npc-social-local',social.local.length?'Local pressure: '+social.local.slice(0,8).map(n=>`${n.name}: ${n.grievance} direct, ${n.knownConflicts} reported`).join('; '):'No local conflict pressure.');
   }
   options(select('npc-combat-edit-id'),nc.bindings.filter(n=>n.id!==FRONTIER_ENEMY_ID).map(n=>({value:n.id,label:n.name})));const edit=nc.bindings.find(n=>n.id===select('npc-combat-edit-id').value);
   text('npc-combat-edit-status',edit?`HP ${edit.hp}/${edit.maxHp} · Qi ${edit.qi}/${edit.maxQi} · ${edit.edits} explicit vital edits`:'No bound NPC yet.');errs.push(button('npc-combat-edit',edit?{kind:'CREATOR_NPC_VITALS',payload:{npcId:edit.id,hp:parseCreatorNumericText(input('npc-combat-edit-hp').value),qi:parseCreatorNumericText(input('npc-combat-edit-qi').value)}}:null));text('npc-combat-note',errs.filter(Boolean).join(' · '));
  }
  const addButton=root.querySelector('[data-creator-local="add-bonus"]');if(addButton instanceof HTMLButtonElement)addButton.disabled=current.busy||inFlight||bonusRows.length>=32;
  if(modeSynced!==view.agentMode){select('agent-mode').value=view.agentMode;modeSynced=view.agentMode;}
  button('config',select('agent-mode').value!==view.agentMode?{kind:'CREATOR_CONFIG',payload:{agentMode:select('agent-mode').value}}:null);
  const request=field('agent-request').value.trim(),requestLimit=request.startsWith('{')||request.startsWith('```')?16384:600,requestOversize=request.length>requestLimit;
  const guidance=view.agentMode==='off'?'Agent editing is off. Player tools above remain available. Choose Review or Apply requested edits, then save the preference.':view.agentMode==='review'?'The agent prepares an edit for the action-review panel. You can inspect it before applying.':'One click on Apply creator request lets the agent prepare and apply the requested edit. Ordinary gameplay keeps its normal review.';
  text('agent-note',guidance+(requestOversize?` Keep this ${requestLimit===600?'written request':'JSON request'} within ${requestLimit.toLocaleString('en-US')} characters.`:''));
  const agentButton=root.querySelector('[data-creator-local="agent-request"]');
  if(agentButton instanceof HTMLButtonElement){agentButton.textContent=view.agentMode==='auto'?'Apply creator request':'Review creator request';agentButton.disabled=current.busy||inFlight||view.agentMode==='off'||!ui.onAgentRequest||!request||requestOversize;agentButton.title=view.agentMode==='off'?'Save an agent editing preference first.':!ui.onAgentRequest?'Agent requests are unavailable in this host.':requestOversize?`Use at most ${requestLimit.toLocaleString('en-US')} characters.`:'';}
 }
 /** @param {Event} event */
 const onClick=event=>{
  const node=delegatedButton(event,'button[data-creator-action],button[data-creator-local],button[data-creator-example]');if(!node||disposed||!root.isConnected||inFlight)return;
  const latest=ui.getStatus();if(latest.busy||stamp(latest)!==renderedStamp){current=latest;render();return;}
  current=latest;const view=latest.state?viewFor(latest.state):null;if(!view?.available)return;
  const example=node.dataset.creatorExample;
  if(example){
   const examples={items:'tambah item Healing Qi Pill x10',money:'tambah 1000 Spirit Stones',restore:'pulihkan karakter',custom:JSON.stringify({version:4,action:{kind:'CREATOR_DEFINE_ITEM',payload:{itemId:'Lucky Wanderer Sword',description:'A lucky sword made for this adventure.',slot:'weapon',bonuses:[{type:'skill',variable:'Sword Art',value:10}],quantity:1}}},null,2)};
   if(Object.hasOwn(examples,example)){field('agent-request').value=examples[/** @type {keyof typeof examples} */(example)];field('agent-request').focus();render();}return;
  }
  const local=node.dataset.creatorLocal;
  if(local==='add-bonus'){addBonus();render();return;}
  if(local==='remove-bonus'){const index=bonusRows.findIndex(row=>row.remove===node);if(index>=0){bonusRows[index].root.remove();bonusRows.splice(index,1);render();}return;}
  if(local==='new-item'){resetCustom();render();field('custom-name').focus();return;}
  if(local==='load-item'){
   const item=view.items.find(row=>row.itemId===select('item').value&&row.custom);if(!item)return;
   resetCustom();field('custom-name').value=item.itemId;field('custom-description').value=item.description;select('custom-slot').value=item.slot;input('custom-quantity').value=String(item.quantity);
   for(const row of bonusRows)row.root.remove();bonusRows.length=0;for(const bonus of item.bonuses)addBonus(bonus);if(!bonusRows.length)addBonus();
   const panel=part('custom-panel');if(panel instanceof HTMLDetailsElement)panel.open=true;render();field('custom-name').focus();return;
  }
  if(local==='studio-load-npc'||local==='studio-load-ability'){
   const v=worldStudioView(latest.state);if(!v)return;
   if(local==='studio-load-npc'){const n=v.npcs.find(n=>n.definition.npcId===select('studio-npc').value);if(n){field('studio-npc-id').value=n.definition.npcId;field('studio-npc-name').value=n.definition.name;field('studio-npc-role').value=n.definition.role;field('studio-npc-desc').value=n.definition.description;}}
   else{const a=v.abilities.find(a=>a.definition.abilityId===select('studio-ability').value);if(a){const d=a.definition;field('studio-ability-id').value=d.abilityId;field('studio-ability-name').value=d.name;field('studio-ability-desc').value=d.description;select('studio-effect').value=d.effect;input('studio-amount').value=String(d.amount);input('studio-cost').value=String(d.qiCost);input('studio-cooldown').value=String(d.cooldown);}}
   render();return;
  }
  if(local==='copy-request'){
   const request=field('agent-request'),requestScope=scopeOf(latest);request.focus();request.select();
   void (async()=>{try{if(!navigator.clipboard?.writeText)throw Error('COPY_UNAVAILABLE');await navigator.clipboard.writeText(request.value);if(!disposed&&scopeOf(ui.getStatus())===requestScope)agentResult='Request copied.';}catch{if(!disposed&&scopeOf(ui.getStatus())===requestScope)agentResult='Request selected. Use your device’s Copy command.';}if(!disposed){current=ui.getStatus();render();}})();return;
  }
  if(local==='designer-ai'){
   if(!ui.onStoryDesign||!latest.state||!storyDesignerCandidates(latest.state).length)return;
   const bound=stamp(latest);inFlight=true;designerResult='Requesting a proposal only…';render();
   void (async()=>{try{const result=await ui.onStoryDesign?.(),after=ui.getStatus();if(disposed||stamp(after)!==bound||!after.state)return;
    if(result?.proposal){validateDesignerProposal(after.state,result.proposal);select('designer-candidate').value=result.proposal.candidateId;designerKey=bound+'/'+result.proposal.candidateId;field('designer-framing').value=result.proposal.framing;designerResult=result.fallback?'Provider output unavailable or invalid; deterministic draft ready for review.':'AI draft ready. Edit it or publish explicitly.';}
    else designerResult='No proposal suggested. Manual selection is still available.';
   }catch(e){if(!disposed&&stamp(ui.getStatus())===bound)designerResult='Proposal discarded: '+explainCreatorReason(e instanceof Error?e.message:String(e));}
   finally{inFlight=false;if(!disposed){current=ui.getStatus();render();}}})();return;
  }
  const action=actions.get(node.dataset.creatorAction??''),agentRequest=local==='agent-request'?field('agent-request').value.trim():'';
  if(agentRequest){if(!ui.onAgentRequest||view.agentMode==='off')return;}else if(!action||!latest.state||!ready(latest.state,action).ok)return;
  const actionScope=scopeOf(latest),mode=view.agentMode;inFlight=true;error='';feedback='';agentResult='';render();
  void (async()=>{
   try{
    if(agentRequest){const outcome=await ui.onAgentRequest?.(agentRequest);if(outcome&&typeof outcome==='object'&&'ok' in outcome&&outcome.ok===false)throw Error('code' in outcome&&typeof outcome.code==='string'?outcome.code:'CREATOR_REQUEST_FAILED');const after=ui.getStatus();if(scopeOf(after)===actionScope)agentResult=mode==='auto'?(after.state&&latest.state&&after.state.revision>latest.state.revision?'Creator edit saved. The current values are shown above.':'Request finished. Check the agent result for details.'):'Creator request sent to the action-review panel.';}
    else if(action){await ui.onAction(action.kind,structuredClone(action.payload));const after=ui.getStatus();if(scopeOf(after)===actionScope)feedback=after.state&&latest.state&&after.state.revision>latest.state.revision?(action.kind==='CREATOR_CONFIG'?'Agent preference saved.':node.dataset.creatorAction==='director-act'?'Action saved in this campaign.':'Edit saved in this campaign.'):'No edit was saved. Check the action result for details.';}
   }catch(e){if(scopeOf(ui.getStatus())===actionScope)error=explainCreatorReason(e instanceof Error?e.message:String(e));}
   finally{inFlight=false;if(!disposed){current=ui.getStatus();render();}}
  })();
 };
 const onChange=()=>{current=ui.getStatus();render();};
 part('director-panel').addEventListener('toggle',onChange);
 root.addEventListener('click',onClick);root.addEventListener('input',onChange);root.addEventListener('change',onChange);render();
 return {refresh(/** @type {CreatorStatus=} */ next){current=next??ui.getStatus();render();},dispose(){disposed=true;part('director-panel').removeEventListener('toggle',onChange);directorCache=null;actions.clear();previewCache.clear();projectedState=null;projectedView=null;checkedState=null;root.removeEventListener('click',onClick);root.removeEventListener('input',onChange);root.removeEventListener('change',onChange);}};
}
