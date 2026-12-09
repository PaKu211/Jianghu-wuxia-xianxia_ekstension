#!/usr/bin/env python3
"""Provider-free native disable/re-enable acceptance for copied TauriTavern."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import pathlib
import time
import traceback
import uuid
import zipfile

from native_tauri_windows_runtime import NativeTauri


EXPECTED_PACKAGE_SHA256 = (
    "bc0f73c099a246e7e6282131cd7b2ff2d79d1004ce154bd6c98af2fd3731fde7"
)
EXPECTED_EXTENSION_VERSION = "0.60.13-alpha.1"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--package", type=pathlib.Path, required=True)
    parser.add_argument("--output", type=pathlib.Path, required=True)
    args = parser.parse_args()

    package = args.package.resolve(strict=True)
    package_sha256 = hashlib.sha256(package.read_bytes()).hexdigest()
    if package_sha256 != EXPECTED_PACKAGE_SHA256:
        raise SystemExit(f"Candidate package SHA-256 mismatch: {package_sha256}")
    with zipfile.ZipFile(package) as archive:
        manifest = json.loads(
            archive.read("jianghu-engine/manifest.json").decode("utf-8")
        )
    if manifest.get("version") != EXPECTED_EXTENSION_VERSION:
        raise SystemExit(
            f"Candidate extension version mismatch: {manifest.get('version')!r}"
        )

    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=False)
    result = {
        "schema": "jianghu-native-provider-free-extension-toggle-v1",
        "runId": uuid.uuid4().hex[:8],
        "hostVersion": os.environ.get("JH_TAURI_HOST_VERSION"),
        "hostExecutableSha256": os.environ[
            "JH_TAURI_WINDOWS_EXE_SHA256"
        ].lower(),
        "extensionVersion": manifest["version"],
        "packageSha256": package_sha256,
        "hostMocked": False,
        "providerRequestMade": False,
        "inferenceRequestedByProbe": False,
        "gates": [],
    }

    def save() -> None:
        (output / "results.json").write_text(
            json.dumps(result, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    def stage(name: str) -> None:
        result["lastStage"] = name
        save()

    def gate(name: str, **evidence) -> None:
        result["gates"].append({"name": name, "pass": True, **evidence})
        save()

    def defer_update_offer(ins) -> bool:
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            if "TauriTavern update available" in ins.eval(
                "document.body?.innerText||''"
            ):
                clicked = ins.eval(
                    "(()=>{const b=document.querySelector("
                    "'button.popup-button-cancel[data-i18n=\"Later\"]');"
                    "if(!b||b.textContent.trim()!=='Later')return false;"
                    "b.click();return true;})()"
                )
                if not clicked:
                    raise RuntimeError(
                        "Update offer appeared without its documented Later control"
                    )
                ins.wait(
                    "!document.body.innerText.includes("
                    "'TauriTavern update available')",
                    timeout=30,
                )
                return True
            time.sleep(0.2)
        return False

    runtime = None
    inspector = None
    needs_enable = False
    try:
        stage("launch-isolated-native-host")
        runtime = NativeTauri(output)
        runtime.__enter__()
        inspector = runtime.ins
        inspector.wait("!!globalThis.SillyTavern?.getContext", timeout=60)
        inspector.wait('!!document.querySelector("#jianghu-launcher")', timeout=60)
        inspector.async_eval(
            "new Promise(resolve=>{const c=SillyTavern.getContext();"
            "c.eventSource.once(c.eventTypes.APP_READY,resolve);})",
            timeout=60,
        )
        inspector.wait(
            "SillyTavern.getContext().loader.active().length===0", timeout=60
        )
        result["updateOfferDeferred"] = defer_update_offer(inspector)

        stage("create-disposable-campaign")
        character_index = inspector.eval(
            'SillyTavern.getContext().characters.findIndex('
            'x=>x.name==="Jianghu Acceptance Host")'
        )
        if character_index < 0:
            raise RuntimeError("Synthetic acceptance character is missing")
        inspector.async_eval(
            "(async()=>{const c=SillyTavern.getContext();"
            "await c.selectCharacterById(c.characters.findIndex("
            'x=>x.name==="Jianghu Acceptance Host"));})()'
        )
        inspector.wait(
            "SillyTavern.getContext().loader.active().length===0", timeout=60
        )
        chat_id = inspector.async_eval(
            "(async()=>{const {doNewChat}=await import('/script.js');"
            "await doNewChat();await SillyTavern.getContext().saveMetadata();"
            "return SillyTavern.getContext().chatId;})()",
            timeout=60,
        )
        inspector.wait(
            "SillyTavern.getContext().loader.active().length===0", timeout=60
        )
        time.sleep(0.5)
        inspector.wait(
            'document.querySelector("#jianghu-state")?.textContent'
            '.includes("No campaign")',
            timeout=60,
        )
        if inspector.eval('document.querySelector("#jianghu-panel").hidden'):
            inspector.click("#jianghu-launcher")
        if "TauriTavern update available" in inspector.eval(
            "document.body?.innerText||''"
        ):
            result["updateOfferDeferred"] = (
                defer_update_offer(inspector) or result["updateOfferDeferred"]
            )

        character_name = f"Native Toggle {result['runId']}"
        inspector.eval('document.querySelector("#jh-character-setup").open=true')
        inspector.wait(
            '!!document.querySelector("#jh-character-name")&&'
            '!document.querySelector("#jh-character-name").disabled',
            timeout=30,
        )
        fill = inspector.call(
            "Runtime.evaluate",
            {
                "expression": (
                    "(()=>{const e=document.querySelector('#jh-character-name');"
                    "if(!e||e.disabled)throw Error('Unavailable input');"
                    f"e.value={json.dumps(character_name)};"
                    "e.dispatchEvent(new Event('input',{bubbles:true}));"
                    "e.dispatchEvent(new Event('change',{bubbles:true}));"
                    "return true;})()"
                ),
                "returnByValue": True,
                "awaitPromise": False,
            },
        )
        if fill.get("exceptionDetails") or fill.get("result", {}).get("value") is not True:
            raise RuntimeError(
                "Native character input failed: " + json.dumps(fill, ensure_ascii=False)
            )
        inspector.wait(
            '!document.querySelector("#jh-character-create").disabled', timeout=30
        )
        inspector.click("#jh-character-create")
        inspector.wait(
            'document.querySelector("#jianghu-state").textContent.includes("Rev 1")',
            timeout=60,
        )

        stage("load-native-campaign-and-model-observer")
        inspector.async_eval(
            "(async()=>{const b='/scripts/extensions/third-party/"
            "jianghu-engine/src/';globalThis.__JH_TOGGLE_MODULES={"
            "...(await import(b+'host/adapters.js')),"
            "...(await import(b+'core/repository.js')),"
            "...(await import(b+'ai/chat-reconcile.js')),"
            "...(await import(b+'host/gm-model.js'))};return true;})()"
        )
        read_state = (
            "(async()=>{const {currentHost,CampaignRepository,"
            "ChatBranchReconciler}=__JH_TOGGLE_MODULES;"
            "const h=await currentHost(),r=new CampaignRepository(h.storage),"
            "g=new ChatBranchReconciler(r,h.storage,h.chatId),"
            "b=await g.activeBranch();return r.read(b);})()"
        )
        before = inspector.async_eval(read_state, timeout=60)
        inspector.eval(
            'document.querySelector("#jh-config-panel").open=true;'
            'const e=document.querySelector("#jh-injection");if(!e.checked)e.click();'
        )
        prompt = inspector.async_eval(
            "(async()=>{const c=SillyTavern.getContext();"
            "await jianghuGenerateInterceptor(c.chat.slice(),8192,()=>{},'normal');"
            "return c.extensionPrompts['jianghu.engine.v1.narrator'];})()",
            timeout=60,
        )
        if not prompt or "[JIANGHU_STATE_READ_ONLY]" not in prompt.get("value", ""):
            raise AssertionError(
                "Delivered interceptor did not populate the read-only prompt slot"
            )
        inspector.eval(
            "globalThis.__JH_TOGGLE_EVENTS=[];"
            "const c=SillyTavern.getContext();"
            "c.eventSource.on(c.eventTypes.GENERATION_STARTED,"
            "(type,options,dryRun)=>__JH_TOGGLE_EVENTS.push({type,dryRun}));"
        )

        stage("disable-through-host-manager")
        needs_enable = True
        inspector.async_eval(
            "(async()=>await (await import('/scripts/extensions.js'))"
            ".disableExtension('third-party/jianghu-engine',false))()",
            timeout=60,
        )
        inspector.wait(
            'document.querySelectorAll("#jianghu-launcher").length===0&&'
            'document.querySelectorAll("#jianghu-panel").length===0',
            timeout=60,
        )
        removed = inspector.eval(
            "({launchers:document.querySelectorAll('#jianghu-launcher').length,"
            "panels:document.querySelectorAll('#jianghu-panel').length,"
            "slot:SillyTavern.getContext().extensionPrompts"
            "['jianghu.engine.v1.narrator']?.value||''})"
        )
        if removed != {"launchers": 0, "panels": 0, "slot": ""}:
            raise AssertionError(f"Disable did not clear UI and prompt: {removed!r}")
        disabled_state = inspector.async_eval(read_state, timeout=60)
        if disabled_state["stateHash"] != before["stateHash"]:
            raise AssertionError("Disable changed canonical campaign state")
        gate(
            "native_disable_clears_ui_and_prompt_without_state_mutation",
            chatId=chat_id,
            removed=removed,
            unchangedStateHash=before["stateHash"],
        )

        stage("enable-through-host-manager")
        inspector.async_eval(
            "(async()=>await (await import('/scripts/extensions.js'))"
            ".enableExtension('third-party/jianghu-engine',false))()",
            timeout=60,
        )
        inspector.wait(
            'document.querySelectorAll("#jianghu-launcher").length===1&&'
            'document.querySelectorAll("#jianghu-panel").length===1',
            timeout=60,
        )
        if inspector.eval('document.querySelector("#jianghu-panel").hidden'):
            inspector.click("#jianghu-launcher")
        inspector.wait(
            'document.querySelector("#jianghu-state")?.textContent'
            '.includes("Rev 1")',
            timeout=60,
        )
        after_enable = inspector.async_eval(read_state, timeout=60)
        if after_enable["stateHash"] != before["stateHash"]:
            raise AssertionError("Re-enable changed canonical campaign state")
        needs_enable = False
        panel_after_enable = inspector.eval(
            "({hidden:document.querySelector('#jianghu-panel').hidden,"
            "status:document.querySelector('#jianghu-status').textContent,"
            "state:document.querySelector('#jianghu-state').textContent.slice(0,100),"
            "readOnlyInjection:document.querySelector('#jh-injection')?.checked})"
        )

        revision = before["state"]["revision"]
        logical_tick = before["state"]["logicalTick"]
        stage("commit-one-local-wait")
        inspector.click('#jh-actions button[data-kind="WAIT"]')
        inspector.wait(
            f'document.querySelector("#jianghu-state").textContent'
            f'.includes("Rev {revision + 1}")',
            timeout=90,
        )
        final = inspector.async_eval(read_state, timeout=60)
        if (
            final["state"]["revision"] != revision + 1
            or final["state"]["logicalTick"] != logical_tick + 1
        ):
            raise AssertionError("One click did not commit exactly one WAIT")

        stage("replay-and-no-inference-check")
        inspector.eval('document.querySelector("#jh-config-panel").open=true')
        inspector.click("#jh-verify")
        inspector.wait(
            'document.querySelector("#jianghu-status").textContent'
            '.includes("Replay verified")',
            timeout=90,
        )
        events = inspector.eval("__JH_TOGGLE_EVENTS")
        model_in_flight = inspector.eval("__JH_TOGGLE_MODULES.modelInFlight()")
        if any(event.get("dryRun") is not True for event in events):
            raise AssertionError(f"Non-dry-run generation event observed: {events!r}")
        if model_in_flight:
            raise AssertionError("A model request unexpectedly remained in flight")
        gate(
            "native_reenable_single_dispatch_without_inference",
            panelAfterEnable=panel_after_enable,
            beforeStateHash=before["stateHash"],
            stateHash=final["stateHash"],
            revision=final["state"]["revision"],
            logicalTick=final["state"]["logicalTick"],
            events=events,
            modelInFlight=model_in_flight,
            providerRequestMade=False,
            inferenceRequestedByProbe=False,
        )
        runtime.screenshot("extension-enabled-final.png")
        result["pass"] = True
        result.pop("lastStage", None)
    except Exception as error:
        result["failure"] = {
            "error": str(error),
            "traceback": traceback.format_exc(),
        }
        if inspector is not None:
            try:
                (output / "failure-ui.txt").write_text(
                    inspector.eval("document.body.innerText"), encoding="utf-8"
                )
                runtime.screenshot("failure.png")
                (output / "devtools-events.json").write_text(
                    json.dumps(inspector.events, ensure_ascii=False, indent=2) + "\n",
                    encoding="utf-8",
                )
            except Exception:
                pass
    finally:
        if needs_enable and inspector is not None:
            try:
                inspector.async_eval(
                    "(async()=>await (await import('/scripts/extensions.js'))"
                    ".enableExtension('third-party/jianghu-engine',false))()",
                    timeout=60,
                )
                inspector.wait(
                    'document.querySelectorAll("#jianghu-launcher").length===1&&'
                    'document.querySelectorAll("#jianghu-panel").length===1',
                    timeout=60,
                )
                if inspector.eval('document.querySelector("#jianghu-panel").hidden'):
                    inspector.click("#jianghu-launcher")
            except Exception:
                pass
        if runtime is not None:
            runtime.__exit__(None, None, None)

    save()
    print(json.dumps(result, ensure_ascii=False), flush=True)
    return 0 if result.get("pass") else 1


if __name__ == "__main__":
    raise SystemExit(main())
