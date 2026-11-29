#!/usr/bin/env python3
"""All opening previews and representative V2 commits in the actual extension DOM.
Host fixture evidence only; native acceptance is reported separately.
"""
import json
import os
import pathlib
import subprocess
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
script = subprocess.check_output(['node', str(ROOT / 'scripts/build_inline_host_fixture.cjs')], cwd=ROOT, text=True)
needle = "window.__JH_ENTRY=load('/src/index.js','/src/index.js');"
assert needle in script
script = script.replace(needle, """
window.__ORIGIN_MODULES={repo:load('/src/index.js','/src/core/repository.js'),host:load('/src/index.js','/src/host/adapters.js')};
window.__ORIGIN_READ=async()=>{const h=await __ORIGIN_MODULES.host.currentHost();return new __ORIGIN_MODULES.repo.CampaignRepository(h.storage).read('branch-main');};
""" + needle)
html = '<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + (ROOT / 'src/ui/style.css').read_text() + '</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"origins",chat:[]};</script><script>' + script + '</script></body></html>'

def ready(page):
    page.wait_for_function("!document.querySelector('#jh-character-create').disabled")

def read(page):
    return page.evaluate('window.__ORIGIN_READ()')

def verify(page):
    page.locator('#jh-config-panel').evaluate('(e)=>e.open=true')
    page.locator('#jh-verify').click()
    page.wait_for_function("document.querySelector('#jianghu-status').textContent.includes('Replay verified')")

def new_chat(page, name):
    page.evaluate("name=>{__JH_ST_CONTEXT.chatId=name;__JH_ST_CONTEXT.chatMetadata={};__JH_HOST_EMIT('CHAT_CHANGED');}", name)
    page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('No campaign')")
    page.locator('#jh-character-setup').evaluate('(e)=>e.open=true')
    page.locator('#jh-character-story').select_option('White Jade Initiate')
    ready(page)

def choose_area(page):
    area = page.locator('#jh-character-area')
    if area.is_enabled():
        values = area.locator('option').evaluate_all('(nodes)=>nodes.map(e=>e.value).filter(Boolean)')
        assert values
        assert page.locator('#jh-character-create').is_disabled(), 'Unspecified authored area must require a choice'
        area.select_option(values[0])

results = []
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=os.environ.get('JH_CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox', '--disable-dev-shm-usage'])
    for width in (390, 1280):
        page = browser.new_page(viewport={'width': width, 'height': 900}, accept_downloads=True)
        page.set_default_timeout(30000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('https://origins.fixture/', lambda route: route.fulfill(status=200, content_type='text/html; charset=utf-8', body=html))
        page.goto('https://origins.fixture/', wait_until='domcontentloaded')
        page.locator('#jianghu-launcher').click()
        page.locator('#jh-character-setup').evaluate('(e)=>e.open=true')
        ready(page)
        names = page.locator('#jh-character-story option').evaluate_all('(nodes)=>nodes.map(e=>e.value)')
        assert len(names) == len(set(names)) == 94
        previews = 0
        for name in names:
            page.locator('#jh-character-story').select_option(name)
            choose_area(page)
            ready(page)
            assert name in page.locator('#jh-character-story').input_value()
            assert 'Review your choices:' not in page.locator('#jh-character-preview').inner_text(), name
            assert read(page) is None
            previews += 1
        assert page.evaluate('Object.keys(__JH_ST_CONTEXT.chatMetadata).length') == 0

        committed = []
        scenarios = [
            ('An Ordinary Morning', 'Uncultivated', None),
            ('Fish and Fire', 'Foundation Establishment', 'cottage'),
            ('Broken Out of Bloodhollow', 'Core Formation', 'Junction Chamber'),
            ('Three Shadows at Dusk', 'Saint Transformation', None),
            ('One Question, Prepared', 'Heaven Immortal', None),
        ]
        for index, (story, realm, expected_area) in enumerate(scenarios):
            new_chat(page, f'origin-{width}-{index}')
            page.locator('#jh-character-story').select_option(story)
            if page.locator('#jh-character-realm').is_enabled():
                page.locator('#jh-character-realm').select_option(realm)
            if page.locator('#jh-character-area').is_enabled():
                assert page.locator('#jh-character-create').is_disabled()
                page.locator('#jh-character-area').select_option(expected_area)
            name = '<img src=x onerror=alert(1)> Origin'
            page.locator('#jh-character-name').fill(name)
            ready(page)
            before = page.locator('#jh-character-preview').inner_text()
            assert 'Extended opening' in before
            assert page.locator('#jh-character-preview img').count() == 0
            page.locator('#jh-character-create').click()
            page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('Rev 1')")
            row = read(page)
            state, pc = row['state'], row['state']['actors']['pc_001']
            assert pc['realmId'] == realm, (story, pc)
            assert pc.get('areaId') == expected_area, (story, pc)
            assert pc['displayName'] == name
            assert state['characterStart']['format'] == 'jianghu-character-start-v2'
            assert state['rpgProgression']['enabledRevision'] == 1
            assert state['logicalTick'] == 0
            assert state['sourceSystems']['training'] == {}
            assert state['sourceSystems']['selectedTraits'].count(realm) == 1
            assert page.locator('#jianghu-state img').count() == 0
            assert page.evaluate('document.querySelector("#jianghu-panel").scrollWidth<=document.querySelector("#jianghu-panel").clientWidth+1')
            verify(page)
            page.locator('#jh-refresh').click()
            page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('Rev 1')")
            assert read(page)['stateHash'] == row['stateHash']
            with page.expect_download() as event:
                page.locator('#jh-export').click()
            payload = pathlib.Path(event.value.path()).read_bytes()
            new_chat(page, f'origin-import-{width}-{index}')
            page.locator('#jh-file').set_input_files({'name': 'origin-save.json', 'mimeType': 'application/json', 'buffer': payload})
            page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('Rev 1')")
            assert read(page)['stateHash'] == row['stateHash']
            verify(page)
            committed.append({'story': story, 'realm': realm, 'area': expected_area, 'stateHash': row['stateHash']})
        assert not errors, errors
        result = {'suite': 'SOURCE_ORIGINS_DOM', 'hostMocked': True, 'width': width, 'previews': previews, 'committedAndImported': committed, 'pageErrors': errors, 'pass': True}
        results.append(result)
        print(json.dumps(result, ensure_ascii=False), flush=True)
        page.close()
    browser.close()
if os.environ.get('JH_ORIGINS_OUTPUT'):
    pathlib.Path(os.environ['JH_ORIGINS_OUTPUT']).write_text(json.dumps({'pass': True, 'results': results}, ensure_ascii=False, indent=2))
