#!/usr/bin/env python3
"""Review only quest/event identities and edges; never export narrative beats or scripts."""
import argparse, hashlib, json, pathlib
root=pathlib.Path(__file__).resolve().parents[1]
source=root/'worldpack/New World.json'
w=json.loads(source.read_bytes())
ids=[('nq_beasthall_wander','Sect Initiation - Myeongryang Beast Hall','qw_sect_beast_hall',None),('nq_bt_rising','Beast Tide Rising','qw_sect_beast_hall',None),('nq_bt_firstwave','Beast Tide - The First Wave','qw_bt_first_wave','nq_bt_rising'),('nq_bt_den','Beast Tide - The Corrupted Den','qw_bt_corrupted_den','nq_bt_firstwave'),('nq_bt_alpha',"Beast Tide - The Alpha's Plea",'qw_bt_alphas_plea','nq_bt_den'),('nq_bt_cleansing','Beast Tide - The Cleansing','qw_bt_cleansing','nq_bt_alpha')]
q_by_event={e:q for e,q,_,_ in ids}
site='Spirit Beast Forest'; outpost='Outpost Clearing'; rookery='Canopy Rookery'
areas=w['locations'][site]['areas']
assert rookery in areas[outpost]['paths'] and outpost in areas[rookery]['paths']
assert 'frost-qi hawks' in areas[rookery]['description']
for n in ['Hall Master Jang','Yeou-Bi']:
 a=w['npcs'][n]; assert (a['currentLocation'],a['currentArea'],a['faction'])==(site,outpost,'Myeongryang Beast Hall')
assert w['itemTypes']['Spirit Beast Contract Scroll']['category']=='Tool'
rows=[]
for e,q,t,prev in ids:
 quest=w['quests'][q]; event=w['narrativeEvents'][e]; trigger=w['triggerDefinitions'][t]
 assert quest['completionCondition']=={'type':'narrative-event-completed','eventId':e}
 assert quest['questLocation']==site and event['onCompleteEffects']==[{'type':'quest-progress','questId':q}]
 assert trigger['recurring'] is False
 assert {'type':'quest-init','value':q,'operator':'set'} in trigger['effects']
 assert {'type':'narrative-event-start','eventId':e} in trigger['effects']
 guards=['nq_beasthall_wander','nq_bt_rising'] if prev is None else [e]
 required=([{'type':'party-location','value':site,'operator':'equals'}] if prev is None else [{'type':'quests-completed','value':q_by_event[prev],'operator':'contains'}])+[{'type':'narrative-event-status','value':'completed','eventId':g,'operator':'notEquals'} for g in guards]
 assert trigger['conditions']==required,(t,trigger['conditions'])
 rows.append(dict(eventId=e,questId=q,triggerId=t,prerequisite=prev,negativeGuards=guards,objectives=list(quest['objectives']),location=site))
# Check the actual trial premises, not hidden lore.
beats=w['narrativeEvents']['nq_beasthall_wander']['beats']
assert all(x in beats for x in ['VOLUNTARILY','WITHOUT weapons or qi reinforcement','Contract Scroll','three days','WITHOUT fighting back','permanent companion'])
policy=dict(sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),events=rows,site=site,outpost=outpost,rookery=rookery,contacts=['Hall Master Jang','Yeou-Bi'],scroll='Spirit Beast Contract Scroll',generatedSpecies='Frost-qi hawk')
compact=lambda v:json.dumps(v,ensure_ascii=False,sort_keys=True,separators=(',',':'))
digest=hashlib.sha256(compact(policy).encode()).hexdigest()
text='/** Generated reviewed source identities only. No narrative scripts or secrets. */\n/** @template T @param {T} v @returns {T} */\nfunction freeze(v){if(v&&typeof v===\'object\'){for(const child of Object.values(v))freeze(child);Object.freeze(v);}return v;}\nexport const CANONICAL_PROGRESSION_HASH='+json.dumps(digest)+';\nexport const CANONICAL_PROGRESSION_CATALOG=freeze('+compact(policy)+');\n'
path=root/'src/world/canonical-progression-catalog.js'
p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');args=p.parse_args()
if args.check: assert path.read_text()==text,'CATALOG_DRIFT'
else:path.write_text(text)
print('canonical progression catalog',digest,'events',len(rows),'source',policy['sourceSha256'])
