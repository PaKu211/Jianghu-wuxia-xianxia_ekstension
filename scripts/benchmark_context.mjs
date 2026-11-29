import {writeFileSync} from 'node:fs';
import {initialState} from '../src/core/rulesets.js';
import {composeNarratorContext,conservativeTokenEstimate} from '../src/world/context.js';
const s=await initialState();
// Exact alpha-0.2.0 state-projection format, evaluated on *this* same current fixture.
const names=Object.values(s.actors).slice(0,5).map(a=>`${a.displayName}: ${a.realmId}, HP ${a.hp}/${a.maxHp}, Qi ${a.qi}/${a.maxQi}`);
const v02=`[JIANGHU_STATE_READ_ONLY]\nMode: Balanced RPG\nLocation: ${s.actors.pc_001?.locationId??'unknown'}\nGame tick: ${s.logicalTick}\n${names.join('\n')}\nRules: Narrative is not authorized to change game state. Combat/cultivation results must come from the engine.\n[/JIANGHU_STATE_READ_ONLY]`;
const v03=composeNarratorContext(s,{budgetTokens:240}).text;
const bytes=t=>new TextEncoder().encode(t).byteLength;
const result={scope:'Single deterministic state fixture, not actual API usage',baseline:'v0.2 exact stateBrief format re-evaluated on v0.3 fixture',current:'v0.3 compact public-safe status with wallet and inventory',oldBytes:bytes(v02),newBytes:bytes(v03),bytesSaved:bytes(v02)-bytes(v03),percentSmaller:Math.round(10000*(bytes(v02)-bytes(v03))/bytes(v02))/100,oldConservativeTokenProxy:conservativeTokenEstimate(v02),newConservativeTokenProxy:conservativeTokenEstimate(v03),estimatedApiCallsAdded:0,tokenizer:'conservative UTF-8 bytes / 3, NOT provider tokenizer',defaultContextBudget:240,privateLoreIncluded:false};
writeFileSync(new URL('../docs/TOKEN_BENCHMARK_v0.3.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
