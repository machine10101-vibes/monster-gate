# Ranger companions, 23 December 2026

Branch visuals/ranger-companions, based on 3fb0ef7. The owner requested recovery of the interrupted work, verification, merge and publication.

## Scope and implementation

Give the three stable companions distinct coats, neckwear, sprint gaits and attacks at gameplay scale. Keep damage formulas, stun, cooldown settings, saves and the shared pose format intact. The wolf springs, the boar drives its tusks forward at ground level and the cheetah extends through a low bound. Collars share the neck mesh. Feet and tracks use the same gait. Brake short of the target and recover a missed attack pose on the observer using the existing event counters. Only the owner strikes.

## Checks and release handoff

- Production build, two-client server smoke (movement, chat and health) and 101 focused tests passed. Coverage includes pet skills, contacts, interrupted attacks, remote poses, ground effects, Ranger casts, hunter movement, combat, quest tracking and camp interactions.
- Inspected Chromium WebGL renders of all three pets at rest, turning in a run, performing their special and landing. No physical phone or live account session.
- Commit the three client modules, tests and this entry together. Full npm test and build on the complete GitHub checkout are the PR gate. Publication follows merge through the existing Pages workflow. No server or data changes.

## Verification retries, UTC

- 13:37, local assembly. GitHub returned 404 for server/tests/mage-limit.test.js. The comparison listed a deletion. Confirmed the file was already absent and used the current tests.
- 13:38, iteration 1. "Cannot resolve entry module support-admin/index.html." The copied development tree omitted that entry. Restored the local build input.
- 13:38, iteration 2. "GLOW" and "usePirateVariant" missing from src/entities/piratePaint.js. The same missing export prevented gaps-sync from importing. Synced the mismatched dependency from the base revision. Build and tests passed on retry.
- 13:39, final pass. Reduced the wolf's jaw angle after checking the landing render and wrapped accumulated facing angles for long chases. Repeated the build, tests, smoke and render.
- Review of recent failures suggests checking a reconstructed workspace against the base revision before building. Verify entry points and imported dependencies before diagnosing missing exports as gameplay regressions.
