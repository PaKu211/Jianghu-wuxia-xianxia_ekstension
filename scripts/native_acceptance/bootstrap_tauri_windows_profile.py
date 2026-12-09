#!/usr/bin/env python3
"""Initialize only the disposable Windows TauriTavern profile for acceptance."""

import argparse
import json
import pathlib
import time

from native_tauri_runtime import NativeTauri


parser = argparse.ArgumentParser()
parser.add_argument("--output", type=pathlib.Path, required=True)
args = parser.parse_args()
output = args.output.resolve()
output.mkdir(parents=True, exist_ok=True)

with NativeTauri(output) as runtime:
    inspector = runtime.ins
    inspector.wait("!!globalThis.SillyTavern?.getContext", timeout=90)
    time.sleep(1)
    if inspector.eval('!!document.querySelector("dialog[open] .onboarding")'):
        inspector.fill(
            "dialog[open] .popup-input", "Jianghu Native Acceptance"
        )
        inspector.click("dialog[open] .popup-button-ok")

    inspector.async_eval(
        "(async()=>{const c=SillyTavern.getContext();"
        "await new Promise(resolve=>c.eventSource.once(c.eventTypes.APP_READY,resolve));"
        "return true})()",
        timeout=90,
    )
    inspector.wait(
        "SillyTavern.getContext().loader.active().length===0",
        timeout=90,
    )

    seed = inspector.async_eval(
        """(async()=>{
          const c=SillyTavern.getContext();
          await c.getCharacters();
          let avatar=c.characters.find(x=>x.name==="Jianghu Acceptance Host")?.avatar;
          if(!avatar){
            const form=new FormData();
            form.set("ch_name","Jianghu Acceptance Host");
            form.set("description","Disposable local native acceptance character.");
            form.set("first_mes","The academy gate opens.");
            form.set("scenario","Jianghu acceptance only.");
            const response=await fetch("/api/characters/create",{
              method:"POST",
              headers:c.getRequestHeaders({omitContentType:true}),
              body:form
            });
            if(!response.ok)throw Error("Character create "+response.status);
            avatar=(await response.text()).trim();
            await c.getCharacters();
          }
          const fresh=SillyTavern.getContext();
          const index=fresh.characters.findIndex(x=>x.avatar===avatar);
          if(index<0)throw Error("Acceptance character was not listed after creation");
          await fresh.selectCharacterById(index);
          await fresh.saveMetadata();
          return {name:fresh.characters[index].name,avatar,index,
            chatId:SillyTavern.getContext().chatId};
        })()""",
        timeout=120,
    )
    assert seed["name"] == "Jianghu Acceptance Host", seed
    assert seed["avatar"] and seed["chatId"] is not None, seed
    inspector.wait(
        "SillyTavern.getContext().characters.some(x=>"
        'x.name==="Jianghu Acceptance Host")',
        timeout=30,
    )
    runtime.screenshot("initialized-profile.png")

    (output / "profile-seed.json").write_text(
        json.dumps(
            {
                "schema": "jianghu-tauritavern-windows-profile-seed-v1",
                "hostMocked": False,
                "character": seed,
                "createdThrough": "TauriTavern /api/characters/create",
                "selectionAndMetadataSave": "official host context APIs",
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print("PASS initialized isolated TauriTavern profile", flush=True)
