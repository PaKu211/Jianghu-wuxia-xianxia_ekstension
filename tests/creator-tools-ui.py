#!/usr/bin/env python3
"""Creator tools in the real extension DOM with a deterministic host/provider fixture.

This tests browser integration, not native host/provider compatibility. All game
state changes go through visible controls; no campaign state is patched.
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
window.__CREATOR_TEST={repo:load('/src/index.js','/src/core/repository.js'),host:load('/src/index.js','/src/host/adapters.js'),ui:load('/src/index.js','/src/ui/creator-tools.js'),reconcile:load('/src/index.js','/src/ai/chat-reconcile.js')};
window.__CREATOR_READ=async()=>{const h=await __CREATOR_TEST.host.currentHost();return new __CREATOR_TEST.repo.CampaignRepository(h.storage).read('branch-main');};
""" + needle)
html = '<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + (ROOT / 'src/ui/style.css').read_text() + '''</style></head><body><script>
window.__CREATOR_MODEL_CALLS=[];window.__CREATOR_MODEL_RESULT='';
window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'creator-first',chat:[],mainApi:'openai',getChatCompletionModel:()=> 'creator-mock',async generateRaw(opts){window.__CREATOR_MODEL_CALLS.push(opts);return window.__CREATOR_MODEL_RESULT;}};
</script><script>''' + script + '</script></body></html>'
native_driver = (ROOT / 'scripts/native_acceptance/creator_dom_campaign.js').read_text()
# Only module transport changes in this networkless fixture. The same DOM driver
# is separately run unchanged by the actual-host acceptance scripts.
native_driver = native_driver.replace("await import(base+'host/adapters.js')", '__CREATOR_TEST.host').replace("await import(base+'core/repository.js')", '__CREATOR_TEST.repo').replace("await import(base+'ai/chat-reconcile.js')", '__CREATOR_TEST.reconcile')


def read(page):
    return page.evaluate('window.__CREATOR_READ()')['state']


def ready(page, revision=None):
    if revision is not None:
        page.wait_for_function("n=>document.querySelector('#jianghu-state').textContent.includes('Rev '+n)", arg=revision)
    page.wait_for_function("!document.querySelector('#jh-creator-root [data-creator-field=search]').disabled")


def action(page, name):
    before = read(page)
    button = page.locator('[data-creator-action="' + name + '"]')
    assert button.is_visible() and button.is_enabled(), (name, button.get_attribute('title'), page.locator('#jianghu-status').inner_text())
    button.click()
    ready(page, before['revision'] + 1)
    after = read(page)
    if name not in ('equip', 'unequip'):
        assert after['logicalTick'] == before['logicalTick'], (name, before['logicalTick'], after['logicalTick'])
    return after


def select(page, key, value):
    page.locator('[data-creator-select="' + key + '"]').select_option(value)


def fill(page, key, value):
    page.locator('[data-creator-field="' + key + '"]').fill(str(value))


def provider(page, kind, payload):
    page.evaluate('v=>window.__CREATOR_MODEL_RESULT=JSON.stringify(v)', {'version': 4, 'action': {'kind': kind, 'payload': payload}})


results = []
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=os.environ.get('JH_CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox', '--disable-dev-shm-usage'])
    for width in map(int, os.environ.get('JH_CREATOR_UI_WIDTHS', '390,1280').split(',')):
        page = browser.new_page(viewport={'width': width, 'height': 900}, accept_downloads=True)
        page.set_default_timeout(30000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('https://creator.fixture/', lambda route: route.fulfill(status=200, content_type='text/html; charset=utf-8', body=html))
        page.goto('https://creator.fixture/', wait_until='domcontentloaded')
        page.locator('#jianghu-launcher').click()
        page.locator('#jh-character-setup').evaluate('(e)=>e.open=true')
        page.locator('#jh-character-story').select_option('Hearth and Home')
        page.locator('#jh-character-name').fill('<img src=x onerror=alert(1)> Creator')
        page.locator('#jh-character-create').click()
        ready(page, 1)
        page.locator('#jh-creator-panel').evaluate('(e)=>e.open=true')
        assert '<img' in page.locator('[data-creator-part=status]').inner_text()
        assert page.locator('#jh-creator-root img').count() == 0
        assert 'creatorTools' not in read(page)

        # Catalog grants, subtraction and total editing are available immediately.
        fill(page, 'search', 'Healing Qi Pill')
        select(page, 'item', 'Healing Qi Pill')
        count = read(page)['sourceSystems']['inventory'].get('Healing Qi Pill', 0)
        fill(page, 'item-quantity', 10)
        assert action(page, 'item')['sourceSystems']['inventory']['Healing Qi Pill'] == count + 10
        select(page, 'item-operation', 'remove')
        fill(page, 'item-quantity', 3)
        assert action(page, 'item')['sourceSystems']['inventory']['Healing Qi Pill'] == count + 7
        select(page, 'item-operation', 'set')
        fill(page, 'item-quantity', 2)
        assert action(page, 'item')['sourceSystems']['inventory']['Healing Qi Pill'] == 2
        # No purchase, authored reward or artificial rarity gate is required.
        fill(page, 'search', 'God-Bone Executioner Blade')
        select(page, 'item', 'God-Bone Executioner Blade')
        fill(page, 'item-quantity', 1)
        action(page, 'item')
        equipped = action(page, 'equip')
        assert equipped['sourceSystems']['equipped']['weapon'] == 'God-Bone Executioner Blade'

        # Money is editable beyond ordinary shop transaction limits.
        select(page, 'currency', 'spirit_stones')
        before = read(page)['wallets']['pc_001']['spirit_stones']
        fill(page, 'currency-amount', 1000000)
        assert action(page, 'currency')['wallets']['pc_001']['spirit_stones'] == before + 1000000
        select(page, 'currency-operation', 'remove')
        fill(page, 'currency-amount', 5)
        assert action(page, 'currency')['wallets']['pc_001']['spirit_stones'] == before + 999995
        select(page, 'currency-operation', 'set')
        fill(page, 'currency-amount', 200)
        assert action(page, 'currency')['wallets']['pc_001']['spirit_stones'] == 200
        select(page, 'currency', 'copper')
        fill(page, 'currency-amount', 54321)
        assert action(page, 'currency')['wallets']['pc_001']['copper'] == 54321
        fill(page, 'currency-amount', '9007199254740992')
        assert page.locator('[data-creator-action=currency]').is_disabled()
        fill(page, 'currency-amount', 54321)

        # Recovery stays available after death, and resource caps remain visible.
        select(page, 'resource', 'hp')
        fill(page, 'resource-amount', 0)
        assert not action(page, 'resource')['actors']['pc_001']['alive']
        restored = action(page, 'restore')
        assert restored['actors']['pc_001']['alive']
        assert restored['actors']['pc_001']['hp'] == restored['actors']['pc_001']['maxHp']
        select(page, 'resource', 'meridians')
        fill(page, 'resource-amount', 7)
        assert action(page, 'resource')['actors']['pc_001']['meridianIntegrity'] == 7
        action(page, 'restore')
        page.locator('#jh-rpg-adventure-panel').evaluate('(e)=>e.open=true')
        revision = read(page)['revision']
        page.locator('[data-rpg-action=enable-rpg]').click()
        ready(page, revision + 1)
        select(page, 'resource', 'willpower')
        fill(page, 'resource-amount', 0)
        assert action(page, 'resource')['rpgProgression']['willpower'] == 0
        select(page, 'resource-operation', 'refill')
        restored = action(page, 'resource')
        assert restored['rpgProgression']['willpower'] == restored['rpgProgression']['maxWillpower']

        # Custom names and descriptions are inert text; equipped bonuses are real.
        page.locator('[data-creator-part=custom-panel]').evaluate('(e)=>e.open=true')
        custom = '<img src=x onerror=alert(1)> Saber'
        fill(page, 'custom-name', custom)
        fill(page, 'custom-description', '<svg onload=alert(2)> A player-made sword.')
        select(page, 'custom-slot', 'weapon')
        row = page.locator('.jh-creator-bonus').first
        row.locator('select[aria-label="Bonus type"]').select_option('skill')
        row.locator('select[aria-label="Bonus variable"]').select_option('Sword Art')
        row.locator('input').fill('10')
        page.locator('[data-creator-local=add-bonus]').click()
        row = page.locator('.jh-creator-bonus').nth(1)
        row.locator('select[aria-label="Bonus type"]').select_option('resource')
        row.locator('select[aria-label="Bonus variable"]').select_option('Qi')
        row.locator('input').fill('50')
        fill(page, 'custom-quantity', 1)
        action(page, 'define-item')
        fill(page, 'search', custom)
        select(page, 'item', custom)
        assert page.locator('#jh-creator-root img,#jh-creator-root svg').count() == 0
        before_equip = read(page)
        equipped = action(page, 'equip')
        assert equipped['sourceSystems']['equipped']['weapon'] == custom
        assert equipped['actors']['pc_001']['maxQi'] == before_equip['actors']['pc_001']['maxQi'] + 50
        page.locator('[data-creator-local=load-item]').click()
        assert page.locator('[data-creator-field=custom-name]').input_value() == custom
        row = page.locator('.jh-creator-bonus').first
        row.locator('input').fill('25')
        changed = action(page, 'define-item')
        assert changed['creatorTools']['customItems'][custom]['bonuses'][0]['value'] == 25
        assert changed['sourceSystems']['equipped']['weapon'] == custom
        select(page, 'item-operation', 'set')
        fill(page, 'item-quantity', 0)
        removed = action(page, 'item')
        assert custom not in removed['sourceSystems']['inventory']
        assert custom not in removed['sourceSystems']['equipped'].values()
        fill(page, 'item-quantity', 1)
        action(page, 'item')
        action(page, 'equip')
        print(json.dumps({'width': width, 'progress': 'catalog, money, recovery, custom equipment'}), flush=True)

        # Agent preferences persist per campaign. Review does not commit early.
        page.locator('[data-creator-part=agent-panel]').evaluate('(e)=>e.open=true')
        assert page.locator('[data-creator-local=agent-request]').is_disabled()
        select(page, 'agent-mode', 'review')
        action(page, 'config')
        provider(page, 'CREATOR_CURRENCY', {'currency': 'spirit_stones', 'operation': 'add', 'amount': 17})
        fill(page, 'agent-request', 'Please make this small money adjustment for my story.')
        before_agent = read(page)
        page.locator('[data-creator-local=agent-request]').click()
        page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled")
        assert read(page) == before_agent
        assert 'CREATOR_CURRENCY' in page.locator('#jh-gm-output').inner_text()
        page.locator('#jh-gm-confirm').click()
        ready(page, before_agent['revision'] + 1)
        assert read(page)['wallets']['pc_001']['spirit_stones'] == before_agent['wallets']['pc_001']['spirit_stones'] + 17
        select(page, 'agent-mode', 'auto')
        action(page, 'config')
        provider(page, 'CREATOR_ITEM', {'itemId': 'Healing Qi Pill', 'operation': 'add', 'quantity': 4})
        fill(page, 'agent-request', 'Please grant the recovery supplies for this scene.')
        before_agent = read(page)
        page.locator('[data-creator-local=agent-request]').click()
        ready(page, before_agent['revision'] + 1)
        assert read(page)['sourceSystems']['inventory']['Healing Qi Pill'] == before_agent['sourceSystems']['inventory']['Healing Qi Pill'] + 4
        fill(page, 'agent-request', 'a' * 601)
        assert page.locator('[data-creator-local=agent-request]').is_disabled()
        assert '600 characters' in page.locator('[data-creator-part=agent-note]').inner_text()
        variables = page.locator('.jh-creator-bonus').first.locator('select[aria-label="Bonus variable"] option').evaluate_all('(rows)=>rows.slice(0,32).map(row=>row.value)')
        assert len(variables) == 32
        long_definition = {'version': 4, 'action': {'kind': 'CREATOR_DEFINE_ITEM', 'payload': {'itemId': 'Long-format travel charm', 'description': 'A' * 2000, 'slot': 'accessory', 'bonuses': [{'type': 'skill', 'variable': variable, 'value': 1} for variable in variables], 'quantity': 1}}}
        encoded = json.dumps(long_definition)
        assert 600 < len(encoded) <= 16384
        fill(page, 'agent-request', encoded)
        before_agent = read(page)
        page.locator('[data-creator-local=agent-request]').click()
        ready(page, before_agent['revision'] + 1)
        definition = read(page)['creatorTools']['customItems']['Long-format travel charm']
        assert len(definition['description']) == 2000 and len(definition['bonuses']) == 32
        select(page, 'agent-mode', 'off')
        action(page, 'config')
        assert page.locator('[data-creator-local=agent-request]').is_disabled()
        page.locator('[data-creator-example=money]').click()
        assert 'Spirit Stones' in page.locator('[data-creator-field=agent-request]').input_value()

        # Host generation temporarily disables all writes without losing input.
        draft = page.locator('[data-creator-field=custom-description]').input_value()
        before_busy = read(page)
        page.evaluate("window.__JH_HOST_EMIT('GENERATION_STARTED')")
        page.wait_for_function("document.querySelector('[data-creator-field=search]').disabled")
        assert page.locator('#jh-creator-root button:enabled').count() == 0
        page.evaluate("window.__JH_HOST_EMIT('GENERATION_ENDED')")
        ready(page)
        assert page.locator('[data-creator-field=custom-description]').input_value() == draft
        assert read(page) == before_busy

        # Refresh, exported save/import and semantic replay retain all edits.
        expected = read(page)
        page.locator('#jh-refresh').click()
        ready(page)
        assert read(page) == expected
        with page.expect_download() as pending:
            page.locator('#jh-export').click()
        download = pending.value
        page.evaluate("()=>{__JH_ST_CONTEXT.chatId='creator-import';__JH_ST_CONTEXT.chatMetadata={};__JH_HOST_EMIT('CHAT_CHANGED');}")
        page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('No campaign')")
        page.locator('#jh-file').set_input_files(download.path())
        page.wait_for_function("document.querySelector('#jianghu-status').textContent.includes('Save imported and verified')")
        ready(page)
        assert read(page) == expected
        page.locator('#jh-config-panel').evaluate('(e)=>e.open=true')
        page.locator('#jh-verify').click()
        page.wait_for_function("document.querySelector('#jianghu-status').textContent.includes('Replay verified')")

        controller = page.evaluate("""async()=>{
          const state=structuredClone((await __CREATOR_READ()).state),before=JSON.stringify(state),root=document.createElement('div');document.body.append(root);
          let status={state,busy:false,scopeKey:'isolated-a'},calls=0,resolve;
          const widget=__CREATOR_TEST.ui.mountCreatorTools(root,{getStatus:()=>status,onAction:async()=>{calls++;await new Promise(r=>resolve=r);}});
          const button=()=>root.querySelector('[data-creator-action=currency]');
          const search=root.querySelector('[data-creator-field=search]');search.value='retained';widget.refresh();if(search.value!=='retained')throw Error('Refresh erased draft');
          if(before!==JSON.stringify(state))throw Error('Render mutated state');
          status={...status,scopeKey:'isolated-b'};button().click();if(calls)throw Error('Stale scope dispatched');if(search.value!=='')throw Error('Scope retained draft');
          button().click();button().click();if(calls!==1)throw Error('Double-click duplicated edit');resolve();await new Promise(r=>setTimeout(r,0));
          if(root.querySelector('[data-creator-part=feedback]').textContent.includes('Edit saved'))throw Error('Uncommitted edit reported saved');
          status={...status,busy:true};widget.refresh();button().click();if(calls!==1)throw Error('Busy edit dispatched');
          status={...status,busy:false};widget.refresh();widget.dispose();button().click();if(calls!==1)throw Error('Disposed edit dispatched');
          root.remove();if(before!==JSON.stringify(state))throw Error('Controller mutated state');
          return {readOnly:true,staleScope:true,doubleClick:true,busy:true,disposed:true,draftRetained:true,noFalseSave:true};
        }""")
        page.locator('#jh-config-panel').evaluate('(e)=>e.open=false')
        page.locator('#jh-rpg-adventure-panel').evaluate('(e)=>e.open=false')
        fill(page, 'search', custom)
        select(page, 'item', custom)
        page.locator('[data-creator-local=load-item]').click()
        overflow = page.locator('#jianghu-panel').evaluate('(e)=>e.scrollWidth-e.clientWidth')
        assert overflow <= 1, (width, overflow)
        if os.environ.get('JH_CREATOR_UI_SCREENSHOTS'):
            directory = pathlib.Path(os.environ['JH_CREATOR_UI_SCREENSHOTS'])
            directory.mkdir(parents=True, exist_ok=True)
            page.locator('#jh-creator-panel > summary').scroll_into_view_if_needed()
            page.screenshot(path=str(directory / f'creator-tools-{width}.png'))
            page.locator('[data-creator-part=custom-panel] > summary').scroll_into_view_if_needed()
            page.screenshot(path=str(directory / f'creator-custom-{width}.png'))

        page.evaluate("()=>{__JH_ST_CONTEXT.chatId='creator-driver';__JH_ST_CONTEXT.chatMetadata={};__JH_HOST_EMIT('CHAT_CHANGED');}")
        page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('No campaign')")
        native_fixture = page.evaluate('async()=>{' + native_driver + ';return await runNativeCreatorCampaign();}')
        assert native_fixture['audit']['ok'] and native_fixture['agentAutoSingleClick'] and native_fixture['ordinaryReviewStillExplicit']

        page.evaluate("()=>{__JH_ST_CONTEXT.chatId='creator-next';__JH_ST_CONTEXT.chatMetadata={};__JH_HOST_EMIT('CHAT_CHANGED');}")
        page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('No campaign')")
        assert page.locator('[data-creator-part=body]').is_hidden()
        assert page.locator('[data-creator-field=agent-request]').input_value() == ''
        assert page.locator('[data-creator-field=custom-name]').input_value() == ''
        assert errors == [], errors
        result = {'suite': 'CREATOR_TOOLS_UI', 'width': width, 'status': 'PASS', 'revision': expected['revision'], 'creative_edits': expected['creatorTools']['editCount'], 'mock_model_calls': page.evaluate('window.__CREATOR_MODEL_CALLS.length'), 'page_errors': 0, 'overflow_pixels': overflow, 'controller': controller, 'native_driver_fixture': {'revision': native_fixture['revision'], 'creative_edits': native_fixture['creativeEdits'], 'audit': native_fixture['audit']}, 'cases': ['immediate_manual_edits', 'catalog_add_remove_set', 'rare_equipment', 'large_currency_and_safe_integer_gate', 'death_and_revive', 'willpower_meridian_recovery', 'custom_item_text_escaping', 'custom_equipment_numeric_bonuses', 'edit_equipped_definition', 'zero_quantity_auto_unequip', 'agent_review_then_confirm', 'agent_auto_explicit_request', 'agent_long_json_complete_definition', 'natural_request_length_gate', 'agent_off', 'host_generation_lock', 'reload_export_import_replay', 'chat_scope_reset', 'shared_native_driver_fixture']}
        results.append(result)
        print(json.dumps(result), flush=True)
        page.close()
    browser.close()
if os.environ.get('JH_CREATOR_UI_RESULTS'):
    pathlib.Path(os.environ['JH_CREATOR_UI_RESULTS']).write_text(json.dumps(results, indent=2) + '\n')
