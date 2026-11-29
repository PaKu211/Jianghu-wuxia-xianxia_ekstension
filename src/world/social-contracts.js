/** Shared structural projections; no new persisted fields. */
/** @typedef {'NPC_PRESENCE'|'FACTION_PRESENCE'} PulseKind */
/** @typedef {{id:string,tick:number,kind:PulseKind,regionId:string,locationId:string,areaId:string,name:string}} Pulse */
/** @typedef {{version:number,indexHash:string,lastPulseTick:number,entries:Pulse[]}} PulseLedger */
/** @typedef {'greeting'|'local_guidance'|'trade'|'audience'} SocialTopic */
/** @typedef {'ACKNOWLEDGED'|'WILL_DISCUSS'|'DEFERRED'|'NOT_IN_ROLE'|'WILL_CONSIDER'} SocialResponse */
/** @typedef {{approaches:number,lastTick:number,lastTopic:SocialTopic,lastResponse:SocialResponse}} SocialContact */
/** @typedef {{name:string,tick:number,topic:SocialTopic,response:SocialResponse}} SocialRow */
/** @typedef {{version:number,indexHash:string,mapHash:string,contacts:Record<string,SocialContact>,recent:SocialRow[]}} SocialLedger */
/** @typedef {{pulse:Pulse,holders:Record<string,number>}} Report */
/** @typedef {{pulseId:string,from:string,to:string,tick:number,channel:'PLAYER_REPORT'|'SIMULATED_LOCAL_RELAY'}} ReportRow */
/** @typedef {{version:number,indexHash:string,mapHash:string,reports:Report[],recent:ReportRow[]}} InformationLedger */
/** @typedef {'PENDING'|'INVITED'|'DECLINED'|'KEPT'|'MISSED'} AppointmentStatus */
/** @typedef {{requestedAt:number,decisionAt:number,deadline:number,familiarity:number,trust:number,status:AppointmentStatus,resolvedAt:number|null}} Appointment */
/** @typedef {{kept:number,missed:number,appointment:Appointment}} RelationshipContact */
/** @typedef {{version:number,indexHash:string,enabledAt:number,contacts:Record<string,RelationshipContact>}} RelationshipLedger */
/** @typedef {import('./life.js').LifeState & {worldPulse?:PulseLedger,informationEvidence?:InformationLedger,socialEvidence?:SocialLedger,npcRelationships?:RelationshipLedger,factionPatronage?:{records:Record<string,{support:number}>}}} SocialState */
/** @typedef {import('./npc-autonomy.js').NPCState & {branchId?:string,worldPulse?:PulseLedger}} PulseState */
/** @typedef {{name:string,role:string,faction?:string}} SocialNPC */
/** @typedef {import('./world-contracts.js').WorldCommand} WorldCommand */
