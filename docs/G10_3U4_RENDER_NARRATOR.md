# G10.3U4 — Render and narrator controller

- Extract source-campaign render into a typed module; UI remains read-only and uses the existing authoritative preview gates. Narrative draft reset remains in the session integration.
- Narrator preferences are immutable snapshots. Changing profile, budget, lore, ambient or injection retires previous prompt generation and clears the owned host slot and stale preview. Allowed budget choices match the existing UI. Defaults remain Ultra / 180; Balanced RPG mechanics unchanged.
- Context assembly checks scope before and after asynchronous retrieval and memory recall. It performs no model calls or campaign writes; optional lore failure falls back, memory read failure suppresses generation. Existing host-side filter remains mandatory.
- DOM registry avoids repeating immutable tag/namespace checks after validated mounting; ID, connectivity and ownership are still checked on every lookup. Reuse merchant/effect/summary projections within the source render. No dependency added.
- Whole-source strict check enabled by default; no new suppression. Existing dynamic repository returns remain an audit concern; zero diagnostics is not proof of complete schema typing.
- Regression, native host/provider and performance gates must be distinguished. Native acceptance remains pending.
