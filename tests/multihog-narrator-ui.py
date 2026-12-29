#!/usr/bin/env python3
"""Real extension UI, simulated Multihog server-owned turn. No live provider."""
import json
import os
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium

ROOT = Path(__file__).resolve().parents[1]
script = subprocess.check_output(
    ['node', 'scripts/build_inline_host_fixture.cjs'], cwd=ROOT, text=True
)
entry = "window.__JH_ENTRY=load('/src/index.js','/src/index.js');"
assert script.count(entry) == 1
script = script.replace(entry, """
__ctx.eventTypes.GENERATION_AFTER_COMMANDS = 'after_commands';
__ctx.getCurrentChatId = () => __ctx.chatId === 'opening' ? 'id' : 'other-id';
window.turn = async (options = {}, dryRun = false) => {
    const opts = {serverOwned:true, chatId:'id', signal:new AbortController().signal, ...options};
    for (const listener of __events.get('after_commands') || []) {
        await listener('normal', opts, dryRun);
    }
    // Multihog public/script.js collects qualifying slots immediately, without filter callbacks.
    return [...__slots].filter(([key, slot]) => key.startsWith('script_inject_') && slot.value.trim())
        .map(([key, slot]) => [key, slot.value]);
};
window.hasPrompt = () => [...__slots.values()].some(slot => slot.value.trim());
""" + entry)
html = (
    '<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" '
    'content="width=device-width,initial-scale=1"><style>'
    + (ROOT / 'src/ui/style.css').read_text()
    + '</style></head><body><script>window.__JH_ST_CONTEXT={chatMetadata:{},'
    'chatId:"opening",chat:[]};</script><script>' + script + '</script></body></html>'
)


