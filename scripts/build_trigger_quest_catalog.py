#!/usr/bin/env python3
"""Compile reviewed source quest-init triggers into a public, closed data contract.
No scripts, regex, arbitrary story predicates, quest reward or completion effects.
"""
import hashlib,json,pathlib,sys,collections
ROOT=pathlib.Path(__file__).resolve().parents[1]
raw=(ROOT/'worldpack/New World.json').read_bytes(); w=json.loads(raw)
assert hashlib.sha256(raw).hexdigest()=='c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072'
# Preparation is an engine adaptation, not a claim that the authored objective is complete.
def survey(loc,area):return dict(kind='survey',location=loc,area=area,label='Survey '+loc+(' / '+area if area else ''))
def contact(name,loc):return dict(kind='contact',name=name,location=loc,label='Meet '+name)
reviewed=[
 ('qw_tourn_champion_road','Tournament Champion Road','A local tournament contender may need preparation.','prepare_ryu',[contact('Arena Champion Ryu','Heavenly Tournament Grounds'),survey('Heavenly Tournament Grounds','Grand Arena')]),
 ('qw_farm_blight','Spirit Grain Blight','A local report of failing grain merits investigation.','examine_the_blight',[contact('Farmer Soo-Jin','Everspring Gardens'),survey('Everspring Gardens','Garden of Ages')]),
 ('qw_jade_exam','Jade Throne Imperial Exam','Imperial examination notices are circulating in the market.','find_the_leak',[survey('Heavenly Market City','Main Bazaar'),survey('Heavenly Market City','Merchant Row')]),
 ('qw_alliance_conspiracy_whisper','Alliance Conspiracy - The Whisper in the Tavern','A rumor about the Trial of Ascension is circulating in the tavern.','ask_ryeon',[survey('Cloud Recess Tavern',None),contact('Beggar King Ryeon','Heavenly Market City')]),
 ('qh_the_tea_that_remembers','The Tea That Remembers','A local tea harvest has become the subject of a strange report.','taste_the_tea',[survey('Rice Paddy Terraces',None)]),
 ('qh_the_thirteenth_petal','The Thirteenth Petal','An unusual plum blossom is the subject of a local report.','examine_the_tree',[survey('Valley of Falling Petals',None)]),
]
# Opt-in expansion: only reviewed Mortal Realm story quests, not event-completion quests.
expanded=[
 ('qw_farm_divine_stone','Spirit Vein Divine Stone','A miner may need help considering a discovery.','hear_gwang_dol',[contact('Spirit Vein Miner Gwang-Dol','Spirit Vein Mine'),survey('Spirit Vein Mine','Mining Shaft')]),
 ('qw_demon_pagoda',"The Demon Pagoda's Whisper",'Reports of strange activity around the pagoda merit a local inspection.','investigate_the_wards',[survey('Shaolin Temple','Demon Pagoda'),survey('Shaolin Temple','Main Hall')]),
 ('qw_frontier_siege','Frontier Siege','The frontier garrison may need assistance preparing its defenses.','hold_the_wall',[contact('Captain Yeo-Ra Shingun','Ashen Frontier Fort'),survey('Ashen Frontier Fort','War Room')]),
 ('qw_poison_antidote_emergency','Poison Antidote Emergency','Local physicians may need help preparing an antidote.','gather_ingredients',[survey('Phantom Orchid Valley Headquarters','Inner Garden'),survey('Miasma Bog',None)]),
]
rows=[]
for tid,qid,hint,oid,objectives in reviewed+expanded:
 t=w['triggerDefinitions'][tid]; q=w['quests'][qid]; conditions=t['conditions']
 assert t['recurring'] is False and not t.get('script') and conditions
 assert all(set(c)=={'type','operator','value'} and ((c['type']=='game-tick' and c['operator']=='greaterThanOrEqual' and type(c['value']) is int and c['value']>=0) or (c['type'] in ('party-location','party-region') and c['operator']=='equals' and c['value'] in w['locations' if c['type']=='party-location' else 'regions'])) for c in conditions)
 effects=[e for e in t['effects'] if e['type']!='story']; assert effects==[{'type':'quest-init','value':qid,'operator':'set'}]
 assert q['name']==qid and q['status']=='hidden' and q['activeObjectiveId']==oid and oid in q['objectives']
 for o in objectives:
  loc=w['locations'][o['location']];areas=[a if isinstance(a,str) else a['name'] for a in loc.get('areas',[])]
  if o['kind']=='survey':assert (o['area'] in areas) if areas else o['area'] is None
  else:assert w['npcs'][o['name']]['currentLocation']==o['location']
 rows.append(dict(id=tid,conditions=conditions,effects=effects,quest=dict(id=qid,location=q['questLocation'],hint=hint,sourceObjectiveId=oid,preparation=objectives)))
