"""Owner-only source contract audit; output identifiers and predicates, not private prose."""
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parents[1]
raw=(root/'worldpack/New World.json').read_bytes();w=json.loads(raw);sha=hashlib.sha256(raw).hexdigest()
assert sha=='c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072'
T=w['triggerDefinitions']; Q=w['quests']; E=w['narrativeEvents']; L=w['locations']; R=w['regions']; S=w['storyStarts']; rumor='Seal Investigation - Rumors of the Veil';trigger='ne_seal_crack_mount_hua';event='seal-crack-mount-hua';site='Mount Hua Peak';
assert T[trigger]['conditions']==[{'type':'party-location','value':site,'operator':'equals'},{'type':'game-tick','value':400,'operator':'greaterThanOrEqual'}]
assert any(e.get('type')=='narrative-event-start' and e.get('eventId')==event for e in T[trigger]['effects']) and T[trigger]['recurring'] is False
assert E[event]['onCompleteEffects']==[{'type':'quest-init','value':rumor,'operator':'set'}]
assert E['nq_bt_cleansing']['onCompleteEffects']==[{'type':'quest-progress','questId':'Beast Tide - The Cleansing'}]
assert E['nq_bt_den']['onCompleteEffects']==[{'type':'quest-progress','questId':'Beast Tide - The Corrupted Den'}]
assert all('divine qi' in E[x]['beats'].lower() and 'seal' in E[x]['beats'].lower() for x in ['nq_bt_den','nq_bt_cleansing',event])
assert all(x in E[event]['beats'].lower() for x in ['plum blossoms wilt','below core formation','residual divine qi','npc with seal knowledge'])
assert list(Q[rumor]['objectives'])==['read_the_seal','report_to_court'] and Q[rumor]['questLocation']=='Boundary Temple' and Q[rumor]['questSource']=='Court of Ascendants'
objective=T[rumor+'_objective_1'];assert objective['conditions'][0]=={'type':'quest-status','questId':rumor,'operator':'equals','value':'accepted'} and objective['conditions'][1]=={'type':'party-area','operator':'equals','value':'Observation Altar'} and objective['conditions'][2]['type']=='action'
assert T['qw_seal_veil_expedition']['conditions']==[{'type':'quests-completed','value':rumor,'operator':'contains'}]
assert R[L['Spirit Beast Forest']['region']]['realm']==R[L[site]['region']]['realm']=='Mortal Realm'
assert R[L['Boundary Temple']['region']]['realm']==R[L['Court of Ascendants']['region']]['realm']=='Earth Realm'
assert 'Observation Altar' in L['Boundary Temple']['areas'] and 'Judgment Hall' in L['Court of Ascendants']['areas'] and 'Plum Grove' in L[site]['areas']
assert 'Saint Transformation' in L['Boundary Temple']['areas']['Observation Altar']['description'] and 'Earth Immortal' in L['Court of Ascendants']['basicInfo']
assert Q['The Failing Seal']['questLocation']=='Jade Throne City' and Q['The Failing Seal']['questSource']=='Seal Keeper Park Won'
# Search all event/trigger effect lists, not merely names.
init=[(key,k) for key,rows in [('narrativeEvents',E),('triggerDefinitions',T),('questTriggers',w['questTriggers'])] for k,v in rows.items() if any(e.get('type')=='quest-init' and e.get('value')==rumor for e in v.get('onCompleteEffects',v.get('effects',[])))]
assert set(init)=={('narrativeEvents',event),('narrativeEvents','time-fracture-village')}
follow=[(key,k) for key,rows in [('triggerDefinitions',T),('questTriggers',w['questTriggers'])] for k,v in rows.items() if any(c.get('type')=='quests-completed' and c.get('value')=='Beast Tide - The Cleansing' or c.get('type')=='narrative-event-status' and c.get('eventId')=='nq_bt_cleansing' and c.get('value')=='completed' and c.get('operator')=='equals' for c in v.get('conditions',[]))]
assert not follow,follow
assert 'seal-crack-mount-hua' not in (root/'src/world/authored-event-catalog.js').read_text()
starts=[k for k,v in S.items() if rumor in v.get('startingQuests',[])];assert set(starts)=={'Array Breaker',"The Regressor's Burden"}
print(json.dumps({'pass':True,'worldSha256':sha,'scope':'independent opening only','den':'nq_bt_den','finale':'nq_bt_cleansing','finaleFollowupTriggers':follow,'trigger':trigger,'conditions':T[trigger]['conditions'],'event':event,'rumorsQuestInitOnlyAfterFullEvent':init,'rumorsStartingQuests':starts,'rumorsObjectiveTrigger':objective['name'],'rumorsPrerequisitePredicates':objective['conditions'],'rumorsObjectives':list(Q[rumor]['objectives']),'questSource':Q[rumor]['questSource'],'nextTrigger':'qw_seal_veil_expedition','nextConditions':T['qw_seal_veil_expedition']['conditions'],'geography':{n:{'region':L[n]['region'],'realm':R[L[n]['region']]['realm'],'areas':list(L[n].get('areas',{}))} for n in ['Spirit Beast Forest',site,'Boundary Temple','Court of Ascendants','Vein Collapse Crater','Jade Throne City']},'localWard':'The Failing Seal is separate from Frontier Siege observation','rumorsQuestInitImplemented':False,'realmCrossingImplemented':False},indent=2))
