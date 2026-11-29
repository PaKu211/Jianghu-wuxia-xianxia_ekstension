import {test} from 'node:test';
import assert from 'node:assert/strict';
import {captureRecentPlayerTurn,requireSamePlayerTurn} from '../src/ai/host-turn.js';
const host=()=>({kind:'sillytavern',chatId:'chat-a',context:{chat:[
 {is_user:true,mes:'meditasi',send_date:'now'},
 {is_user:false,mes:'Narrator speaks',swipe_id:0}
]}});
test('HT-T01 last user turn is read-only and produces stable anchor',async()=>{
 const h=host(),a=await captureRecentPlayerTurn(h),b=await captureRecentPlayerTurn(h);
 assert.equal(a.text,'meditasi');assert.equal(a.signature,b.signature);
 assert.equal(await requireSamePlayerTurn(h,a),true);
});
test('HT-T02 editing source user text invalidates anchor',async()=>{
 const h=host(),a=await captureRecentPlayerTurn(h);h.context.chat[0].mes='wait 3 ticks';
 await assert.rejects(requireSamePlayerTurn(h,a),/CHAT_ANCHOR_CHANGED/);
});
test('HT-T03 assistant swipe changes invalidate proposed action',async()=>{
 const h=host(),a=await captureRecentPlayerTurn(h);h.context.chat[1].swipe_id=1;
 await assert.rejects(requireSamePlayerTurn(h,a),/CHAT_ANCHOR_CHANGED/);
});
test('HT-T04 changed chat ID fails even for identical content',async()=>{
 const h=host(),a=await captureRecentPlayerTurn(h);h.chatId='chat-b';
 await assert.rejects(requireSamePlayerTurn(h,a),/CHAT_ANCHOR_CHANGED/);
});
test('HT-T05 newly appended messages invalidate anchor',async()=>{
 const h=host(),a=await captureRecentPlayerTurn(h);h.context.chat.push({is_user:false,mes:'second narrator'});
 await assert.rejects(requireSamePlayerTurn(h,a),/CHAT_ANCHOR_CHANGED/);
});
test('HT-T06 no silent truncation of unsafe long messages',async()=>{
 const h=host();h.context.chat[0].mes='X'.repeat(601);
 await assert.rejects(captureRecentPlayerTurn(h),/CHAT_ACTION_TOO_LONG/);
});
test('HT-T07 sparse window and missing user fail closed',async()=>{
 const h=host();h.context.chat=[{is_user:false,mes:'hello'}];
 await assert.rejects(captureRecentPlayerTurn(h),/CHAT_NO_USER_TURN/);
 h.context.chat=[null];await assert.rejects(captureRecentPlayerTurn(h),/CHAT_HISTORY_INCOMPLETE/);
});
test('HT-T08 TauriTavern backend tail is preferred to window',async()=>{
 const h=host();h.kind='tauritavern';h.context.chat=[null];
 let calls=0;h.storage={handle:{history:{tail:async ({limit})=>{calls++;assert.equal(limit,24);return {startIndex:80,messages:[{role:'user',mes:'wait 2 ticks',swipe_id:0}]};}}}};
 const a=await captureRecentPlayerTurn(h);
 assert.equal(a.text,'wait 2 ticks');assert.equal(calls,1);
 assert.equal(await requireSamePlayerTurn(h,a),true);
});
test('HT-T09 TauriTavern backend failures are not silently downgraded',async()=>{
 const h=host();h.kind='tauritavern';h.storage={handle:{history:{tail:async()=>{throw Error('BACKEND_OFFLINE')}}}};
 await assert.rejects(captureRecentPlayerTurn(h),/BACKEND_OFFLINE/);
});
test('HT-T10 source anchor covers previous assistant messages in bounded tail',async()=>{
 const h=host(),a=await captureRecentPlayerTurn(h);
 h.context.chat[1].mes='Revised previous assistant response';
 await assert.rejects(requireSamePlayerTurn(h,a),/CHAT_ANCHOR_CHANGED/);
});
