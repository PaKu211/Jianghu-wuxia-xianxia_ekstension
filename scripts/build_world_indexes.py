#!/usr/bin/env python3
"""Build deterministic, player-safe lightweight geography and lore indices from New World.json.
No hiddenInfo or private NPC fields are included in runtime outputs.
"""
import argparse, json, pathlib, hashlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
raw=json.loads((ROOT/'worldpack/New World.json').read_text(encoding='utf-8'))

def dump(data):return json.dumps(data,ensure_ascii=False,separators=(',',':'),sort_keys=True)+'\n'

def excerpt(s,limit=340):
    s=' '.join(str(s or '').split())
    return s[:limit].rsplit(' ',1)[0] if len(s)>limit else s

regions={}
for key, obj in sorted(raw['regions'].items()):
    regions[key]={"id":key,"name":obj.get('name',key),"x":obj['x'],"y":obj['y'],"realm":obj['realm'],"known":bool(obj.get('initialKnown',True)),"factions":list(obj.get('factions') or []),"summary":excerpt(obj.get('basicInfo'),300)}
locations={}
rules={}
# For the map's 'Has Cast' filter, count only initially known NPC identities.
public_cast={}
for npc in raw['npcs'].values():
    loc=npc.get('currentLocation')
    if npc.get('initialKnown') is not False and loc in raw['locations']:
        public_cast[loc]=public_cast.get(loc,0)+1
missing=[]
for key,obj in sorted(raw['locations'].items()):
    ars=obj.get('areas') or {}
    area_dict={}
    edge_dict={}
    for name,node in sorted(ars.items()):
        raw_targets=node.get('paths') or []
        # preserve *directed* edge semantics, exclude dangling targets instead of inventing new rooms.
        valid=sorted(set(t for t in raw_targets if t in ars and t!=name))
        for target in raw_targets:
            if target not in ars:missing.append([key,name,target])
        area_dict[name]={"paths":valid,"summary":excerpt(node.get('description'),240)}
        edge_dict[name]=valid
    locations[key]={"id":key,"name":obj.get('name',key),"x":obj['x'],"y":obj['y'],"region":obj['region'],"realm":regions.get(obj['region'],{}).get('realm','Unknown'),"known":bool(obj.get('initialKnown',True)),"factions":list(obj.get('factions') or []),"summary":excerpt(obj.get('basicInfo'),310),"areas":area_dict,"complexityType":obj.get("complexityType","simple"),"hasCast":bool(public_cast.get(key,0))}
    if edge_dict:rules[key]=edge_dict

# Short public snippets; only public fields from source, no hidden notes/instruction fields.
catalog=json.loads((ROOT/'worldpack/catalog.json').read_text(encoding='utf-8'))
context={}
for category,items in sorted(catalog.items()):
    if category not in ('worldLore','regions','locations','factions','npcs','abilities','itemTypes'):continue
    limit=440 if category in ('locations','regions','factions','npcs') else 260
    context[category]=[{'id':str(item['id']),'title':str(item['title']),'text':excerpt(item['text'],limit)}
                       for item in items if item.get('text')]
# Hidden location name will not appear in the fast public index until discovered. Other lorebook exports remain untouched.
context['locations']=[e for e in context['locations'] if locations[e['id']]['known']]
context['regions']=[e for e in context['regions'] if regions[e['id']]['known']]
context['npcs']=[e for e in context['npcs'] if raw['npcs'][e['id']].get('initialKnown') is not False]
artifact={
    ROOT/'worldpack/geography.json':dump({'format':'jianghu-geography-v1','regions':regions,'locations':locations}),
    ROOT/'worldpack/context-index.json':dump(context),
    ROOT/'src/world/area-rules.js': '// Generated from authored areas: directed paths are authoritative. Do not edit manually.\nexport const AREA_RULES_SHA256 = '+json.dumps(hashlib.sha256(dump(rules).encode('utf-8')).hexdigest())+';\nexport const AREA_PATHS = '+json.dumps(rules,ensure_ascii=False,separators=(',',':'),sort_keys=True)+';\nexport const LOCATION_REGIONS = '+json.dumps({key:loc['region'] for key,loc in locations.items()},ensure_ascii=False,separators=(',',':'),sort_keys=True)+';\n',
    ROOT/'worldpack/geography-audit.json':dump({'regionCount':len(regions),'locationCount':len(locations),'areaCount':sum(len(v['areas']) for v in locations.values()),'validDirectedEdges':sum(len(paths) for a in rules.values() for paths in a.values()),'danglingPaths':missing})
}
parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');options=parser.parse_args()
for path,data in artifact.items():
    if options.check:
        assert path.read_text(encoding='utf-8')==data, f'drift: {path}'
    else: path.write_text(data,encoding='utf-8')
print(json.dumps({'generated': {p.name:len(data.encode('utf-8')) for p,data in artifact.items()},'dangling_edges':len(missing)},indent=2))
