import {exactKeys as exact,boundedInteger as int} from './gameplay-contracts.js';
import {productionFailure} from './production-contracts.js';
/** @typedef {import('./production-contracts.js').ProductionState} ProductionState */
/** @typedef {import('./production-contracts.js').ActionCommand} ActionCommand */
import {playerAction} from '../ai/reviewed-actions.js';
/** M9.6B local faction supply pilot. No canon treasury or faction-wide wealth claim. */
import {safeAdd} from '../core/crypto.js';
import {npcPositionAt,localScheduledNPCs} from '../world/npc-autonomy.js';
export const SUPPLY_FACTION='Celestial Pill Tower', SUPPLY_VENDOR='Noh Su-Ah', SUPPLY_CAP=8;
const MAX=1_000_000;
if(npcPositionAt(SUPPLY_VENDOR,0)?.faction!==SUPPLY_FACTION)throw Error('FACTION_SUPPLY_MAPPING_DRIFT');
/** @param {ProductionState} s */
export function refinedStock(s){const p=s.productionEconomy;return p?p.produced-p.bought-(s.factionTreasury?.supplies??0):0;}
/** @param {ProductionState} s */
export function refinedPrice(s){if(!s.factionTreasury)return 12;const n=refinedStock(s);return n<=1?15:n<=3?12:9;}
/** @param {ProductionState} s */
export function playerRefinedRevenue(s){const p=s.productionEconomy,t=s.factionTreasury;return t?t.baseBought*12+t.playerRevenue:(p?.bought??0)*12;}
/** @param {ProductionState} s */
export function supplyView(s){const t=s?.factionTreasury;return t?{...t,balance:t.donated-t.spent,price:refinedPrice(s),faction:SUPPLY_FACTION}:null;}
/** @param {ProductionState} s */
export function assertSupply(s){const t=s.factionTreasury;if(t===undefined)return;const p=s.productionEconomy;
 if(!p||!exact(t,['version','enabledAt','donated','spent','supplies','baseBought','playerRevenue'])||t.version!==1||!int(t.enabledAt,p.enabledAt,s.logicalTick)||!int(t.donated,0,MAX)||!int(t.spent,0,t.donated)||!int(t.supplies,0,SUPPLY_CAP)||!int(t.baseBought,0,p.bought)||!int(t.playerRevenue,0,15*MAX)||!int(refinedStock(s),0,8))productionFailure('FACTION_SUPPLY_INVALID');
 const count=p.bought-t.baseBought;if(t.playerRevenue<9*count||t.playerRevenue>15*count||t.playerRevenue%3!==0||t.spent<9*t.supplies||t.spent>15*t.supplies||t.spent%3!==0)productionFailure('FACTION_SUPPLY_INVALID');
}
/** @param {ProductionState} s @param {ActionCommand} c */
export function previewSupply(s,c){if(c.actorId!=='pc_001'||!playerAction(c))throw Error('FACTION_SUPPLY_MANUAL_REQUIRED');if(!s.productionEconomy)throw Error('FACTION_SUPPLY_PRODUCTION_REQUIRED');
 if(c.kind==='FACTION_SUPPLY_ENABLE'){if(!exact(c.payload,[]))throw Error('FACTION_SUPPLY_PAYLOAD');if(s.factionTreasury)throw Error('FACTION_SUPPLY_ALREADY_ENABLED');return s.logicalTick;}
 const t=s.factionTreasury;if(!t)throw Error('FACTION_SUPPLY_NOT_ENABLED');if(!exact(c.payload,['amount'])||!int(c.payload.amount,1,1000))throw Error('FACTION_SUPPLY_PAYLOAD');
 if(!localScheduledNPCs(s,{limit:32}).some(n=>n.name===SUPPLY_VENDOR&&n.faction===SUPPLY_FACTION))throw Error('FACTION_SUPPLY_CONTACT_NOT_PRESENT');
 if(!s.npcMemory?.contacts?.[SUPPLY_VENDOR]?.visits)throw Error('FACTION_SUPPLY_MEETING_REQUIRED');
 if(s.wallets.pc_001.spirit_stones<c.payload.amount)throw Error('FACTION_SUPPLY_FUNDS');if(safeAdd(t.donated,c.payload.amount)>MAX)throw Error('FACTION_SUPPLY_CAPACITY');return safeAdd(s.logicalTick,1);
}
/** @param {ProductionState} s @param {ActionCommand} c @param {number} tick */
export function applySupply(s,c,tick){if(c.kind==='FACTION_SUPPLY_ENABLE'){if(!s.productionEconomy||s.factionTreasury||tick!==s.logicalTick)throw Error('FACTION_SUPPLY_ENABLE_INVALID');s.factionTreasury={version:1,enabledAt:tick,donated:0,spent:0,supplies:0,baseBought:s.productionEconomy.bought,playerRevenue:0};return 'Enabled local Celestial Pill Tower supply fund; no initial funds or approval';}
 const amount=c.payload.amount,t=s.factionTreasury;if(!t||!int(amount,1,1000)||tick!==safeAdd(s.logicalTick,1)||s.wallets.pc_001.spirit_stones<amount)throw Error('FACTION_SUPPLY_INVALID');const donated=safeAdd(t.donated,amount);if(donated>MAX)throw Error('FACTION_SUPPLY_CAPACITY');
 s.logicalTick=tick;s.wallets.pc_001.spirit_stones-=amount;t.donated=donated;return `Contributed ${c.payload.amount} Spirit Stones to local Celestial Pill Tower supply fund (not patronage)`;
}
/** Caller settles only eligible WORK boundaries and passes prior-action available funds. */
/** @param {ProductionState} s @param {number} available */
export function procureSupply(s,available){const t=s.factionTreasury;if(!t||t.supplies>=SUPPLY_CAP||refinedStock(s)<1)return 0;const price=refinedPrice(s);if(!int(available,0,MAX)||available<price||t.donated-t.spent<price)return 0;t.spent=safeAdd(t.spent,price);t.supplies++;return price;}
