# G10.3U2 — Typed DOM controls

Version 0.37.27-alpha.68; predecessor 0.37.26-alpha.67.

- `UIControls` maps static IDs to exact native element types and validates all registered controls, duplicates, namespace and tags before appending the panel. References are captured per mount; detached, renamed or foreign replacements are not adopted. Required lookup fails explicitly, optional lookup returns null.
- Delegated actions only accept enabled HTML buttons within the event container; invalid payload JSON is ignored. Button disabling is scoped to the mounted panel, not the document. No new dependency or AI call.
- This assumes an intact extension-owned DOM, not a hostile-JavaScript security boundary. Host modifications that remove required elements can require remount. No changes to gameplay, saves, lore or context defaults.
- Acceptance: four runtime tests, four negative compiler cases, full regression and strict diagnostics; browser smoke tests at 390 and 1280px. Native acceptance and full strict remain separate.
