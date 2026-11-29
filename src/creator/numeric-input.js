/** Exact decimal integer input at Creator entry points, before Number can round
 * away a fractional part. Domain ranges and sign rules stay in their reducers.
 * This is NOT a save/replay validator or a general JSON numeric policy.
 * @param {string} text @returns {number} */
export function parseCreatorNumericText(text){
 const raw=text.trim(),m=/^-?(?:(\d+)(?:\.(\d+))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(raw);
 if(!m)return NaN;
 const n=Number(raw);if(!Number.isSafeInteger(n)||Object.is(n,-0))return NaN;
 const fraction=m[2]??m[3]??'',digits=(m[1]??'')+fraction;
 if(!/[1-9]/.test(digits))return 0;
 const exponent=Number(m[4]??'0');if(!Number.isSafeInteger(exponent))return NaN;
 const scale=fraction.length-exponent;
 if(scale>0&&(scale>digits.length||/[1-9]/.test(digits.slice(-scale))))return NaN;
 return n;
}
/** Advance past one JSON value. The source was already accepted by JSON.parse.
 * Iterative skipping avoids recursion on nested, unrelated input.
 * @param {string[]} tokens @param {number} i */
function skip(tokens,i){
 if(tokens[i]!=='{'&&tokens[i]!=='[')return i+1;
 let depth=1;for(i++;i<tokens.length;i++){if(tokens[i]==='{'||tokens[i]==='[')depth++;else if(tokens[i]==='}'||tokens[i]===']')depth--;if(!depth)return i+1;}return tokens.length;
}
/** Return the effective property (last occurrence, as in JSON.parse).
 * @param {string[]} tokens @param {number} start @param {string} key */
function property(tokens,start,key){
 if(tokens[start]!=='{')return -1;
 let found=-1;for(let i=start+1;i<tokens.length&&tokens[i]!=='}';){const name=JSON.parse(tokens[i]),value=i+2;if(name===key)found=value;i=skip(tokens,value);if(tokens[i]===',')i++;}return found;
}
/** Inspect only the raw numeric tokens at relevant V4 payload paths. Non-number
 * values are left to the existing typed validators. Strings, other commands,
 * quantities (separate patch), and historical events are untouched.
 * @param {string} source @param {unknown} kind @returns {string|null} */
export function creatorNumericTokenError(source,kind){
 if(kind!=='CREATOR_CURRENCY'&&kind!=='CREATOR_RESOURCE'&&kind!=='CREATOR_DEFINE_ITEM'&&kind!=='CREATOR_NPC_VITALS'&&kind!=='CREATOR_QUEST_DEFINE'&&kind!=='CREATOR_DEFINE_ABILITY')return null;
 const tokens=source.match(/"(?:[^"\\]|\\[\s\S])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],:]|true|false|null/g)??[];
 const payload=property(tokens,property(tokens,0,'action'),'payload');
 /** @param {number} i */
 const bad=i=>i>=0&&/^-?\d/.test(tokens[i]??'')&&!Number.isSafeInteger(parseCreatorNumericText(tokens[i]));
 if(kind==='CREATOR_CURRENCY'||kind==='CREATOR_RESOURCE')return bad(property(tokens,payload,'amount'))?'CREATOR_AMOUNT_INVALID':null;
 if(kind==='CREATOR_NPC_VITALS')return bad(property(tokens,payload,'hp'))||bad(property(tokens,payload,'qi'))?'NPC_COMBAT_EDIT_INVALID':null;
 if(kind==='CREATOR_QUEST_DEFINE')return bad(property(tokens,payload,'rewardStones'))?'QUEST_STUDIO_DEFINITION_INVALID':null;
 if(kind==='CREATOR_DEFINE_ABILITY')return bad(property(tokens,payload,'amount'))||bad(property(tokens,payload,'qiCost'))?'STUDIO_ABILITY_DEFINITION_INVALID':null;
 const bonuses=property(tokens,payload,'bonuses');if(tokens[bonuses]!=='[')return null;
 for(let i=bonuses+1;i<tokens.length&&tokens[i]!==']';){if(bad(property(tokens,i,'value')))return 'CREATOR_ITEM_BONUSES_INVALID';i=skip(tokens,i);if(tokens[i]===',')i++;}
 return null;
}

/** Inspect only authored quest objective counts and custom technique cooldown.
 * Call AFTER envelope and typed payload validation so legacy schema/domain error
 * precedence stays unchanged. Effective properties use JSON.parse last-key
 * semantics, including escaped keys and overwritten arrays. No other action,
 * numeric field, historical receipt or cast reducer is changed.
 * @param {string} source @param {unknown} kind @returns {string|null} */
export function creatorAuthoredTimingTokenError(source,kind){
 if(kind!=='CREATOR_QUEST_DEFINE'&&kind!=='CREATOR_DEFINE_ABILITY')return null;
 const tokens=source.match(/"(?:[^"\\]|\\[\s\S])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],:]|true|false|null/g)??[];
 const payload=property(tokens,property(tokens,0,'action'),'payload');
 /** @param {number} i */
 const bad=i=>i>=0&&/^-?\d/.test(tokens[i]??'')&&!Number.isSafeInteger(parseCreatorNumericText(tokens[i]));
 if(kind==='CREATOR_DEFINE_ABILITY')return bad(property(tokens,payload,'cooldown'))?'STUDIO_ABILITY_DEFINITION_INVALID':null;
 const objectives=property(tokens,payload,'objectives');if(tokens[objectives]!=='[')return null;
 for(let i=objectives+1;i<tokens.length&&tokens[i]!==']';){if(bad(property(tokens,i,'count')))return 'QUEST_STUDIO_DEFINITION_INVALID';i=skip(tokens,i);if(tokens[i]===',')i++;}
 return null;
}
