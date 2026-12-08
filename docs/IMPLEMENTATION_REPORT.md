> **Latest v0.5.0-alpha.6:** See [Atlas & Lore Iteration](ATLAS_AND_CONTEXT_ITERATION_v0.5.md) and [Lore Benchmark](LORE_LOOKUP_BENCHMARK_v0.5.json). The original v0.2 gate table below is a historical snapshot, not the v0.5 test count. Real host gate remains open.

> **Historical report:** The G0/M1 status and candidate version below are from the original 2026-11-23 report. They are not the current Gate 1 result. See the [2026-12-08 Gate 1 report](GATE1_VERIFIED_FOUNDATION_2026-12-08.md) and [verification matrix](GATE1_VERIFICATION_MATRIX_2026-12-08.md).

# Jianghu Engine 0.2.0-alpha.1 — Implementation and Independent Gate Report

**Date:** 2026-11-23
**Default:** Balanced RPG
**Source:** Provided New World JSON, 51 top-level fields, SHA-256 in worldpack manifest.
**Gate status:** **G0 NOT PASS**, **M1 NOT PASS** (actual TauriTavern host E2E unavailable; several lifecycle/reconciliation acceptance cases remain partial).

## Implemented scope

Manifest/loader structure; host feature probe; Tauri KV and SillyTavern metadata adapter; deterministic state machine; seeded RNG v1; event replay and hash chain; read-back validated commit pointer; corruption failure, idempotency and duplicate conflict; same-host branch fork; save export/import (empty branches only to prevent destructive overwrite); manual UI; read-only optional prompt injection; world reference search; sanitized public/GM private lorebooks.

## Verified locally

- `npm test`: 48/48 Node tests PASSED (latest run). This is *test function count*, not 47 separate formal acceptance cases.
- `npm run typecheck`: success via TypeScript `--noEmit` (JavaScript syntax/ESM project; static JS checking is disabled).
- `node tests/stress.mjs`: 10,000 sequential WAIT commands, 10,000 revisions, exact replay match, 0 failures, ~11.1 seconds, sample RSS ~110 MB on the test container. This is not an Android benchmark.
- `python3 scripts/build_lorebook.py --check`: deterministically generated public and private exports match source.
- `zipfile.testzip` and independent archive content checksum: recorded at packaging time.

## G0 acceptance coverage (17 specification IDs)

| ID | Status | Reason |
|---|---|---|
| G0-T01 | PARTIAL | Manifest and load path validated statically; host install/reload not executed |
| G0-T02 | PASS (mock) | Host capabilities and fallback tests |
| G0-T03 | PASS (mock) | Chat isolation |
| G0-T04 | PARTIAL | Tauri store adapter contract mock; no real host relaunch |
| G0-T05 | PARTIAL | ST metadata adapter; no browser hard refresh E2E |
| G0-T06 | PASS (fault harness) | Crash between commit and head |
| G0-T07 | PASS (fault harness) | Damaged pointer/record rejection |
| G0-T08 | PARTIAL | Stale epoch logic implemented, controlled async switch test not run |
| G0-T09 | NOT_RUN | Re-enable/listener duplication in actual host |
| G0-T10 | PARTIAL | Sparse message source handled in prompt helper; no full historical anchor resolver |
| G0-T11 | PASS (unit) | Immutable transcript inputs and one-state-context behavior |
| G0-T12 | PARTIAL | Frontend-only imports verified, no real offline host |
| G0-T13 | PASS (mock) | Save export/import roundtrip, hash and replay |
| G0-T14 | NOT_RUN | Android soft keyboard and accessibility |
| G0-T15 | PASS (mock) | Serialized revision conflict |
| G0-T16 | NOT_RUN | Coexistence with four third-party trackers |
| G0-T17 | PASS (fault harness) | Save exception preserves old revision |

## M1 acceptance coverage (28 specification IDs)

| ID | Status | Reason |
|---|---|---|
| M1-T01 | PASS (unit) | Pure apply, reproducible replay and hash |
| M1-T02 | PASS (unit) | Canonical key order, arrays, non-finite/fractional rejection |
| M1-T03 | PASS (unit) | Invalid commands atomic |
| M1-T04 | PASS (mock) | Idempotency repeated 10 times |
| M1-T05 | PASS (mock) | Command-ID conflict |
| M1-T06 | PASS (unit) | Revision conflicts |
| M1-T07 | PASS (unit) | Six golden SHA-256 dice vectors |
| M1-T08 | PASS (unit) | Precondition reject before Qi/pill/dice |
| M1-T09 | PASS (unit) | Breakthrough success with exact values |
| M1-T10 | PASS (unit) | Failure effects with exact values |
| M1-T11 | PASS (unit) | Cannot jump from wrong realm in starter ruleset |
| M1-T12 | PASS (unit) | Attack miss but Qi spent |
| M1-T13 | PASS (unit) | Hit and damage calculation |
| M1-T14 | PASS (unit) | Insufficient Qi reject |
| M1-T15 | PASS (unit) | Incapacitated actor rejected |
| M1-T16 | PASS (unit) | Purchase exact balance/items |
| M1-T17 | PASS (unit) | Funds and capacity rejection |
| M1-T18 | PASS (unit) | Meditation caps and tick |
| M1-T19 | PARTIAL | Manual branch fork; swipe host auto-rollback missing |
| M1-T20 | PARTIAL | Fork excludes descendant data; host edit/delete hooks missing |
| M1-T21 | PASS (fault harness) | Rule resolution then failed commit |
| M1-T22 | PASS (fault harness) | Tamper detection |
| M1-T23 | PASS (unit) | Murim and Xianxia fixture rulesets use same kernel |
| M1-T24 | PASS (unit) | No fetch/AI use |
| M1-T25 | PASS (headless) | 10,000-command execution and independent replay |
| M1-T26 | PASS (unit) | Privilege guard |
| M1-T27 | NOT_RUN | Actual Android/Windows persistence and performance |
| M1-T28 | PASS (unit) | Numeric bounds, malformed payload guard |

## Critical remaining work

1. Real host smoke on Android and Windows, including install/reload, WebCrypto, Tauri `handle.stableId()` semantics, store write, and chat switching.
2. Wire transcript event identity: message/swipe/edit/delete auto-reconciliation that forks or rewinds before applying subsequent events.
3. Verify prompt interceptor on actual TauriTavern 2.4 and SillyTavern 1.19; default injection is off to minimize collisions.
4. Implement M2 AI action interpretation, GM decisions and post-resolution narration, with explicit player confirmation for high-impact writes.
5. Implement M3 autonomous world scheduler/sect economy/NPC knowledge; M4 long-term memory and polished maps/UX.
6. Implement pruning/retention strategy for massive chat timelines; current commit history grows linearly.
7. Complete copyright/attribution/license decisions before any public distribution of world source.

**Do not label G0/M1 gate PASS until the platform tests and missing lifecycle hooks actually pass.**
