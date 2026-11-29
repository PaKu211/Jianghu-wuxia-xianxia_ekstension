/** Session-scoped, non-authoritative presentation preferences. Closed enum only;
 * arbitrary text cannot enter the narrator prompt through this API. */
export const NARRATIVE_OPTIONS=Object.freeze({
 tone:Object.freeze({default:'',grounded:'grounded',lyrical:'lyrical',humorous:'light humor',solemn:'solemn'}),
 focus:Object.freeze({default:'',character:'character moments',exploration:'exploration',daily:'daily life',cultivation:'cultivation'}),
 pacing:Object.freeze({default:'',slow:'unhurried',balanced:'balanced',fast:'concise progression'}),
 latitude:Object.freeze({default:'',player:'player-led',collaborative:'collaborative flavor',surprise:'optional surprises'})
});
/** @typedef {{tone:keyof typeof NARRATIVE_OPTIONS.tone,focus:keyof typeof NARRATIVE_OPTIONS.focus,pacing:keyof typeof NARRATIVE_OPTIONS.pacing,latitude:keyof typeof NARRATIVE_OPTIONS.latitude}} NarrativePreferences */
/** @param {unknown} v @returns {NarrativePreferences|null} */
export function parseNarrativePreferences(v){
 if(!v||typeof v!=='object'||Object.getPrototypeOf(v)!==Object.prototype||Object.keys(v).length!==4)return null;
 const row=/** @type {Record<string,unknown>} */(v);
 for(const key of /** @type {(keyof NarrativePreferences)[]} */(Object.keys(NARRATIVE_OPTIONS))){const value=row[key];if(!Object.hasOwn(row,key)||typeof value!=='string'||!Object.hasOwn(NARRATIVE_OPTIONS[key],value))return null;}
 return {tone:/** @type {NarrativePreferences['tone']} */(row.tone),focus:/** @type {NarrativePreferences['focus']} */(row.focus),pacing:/** @type {NarrativePreferences['pacing']} */(row.pacing),latitude:/** @type {NarrativePreferences['latitude']} */(row.latitude)};
}
/** @param {unknown} v */
export function narrativePreferenceLine(v){const p=parseNarrativePreferences(v);if(!p)return '';
 const terms=[NARRATIVE_OPTIONS.tone[p.tone],NARRATIVE_OPTIONS.focus[p.focus],NARRATIVE_OPTIONS.pacing[p.pacing],NARRATIVE_OPTIONS.latitude[p.latitude]].filter(Boolean);
 return terms.length?'\nStyle preference: '+terms.join(', ')+'. Flavor only; respect player, mode, evidence and engine outcomes.':'';
}
