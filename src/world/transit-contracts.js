/** Structural contracts for public transit and nonbinding trade evidence. */
/** @typedef {import('./world-contracts.js').WorldCommand} WorldCommand */
/** @typedef {{from:string,to:string,arrivalTick:number}} TripRow */
/** @typedef {{format:string,mapHash:string,trips:number,totalFare:number,last:TripRow}} TravelLedger */
/** @typedef {{revision:number,logicalTick:number,rulesetId:string,worldMapHash?:string,actors:Record<string,{alive:boolean,locationId:string,areaId?:string}>,wallets:Record<string,Record<string,number>>,worldTravel?:TravelLedger,worldWalking?:import('./walking.js').WalkingLedger,exploration?:import('./exploration.js').ExplorationLedger,worldExploration?:import('./world-exploration.js').WorldExplorationLedger}} TravelState */
/** @typedef {readonly [string,string,number,number]} TransitLink */
/** @typedef {TripRow & {ticks:number,fare:number}} TravelGate */
/** @typedef {{name:string,itemId:string,quantity:number,offer:number}} TradeOffer */
/** @typedef {'BELOW_REFERENCE'|'AT_OR_ABOVE_REFERENCE'} OfferStatus */
/** @typedef {TradeOffer & {referenceTotal:number,tick:number,status:OfferStatus}} OfferRow */
/** @typedef {{offers:number,lastTick:number}} OfferContact */
/** @typedef {{version:number,indexHash:string,contacts:Record<string,OfferContact>,recent:OfferRow[]}} NegotiationLedger */
/** @typedef {import('./npc-autonomy.js').NPCState & {rulesetId:string,wallets:Record<string,Record<string,number>>,socialEvidence?:import('./social-contracts.js').SocialLedger,negotiationEvidence?:NegotiationLedger}} NegotiationState */
