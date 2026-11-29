# G10.3U7 — Cold audit optimization

Full semantic replay and index checks remain required on a cold identity cache. Reuse the head already validated by dispatch, then re-read the authoritative pointer before publishing the identity cache. Compute each reconstructed state digest and logical row digest once per walk iteration; compare full checkpoint state digest independently. Compare canonical branch origin directly rather than hashing it repeatedly. Use the identity map itself for duplicate detection when building a cache. No new persistent metadata or save format change.

The cache remains one branch per adapter and O(number of command IDs); cold audit is still O(history) and cannot guarantee external-process atomicity or hostile backend authenticity. Missing-index recovery still preflights the entire journal before writing. Benchmark measures MemoryStorage, not native host latency.
