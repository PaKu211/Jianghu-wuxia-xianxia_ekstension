/** Explicit opt-in after settled local response. Only the existing PC MEDITATE
 * reducer consumes the verified local exposure; no new quest or NPC knowledge.
 * Numbers are bounded balancing, not canonical ecology or a general array API.
 */
import {safeAdd} from '../core/crypto.js';
import {REALMS} from '../core/realms.js';
import {getRuleset} from '../core/rulesets.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {huaResponseEligible,huaCondition,HUA_ARRAY_AREA} from './mount-hua-response.js';
import {SEAL_FIELD_SITE,SEAL_FIELD_AREA} from './seal-field.js';
import {abilityMovementBlocked} from '../source-systems/ability-catalog.js';
export const HUA_CULTIVATION_POLICY='mount-hua-local-meditation-v1';
export const HUA_CULTIVATION_ENABLE='HUA_CULTIVATION_ENABLE';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{revision:number,tick:number}} Stamp */
/** @typedef {Stamp & {realm:string,qiBefore:number,qiMax:number,qiGain:number,progressBefore:number,progressGain:number}} MeditationReceipt */
/** @typedef {{version:1,policy:typeof HUA_CULTIVATION_POLICY,sourceRevision:number,enabled:Stamp,last:MeditationReceipt|null}} HuaCultivationLedger */
/** @typedef {{kind:typeof HUA_CULTIVATION_ENABLE,payload:Record<string,never>}} HuaCultivationAction */
/** @typedef {Parameters<typeof huaResponseEligible>[0] & Pick<State,'huaCultivation'|'rulesetId'>} ReadState */
/** @param {ReadState} s */
export function huaCultivationEligible(s){const h=s.huaResponse;return !!(s.rulesetId==='murim-starter'&&huaResponseEligible(s)&&h?.assessment?.settled&&h.residual?.settled&&h.closed?.revision===h.residual.revision&&(h.closed.reason==='responded'||h.closed.reason==='observed-only'));}
/** @param {string} realm */ const lowRealm=realm=>REALMS.indexOf(realm)>0&&REALMS.indexOf(realm)<REALMS.indexOf('Core Formation');
/** @param {ReadState} s */ const scope=s=>s.actors.pc_001.locationId===SEAL_FIELD_SITE&&s.actors.pc_001.areaId===HUA_ARRAY_AREA;
/** @param {ReadState} s */ const enableSite=s=>s.actors.pc_001.locationId===SEAL_FIELD_SITE&&s.actors.pc_001.areaId===SEAL_FIELD_AREA;
/** @param {ReadState} s */ function rates(s){const h=s.huaResponse;if(!h||!huaCultivationEligible(s))throw Error('HUA_CULTIVATION_STATE_INVALID');const exposure=huaCondition(h).exposure;const base=getRuleset(s.rulesetId).meditate;return {exposure,qi:Math.floor(base.qiGain*(100-exposure)/100),progress:Math.floor(base.progressGain*(100-exposure)/100)};}
/** @param {ReadState} s */
export function assertHuaCultivation(s){const l=s.huaCultivation;if(l===undefined)return;const h=s.huaResponse;
 if(!huaCultivationEligible(s)||!h?.closed||!exact(l,['version','policy','sourceRevision','enabled','last'])||l.version!==1||l.policy!==HUA_CULTIVATION_POLICY||l.sourceRevision!==h.closed.revision||!exact(l.enabled,['revision','tick'])||!int(l.enabled.revision,h.closed.revision+1,s.revision)||!int(l.enabled.tick,h.closed.tick,s.logicalTick))throw Error('HUA_CULTIVATION_STATE_INVALID');
 const r=l.last;if(r===null)return;const rate=rates(s);
 if(!exact(r,['revision','tick','realm','qiBefore','qiMax','qiGain','progressBefore','progressGain'])||!int(r.revision,l.enabled.revision+1,s.revision)||!int(r.tick,l.enabled.tick+1,s.logicalTick)||typeof r.realm!=='string'||!lowRealm(r.realm)||!int(r.qiMax,0)||!int(r.qiBefore,0,r.qiMax)||r.qiGain!==Math.min(rate.qi,r.qiMax-r.qiBefore)||!int(r.progressBefore,0,100)||r.progressGain!==Math.min(rate.progress,100-r.progressBefore))throw Error('HUA_CULTIVATION_STATE_INVALID');
}
/** @param {State} s @param {Command} c */
export function previewHuaCultivation(s,c){if(c.kind!==HUA_CULTIVATION_ENABLE||c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))throw Error('HUA_CULTIVATION_PLAYER_REQUIRED');if(!exact(c.payload,[]))throw Error('HUA_CULTIVATION_PAYLOAD_INVALID');if(s.huaCultivation||!huaCultivationEligible(s)||!enableSite(s)||!s.actors.pc_001.alive||s.npcCombat?.active||s.sourceCombat?.bind||s.rpgProgression?.seclusion||abilityMovementBlocked(s,'pc_001')||s.triggerQuests?.paused||s.gameMode?.name==='☕ Lotus Hearth')throw Error('HUA_CULTIVATION_ENABLE_UNAVAILABLE');}
/** @param {State} s @param {Command} c */
export function applyHuaCultivation(s,c){previewHuaCultivation(s,c);const h=s.huaResponse;if(!h?.closed)throw Error('HUA_CULTIVATION_ENABLE_UNAVAILABLE');s.huaCultivation={version:1,policy:HUA_CULTIVATION_POLICY,sourceRevision:h.closed.revision,enabled:{revision:safeAdd(s.revision,1),tick:s.logicalTick},last:null};return 'Enabled optional local meditation disturbance; no new discovery or event closure.';}
/** Apply only within the existing MEDITATE reducer, before ordinary settlement.
 * Other consumers, actors, areas, and old saves retain their exact behavior.
 * @param {State} s @param {Command} c */
export function applyHuaMeditation(s,c){const l=s.huaCultivation,p=s.actors.pc_001;if(c.kind!=='MEDITATE'||c.actorId!=='pc_001'||!l||!huaCultivationEligible(s)||!scope(s)||!lowRealm(p.realmId))return false;
 const r=rates(s),qiBefore=p.qi,progressBefore=p.cultivationProgress,qiGain=Math.min(r.qi,p.maxQi-qiBefore),progressGain=Math.min(r.progress,100-progressBefore);p.qi=safeAdd(qiBefore,qiGain);p.cultivationProgress=safeAdd(progressBefore,progressGain);l.last={revision:safeAdd(s.revision,1),tick:safeAdd(s.logicalTick,1),realm:p.realmId,qiBefore,qiMax:p.maxQi,qiGain,progressBefore,progressGain};return true;
}
/** Policy availability is not an observation. Receipt is a prior action's
 * actual capped gains before unrelated ordinary tick settlement. @param {ReadState} s */
export function huaCultivationView(s){if(!huaCultivationEligible(s))return null;const l=s.huaCultivation,r=rates(s),local=scope(s),affected=!!l&&local&&lowRealm(s.actors.pc_001.realmId);return {enabled:!!l,enableReady:!l&&enableSite(s),local,affected,rates:r,last:l?.last??null};}
