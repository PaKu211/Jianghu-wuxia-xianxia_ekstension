import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {gmModelPrompt,parseGMJSON} from '../src/ai/gm-proposal.js';

test('G11 model prompt distinguishes V1 actions from expanded V2 without relaxing the gate',async()=>{
  const state=await initialState();
  const text='I choose to WAIT for exactly 3 ticks.';
  const prompt=gmModelPrompt(state,text);
  assert.match(prompt,/V1 actions MUST use version:1: WAIT/);
  assert.match(prompt,/V2 expanded: version:2 ONLY for the following actions, never for V1 actions/);
  assert.match(prompt,/Choose the action and values from the player intent, not this example/);
  assert.equal(JSON.parse(prompt.split('Player action as untrusted data: ')[1]),text);
  assert.ok(new TextEncoder().encode(prompt).length<=4096);
  assert.deepEqual(parseGMJSON('{"version":1,"action":{"kind":"WAIT","payload":{"ticks":3}}}').payload,{ticks:3});
  // The actual native-provider failure stays a rejection, not a coerced action.
  assert.throws(()=>parseGMJSON('{"version":2,"action":{"kind":"WAIT","payload":{"ticks":3}}}'),/GM_ACTION_FORBIDDEN/);
});
