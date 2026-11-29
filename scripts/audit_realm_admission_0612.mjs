/** Owner-only audit. Never import this module into the public runtime. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {WORLD_EXPEDITION_LOCATIONS as L,WORLD_EXPEDITION_LINKS as links,planWorldExpedition,worldRealmAdmission} from '../src/world/world-exploration.js';
import {isTriggerCondition,matchesTriggerConditions,triggerFrame} from '../src/world/trigger-conditions.js';
import * as Q from '../src/world/trigger-quest-catalog.js';
import {AUTHORED_EVENT_CATALOG} from '../src/world/authored-event-catalog.js';
import {npcPositionAt} from '../src/world/npc-autonomy.js';
const bytes=readFileSync(new URL('../worldpack/New World.json',import.meta.url));
const sha=createHash('sha256').update(bytes).digest('hex'),w=JSON.parse(bytes);
assert.equal(sha,'c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072');
const names=['Trial Gateway','Gorge of Rebirth','Boundary Waystation','Abyssal Market','Mount Hua Peak'];
const locations=names.map(name=>{const l=w.locations[name],region=w.regions[l.region],runtime=L[name];assert.equal(region.realm,runtime.realm);assert.equal(runtime.region,l.region);return {id:`locations[${JSON.stringify(name)}]`,region:l.region,realm:region.realm,entryArea:runtime.entryArea,areas:Object.keys(l.areas??{}),routeFromMountHua:planWorldExpedition('Mount Hua Peak',name),publicDescription:l.basicInfo};});
assert.equal(L['Gorge of Rebirth'].realm,'Earth Realm');assert.equal(L['Trial Gateway'].realm,'Earth Realm');assert.equal(L['Boundary Waystation'].realm,'Mortal Realm');
assert.equal(planWorldExpedition('Mount Hua Peak','Gorge of Rebirth'),null);assert.equal(planWorldExpedition('Mount Hua Peak','Trial Gateway'),null);assert.equal(planWorldExpedition('Boundary Waystation','Gorge of Rebirth'),null);assert.equal(planWorldExpedition('Boundary Waystation','Trial Gateway'),null);assert.equal(planWorldExpedition('Mount Hua Peak','Boundary Waystation').ticks,412);
assert.ok(links.every(e=>L[e.from].realm===L[e.to].realm));assert.equal(w.locations['Ascension Road'],undefined);
const ids=['qw_bt_earth_realm_trial','realmroad_advisory_097','Ascend Earth Immortal','Realm Step - Earth Immortal','qw_delve_trial_gateway','Delve - Trial Gateway_objective_1','Imperial Road Crisis_objective_1',"Demon Lord's Wrath - Reach the Boundary_objective_3"];
const triggers=ids.map(id=>{const t=w.triggerDefinitions[id];assert.ok(t,id);return {id,conditions:t.conditions,conditionInterpreterSupport:t.conditions.map(isTriggerCondition),effectTypes:t.effects.map(e=>e.type)};});
const q=w.triggerDefinitions.qw_bt_earth_realm_trial;
assert.ok(q.conditions.some(c=>c.type==='player-traits'&&c.value==='Dao Seeking'));
assert.ok(q.conditions.some(c=>c.type==='party-location'&&c.value==='Gorge of Rebirth'));
assert.ok(q.conditions.some(c=>c.type==='story'&&c.query.includes('narrative preparedness')));
assert.throws(()=>matchesTriggerConditions(q.conditions,triggerFrame('Gorge of Rebirth',999)),/TRIGGER_CONDITION_UNSUPPORTED/);
assert.ok(w.worldLore['trial-of-ascension'].text.includes('Peak Dao Seeking'));
assert.deepEqual(w.traits['Earth Immortal'].unlockedBy,['Dao Seeking']);
const questIds=['Breakthrough - The Earth Realm Trial','Delve - Trial Gateway','Imperial Road Crisis',"Demon Lord's Wrath - Reach the Boundary"];
const quests=questIds.map(id=>{const q=w.quests[id];assert.ok(q,id);return {id,location:q.questLocation,source:q.questSource,objectives:Object.keys(q.objectives),completionCondition:q.completionCondition,activeObjectiveId:q.activeObjectiveId};});
const catalogRules=Object.entries(Q).filter(([,v])=>Array.isArray(v)).flatMap(([,v])=>v);
assert.ok(!catalogRules.some(r=>questIds.includes(r.quest?.id)));assert.ok(!AUTHORED_EVENT_CATALOG.some(r=>['nq_delve_trial_gateway','the-gorge-goes-silent','seal-crack-mount-hua'].includes(r.id)));
assert.equal(w.npcs['Trial Warden Kang'].currentLocation,'Trial Gateway');assert.equal(w.npcs['Trial Warden Kang'].currentArea,'Trial Entrance');
const warden=npcPositionAt('Trial Warden Kang',0);assert.equal(warden.locationId,'Trial Gateway');assert.equal(warden.areaId,'Trial Entrance');
const admission=worldRealmAdmission({actors:{pc_001:{locationId:'Boundary Waystation'}}},'Earth Realm');assert.equal(admission.ready,false);assert.equal(admission.crossingSupported,false);
console.log(JSON.stringify({status:'PASS_AUDIT_BLOCKED_IMPLEMENTATION',worldSha256:sha,locations,triggers,quests,objectiveTriggers:['Breakthrough - The Earth Realm Trial_objective_11','Delve - Trial Gateway_objective_11',"Demon Lord's Wrath - Reach the Boundary_objective_11"].map(id=>({id,conditions:w.questTriggers[id].conditions,effects:w.questTriggers[id].effects.map(x=>({type:x.type,questId:x.questId,objectiveId:x.objectiveId}))})),
  lore:['worldLore["trial-of-ascension"]','worldLore["cultivation-realms"]','realms["Mortal Realm"]','realms["Earth Realm"]'],
  eventContracts:['nq_delve_trial_gateway','nq_demon_lord_boundary_escape','the-gorge-goes-silent'].map(id=>({id,title:w.narrativeEvents[id].title,completionEffects:w.narrativeEvents[id].onCompleteEffects.map(x=>({type:x.type,value:x.value}))})),
  trialWarden:{sourceId:'npcs["Trial Warden Kang"]',location:warden.locationId,area:warden.areaId,publicRole:'Reads aspirants\' foundation and delivers trial verdict; not an executable admission receipt.'},
  actualRoute:planWorldExpedition('Mount Hua Peak','Boundary Waystation'),independentEarthRoute:planWorldExpedition('Boundary Temple','Gorge of Rebirth'),earthInternalTrialRoute:planWorldExpedition('Gorge of Rebirth','Trial Gateway'),admission,links:links.length,
  conclusions:['Gorge and Trial Gateway are both mapped Earth Realm; no mapped Mortal entrance to either. Ascension Road is mentioned but not a mapped node.','Dao Seeking trait and preparedness are authored conditions, peak Dao Seeking is lore, level 97-100 advisory is not admission. Ascend effects depend on story assertions, not mechanical trial/transport receipts.','The Gateway delve and Trial of Ascension are not interchangeable; the delve has distinct objectives/completion and no admission effects.','Boundary Waystation is reachable in Mortal Realm, but no named paired destination or admission contract for the visitor corridor. Imperial Road Crisis and Demon Lord escape are their own authored quests, not general crossing permissions.','Existing higher cultivation can change rank by local policy; it does not change map realm or prove an authored Trial. Independent Earth starts are not crossings.','Current reviewed quest and event catalogs exclude the required realm trial/gateway/waystation quest and events. No new policy, command, quest, reward, dialogue, crossing, teleport, or event closure added.'],fallback:'Clean dependency installation from a verified pre-existing npm cache; add owner-only audit and runtime regression guards, no new gameplay policy.'},null,2));
