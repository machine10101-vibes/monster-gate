# Scenery streaming handoff

- Task and branch — perf/scenery-streaming-dec30, base 2e29d60, iteration 1
- Design — reduce movement spikes on High. Index by location, budget cleanup, predict and cache ground cover, offload generation, update changed instances only. Preserve exact detail, nearby placement, underfoot priority, teleport and map behavior.
- Acceptance — matched route replay, cover parity, reversible turns, offline worker fallback, gameplay smoke and automated checks. Client rendering only. Hold for human merge review.
- Iteration 2. Implementation 638202b. The first route exposed a visibility timing difference, resolved by isolating speculative chunks. See the accompanying task entry for timing, failures, verification and the reflection proposal.
- Production build, 98 focused tests, 63 persistence checks, two-client smoke and 18 matched High scenery checkpoints passed. Physical handset and signed-in production testing outstanding. See pull request for final browser and CI status.
- Human merge decision outstanding. Unpublished.