def exercise(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('https://jianghu.fixture/', lambda route: route.fulfill(
        content_type='text/html; charset=utf-8', body=html))
    page.goto('https://jianghu.fixture/', wait_until='domcontentloaded')
    page.locator('#jianghu-launcher').click()
    page.locator('#jh-character-setup').evaluate('(e)=>e.open=true')
    page.locator('#jh-character-story').select_option('White Jade Initiate')
    page.locator('#jh-character-name').fill('Lin Yue')
    page.locator('#jh-character-create').click()
    page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('Rev 1')")
    assert page.evaluate('turn()') == [], 'Injection must remain opt-in'
    page.locator('#jh-config-panel').evaluate('(e)=>e.open=true')
    page.locator('#jh-injection').check()
    default_turn = page.evaluate('turn()')
    assert len(default_turn) == 1 and 'White Jade' in default_turn[0][1]
    page.locator('#jh-token-budget').select_option('600')
    before = page.evaluate('turn()')
    assert len(before) == 1 and before[0][0] == 'script_inject_jianghu.engine.v1.narrator', before
    status = page.locator('#jh-narrator-link')
    assert 'Multihog · context staged' in status.text_content(), status.text_content()
    assert 'White Jade' in before[0][1], before
    assert not page.evaluate('window.__JH_HOST_SLOT()?.value'), 'Duplicate standard prompt'
    page.evaluate("__JH_HOST_EMIT('GENERATION_STARTED')")
    assert not page.evaluate('hasPrompt()')
    page.evaluate("__JH_HOST_EMIT('GENERATION_ENDED')")
    page.locator('#jh-actions [data-kind="WAIT"]').click()
    page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('Rev 2')")
    after = page.evaluate('turn()')
    assert len(after) == 1 and after[0][1] != before[0][1], (before, after)
    assert 'WAIT:' in after[0][1] and 'CHARACTER_CREATE:' not in after[0][1], after
    if os.environ.get('MULTIHOG_ROOT'):
        module = Path(os.environ['MULTIHOG_ROOT']).resolve() / 'public/scripts/multihog/prompt-snapshot.js'
        subprocess.run(['node', '--input-type=module', '-e', """
            import assert from 'node:assert/strict';
            import { readFileSync } from 'node:fs';
            const {composeNarratorMessages} = await import(process.argv[1]);
            const root = new URL('../../../',process.argv[1]);
            const util = await import(new URL('src/util.js',root));
            util.setConfigFilePath(new URL('default/config.yaml',root).pathname);
            const {buildProviderRequest} = await import(new URL('src/multihog/provider-dispatch.js',root));
            for (const content of JSON.parse(readFileSync(0,'utf8'))) {
                const extensionPrompts = [{content, position:'inChat', depth:0, role:'system'}];
                const messages = composeNarratorMessages({extensionPrompts});
                assert.equal(messages.filter(m=>m.role==='system' && m.content===content).length,1);
                for(const provider of ['openai','openrouter']){
                    const request=buildProviderRequest({profile:{provider,config:{model:'test'}},
                        secrets:{apiKey:'offline-placeholder'},messages});
                    assert.equal(request.body.messages.filter(m=>m.content===content).length,1);
                }
                assert.ok(!JSON.stringify(composeNarratorMessages({extensionPrompts,skipWIAN:true})).includes('JIANGHU_STATE_READ_ONLY'));
            }
        """,module.as_uri()],input=json.dumps([default_turn[0][1],before[0][1],after[0][1]]),text=True,check=True)
    assert page.evaluate('turn({chatId:"stale"})') == []
    assert page.evaluate('turn({skipWIAN:true})') == []
    assert page.evaluate('turn({}, true)') == []
    assert page.evaluate('turn({serverOwned:false})') == []
    assert page.evaluate('turn()') == after
    page.evaluate("__JH_HOST_EMIT('MESSAGE_RECEIVED')")
    assert 'Host received a message' in status.text_content(), status.text_content()
    assert not page.evaluate('hasPrompt()')
    page.wait_for_function("async () => (await turn()).length === 1")
    assert page.evaluate('turn()') == after
    page.evaluate("""() => {
        __JH_ST_CONTEXT.chat.push({is_user:true,mes:'*Aku duduk bersila dan bermeditasi.*',send_date:'2026-12-29'});
        __JH_HOST_EMIT('MESSAGE_RECEIVED');
    }""")
    page.wait_for_function("document.querySelector('#jianghu-launcher').dataset.turn==='Meditate'")
    page.locator('#jh-turn-review').click()
    page.wait_for_function("!document.querySelector('#jh-gm-confirm').disabled || document.querySelector('#jh-gm-output').textContent.includes('not accepted')")
    assert 'MEDITATE' in page.locator('#jh-gm-output').text_content(),page.locator('#jh-gm-output').text_content()
    assert 'Cultivation 0% → 5%' in page.locator('#jh-gm-output').text_content(),page.locator('#jh-gm-output').text_content()
    assert 'Rev 2' in page.locator('#jianghu-state').text_content()
    page.locator('#jh-gm-confirm').click()
    page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('Rev 3')")
    page.wait_for_function("async () => (await turn())[0]?.[1].includes('MEDITATE')")
    assert not page.locator('#jh-turn-review').is_visible()
    page.locator('#jh-retreat').evaluate('(e)=>e.open=true')
    page.locator('#jh-retreat-target').fill('20')
    page.locator('#jh-retreat-run').click()
    page.wait_for_function("!document.querySelector('#jh-retreat-run').disabled")
    report=page.locator('#jh-retreat-result').text_content()
    assert 'Sessions 3' in report and '20%' in report and 'Time +3' in report,report
    assert 'Rev 6' in page.locator('#jianghu-state').text_content()
    assert 'Cultivation 20%' in page.evaluate('turn()')[0][1]
    page.evaluate("""() => {
        __JH_ST_CONTEXT.chatId='other';
        __JH_ST_CONTEXT.chatMetadata={};
        __JH_HOST_EMIT('CHAT_CHANGED');
    }""")
    assert not page.evaluate('hasPrompt()'), 'Narration leaked to another chat'
    page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('No campaign')")
    assert page.evaluate('turn({chatId:"other-id"})') == []
    page.locator('#jh-create').click(timeout=4000)
    page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('Rev 0')",timeout=4000)
    page.locator('#jh-fight').evaluate('e=>e.open=true')
    page.wait_for_function("document.querySelector('#jh-fight-choice').options.length>1",timeout=4000)
    moves=page.locator('#jh-fight-choice')
    attack=moves.evaluate("e=>Array.from(e.options).find(o=>o.text.includes('basic sword'))?.value")
    assert attack,moves.text_content()
    moves.select_option(attack)
    page.locator('#jh-fight-run').click(timeout=4000)
    page.wait_for_function("document.querySelector('#jianghu-state').textContent.includes('Rev 1')",timeout=4000)
    exchange=page.evaluate('turn({chatId:"other-id"})')
    assert len(exchange)==1 and 'Player decides the next move' in exchange[0][1],exchange
    result=page.locator('#jh-fight-result').text_content()
    assert 'basic sword' in exchange[0][1] and result and result in exchange[0][1],(result,exchange)
    assert page.locator('#jh-fight-run').is_disabled()
    assert not errors, errors
    assert not page.evaluate('document.documentElement.scrollWidth > innerWidth + 2')


with sync_playwright() as playwright:
    browser = launch_chromium(playwright.chromium, headless=True,
                              args=['--no-sandbox', '--disable-dev-shm-usage'])
    for width in (390, 1280):
        page = browser.new_page(viewport={'width': width, 'height': 900})
        exercise(page)
        page.close()
        print(json.dumps({'fixture': 'Multihog White Jade', 'width': width, 'pass': True}))
    browser.close()
