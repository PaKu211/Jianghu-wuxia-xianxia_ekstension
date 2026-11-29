#!/usr/bin/env python3
"""Compile a reviewed public subset, never execute authored scripts or expose full beats."""
import hashlib,json,pathlib,sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
raw=(ROOT/'worldpack/New World.json').read_bytes(); w=json.loads(raw)
assert hashlib.sha256(raw).hexdigest()=='c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072'
# Engine-only observation terms and public opening summaries. Full authored arcs remain private.
reviewed=[('ne_heavens_wok','harvest-moon-heavens-wok','Spice Quarter','Festival Grounds',48,'A culinary tournament of the Harvest Moon Festival convenes. Spectating is optional.'),('ne_embassy_of_claws','beast-court-embassy','Spirit Beast Sanctuary','Beast Meadow',64,'A formal Beast Sovereign Court embassy arrives in human lands. The public procession can be observed.'),('ne_still_water_broken_sky','the-mirror-lake-cracks','Pale Mirror Lake','Crystal Dock',96,'A fracture appears in the reflection of the sky, not in the water itself.')]
rows=[]
for trigger,event,loc,area,duration,opening in reviewed:
 t=w['triggerDefinitions'][trigger]; n=w['narrativeEvents'][event]
 assert t['recurring'] is False and not t.get('script') and len(t['conditions'])==2
 cond={c['type']:c for c in t['conditions']}; assert cond['party-location']=={'type':'party-location','value':loc,'operator':'equals'}
 assert cond['game-tick']['operator']=='greaterThanOrEqual' and t['effects'][0]=={'type':'narrative-event-start','eventId':event}
 rows.append(dict(id=event,trigger=trigger,title=n['title'],location=loc,area=area,first=cond['game-tick']['value'],duration=duration,opening=opening))
notches=[]
for tick,hint in [(150,'Rumors season: unusual ward maintenance and scholarly concern.'),(300,'Phenomena season: occasional unusual qi and beast migration reports.'),(500,'Institutions notice: surveys and requisition talk; no mechanical price change.'),(700,'Strain shows: reports of small seal failures and unusual qi.'),(900,'Open secret: public discussion of the crisis.'),(1200,'Held breath: uncertainty and tense markets; the seal has not broken.')]:
 key=f'world_clock_notch_{tick}'; t=w['triggerDefinitions'][key]; assert t['conditions']==[{'type':'game-tick','value':tick,'operator':'greaterThanOrEqual'}] and t['recurring'] is False and not t.get('script') and len(t['effects'])==1 and t['effects'][0]['type']=='story'
 notches.append(dict(trigger=key,tick=tick,hint=hint))
data=json.dumps({'events':rows,'notches':notches},ensure_ascii=True,separators=(',',':'))
output='/** Generated reviewed public event openings; no source scripts, private beats or quest effects. */\nexport const AUTHORED_EVENT_CATALOG_HASH='+json.dumps(hashlib.sha256(data.encode()).hexdigest())+';\nexport const AUTHORED_EVENT_CATALOG=Object.freeze('+json.dumps(rows,ensure_ascii=True,separators=(',',':'))+'.map(r=>Object.freeze(r)));\nexport const AUTHORED_CLOCK_NOTCHES=Object.freeze('+json.dumps(notches,ensure_ascii=True,separators=(',',':'))+'.map(r=>Object.freeze(r)));\n'
p=ROOT/'src/world/authored-event-catalog.js'
if '--check' in sys.argv:
 assert p.read_text()==output,'CATALOG_DRIFT'
else:p.write_text(output)
print('Reviewed public catalog: 3 local opening events, 6 ambient clock notches; source SHA-256 verified')
