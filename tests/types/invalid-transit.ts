import {applyTravel,previewTravel} from '../../src/world/travel.js';
import {checkTradeOffer,validateNegotiationEvidence} from '../../src/world/negotiation.js';
import type {TravelState,TravelGate,NegotiationState,NegotiationLedger} from '../../src/world/transit-contracts.js';
declare const travel:TravelState,gate:TravelGate,negotiation:NegotiationState,ledger:NegotiationLedger;
applyTravel(travel,{...gate,fare:'10'});
previewTravel(travel,{actorId:1,origin:'manual-ui',payload:{toLocation:'Market'}});
checkTradeOffer(negotiation,{name:'NPC',itemId:'herb',quantity:false,offer:1});
validateNegotiationEvidence(ledger,'5','murim-starter');
