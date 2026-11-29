#!/usr/bin/env python3
"""Reproducible, PUBLIC-ONLY NPC/faction presence index from the authored JSON.
No hiddenInfo, private lore, unknown NPCs/locations, inferred roads or affiliations.
"""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORLD = ROOT / 'worldpack/New World.json'
OUTPUT = ROOT / 'src/world/living-index.js'


def build():
    data = json.loads(WORLD.read_text(encoding='utf-8'))
    regions = data['regions']
    locations = data['locations']
    known_regions = {n for n, v in regions.items() if v.get('initialKnown') is True}
    known_places = {n for n, v in locations.items() if v.get('initialKnown') is True and v.get('region') in known_regions}
    names = set(data['factions'])
    npcs = []
    for name, npc in sorted(data['npcs'].items()):
        location = npc.get('currentLocation')
        if npc.get('initialKnown') is False or location not in known_places:
            continue
        area = npc.get('currentArea')
        if area not in locations[location].get('areas', {}):
            area = ''  # Do not invent a missing or stale authored area.
        faction = npc.get('faction', '')
        npcs.append([name, str(npc.get('type', 'Resident'))[:75], location, area, faction if faction in names else ''])
    factions = []
    for name, region in sorted(regions.items()):
        if name not in known_regions:
            continue
        for faction in sorted(set(region.get('factions', []))):
            if faction in names and data['factions'][faction].get('initialKnown') is not False:
                factions.append([name, faction])
    payload = {'npcs': npcs, 'factionPresence': factions}
    canonical = json.dumps(payload, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    digest = hashlib.sha256(canonical.encode('utf-8')).hexdigest()
    content = ('// Generated from worldpack/New World.json — do not hand-edit. Public/known facts only.\n'
               f'export const LIVING_INDEX_SHA256={json.dumps(digest)};\n'
               f'export const AUTHORED_PRESENCE={json.dumps(payload, ensure_ascii=False, separators=(",", ":"))};\n')
    return content, len(npcs), len(factions), digest


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    content, npcs, factions, sha = build()
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_text(encoding='utf-8') != content:
            raise SystemExit('PUBLIC_LIVING_INDEX_OUTDATED')
    else:
        OUTPUT.write_text(content, encoding='utf-8')
    print(f'PUBLIC_LIVING_INDEX_OK npc={npcs} faction-presences={factions} sha256={sha}')


if __name__ == '__main__':
    main()
