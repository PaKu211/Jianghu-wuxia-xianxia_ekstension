# Jianghu Engine — G7.5 independent architecture and host contract audit

**Date:** 2026-11-24 | **Baseline:** 0.20.0-alpha.23 (M7.5) | **Disposition:** HOLD / native host gate not accepted

## Scope and evidence

Audit of the exact uploaded source ZIP (SHA-256 `4572bc85b3b6f86c65e5886e8436eab910c428f5f6cba4e936f070a89aeb6ae7`), release report, effect registry, verification log, and the source world JSON. The extracted source world SHA-256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072` matches the separate original upload. Node v22.16.0: fresh `npm test` 503/503, 0 failures, 12.54 seconds. Four additional host-contract probes reproduce gaps; their exit 1 is intentional evidence of the blocked gate. See companion log and executable `.mjs` file. Existing stress, browser and upgrade results are historical release evidence, not independently rerun here. Native host/provider testing not performed. No changes to baseline source or world data.

## Findings (P0 release blockers; P1 high; P2 low)

| ID | Priority | Evidence and risk | Required remediation |
|---|---|---|---|
| G75-01 | P0 | `src/ai/prompt-provenance.js:19-23,36-41`, `src/index.js:763-805`: injects role/content object into host chat representation; ST documented interceptor receives mes/name/is_user. Existing `scripts/smoke_prompt_security.py:33-55` expects role/content even for mes input. Probe P01 confirms no mes. Real prompt omission/formatting failure is not yet directly measured. | Implement host-native owned prompt projection, preferably namespaced setExtensionPrompt with verified placement and cleanup. Test actual outgoing prompt in chat and text completions. Retain foreign content and provenance guards. |
| G75-02 | P0 | `src/host/adapters.js:30-61,68-84`: storage retains old context wrapper and checks it, not live getContext(). ST source returns fresh snapshots. Probe P02 shows stale write accepted after switching A to B; old memory changed, current disk unchanged. Existing ST-C05/06 mutate same wrapper, not fresh snapshots. | Re-resolve live host identity and metadata before queue, before persistence and after await; reject stale writes; pin character/group and chat identity. Test switched host at each async boundary. Handle in-flight uncertainty; no false success. |
| G75-03 | P0 | `src/host/adapters.js:47-61`: fulfilled saveMetadata treated as persisted. ST release source saveChatConditional catches errors/timeouts. P03 simulates resolved no-op; memory reports success. | Design independently verifiable durability/readback or durable host-scoped journal with explicit uncertain state. Reading the same metadata object does not prove persistence. No unsupported API guesses. Do not mark success or permit unsafe subsequent commits on ambiguous save. Test close/reopen and crash. |
| G75-04 | P1 | `src/host/adapters.js:4-17,68-84`: assumes TT storage/paged history from handle presence. P04 incomplete handle advertised ready, get throws TypeError. | Probe actual methods after ready; separate platform detection, chat ID, storage, history, model and lifecycle capability. Unknown capabilities disable affected operation; no silent downgrade of TT history. |
| G75-05 | P1 | `src/ai/gm-orchestrator.js:104-117` optional injected model callback exists, but `src/index.js:17,652-680` imports only parser/staging functions; no generateRaw or ConnectionManager service in runtime source. | Explicit opt-in host model adapter using active connection; optional profiles only when supported. Keep manual confirm, local parser and NO_ACTION. No credentials or preset mutation; no recursive interceptor call. |
| G75-06 | P1 | `gm-orchestrator.js`: seven legacy actions allowed; newer source actions, combat cast, social/quest actions are manual only. Model-free parser matches narrow explicit commands. | Introduce typed capability descriptors for eligible actions, preserve privileged origin gates, add separate review/confirmation policy. Never give model generic state-patch authority. |
| G75-07 | P1 | `src/index.js:26-29,268-278,298-326,763-811`: runtime flags, event listeners, no teardown/exported lifecycle hooks. Prompt depends on panel-loaded record; no automatic loading of active campaign at startup without interaction. | Persist scoped settings through supported host APIs, separate UI lifecycle from campaign readiness; register/unregister subscriptions, cancel pending model proposals on disable/switch; clean only owned prompt. Verify host build supports lifecycle hooks. |
| G75-08 | P2 | `src/index.js:39`: panel version v0.15.0 M7 vs manifest 0.20.0-alpha.23. | Display version from a single release source. |

These are source findings and synthetic contract reproductions, not a claim that a real installed campaign has already lost data. Probe P01 specifically checks the existing chat-object injection helper; if remediation moves to setExtensionPrompt, replace it with an outgoing-prompt contract test rather than forcing the obsolete helper to pass. Probe P03 must be replaced or extended with independent durable readback to test a revised architecture.

## External reference comparison

- Multihog: MIT shown in repository; inspected README and portions of `llm-client.js`. Active generation, separate profile request, output normalization and modular GM are relevant. Its preset switching/direct credentials path is deliberately NOT a Jianghu target. Reimplement host-first adapter; no fallback to silently changing global connection/preset. Preserve attribution/license if code reuse later occurs.
- Doom: README documents scene UI, tracker, portraits and lore library; AGPL-3.0-or-later. Use behavioral inspiration only, not copied source/assets in this audit. Reuse would require license review and compliance.
- zTracker: README documents extraction modules, injection modes and per-message execution controls. Use schema-scoped projections and clear cancellation/re-run semantics. Never accept extracted narrative as authoritative numeric state. License not independently checked.
- game-manager-st: repository fetch unsuccessful; third-party directory and author-linked Reddit post available, only low-confidence feature comparison (wizard/progression). No source/license conclusions or code reuse.
- Direct Git remote lookup failed DNS in container; no full reference clone, commit pin or license audit. No upstream code imported.

References (public web snapshots, not installed host version):
- https://docs.sillytavern.app/for-contributors/writing-extensions/ — manifest, interceptors, lifecycle, raw generation, structured outputs.
- https://raw.githubusercontent.com/SillyTavern/SillyTavern/release/public/script.js — coreChat generation path around lines 4096–4226; generateRaw around 3759; persistence 8608–8637 in fetched snapshot. Raw generation signature in this snapshot does not expose signal; cancellation must not be assumed to stop network requests.
- https://raw.githubusercontent.com/SillyTavern/SillyTavern/release/public/scripts/st-context.js — getContext snapshot and setExtensionPrompt/saveMetadata methods.
- https://tauritavern.github.io/en/api/ and https://tauritavern.github.io/en/api/extensions.html — official API documentation; exact installed TT storage ABI not verified.
- https://github.com/MultihogAurelius/SillyTavern-MultihogDnDFramework and https://github.com/MultihogAurelius/SillyTavern-MultihogDnDFramework/blob/main/llm-client.js
- https://github.com/DangerDaza/Dooms-Enhancement-Suite
- https://github.com/Zaakh/SillyTavern-zTracker
- https://github.com/closuretxt/game-manager-st (fetch failed), https://tavernary.org/ and https://www.reddit.com/r/SillyTavernAI/comments/1w89u49/horse_st_gamemaster_minimal_injection_gm_with/ (secondary evidence only)

## Architecture decision (proposed, not implemented)

Retain deterministic kernel, canonical source registries, CampaignRepository, chat proof/reconciliation, separate public projection and immutable world. Balanced RPG gameplay remains intended; Ultra remains default context compression profile (different dimension). Keep all existing source commands and save schemas intact during host remediation. Host adapter owns prompt projection, storage acknowledgement, live identity, capability negotiation, lifecycle and model routing. GM proposal module remains pure. AI cannot mutate state, forge RNG, grant items, or mark quests complete. Journal commit and chat binding remain authoritative. UI derives from committed state, not arbitrary model JSON.

Target flow: user chat intent -> local explicit parser or opt-in host model proposal -> strict schema and dry-run -> explicit player confirm -> durable repository commit and chat binding -> bounded narrator receipt via host -> normal host generation. Ordinary conversation: zero additional model calls and zero automatic writes. Ambiguous mechanical request: at most one optional extra call, no automatic retry, no mutation until confirm. In-flight cancellation on hosts without true abort support means disregard late results; do not claim network cancellation or no billing. No network from kernel.

## G7.5 remediation acceptance (proposed M7.5.1, version to be assigned on implementation)

| Test | Scenario and expected result |
|---|---|
| H01 | Real ST outgoing Chat Completion prompt contains exactly one owned authoritative context with correct role and visible HP/Qi. |
| H02 | Real ST Text Completion prompt contains equivalent state with proper instruct formatting. |
| H03 | Toggle off, disable, switch chats and reload: no stale owned prompt; foreign prompt and persistent chat unchanged. Test normal, swipe, continue, impersonate, quiet and dry run; unsupported modes explicitly skip. |
| H04 | Fresh wrapper for each getContext; switch character/group/chat before queued write: old write denied without touching new chat or publishing old revision. |
| H05 | Switch during save and inject swallowed host failure, timeout, crash after record before head; durable state verified independently or result marked uncertain and operations paused. No false success. |
| H06 | Native TT: validate handle readiness, namespace storage and history methods; missing methods yield restricted mode. History errors fail closed, no window fallback pretending full history. |
| H07 | Native ST + TT: create campaign, commit, close/reopen, replay, export/import; exact canonical hash retained. Chat edit/swipe/delete restores proper branch; other chat unaffected. |
| H08 | Disable/re-enable/reload repeatedly: no duplicate subscriptions/launcher, no recursive generation, no persistent host modifications except namespaced approved data. |
| H09 | UI version equals manifest; Balanced RPG and Ultra context profile are separately indicated. |
| H10 | Existing 503 tests plus new contract regression tests, source hash unchanged, old saves compatible, public packaging excludes owner data and private lore; generic 10k stress rerun. |

## Next gate: AI host bridge (proposed M8.0 early slice after H01–H10)

| Test | Expected result |
|---|---|
| A01 | Active connection via documented host API; no additional credentials, no direct provider calls, no global setting/preset mutation. |
| A02 | Explicit local command: zero extra calls. Normal dialogue: zero state mutation. Optional ambiguous action: <=1 extra call; NO_ACTION means no commit. |
| A03 | Valid model proposal -> dry-run -> human confirm -> one durable commit; malformed JSON, forged keys, unsafe command, stale revision/chat all denied. |
| A04 | Cancel, switch, timeout, disabled extension, repeated click, stale async output: late result cannot stage or commit; no hidden retry or recursion. |
| A05 | Profile path only if service capability and selected profile are valid; missing profile fails explicitly; no silent active-provider fallback; same settings before/after. |
| A06 | Real provider smoke via user's configured host connection: chat completion and text completion, then optional profile; record host build, provider/model, outgoing prompt evidence (redact secrets), response, latency, request count. Unavailable combinations marked NOT RUN. |
| A07 | Confirmed receipt faithfully narrated; no reward, move, stat change or forced player dialogue from prose alone. Existing replay and chat binding remain valid. |

## Release disposition

Audit executed; native compatibility gate remains HOLD, not PASS. Prior 503-test baseline is retained as a regression reference. Do not expand combat/effects before core host risks are addressed. No claim of full ST/TT native compatibility, exact provider support, end-to-end host durability, external source-code audit or new implementation. No new release ZIP is warranted from an audit-only milestone. The proposed change of sequencing prioritizes host stability and natural-language play ahead of deeper combat content; it is a recommendation rather than an existing approved milestone contract.
