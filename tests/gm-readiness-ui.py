#!/usr/bin/env python3
"""Actual extension DOM: GM controls track delayed reloads and stale finalizers.

The host/storage/provider are controlled fixtures. No private UI session field is
read or modified. --observe-before-fix records the original lost-click defect;
the default run requires the corrected behavior and executes all lifecycle cases.
"""
import argparse
import json
import os
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright


parser = argparse.ArgumentParser()
parser.add_argument('--observe-before-fix', action='store_true')
args = parser.parse_args()
ROOT = Path(__file__).resolve().parents[1]
native_driver = (ROOT / 'scripts/native_acceptance/gm_review_dom.js').read_text()
fixture = subprocess.check_output(['node', str(ROOT / 'scripts/build_inline_host_fixture.cjs')], cwd=ROOT, text=True)
entry = "window.__JH_ENTRY=load('/src/index.js','/src/index.js');"
assert entry in fixture
fixture = fixture.replace(entry, """
window.__GM_READY_HELPERS={repo:load('/src/index.js','/src/core/repository.js'),host:load('/src/index.js','/src/host/adapters.js'),guard:load('/src/index.js','/src/ai/chat-reconcile.js'),model:load('/src/index.js','/src/host/gm-model.js')};
window.__GM_READY_READ=async()=>{const h=await __GM_READY_HELPERS.host.currentHost();return new __GM_READY_HELPERS.repo.CampaignRepository(h.storage).read('branch-main');};
const activeRead=__GM_READY_HELPERS.guard.ChatBranchReconciler.prototype.readActive;
__GM_READY_HELPERS.guard.ChatBranchReconciler.prototype.readActive=async function(...args){if(window.__GM_HOLD_READ){window.__GM_HOLD_READ=false;window.__GM_READ_ENTERED=true;await new Promise(resolve=>window.__GM_RELEASE_READ=resolve);}return activeRead.apply(this,args);};
const dispatch=__GM_READY_HELPERS.repo.CampaignRepository.prototype.dispatch;
__GM_READY_HELPERS.repo.CampaignRepository.prototype.dispatch=async function(...args){const result=await dispatch.apply(this,args);if(window.__GM_HOLD_ACK){window.__GM_HOLD_ACK=false;window.__GM_ACK_ENTERED=true;await new Promise(resolve=>window.__GM_RELEASE_ACK=resolve);}return result;};
window.__GM_READY_SNAPSHOT=()=>({source:document.querySelector('#jh-gm-source')?.textContent,input:document.querySelector('#jh-gm-input')?.value,output:document.querySelector('#jh-gm-output')?.textContent,status:document.querySelector('#jianghu-status')?.textContent,hud:document.querySelector('#jianghu-state')?.textContent,disabled:Object.fromEntries(['jh-gm-from-chat','jh-gm-chat-review','jh-gm-propose','jh-gm-ai','jh-gm-contract'].map(id=>[id,document.getElementById(id)?.disabled])),confirmDisabled:document.querySelector('#jh-gm-confirm')?.disabled,stopDisabled:document.querySelector('#jh-gm-stop')?.disabled});
""" + entry)
html = '<!doctype html><html><head><meta charset="UTF-8"><style>' + (ROOT / 'src/ui/style.css').read_text() + '''</style></head><body><script>
window.__GM_MODEL_PENDING=null;
window.__JH_ST_CONTEXT={chatMetadata:{},chatId:'gm-ready-main',chat:[{is_user:true,name:'Player',mes:'wait 3 ticks'}],mainApi:'openai',getChatCompletionModel:()=> 'pending-fixture',generateRaw(){return new Promise(resolve=>window.__GM_MODEL_PENDING=resolve);}};
</script><script>''' + fixture + '</script></body></html>'
evidence = {'suite': 'GM_CONTROL_READINESS_DOM', 'nativeHost': False, 'realProvider': False, 'width': 1280, 'cases': []}


def snapshot(page):
    return page.evaluate('__GM_READY_SNAPSHOT()')


def read(page):
    return page.evaluate('__GM_READY_READ()')


def ready(page, revision=1):
    page.wait_for_function("n=>document.querySelector('#jianghu-state').textContent.includes('Rev '+n)&&!document.querySelector('[data-creator-field=search]').disabled", arg=revision)


