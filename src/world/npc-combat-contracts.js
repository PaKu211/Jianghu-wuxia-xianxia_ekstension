/** Branch-local encounter data; the actor ledger owns mutable HP/Qi. */
/** @typedef {{name:string,kind:'authored'|'custom'|'scenario',realmId:string,level:number,tier:string,multiplier:number,edits:number}} NpcBinding */
/** @typedef {{npcId:string,stakes:'duel'|'hostile',startedRevision:number,rounds:number}} NpcEncounter */
/** @typedef {{npcId:string,encounterRevision:number,revision:number,tick:number,outcome:'kill'|'yield'|'defeat'|'retreat',rewardCreated:boolean}} NpcOutcome */
/** @typedef {{encounterRevision:number,revision:number,tick:number,locationId:string,areaId:string|null,rarity:number,stones:number,xp:number,materialId:string,materialQuantity:number,itemId:string|null,claimedRevision:number|null}} NpcReward */
/** @typedef {{npcId:string,revision:number,roll:import('../core/event-contracts.js').RollReceipt|null,damage:number,action:'strike'|'blocked'|'none'}} NpcReply */
/** @typedef {{format:'jianghu-npc-combat-v1',sourceHash:string,enabledRevision:number,bindings:Record<string,NpcBinding>,active:NpcEncounter|null,lastOutcome:NpcOutcome|null,lastReply:NpcReply|null,rewards:Record<string,NpcReward>,frontier?:import('./quest-resolution.js').FrontierDefense,beastFirstHunt?:BeastFirstHuntLedger,tactics?:NpcTacticsLedger,social?:NpcSocialLedger,party?:NpcPartyLedger,roster?:NpcRosterLedger,cultivation?:NpcCultivationLedger,resources?:NpcResourceLedger,activity?:NpcActivityLedger,goals?:NpcGoalsLedger,story?:NpcStoryLedger}} NpcCombatLedger */
/** @typedef {{npcCombat?:NpcCombatLedger}} NpcCombatProjection */
export {};
/** @typedef {'physical'|'qi'|'guard'|'heal'} NpcTacticKind */
/** @typedef {{npcId:string,revision:number,tick:number,kind:'strike'|'technique'|'guard'|'heal'|'yield'|'blocked',ability:string|null,qiCost:number,damage:number,healed:number}} NpcTacticDecision */
/** @typedef {{duels:number,hostile:number,firstKills:number,lastRevision:number,lastOutcome:NpcOutcome['outcome'],lastStakes:NpcEncounter['stakes']}} NpcCombatMemory */
/** @typedef {{policy:'jianghu-npc-tactics-v1',enabledRevision:number,cooldowns:Record<string,Record<string,number>>,guard:{npcId:string,ability:string,capacity:number,expiresAt:number}|null,lastDecision:NpcTacticDecision|null,memory:Record<string,NpcCombatMemory>}} NpcTacticsLedger */
/** @typedef {{policy:'jianghu-npc-social-v1',enabledRevision:number,enabledTick:number,lastHostile:Record<string,{revision:number,tick:number}>,apologies:Record<string,{count:number,revision:number,tick:number}>,reports:Record<string,{witnessId:string,locationId:string,areaId:string|null,revision:number,reportedAt:number,publicAt:number,mediatedRevision:number|null,mediatedAt:number|null,witnessed?:true}>,witnesses?:{enabledRevision:number,enabledTick:number}}} NpcSocialLedger */
/** @typedef {{attackerId:string,targetId:string,kind:NpcTacticDecision['kind'],ability:string|null,qiCost:number,damage:number,healed:number,roll:import('../core/event-contracts.js').RollReceipt|null}} NpcGroupAction */
/** @typedef {{enemyIds:string[],companionId:string|null,startedRevision:number,status:'active'|'victory'|'retreat'|'defeat',rounds:number,outcomes:Record<string,NpcOutcome>,guards:Record<string,NonNullable<NpcTacticsLedger['guard']>>,lastRound:{revision:number,tick:number,actions:NpcGroupAction[]}|null}} NpcGroupEncounter */
/** @typedef {{policy:'jianghu-npc-group-v1',enabledRevision:number,encounter:NpcGroupEncounter|null}} NpcPartyLedger */
/** @typedef {{revision:number,tick:number,fromTick:number,locationId:string,areaId:string,arenaId:string,targetId:string,companionId:string}} BeastFirstHuntTrack */
/** @typedef {{revision:number,tick:number,outcome:'kill'|'yield'|'retreat'|'defeat',groupStatus:'victory'|'retreat'|'defeat',playerAlive:boolean,companionAlive:boolean}} BeastFirstHuntTerminal */
/** @typedef {{revision:number,tick:number,companionId:string}} BeastFirstHuntTrust */
/** @typedef {{startedRevision:number,companionId:string,terminal:BeastFirstHuntTerminal|null,trust:BeastFirstHuntTrust|null}} BeastFirstHuntAttempt */
/** @typedef {{policy:'beast-bond-first-hunt-v1',sourceHash:string,mapHash:string,journeyAcceptedRevision:number,track:BeastFirstHuntTrack,attempts:BeastFirstHuntAttempt[]}} BeastFirstHuntLedger */

