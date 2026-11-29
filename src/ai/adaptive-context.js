/** Deterministic, read-only routing of trusted prompt sections. Player text is
 * only a relevance signal, never authority; do not discover allowed actions
 * by parsing user-controlled labels embedded in prompt strings. */
import {requireGM} from './gm-contracts.js';
export const GM_PROMPT_LIMIT=4096;
/** @typedef {{id:string,version:1|2|3|4,kinds:string[],text:string}} GMSection */
/** @typedef {(section:GMSection)=>void} SectionCollector */
/** @param {string} text */
export const gmPromptBytes=text=>new TextEncoder().encode(text).length;
/** @param {unknown} text @returns {'gameplay'|'creator'} */
export const gmPromptScope=text=>typeof text==='string'&&/^\s*(?:cheat|creator)\s*(?::|\s)/i.test(text)?'creator':'gameplay';
// Family-level routing only. English and Indonesian signals deliberately
// overlap (e.g. buy a pill); the model must not resolve ambiguity by guessing.
/** @type {Record<string,RegExp>} */
const ROUTES=Object.freeze({
 wait:/\b(?:wait|tunggu|menunggu|pass time|ticks?|giliran)\b/i,
 'cultivation-v1':/meditat|meditas|cultivat|kultivasi|breakthrough|tembus|circulat|sirkulasi/i,
 cultivation:/cultivat|kultivasi|breakthrough|advance|tembus/i,
 higher:/higher cultivation|kultivasi tinggi|breakthrough|tembus/i,
 attack:/attack|serang|strike|pukul|slash|sword|pedang/i,
 combat:/duel|fight|combat|lawan|tanding|serang|attack|strike|pukul|retreat|mundur|kabur|surrender|penyerahan|loot|orb|klaim/i,
 group:/group|party|kelompok|rombongan|focus|fokus|target|companion/i,
 'source-combat':/cast|teknik|ability|jurus|attack|serang|sword|pedang|barrier|ward|bind/i,
 ability:/cast|teknik|ability|jurus|barrier|ward|bind/i,
 studio:/cast|technique|jurus|teknik|meet|temui|bertemu|jumpa|observe|amati|activity|aktivitas|npc/i,
 roster:/party|recruit|dismiss|companion|rekrut|keluarkan|bergabung/i,
 'npc-story':/story|thread|cerita|alur|\barc\b|plot/i,
 'npc-arcs':/story|thread|cerita|alur|\barcs?\b|plot/i,
 'npc-goals':/goal|motivat|ambition|tujuan|motivasi|ambisi|priorit|personality|temperament|ambitious|industrious|cautious|kepribadian|watak|rajin|hati.hati/i,
 'npc-training':/training|cultivat|latihan|kultivasi/i,
 'npc-resource':/pill|transfer|inventory|foundation|pil|barang|material|breakthrough|give|beri|return|kembali/i,
 'work-trade':/work|herb|gather|forage|livelihood|kerja|panen|trade|jual|beli|\b(?:buy|sell|purchase)\b/i,
 'paid-work':/paid work|work shift|work pay|kerja|upah/i,
 purchase:/\b(?:buy|purchase|beli|membeli|shop)\b/i,
 shop:/\b(?:buy|purchase|beli|membeli|shop)\b/i,
 'use-item':/\b(?:use|consume|pakai|gunakan|konsumsi|minum|eat)\b/i,
 equipment:/equip|unequip|pasang|lepas|consume|konsumsi|minum|\b(?:use|pakai|gunakan)\b/i,
 recovery:/rest|recover|pulih|istirahat|sleep|tidur|stone|batu roh/i,
 conflict:/reconcil|apolog|damai|maaf|conflict|konflik|mediat|mediasi|report|lapor/i,
 social:/meet|temui|bertemu|jumpa|greet|sapa|bow|hormat|talk|bicara|audience|audiensi|guidance|observe|amati|trade|captain/i,
 'local-v2':/appointment|janji|gather|herb|herbal|craft|racik|pil|pill|sell|jual|contribut|sumbang|audiensi|audience/i,
 skill:/skill|belajar|learn|latih|train|practice/i,
 'source-training':/skill|belajar|learn|latih|train|practice/i,
 'learn-ability':/learn|belajar|ability|teknik|jurus/i,
 move:/move|pindah|bergerak|walk|jalan|travel|pergi|menuju/i,
 walk:/walk|jalan|pergi|menuju/i,
 travel:/travel|pergi|menuju|transit|ferry/i,
 expedition:/expedition|ekspedisi|jelajah|survey|survei/i,
 'world-expedition':/world|dunia|expedition|ekspedisi|jelajah|survey|survei/i,
 spar:/spar|tanding|practice/i,
 lesson:/lesson|pelajaran|dao/i,
 rpg:/trait|awak|seclu|seklu/i,
 journey:/journey|chapter|bab|quest|misi/i,
 'canon-quest':/quest|misi|mission/i,
 sidequest:/quest|misi|mission/i,
 'track-quest':/quest|misi|mission|track|lacak/i,
 jobs:/\bjob|contract|kontrak|pekerjaan|upah/i,
});
/** @param {{sections:GMSection[],playerText:string,base:string,tail:string,strategy:'adaptive'|'wide',scope:'gameplay'|'creator',active:boolean}} input */
export function selectGMSections({sections,playerText,base,tail,strategy,scope,active}){
 requireGM(gmPromptBytes(base+tail)<=GM_PROMPT_LIMIT,'GM_PROMPT_BUDGET_EXCEEDED');
 const matched=sections.filter(s=>ROUTES[s.id]?.test(playerText));
 // When a phrase has no known family, keep broad reviewed discovery rather
 // than pretending lexical routing understands arbitrary roleplay.
 const route=scope==='creator'?'creator':strategy==='wide'?'wide':matched.length?'focused':'discovery';
 const selected=route==='focused'?matched:sections;
 /** @param {GMSection} s */
 const score=s=>Number(ROUTES[s.id]?.test(playerText))*100+(active&&['combat','group'].includes(s.id)?20:0)+(s.version===3?5:0);
 const ordered=[...selected].sort((a,b)=>score(b)-score(a));
 /** @type {GMSection[]} */const included=[];
 let body='';
 for(const section of ordered){
  const next=`V${section.version} (version:${section.version}) ${section.id}: ${section.text}\n`;
  if(gmPromptBytes(base+body+next+tail)<=GM_PROMPT_LIMIT){body+=next;included.push(section);}
 }
 const prompt=base+body+tail;
 // Only static family kinds, never text or user labels, enter this allowlist.
 const allowedKinds=[...new Set(included.flatMap(s=>s.kinds))];
 return Object.freeze({strategy,scope,route,prompt,bytes:gmPromptBytes(prompt),limit:GM_PROMPT_LIMIT,included:Object.freeze(included.map(s=>s.id)),omitted:Object.freeze(sections.filter(s=>!included.includes(s)).map(s=>s.id)),allowedKinds:Object.freeze(allowedKinds)});
}
