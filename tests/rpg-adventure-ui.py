#!/usr/bin/env python3
"""Real RPG controls in Chromium with the full extension and a mock host.

This is browser/DOM integration evidence, not a native host or provider gate.
No prerequisite state is patched during the campaign exercised through the UI.
"""
import json
import os
import pathlib
import subprocess

from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium

ROOT = pathlib.Path(__file__).resolve().parents[1]
script = subprocess.check_output(['node', str(ROOT / 'scripts/build_inline_host_fixture.cjs')], cwd=ROOT, text=True)
needle = "window.__JH_ENTRY=load('/src/index.js','/src/index.js');"
assert needle in script
script = script.replace(needle, """
window.__RPG_TEST={
 repo:load('/src/index.js','/src/core/repository.js'),
  host:load('/src/index.js','/src/host/adapters.js'),
  ui:load('/src/index.js','/src/ui/rpg-adventure.js'),
  journey:load('/src/index.js','/src/world/journey-quests.js'),
  world:load('/src/index.js','/src/world/world-exploration.js')
};
window.__RPG_READ=async()=>{
 const h=await window.__RPG_TEST.host.currentHost();
 if(!window.__RPG_READER||window.__RPG_READER.chatId!==h.chatId)
  window.__RPG_READER={chatId:h.chatId,repo:new window.__RPG_TEST.repo.CampaignRepository(h.storage)};
 return window.__RPG_READER.repo.read('branch-main');
};
""" + needle)
html = '<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + (ROOT / 'src/ui/style.css').read_text() + '</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},chatId:"rpg-first",chat:[]};</script><script>' + script + '</script></body></html>'


def read(page):
    return page.evaluate('window.__RPG_READ()')['state']


def ready(page, revision=None):
    if revision is not None:
        page.wait_for_function("n=>document.getElementById('jianghu-state').textContent.includes('Rev '+n)", arg=revision)
    page.wait_for_function("!document.querySelector('#jh-rpg-adventure-root [data-rpg-select=ability]').disabled")


def action(page, name):
    revision = read(page)['revision']
    button = page.locator('#jh-rpg-adventure-root [data-rpg-action="' + name + '"]')
    assert button.is_visible() and button.is_enabled(), (name, button.get_attribute('title'), page.locator('[data-rpg-part=growth]').inner_text())
    button.click()
    ready(page, revision + 1)


def travel(page, location, area):
    page.locator('[data-rpg-select=destination]').select_option(location)
    page.locator('[data-rpg-select=area]').select_option(area)
    for _ in range(35):
        pc = read(page)['actors']['pc_001']
        if pc['locationId'] == location and pc['areaId'] == area:
            return
        action(page, 'expedition-step')
    raise AssertionError('Itinerary did not terminate: ' + location + ' / ' + area)


def practice(page, skill, times):
    page.locator('#jh-source-panel').evaluate('(e)=>e.open=true')
    page.locator('#jh-source-practice-skill').select_option(skill)
    for _ in range(times):
        revision = read(page)['revision']
        button = page.locator('#jh-source-practice')
        assert button.is_enabled(), (skill, button.get_attribute('title'))
        button.click()
        ready(page, revision + 1)


def world_travel(page, location, area=None):
    page.locator('[data-rpg-select=world-destination]').select_option(location)
    if area is not None:
        page.locator('[data-rpg-select=world-area]').select_option(area)
    for _ in range(40):
        pc = read(page)['actors']['pc_001']
        if pc['locationId'] == location and (area is None or pc.get('areaId') == area):
            return
        action(page, 'world-step')
    raise AssertionError('Public-world itinerary did not terminate')


