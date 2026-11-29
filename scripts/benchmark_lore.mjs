/** Reproducible local CPU benchmark. This is NOT an API-token or device benchmark. */
import {readFileSync,writeFileSync} from 'node:fs';
import {initialState} from '../src/core/rulesets.js';
import {composeNarratorContext,conservativeTokenEstimate,prepareLoreLookup,selectPublicLore} from '../src/world/context.js';
const index=JSON.parse(readFileSync(new URL('../worldpack/context-index.json',import.meta.url),'utf8'));
const categories=['regions','locations','factions','npcs','worldLore','abilities','itemTypes'];
const oldMatching=(title,query)=>{
 if(!title||title.length<5)return false;
 const name=title.toLocaleLowerCase(),t=query.toLocaleLowerCase();if(t.includes(name))return true;
 const words=[...new Set(name.match(/[\p{L}\p{N}]+/gu)||[])].filter(w=>w.length>=4);
 if(words.length<2)return false;
 const hits=words.filter(w=>new RegExp(`(?:^|[^\\p{L}\\p{N}])${w}(?:$|[^\\p{L}\\p{N}])`,'u').test(t));
 return hits.length>=2&&hits.length/words.length>=.6;
};
function legacySelection(index,{query='',maxItems=3}={}){
 const out=[];
 for(const category of categories){
  for(const item of index[category]||[]){
   if(oldMatching(item.title,query)){out.push(item.title);if(out.length>=maxItems)return out;}
  }
 }
 return out;
}
const queries=['I approach Jade Throne City','I visit jade throne for medicine','Spirit Herb Market','Wudang Sect','Sealed God','The Black Tortoise Wastes',
 ...index.locations.filter((_,i)=>i%8===0).slice(0,48).map(x=>x.title)];
const mismatches=[];
for(const q of queries){
 const old=legacySelection(index,{query:q}),newResults=selectPublicLore(index,{query:q}).map(x=>x.title);
 if(JSON.stringify(old)!==JSON.stringify(newResults))mismatches.push({query:q,old,newResults});
}
if(mismatches.length)throw Error(`New lookup does not match legacy: ${JSON.stringify(mismatches.slice(0,2))}`);
prepareLoreLookup(index);
const bench=(fn,count=400)=>{
 for(let i=0;i<100;i++)fn(index,{query:queries[i%queries.length]});
 const start=performance.now();
 for(let i=0;i<count;i++)fn(index,{query:queries[i%queries.length]});
 return Math.round((performance.now()-start)*100)/100;
};
const oldMs=bench(legacySelection),newMs=bench(selectPublicLore),state=await initialState();
const after=composeNarratorContext(state,{index,budgetTokens:240});
const result={benchmark:'Local Node.js 22 lookup benchmark, not provider API tokens',iterations:400,querySetSize:queries.length,
  exactResultMismatches:mismatches.length,legacyFullScanMs:oldMs,indexedLookupMs:newMs,speedup:Math.round(oldMs/newMs*10)/10,
  defaultContextUnits:240,defaultContextUsedUnits:after.estimatedTokens,publicLoreSnippets:after.loreCount,
  contextIsLocal:true,apiCallsAdded:0,tokenBudgetMetric:'ceil(UTF-8 bytes/3): conservative proxy, not provider tokenizer'};
writeFileSync(new URL('../docs/LORE_LOOKUP_BENCHMARK_v0.5.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
