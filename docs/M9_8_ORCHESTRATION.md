# M9.8 — Reviewed roleplay orchestration

Version 0.37.0-alpha.41. The seven legacy V1 actions remain unchanged. The V2 allowlist expands from 22 to 29 (36 combined). No automatic commit or automatic model request is added.

| Explicit command (Indonesian) | V2 kind | Payload |
|---|---|---|
| minta audiensi dengan Ferry Captain Yoon | NPC_APPOINTMENT_REQUEST | npc |
| tepati janji dengan Ferry Captain Yoon | NPC_APPOINTMENT_KEEP | npc |
| kumpulkan herbal | HERB_GATHER | empty |
| racik pil penyembuh | PILL_CRAFT | empty |
| jual herbal | HERB_SELL | empty |
| beli pil hasil produksi | PRODUCED_PILL_BUY | empty |
| kontribusi 15 SS ke Celestial Pill Tower | FACTION_SUPPLY_CONTRIBUTE | amount (integer 1..1000) |

English aliases are in `parseExpandedAction`. Mode activation remains manual-only and is not admitted to V2. All existing location, funds, equipment, skill, schedule, inventory and cooldown checks still apply. Direct model proposals cannot mutate state; the normal dry-run, confirmation, revision/hash binding and semantic replay path is required. The review marker is not authentication against malicious code running inside the host.

The model prompt includes locally eligible new actions and public NPC names only, admitting complete hint sections under a 4096-byte ceiling. Over-budget input is rejected rather than truncated. Context is bounded, not a complete action catalog; older expansion sections may be omitted. No real provider or native host certification. No automatic interception of normal chat or automatic mode enabling. Balanced RPG design and existing narrator profiles unchanged. Existing player-approved administrative adjudication remains manual-only.

Tests: `node --test tests/orchestration-m98.test.js`, `npm test`, `npm run typecheck`, `npm run test:m98:chromium`. Historical assertions updated explicitly for the new V2 permission contract; raw AI and unmarked GM denial preserved. See external verification log for actual gate results. Back up saves; no backward downgrade guarantee.
