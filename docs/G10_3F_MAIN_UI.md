# G10.3F — stable main UI and typed combat/host boundaries

Release 0.37.11-alpha.52. Baseline alpha.51. No save schema or gameplay balance change.

- `syncOptions`: compare existing option text/value; preserve valid selection, retain DOM nodes when unchanged. Applies to source, NPC, merchant, trade and archive selectors.
- `renderOwned` uses a WeakMap per owned DOM element, with keys containing all relevant inputs. Roleplay markup, NPC roster, transit and contract panels retain unchanged nodes. No global DOM mutation observer or persistent cache. Event delegation and command authorization remain unchanged.
- Share the nearby/met NPC projection within each main render. Archive reads coalesce only while the same record, host scope and manager are in flight. Stale responses cannot overwrite newer results. No persistent archive cache; export re-verifies membership.
- Typed equipment inventory/actor and item metadata, same-area predicate separated from combat reducers, host turn source and anchor contracts; tail index validated explicitly. No new dependencies or compiler suppressions.
- Acceptance: baseline/full regression, strict boundary and negative fixtures, Chromium comparison of 100 unchanged refreshes on 12 owned regions and real WAIT commit, short integrated gameplay (replay/export/import/fork), package integrity. Native host/real provider and full strict check remain open.
- Benchmark is synchronous UI refresh on mock Chromium, not whole-app memory/latency. Existing main `index.js` remains dynamically typed and other panels still refresh. No claim of complete lightweight or strict compliance.
