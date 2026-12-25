# Next-stage handoff — Gate 1 closure

**Current disposition:** Gate 1 — Verified Foundation is **NOT PASS**. Gate 2 is held.

**Baseline:** `69e2d10eaec894ebb5ee8367c692ee3adb2b10e0`, branch `multihog-jianghu`.

**Git delivery:** verification/code and Gate 1 notes are committed as [`6f9c301`](https://github.com/PaKu211/Jianghu-wuxia-xianxia_ekstension/commit/6f9c301409d5a290c3915a6ae02b6f1744947585) and pushed to `origin/multihog-jianghu`. This is a source/evidence push, not a release.

**Artifacts:** candidate ZIPs are local only; none was installed, published, or distributed.

## Completed local verification

- The full configured browser sequence passed: `npm.cmd run verify:browser` exited 0 with 21 task groups and 53 `PASS` log records. Log and screenshots are in `C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-gate1-20261208`. This is mock-host evidence only.
- `npm.cmd run verify` passed, including typecheck, 1,972/1,972 Node tests, stress/generated-data checks, implementation audit, and browser resolver tests. `npm.cmd run test:browser-resolver` independently passed 10/10.
- The rebuilt candidate artifacts are in `C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-gate1-final-20261208`. The privacy-filtered extension ZIP SHA-256 is `bc0f73c099a246e7e6282131cd7b2ff2d79d1004ce154bd6c98af2fd3731fde7`; the package builder verified CRC, entry sets, and contents. The artifact is not installed or published.

## Do next — in order

1. Provide a disposable SillyTavern host/test root. No SillyTavern installation was found in the inspected local Windows locations or WSL home; `JH_NATIVE_HOSTS` is unset.
2. TauriTavern 2.4.0 is installed under `%LOCALAPPDATA%\TauriTavern`, but it was not tested. The current Tauri acceptance runner launches an unpacked Linux AppImage with Xvfb and writes to a disposable profile; do not point it at the installed Windows app or its user data. Follow the disposable-root layout in [native acceptance notes](NATIVE_ACCEPTANCE_0_42.md).
3. Prepare the isolated layout in [native acceptance notes](NATIVE_ACCEPTANCE_0_42.md), install the pinned Python requirements, extract the exact candidate extension ZIP, and run each host phase separately. The Tauri runner must run in Linux/WSL against an unpacked disposable AppImage root; it replaces the extension under that test root. Example Bash commands (replace the placeholders with the actual disposable paths):

   ```bash
   export JH_NATIVE_HOSTS="/absolute/path/to/disposable/native_hosts"
   export JH_CHROMIUM="/absolute/path/to/chromium"
   EXT="/absolute/path/to/extracted/jianghu-engine"
   PKG="/absolute/path/to/JIANGHU_ENGINE_MAIN_EXTENSION_0.60.13-alpha.1.zip"
   OUT="/absolute/path/to/evidence"

   python3 scripts/native_acceptance/accept_sillytavern.py \
     --extension "$EXT" --package "$PKG" --output "$OUT/sillytavern" \
     --widths 390,1280 --local-model

   python3 scripts/native_acceptance/accept_tauritavern.py \
     --extension "$EXT" --package "$PKG" --output "$OUT/tauritavern"
   python3 scripts/native_acceptance/accept_tauri_provider.py \
     --package "$PKG" --output "$OUT/tauri-provider"
   python3 scripts/native_acceptance/accept_tauri_fault_lifecycle.py \
     --package "$PKG" --output "$OUT/tauri-fault-lifecycle"
   python3 scripts/native_acceptance/accept_tauri_group_readiness.py \
     --package "$PKG" --output "$OUT/tauri-group-readiness"
   ```

   Run the four Tauri phases sequentially because they share a test profile and ports. The included Qwen/llama.cpp provider is genuine local inference, not a mock. Record any externally configured provider separately if required by the acceptance decision. Do not point the Tauri runner at the installed Windows application or its user data.
4. For each host, exercise the [verification matrix](GATE1_VERIFICATION_MATRIX_2026-12-08.md): install/update, disposable campaign, provider review/commit/narration, persistence/reload, chat switching, message edit/delete/regenerate, retry/cancellation, disable/re-enable, and recovery. Record host/build/OS, model/provider identifier, package hash, sanitized logs/screenshots, and before/after save hashes; never include secrets or private chat content.
5. Update the [Gate 1 report](GATE1_VERIFIED_FOUNDATION_2026-12-08.md), matrix, canonical handoff, and roadmap from observed evidence. Re-evaluate the gate explicitly; do not auto-pass it.

## Hold boundaries

- Do not begin Gate 2 gameplay work before Gate 1 acceptance is evaluated and accepted.
- Do not treat Chrome mock-host tests, source review, or simulated providers as native/live-provider evidence.
- Do not change the canonical source hash, raw-byte assertions, world source file, or `heroesVersion` interpretation.
- Do not alter AI approval policy or adopt proposed Master Design V2 ADRs as runtime decisions.
- Do not commit, push, publish, or stage unrelated work without explicit authorization. Preserve all current user/worktree changes.

## Current evidence and state

The local verifier and configured browser chain pass, but native acceptance remains open. A Windows TauriTavern executable is present (metadata version 2.4.0; SHA-256 `f346613b74d4f5f422a5f440dbc7f268bf5ded8f96049be5f2fab45febf7bfe9`); it was not launched or modified. SillyTavern was not found in the inspected locations; `JH_NATIVE_HOSTS` is unset. No provider-backed native acceptance was run. See the [report](GATE1_VERIFIED_FOUNDATION_2026-12-08.md) and [matrix](GATE1_VERIFICATION_MATRIX_2026-12-08.md) for scope and limits.