data=json.dumps(rows[:len(reviewed)],ensure_ascii=True,separators=(',',':'))
extra=json.dumps(rows[len(reviewed):],ensure_ascii=True,separators=(',',':'))
full=json.dumps(rows,ensure_ascii=True,separators=(',',':'))
output='''/** Generated reviewed source rules. No raw scripts, private story beats or authored rewards. */
/** @typedef {import('./trigger-conditions.js').TriggerCondition} TriggerCondition */
/** @typedef {{type:'quest-init',operator:'set',value:string}} QuestInitEffect */
/** @typedef {{kind:'survey',location:string,area:string|null,label:string}|{kind:'contact',location:string,name:string,label:string}} Preparation */
/** @typedef {{id:string,conditions:readonly TriggerCondition[],effects:readonly QuestInitEffect[],quest:{id:string,location:string,hint:string,sourceObjectiveId:string,preparation:readonly Preparation[]},blockedByCompletedEvents?:readonly string[]}} TriggerQuestRule */
/** @template T @param {T} value @returns {T} */
function freeze(value){if(value&&typeof value==='object'){for(const v of Object.values(value))freeze(v);Object.freeze(value);}return value;}
'''
output+='export const TRIGGER_QUEST_CATALOG_HASH='+json.dumps(hashlib.sha256(data.encode()).hexdigest())+';\n/** @type {readonly TriggerQuestRule[]} */\nexport const TRIGGER_QUEST_CATALOG=freeze('+data+');\n'
output+='export const TRIGGER_QUEST_EXPANDED_HASH='+json.dumps(hashlib.sha256(full.encode()).hexdigest())+';\n/** @type {readonly TriggerQuestRule[]} */\nexport const TRIGGER_QUEST_EXPANSION=freeze('+extra+');\n'
qid='Delve - Permafrost Ruins'; tid='qw_delve_permafrost'; q=w['quests'][qid]; t=w['triggerDefinitions'][tid]
assert q['questLocation']=='Permafrost Ruins' and q['activeObjectiveId']=='explore_the_ruins' and q['status']=='hidden'
assert t['recurring'] is False and not t.get('script') and t['conditions']==[{'type':'party-location','value':'Permafrost Ruins','operator':'equals'}]
effects=[e for e in t['effects'] if e['type']!='story']; assert effects==[{'type':'quest-init','value':qid,'operator':'set'}]
assert not w['locations']['Permafrost Ruins'].get('areas')
expedition=[dict(id=tid,conditions=t['conditions'],effects=effects,quest=dict(id=qid,location=q['questLocation'],hint='Optional expedition: unstable ruins; survey before entering deeper.',sourceObjectiveId=q['activeObjectiveId'],preparation=[survey(q['questLocation'],None)]))]
extra3=json.dumps(expedition,ensure_ascii=True,separators=(',',':'))
full3=json.dumps(rows+expedition,ensure_ascii=True,separators=(',',':'))
output+='export const TRIGGER_QUEST_EXPEDITION_HASH='+json.dumps(hashlib.sha256(full3.encode()).hexdigest())+';\n/** @type {readonly TriggerQuestRule[]} */\nexport const TRIGGER_QUEST_EXPEDITIONS=freeze('+extra3+');\n'
rows+=expedition
# Reviewed projection of the multi-effect Beast Hall trigger: only Beast Tide
# opening, not the simultaneous initiation or raw narrative scripts.
qid='Beast Tide Rising'; tid='qw_sect_beast_hall'; q=w['quests'][qid]; t=w['triggerDefinitions'][tid]
assert q['questLocation']=='Spirit Beast Forest' and q['activeObjectiveId']=='witness_the_wrongness' and q['status']=='hidden'
assert t['recurring'] is False and not t.get('script')
guards=['nq_beasthall_wander','nq_bt_rising']
assert t['conditions']==[{'type':'party-location','value':'Spirit Beast Forest','operator':'equals'}]+[{'type':'narrative-event-status','value':'completed','eventId':e,'operator':'notEquals'} for e in guards]
assert [e for e in t['effects'] if e['type']!='story']==[{'type':'quest-init','value':'Sect Initiation - Myeongryang Beast Hall','operator':'set'},{'type':'narrative-event-start','eventId':guards[0]},{'type':'quest-init','value':qid,'operator':'set'},{'type':'narrative-event-start','eventId':guards[1]}]
assert 'Outpost Clearing' in w['locations'][q['questLocation']]['areas']['Eastern Approach']['paths']
field=[dict(id=tid,conditions=t['conditions'][:1],effects=[{'type':'quest-init','value':qid,'operator':'set'}],quest=dict(id=qid,location=q['questLocation'],hint='Optional Beast Hall relief: witness the unusual migration and help at the outpost.',sourceObjectiveId=q['activeObjectiveId'],preparation=[survey(q['questLocation'],'Eastern Approach'),survey(q['questLocation'],'Outpost Clearing')]),blockedByCompletedEvents=guards)]
extra4=json.dumps(field,ensure_ascii=True,separators=(',',':'))
full4=json.dumps(rows+field,ensure_ascii=True,separators=(',',':'))
output+='export const TRIGGER_QUEST_FIELD_HASH='+json.dumps(hashlib.sha256(full4.encode()).hexdigest())+';\n/** @type {readonly TriggerQuestRule[]} */\nexport const TRIGGER_QUEST_FIELD_EVENTS=freeze('+extra4+');\n'
rows+=field
p=ROOT/'src/world/trigger-quest-catalog.js' 
if '--check' in sys.argv:assert p.read_text()==output,'TRIGGER_QUEST_CATALOG_DRIFT'
else:p.write_text(output)
# An inventory, not an automatic execution eligibility claim.
print(json.dumps(dict(sourceTriggers=len(w['triggerDefinitions']),sourceQuests=len(w['quests']),reviewedRules=len(rows),interpretedQuestInitEffects=sum(len(r['effects']) for r in rows),deferredTriggers=len(w['triggerDefinitions'])-len(rows),scripted=sum(bool(t.get('script')) for t in w['triggerDefinitions'].values()),conditionTypes=dict(collections.Counter(c['type'] for t in w['triggerDefinitions'].values() for c in t.get('conditions',[]))),effectTypes=dict(collections.Counter(e['type'] for t in w['triggerDefinitions'].values() for e in t.get('effects',[])))),indent=2))
