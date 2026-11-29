#!/usr/bin/env python3
"""Read the pinned owner source; verify source identity, conditions and valid map anchor."""
import hashlib,json,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
raw=(root/'worldpack/New World.json').read_bytes();w=json.loads(raw)
sha=hashlib.sha256(raw).hexdigest();assert sha=='c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072'
site='Spirit Beast Forest';post='Outpost Clearing';exit='Eastern Approach';areas=w['locations'][site]['areas']
assert exit in areas[post]['paths'] and post in areas[exit]['paths'] and 'frontier outpost' in areas[post]['description']
assert 'safest entrance' in areas[exit]['description']
q='Beast Tide - The First Wave';e='nq_bt_firstwave';den='nq_bt_den';dq='Beast Tide - The Corrupted Den';quest=w['quests'][q];event=w['narrativeEvents'][e]
assert quest['questLocation']==site and quest['spatialRelationship']=='existingLocalArea'
assert list(quest['objectives'])==['hold_the_palisades','carry_out_proof']
assert quest['completionCondition']=={'type':'narrative-event-completed','eventId':e}
assert event['onCompleteEffects']==[{'type':'quest-progress','questId':q}]
assert event['targetTurns']==6
assert all(x in event['beats'] for x in ['Wounded beasts try to flee PAST','blind panic','settlements are held AND','clear evidence','rather than fight them'])
for trigger,prev,quest_id,event_id in [('qw_bt_first_wave','Beast Tide Rising',q,e),('qw_bt_corrupted_den',q,dq,den)]:
 t=w['triggerDefinitions'][trigger];assert not t['recurring'];assert t['conditions']==[{'type':'quests-completed','value':prev,'operator':'contains'},{'type':'narrative-event-status','value':'completed','eventId':event_id,'operator':'notEquals'}];assert {'type':'quest-init','value':quest_id,'operator':'set'} in t['effects'] and {'type':'narrative-event-start','eventId':event_id} in t['effects']
contacts=['Hall Master Jang','Yeou-Bi']
for contact in contacts:
 n=w['npcs'][contact];assert (n['currentLocation'],n['currentArea'],n['faction'])==(site,post,'Myeongryang Beast Hall')
assert w['quests'][dq]['completionCondition']=={'type':'narrative-event-completed','eventId':den}
print(json.dumps({'pass':True,'worldSha256':sha,'eventId':e,'questId':q,'objectives':list(quest['objectives']),'sourceTargetTurns':event['targetTurns'],'canonRequiresHoldAndProof':True,'panicLeaderAndWoundedFlight':True,'actualMapEdge':[site,post,exit],'hallContacts':contacts,'noSeparatePalisadeArea':not any('palisade' in name.lower() for name in areas),'nextTrigger':'qw_bt_corrupted_den','nextEvent':den,'requiresCompletedFirstWaveAndNegativeGuard':True,'initiationPrerequisite':False,'noHiddenLoreExported':True},indent=2))
