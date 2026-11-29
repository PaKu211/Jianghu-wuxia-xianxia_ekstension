#!/usr/bin/env python3
"""Real group-chat readiness, Creator edits and durable replay on pinned Tauri.

Creates only a uniquely named synthetic test group through official host APIs.
The runtime, group metadata and Rust campaign store are not mocked.
"""
import argparse
import hashlib
import json
import pathlib
import subprocess
import time
import traceback
import uuid

from native_tauri_runtime import NativeTauri, HOST

parser = argparse.ArgumentParser()
parser.add_argument('--output', type=pathlib.Path, required=True)
parser.add_argument('--package', type=pathlib.Path, required=True)
args = parser.parse_args()
OUT = args.output.resolve()
OUT.mkdir(parents=True, exist_ok=True)
TARGET = HOST / 'squashfs-root/usr/bin/data/default-user/extensions/jianghu-engine'
run_id = uuid.uuid4().hex[:12]
R = {
    'schema': 'jianghu-native-group-readiness-v1',
    'hostVersion': '2.4.0',
    'hostCommit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=HOST / 'TauriTavern', text=True).strip(),
    'extensionVersion': json.loads((TARGET / 'manifest.json').read_text())['version'],
    'packageSha256': hashlib.sha256(args.package.read_bytes()).hexdigest(),
    'hostMocked': False,
    'driver': 'Official group APIs, delivered Creator DOM controls, real WebKitGTK and Rust group store',
    'fileHashes': {p.relative_to(TARGET).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(TARGET.rglob('*')) if p.is_file()},
    'runId': run_id,
    'gates': [],
}

def save():
    (OUT / 'results.json').write_text(json.dumps(R, ensure_ascii=False, indent=2) + '\n')

def gate(name, **evidence):
    row = {'name': name, 'pass': True, **evidence}
    R['gates'].append(row)
    save()
    print(json.dumps(row, ensure_ascii=False), flush=True)

def host_idle(ins):
    ins.wait('SillyTavern.getContext().loader.active().length === 0', timeout=60)

def setup(ins):
    ins.wait('!!globalThis.SillyTavern?.getContext', timeout=60)
    ins.wait('!!document.querySelector("#jianghu-launcher")', timeout=60)
    ins.async_eval('new Promise(resolve => { const c = SillyTavern.getContext(); c.eventSource.once(c.eventTypes.APP_READY, resolve); })', timeout=60)
    host_idle(ins)

def strict_toasts(ins):
    errors = ins.eval('[...document.querySelectorAll(".toast-error")].map(e => e.textContent)')
    known = [v for v in errors if 'Failed to check for update' in v and 'GitHub API request failed' in v]
    R['knownUnrelatedHostWarnings'] = sorted(set(R.get('knownUnrelatedHostWarnings', []) + known))
    assert not [v for v in errors if v not in known], errors

def open_group(ins, group):
    host_idle(ins)
    ins.async_eval('(async () => { const c = SillyTavern.getContext(); await c.getCharacters(); await c.openGroupChat(' + json.dumps(group['groupId']) + ',' + json.dumps(group['chatId']) + '); await SillyTavern.getContext().saveMetadata(); return true; })()', timeout=90)
    host_idle(ins)
    ins.wait('String(SillyTavern.getContext().groupId) === ' + json.dumps(str(group['groupId'])) + ' && SillyTavern.getContext().chatId === ' + json.dumps(group['chatId']), timeout=60)
    if ins.eval('document.querySelector("#jianghu-panel").hidden'):
        ins.click('#jianghu-launcher')
    ins.async_eval('(async () => { const b = "/scripts/extensions/third-party/jianghu-engine/src/"; globalThis.__JH_GROUP_MODULES = { ...(await import(b + "host/adapters.js")), ...(await import(b + "core/repository.js")), ...(await import(b + "ai/chat-reconcile.js")) }; return true; })()')

def api(ins, body):
    return ins.async_eval('(async () => { const {currentHost, CampaignRepository, ChatBranchReconciler} = __JH_GROUP_MODULES; const host = await currentHost(), repo = new CampaignRepository(host.storage), guard = new ChatBranchReconciler(repo, host.storage, host.chatId); ' + body + ' })()', timeout=90)

def verify(ins):
    ins.eval('document.querySelector("#jh-config-panel").open = true')
    ins.click('#jh-verify')
    ins.wait('document.querySelector("#jianghu-status").textContent.includes("Replay verified")', timeout=90)

