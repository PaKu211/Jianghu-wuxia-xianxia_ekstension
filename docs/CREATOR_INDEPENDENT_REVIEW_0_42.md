# Independent Creator Tools review — 0.42.0-alpha.1

Review date: 26 November 2026 (Asia/Jakarta).

## Result

The independent Creator integration tests pass: **19/19 command, replay and
adversarial tests**, **2/2 narrator boundary tests**, and **4/4 pending-model
browser lifecycle cases**. The browser lifecycle run recorded no page errors
and no commits from discarded model results. These are focused verification
results; the release report owns the complete regression and native-host results.

The review treats player editing and cheating as supported gameplay. Manual
edits apply directly, and player-selected agent modes distinguish disabled,
reviewed and automatic execution of an explicit request. Validation protects
numerical consistency, campaign scope and replay; it does not require an item
to have been earned before the player can create or grant it.

## Findings corrected during review

| Finding | User-visible effect before correction | Correction and independent verification |
| --- | --- | --- |
| Authored currency receipt assumed all redemptions came from initial equipment | Gifted inventory Spirit Stones could not be redeemed on created characters | Creator-aware redemption validation retains the original character receipt while reconstructed inventory proves the additional stones. Tested gifting, redeeming, removing, granting again and redeeming again. |
| Production reconstruction retained a zero-count pill entry | Removing a crafted pill to zero failed despite sufficient ownership | Creator reconstruction removes zero-count entries after production and consumption. Tested gifted herbs feeding real crafting, removing crafted pills, crafting again and consuming the result. |
| Plain dictionary lookups read inherited properties | Legal item names such as `toString` could fail numerical validation | Own-property count access treats those names as ordinary keys. Creation, removal, update and full replay pass for `toString`, `valueOf` and `hasOwnProperty`; dangerous prototype keys remain rejected. |
| Ordinary seclusion interruption policy applied to zero-time creative edits | Giving an item or changing agent preference could interrupt meditation and spend Willpower | Creator commands preserve active meditation when their requested values remain compatible. Zero-time item, currency and permission edits retain depth, location and Willpower. Explicit incompatible health edits can end meditation without an additional imposed penalty. |
| Equipment aggregates were not all checked at commit time | A sufficiently large damage bonus could commit successfully and then break the character display | Creator-enabled source and RPG validation check effective profile and combat projections before publishing the new state. Individually valid equipment whose aggregate exceeds supported bounds is rejected atomically. Tests cover combined damage and overflowing attributes/skills. |
| Legacy ability prerequisite ceiling treated very high resources as invalid | A legal large Qi or skill bonus could make an ordinary ability fail its requirements | Creator profiles use safe-integer prerequisite values. A character with over 200 million Qi and Qi Circulation successfully spends the ordinary 10 Qi cost for Defensive Qi Circulation. Legacy profile handling remains separate. |
| Custom names could enter narrator text as host macro syntax | A name containing `{{setvar::x::1}}` appeared unchanged in published narrator context and copied handoff | Prompt data encoding escapes braces and angle brackets while preserving names in saved state and UI. All three narrator profiles, recalled summaries, handoff text and the publication boundary pass the new tests. |

The macro finding was checked against the available actual SillyTavern source:
`getExtensionPromptByName` and extension prompt aggregation call
`substituteParams` on extension prompt text. Encoding is therefore required at
the narrator boundary, even when the browser UI already uses safe text output.
The review did not execute a side-effecting host macro.

## Integration review

### Kernel and replay

The Creator ledger is owned by the kernel patch allowlist. Creator events carry
their command envelope and use semantic replay, including the first edit on a
minimal legacy source profile. Later non-Creator actions retain semantic replay
while a Creator ledger is present. Rehashed changes to an outcome or omission
of the command envelope fail replay.

Creative recovery can address an incapacitated player. Ordinary gameplay still
uses its original living-actor requirement. Creative edits consume no game time
or random roll. Tests confirm that restoration does not fabricate earned
progression or resource-recovery counters.

