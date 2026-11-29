/** Guided setup is a read-only plan, not a batch command. Each action is
 * individually previewed and committed by the normal manual controller. */
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {{kind:string,payload:Record<string,unknown>}} Action */
/** @typedef {{label:string,active:(s:State)=>boolean,paused?:(s:State)=>boolean,action:Action}} Step */
/** @param {string} label @param {string} kind @param {(s:State)=>boolean} active @param {(s:State)=>boolean=} paused @param {Record<string,unknown>=} payload @returns {Step} */
const step=(label,kind,active,paused,payload={})=>({label,active,paused,action:{kind,payload}});
const world=step('World expeditions','WORLD_EXPEDITION_ENABLE',s=>!!s.worldExploration);
const network=step('NPC network','NPC_NETWORK_ENABLE',s=>s.npcMemory?.version===2);
const quests=step('Expanded authored quests','TRIGGER_QUESTS_EXPAND',s=>!!s.triggerQuests?.expanded,s=>!!s.triggerQuests?.paused);
const events=step('Authored events','AUTHORED_EVENTS_ENABLE',s=>!!s.authoredEventRuntime,s=>!!s.authoredEventRuntime?.paused);
const investigation=step('Source investigation','AUTHORED_INVESTIGATION_ENABLE',s=>!!s.authoredEventRuntime?.investigation);
const knowledge=step('Evidence notebook','AUTHORED_KNOWLEDGE_ENABLE',s=>!!s.authoredEventRuntime?.investigation?.knowledge);
const farming=step('Regional agriculture','REGIONAL_AGRICULTURE_ENABLE',s=>!!s.regionalAgriculture,s=>!!s.regionalAgriculture?.paused);
const market=step('Regional grain market','REGIONAL_MARKET_ENABLE',s=>!!s.regionalMarket,s=>!!s.regionalMarket?.paused);
const stories=step('Procedural stories','PROCEDURAL_STORY_ENABLE',s=>!!s.proceduralStory,s=>!!s.proceduralStory?.paused);
const review=step('Reviewed story offers','STORY_DESIGNER_MODE',s=>!!s.proceduralStory?.designer?.manual,undefined,{manual:true});
/** @type {Record<string,readonly Step[]>} */
const plans={exploration:[world,network,quests],investigation:[world,network,events,investigation,knowledge],economy:[world,network,farming,market],story:[world,network,farming,stories,review]};
/** @param {State} s @param {string} id */
export function campaignPresetView(s,id){
 const plan=Object.hasOwn(plans,id)?plans[id]:[];
 const steps=plan.map(d=>({label:d.label,status:d.active(s)?d.paused?.(s)?'paused':'enabled':'not enabled'}));
 const next=plan.find(d=>!d.active(s));
 return {steps,next:next?{label:next.label,action:{kind:next.action.kind,payload:{...next.action.payload}}}:null};
}
