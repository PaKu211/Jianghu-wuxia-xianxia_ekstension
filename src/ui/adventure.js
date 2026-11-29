/** Player-facing next steps. Every button submits one ordinary, revalidated
 * manual action; opening the panel never advances time or calls a model. */
import {firstLessonView} from '../world/first-lesson.js';
import {skillLearningOptions} from '../source-systems/skill-learning.js';
import {restRecoveryOption} from '../world/rest-recovery.js';
import {trainingSparOptions} from '../world/training-spar.js';
import {contractOptions,CONTRACTS} from '../world/contracts.js';
import {localScheduledNPCs,npcPositionAt} from '../world/npc-autonomy.js';
import {routeWithinLocation} from '../world/geography.js';
import {isCombatImmobilized} from '../source-systems/combat-effects.js';
import {getRuleset} from '../core/rulesets.js';
import {delegatedButton} from './controls.js';
import {syncOptions} from './render-stability.js';

/** @typedef {import('../world/context-contracts.js').PresentationState & import('../world/rest-recovery.js').RestRecoveryState & import('../world/training-spar.js').TrainingSparState} AdventureState */
/** @typedef {{state:AdventureState|null,busy:boolean,scopeKey:string}} AdventureStatus */
/** @typedef {{kind:string,payload:Record<string,unknown>}} ManualAction */
/** @type {Record<string,string>} */
const REASONS={
 ACTOR_INCAPACITATED:'This character cannot act.',
 SKILL_LEARNING_FUNDS_REQUIRED:'Earn 20 Spirit Stones to buy study materials.',
 SKILL_LEARNING_PROFILE_REQUIRED:'Create a story character to learn additional skills.',
 REST_RECOVERY_NO_EFFECT:'HP and meridians are already fully recovered.',
 REST_RECOVERY_SHELTER_REQUIRED:'Move to the resting area shown here.',
 REST_RECOVERY_ACTIVE_ENCOUNTER:'Resolve the active combat effect before resting.',
 TRAINING_SPAR_RECOVERY_REQUIRED:'Recover some HP before another practice bout.',
 TRAINING_SPAR_ACTIVE_ENCOUNTER:'Resolve the active combat effect before sparring.',
 TRAINING_SPAR_MEETING_REQUIRED:'Meet this person before asking to practise.',
 TRAINING_SPAR_NPC_NOT_PRESENT:'The practice partner is not here right now.',
 TRAINING_SPAR_AREA_REQUIRED:'Move to the practice area shown here.',
 FIRST_LESSON_TEACHER_NOT_PRESENT:'Return to Headmaster Liang for the next lesson step.',
 FIRST_LESSON_MEETING_REQUIRED:'Meet Headmaster Liang before starting the lesson.',
 CONTRACT_MEETING_REQUIRED:'Meet the job issuer first.',
 CONTRACT_NPC_NOT_PRESENT:'Return to the job issuer to continue.',
 CONTRACT_COOLDOWN:'This job is resting between shifts.',
 CONTRACT_QI_INSUFFICIENT:'This job needs more Qi.',
};
/** @param {string} code */
const explain=code=>REASONS[code]??code.replaceAll('_',' ').toLowerCase();
/** @param {HTMLElement} root @param {{onAction:(kind:string,payload:Record<string,unknown>)=>Promise<void>}} ui */
export function mountAdventure(root,ui){
 root.innerHTML=`<p data-part="empty" class="jh-muted">Create a character to begin. <button type="button" data-jump="jh-character-setup">Choose your story</button></p>
 <div data-part="body" hidden>
 <p class="jh-muted">Choose one action at a time. Costs and time are shown before you act; these controls work without an AI connection.</p>
 <article data-part="lesson-card" class="jh-adventure-card" hidden><h3>The First Lesson</h3><p data-part="lesson-phase" class="jh-adventure-phase"></p><p data-part="lesson-note"></p><p data-part="lesson-route" class="jh-muted"></p>
 <div class="jh-btns"><button type="button" data-adventure-action="lesson-move" hidden></button><button type="button" data-adventure-action="lesson-meet" hidden></button><button type="button" data-adventure-action="lesson-wait" hidden>Wait nearby · 1 tick</button></div>
 <label data-part="dao-label" hidden>Your Dao <input data-dao type="text" maxlength="80" autocomplete="off" placeholder="Name the path you choose" aria-label="Your Dao"></label>
 <div class="jh-btns"><button type="button" class="jh-primary" data-adventure-action="lesson-step" hidden></button></div><p data-part="lesson-result" class="jh-muted"></p></article>
 <div class="jh-adventure-grid">
 <article class="jh-adventure-card"><h3>Learn a skill</h3><p>Study materials cost 20 Spirit Stones and 16 ticks. A new skill starts at earned level 0; practise it in RPG actions.</p><label>Skill <select data-learning-skill aria-label="New skill to learn"></select></label><p data-part="learning-note" class="jh-muted"></p><div class="jh-btns"><button type="button" data-adventure-action="learn">Learn selected skill · 20 stones</button><button type="button" data-jump="jh-source-panel">Practise known skills</button></div></article>
 <article class="jh-adventure-card"><h3>Recover safely</h3><p data-part="rest-note"></p><p data-part="rest-route" class="jh-muted"></p><div class="jh-btns"><button type="button" data-adventure-action="rest-move" hidden></button><button type="button" data-adventure-action="rest">Rest · 16 ticks · free</button></div></article>
 <article class="jh-adventure-card"><h3>Controlled sparring</h3><p data-part="spar-note"></p><p data-part="spar-route" class="jh-muted"></p><div class="jh-btns"><button type="button" data-adventure-action="spar-move" hidden></button><button type="button" data-adventure-action="spar-meet" hidden></button><button type="button" data-adventure-action="spar">Practise · 8 ticks</button></div></article>
 <article class="jh-adventure-card"><h3>Earn Spirit Stones</h3><p data-part="job-note"></p><p data-part="job-route" class="jh-muted"></p><div class="jh-btns"><button type="button" data-adventure-action="job-enable" hidden>Enable living world · permanent</button><button type="button" data-adventure-action="job-move" hidden></button><button type="button" data-adventure-action="job-meet" hidden></button><button type="button" data-adventure-action="job-step" hidden></button><button type="button" data-adventure-action="job-wait" hidden></button><button type="button" data-jump="jh-contract-panel">All local jobs</button></div></article>
 <article class="jh-adventure-card"><h3>Prepare a breakthrough</h3><p data-part="pill-note"></p><div class="jh-btns"><button type="button" data-adventure-action="pill">Buy spirit pill · 100 stones · 1 tick</button><button type="button" data-jump="jh-source-panel">Cultivation &amp; skills</button></div></article>
 </div><p class="jh-muted">Explore supported destinations in the Atlas. Public hub routes offer paid travel and slower, fare-free walking.</p><button type="button" data-jump="jh-map-panel">Open Atlas &amp; journeys</button>
 </div>`;
 /** @type {Map<string,HTMLElement>} */ const parts=new Map();
 for(const node of Array.from(root.querySelectorAll('[data-part]')))if(node instanceof HTMLElement&&node.dataset.part)parts.set(node.dataset.part,node);
 /** @type {Map<string,HTMLButtonElement>} */ const buttons=new Map();
 for(const node of Array.from(root.querySelectorAll('button[data-adventure-action]')))if(node instanceof HTMLButtonElement&&node.dataset.adventureAction)buttons.set(node.dataset.adventureAction,node);
 const daoNode=root.querySelector('[data-dao]'),skillNode=root.querySelector('[data-learning-skill]');
 if(!(daoNode instanceof HTMLInputElement)||!(skillNode instanceof HTMLSelectElement))throw Error('ADVENTURE_CONTROLS_INVALID');
 const dao=daoNode,skills=skillNode;
 /** @type {Map<string,ManualAction>} */ const actions=new Map();
 /** @type {AdventureStatus} */ let status={state:null,busy:true,scopeKey:''};
 let scope='';
 /** @param {string} key */
 const part=key=>{const node=parts.get(key);if(!node)throw Error('ADVENTURE_PART_MISSING');return node;};
 /** @param {string} key @param {string} value */
 const text=(key,value)=>{const node=part(key);if(node.textContent!==value)node.textContent=value;};
 /** @param {string} key @param {ManualAction|null} command @param {boolean} ready @param {string=} label */
 function setAction(key,command,ready,label){
  const node=buttons.get(key);if(!node)throw Error('ADVENTURE_ACTION_MISSING');
  node.hidden=!command;node.disabled=!ready||status.busy||!status.state?.actors.pc_001.alive;
  if(label!==undefined&&node.textContent!==label)node.textContent=label;
  if(command)actions.set(key,command);
 }
 /** Set only the next authored area edge, never teleport across the route.
  * @param {string} prefix @param {string} location @param {string|null|undefined} area */
 function route(prefix,location,area){
  const s=status.state;if(!s)return;const pc=s.actors.pc_001;
  const path=location===pc.locationId&&area?routeWithinLocation(location,pc.areaId,area):null;
  const next=path?.[1];setAction(prefix+'-move',next?{kind:'MOVE_AREA',payload:{toArea:next}}:null,!!next&&!isCombatImmobilized(s,'pc_001'),`Go to ${next??area??'area'} · 1 tick`);
  text(prefix+'-route',!area?'No resting area is mapped at this location.':location!==pc.locationId?`Destination: ${location} / ${area}. Open the Atlas for supported journeys.`:path?.length===1?`You are at ${area}.`:path?`Route: ${path.join(' → ')}. Each move takes 1 tick.`:`No authored area route to ${area} is available from here.`);
 }
 /** @param {string} prefix @param {string} name @param {string} location @param {string} area */
 function person(prefix,name,location,area){
  const s=status.state;if(!s)return;
  const position=npcPositionAt(name,s.logicalTick,{seed:s.seed});
  route(prefix,position?.locationId??location,position?.areaId??area);
  const met=Object.hasOwn(s.npcMemory?.contacts??{},name),present=localScheduledNPCs(s,{limit:32}).some(n=>n.name===name);
  setAction(prefix+'-meet',met?null:{kind:'MEET_NPC',payload:{name}},present,`Meet ${name} · 1 tick`);
 }
 function refresh(){
  const s=status.state,nextScope=s?`${status.scopeKey}/${s.campaignId}/${s.branchId}`:'';
  if(nextScope!==scope){dao.value='';scope=nextScope;}
  actions.clear();for(const node of buttons.values()){node.hidden=true;node.disabled=true;}
  part('empty').hidden=!!s;part('body').hidden=!s;if(!s)return;
  const pc=s.actors.pc_001,lesson=firstLessonView(s);part('lesson-card').hidden=!lesson;
  if(lesson){
   const labels={AVAILABLE:'1 / 4 · Meet your teacher',STUDY:'2 / 4 · Learn qi circulation',SPAR:'3 / 4 · Controlled practice',RETURN_TO_LIANG:'4 / 4 · Return and name your Dao',COMPLETED:'Completed'};
   text('lesson-phase',labels[/** @type {keyof typeof labels} */(lesson.phase)]);
   text('lesson-note',lesson.phase==='SPAR'?`Practise with ${lesson.opponent}. This controlled bout cannot kill you or injure the NPC.`:lesson.phase==='COMPLETED'?`Your declared Dao: ${lesson.dao}. Your first lesson is complete.`:lesson.objectiveText);
   part('dao-label').hidden=lesson.phase!=='RETURN_TO_LIANG';
   if(lesson.phase!=='COMPLETED'){
    const spar=lesson.phase==='SPAR';person('lesson',spar?lesson.opponent:lesson.teacher,lesson.teacherLocation,spar?lesson.opponentArea:lesson.teacherArea);
    const candidate=spar?trainingSparOptions(s).find(row=>row.opponent===lesson.opponent):null;
    const daoValid=dao.value.trim().length>0&&dao.value.trim().length<=80&&!/[\u0000-\u001f\u007f\u2028\u2029]/.test(dao.value);
    const command=spar?{kind:'SPAR_TRAINING',payload:{opponent:lesson.opponent}}:lesson.kind?{kind:lesson.kind,payload:lesson.phase==='RETURN_TO_LIANG'?{dao:dao.value.trim()}:{}}:null;
    const ready=spar?!!candidate?.ready:lesson.ready&&(lesson.phase!=='RETURN_TO_LIANG'||daoValid);
    const label=spar?'Practise with Yeon-Ah · 8 ticks':lesson.phase==='AVAILABLE'?'Accept the lesson · 1 tick':lesson.phase==='STUDY'?'Study qi circulation · 8 ticks · free':'Declare my Dao · 1 tick';
    setAction('lesson-step',command,ready,label);
    const waiting=(!spar&&lesson.reason==='FIRST_LESSON_TEACHER_NOT_PRESENT')||(spar&&candidate?.reason==='TRAINING_SPAR_NPC_NOT_PRESENT');
    setAction('lesson-wait',waiting?{kind:'WAIT',payload:{ticks:1}}:null,true);
    text('lesson-result',(lesson.phase==='RETURN_TO_LIANG'&&!daoValid?'Enter a short Dao name to complete the lesson. ':!ready?explain(spar?candidate?.reason??'':lesson.reason)+' ':'')+'Your Survival Jade was issued at character creation. Finish this chapter before the one-way journey out of the academy.');
    if(pc.locationId!==lesson.teacherLocation){
     for(const key of ['lesson-move','lesson-meet','lesson-wait','lesson-step'])setAction(key,null,false);
     part('dao-label').hidden=true;text('lesson-route',s.exploration?'Use Expeditions to return through Celestial Pill Tower to White Jade Academy.':'The legacy hub map has no return route to White Jade Academy. Enable Expeditions in RPG progression & journeys to return.');
     text('lesson-note','This chapter can only be completed inside White Jade Academy.');
     text('lesson-result','Restore a backup from inside the academy, or create White Jade Initiate in an empty chat. Your current campaign can continue with the other activities below.');
    }
   }else{text('lesson-route','');text('lesson-result','The original Survival Jade is retained. Completion grants no duplicate item, currency or automatic Dao power.');}
  }
  const learning=skillLearningOptions(s);syncOptions(skills,learning.length?learning.map(row=>({label:row.name,value:row.name})):[{label:s.sourceSystems?.format==='jianghu-main-source-v4'?'All supported skills are known':s.sourceSystems?'Enable character progression first':'Create a story character first',value:''}]);
  skills.disabled=status.busy||!pc.alive||!learning.length;
  const chosen=learning.find(row=>row.name===skills.value);
  text('learning-note',chosen?(chosen.ready?'Ready to study. Starting item and currency grants are not repeated.':explain(chosen.reason)):'No additional supported skill is available for this profile.');
  setAction('learn',chosen?{kind:'SKILL_LEARN',payload:{name:chosen.name}}:null,!!chosen?.ready);
  const rest=restRecoveryOption(s);
  route('rest',pc.locationId,rest?.areaId);
  text('rest-note',rest?.ready?`Recover ${Math.min(rest.hp,pc.maxHp-pc.hp)} HP and ${Math.min(rest.meridian,100-pc.meridianIntegrity)} meridian integrity. No Qi or XP is granted.`:explain(rest?.reason??'REST_RECOVERY_UNAVAILABLE'));
  setAction('rest',{kind:'REST_RECOVER',payload:{}},!!rest?.ready);
  const spar=trainingSparOptions(s)[0];
  if(spar){
   if(spar.publicNPC)person('spar',spar.opponent,spar.locationId,spar.areaId);else route('spar',spar.locationId,spar.areaId);
   text('spar-note',`${spar.opponent} · up to ${spar.fatigue} HP fatigue, never below 1 HP. No Qi cost, XP, loot or NPC injury.${spar.ready?'':' '+explain(spar.reason)}`);
  }else{text('spar-note','Practice partners are available at Amber Brew Village and White Jade Academy.');text('spar-route','Use the Atlas to see supported journeys.');}
  setAction('spar',spar?{kind:'SPAR_TRAINING',payload:{opponent:spar.opponent}}:null,!!spar?.ready);
  const jobId=s.worldContracts?.active?.id??'market-day-labor',definition=CONTRACTS[jobId],job=contractOptions(s).find(row=>row.id===jobId),step=job?.actions.find(row=>row.kind!=='CONTRACT_ABANDON');
  const recipient=s.worldContracts?.active?.fulfilledAt===null?definition.recipient:definition.issuer;
  person('job',recipient,'Amber Brew Village','Market Square');
  setAction('job-enable',s.worldLife?null:{kind:'WORLD_LIFE_ENABLE',payload:{}},true);
  const wait=Math.max(0,(s.worldContracts?.paid[jobId]?.lastPaidAt??-definition.cooldown)+definition.cooldown-s.logicalTick);
  text('job-note',`${definition.label}: ${definition.ticks} work ticks, ${definition.qi} Qi, then collect ${definition.reward} Spirit Stones. ${definition.cooldown} ticks between paid shifts.${!s.worldLife?' Enable the living world to take local jobs.':step?.reason?' '+explain(step.reason):''}`);
  const verbs={CONTRACT_ACCEPT:'Accept job · 1 tick',CONTRACT_FULFILL:`Do the work · ${definition.ticks} ticks`,CONTRACT_CLAIM:`Collect ${definition.reward} stones · 1 tick`};
  setAction('job-step',step?{kind:step.kind,payload:{contractId:jobId}}:null,!!step?.ready,step?verbs[/** @type {keyof typeof verbs} */(step.kind)]:undefined);
  setAction('job-wait',wait>0&&!s.worldContracts?.active?{kind:'WAIT',payload:{ticks:wait}}:null,true,`Wait for another shift · ${wait} ticks`);
  const rules=getRuleset(s.rulesetId),listing=rules.shop.spirit_pill,inventory=s.inventories.pc_001,quantity=inventory.items.spirit_pill??0,full=Object.values(inventory.items).reduce((sum,n)=>sum+n,0)>=inventory.capacity,funds=(s.wallets.pc_001[listing.currency]??0)>=listing.price;
  text('pill-note',`${quantity} spirit pill(s) owned. Costs ${listing.price} ${listing.currency.replaceAll('_',' ')} from the basic supply rules. Used by a qualifying breakthrough; success is not guaranteed.${pc.realmId==='Uncultivated'?' Supervised mortal awakening is available through RPG progression & journeys after preparation at White Jade Academy.':''}${full?' Starter inventory is full.':!funds?' Earn more currency before buying.':''}`);
  setAction('pill',{kind:'PURCHASE',payload:{itemId:'spirit_pill',quantity:1}},funds&&!full&&pc.realmId!=='Uncultivated',`Buy spirit pill · ${listing.price} ${listing.currency.replaceAll('_',' ')} · 1 tick`);
 }
 root.addEventListener('click',event=>{
  const button=delegatedButton(event,'button[data-adventure-action]');
  if(!button||!root.isConnected||status.busy)return;
  const action=actions.get(button.dataset.adventureAction??'');if(action)void ui.onAction(action.kind,structuredClone(action.payload));
 });
 dao.addEventListener('input',refresh);skills.addEventListener('change',refresh);
 return {refresh(/** @type {AdventureStatus} */ next){status=next;refresh();}};
}
