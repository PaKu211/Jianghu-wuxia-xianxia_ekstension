#!/usr/bin/env python3
"""Publish reviewed objective IDs and neutral summaries, never private story queries."""
import pathlib, hashlib, json, sys
root=pathlib.Path(__file__).resolve().parents[1]
raw=(root/'worldpack/New World.json').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072'
w=json.loads(raw)
reviewed=[
 ('Tournament Champion Road','prepare_ryu','win_the_championship','Prepare Ryu for the bout','Resolve the championship'),
 ('Spirit Grain Blight','examine_the_blight','save_the_basin','Examine the blight with Farmer Soo-Jin','Resolve the basin harvest crisis'),
 ('Jade Throne Imperial Exam','find_the_leak','keep_the_exam_fair','Investigate the examination leak','Preserve examination integrity'),
 ('Alliance Conspiracy - The Whisper in the Tavern','ask_ryeon','hear_ryeon_confirm','Ask Beggar King Ryeon about the rumor','Resolve the conversation with Ryeon'),
 ('The Tea That Remembers','taste_the_tea','decide_the_memory','Study the sealed tea','Decide what to do about the memory'),
 ('The Thirteenth Petal','examine_the_tree','identify_the_grave','Examine the unusual tree','Identify the grave'),
]
expanded=[
 ('Spirit Vein Divine Stone','hear_gwang_dol','decide_the_stones','Hear Miner Gwang-Dol','Decide the fate of the stones'),
 ("The Demon Pagoda's Whisper",'investigate_the_wards','settle_the_master','Investigate the pagoda wards','Resolve the imprisoned master’s fate'),
 ('Frontier Siege','hold_the_wall','resolve_the_seal_flaw','Defend the frontier wall','Resolve the seal flaw'),
 ('Poison Antidote Emergency','gather_ingredients','brew_and_treat','Gather the antidote ingredients','Brew and treat the patient'),
]
rows=[]
for name,first,second,a,b in reviewed+expanded:
 q=w['quests'][name]
 assert q['activeObjectiveId']==first and list(q['objectives'])==[first,second]
 assert q['objectives'][first]['status']=='active' and q['objectives'][second]['status']=='hidden'
 assert q['completionCondition']['type']=='story' and not q.get('onCompleteEffects')
 rows.append(dict(id=name,objectives=[dict(id=first,label=a),dict(id=second,label=b)]))
farm=w['quests']['Spirit Grain Blight']
assert all(s in farm['questStatement'] for s in ['breed grain resistant','purify the fields','cultivate something adapted'])
assert w['npcs']['Farmer Soo-Jin']['currentLocation']=='Everspring Gardens'
assert 'Spirit Stones' in farm['questDesignBrief']
data=json.dumps(rows[:len(reviewed)],separators=(',',':'),ensure_ascii=True)
extra=json.dumps(rows[len(reviewed):],separators=(',',':'),ensure_ascii=True)
full=json.dumps(rows,separators=(',',':'),ensure_ascii=True)
out='''/** Reviewed public objective IDs, not source story conditions or completion effects. */
/** @typedef {{id:string,objectives:readonly {id:string,label:string,eventId?:string}[]}} ResolutionRule */
/** @template T @param {T} v @returns {T} */
function freeze(v){if(v&&typeof v==='object'){for(const child of Object.values(v))freeze(child);Object.freeze(v);}return v;}
'''+f'export const RESOLUTION_CATALOG_HASH={json.dumps(hashlib.sha256(data.encode()).hexdigest())};\n/** @type {{readonly ResolutionRule[]}} */\nexport const RESOLUTION_CATALOG=freeze({data});\n'
out+=f'export const RESOLUTION_EXPANDED_HASH={json.dumps(hashlib.sha256(full.encode()).hexdigest())};\n/** @type {{readonly ResolutionRule[]}} */\nexport const RESOLUTION_EXPANSION=freeze({extra});\n'
# A separately activated generation. Preserve previous byte hashes and rule sets.
qid='Delve - Permafrost Ruins'
ids=['explore_the_ruins','press_the_deep','flee_the_thaw']
events=['nq_delve_permafrost_exploration','nq_delve_permafrost_thaw','nq_delve_permafrost_escape']
q=w['quests'][qid]
assert q['activeObjectiveId']==ids[0] and list(q['objectives'])==ids
assert [q['objectives'][i]['status'] for i in ids]==['active','hidden','hidden']
assert q['completionCondition']=={'type':'narrative-event-completed','eventId':events[-1]}
assert all(e in w['narrativeEvents'] for e in events)
for i in range(2):
 assert w['narrativeEvents'][events[i]]['onCompleteEffects']==[
  {'type':'narrative-event-start','eventId':events[i+1]},
  {'type':'quest-objective-complete','questId':qid,'objectiveId':ids[i]},
  {'type':'quest-objective-reveal','questId':qid,'objectiveId':ids[i+1]}]
assert not w['narrativeEvents'][events[-1]]['onCompleteEffects']
# IDs only: reviewed policy executes its own bounded effects, never raw source prose/effects.
expedition=[dict(id=qid,objectives=[dict(id=i,label=l,eventId=e) for i,l,e in zip(ids,['Explore the ruins','Press deeper into the ruins','Return to safety'],events)])]
extra3=json.dumps(expedition,separators=(',',':'),ensure_ascii=True)
full3=json.dumps(rows+expedition,separators=(',',':'),ensure_ascii=True)
out+=f'export const RESOLUTION_EXPEDITION_HASH={json.dumps(hashlib.sha256(full3.encode()).hexdigest())};\n/** @type {{readonly ResolutionRule[]}} */\nexport const RESOLUTION_EXPEDITIONS=freeze({extra3});\n'
qid='Beast Tide Rising'; q=w['quests'][qid]; event='nq_bt_rising'; oid='witness_the_wrongness'
assert q['activeObjectiveId']==oid and list(q['objectives'])==[oid] and q['objectives'][oid]['status']=='active'
assert q['completionCondition']=={'type':'narrative-event-completed','eventId':event}
assert w['narrativeEvents'][event]['onCompleteEffects']==[{'type':'quest-progress','questId':qid}]
field=[dict(id=qid,objectives=[dict(id=oid,label='Witness the unusual migration and assist the Beast Hall',eventId=event)])]
extra4=json.dumps(field,separators=(',',':'),ensure_ascii=True)
full4=json.dumps(rows+expedition+field,separators=(',',':'),ensure_ascii=True)
out+=f'export const RESOLUTION_FIELD_HASH={json.dumps(hashlib.sha256(full4.encode()).hexdigest())};\n/** @type {{readonly ResolutionRule[]}} */\nexport const RESOLUTION_FIELD_EVENTS=freeze({extra4});\n'
p=root/'src/world/quest-resolution-catalog.js' 
if '--check' in sys.argv:assert p.read_text()==out,'RESOLUTION_CATALOG_DRIFT'
else:p.write_text(out)
print('Verified ten story quests, Permafrost and one field-event quest, twenty-four objective IDs; no raw authored effects executed.')
