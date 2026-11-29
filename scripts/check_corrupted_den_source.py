#!/usr/bin/env python3
"""Audit pinned private world source without printing hidden story beats."""
import hashlib,json,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
raw=(root/'worldpack/New World.json').read_bytes();w=json.loads(raw);sha=hashlib.sha256(raw).hexdigest()
assert sha=='c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072'
site='Spirit Beast Forest';areas=w['locations'][site]['areas'];post='Outpost Clearing';entry='Eastern Approach'
assert post in areas[entry]['paths'] and entry in areas[post]['paths']
assert 'Ancient Den' in areas and 'Silver Mist Nine-Tail' in areas['Ancient Den']['description']
assert not any('corrupted den' in a.lower() for a in areas)
q='Beast Tide - The Corrupted Den';eid='nq_bt_den';quest=w['quests'][q];event=w['narrativeEvents'][eid]
assert quest['questLocation']==site and quest['spatialRelationship']=='existingLocalArea'
assert list(quest['objectives'])==['follow_the_refugees']
assert quest['completionCondition']=={'type':'narrative-event-completed','eventId':eid}
assert event['onCompleteEffects']==[{'type':'quest-progress','questId':q}]
assert all(x in event['beats'] for x in ['unexplored interior','trees twist into impossible shapes','corrupted spirit vein','DIVINE QI','water and plants','reached the corrupted vein and understood'])
for tr,prev,quest_id,event_id in [('qw_bt_corrupted_den','Beast Tide - The First Wave',q,eid),('qw_bt_alphas_plea',q,"Beast Tide - The Alpha's Plea",'nq_bt_alpha')]:
 t=w['triggerDefinitions'][tr];assert not t['recurring'];assert t['conditions']==[{'type':'quests-completed','value':prev,'operator':'contains'},{'type':'narrative-event-status','value':'completed','eventId':event_id,'operator':'notEquals'}];assert {'type':'quest-init','value':quest_id,'operator':'set'} in t['effects'] and {'type':'narrative-event-start','eventId':event_id} in t['effects']
for p in [root/'worldpack/context-index.json',*root.glob('lorebooks/*PUBLIC*.json')]:
 text=p.read_text().lower();assert 'corrupted spirit vein' not in text and 'the corrupted den' not in text and 'nq_bt_den' not in text
print(json.dumps({'pass':True,'worldSha256':sha,'eventId':eid,'questId':q,'objectives':list(quest['objectives']),'sourceTargetTurns':event['targetTurns'],'canonicalReachAndUnderstand':True,'requiresVerifiedFirstWave':True,'nextEventRequiresVerifiedDen':True,'mappedApproach':[site,entry,post],'unmappedInteriorOverlay':True,'ancientDenDistinct':True,'publicLoreNoDenCausalReveal':True,'noRawBeatsExported':True},indent=2))