results = []
with sync_playwright() as p:
    browser = launch_chromium(p.chromium, headless=True,  args=['--no-sandbox', '--disable-dev-shm-usage'])
    for width in map(int, os.environ.get('JH_RPG_UI_WIDTHS', '390,1280').split(',')):
        page = browser.new_page(viewport={'width': width, 'height': 900}, accept_downloads=True)
        page.set_default_timeout(30000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('https://jianghu.fixture/', lambda route: route.fulfill(status=200, content_type='text/html; charset=utf-8', body=html))
        page.goto('https://jianghu.fixture/', wait_until='domcontentloaded')
        page.locator('#jianghu-launcher').click()
        page.locator('#jh-character-setup').evaluate('(e)=>e.open=true')
        page.locator('#jh-character-story').select_option('Hearth and Home')
        hostile_name = '<img src=x onerror=alert(1)> Wanderer'
        page.locator('#jh-character-name').fill(hostile_name)
        for slot, skill in zip(page.locator('#jh-character-skills select').all(), ['Spirit Brewing', 'Meditation', 'Qi Circulation']):
            slot.select_option(skill)
        page.locator('#jh-character-create').click()
        ready(page, 1)
        page.locator('#jh-rpg-adventure-panel').evaluate('(e)=>e.open=true')
        assert hostile_name in page.locator('[data-rpg-part=status]').inner_text()
        assert page.locator('#jh-rpg-adventure-root img').count() == 0
        for name in ['enable-rpg', 'enable-curriculum', 'enable-abilities', 'enable-quests', 'enable-expeditions']:
            action(page, name)
        state = read(page)
        assert all(name in state for name in ['rpgProgression', 'skillCurriculum', 'abilityEffects', 'journeyQuests', 'exploration'])
        assert state['abilityEffects']['policy'] == 'jianghu-ability-components-v50'
        page.locator('[data-rpg-select=ability]').select_option('Qi Vein Tap')
        assert 'Self: restores up to 7 Qi once from ambient Qi' in page.locator('[data-rpg-part=ability-scope]').inner_text()
        page.locator('[data-rpg-select=ability]').select_option('Spring Recovery Soak')
        assert 'Self: restores up to 3 HP and 3 meridian once' in page.locator('[data-rpg-part=ability-scope]').inner_text()
        page.locator('[data-rpg-select=ability]').select_option('Axe Art - Earthquake Cleave')
        assert 'One local target: one normally rolled ground-transmitted Qi axe strike and brief stagger' in page.locator('[data-rpg-part=ability-scope]').inner_text()
        page.locator('[data-rpg-select=ability]').select_option('Void Qi - Hungry Palm')
        assert 'One local target: one normally rolled Void Qi palm strike that ignores up to 4 armor' in page.locator('[data-rpg-part=ability-scope]').inner_text()
        page.locator('[data-rpg-select=ability]').select_option('Mercy Art - Karmic Shield')
        assert 'Self: one incoming hit absorbs up to 3 damage within 1 tick' in page.locator('[data-rpg-part=ability-scope]').inner_text()
        page.locator('[data-rpg-select=ability]').select_option('Victory Qi Absorption')
        assert 'after a fresh NPC-combat kill, restores up to 5 HP and 5 meridian once' in page.locator('[data-rpg-part=ability-scope]').inner_text()
        page.locator('[data-rpg-select=ability]').select_option('Vitality Conversion')
        assert 'with an empty Qi reserve, spends 3 Vitality and restores up to 8 Qi' in page.locator('[data-rpg-part=ability-scope]').inner_text()
        page.locator('[data-rpg-select=ability]').select_option('Mirror Image Defense')
        assert 'one incoming hit absorbs up to 6 damage for 1 tick' in page.locator('[data-rpg-part=ability-scope]').inner_text()
        page.locator('[data-rpg-select=ability]').select_option('Soul Ward Ritual')
        assert 'one Qi-classified hit absorbs up to 9 damage for 1 tick' in page.locator('[data-rpg-part=ability-scope]').inner_text()
        assert 'Qi-classified damage is only a proxy for spiritual attacks' in page.locator('[data-rpg-part=ability-scope]').inner_text()
        assert page.locator('[data-rpg-action=upgrade-abilities]').count() == 1
        assert not page.locator('[data-rpg-action=upgrade-abilities]').is_enabled()
        assert page.locator('[data-journey-chapter]').count() == page.evaluate('Object.keys(window.__RPG_TEST.journey.JOURNEY_QUESTS).length')
        shared_qi = page.locator('[data-journey-chapter=beast-bond-shared-qi]')
        assert 'three supervised qi-synchronization drills' in shared_qi.inner_text()
        assert 'combined technique remains unsupported' in shared_qi.inner_text()
        first_hunt = page.locator('[data-journey-chapter=beast-bond-first-hunt]')
        assert 'Beast Bond - The First Hunt' in first_hunt.inner_text()
        assert 'engine-local boundary overlay' in first_hunt.inner_text()
        assert 'same living bonded beast' in first_hunt.inner_text()
        assert 'No authored trust stat, loot, or reward is granted.' in first_hunt.inner_text()
        for action_name in ['antidote-consult', 'antidote-gardenA', 'antidote-gardenB', 'antidote-marsh', 'antidote-brew', 'antidote-treat']:
            assert page.locator(f'[data-rpg-action="{action_name}"]').count() == 1
        for action_name in ['frontier-begin', 'frontier-inspect', 'frontier-repair', 'frontier-report', 'frontier-conceal']:
            assert page.locator(f'[data-rpg-action="{action_name}"]').count() == 1
        for action_name in ['beast-tide-supplies', 'beast-tide-path']:
            assert page.locator(f'[data-rpg-action="{action_name}"]').count() == 1
        assert 'Preparation chapter; the authored story stays unresolved.' in page.locator('[data-journey-chapter=brewing-preparation]').inner_text()
        assert page.locator('[data-rpg-action=enable-higher]').is_disabled()
        assert 'Dao Seeking Peak' in page.locator('[data-rpg-part=higher-note]').inner_text()
        print(json.dumps({'width': width, 'progress': 'five explicit opt-ins and escaped name'}), flush=True)

        # A real paid learning and practice transition, selected from the new UI.
        wallet = state['wallets']['pc_001']['spirit_stones']
        page.locator('[data-rpg-select=curriculum]').select_option('Beast Riding')
        action(page, 'curriculum')
        action(page, 'curriculum')
        state = read(page)
        assert state['wallets']['pc_001']['spirit_stones'] == wallet - 20
        assert state['skillCurriculum']['training']['Beast Riding']['sessions'] == 1

        # Ordered chapter, actual contact/survey/training, then a receipt.
        action(page, 'quest-brewing-preparation-step')
        for _ in range(15):
            card = page.locator('[data-journey-chapter=brewing-preparation]')
            if 'ready to file' in card.inner_text():
                break
            action(page, 'quest-brewing-preparation-next')
        else:
            raise AssertionError('Brewing chapter did not complete')
        before_claim = read(page)
        action(page, 'quest-brewing-preparation-step')
        state = read(page)
        assert 'filed' in page.locator('[data-journey-chapter=brewing-preparation]').inner_text()
        assert state['wallets'] == before_claim['wallets']
        assert state['sourceSystems']['inventory'] == before_claim['sourceSystems']['inventory']
        assert 'Preparation chapter; the authored story stays unresolved.' in card.inner_text()

        # Ability requirements are met using existing practice controls.
        practice(page, 'Qi Circulation', 3)
        practice(page, 'Meditation', 3)
        page.locator('[data-rpg-select=ability]').select_option('Defensive Qi Circulation')
        action(page, 'ability-learn')
        action(page, 'ability-use')
        assert 'Defensive Qi Circulation' in page.locator('[data-rpg-part=ability-active]').inner_text()
        before_stone = read(page)
        assert before_stone['actors']['pc_001']['qi'] < before_stone['actors']['pc_001']['maxQi']
        action(page, 'enable-recovery')
        assert read(page)['logicalTick'] == before_stone['logicalTick']
        action(page, 'consume-stone')
        stone_state = read(page)
        assert stone_state['wallets']['pc_001']['spirit_stones'] == before_stone['wallets']['pc_001']['spirit_stones'] - 1
        assert stone_state['resourceRecovery']['stonesConsumed'] == 1
        assert stone_state['actors']['pc_001']['qi'] == stone_state['actors']['pc_001']['maxQi']
        # Wait in the existing UI, so the movement check happens after its expiry.
        page.locator('#jh-config-panel').evaluate('(e)=>e.open=true')
        for _ in range(3):
            revision = read(page)['revision']
            page.locator('#jh-actions [data-kind=WAIT]').click()
            ready(page, revision + 1)

        travel(page, 'White Jade Academy', 'Lecture Hall')
        travel(page, 'Stillwind Seclusion Cave', 'meditation-chamber')
        action(page, 'seclusion-enter')
        assert read(page)['rpgProgression']['meditationDepth'] == 1
        action(page, 'seclusion-hold')
        action(page, 'seclusion-emerge')
        assert read(page)['rpgProgression']['meditationDepth'] == 0
        assert read(page)['rpgProgression']['lastSeclusion']['result'] == 'emerged'
        travel(page, 'Amber Brew Village', 'Market Square')
        action(page, 'survey')
        assert page.locator('[data-rpg-action=survey]').is_disabled()
        action(page, 'survey-wait')
        action(page, 'survey')
        action(page, 'enable-world')
        before_network = read(page)
        action(page, 'enable-npc-network')
        after_network = read(page)
        assert after_network['npcMemory']['version'] == 2
        assert after_network['npcMemory']['contacts'] == before_network['npcMemory']['contacts']
        assert after_network['logicalTick'] == before_network['logicalTick']
        assert page.locator('[data-rpg-select=world-destination] option').count() == 141
        assert 'Crossing is not supported' in page.locator('[data-rpg-part=world-admission]').inner_text()
        simple_destination = 'Cloud Recess Tavern'
        world_travel(page, simple_destination)
        action(page, 'quest-secluded-path-step')
        for _ in range(60):
            card = page.locator('[data-journey-chapter=secluded-path]')
            if 'ready to file' in card.inner_text():
                break
            action(page, 'quest-secluded-path-next')
        else:
            raise AssertionError('The Secluded Path chapter did not complete through the player UI')
        state = read(page)
        receipt = state['journeyQuests']['records']['secluded-path']
        evidence = {row['objectiveId']: row for row in receipt['evidence']}
        assert evidence['find_a_cave']['kind'] == 'SECLUSION_ENTER'
        assert evidence['walk_the_dao_steps']['kind'] == 'SECLUSION_EMERGE'
        assert evidence['walk_the_dao_steps']['depth'] >= 3
        assert evidence['walk_the_dao_steps']['result'] == 'emerged'
        before_claim = state
        action(page, 'quest-secluded-path-step')
        state = read(page)
        assert state['wallets'] == before_claim['wallets']
        assert state['sourceSystems']['inventory'] == before_claim['sourceSystems']['inventory']
        assert 'filed' in card.inner_text()
        # Completing the chapter takes the player from this simple location to
        # its mapped cave. Return before asserting simple-location semantics.
        world_travel(page, simple_destination)
        assert 'areaId' not in read(page)['actors']['pc_001']
        assert page.locator('[data-rpg-select=world-area]').input_value() == ''
        action(page, 'world-survey')
        assert page.locator('[data-rpg-action=world-survey]').is_disabled()
        action(page, 'world-wait')
        action(page, 'world-survey')
        page.locator('#jh-npc-panel').evaluate('(e)=>e.open=true')
        assert page.locator('#jh-local-roster button[data-npc]').count() == 7
        revision = read(page)['revision']
        page.locator('#jh-local-roster button[data-npc="Auntie Dan-Bi"]').click()
        ready(page, revision + 1)
        assert read(page)['npcMemory']['contacts']['Auntie Dan-Bi']['visits'] == 1
        world_travel(page, 'Amber Brew Village', 'Market Square')
        page.locator('[data-rpg-select=game-mode]').evaluate('(e)=>e.closest("details").open=true')
        assert page.locator('[data-rpg-select=game-mode] option').count() == 12
        before_mode = read(page)
        action(page, 'mode-select')
        after_mode = read(page)
        assert after_mode['logicalTick'] == before_mode['logicalTick']
        assert after_mode['wallets'] == before_mode['wallets']
        assert after_mode['actors'] == before_mode['actors']
        assert after_mode['gameMode']['name'] == page.locator('[data-rpg-select=game-mode]').input_value()
        assert page.locator('[data-rpg-action=mode-select]').is_disabled()

        # Fading Soil is completed only by the real, ordered local investigation
        # and one explicit policy choice at the Irrigation Hub.
        world_travel(page, 'Spirit Grain Farmlands', 'Golden Fields')
        action(page, 'quest-fading-soil-step')
        moved_away_for_response = False
        for _ in range(80):
            card = page.locator('[data-journey-chapter=fading-soil]')
            if 'ready to file' in card.inner_text():
                break
            state = read(page)
            if state.get('fadingSoil', {}).get('study') and not state['fadingSoil'].get('response') and not moved_away_for_response:
                world_travel(page, 'Spirit Grain Farmlands', 'Golden Fields')
                moved_away_for_response = True
            if page.locator('[data-rpg-action=soil-sustainable]:visible:enabled').count():
                action(page, 'soil-sustainable')
                continue
            action(page, 'quest-fading-soil-next')
        else:
            raise AssertionError('Fading Soil did not complete through the player UI')
        state = read(page)
        soil = state['fadingSoil']
        evidence = {row['objectiveId']: row for row in state['journeyQuests']['records']['fading-soil']['evidence']}
        assert evidence['trace_the_soil']['kind'] == 'FADING_SOIL_STUDY'
        assert soil['trace']['areaId'] == 'Depleted Zone'
        assert soil['study']['areaId'] == 'Irrigation Hub'
        assert soil['response']['choice'] == 'sustainable-farming'
        before_claim = state
        action(page, 'quest-fading-soil-step')
        state = read(page)
        assert 'filed' in page.locator('[data-journey-chapter=fading-soil]').inner_text()
        assert state['wallets'] == before_claim['wallets']
        assert state['sourceSystems']['inventory'] == before_claim['sourceSystems']['inventory']

        print(json.dumps({'width': width, 'progress': 'Fading Soil, RPG chapters, ability, seclusion, world routes'}), flush=True)

        # Host generation makes command controls inert, then restores readiness.
        before = read(page)
        page.evaluate("window.__JH_HOST_EMIT('GENERATION_STARTED')")
        assert page.locator('[data-rpg-select=ability]').is_disabled()
        assert page.locator('#jh-rpg-adventure-root button[data-rpg-action]:visible:enabled').count() == 0
        page.evaluate("window.__JH_HOST_EMIT('GENERATION_ENDED')")
        ready(page)
        assert read(page) == before

        # Reload and semantic replay verify the exact history just produced.
        expected = read(page)
        page.locator('#jh-refresh').click()
        ready(page)
        assert read(page) == expected
        page.locator('#jh-config-panel').evaluate('(e)=>e.open=true')
        page.locator('#jh-verify').click()
        page.wait_for_function("document.getElementById('jianghu-status').textContent.includes('Replay verified')")
        overflow = page.locator('#jianghu-panel').evaluate('(e)=>e.scrollWidth-e.clientWidth')
        if overflow > 1:
            print(json.dumps({'width': width, 'overflow': page.locator('#jianghu-panel').evaluate("e=>[...e.querySelectorAll('*')].filter(n=>n.getBoundingClientRect().width&&n.getBoundingClientRect().right>e.getBoundingClientRect().right+1).slice(0,20).map(n=>({tag:n.tagName,id:n.id,cls:n.className,part:n.dataset.rpgPart,select:n.dataset.rpgSelect,width:n.getBoundingClientRect().width,text:n.textContent.slice(0,80)}))")}), flush=True)
        assert overflow <= 1, (width, overflow)

        # Isolated controller tests with a real immutable state and full DOM.
        controller = page.evaluate("""async()=>{
          const state=structuredClone((await window.__RPG_READ()).state);
          delete state.skillCurriculum;
          const before=JSON.stringify(state),root=document.createElement('div');document.body.append(root);
          let status={state,busy:false,scopeKey:'isolated-a'},calls=0,resolve;
          const widget=window.__RPG_TEST.ui.mountRpgAdventure(root,{getStatus:()=>status,onAction:async()=>{calls++;await new Promise(r=>resolve=r);}});
          widget.refresh();root.querySelector('[data-rpg-select=ability]').dispatchEvent(new Event('change',{bubbles:true}));
          if(before!==JSON.stringify(state))throw Error('Rendering mutated state');
          const button=()=>root.querySelector('[data-rpg-action=enable-curriculum]');
          status={...status,scopeKey:'isolated-b'};button().click();if(calls)throw Error('Stale scope dispatched');
          button().click();button().click();if(calls!==1)throw Error('Double-click dispatched more than once');
          resolve();await new Promise(r=>setTimeout(r,0));
          status={...status,busy:true};widget.refresh();button().click();if(calls!==1)throw Error('Busy action dispatched');
          status={...status,busy:false};widget.refresh();widget.dispose();button().click();if(calls!==1)throw Error('Disposed action dispatched');
          root.remove();if(before!==JSON.stringify(state))throw Error('Controller changed state');
          return {readOnly:true,staleScope:true,doubleClick:true,busy:true,disposed:true};
        }""")
        if os.environ.get('JH_RPG_UI_SCREENSHOTS'):
            screenshot_dir = pathlib.Path(os.environ['JH_RPG_UI_SCREENSHOTS'])
            screenshot_dir.mkdir(parents=True, exist_ok=True)
            page.evaluate("()=>{for(const id of ['jh-character-setup','jh-adventure-panel','jh-source-panel','jh-config-panel'])document.getElementById(id).open=false;}")
            page.locator('#jh-rpg-adventure-panel > summary').scroll_into_view_if_needed()
            page.evaluate("()=>{const panel=document.getElementById('jianghu-panel'),section=document.getElementById('jh-rpg-adventure-panel');panel.scrollTop+=section.getBoundingClientRect().top-panel.getBoundingClientRect().top-75;}")
            page.screenshot(path=str(screenshot_dir / f'rpg-adventure-{width}.png'))
            page.evaluate("()=>{const panel=document.getElementById('jianghu-panel'),section=document.querySelector('[data-rpg-part=world-status]').closest('details');panel.scrollTop+=section.getBoundingClientRect().top-panel.getBoundingClientRect().top-75;}")
            page.screenshot(path=str(screenshot_dir / f'rpg-world-{width}.png'))

        # Main controller must discard controls and selected data across chats.
        page.evaluate("()=>{window.__JH_ST_CONTEXT.chatId='rpg-second';window.__JH_ST_CONTEXT.chatMetadata={};window.__JH_HOST_EMIT('CHAT_CHANGED');}")
        page.wait_for_function("document.getElementById('jianghu-state').textContent.includes('No campaign')")
        assert page.locator('#jh-rpg-adventure-root [data-rpg-part=body]').is_hidden()
        assert page.locator('#jh-rpg-adventure-root button[data-rpg-action]:visible:enabled').count() == 0
        # A fresh campaign rests at its real cottage with the initial WP deficit.
        page.locator('#jh-character-setup').evaluate('(e)=>e.open=true')
        page.locator('#jh-character-story').select_option('Hearth and Home')
        page.locator('#jh-character-name').fill('Full rest witness')
        page.locator('#jh-character-create').click()
        ready(page, 1)
        page.locator('#jh-rpg-adventure-panel').evaluate('(e)=>e.open=true')
        action(page, 'enable-rpg')
        assert page.locator('[data-rpg-select=ability]').input_value()
        assert page.locator('[data-rpg-select=destination]').input_value()
        action(page, 'enable-recovery')
        before_rest = read(page)
        assert before_rest['rpgProgression']['willpower'] < before_rest['rpgProgression']['maxWillpower']
        action(page, 'full-rest')
        after_rest = read(page)
        assert after_rest['logicalTick'] == before_rest['logicalTick'] + 16
        assert after_rest['resourceRecovery']['fullRests'] == 1
        assert after_rest['rpgProgression']['willpower'] == after_rest['rpgProgression']['maxWillpower']
        # Fresh contacts: the World work card must guide travel and a real
        # meeting before earning wages. Acceptance and payment remain explicit.
        action(page, 'enable-world')
        action(page, 'enable-npc-network')
        before_work = read(page)
        action(page, 'enable-work')
        assert read(page)['logicalTick'] == before_work['logicalTick']
        assert read(page)['wallets'] == before_work['wallets']
        assert 'Local engine day-labor policy' in page.locator('[data-rpg-part=work-terms]').inner_text()
        page.locator('[data-rpg-select=work-job]').select_option('amber-brew-service')
        for _ in range(24):
            if page.locator('[data-rpg-action=work-accept]').is_enabled():
                break
            if page.locator('[data-rpg-action=work-route]').is_visible():
                action(page, 'work-route')
            elif page.locator('[data-rpg-action=work-meet]').is_visible():
                action(page, 'work-meet')
            else:
                raise AssertionError(page.locator('[data-rpg-part=work-note]').inner_text())
        else:
            raise AssertionError('World work issuer could not be reached and met')
        assert read(page)['npcMemory']['contacts']['Brew Sister Yoon']['visits'] == 1
        for ticks, shift, amount in [(32, 'work-shift-short', 4), (128, 'work-shift-long', 16)]:
            before_accept = read(page)
            action(page, 'work-accept')
            accepted = read(page)
            assert accepted['logicalTick'] == before_accept['logicalTick']
            assert accepted['wallets'] == before_accept['wallets']
            assert page.locator('[data-rpg-select=work-job]').is_disabled()
            action(page, shift)
            unpaid = read(page)
            assert unpaid['logicalTick'] == accepted['logicalTick'] + ticks
            assert unpaid['wallets'] == accepted['wallets']
            assert unpaid['worldWork']['active']['pending']['amount'] == amount
            assert unpaid['worldWork']['active']['pending']['ticks'] == ticks
            assert f'{amount} stones await collection' in page.locator('[data-rpg-part=work-status]').inner_text()
            assert page.locator('[data-rpg-action=work-shift-short]').is_disabled()
            action(page, 'work-collect')
            paid = read(page)
            assert paid['logicalTick'] == unpaid['logicalTick']
            assert paid['wallets']['pc_001']['spirit_stones'] == unpaid['wallets']['pc_001']['spirit_stones'] + amount
            assert paid['worldWork']['active'] is None
            assert page.locator('[data-rpg-action=work-collect]').is_disabled()
            assert page.locator('[data-rpg-select=work-job]').is_enabled()
        worked = read(page)
        assert worked['worldWork']['totalEarned'] == worked['worldWork']['totalCollected'] == 20
        assert worked['worldWork']['shiftCount'] == worked['worldWork']['collectionCount'] == 2
        assert worked['wallets']['pc_001']['spirit_stones'] == before_work['wallets']['pc_001']['spirit_stones'] + 20
        page.locator('#jh-refresh').click()
        ready(page)
        assert read(page) == worked
        page.locator('#jh-config-panel').evaluate('(e)=>e.open=true')
        page.locator('#jh-verify').click()
        page.wait_for_function("document.getElementById('jianghu-status').textContent.includes('Replay verified')")
        assert page.locator('#jianghu-panel').evaluate('(e)=>e.scrollWidth-e.clientWidth') <= 1
        if os.environ.get('JH_RPG_UI_SCREENSHOTS'):
            page.evaluate("()=>{const panel=document.getElementById('jianghu-panel'),section=document.querySelector('[data-rpg-part=work-status]').closest('details');panel.scrollTop+=section.getBoundingClientRect().top-panel.getBoundingClientRect().top-75;}")
            page.screenshot(path=str(screenshot_dir / f'rpg-work-{width}.png'))
        assert errors == [], errors
        row = {'suite': 'RPG_ADVENTURE_UI', 'width': width, 'status': 'PASS', 'revision': expected['revision'], 'trips': expected['exploration']['trips'], 'world_trips': expected['worldExploration']['trips'], 'work_campaign_revision': worked['revision'], 'work_earned': worked['worldWork']['totalEarned'], 'work_collected': worked['worldWork']['totalCollected'], 'work_shifts': worked['worldWork']['shiftCount'], 'cases': ['explicit_opt_ins', 'escaped_name', 'curriculum_paid_study_practice', 'ordered_brewing_chapter_no_duplicate_rewards', 'ability_learn_use', 'natural_recovery_stone', 'safe_full_rest', 'higher_cultivation_admission_gate', 'academy_return', 'cave_seclusion', 'survey_cooldown', 'world_public_destinations', 'expanded_npc_network_preserves_contacts', 'simple_location_arrival_survey_return', 'whole_location_npc_meeting', 'void_walker_refuge_briefing', 'fortune_teller_reading_and_local_choice', 'realm_crossing_disclosure', 'all_twelve_guidance_modes', 'world_work_route_and_meeting', 'world_work_short_and_long_shift', 'world_work_explicit_once_only_payment', 'world_work_reload_replay', 'host_generation_lock', 'reload_replay', 'chat_scope_reset'], 'controller': controller, 'page_errors': 0, 'overflow_pixels': overflow}
        results.append(row)
        print(json.dumps(row), flush=True)
        page.close()

        # Use a separate Earth-Realm campaign because the main fixture is a
        # Mortal-Realm start and world-realm crossing is intentionally absent.
        void_page = browser.new_page(viewport={'width': width, 'height': 900})
        void_page.set_default_timeout(30000)
        void_errors = []
        void_page.on('pageerror', lambda error: void_errors.append(str(error)))
        void_page.route('https://jianghu.fixture/', lambda route: route.fulfill(status=200, content_type='text/html; charset=utf-8', body=html))
        void_page.goto('https://jianghu.fixture/', wait_until='domcontentloaded')
        void_page.locator('#jianghu-launcher').click()
        void_page.locator('#jh-character-setup').evaluate('(e)=>e.open=true')
        void_page.locator('#jh-character-story').select_option('Array Breaker')
        void_page.locator('#jh-character-area').select_option('Observation Altar')
        void_page.locator('#jh-character-name').fill('Void briefing witness')
        void_page.locator('#jh-character-create').click()
        ready(void_page, 1)
        void_page.locator('#jh-rpg-adventure-panel').evaluate('(e)=>e.open=true')
        for control in ['enable-quests', 'enable-world', 'enable-npc-network']:
            action(void_page, control)
        world_travel(void_page, 'Dimensional Breach Point')
        action(void_page, 'quest-void-walker-refuge-briefing-step')
        void_card = void_page.locator('[data-journey-chapter=void-walker-refuge-briefing]')
        for _ in range(6):
            if 'ready to file' in void_card.inner_text():
                break
            action(void_page, 'quest-void-walker-refuge-briefing-next')
        else:
            raise AssertionError('Void Walker refuge briefing did not complete through the player UI')
        void_state = read(void_page)
        void_evidence = void_state['journeyQuests']['records']['void-walker-refuge-briefing']['evidence']
        assert len(void_evidence) == 1 and void_evidence[0]['objectiveId'] == 'meet_void_echo_seven'
        assert void_evidence[0]['kind'] == 'VOID_WALKER_REFUGE_BRIEFING'
        assert void_state['voidWalkerBriefing']['receipt']['factsId'] == 'void-refuge-needs-v1'
        before_void_claim = void_state
        action(void_page, 'quest-void-walker-refuge-briefing-step')
        void_state = read(void_page)
        assert void_state['wallets'] == before_void_claim['wallets']
        assert void_state['sourceSystems']['inventory'] == before_void_claim['sourceSystems']['inventory']
        assert not void_page.evaluate("s=>window.__RPG_TEST.journey.journeyQuestView(s).find(q=>q.id==='void-walker-refuge-briefing').authoredStoryComplete", void_state)
        assert void_errors == [], void_errors
        void_page.close()

        fortune_page = browser.new_page(viewport={'width': width, 'height': 900})
        fortune_page.set_default_timeout(30000)
        fortune_errors = []
        fortune_page.on('pageerror', lambda error: fortune_errors.append(str(error)))
        fortune_page.route('https://jianghu.fixture/', lambda route: route.fulfill(status=200, content_type='text/html; charset=utf-8', body=html))
        fortune_page.goto('https://jianghu.fixture/', wait_until='domcontentloaded')
        fortune_page.locator('#jianghu-launcher').click()
        fortune_page.locator('#jh-character-setup').evaluate('(e)=>e.open=true')
        fortune_page.locator('#jh-character-story').select_option('A Seat at the Table')
        fortune_page.locator('#jh-character-name').fill('Jina reading witness')
        fortune_page.locator('#jh-character-create').click()
        ready(fortune_page, 1)
        fortune_page.locator('#jh-rpg-adventure-panel').evaluate('(e)=>e.open=true')
        for control in ['enable-quests', 'enable-world', 'enable-npc-network']:
            action(fortune_page, control)
        world_travel(fortune_page, 'Lantern Night Market')
        action(fortune_page, 'quest-fortune-teller-prophecy-reading-step')
        fortune_card = fortune_page.locator('[data-journey-chapter=fortune-teller-prophecy-reading]')
        for _ in range(8):
            if read(fortune_page).get('fortuneTellerReading', {}).get('receipt'):
                break
            action(fortune_page, 'quest-fortune-teller-prophecy-reading-next')
        else:
            raise AssertionError('Fortune Teller paid reading did not complete through the player UI')
        fortune_state = read(fortune_page)
        fortune_evidence = fortune_state['journeyQuests']['records']['fortune-teller-prophecy-reading']['evidence']
        assert len(fortune_evidence) == 1
        assert fortune_evidence[0]['objectiveId'] == 'ask_jina_for_a_reading'
        assert fortune_evidence[0]['kind'] == 'FORTUNE_TELLER_READING'
        fortune_receipt = fortune_state['fortuneTellerReading']['receipt']
        assert fortune_receipt['amount'] == 5
        assert fortune_receipt['balanceAfter'] == fortune_receipt['balanceBefore'] - 5
        assert fortune_state['wallets']['pc_001']['spirit_stones'] == fortune_receipt['balanceAfter']
        assert 'active' in fortune_card.inner_text()
        assert fortune_page.locator('[data-rpg-action=fortune-choice-prevent]').is_visible()
        assert fortune_page.locator('[data-rpg-action=fortune-choice-fulfill]').is_visible()
        assert fortune_page.locator('[data-rpg-action=fortune-choice-disprove]').is_visible()
        action(fortune_page, 'fortune-choice-disprove')
        fortune_state = read(fortune_page)
        choice = fortune_state['fortuneTellerProphecy']['receipt']
        assert choice['choice'] == 'disprove'
        assert 'deadlineTick' not in choice and 'prophecy' not in choice
        fortune_evidence = fortune_state['journeyQuests']['records']['fortune-teller-prophecy-reading']['evidence']
        assert [row['objectiveId'] for row in fortune_evidence] == [
            'ask_jina_for_a_reading', 'record_local_response_choice'
        ]
        assert 'ready to file' in fortune_card.inner_text()
        before_fortune_claim = fortune_state
        action(fortune_page, 'quest-fortune-teller-prophecy-reading-step')
        fortune_state = read(fortune_page)
        assert fortune_state['wallets'] == before_fortune_claim['wallets']
        assert not fortune_page.evaluate("s=>window.__RPG_TEST.journey.journeyQuestView(s).find(q=>q.id==='fortune-teller-prophecy-reading').authoredStoryComplete", fortune_state)
        assert fortune_errors == [], fortune_errors
        fortune_page.close()
    browser.close()
if os.environ.get('JH_RPG_UI_RESULTS'):
    pathlib.Path(os.environ['JH_RPG_UI_RESULTS']).write_text(json.dumps(results, indent=2) + '\n')
