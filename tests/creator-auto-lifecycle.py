#!/usr/bin/env python3
"""Late model results cannot commit Creator Auto after the user changes scope.

Uses the actual extension DOM and host bridge with a controlled pending model
promise. This is a browser integration fixture, not an actual-host gate.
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
window.__AUTO_HELPERS={repo:load('/src/index.js','/src/core/repository.js'),host:load('/src/index.js','/src/host/adapters.js'),model:load('/src/index.js','/src/host/gm-model.js')};
window.__AUTO_READ=async()=>{const h=await __AUTO_HELPERS.host.currentHost();return new __AUTO_HELPERS.repo.CampaignRepository(h.storage).read('branch-main');};
""" + needle)
html = '<!doctype html><html><head><meta charset="UTF-8"><style>' + (ROOT / 'src/ui/style.css').read_text() + '''</style></head><body><script>
window.__AUTO_CALLS=0;window.__AUTO_PENDING=null;
window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'creator-auto-lifecycle',chat:[],mainApi:'openai',getChatCompletionModel:()=> 'pending-provider',generateRaw(){window.__AUTO_CALLS++;return new Promise((resolve,reject)=>window.__AUTO_PENDING={resolve,reject});}};
</script><script>''' + script + '</script></body></html>'
proposal = {'version': 4, 'action': {'kind': 'CREATOR_CURRENCY', 'payload': {'currency': 'spirit_stones', 'operation': 'add', 'amount': 999}}}


def read(page):
    return page.evaluate('window.__AUTO_READ()')


def ready(page, revision=None):
    if revision is not None:
        page.wait_for_function("n=>document.querySelector('#jianghu-state').textContent.includes('Rev '+n)", arg=revision)
    page.wait_for_function("!document.querySelector('[data-creator-field=search]').disabled")


def request(page):
    page.locator('[data-creator-field=agent-request]').fill('Please grant some spending money for my next scene.')
    calls = page.evaluate('window.__AUTO_CALLS')
    page.locator('[data-creator-local=agent-request]').click()
    page.wait_for_function('n=>window.__AUTO_CALLS===n+1 && !!window.__AUTO_PENDING', arg=calls)
    assert page.evaluate('__AUTO_HELPERS.model.modelInFlight()')


def resolve_late(page):
    page.evaluate('p=>{const pending=window.__AUTO_PENDING;window.__AUTO_PENDING=null;pending.resolve(JSON.stringify(p));}', proposal)
    page.wait_for_function('!__AUTO_HELPERS.model.modelInFlight()')
    page.evaluate('async()=>{await new Promise(r=>setTimeout(r,0));await new Promise(r=>setTimeout(r,0));}')


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=os.environ.get('JH_CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    page.set_default_timeout(30000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('https://creator-auto.fixture/', lambda route: route.fulfill(status=200, content_type='text/html; charset=utf-8', body=html))
    page.goto('https://creator-auto.fixture/', wait_until='domcontentloaded')
    page.locator('#jianghu-launcher').click()
    page.locator('#jh-character-setup').evaluate('(e)=>e.open=true')
    page.locator('#jh-character-story').select_option('White Jade Initiate')
    page.locator('#jh-character-name').fill('Auto lifecycle review')
    page.locator('#jh-character-create').click()
    ready(page, 1)
    page.locator('#jh-creator-panel').evaluate('(e)=>e.open=true')
    page.locator('[data-creator-part=agent-panel]').evaluate('(e)=>e.open=true')
    page.locator('[data-creator-select=agent-mode]').select_option('auto')
    page.locator('[data-creator-action=config]').click()
    ready(page, 2)
    page.locator('#jh-gm-panel').evaluate('(e)=>e.open=true')
    baseline = read(page)

    # The old reviewed input remains editable; changing it cancels this request.
    request(page)
    page.locator('#jh-gm-input').fill('A different intent; discard the pending money edit.')
    resolve_late(page)
    ready(page, 2)
    assert read(page)['stateHash'] == baseline['stateHash']
    assert page.locator('#jh-gm-confirm').is_disabled()

    # Explicit discard retains the provider lock until the provider settles.
    request(page)
    page.locator('#jh-gm-stop').click()
    assert page.evaluate('__AUTO_HELPERS.model.modelInFlight()')
    resolve_late(page)
    ready(page, 2)
    assert read(page)['stateHash'] == baseline['stateHash']
    assert page.locator('#jh-gm-confirm').is_disabled()

    # Host generation invalidates an outstanding auto edit before it can commit.
    request(page)
    page.evaluate("window.__JH_HOST_EMIT('GENERATION_STARTED')")
    resolve_late(page)
    assert read(page)['stateHash'] == baseline['stateHash']
    page.evaluate("window.__JH_HOST_EMIT('GENERATION_ENDED')")
    ready(page, 2)

    # Changing chats and then receiving the old proposal affects neither chat.
    request(page)
    page.evaluate("()=>{window.__AUTO_OLD_METADATA=__JH_ST_CONTEXT.chatMetadata;__JH_ST_CONTEXT.chatId='creator-auto-other';__JH_ST_CONTEXT.chatMetadata={};__JH_HOST_EMIT('CHAT_CHANGED');}")
    page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('No campaign')")
    resolve_late(page)
    assert read(page) is None
    assert page.locator('#jh-gm-confirm').is_disabled()
    page.evaluate("()=>{__JH_ST_CONTEXT.chatId='creator-auto-lifecycle';__JH_ST_CONTEXT.chatMetadata=window.__AUTO_OLD_METADATA;__JH_HOST_EMIT('CHAT_CHANGED');}")
    ready(page, 2)
    assert read(page)['stateHash'] == baseline['stateHash']
    assert errors == [], errors
    result = {'suite': 'CREATOR_AUTO_LIFECYCLE', 'status': 'PASS', 'cases': ['input_changed', 'explicit_discard', 'host_generation_started', 'chat_changed'], 'late_results_discarded': 4, 'commits_from_late_results': 0, 'original_revision': 2, 'final_revision': read(page)['state']['revision'], 'page_errors': 0}
    print(json.dumps(result), flush=True)
    if os.environ.get('JH_CREATOR_AUTO_RESULTS'):
        pathlib.Path(os.environ['JH_CREATOR_AUTO_RESULTS']).write_text(json.dumps(result, indent=2) + '\n')
    browser.close()