/** @typedef {{policy:'jianghu-npc-roster-v1',enabledRevision:number,members:Record<string,{joinedRevision:number,joinedTick:number}>,profiles:Record<string,{realmId:string,abilities:string[],revision:number}>}} NpcRosterLedger */

/** @typedef {{baseLevel:number,level:number,progress:number,sessions:number,windows:number,credit:number,failures:number,enrolledRevision:number,enrolledTick:number,changedRevision:number,changedTick:number,active:boolean,lastSessionTick:number|null,lastBreakthrough:{tick:number,revision:number,success:boolean,roll:import('../core/event-contracts.js').RollReceipt}|null}} NpcTraining */
/** @typedef {{policy:'jianghu-npc-training-v1',enabledRevision:number,enabledTick:number,records:Record<string,NpcTraining>}} NpcCultivationLedger */

/** @typedef {{received:number,returned:number,consumed:number}} NpcResourceHolding */
/** @typedef {{policy:'jianghu-npc-resources-v1',enabledRevision:number,enabledTick:number,holdings:Record<string,Record<string,NpcResourceHolding>>,foundation:Record<string,{attempts:number,revision:number,tick:number,success:boolean,roll:import('../core/event-contracts.js').RollReceipt}>}} NpcResourceLedger */

/** @typedef {{active:boolean,enrolledRevision:number,enrolledTick:number,changedRevision:number,changedTick:number,credit:number,windows:number,harvested:number,lastHarvestTick:number|null,epochHarvests:number,herbsSold:number,pillsBought:Record<string,number>}} NpcActivityRecord */
/** @typedef {{policy:"jianghu-npc-activity-v1",enabledRevision:number,enabledTick:number,records:Record<string,NpcActivityRecord>,pool:{epoch:number,used:number}|null,market?:NpcPeerMarket}} NpcActivityLedger */

/** @typedef {{tick:number,buyer:string,seller:string,itemId:string,locationId:string,areaId:string|null,observed?:boolean}} NpcPeerReceipt */
/** @typedef {{policy:"jianghu-npc-peer-market-v1",enabledRevision:number,enabledTick:number,receipts:NpcPeerReceipt[],agreements?:NpcPeerAgreements}} NpcPeerMarket */

/** @typedef {{id:string,buyer:string,seller:string,itemId:string,locationId:string,areaId:string|null,revision:number,tick:number,status:'offered'|'completed'|'refused'|'interrupted'|'cancelled',closed:null|{revision:number,tick:number,reason:string}}} NpcPeerAgreement */
/** @typedef {{buyer:string,seller:string,itemId:string,count:number}} ArchivedPeerTrade */
/** @typedef {{version:1,enabledRevision:number,throughRevision:number,throughTick:number,counts:Record<'completed'|'refused'|'interrupted'|'cancelled',number>,trades:ArchivedPeerTrade[]}} AgreementArchive */
/** @typedef {{enabledRevision:number,enabledTick:number,records:NpcPeerAgreement[],archive?:AgreementArchive}} NpcPeerAgreements */

/** @typedef {"ambitious"|"industrious"|"cautious"} NpcPersonality */
/** @typedef {{mode:"legacy"|"rest"|"gather"|"cultivate"|"balanced",target:number,revision:number,tick:number,personality?:NpcPersonality,personalityPolicy?:"jianghu-npc-personality-v1"}} NpcGoal */
/** @typedef {{npcId:string,mode:NpcGoal['mode'],target:number,sourceRevision:number,sourceTick:number,completedRevision:number,completedTick:number}} NpcGoalCompletion */
/** @typedef {{policy:'jianghu-npc-social-intelligence-v1',enabledRevision:number,enabledTick:number,completions:NpcGoalCompletion[],awareness?:NpcAwareness}} NpcSocialIntelligence */
/** @typedef {{policy:"jianghu-npc-goals-v1",enabledRevision:number,enabledTick:number,records:Record<string,NpcGoal>,intelligence?:NpcSocialIntelligence}} NpcGoalsLedger */

/** @typedef {'goal'|'grievance'|'report'} NpcStoryKind */
/** @typedef {{kind:NpcStoryKind,npcId:string,sourceRevision:number,mode:NpcGoal['mode']|null,target:number|null,openedRevision:number,openedTick:number,status:'open'|'resolved'|'superseded'|'abandoned',closedRevision:number|null,closedTick:number|null}} NpcStoryThread */
/** @typedef {{policy:'jianghu-story-threads-v1',enabledRevision:number,enabledTick:number,threads:Record<string,NpcStoryThread>,arcs?:NpcStoryArcLedger}} NpcStoryLedger */

/** @typedef {{threadId:string,joinedRevision:number,joinedTick:number}} NpcStoryArcMember */
/** @typedef {{createdRevision:number,createdTick:number,members:NpcStoryArcMember[],status:'open'|'resolved'|'mixed'|'interrupted'|'abandoned',closedRevision:number|null,closedTick:number|null}} NpcStoryArc */
/** @typedef {{policy:'jianghu-story-arcs-v1',enabledRevision:number,enabledTick:number,records:Record<string,NpcStoryArc>}} NpcStoryArcLedger */

/** @typedef {{tick:number,workerId:string,holderId:string,holderHarvestTick:number,observed:boolean}} NpcContention */
/** @typedef {{policy:"jianghu-npc-awareness-v1",enabledRevision:number,enabledTick:number,contentions:NpcContention[]}} NpcAwareness */
