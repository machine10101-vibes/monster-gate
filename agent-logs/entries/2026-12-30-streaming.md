# Scenery streaming

Design and risk in 2026-12-30-streaming-handoff.md. No new assets or changes to style, presets, server behavior, account data or game rules.

- 2026-12-30 08:09 UTC, streaming iteration 1. Git ls-remote with system certificates failed with “SSL certificate problem: self-signed certificate in certificate chain”. Used the supplied SSL_CERT_FILE proxy bundle to establish trust and checked GitHub independently. Both returned 2e29d60.
- 2026-12-30 08:15 UTC, streaming iteration 1. The first 5,400-step route had “snapshot delta” at 5 of 18 checks. All detail visibility decisions were correct, but admitting speculative chunks directly to the visible cache changed when the ring was considered complete. Retry with a separate capped preparation cache, preserving the five-chunk admission order. Also index the tree canopy so only nearby trees need checks for regrowth.
- 2026-12-30 08:17 UTC, streaming iteration 2. Independent preparation cache and geographic lookup for the leaf ring. All 18 checkpoints matched. Added a regression comparing cache admission and rendered instance buffers with advance preparation enabled and disabled.
- 2026-12-30 08:18 UTC, streaming iteration 2. Branch upload failed with “fatal: could not read Username for 'https://github.com': No such device or address”. The Git transport has no credentials here. A read probe of git.chatgpt-team.site also required a username. Switched to authenticated GitHub object writes, matching each blob to git hash-object.

## Implementation and checks

Local implementation 638202b on 2e29d60. The visible ring still admits five new ground-cover chunks per step. A worker uses the same deterministic generation formula, with double-precision coordinates through obstacle checks, and prepares up to 128 chunks outside the existing 260-chunk cache. No worker is required for progress. A movement sweep takes blocks of 32 roots, checks the current player position, and targets 0.65 ms within a soft 1.6 ms allowance. Underfoot reveals, initial loading, teleports and map photos retain synchronous behavior. A one-off client diagnostic records stage times on a movement spike over 8 ms using the existing World 1 note path. No coordinates, inputs or character data are included.

Production build passed. 98 focused checks, including 6 new regressions, and 63 persistence tests passed. Two-client socket smoke passed movement, chat and health. Full suite via the three World 1 CI partitions on the PR.

### Route evidence

Frozen production builds in Chromium with a touch viewport of 896 by 414, High, 3072 shadows. CPU only. From (72, 72.5), sample x + 0.1p and z + 12 sin(p/160), p from 0 to 1799, backwards, then out again. At 150 view and 100 detail radius, measure cleanup, reveals and detail work, yielding every four steps for worker replies outside the timers. Check detail visibility, instance counts and an order-independent transform and colour checksum every 300 steps. All 18 snapshots matched. The worker prepared 737 chunks. No browser errors.

| Route | 99th percentile before | After | Steps over 8.33 ms before | After |
| --- | ---: | ---: | ---: | ---: |
| Outbound | 5.3 ms | 3.4 ms | 8 | 4 |
| Back | 3.2 ms | 1.4 ms | 6 | 2 |
| Repeat | 3.5 ms | 1.4 ms | 6 | 1 |

First outbound median detail cost at cover boundaries fell from 3.3 to 0.4 ms. The single largest sample increased from 33.1 to 39.5 ms. Outliers remain. This does not measure handset FPS, GPU rendering, end-to-end gameplay or a signed-in production session. The cause of stutter on the reported handset remains unconfirmed.

### Reflection

Reviewed recent gameplay, performance, and monster test failure records. Proposal for review only — require a moving, reversing route and both cache-state and geometry comparisons alongside timing. A stationary check would have missed the five changed samples in the first trial.
