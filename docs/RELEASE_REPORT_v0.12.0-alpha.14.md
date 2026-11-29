# Jianghu Engine 0.12.0-alpha.14 — Independent Release Evidence

**M3.5:** local public information provenance, simulated one-hop local gossip, read-only NPC intent hints, and nonbinding player trade offers. **Default:** Balanced RPG.

## What was implemented

1. New `SHARE_PUBLIC_REPORT`: a previously met, physically co-located public NPC can receive a player-reported local public presence pulse. Reports store source event, recipient, time and channel in bounded, event-sourced `informationEvidence`.
2. Deterministic one-message-per-commit **simulated** relay between two previously met and co-located NPCs, delayed at least two logical ticks. No telepathy, faction secrets, interregion news or fabricated roads.
3. Read-only intent hints derived from source-public roles and reported events; no NPC dialogue, model calls or privileged actions.
4. New `NEGOTIATE_TRADE`: a previously met merchant who agreed to discuss trade receives a nonbinding player offer against starter reference listing. No actual counterparty acceptance, transaction, inventory transfer, goodwill or Face change.
5. Strict schema, provenance, source hash, length, cooldown, authority and no-funds validation; backwards-compatible migration on the next successful command; replay/rollback and branch isolation.
6. UI panel integrated into the actual source extension with both functions. Context remains opt-in and bounded by previous byte budget. Fixed disabled manual buttons after a rejected action.

## Executed verification

| Command/test | Verified result |
|---|---|
| `npm run verify` | PASS: `tsc`, **296/296 Node tests**, 10k-command stress, four world index/lore checkers |
| `python3 scripts/smoke_intelligence_inline.py` | PASS: 390px + 1280px; nonbinding trade, report, intent, ambient prompt |
| `python3 scripts/smoke_social_inline.py` | PASS: 390px + 1280px, including cooldown rejection followed by successful WAIT |
| `python3 scripts/smoke_extension_inline.py` | PASS: 390px + 1280px with GM review, chat history branch fork |
| `python3 scripts/smoke_atlas_browser.py` | PASS: interactive atlas control suite |
| Source world SHA-256 | Unchanged and identical to original upload |
| Native TauriTavern Android/Windows | **NOT RUN** |
| Lightpanda executable | **NOT RUN** |
| Live AI GM and real API token billing | **NOT RUN** |

## Limitations

- These reports are claims carrying public event provenance, **not** proven NPC knowledge/belief or confirmed speech. Model-generated lines are not present.
- No autonomous full social brain, formal trade acceptance, item transfer, named information disclosure, NPC secret graph, inter-location rumor transport or faction diplomacy.
- Source data's lack of verified cross-location roads remains binding. The 4×4 atlas and region map are views, not an authoritative travel path network.
- No live native TauriTavern host smoke or real Lightpanda CDP run has been performed. Inline Chromium mock host cannot establish native compatibility.
- Existing save snapshots remain branch-safe but store size still grows linearly; M4 storage compaction and long-campaign lifecycle remain future work.

## Artifacts

- `JIANGHU_ENGINE_EXTENSION_0.12.0-alpha.14.zip`: installable source-form third-party extension, public runtime data only.
- `JIANGHU_ENGINE_SOURCE_0.12.0-alpha.14.zip`: full code, tests, docs, immutable original world source.
- `JIANGHU_ENGINE_LOREBOOKS_0.12.0-alpha.14.zip`: separate world info exports, **includes optional GM-private spoiler book — do not attach to public narrator**.
- `JIANGHU_ENGINE_GIT_HISTORY_0.12.0-alpha.14.bundle`: entire committed local repository history.
- `JIANGHU_ENGINE_NPC_INTELLIGENCE_PREVIEW_v0.12.png`: Chromium screenshot of M3.5 panel.
- `JIANGHU_ENGINE_SHA256SUMS_0.12.0-alpha.14.txt`: hashes of packaged ZIP archives.

No new GitHub repository was created during this iteration; code and history are ready locally.
