/** V3 adds explicit gameplay actions. Enabling a rules module remains manual.
 * No free grants, arbitrary state writes, or implicit story completion. */
export const GM_V3_FIELDS=Object.freeze(Object.fromEntries(Object.entries({
 CREATOR_QUEST_ACCEPT:['questId'],CREATOR_QUEST_CLAIM:['questId'],
 NPC_RECONCILE:['npcId'],NPC_CONFLICT_REPORT:['npcId','witnessId'],NPC_CONFLICT_MEDIATE:['npcId'],
 NPC_GOAL_SET:['npcId','mode','target'],NPC_STORY_FOLLOW:['threadId'],NPC_STORY_ABANDON:['threadId'],NPC_ARC_CREATE:['firstThreadId','secondThreadId'],NPC_ARC_ATTACH:['arcId','threadId'],NPC_ARC_ABANDON:['arcId'],
 NPC_ACTIVITY_START:['npcId'],NPC_ACTIVITY_PAUSE:['npcId'],NPC_ACTIVITY_TRADE:['npcId','direction','itemId','quantity'],
 NPC_RESOURCE_GIVE:['npcId','itemId','quantity'],NPC_RESOURCE_RETURN:['npcId','itemId','quantity'],NPC_RESOURCE_USE:['npcId','itemId'],NPC_FOUNDATION_ATTEMPT:['npcId'],
 NPC_TRAINING_START:['npcId'],NPC_TRAINING_PAUSE:['npcId'],
 NPC_PARTY_RECRUIT:['npcId'],NPC_PARTY_DISMISS:['npcId'],
 NPC_GROUP_BEGIN:['npcId','secondId','thirdId','companionId'],NPC_GROUP_FOCUS:['targetId'],
 NPC_COMBAT_BEGIN:['npcId','stakes'],NPC_COMBAT_STRIKE:['targetId'],NPC_COMBAT_RETREAT:[],NPC_COMBAT_YIELD:[],NPC_LOOT_CLAIM:['npcId'],
 STUDIO_OBSERVE:['name'],STUDIO_MEET:['npcId'],STUDIO_CAST:['abilityId'],STUDIO_CAST_TARGET:['abilityId','targetId'],
 SKILL_LEARN:['name'],REST_RECOVER:[],SPAR_TRAINING:['opponent'],WALK_LOCATION:['toLocation'],
 FIRST_LESSON_ACCEPT:[],FIRST_LESSON_STUDY:[],FIRST_LESSON_COMPLETE:['dao'],
 CURRICULUM_STUDY:['name'],CURRICULUM_TRAIN:['name'],
 RPG_SELECT_TRAIT:['name'],RPG_AWAKEN_PREPARE:[],RPG_AWAKEN:[],
 SECLUSION_ENTER:[],SECLUSION_ADVANCE:[],SECLUSION_HOLD:[],SECLUSION_EMERGE:[],
 JOURNEY_QUEST_ACCEPT:['questId'],JOURNEY_QUEST_CLAIM:['questId'],
 EXPEDITION_TRAVEL:['toLocation'],EXPEDITION_SURVEY:[],ABILITY_EXECUTE:['name'],
 WORLD_EXPEDITION_TRAVEL:['toLocation'],
 WORLD_EXPEDITION_SURVEY:[],
 WORLD_WORK_ACCEPT:['jobId'],WORLD_WORK_SHIFT:['ticks'],WORLD_WORK_COLLECT:[],
 RESOURCE_FULL_REST:[],RESOURCE_CONSUME_STONE:[],HIGHER_CULTIVATION_ADVANCE:[]
}).map(([kind,fields])=>[kind,Object.freeze(fields)])));
/** @param {unknown} kind */
export const isV3Action=kind=>typeof kind==='string'&&Object.hasOwn(GM_V3_FIELDS,kind);
/** @typedef {{origin?:unknown,actorId?:unknown,gmSchema?:unknown,kind?:unknown}} V3Provenance */
/** @param {V3Provenance|null|undefined} command */
export const reviewedV3=command=>command?.origin==='gm-reviewed'&&command.actorId==='pc_001'&&command.gmSchema===3&&isV3Action(command.kind);
/** Preserve E3's rejection of V2 and malformed manual provenance.
 * @param {V3Provenance|null|undefined} command */
export const manualOrReviewedV3=command=>!!command&&((command.origin==='manual-ui'&&!Object.hasOwn(command,'gmSchema'))||reviewedV3(command));
