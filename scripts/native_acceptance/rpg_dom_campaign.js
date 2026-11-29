/** Test driver executed inside the real host WebView. It uses delivered DOM
 * controls and reads the real repository; it never patches prerequisite state.
 * The caller must select a fresh disposable host chat before running it. */
async function runNativeRpgCampaign(){
 const base='/scripts/extensions/third-party/jianghu-engine/src/';
 const {currentHost}=await import(base+'host/adapters.js');
 const {CampaignRepository}=await import(base+'core/repository.js');
 const {ChatBranchReconciler}=await import(base+'ai/chat-reconcile.js');
 const host=await currentHost(),repo=new CampaignRepository(host.storage),guard=new ChatBranchReconciler(repo,host.storage,host.chatId);
 const counts={},started=performance.now();
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 async function until(test,label,limit=45000){const end=performance.now()+limit;while(performance.now()<end){if(await test())return;await pause(40);}throw Error('RPG native wait: '+label+'; '+document.querySelector('#jianghu-status')?.textContent);}
 const read=async()=>guard.readActive();
 const q=selector=>{const node=document.querySelector(selector);if(!node)throw Error('Missing '+selector);return node;};
 function select(selector,value){const node=q(selector);node.value=value;if(node.value!==value)throw Error('Unknown option '+selector+' '+value);node.dispatchEvent(new Event('change',{bubbles:true}));}
 async function ready(revision){await until(()=>q('#jianghu-state').textContent.includes('Rev '+revision),'revision '+revision);await until(()=>!q('[data-rpg-select=ability]').disabled,'RPG controls ready');}
 async function click(selector,label){const old=await read(),button=q(selector);if(button.disabled)throw Error('Disabled '+label+': '+button.title);button.click();await ready(old.state.revision+1);counts[label]=(counts[label]??0)+1;return (await read()).state;}
 const action=name=>click('[data-rpg-action="'+name+'"]',name);
 async function travel(location,area){select('[data-rpg-select=destination]',location);select('[data-rpg-select=area]',area);for(let i=0;i<35;i++){const pc=(await read()).state.actors.pc_001;if(pc.locationId===location&&pc.areaId===area)return;await action('expedition-step');}throw Error('RPG native route did not terminate');}
 if(await read())throw Error('RPG native driver requires a fresh chat');
 q('#jh-character-setup').open=true;select('#jh-character-story','Hearth and Home');
 const name=q('#jh-character-name');name.value='Native RPG Wanderer';name.dispatchEvent(new Event('input',{bubbles:true}));
 const skills=[...document.querySelectorAll('#jh-character-skills select')];
 ['Spirit Brewing','Meditation','Qi Circulation'].forEach((value,index)=>{skills[index].value=value;skills[index].dispatchEvent(new Event('change',{bubbles:true}));});
 if(q('#jh-character-create').disabled)throw Error('RPG native creation unavailable');q('#jh-character-create').click();await ready(1);counts.CHARACTER_CREATE=1;
 q('#jh-rpg-adventure-panel').open=true;
 for(const name of ['enable-rpg','enable-curriculum','enable-abilities','enable-quests','enable-expeditions'])await action(name);
 select('[data-rpg-select=curriculum]','Beast Riding');await action('curriculum');await action('curriculum');
 await action('quest-brewing-preparation-step');
 for(let i=0;i<15;i++){if(q('[data-journey-chapter=brewing-preparation]').textContent.includes('ready to file'))break;await action('quest-brewing-preparation-next');if(i===14)throw Error('RPG preparation incomplete');}
 const beforeClaim=(await read()).state;await action('quest-brewing-preparation-step');const afterClaim=(await read()).state;
 if(JSON.stringify(beforeClaim.wallets)!==JSON.stringify(afterClaim.wallets)||JSON.stringify(beforeClaim.sourceSystems.inventory)!==JSON.stringify(afterClaim.sourceSystems.inventory))throw Error('Preparation falsely granted rewards');
 q('#jh-source-panel').open=true;
 for(const skill of ['Qi Circulation','Meditation']){select('#jh-source-practice-skill',skill);for(let i=0;i<3;i++)await click('#jh-source-practice','practice '+skill);}
 select('[data-rpg-select=ability]','Defensive Qi Circulation');await action('ability-learn');await action('ability-use');
 const beforeStone=(await read()).state;if(beforeStone.actors.pc_001.qi>=beforeStone.actors.pc_001.maxQi)throw Error('Technique did not spend Qi');
 await action('enable-recovery');await action('consume-stone');
 const stone=(await read()).state;if(stone.resourceRecovery.stonesConsumed!==1||stone.wallets.pc_001.spirit_stones!==beforeStone.wallets.pc_001.spirit_stones-1)throw Error('Stone not spent exactly once');
 q('#jh-config-panel').open=true;for(let i=0;i<3;i++)await click('#jh-actions [data-kind=WAIT]','WAIT');
 await travel('White Jade Academy','Lecture Hall');await travel('Stillwind Seclusion Cave','meditation-chamber');
 await action('seclusion-enter');await action('seclusion-hold');await action('seclusion-emerge');
 await travel('Amber Brew Village','cottage');
 await action('enable-world');await action('enable-npc-network');
 await action('enable-work');select('[data-rpg-select=work-job]','amber-brew-service');
 for(let i=0;i<20&&!q('[data-rpg-action=work-route]').disabled;i++)await action('work-route');
 if(!q('[data-rpg-action=work-meet]').disabled&&!q('[data-rpg-action=work-meet]').hidden)await action('work-meet');
 const beforePay=(await read()).state.wallets.pc_001.spirit_stones;
 await action('work-accept');await action('work-shift-long');
 if((await read()).state.wallets.pc_001.spirit_stones!==beforePay)throw Error('Work paid before collection');
 await action('work-collect');
 if((await read()).state.wallets.pc_001.spirit_stones!==beforePay+16||!q('[data-rpg-action=work-collect]').disabled)throw Error('Work payout not exactly once');
 select('[data-rpg-select=world-destination]','Cloud Recess Tavern');
 for(let i=0;i<50;i++){if((await read()).state.actors.pc_001.locationId==='Cloud Recess Tavern')break;await action('world-step');if(i===49)throw Error('Native public-world itinerary did not terminate');}
 if(Object.hasOwn((await read()).state.actors.pc_001,'areaId'))throw Error('Simple map invented an area');
 await action('world-survey');q('#jh-npc-panel').open=true;
 await click('#jh-local-roster button[data-npc="Auntie Dan-Bi"]','MEET_NPC');
 q('[data-rpg-select=game-mode]').closest('details').open=true;await action('mode-select');
 if((await read()).state.npcMemory.contacts['Auntie Dan-Bi']?.visits!==1)throw Error('Actual public NPC meeting missing');
 const row=await read(),audit=await repo.verifyReplay(row.state.branchId);if(!audit.ok||audit.stateHash!==row.stateHash)throw Error('RPG native replay mismatch');
 if(!q('[data-rpg-action=enable-higher]').disabled)throw Error('Immortal admission incorrectly unlocked');
 q('#jh-verify').click();await until(()=>q('#jianghu-status').textContent.includes('Replay verified'),'UI replay verified');
 const panel=q('#jianghu-panel');if(panel.scrollWidth>panel.clientWidth+1)throw Error('RPG native horizontal overflow');
 return {driver:'delivered DOM controls, actual host storage and semantic replay',revision:row.state.revision,logicalTick:row.state.logicalTick,stateHash:row.stateHash,counts,elapsedMs:performance.now()-started,preparationIsNotFullQuest:true,stoneConsumed:row.state.resourceRecovery.stonesConsumed,expeditionTrips:row.state.exploration.trips,worldTrips:row.state.worldExploration.trips,earnedWorkPay:row.state.worldWork.totalCollected,publicNpcMet:'Auntie Dan-Bi',mode:row.state.gameMode.name,ledgerFormats:{rpg:row.state.rpgProgression.format,curriculum:row.state.skillCurriculum.format,abilities:row.state.abilityEffects.format,quests:row.state.journeyQuests.format,exploration:row.state.exploration.format,recovery:row.state.resourceRecovery.format,world:row.state.worldExploration.format,npcMemory:row.state.npcMemory.version,work:row.state.worldWork.format},audit};
}

