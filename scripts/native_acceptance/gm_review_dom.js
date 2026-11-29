/** Native harness-only readiness and click evidence. This observes public DOM;
 * it does not patch the extension, inspect private state or retry an action. */
function nativeGMState(expectedText=''){
 const q=selector=>document.querySelector(selector),control=id=>q('#'+id);
 let context=null,contextError=null,hostLoaderActive=null;
 try{context=globalThis.SillyTavern?.getContext?.()??null;if(typeof context?.loader?.active==='function')hostLoaderActive=context.loader.active().length;}catch(error){contextError=String(error);}
 const messages=Array.isArray(context?.chat)?context.chat:[];
 let latestPlayer=null;for(let i=messages.length-1;i>=0;i--)if(messages[i]?.is_user===true||messages[i]?.role==='user'){latestPlayer=messages[i];break;}
 const latestPlayerText=typeof latestPlayer?.mes==='string'?latestPlayer.mes:typeof latestPlayer?.content==='string'?latestPlayer.content:'';
 const buttons={};for(const id of ['jh-gm-from-chat','jh-gm-chat-review','jh-gm-propose','jh-gm-ai','jh-gm-contract','jh-gm-confirm','jh-gm-cancel','jh-gm-stop']){const node=control(id);buttons[id]={present:!!node,disabled:node?.disabled??true,effectivelyDisabled:node?.matches(':disabled')??true};}
 return {at:performance.now(),source:control('jh-gm-source')?.textContent??'',input:control('jh-gm-input')?.value??'',output:control('jh-gm-output')?.textContent??'',status:control('jianghu-status')?.textContent??'',hud:control('jianghu-state')?.textContent??'',buttons,proposeDisabled:buttons['jh-gm-propose'].disabled,effectivelyDisabled:buttons['jh-gm-propose'].effectivelyDisabled,importDisabled:buttons['jh-gm-from-chat'].disabled,importEffectivelyDisabled:buttons['jh-gm-from-chat'].effectivelyDisabled,creatorBusy:q('[data-creator-field=search]')?.disabled??null,panelHidden:control('jianghu-panel')?.hidden??true,chatId:String(context?.chatId??''),groupId:context?.groupId??null,hostLoaderActive,contextError,chatMessages:messages.length,latestPlayerText,latestPlayerMatchesExpected:latestPlayerText===expectedText,hasFocus:document.hasFocus(),visibilityState:document.visibilityState};
}
function nativeImportReadiness(expectedText,expectedRevision,expectedChatId){
 const before=nativeGMState(expectedText),revision=Number(expectedRevision);
 const revisionMatches=Number.isSafeInteger(revision)&&new RegExp('\\bRev\\s+'+revision+'\\b').test(before.hud);
 const chatMatches=before.chatId===String(expectedChatId);
 const ready=!before.panelHidden&&!before.importDisabled&&!before.importEffectivelyDisabled&&revisionMatches&&chatMatches&&before.latestPlayerMatchesExpected&&before.contextError===null&&(before.hostLoaderActive===null||before.hostLoaderActive===0);
 return {ready,revisionMatches,chatMatches,before};
}
function startNativePlayerImport(expectedText,expectedRevision,expectedChatId){
 const readiness=nativeImportReadiness(expectedText,expectedRevision,expectedChatId),before=readiness.before;
 if(!readiness.ready)return {...readiness,clickDelivered:false,observedClicks:0,after:before};
 const button=document.querySelector('#jh-gm-from-chat');let observedClicks=0;
 const observe=()=>observedClicks++;button.addEventListener('click',observe,{once:true,capture:true});
 button.scrollIntoView({block:'center'});button.click();button.removeEventListener('click',observe,true);
 // Import awaits the real host before changing DOM. This receipt proves one
 // delivered click; the caller must separately require exact imported content.
 return {...readiness,clickDelivered:observedClicks===1,observedClicks,after:nativeGMState(expectedText)};
}
function startNativeImportedReview(expectedText){
 const button=document.querySelector('#jh-gm-propose');
 const snapshot=()=>nativeGMState(expectedText);
 const before=snapshot(),ready=!!button&&!before.proposeDisabled&&!before.effectivelyDisabled&&before.source.startsWith('Imported player message')&&before.input===expectedText;
 if(!ready)return {ready:false,started:false,observedClicks:0,before,after:before};
 let observedClicks=0;const observe=()=>observedClicks++;button.addEventListener('click',observe,{once:true,capture:true});
 button.scrollIntoView({block:'center'});button.click();button.removeEventListener('click',observe,true);
 const after=snapshot();
 // A valid Review sets gmPending, clears the old result and disables Review
 // before its first await. Capture that transition in this same JS task.
 const started=observedClicks===1&&after.proposeDisabled&&after.output==='No proposal staged.'&&after.output!==before.output;
 return {ready:true,started,observedClicks,before,after};
}