Inventory grants, signed adjustments, purchases, production, redemption and
consumption remain reconstructable together. Custom equipment changes the
effective equipment projection, and removing the final owned copy removes its
equipped reference. Changing a definition's slot removes the obsolete equipped
slot before the item can be equipped in its new slot.

### Agent requests and host lifecycle

GM schema 4 has five editing actions. It excludes the player-only configuration
command and does not broaden the V1–V3 action vocabularies. Parsed nested custom
definitions are captured before asynchronous work. Review binds a proposal to
the exact current state and rederives its result before committing.

Existing review and dry-run UI buttons retain their explicit confirmation
behavior even when automatic Creator requests are enabled. The dedicated
Creator request path requires a V4 action and the player's existing permission,
then uses the same current-state and host-scope checks as reviewed gameplay.
Automatic mode does not enable itself from a model response.

The independent browser fixture kept the provider response pending, then
separately changed the input, pressed Discard, began host generation, or changed
the active chat. Each subsequently returned valid V4 proposal was discarded.
The original campaign remained at revision 2, the other chat remained empty,
and the model single-flight lock remained until the actual provider promise
settled. A separate repository test revokes automatic permission between the
request's initial read and approval; no dispatch occurs.

Default host model output remains bounded at 4,096 characters. The explicit
Creator path can request validation of up to 16,384 characters for a complete
custom item definition. Legacy JSON envelopes retain their 4,096-character
limit; all model prompts remain within the existing 4,096-byte prompt budget.

### Narrator and UI data

Custom names and descriptions are ordinary text. The stored strings are not
rewritten to remove characters. Narrator names, receipts and memory summaries
encode host macro and HTML delimiters before publication or copying. The
equipment-discipline summary, which can contain a custom weapon name, also
passes through the narrator's encoded data projection. Descriptions are not
automatically appended as narrator instructions.

All reviewed state-writing paths use the existing transaction and campaign
scope controls. No arbitrary JavaScript, state-path patch interface, or raw
source-catalog mutation is introduced by Creator tools.

## Independent test evidence

| Test file | Result | Main coverage |
| --- | --- | --- |
| `tests/creator-adversarial.test.js` | 19/19 pass | Inventory and consumption, item/wallet distinction, crafting, custom equipment, unsafe numbers, prototype keys, recovery, seclusion, GM permissions, stale proposals, permission races and semantic replay. |
| `tests/creator-prompt-boundaries.test.js` | 2/2 pass | Literal custom labels in all narrator profiles, memory summaries, handoff and `assembleNarratorPrompt` → `publishHostPrompt`. |
| `tests/creator-auto-lifecycle.py` | 4/4 cases pass | Late provider results after input change, explicit discard, host generation and chat change; zero unintended commits or page errors. |

The mixed-edit test commits 120 deterministic edits, checks duplicate command
idempotency, exports and imports both bundle formats, and branches the edited
campaign without changing the parent. A separate seclusion test uses a clearly
identified validated location boundary snapshot to isolate settlement behavior;
it does not claim that a travel route was played.

Reproduction commands:

```bash
node --test tests/creator-adversarial.test.js tests/creator-prompt-boundaries.test.js
JH_CHROMIUM=/path/to/chromium python3 tests/creator-auto-lifecycle.py
```

The lifecycle harness optionally writes its JSON result to
`JH_CREATOR_AUTO_RESULTS`. It uses the actual extension modules with a controlled
host/provider fixture and is not presented as an actual SillyTavern or
TauriTavern acceptance run.

## Practical limits

The feature validates known item slots and numeric bonus variables. It does not
evaluate arbitrary item scripts or implement unported source abilities and
quests. A custom definition can exist without being equipped; an equipment
combination must still produce a valid numeric character projection before the
equip action commits. Custom definitions remain bounded at 256 per campaign,
with up to 32 bonus rows and 2,000 description characters per definition.

These focused tests do not establish physical-device performance, complete
source-mechanics parity or resolution of the previously reported native
byte-reader warning. Long-run performance and native-host outcomes belong to
the release's stress and acceptance evidence.
