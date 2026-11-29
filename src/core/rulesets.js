import { clone, hashObject } from './crypto.js';
import {AREA_RULES_SHA256} from '../world/area-rules.js';
import {emptyWorldPulse} from '../world/living-world.js';
import {emptyEconomyLedger,emptyFactionPatronage} from '../world/faction-economy.js';
import {emptySocialEvidence} from '../world/social-consequences.js';
import {emptyInformationEvidence} from '../world/npc-intelligence.js';
import {emptyNegotiationEvidence} from '../world/negotiation.js';

export const AUTHORED_STARTS = Object.freeze({'Amber Brew Village':'Market Square','Spirit Herb Market':'Main Market','Azure Summit':'Cloud Monastery'});

import {REALMS} from './realms.js';
export {REALMS};

/** Default names/order match the supplied World JSON; formulas are explicit Jianghu starter rules, NOT claims about the source world's exact gameplay. */
export const murim = {
  id:'murim-starter',version:'1.0.0',genre:'murim',mode:'balanced',
  realms: REALMS,
  breakthrough:{from:'Qi Condensation',to:'Foundation Establishment',minQi:80,minProgress:100,minMeridianIntegrity:70,requiredItem:'spirit_pill',requiredQuantity:1,qiCost:60,d20SuccessMin:11,failHpLoss:15,failMeridianLoss:10},
  techniques:{basic_sword:{qiCost:10,baseDamage:10,hitThreshold:12}},
  shop:{training_herb:{price:20,currency:'spirit_stones',quantity:1},spirit_pill:{price:100,currency:'spirit_stones',quantity:1}},
  items:{training_herb:{qiRestore:15},spirit_pill:{qiRestore:0}},
  meditate:{qiGain:10,progressGain:5},limits:{maxWait:1000}
};
/** @type {typeof murim} */
export const sampleXianxia = {
  ...clone(murim),id:'sample-xianxia',genre:'xianxia',realms:['body_tempering','qi_condensation',...REALMS.slice(2)],
  breakthrough:{...clone(murim.breakthrough),from:'body_tempering',to:'qi_condensation'},
  shop:{training_herb:{price:20,currency:'copper',quantity:1},spirit_pill:{price:100,currency:'copper',quantity:1}}
};
/** @typedef {typeof murim} Ruleset */
/** @type {Record<string,Ruleset>} */
const builtins = {'murim-starter': murim,'sample-xianxia':sampleXianxia};
export function getRuleset(id='murim-starter') { const r=Object.hasOwn(builtins,id)?builtins[id]:null; if(!r) throw new Error('UNKNOWN_RULESET');return clone(r); }
/** @param {string} id */
export async function rulesetHash(id){ return hashObject(getRuleset(id)); }
export async function initialState({campaignId='campaign-demo',branchId='branch-main',rulesetId='murim-starter',startingLocationId='Amber Brew Village',seed='0123456789abcdef0123456789abcdef'}={}) {
  const rules=getRuleset(rulesetId);
  if(!Object.hasOwn(AUTHORED_STARTS,startingLocationId))throw new Error('UNKNOWN_START_LOCATION');
  const startArea=AUTHORED_STARTS[/** @type {keyof typeof AUTHORED_STARTS} */(startingLocationId)];
  return /** @satisfies {import('./event-contracts.js').CampaignStateCore & Record<string,unknown>} */ ({
    schemaVersion:1,campaignId,branchId,worldMapHash:AREA_RULES_SHA256,mode:'balanced',worldMode:'⚖️ Jianghu Roads',revision:0,logicalTick:0,rulesetId,rulesetVersion:rules.version,
    rulesetHash:await rulesetHash(rulesetId),seed,eventHeadHash:'genesis',worldPulse:emptyWorldPulse(),economyLedger:emptyEconomyLedger(),factionPatronage:emptyFactionPatronage(),socialEvidence:emptySocialEvidence(),informationEvidence:emptyInformationEvidence(),negotiationEvidence:emptyNegotiationEvidence(),
    actors:{pc_001:{id:'pc_001',displayName:'Jianghu Wanderer',alive:true,hp:100,maxHp:100,qi:100,maxQi:100,meridianIntegrity:80,cultivationProgress:100,realmId:rules.breakthrough.from,masteryByTechnique:{basic_sword:40},attackRating:10,defenseRating:8,armorRating:2,locationId:startingLocationId,areaId:startArea},npc_001:{id:'npc_001',displayName:'Training Disciple',alive:true,hp:45,maxHp:45,qi:60,maxQi:60,meridianIntegrity:80,cultivationProgress:25,realmId:rules.breakthrough.from,masteryByTechnique:{basic_sword:25},attackRating:8,defenseRating:8,armorRating:3,locationId:startingLocationId,areaId:startArea}},
    wallets:{pc_001:{[rules.shop.spirit_pill.currency]:250}},inventories:{pc_001:{capacity:5,items:{spirit_pill:1}}}
  });
}
