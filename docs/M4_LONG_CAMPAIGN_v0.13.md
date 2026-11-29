# Jianghu Engine M4.1 — Long Campaign & Performance

Version: `0.13.0-alpha.15` · Scope: checkpoint-delta persistence, compatible save export/import, optional bounded episodic recall and guarded migration.

## Reason for change

Before M4, each immutable `commit/<branch>/<revision>` row copied the entire current `state`. This is redundant because the same commit contains a fully hashed event patch (`event.payload.changes`) that can reconstruct the next state from its predecessor. As active campaigns grow, storing a complete state in every row wastes space even when the state changes very little.

## Contract: physical storage vs. logical game record

- The authoritative head remains `head/<branch> = {revision, recordHash}`. `recordHash` continues hashing the **logical** record `{state,stateHash,event,command,createdFrom}`; it does not depend on physical encoding.
- Full snapshot rows remain present at branch genesis/fork, and every 16th revision. Revisions in between use `codec: 'jianghu-delta-v1'` and preserve `branchId`, `revision`, `stateHash`, complete immutable `event`, command fingerprint/receipt, `createdFrom`, and `rowHash` (hash of fully reconstructed logical record).
- Loading a revision requires at most 15 forward event applications from a full checkpoint. `replay` checks the previous event hash, prior state hash, sequence, branch, event integrity and post-state validity. Decoding additionally verifies `stateHash` and `rowHash`.
- Compaction never discards historical actions. Full replay verifies every revision independently. The same canonical hash is obtained before/after a format conversion.
- Existing unencoded v1 physical rows remain readable indefinitely; old save branches are not silently rewritten.

## Export/import, recovery, and branch behavior

- **Default export:** `jianghu-campaign-v2` stores the physical checkpoint and delta rows. `checksum = SHA256(canonical(bundle))`; this is corruption detection, not a digital signature.
- **Legacy export:** `exportBundle(branchId,{format:'v1'})` materializes full logical records.
- **Import:** both formats accepted. Entire input is prevalidated before any row is written. All delta events are replayed; head is published only last. Existing branch replacement is intentionally forbidden.
- **Branch fork:** can start at any verified committed revision, even when the origin was stored as a delta. The new branch origin is a full checkpoint.
- **Crash handling:** a crash before head update leaves uncommitted orphan rows/indexes that are not authoritative. Save loading uses the last published head. A crash during manual `compactHistory()` leaves a mixed full/delta history that remains readable; rerunning migration resumes safely.

## Opt-in history optimization

The **Optimize history** button invokes `CampaignRepository.compactHistory(activeBranch)`. It verifies the entire replay first, replaces only legacy full records between checkpoints, verifies each write, and checks that the authoritative final state hash and revision are unchanged. It never modifies a player's inventory, NPC knowledge, command index or the branch head.

**Operational note:** exporting a backup before optimizing is recommended. For SillyTavern's `chatMetadata` fallback, each set may persist the entire metadata object, so a very long compaction can remain expensive even though the final data is smaller. TauriTavern's per-key JSON store is the preferred performance target; native performance is not yet measured.

## Optional episodic memory retrieval

`CampaignRepository.recallEvents(branch,{query,lookback,limit})` searches only a bounded recent committed event window. Query must contain meaningful terms. Matching rows are reloaded and verified before they are returned. Results contain revision, tick, event kind and an **already committed engine summary**, not raw chat history or secret NPC fields.

If the narrator's optional ambient setting is **OFF** (default), there is no history scan and no added memory prompt. When enabled, at most two results within the most recent 24 revisions may enter `composeNarratorContext` as read-only historical facts. Existing conservative budgets of 240/360/600 units still apply (derived from UTF-8 bytes / 3, **not** provider tokenization). This does not add an AI API call and does not automatically resolve or commit actions.

## Reproducible benchmark

Run `npm run benchmark:save` (or `node scripts/benchmark_save.mjs --out`). Fixture: 320 successful WAIT commands; compare JSON UTF-8 lengths for the original full-record v1 and checkpoint/delta v2 on the exact same state/events.

| Metric | v1 | v2 |
|---|---:|---:|
| JSON export size | 1,329,887 bytes | 632,358 bytes |
| Relative reduction | — | **52.45%** |
| Replay hash | match | match |

The result will vary with action types, length of state, number of NPC interactions and compressibility of the transport. Do not extrapolate the result into a claim about API tokens or Android memory.

## Acceptance and known limitations

- **18 M4 unit tests** cover encoding, random revision access, compact export/import, old v1 compatibility, crash recovery, tamper rejection, branch-fork, opt-in memory, legacy optimization and partial-failure recovery.
- **314 total Node.js tests** pass; the **10,000-command stress** completes with zero failures and matching replay hash.
- Chromium mock-host tests pass on 390 px and 1280 px; atlas Chromium tests remain passing.
- Source JSON unchanged: `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`.
- Remaining **NOT TESTED**: real Android/Windows TauriTavern, Lightpanda native binary, large save performance inside actual host, true provider token billing and real automatic model orchestration.
- Remaining out of scope: automatic save deletion/garbage collection, cross-chat database transactions, secret lore exposure to narrator, autonomous NPC political changes, and dynamic multi-region road networks.
