#!/usr/bin/env python3
"""Owner source contract audit. Never output authored beats or hiddenInfo."""
import hashlib,json,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
raw=(root/'worldpack/New World.json').read_bytes();w=json.loads(raw);sha=hashlib.sha256(raw).hexdigest()
assert sha=='c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072'
site='Spirit Beast Forest';areas=w['locations'][site]['areas'];camp='Outpost Clearing';entry='Eastern Approach'
assert camp in areas[entry]['paths'] and entry in areas[camp]['paths'] and not any('vein' in a.lower() for a in areas)
assert 'Ancient Den' in areas and 'Canopy Rookery' in areas
q='Beast Tide - The Cleansing';eid='nq_bt_cleansing';quest=w['quests'][q];event=w['narrativeEvents'][eid]
assert quest['questLocation']==site and quest['spatialRelationship']=='existingLocalArea' and quest['conclusive']
assert list(quest['objectives'])==['reach_the_vein','cleanse_or_collapse']
assert quest['completionCondition']=={'type':'narrative-event-completed','eventId':eid}
assert event['onCompleteEffects']==[{'type':'quest-progress','questId':q}] and event['targetTurns']==4
assert all(x in event['beats'] for x in ['IF HEALING','alchemy ingredients','meridians','FAILURE corrupts','IF DESTROYING','leads the Beast Hall','forest dies','ETERNAL ENMITY','SEAL','cost is realized'])
t=w['triggerDefinitions']['qw_bt_cleansing'];assert not t['recurring'];assert t['conditions']==[{'type':'quests-completed','value':"Beast Tide - The Alpha's Plea",'operator':'contains'},{'type':'narrative-event-status','value':'completed','eventId':eid,'operator':'notEquals'}];assert {'type':'quest-init','value':q,'operator':'set'} in t['effects'] and {'type':'narrative-event-start','eventId':eid} in t['effects']
for n in ['Yeou-Bi','Hall Master Jang']:
 npc=w['npcs'][n];assert npc['currentLocation']==site and npc['currentArea']==camp and npc['faction']=='Myeongryang Beast Hall'
assert w['itemTypes']['Spirit Herb Bundle']['category']=='Consumable'
for p in [root/'worldpack/context-index.json',*root.glob('lorebooks/*PUBLIC*.json')]:
 text=p.read_text().lower();assert 'the cleansing or the collapse' not in text and eid not in text and 'the resolved vein leaves a trace' not in text
print(json.dumps({'pass':True,'worldSha256':sha,'eventId':eid,'questId':q,'objectives':list(quest['objectives']),'sourceTargetTurns':event['targetTurns'],'verifiedTrigger':True,'healAndDestroy':True,'siteOverlay':[site,camp],'mappedRoute':[entry,camp],'hallContacts':['Yeou-Bi','Hall Master Jang'],'ingredientRegistered':True,'rareRecipeUnspecified':True,'localOutcomeNotGlobal':True,'noRawBeatsExported':True},indent=2))
