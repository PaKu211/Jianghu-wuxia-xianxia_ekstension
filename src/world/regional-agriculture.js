/** Opt-in regional food-balance model. Constant-space, closed-form harvest
 * cycles; no physical item, wallet, shop or NPC mutation. The units are engine
 * abstractions, not authored quantities. No transport between regions. */
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {safeAdd} from '../core/crypto.js';
import {WORLD_EXPEDITION_LOCATIONS as LOCATIONS} from './world-expedition-map.js';
import {AREA_RULES_SHA256} from './area-rules.js';
import {BLIGHT_QUEST} from './quest-resolution.js';
export const AGRICULTURE_KINDS=Object.freeze(['REGIONAL_AGRICULTURE_ENABLE','REGIONAL_AGRICULTURE_PAUSE']);
export const AGRICULTURE_POLICY='regional-food-v1', FOOD_CYCLE=96;
export const FOOD_REGIONS=Object.freeze({
 'Everspring Basin':Object.freeze({sites:Object.freeze(['Everspring Gardens']),initial:40,capacity:80,yield:6,demand:10}),
 'Central Plains':Object.freeze({sites:Object.freeze(['Spirit Grain Farm','Grain Market Town']),initial:48,capacity:96,yield:12,demand:11})
});
export const ADOPTION_YIELDS=Object.freeze({resistant:11,purify:13,adapt:10});
/** @typedef {{kind:'REGIONAL_AGRICULTURE_ENABLE',payload:Record<string,never>}|{kind:'REGIONAL_AGRICULTURE_PAUSE',payload:{paused:boolean}}} AgricultureAction */
/** @typedef {keyof typeof ADOPTION_YIELDS} Choice */
/** @typedef {keyof typeof FOOD_REGIONS} Region */
/** @typedef {{revision:number,tick:number}} Stamp */
/** @typedef {{choice:Choice,receipt:Stamp,at:Stamp,activeTick:number}} Adoption */
/** @typedef {{version:1,policy:typeof AGRICULTURE_POLICY,enabled:Stamp,paused:boolean,activeTicks:number,adoption:Adoption|null}} AgricultureLedger */
/** @typedef {import('./quest-resolution.js').ResolutionState & {regionalAgriculture?:AgricultureLedger,regionalMarket?:import('./regional-market.js').MarketLedger}} AgricultureState */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{initial:number,capacity:number,yield:number,demand:number}} Policy */
/** @typedef {{stock:number,production:number,demand:number,consumed:number,unmet:number,waste:number}} Balance */
for(const [region,p] of Object.entries(FOOD_REGIONS))for(const site of p.sites)if(LOCATIONS[site]?.region!==region)throw Error('AGRICULTURE_LOCATION_DRIFT');
/** @param {AgricultureState} s */
const supported=s=>s.rulesetId==='murim-starter'&&s.worldMapHash===AREA_RULES_SHA256&&s.sourceSystems?.format==='jianghu-main-source-v4';
/** @returns {never} */function bad(){throw Error('AGRICULTURE_STATE_INVALID');}
/** @param {AgricultureState} s */
function verifiedTrial(s){const trial=s.questResolution?.records.find(r=>r.questId===BLIGHT_QUEST)?.trial;return trial?.verified&&trial.intervention?{choice:trial.intervention.choice,receipt:trial.verified}:null;}
/** @param {AgricultureState} s @param {Stamp} at */
function validStamp(s,at){return exact(at,['revision','tick'])&&int(at.revision,1,s.revision)&&int(at.tick,0,s.logicalTick);}
/** @param {AgricultureState} s */
export function assertRegionalAgriculture(s){
 const x=s.regionalAgriculture;if(x===undefined)return;
 if(!supported(s)||!exact(x,['version','policy','enabled','paused','activeTicks','adoption'])||x.version!==1||x.policy!==AGRICULTURE_POLICY||!validStamp(s,x.enabled)||typeof x.paused!=='boolean'||!int(x.activeTicks,0,s.logicalTick-x.enabled.tick))bad();
 const a=x.adoption,v=verifiedTrial(s);
 if(x.enabled.revision===s.revision&&(x.activeTicks!==0||x.paused))bad();
 if(a===null){if(v&&!x.paused)bad();return;}
 if(!exact(a,['choice','receipt','at','activeTick'])||!v||a.choice!==v.choice||!exact(a.receipt,['revision','tick'])||a.receipt.revision!==v.receipt.revision||a.receipt.tick!==v.receipt.tick||!validStamp(s,a.at)||a.at.revision<Math.max(x.enabled.revision,a.receipt.revision)||a.at.tick<Math.max(x.enabled.tick,a.receipt.tick)||!int(a.activeTick,0,Math.min(x.activeTicks,a.at.tick-x.enabled.tick))||(a.at.revision===x.enabled.revision&&(a.at.tick!==x.enabled.tick||a.activeTick!==0))||(a.at.revision===a.receipt.revision&&a.at.tick!==a.receipt.tick))bad();
}
/** @param {AgricultureState} s @param {Command} c */
export function previewRegionalAgriculture(s,c){
 if(c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))throw Error('AGRICULTURE_PLAYER_REQUIRED');
 if(!supported(s))throw Error('AGRICULTURE_PROFILE_REQUIRED');
 if(!s.actors.pc_001?.alive||s.npcCombat?.active||s.sourceCombat?.bind)throw Error('AGRICULTURE_SCENE_BUSY');
 const x=s.regionalAgriculture,p=c.payload;
 if(c.kind==='REGIONAL_AGRICULTURE_ENABLE'){if(x||!exact(p,[]))throw Error('AGRICULTURE_ENABLE_INVALID');return;}
 if(c.kind!=='REGIONAL_AGRICULTURE_PAUSE'||!x||!exact(p,['paused'])||typeof p.paused!=='boolean'||p.paused===x.paused)throw Error('AGRICULTURE_PAUSE_INVALID');
}
/** @param {AgricultureState} s */
function adopt(s){const x=s.regionalAgriculture,v=verifiedTrial(s);if(x&&!x.paused&&!x.adoption&&v)x.adoption={choice:v.choice,receipt:{...v.receipt},at:{revision:safeAdd(s.revision,1),tick:s.logicalTick},activeTick:x.activeTicks};}
/** @param {AgricultureState} s @param {Command} c */
export function applyRegionalAgriculture(s,c){
 previewRegionalAgriculture(s,c);
 if(c.kind==='REGIONAL_AGRICULTURE_ENABLE'){s.regionalAgriculture={version:1,policy:AGRICULTURE_POLICY,enabled:{revision:safeAdd(s.revision,1),tick:s.logicalTick},paused:false,activeTicks:0,adoption:null};adopt(s);return 'Enabled optional regional food-balance simulation (abstract units, no asset grants)';}
 const x=/** @type {AgricultureLedger} */(s.regionalAgriculture);x.paused=/** @type {boolean} */(c.payload.paused);adopt(s);return x.paused?'Paused regional food simulation':'Resumed regional food simulation';
}
/** Advance on committed logical time, including travel and offscreen waits.
 * Account the old rate through the receipt's commit AND any partial harvest
 * cycle. New rate begins on the first whole cycle after adoption. Paused
 * time is excluded, remainder preserved.
 * @param {AgricultureState} before @param {AgricultureState} s */
