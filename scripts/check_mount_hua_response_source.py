"""Owner source audit: output identifiers and predicates, not hidden story prose."""
from pathlib import Path
import hashlib,json,re
root=Path(__file__).resolve().parents[1]
raw=(root/'worldpack/New World.json').read_bytes();w=json.loads(raw);sha=hashlib.sha256(raw).hexdigest()
assert sha=='c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072'
site='Mount Hua Peak';tr='ne_seal_crack_mount_hua';event='seal-crack-mount-hua';rumor='Seal Investigation - Rumors of the Veil';area='Sword Trial Grounds';grove='Plum Grove';contact='Sword Dancer Yeon'
T=w['triggerDefinitions'];E=w['narrativeEvents'];L=w['locations'];N=w['npcs'];Q=w['quests'];t=T[tr];e=E[event];a=L[site]['areas'];beats=e['beats'].lower()
assert t['conditions']==[{'type':'party-location','value':site,'operator':'equals'},{'type':'game-tick','value':400,'operator':'greaterThanOrEqual'}] and t['recurring'] is False
assert any(x.get('type')=='narrative-event-start' and x.get('eventId')==event for x in t['effects'])
assert e['onCompleteEffects']==[{'type':'quest-init','value':rumor,'operator':'set'}]
requirements={'arrayDestabilization':'local formation arrays destabilize','emergencyWards':'activate emergency wards','fissureStillOpen':'crack narrows but does not close','residualContamination':'residual divine qi contaminates','knowledgeableContact':'npc with seal knowledge','frequencyExplanation':'third such event this year','multiRegionVisibility':'three regions away'}
assert all(term in beats for term in requirements.values())
assert 'formation array' in a[area]['description'].lower() and area in a[grove]['paths'] and grove in a[area]['paths']
assert N[contact]['currentLocation']==site and N[contact]['currentArea']==grove and 'one of mount hua\'s three surviving disciples' in N[contact]['basicInfo'].lower()
locals=[(k,v) for k,v in N.items() if v.get('currentLocation')==site];assert {k for k,v in locals}=={contact,'Sword Saint Han'}
# Do not disclose private text or interpret a powerful cultivator as a Seal expert.
local_explicit=[]
for k,v in locals:
 text=' '.join(str(v.get(field,'')) for field in ('basicInfo','hiddenInfo','abilities')).lower()
 if re.search(r'\bseal\b|heaven.sealing formation|seal fracture',text):local_explicit.append(k)
assert not local_explicit
# There are explicitly qualified sources elsewhere, but no established local
# schedule, knowledge of this specific chronology or permission to teleport.
external=[]
for k in ['Formation Elder Chen','Diviner Yuna','Void Step Sage','Blind Qi Silent']:
 if k not in N:continue
 v=N[k];text=' '.join(str(v.get(field,'')) for field in ('basicInfo','hiddenInfo')).lower()
 if 'seal' in text:external.append({'name':k,'location':v.get('currentLocation'),'area':v.get('currentArea')})
assert any(x['name']=='Formation Elder Chen' for x in external)
assert Q[rumor]['questLocation']=='Boundary Temple' and Q[rumor]['questSource']=='Court of Ascendants'
assert 'seal-crack-mount-hua' not in (root/'src/world/authored-event-catalog.js').read_text()
assert 'HUA_RESPONSE_POLICY' in (root/'src/world/mount-hua-response.js').read_text()
print(json.dumps({'pass':True,'worldSha256':sha,'trigger':tr,'event':event,'triggerConditions':t['conditions'],'eventRequires':list(requirements),'authoredEventQuestInit':e['onCompleteEffects'],'site':site,'areas':list(a),'arrayArea':area,'reviewedEdge':[grove,area],'localAuthoredNPCs':[{'name':k,'area':v.get('currentArea'),'role':v.get('type')} for k,v in locals],'wardContact':contact,'wardContactBasis':'authored surviving Mount Hua disciple; collective emergency ward beat; individual consent is an engine adaptation','explicitLocalSealExpertCandidates':local_explicit,'externalSealKnowledgeCandidates':external,'specificChronologyContactVerified':False,'authoredEventCompleted':False,'rumorsQuestInitImplemented':False,'scope':'local array assessment, voluntary ward support, residual observation only'},indent=2))
