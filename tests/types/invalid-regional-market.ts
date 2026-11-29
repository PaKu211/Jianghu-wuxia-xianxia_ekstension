import {type MarketAction,type MarketLedger,type Shipment} from '../../src/world/regional-market.js';
declare const ledger: MarketLedger;
declare const shipment: Shipment;
const badEnable: MarketAction={kind:'REGIONAL_MARKET_ENABLE',payload:{stock:999}};
const badPause: MarketAction={kind:'REGIONAL_MARKET_PAUSE',payload:{paused:'true'}};
const badDispatch: MarketAction={kind:'REGIONAL_GRAIN_DISPATCH',payload:{quantity:1,unitPrice:2}};
const badTrade: MarketAction={kind:'REGIONAL_GRAIN_BUY',payload:{quantity:1}};
ledger.policy='free-grain';
shipment.arrivalTick='102';