export function advanceRegionalAgriculture(before,s){
 const x=s.regionalAgriculture;if(!x||!before.regionalAgriculture)return;
 if(!before.regionalAgriculture.paused&&!x.paused)x.activeTicks=safeAdd(x.activeTicks,s.logicalTick-before.logicalTick);
 adopt(s);
}
/** Aggregate n identical cycles in O(1). Production enters the pool, then
 * demand consumes available food, then excess above capacity spoils. Only
 * one of shortage/spoilage can grow in a constant-rate interval.
 * @param {Balance} b @param {number} n @param {number} y @param {Policy} p @returns {Balance} */
function batch(b,n,y,p){
 const production=n*y,demand=n*p.demand,net=b.stock+production-demand;
 // n <= MAX_SAFE_INTEGER/96, max rate 13: all products remain exact.
 const unmet=Math.max(0,-net),waste=Math.max(0,net-p.capacity),stock=Math.max(0,Math.min(p.capacity,net));
 return {stock,production:safeAdd(b.production,production),demand:safeAdd(b.demand,demand),consumed:safeAdd(b.consumed,demand-unmet),unmet:safeAdd(b.unmet,unmet),waste:safeAdd(b.waste,waste)};
}
/** Internal bounded balance projection; no mutable objects returned from state.
 * @param {AgricultureLedger} x @param {Region} region */
export function regionalFoodBalance(x,region){
 const p=FOOD_REGIONS[region],cycles=Math.floor(x.activeTicks/FOOD_CYCLE),a=region==='Everspring Basin'?x.adoption:null,afterCycles=a?Math.ceil(a.activeTick/FOOD_CYCLE):cycles,pre=Math.min(afterCycles,cycles);
 let b=batch({stock:p.initial,production:0,demand:0,consumed:0,unmet:0,waste:0},pre,p.yield,p);
 const adoptedRate=a?ADOPTION_YIELDS[a.choice]:p.yield;
 if(a)b=batch(b,cycles-pre,adoptedRate,p);
 const adoptionPending=!!a&&cycles<afterCycles,rate=adoptionPending?p.yield:adoptedRate;
 const pressure=b.stock===0?'severe shortage':b.stock*4<=p.capacity?'tight':b.stock*4>=p.capacity*3?'abundant':'steady';
 // Indicative relative price pressure only: 100 = reference, no transaction.
 const priceIndex=b.stock===0?180:pressure==='tight'?140:pressure==='abundant'?85:100;
 return {...b,region,initial:p.initial,capacity:p.capacity,yieldPerCycle:rate,demandPerCycle:p.demand,cycles,cycleRemainder:x.activeTicks%FOOD_CYCLE,pressure,priceIndex,adopted:a?.choice??null,adoptionPending,nextYield:adoptedRate};
}
/** Local public food-balance estimate only at reviewed sites. No remote
 * report, exact shop quote, NPC knowledge or global quest completion implied.
 * @param {AgricultureState} s */
export function regionalAgricultureView(s){
 const x=s.regionalAgriculture,site=s.actors.pc_001?.locationId;
 const region=/** @type {Region|undefined} */(Object.entries(FOOD_REGIONS).find(([,p])=>p.sites.some(n=>n===site))?.[0]);
 const gross=x&&region?regionalFoodBalance(x,region):null;
 const local=gross&&region==='Central Plains'&&s.regionalMarket?{...gross,waste:gross.waste-s.regionalMarket.diverted,diverted:s.regionalMarket.diverted}:gross;
 return {enabled:!!x,paused:x?.paused??false,local};
}
