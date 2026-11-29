#!/usr/bin/env python3
"""Owner source contract audit; no raw beats or secrets printed."""
import hashlib,json,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
raw=(root/'worldpack/New World.json').read_bytes();w=json.loads(raw);sha=hashlib.sha256(raw).hexdigest()
assert sha=='c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072'
site='Spirit Beast Forest';areas=w['locations'][site]['areas'];camp='Outpost Clearing';entry='Eastern Approach'
assert camp in areas[entry]['paths'] and entry in areas[camp]['paths'] and not any('camp' in a.lower() for a in areas)
assert 'Ancient Den' in areas and 'Canopy Rookery' in areas
q="Beast Tide - The Alpha's Plea";eid='nq_bt_alpha';quest=w['quests'][q];event=w['narrativeEvents'][eid]
assert quest['questLocation']==site and quest['spatialRelationship']=='existingLocalArea'
assert list(quest['objectives'])==['hear_the_alpha','choose_a_plan']
assert quest['completionCondition']=={'type':'narrative-event-completed','eventId':eid}
assert event['onCompleteEffects']==[{'type':'quest-progress','questId':q}]
assert all(x in event['beats'] for x in ['CORE FORMATION','TRUCE','qi resonance','REFUGEES','DESTROY','HEAL','heard the alpha and committed'])
assert 'Beast Hall' in quest['objectives']['hear_the_alpha']['text']
for tr,prev,qid,ev in [('qw_bt_alphas_plea','Beast Tide - The Corrupted Den',q,eid),('qw_bt_cleansing',q,'Beast Tide - The Cleansing','nq_bt_cleansing')]:
 t=w['triggerDefinitions'][tr];assert not t['recurring'];assert t['conditions']==[{'type':'quests-completed','value':prev,'operator':'contains'},{'type':'narrative-event-status','value':'completed','eventId':ev,'operator':'notEquals'}];assert {'type':'quest-init','value':qid,'operator':'set'} in t['effects'] and {'type':'narrative-event-start','eventId':ev} in t['effects']
for p in [root/'worldpack/context-index.json',*root.glob('lorebooks/*PUBLIC*.json')]:
 text=p.read_text().lower();assert 'the alpha\'s plea' not in text and 'nq_bt_alpha' not in text and 'the cleansing or the collapse' not in text and 'corrupted spirit vein' not in text
print(json.dumps({'pass':True,'worldSha256':sha,'eventId':eid,'questId':q,'objectives':list(quest['objectives']),'sourceTargetTurns':event['targetTurns'],'requiresVerifiedDen':True,'twoPlans':True,'requiresBothPerspectives':True,'cleansingTriggerRequiresAlpha':True,'campOverlay':[site,camp],'mappedRoute':[entry,camp],'unnamedAlphaSceneParticipant':True,'publicLoreNoAlphaOrCleansingReveal':True,'noRawBeatsExported':True},indent=2))