def release_read(page):
    page.evaluate('()=>{const release=window.__GM_RELEASE_READ;window.__GM_RELEASE_READ=null;release();}')


def hold_reload(page, event='MESSAGE_RECEIVED'):
    page.evaluate('event=>{window.__GM_READ_ENTERED=false;window.__GM_HOLD_READ=true;window.__JH_HOST_EMIT(event);}', event)
    page.wait_for_function('window.__GM_READ_ENTERED===true')


def all_disabled(state):
    return all(value is True for value in state['disabled'].values())


def persist():
    if os.environ.get('JH_GM_READY_RESULTS'):
        Path(os.environ['JH_GM_READY_RESULTS']).write_text(json.dumps(evidence, ensure_ascii=False, indent=2) + '\n')


with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, executable_path=os.environ.get('JH_CHROMIUM', '/tmp/chromium'), args=['--no-sandbox', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(30000)
    try:
        page.route('https://gm-readiness.fixture/', lambda route: route.fulfill(status=200, content_type='text/html; charset=utf-8', body=html))
        page.goto('https://gm-readiness.fixture/', wait_until='domcontentloaded')
        page.locator('#jianghu-launcher').click()
        page.locator('#jh-character-setup').evaluate('(node)=>node.open=true')
        page.locator('#jh-character-story').select_option('White Jade Initiate')
        page.locator('#jh-character-name').fill('GM readiness fixture')
        page.locator('#jh-character-create').click()
        ready(page)
        page.locator('#jh-gm-panel').evaluate('(node)=>node.open=true')
        original = read(page)

        # A genuine reload is paused at its asynchronous repository read.
        hold_reload(page)
        during = snapshot(page)
        delivered = page.evaluate("()=>{const button=document.querySelector('#jh-gm-from-chat');let count=0;const observe=()=>count++;button.addEventListener('click',observe,{capture:true,once:true});button.click();button.removeEventListener('click',observe,true);return count;}")
        after_click = snapshot(page)
        release_read(page)
        ready(page)
        after_release = snapshot(page)
        assert after_release['input'] == '' and after_release['source'].startswith('Manual input')
        assert read(page)['stateHash'] == original['stateHash']
        import_receipt = page.evaluate('()=>{' + native_driver + ';return startNativePlayerImport("wait 3 ticks",1,"gm-ready-main");}')
        assert import_receipt['ready'] and import_receipt['clickDelivered'] and import_receipt['observedClicks'] == 1, import_receipt
        page.wait_for_function("document.querySelector('#jh-gm-source').textContent.startsWith('Imported player message')&&document.querySelector('#jh-gm-input').value==='wait 3 ticks'")
        imported = snapshot(page)
        assert read(page)['stateHash'] == original['stateHash']
        case = {'name': 'reload_blocks_import_without_queuing', 'duringReload': during, 'clickEventsWhileReloading': delivered, 'afterAttempt': after_click, 'afterRelease': after_release, 'explicitClickAfterRelease': imported, 'nativeImportReceipt': import_receipt, 'stateUnchanged': True}
        evidence['cases'].append(case)
        if args.observe_before_fix:
            assert not during['disabled']['jh-gm-from-chat'] and delivered == 1
            assert after_click['input'] == '' and not after_click['source'].startswith('Imported player message')
            evidence.update(status='REPRODUCED_PRE_FIX_LOST_CLICK', pageErrors=errors)
            persist()
            print(json.dumps(evidence, ensure_ascii=False))
        else:
            assert all_disabled(during), during
            assert delivered == 0, case
            assert not any(after_release['disabled'].values()), after_release
            review_receipt = page.evaluate('()=>{' + native_driver + ';return startNativeImportedReview("wait 3 ticks");}')
            assert review_receipt['ready'] and review_receipt['started'] and review_receipt['observedClicks'] == 1, review_receipt
            case['nativeReviewReceipt'] = review_receipt
            page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled")
            assert read(page)['stateHash'] == original['stateHash']
            page.locator('#jh-gm-cancel').click()

            # A cancelled model result finishes under a newer paused reload.
            page.locator('#jh-gm-input').fill('I pause beside the academy gate for a brief moment.')
            page.locator('#jh-gm-ai').click()
            page.wait_for_function('typeof window.__GM_MODEL_PENDING==="function"')
            assert not snapshot(page)['stopDisabled']
            page.evaluate('()=>{__JH_ST_CONTEXT.chatMetadata=JSON.parse(JSON.stringify(__JH_ST_CONTEXT.chatMetadata));}')
            hold_reload(page, 'CHAT_CHANGED')
            page.evaluate("()=>{const resolve=window.__GM_MODEL_PENDING;window.__GM_MODEL_PENDING=null;resolve(JSON.stringify({version:1,action:{kind:'WAIT',payload:{ticks:1}}}));}")
            page.wait_for_function('!__GM_READY_HELPERS.model.modelInFlight()')
            page.evaluate('async()=>{await new Promise(resolve=>setTimeout(resolve,0));await new Promise(resolve=>setTimeout(resolve,0));}')
            late_review = snapshot(page)
            assert all_disabled(late_review), late_review
            release_read(page)
            ready(page)
            assert not any(snapshot(page)['disabled'].values())
            assert snapshot(page)['status'] == 'Campaign ready.'
            assert read(page)['stateHash'] == original['stateHash']
            evidence['cases'].append({'name': 'old_model_finalizer_does_not_enable_new_reload', 'afterLateResult': late_review, 'lateCommitCount': 0})

            # Host generation disables these same entry points until it ends.
            page.evaluate("__JH_HOST_EMIT('GENERATION_STARTED')")
            generating = snapshot(page)
            assert all_disabled(generating), generating
            page.evaluate("__JH_HOST_EMIT('GENERATION_ENDED')")
            assert not any(snapshot(page)['disabled'].values())
            evidence['cases'].append({'name': 'host_generation_gate', 'duringGeneration': generating})

            # A real commit acknowledgement arrives after switching to an empty chat.
            page.locator('#jh-gm-input').fill('wait 1 tick')
            page.locator('#jh-gm-propose').click()
            page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled")
            page.evaluate('()=>{window.__GM_ACK_ENTERED=false;window.__GM_HOLD_ACK=true;}')
            page.locator('#jh-gm-confirm').click()
            page.wait_for_function('window.__GM_ACK_ENTERED===true')
            page.evaluate("()=>{window.__GM_MAIN_META=__JH_ST_CONTEXT.chatMetadata;__JH_ST_CONTEXT.chatId='gm-ready-empty';__JH_ST_CONTEXT.chatMetadata={};__JH_ST_CONTEXT.chat=[];__JH_HOST_EMIT('CHAT_CHANGED');}")
            page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('No campaign')")
            page.evaluate('async()=>{const release=window.__GM_RELEASE_ACK;window.__GM_RELEASE_ACK=null;release();await new Promise(resolve=>setTimeout(resolve,0));await new Promise(resolve=>setTimeout(resolve,0));}')
            empty = snapshot(page)
            assert all_disabled(empty), empty
            assert empty['status'] == 'No campaign in this chat. Create a character or import a save.'
            assert read(page) is None
            page.evaluate("()=>{__JH_ST_CONTEXT.chatId='gm-ready-main';__JH_ST_CONTEXT.chatMetadata=window.__GM_MAIN_META;__JH_ST_CONTEXT.chat=[{is_user:true,name:'Player',mes:'wait 3 ticks'}];__JH_HOST_EMIT('CHAT_CHANGED');}")
            ready(page, 2)
            assert not any(snapshot(page)['disabled'].values())
            assert read(page)['state']['revision'] == 2
            evidence['cases'].append({'name': 'old_commit_finalizer_does_not_enable_empty_chat', 'emptyChatAfterLateAck': empty, 'emptyChatHasNoCampaign': True, 'originalCampaignRevision': 2})
            assert errors == [], errors
            evidence.update(status='PASS', caseCount=len(evidence['cases']), pageErrors=errors)
            persist()
            print(json.dumps(evidence, ensure_ascii=False))
    except BaseException as error:
        evidence.update(status='FAIL', error=str(error), pageErrors=errors, failureState=snapshot(page))
        persist()
        raise
    finally:
        browser.close()
