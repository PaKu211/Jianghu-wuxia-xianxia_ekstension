/** Executed in the genuine host WebView after the caller opens a fresh chat.
 * Every mutation comes from delivered controls. Reads and replay use the actual
 * host repository. Agent requests are explicit local syntax, with no provider. */
async function runNativeCreatorCampaign(){
 const base='/scripts/extensions/third-party/jianghu-engine/src/';
 const {currentHost}=await import(base+'host/adapters.js');
 const {CampaignRepository}=await import(base+'core/repository.js');
 const {ChatBranchReconciler}=await import(base+'ai/chat-reconcile.js');
 const host=await currentHost(),repo=new CampaignRepository(host.storage),guard=new ChatBranchReconciler(repo,host.storage,host.chatId);
 const counts={},started=performance.now();
 const read=async()=>guard.readActive();
 const q=selector=>{const node=document.querySelector(selector);if(!node)throw Error('Missing '+selector);return node;};
 async function until(test,label){const end=performance.now()+45000;while(performance.now()<end){if(await test())return;await new Promise(resolve=>setTimeout(resolve,40));}throw Error('Creator native wait: '+label+'; '+q('#jianghu-status').textContent);}
 function fill(selector,value){const node=q(selector);node.value=String(value);node.dispatchEvent(new Event('input',{bubbles:true}));}
 function select(selector,value){const node=q(selector);node.value=value;if(node.value!==value)throw Error('Unknown option '+selector+' '+value);node.dispatchEvent(new Event('change',{bubbles:true}));}
 async function ready(revision){await until(()=>q('#jianghu-state').textContent.includes('Rev '+revision),'revision '+revision);await until(()=>!q('[data-creator-field=search]').disabled,'Creator controls ready');}
 async function click(selector,label){
  const old=await read(),button=q(selector);if(button.disabled||button.hidden)throw Error('Disabled '+label+': '+button.title);
  button.click();await ready(old.state.revision+1);const after=await read();counts[label]=(counts[label]??0)+1;
  if(label.startsWith('CREATOR_')&&after.state.logicalTick!==old.state.logicalTick)throw Error('Creator edit advanced game time');return after;
 }
 const action=(name,label)=>click('[data-creator-action="'+name+'"]',label);
 if(await read())throw Error('Creator native driver requires a fresh chat');
 q('#jh-character-setup').open=true;select('#jh-character-story','Hearth and Home');fill('#jh-character-name','Native Creator Wanderer');
 await until(()=>!q('#jh-character-create').disabled,'character preview');q('#jh-character-create').click();await ready(1);counts.CHARACTER_CREATE=1;
 q('#jh-creator-panel').open=true;
 fill('[data-creator-field=search]','Healing Qi Pill');select('[data-creator-select=item]','Healing Qi Pill');
 const initialPills=(await read()).state.sourceSystems.inventory['Healing Qi Pill']??0;
 fill('[data-creator-field=item-quantity]',10);await action('item','CREATOR_ITEM');
 if((await read()).state.sourceSystems.inventory['Healing Qi Pill']!==initialPills+10)throw Error('Catalog grant missing');
 select('[data-creator-select=currency]','spirit_stones');select('[data-creator-select=currency-operation]','set');fill('[data-creator-field=currency-amount]',1000000);await action('currency','CREATOR_CURRENCY');
 if((await read()).state.wallets.pc_001.spirit_stones!==1000000)throw Error('Money edit missing');
 q('#jh-rpg-adventure-panel').open=true;await click('[data-rpg-action=enable-rpg]','RPG_ENABLE');
 q('[data-creator-part=custom-panel]').open=true;
 const custom='Native Lucky <Sword>',description='<img src=x onerror=alert(1)> A harmless custom description.';
 fill('[data-creator-field=custom-name]',custom);fill('[data-creator-field=custom-description]',description);select('[data-creator-select=custom-slot]','weapon');
 select('.jh-creator-bonus select[aria-label="Bonus type"]','skill');select('.jh-creator-bonus select[aria-label="Bonus variable"]','Sword Art');fill('.jh-creator-bonus input',12);
 q('[data-creator-local=add-bonus]').click();
 select('.jh-creator-bonus:nth-child(2) select[aria-label="Bonus type"]','resource');select('.jh-creator-bonus:nth-child(2) select[aria-label="Bonus variable"]','Qi');fill('.jh-creator-bonus:nth-child(2) input',25);
 await action('define-item','CREATOR_DEFINE_ITEM');fill('[data-creator-field=search]',custom);select('[data-creator-select=item]',custom);
 const beforeEquip=(await read()).state.actors.pc_001.maxQi;await action('equip','SOURCE_EQUIP');
 const equipped=(await read()).state;
 if(equipped.sourceSystems.equipped.weapon!==custom||equipped.actors.pc_001.maxQi!==beforeEquip+25)throw Error('Custom numeric equipment effect missing');
 if(q('[data-creator-part=item-description]').textContent!==description||document.querySelector('#jh-creator-root img'))throw Error('Custom description interpreted as markup');
 select('[data-creator-select=resource]','hp');fill('[data-creator-field=resource-amount]',0);await action('resource','CREATOR_RESOURCE');
 if((await read()).state.actors.pc_001.alive)throw Error('HP zero did not mark character fallen');await action('restore','CREATOR_RESTORE');
 const revived=(await read()).state;if(!revived.actors.pc_001.alive||revived.actors.pc_001.hp!==revived.actors.pc_001.maxHp||revived.actors.pc_001.qi!==revived.actors.pc_001.maxQi)throw Error('Creator revive/recovery incomplete');
 q('[data-creator-part=agent-panel]').open=true;
 if(!q('[data-creator-local=agent-request]').disabled)throw Error('Agent edits unexpectedly enabled');
 select('[data-creator-select=agent-mode]','review');await action('config','CREATOR_CONFIG');
 fill('[data-creator-field=agent-request]','tambah item Healing Qi Pill x2');
 const beforeReview=await read();q('[data-creator-local=agent-request]').click();await until(()=>!q('#jh-gm-confirm').disabled,'review prepared');
 if((await read()).stateHash!==beforeReview.stateHash)throw Error('Review mode committed before confirmation');
 await click('#jh-gm-confirm','CREATOR_ITEM_REVIEWED');
 if((await read()).state.sourceSystems.inventory['Healing Qi Pill']!==initialPills+12)throw Error('Reviewed agent item edit missing');
 select('[data-creator-select=agent-mode]','auto');await action('config','CREATOR_CONFIG');
 fill('[data-creator-field=agent-request]','tambah 77 Spirit Stones');await click('[data-creator-local=agent-request]','CREATOR_CURRENCY_AUTO');
 if((await read()).state.wallets.pc_001.spirit_stones!==1000077)throw Error('Agent Auto did not commit the requested edit');
 // The old Review button remains a review even when the Creator setting is Auto.
 q('#jh-gm-panel').open=true;fill('#jh-gm-input','tambah 1 Spirit Stones');const beforeOldReview=await read();q('#jh-gm-propose').click();await until(()=>!q('#jh-gm-confirm').disabled,'ordinary review prepared');
 if((await read()).stateHash!==beforeOldReview.stateHash)throw Error('Ordinary review bypassed confirmation');q('#jh-gm-cancel').click();
 select('[data-creator-select=agent-mode]','off');await action('config','CREATOR_CONFIG');
 if(!q('[data-creator-local=agent-request]').disabled)throw Error('Agent disable did not take effect');
 const row=await read(),audit=await repo.verifyReplay(row.state.branchId);if(!audit.ok||audit.stateHash!==row.stateHash)throw Error('Creator semantic replay mismatch');
 q('#jh-refresh').click();await ready(row.state.revision);if((await read()).stateHash!==row.stateHash)throw Error('Creator refresh changed state');
 q('#jh-config-panel').open=true;q('#jh-verify').click();await until(()=>q('#jianghu-status').textContent.includes('Replay verified'),'UI replay verified');
 const panel=q('#jianghu-panel');if(panel.scrollWidth>panel.clientWidth+1)throw Error('Creator horizontal overflow');
 return {driver:'delivered Creator DOM controls, actual host storage and semantic replay',revision:row.state.revision,logicalTick:row.state.logicalTick,stateHash:row.stateHash,counts,elapsedMs:performance.now()-started,creativeEdits:row.state.creatorTools.editCount,customItem:custom,customQiBonus:25,escapedDescription:true,revive:true,agentReviewExplicitConfirm:true,agentAutoSingleClick:true,ordinaryReviewStillExplicit:true,agentFinalMode:row.state.creatorTools.agentMode,providerUsed:false,audit};
}
