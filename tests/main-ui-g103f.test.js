import test from 'node:test';
import assert from 'node:assert/strict';
import {renderOwned,syncMarkup} from '../src/ui/render-stability.js';
import {captureRecentPlayerTurn} from '../src/ai/host-turn.js';
import {sameCombatArea} from '../src/source-systems/combat-location.js';
import {weaponDamageBonus} from '../src/source-systems/equipment-combat.js';
test('G103F-01 owned renderer skips unchanged keys and retries failed builds',()=>{
 const node={innerHTML:''};let calls=0;
 assert.equal(renderOwned(node,'a',()=>{calls++;}),true);
 assert.equal(renderOwned(node,'a',()=>{calls++;}),false);
 assert.throws(()=>renderOwned(node,'b',()=>{throw Error('failed');}),/failed/);
 assert.equal(renderOwned(node,'b',()=>{calls++;}),true);assert.equal(calls,2);
 assert.equal(syncMarkup(node,'<p>new</p>'),true);assert.equal(node.innerHTML,'<p>new</p>');
 assert.equal(syncMarkup(node,'<p>new</p>'),false);
});
test('G103F-02 malformed tail index rejected; bounded latest user still captured',async()=>{
 const host={kind:'tauritavern',chatId:'x',storage:{handle:{history:{tail:async()=>({messages:[{role:'user',content:'wait 2'}],startIndex:'3'})}}}};
 await assert.rejects(captureRecentPlayerTurn(host),/CHAT_HISTORY_UNAVAILABLE/);
 host.storage.handle.history.tail=async()=>({messages:[{role:'user',content:'wait 2'},{role:'assistant',content:'response'}],startIndex:3});
 const anchor=await captureRecentPlayerTurn(host);assert.equal(anchor.userIndex,3);assert.equal(anchor.text,'wait 2');
});
test('G103F-03 equipment absence and explicit same-area combat boundary',()=>{
 assert.equal(weaponDamageBonus({actors:{}}),null);
 assert.equal(sameCombatArea({locationId:'A'},{locationId:'A'}),false);
 assert.equal(sameCombatArea({locationId:'A',areaId:'B'},{locationId:'A',areaId:'B'}),true);
 assert.equal(sameCombatArea({locationId:'A',areaId:'B'},{locationId:'A',areaId:'C'}),false);
});