/** V2 creation must work with the host's real storage, including advanced realm
 * initialization and a source location that has no authored subareas. */
async function runNativeOriginCampaign(){
 const base='/scripts/extensions/third-party/jianghu-engine/src/';
 const {currentHost}=await import(base+'host/adapters.js');
 const {CampaignRepository}=await import(base+'core/repository.js');
 const {ChatBranchReconciler}=await import(base+'ai/chat-reconcile.js');
 const host=await currentHost(),repo=new CampaignRepository(host.storage),guard=new ChatBranchReconciler(repo,host.storage,host.chatId);
 const q=selector=>{const node=document.querySelector(selector);if(!node)throw Error('Missing '+selector);return node;};
 async function until(test,label){const end=performance.now()+45000;while(performance.now()<end){if(await test())return;await new Promise(resolve=>setTimeout(resolve,40));}throw Error('Origin native wait: '+label);}
 if(await guard.readActive())throw Error('Origin native driver requires a fresh chat');
 q('#jh-character-setup').open=true;const story=q('#jh-character-story');story.value='One Question, Prepared';story.dispatchEvent(new Event('change',{bubbles:true}));
 const name=q('#jh-character-name');name.value='Native Heaven Origin';name.dispatchEvent(new Event('input',{bubbles:true}));
 await until(()=>!q('#jh-character-create').disabled,'preview');
 if(!q('#jh-character-preview').textContent.includes('Extended opening'))throw Error('V2 preview disclosure missing');
 q('#jh-character-create').click();await until(()=>q('#jianghu-state').textContent.includes('Rev 1'),'creation');
 const origin=await guard.readActive(),s=origin.state,pc=s.actors.pc_001;
 if(s.characterStart.format!=='jianghu-character-start-v2'||pc.realmId!=='Heaven Immortal'||Object.hasOwn(pc,'areaId')||s.logicalTick!==0||Object.keys(s.sourceSystems.training).length)throw Error('Invalid V2 source origin');
 q('#jh-rpg-adventure-panel').open=true;
 for(const action of ['enable-world','enable-npc-network','world-survey']){
  await until(()=>!q('[data-rpg-select=ability]').disabled,'controls ready');const before=await guard.readActive(),button=q('[data-rpg-action="'+action+'"]');
  if(button.disabled)throw Error('Origin action disabled '+action+': '+button.title);button.click();await until(()=>q('#jianghu-state').textContent.includes('Rev '+(before.state.revision+1)),action);
 }
 const row=await guard.readActive(),audit=await repo.verifyReplay(row.state.branchId);
 if(!audit.ok||audit.stateHash!==row.stateHash)throw Error('Origin semantic replay failed');
 return {driver:'delivered V2 creation DOM and actual host storage',story:s.characterStart.storyStart??s.sourceSystems.storyStart,realm:pc.realmId,sourceLocation:pc.locationId,genesisHash:origin.stateHash,stateHash:row.stateHash,revision:row.state.revision,logicalTick:row.state.logicalTick,originFormat:s.characterStart.format,earnedTrainingAtGenesis:0,wholeLocation:true,audit};
}
