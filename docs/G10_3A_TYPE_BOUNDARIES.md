# G10.3A — Strict boundary contracts

Baseline: alpha.43. Candidate: alpha.44 (0.37.3). Incremental type safety, not whole-engine certification.

## Contracts
- Six checked modules: core/crypto, core/rng, core/serial-queue, ai/prompt-provenance, host/gm-model, host/prompt. JSDoc contracts and strict config, no diagnostic suppression. The existing JSON clone dynamic return is explicitly documented; campaign schema migration remains open.
- `safeAdd` requires both operands to be safe integers, including signed operands, and a nonnegative safe result. RNG rejects coercible non-string seeds. Valid prior event encoding unchanged.
- Shared SerialQueue orders repository and chat-reconciliation operations, returns each operation's own result, and releases the tail on success or rejection. No cross-instance or cross-process locking claim. Does not change storage publication protocol.
- Kernel result discriminator and safe handling of unknown caught errors; model capability rechecked across microtask boundary. Host interfaces remain structural contracts, not native certification.
- `npm run typecheck`: standard project gate plus strict boundary gate and five intentionally invalid call sites. `npm run typecheck:full`: whole project check; expected to remain failing until subsequent increments. Do not suppress errors to pass this gate.

## Acceptance
1. Six strict modules compile with no diagnostics. Five invalid calls must each be rejected by compiler.
2. Five focused runtime tests: numeric coercion/overflow, queue ordering/rejection, model capability disappearance, repository failed publication/retry, RNG seed coercion.
3. Full regression and representative stress, preserve source world and packaging privacy.
4. Whole-project diagnostic counts recorded with TypeScript 5.8.3: 1915/51 files baseline, 1876/46 files candidate. These are diagnostics, not bug counts. Remaining kernel/repository state schemas, dynamic JSON and UI/host integration remain open.
