# M9 native release acceptance — HOLD until actual native evidence

> Historical checklist for candidate `0.30.0-alpha.34`; its rows are not acceptance evidence for the current `0.60.13-alpha.1` Gate 1 candidate. Use the [current Gate 1 matrix](GATE1_VERIFICATION_MATRIX_2026-12-08.md) and keep native ST, TT, and live-provider results separate.

Candidate: 0.30.0-alpha.34. Native ST and TT were not available in the build environment; GitHub clone probe failed DNS. No actual provider credentials or real campaign were used. Do not equate mock Chromium with native verification. All rows start NOT RUN on each host; record host/version/build/OS/provider, logs, screenshots and before/after export SHA-256. Use disposable chats, backup original chats and export campaign first. Do not test with the only copy of a campaign. Never log API keys, private lore or raw provider requests containing personal chat.

| ID | Native test | Expected result |
|---|---|---|
| N01 | Install public ZIP on supported ST and TT, reload, open launcher, resize | Manifest/version match, no console error, UI usable |
| N02 | Create campaign; attach source profile at genesis; enable life | HUD changes only after committed state, correct revision, source data retained |
| N03 | Meet local NPC, observe, talk, wait, revisit | Logical clock/goal/energy and familiarity follow rules; remote action rejected |
| N04 | Export and reload host completely; import both v1/v2 into disposable chat | Replay hash matches, save persists across process restart |
| N05 | Switch between two chats, same chat name on different characters; switch while write pending | No cross-chat state, no false success, stale operation denied |
| N06 | Simulate network/disk write failure then reload | Fail closed, no confirmed false commit; reload/reconcile resolves uncertainty |
| N07 | Edit/swipe/delete source message and regenerate | Verified branch rollback; duplicate action blocked; archived branch exportable |
| N08 | Enable narrator injection with chat-completion and text-completion providers | Host sends exactly one named prompt; no persistent chat mutation; disable cleans own slot only |
| N09 | Use AI interpreter with real active provider; test valid action, NO_ACTION, malformed JSON, cancel | No secret keys in extension; no recursive generation; only confirmed proposal changes state |
| N10 | Exercise combat/cultivation/equipment/merchant/transit in disposable campaign | Resource and status receipts match deterministic engine; invalid commands do not alter save |
| N11 | Long native campaign, 100+ turns and actual device mobile view | No lost state, stale UI or unacceptable I/O; record latency and memory, test restart |
| N12 | Disable/re-enable extension; switch active host/API and reload | Listener cleanup, no duplicate events, no stale prompt and no unexpected AI calls |

Release gate: all mandatory native checks PASS on both actual target hosts, with at least one real configured provider per host; investigate failures and rerun regression. Capability mismatch must be documented, not silently ignored. Alpha.34 still has feature backlog: NPC autonomous task completion/interactions, true relationship stages, faction politics, source narrative event/quest completion/rewards, full world travel beyond seven public hubs, item acquisition, full ability/skill parity, divine attunement and exceptional combat victory. A native pass alone does not close those scope gaps.
