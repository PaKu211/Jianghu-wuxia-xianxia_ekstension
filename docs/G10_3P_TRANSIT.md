# G10.3P — negotiation and transit integrity

Alpha.62 adds narrow structural types for travel and negotiation. Travel checks the gate against current link, departure area, funds and clock; calculates ledger counters before moving or debiting the player. The kernel remains responsible for command authorization and immobilization. Nonbinding trade offers retain historical price, cooldown and ledger semantics. Item lookup rejects inherited/non-string identifiers. No gameplay formula, world content, save format or dependency change. Structural types are not a comprehensive untrusted JSON schema.

Tests: forged/stale travel gates, dead actor, ledger overflow, missing wallet, invalid negotiation item, historic travel and negotiation regression. Full strict typecheck remains a separate gate. No new whole-device RAM or latency claim. Valid historical commands use string IDs; malformed imported ledgers with non-string item IDs are now rejected.