save()
with NativeTauri(OUT) as runtime:
    ins = runtime.ins
    try:
        setup(ins)
        seed = {'name': 'Jianghu Creator Group ' + run_id, 'chatId': 'jianghu-group-' + run_id}
        group = ins.async_eval('''(async () => {
            const seed = SEED, c = SillyTavern.getContext();
            const character = c.characters.find(row => row.name === 'Jianghu Acceptance Host');
            if (!character?.avatar) throw Error('Synthetic test character absent');
            const post = async (path, body) => {
                const response = await fetch(path, {method:'POST', headers:c.getRequestHeaders(), body:JSON.stringify(body)});
                const value = await response.json();
                if (!response.ok) throw Error(path + ': ' + JSON.stringify(value));
                return value;
            };
            const created = await post('/api/groups/create', {
                name:seed.name, members:[character.avatar], avatar_url:'img/five.png',
                allow_self_responses:false, activation_strategy:0, generation_mode:0,
                disabled_members:[], fav:false, chat_id:seed.chatId, chats:[seed.chatId], auto_mode_delay:5
            });
            if (!created.id) throw Error('Group creation returned no ID');
            const integrity = crypto.randomUUID();
            await post('/api/chats/group/save', {id:seed.chatId, force:false, chat:[{
                user_name:'Jianghu Native Acceptance', character_name:seed.name,
                create_date:new Date().toISOString(), chat_metadata:{integrity}
            }]});
            return {groupId:created.id, chatId:seed.chatId, name:seed.name, integrity};
        })()'''.replace('SEED', json.dumps(seed)), timeout=90)
        R['syntheticGroup'] = group
        save()
        open_group(ins, group)
        # The delivered character form validates lazily when its details open.
        # Exercise that player action before requiring an enabled Create button.
        ins.eval('document.querySelector("#jh-character-setup").open = true')
        ins.wait('document.querySelector("#jianghu-state").textContent.includes("No campaign") && !document.querySelector("#jh-character-create").disabled', timeout=90)
        identity = ins.async_eval('(async () => { const h = __TAURITAVERN__.api.chat.current.handle(); return {ref:h.ref, stableId:await h.stableId(), metadata:await h.metadata.get(), keys:await h.store.listKeys({namespace:"jianghu.engine.v1"})}; })()')
        assert identity['ref']['kind'] == 'group'
        assert identity['ref']['chatId'] == identity['stableId'] == group['chatId']
        assert identity['metadata']['integrity'] == group['integrity']
        assert identity['keys'] == []
        assert api(ins, 'return await guard.readActive();') is None
        ins.eval('document.querySelector("#jh-config-panel").open = true')
        ins.click('#jh-native-preflight')
        ins.wait('document.querySelector("#jh-native-report").textContent.includes("READ_ONLY_PREFLIGHT")', timeout=60)
        preflight = json.loads(ins.eval('document.querySelector("#jh-native-report").textContent'))
        assert preflight['platform'] == 'tauritavern' and preflight['capabilities']['storage'] and preflight['error'] is None
        strict_toasts(ins)
        gate('native_group_persisted_metadata_and_readiness', identity=identity, preflight=preflight, emptyCampaign=True)

        creator_driver = pathlib.Path(__file__).with_name('creator_dom_campaign.js').read_text()
        creator = ins.async_eval('(async () => {' + creator_driver + '; return await runNativeCreatorCampaign(); })()', timeout=180)
        verify(ins)
        strict_toasts(ins)
        row = api(ins, 'return await guard.readActive();')
        assert row['stateHash'] == creator['stateHash']
        ins = runtime.restart()
        setup(ins)
        open_group(ins, group)
        ins.wait('document.querySelector("#jianghu-state").textContent.includes("Rev ' + str(creator['revision']) + '") && !document.querySelector("[data-creator-field=search]").disabled', timeout=90)
        restored = api(ins, 'return await guard.readActive();')
        assert restored['stateHash'] == creator['stateHash']
        assert restored['state']['creatorTools']['agentMode'] == 'off'
        assert restored['state']['wallets']['pc_001']['spirit_stones'] == 1000077
        verify(ins)
        strict_toasts(ins)
        gate('native_group_creator_edits_and_process_restart', **creator, restoredHash=restored['stateHash'], restoredWallet=1000077, actualProcessRestart=True)
        R['pass'] = True
        save()
        print('PASS actual native group readiness, Creator edits and durable replay', flush=True)
    except Exception as error:
        R['failure'] = {'error': str(error), 'traceback': traceback.format_exc()}
        save()
        try:
            (OUT / 'failure-ui.txt').write_text(ins.eval('document.body.innerText'))
            (OUT / 'failure-console.json').write_text(json.dumps(ins.events, ensure_ascii=False, indent=2))
        except Exception:
            pass
        raise
