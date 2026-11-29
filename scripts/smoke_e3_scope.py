#!/usr/bin/env python3
"""E3 adventure module scope/input probe in Chromium; no native-host claim."""
import functools
import http.server
import json
import os
import pathlib
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


server = http.server.ThreadingHTTPServer(
    ("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT))
)
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
errors = []
try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            headless=True,
            executable_path=os.environ.get("JH_CHROMIUM", "/usr/bin/chromium"),
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
        page = browser.new_page(viewport={"width": 390, "height": 850})
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(f"http://127.0.0.1:{server.server_port}/")
        result = page.evaluate(
            """async () => {
 const [{initialState},{apply},{canonical,hashObject},{getCharacterStart},
  {firstLessonView,FIRST_LESSON_TEACHER,FIRST_LESSON_OPPONENT},
  {npcPositionAt},{routeWithinLocation},{mountAdventure}]=await Promise.all([
  import('/src/core/rulesets.js'),import('/src/core/kernel.js'),
  import('/src/core/crypto.js'),import('/src/source-systems/character-starts.js'),
  import('/src/world/first-lesson.js'),import('/src/world/npc-autonomy.js'),
  import('/src/world/geography.js'),import('/src/ui/adventure.js')]);
 const assert=(condition,message)=>{if(!condition)throw Error(message);};
 let state=await initialState({campaignId:'e3-scope-same-campaign'}),commits=0;
 const run=async(kind,payload={})=>{
  const command={campaignId:state.campaignId,branchId:state.branchId,
   commandId:`e3_scope_${state.revision}_${kind}`,expectedRevision:state.revision,
   actorId:'pc_001',origin:'manual-ui',kind,payload};
  const result=await apply(state,command);
  assert(result.ok,`${kind}: ${result.code}`);state=result.nextState;commits++;
 };
 const atNPC=async name=>{
  for(let attempt=0;attempt<8;attempt++){
   const pos=npcPositionAt(name,state.logicalTick,{seed:state.seed});
   assert(pos.locationId===state.actors.pc_001.locationId,'Unexpected NPC location');
   const route=routeWithinLocation(pos.locationId,state.actors.pc_001.areaId,pos.areaId);
   assert(route,'No authored NPC area route');
   for(const toArea of route.slice(1))await run('MOVE_AREA',{toArea});
   if(npcPositionAt(name,state.logicalTick,{seed:state.seed}).areaId!==state.actors.pc_001.areaId)continue;
   if(!state.npcMemory?.contacts?.[name])await run('MEET_NPC',{name});
   if(npcPositionAt(name,state.logicalTick,{seed:state.seed}).areaId===state.actors.pc_001.areaId)return;
  }
  throw Error(`NPC could not be met: ${name}`);
 };
 const preset=getCharacterStart('White Jade Initiate');
 const creationPayload={storyStart:preset.name,displayName:'Scope Probe',
  traits:[...preset.requiredTraits,...preset.suggestedTraits],skills:[],
  attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},
  locationId:preset.locationId,areaId:preset.areaId};
 await run('CHARACTER_CREATE',creationPayload);
 await atNPC(FIRST_LESSON_TEACHER);await run('FIRST_LESSON_ACCEPT');await run('FIRST_LESSON_STUDY');
 await atNPC(FIRST_LESSON_OPPONENT);await run('SPAR_TRAINING',{opponent:FIRST_LESSON_OPPONENT});
 await atNPC(FIRST_LESSON_TEACHER);
 assert(firstLessonView(state).phase==='RETURN_TO_LIANG','Fixture must be ready for declaration');
 assert(state.wallets.pc_001.spirit_stones===0,'Fixture must retain zero starting funds');
 const before=canonical(state),initialHash=await hashObject(state),calls=[],groups=[];
 document.body.replaceChildren();const root=document.createElement('div');document.body.append(root);
 let release;
 const pending=new Promise(resolve=>release=resolve);
 const panel=mountAdventure(root,{onAction:async(kind,payload)=>{calls.push({kind,payload});await pending;}});
 const input=root.querySelector('[data-dao]'),button=root.querySelector('[data-adventure-action="lesson-step"]');
 const refresh=(scopeKey,busy=false)=>panel.refresh({state,busy,scopeKey});
 const enter=value=>{input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));};
 const expectDisabled=(value,label)=>{enter(value);assert(button.disabled,`Should reject ${label}`);};
 refresh('sillytavern/chat-A');assert(calls.length===0,'Mount or refresh dispatched an action');
 enter('Draft from chat A');assert(!button.disabled,'Valid draft should enable declaration');
 refresh('sillytavern/chat-A');assert(input.value==='Draft from chat A','Same chat lost its draft');
 refresh('sillytavern/chat-B');
 assert(input.value===''&&button.disabled,'Different chat with identical campaign/branch retained draft');
 enter('Draft from chat B');refresh('tauritavern/chat-B');
 assert(input.value===''&&button.disabled,'Different host with identical chat/campaign retained draft');
 groups.push({case:'same_campaign_cross_chat_and_cross_host_reset',pass:true});

 enter('Preserved local draft');refresh('tauritavern/chat-B',true);
 assert(input.value==='Preserved local draft'&&button.disabled,'Busy refresh changed draft or enabled action');
 button.dispatchEvent(new MouseEvent('click',{bubbles:true}));
 assert(calls.length===0,'Synthetic busy click dispatched an action');
 refresh('tauritavern/chat-B');assert(!button.disabled,'Ready action did not re-enable');
 panel.refresh({state:null,busy:false,scopeKey:'tauritavern/chat-B'});
 assert(input.value===''&&button.disabled,'Empty chat retained Dao or enabled declaration');
 refresh('tauritavern/chat-B');
 groups.push({case:'same_chat_preservation_busy_and_empty_chat_guards',pass:true});

 for(const [value,label] of [['','empty'],['   ','whitespace'],['x'.repeat(81),'81 UTF-16 units'],
  ['bad\\u0001label','ASCII control'],['bad\\u007flabel','DEL'],['bad\\u2028label','Unicode line separator'],
  ['bad\\u2029label','Unicode paragraph separator'],['😀'.repeat(41),'82 UTF-16 units']])expectDisabled(value,label);
 for(const value of ['x'.repeat(80),'😀'.repeat(40),'  A patient path  ']){
  enter(value);assert(!button.disabled,'Valid bounded Dao was blocked');
 }
 assert(calls.length===0,'Input validation dispatched an action');
 groups.push({case:'bounded_dao_matches_kernel_text_domain',pass:true});

 enter('  Captured intent  ');button.click();
 assert(calls.length===1&&calls[0].kind==='FIRST_LESSON_COMPLETE','Declaration did not submit once');
 enter('Changed after click');refresh('sillytavern/chat-C');
 assert(calls[0].payload.dao==='Captured intent','Submitted payload changed with later draft or scope');
 assert(input.value==='','Chat C retained prior draft');release();await pending;
 assert(canonical(state)===before&&(await hashObject(state))===initialHash,'Rendering/input mutated campaign state');
 groups.push({case:'immutable_trimmed_action_snapshot_and_read_only_render',pass:true});

 enter('Detached intent');root.remove();button.click();
 assert(calls.length===1,'Detached control dispatched an action');document.body.append(root);
 groups.push({case:'detached_control_rejected',pass:true});

 const literal='<img src=x onerror=window.__e3Injected=1>';
 await run('FIRST_LESSON_COMPLETE',{dao:literal});refresh('sillytavern/chat-C');
 assert(root.querySelector('[data-part="lesson-note"]').textContent.includes(literal),'Completed Dao was not rendered literally');
 assert(root.querySelectorAll('img').length===0&&window.__e3Injected===undefined,'Dao created executable HTML');
 assert(state.sourceSystems.inventory['Jianghu Survival Jade']===1,'Completion duplicated Jade');
 assert(calls.length===1,'Completed render dispatched an extra action');
 groups.push({case:'completed_dao_text_render_and_single_jade',pass:true});
 const fixture={successfulCommits:commits,zeroInitialSkills:true,initialStones:0,
  finalStones:state.wallets.pc_001.spirit_stones,phase:firstLessonView(state).phase,stateHash:await hashObject(state)};

 const assertOutsideAcademy=label=>{
  const prior=canonical(state);refresh(`sillytavern/${label}`);
  assert(firstLessonView(state).phase==='AVAILABLE','Outside fixture must have an unfinished lesson');
  assert(!root.querySelector('[data-part="lesson-card"]').hidden,'Outside lesson explanation was hidden');
  assert(root.querySelector('[data-part="dao-label"]').hidden,'Outside academy exposed Dao declaration');
  for(const key of ['lesson-move','lesson-meet','lesson-wait','lesson-step']){
   const control=root.querySelector(`[data-adventure-action="${key}"]`);
   assert(control.hidden&&control.disabled,`Outside academy exposed ${key}`);
   control.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  }
  assert(root.querySelector('[data-part="lesson-route"]').textContent.includes('no return route to White Jade Academy'),
   'Outside academy implied an available Atlas route');
  assert(root.querySelector('[data-part="lesson-result"]').textContent.includes('Restore a backup'),
   'Outside academy omitted recovery guidance');
  assert(!root.querySelector('[data-part="body"]').hidden&&!root.querySelector('[data-learning-skill]').disabled,
   'Unreachable quest blocked unrelated adventure activities');
  assert(canonical(state)===prior&&calls.length===1,'Unreachable lesson controls dispatched or mutated state');
 };
 state=await initialState({campaignId:'e3-scope-legacy-attachment'});
 await run('SOURCE_ATTACH',{storyStart:'White Jade Initiate',traits:[],skills:[]});
 await run('SOURCE_ASSIGN_ATTRIBUTES',{attributes:{...creationPayload.attributes}});
 await run('SOURCE_ENABLE_PROGRESSION');
 assert(!state.characterStart&&state.actors.pc_001.locationId==='Amber Brew Village','Legacy fixture was relocated');
 assertOutsideAcademy('legacy-outside-academy');
 groups.push({case:'unreachable_legacy_source_lesson_guidance',pass:true});
 state=await initialState({campaignId:'e3-scope-departed-unfinished'});
 await run('CHARACTER_CREATE',structuredClone(creationPayload));await run('CHARACTER_DEPART');
 assert(state.characterJourney&&state.actors.pc_001.locationId==='Amber Brew Village','Departure fixture failed');
 assertOutsideAcademy('departed-without-lesson');
 groups.push({case:'unreachable_departed_lesson_guidance',pass:true});
 return {suite:'E3_ADVENTURE_SCOPE_MODULE',pass:true,environment:'Chromium isolated DOM with real ESM modules',
  nativeHost:false,provider:false,viewport:{width:390,height:850},groups,fixture,totalFixtureCommits:commits,
  limits:['This probe does not claim native host acceptance or AI provider behavior.','Callback scope persistence is tested by the host integration suite, separately from this isolated module.']};
} """
        )
        assert not errors, errors
        print(json.dumps(result, indent=2, ensure_ascii=False), flush=True)
        browser.close()
finally:
    server.shutdown()
    server.server_close()
    thread.join(timeout=2)
