#!/usr/bin/env python3
"""Build a deterministic self-contained atlas document without network tile requests.

Designed for both Chromium visual QA and Lightpanda CDP DOM QA.
"""
import json
import pathlib
import re

ROOT=pathlib.Path(__file__).resolve().parents[1]

def build_fixture():
    read=lambda p:(ROOT/p).read_text(encoding='utf-8')
    area=read('src/world/area-rules.js').replace('export const ','const ')
    geo=read('src/world/geography.js').split('/** Area edges')[1]
    geo="const paths=AREA_PATHS; function loadGeography(){return Promise.resolve(window.__GEO__);}\n/** Area edges"+geo
    geo=geo.replace('export function ','function ')
    layout=read('src/world/map-layout.js').replace('export const ','const ').replace('export function ','function ')
    road=read('src/world/route-planner.js').replace("import {projectLocation} from './map-layout.js';",'').replace('export function ','function ')
    map_js=re.sub(r'^import .*?;\s*$', '', read('src/ui/map.js'),flags=re.M).replace('export function mountWorldMap','function mountWorldMap')
    images = "function officialLocationArt(){return null;} function loadAtlasAssets(){return Promise.resolve(window.__ASSETS__||{regions:{},locations:{}});}; function localImageUrl(entry){return typeof entry?.localPath==='string'?'fixture://'+entry.localPath:null;} function regionImageUrl(entry){return localImageUrl(entry)||entry?.siteUrl||null;}"
    # Load the real read-only transit planner in a private scope; write-path helpers are never invoked by this atlas-only fixture.
    transit=re.sub(r'^import .*?;\s*$', '', read('src/world/travel.js'),flags=re.M).replace('export const ','const ').replace('export function ','function ')
    transit='const planTransitJourney=(()=>{'+transit+'\nreturn planTransitJourney;})();'
    source=area+'\n'+geo+'\n'+layout+'\n'+road+'\n'+transit+'\n'+images+'\n'+map_js
    source+='''\nwindow.map=mountWorldMap(document.getElementById('host'),{getState:()=>({actors:{pc_001:{locationId:'Amber Brew Village',areaId:'Market Square'}}})});\nwindow.map.open().then(()=>document.body.dataset.ready='yes').catch(e=>{document.body.dataset.ready='fail';console.error(e)});'''
    json_data=json.dumps(json.loads(read('worldpack/geography.json')),ensure_ascii=False).replace('</','<\\/')
    css=read('src/ui/style.css')
    html='''<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#080d13;color:#fff;font:14px system-ui} #jianghu-panel{position:static!important;inset:auto!important;transform:none!important;width:100%!important;max-height:none!important;border:0!important;border-radius:0!important;padding:10px!important} </style><style>'''+css+'''</style></head><body><div id="jianghu-panel"><div id="host"></div></div><script>window.__GEO__='''+json_data+''';</script><script>'''+source+'''</script></body></html>'''
    return html
