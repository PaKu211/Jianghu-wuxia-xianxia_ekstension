# G10.3E — Typed lightweight atlas

- Strict contracts for public geography, catalog hits, artwork metadata and atlas DOM callbacks. No type-check suppression. JSON fetched from packaged assets remains a typed external boundary rather than a full runtime schema.
- Atlas open coalesces concurrent calls. The suggestion list is replaced atomically; a failed open can retry. Default atlas reads geography only; artwork metadata is loaded on opt-in and stale completions discarded. Artwork off remains the default.
- Atlas refresh skips rendering if player location/area are unchanged. Explicit map interactions and follow-player still repaint. Atlas rendering does not depend on HP, Qi, wallet or relationship state. Existing travel and route validation unchanged.
- Catalog search bounds retained result rows to K when 1 <= K <= 64, stable tie order. Other limits retain legacy full-sort/slice behavior. No claim of faster search without measurement.
- Regression, compiler tests and Chromium smoke validate the changes. No save schema, world data or gameplay formulas changed. Native acceptance and global strict diagnostics remain open.
