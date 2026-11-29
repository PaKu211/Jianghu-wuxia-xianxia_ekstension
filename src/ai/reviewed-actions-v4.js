/** Explicit creator edits have their own versioned vocabulary. The player
 * chooses the campaign's agent mode; a proposal cannot change that setting. */
export const GM_V4_FIELDS=Object.freeze({
 CREATOR_NPC_PROFILE:Object.freeze(['npcId','realmId','abilities']),
 CREATOR_NPC_VITALS:Object.freeze(['npcId','hp','qi']),
 CREATOR_ITEM:Object.freeze(['itemId','operation','quantity']),
 CREATOR_CURRENCY:Object.freeze(['currency','operation','amount']),
 CREATOR_RESOURCE:Object.freeze(['resource','operation','amount']),
 CREATOR_RESTORE:Object.freeze([]),
 CREATOR_DEFINE_ITEM:Object.freeze(['itemId','description','slot','bonuses','quantity']),
 CREATOR_DEFINE_NPC:Object.freeze(['npcId','name','role','description']),
 CREATOR_DEFINE_ABILITY:Object.freeze(['abilityId','name','description','effect','amount','qiCost','cooldown']),
 CREATOR_QUEST_DEFINE:Object.freeze(['questId','title','description','objectives','rewardStones'])
});
/** @typedef {keyof typeof GM_V4_FIELDS} CreatorActionKind */
/** @param {unknown} kind @returns {kind is CreatorActionKind} */
export const isV4Action=kind=>typeof kind==='string'&&Object.hasOwn(GM_V4_FIELDS,kind);
/** @typedef {{origin?:unknown,actorId?:unknown,gmSchema?:unknown,kind?:unknown}} V4Provenance */
/** @param {V4Provenance|null|undefined} command */
export const reviewedV4=command=>command?.origin==='gm-reviewed'&&command.actorId==='pc_001'&&command.gmSchema===4&&isV4Action(command.kind);
