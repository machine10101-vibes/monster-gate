# Instance gameplay audit

Branch `fix/instance-gameplay-audit` against be0131c. Iteration 1. Use the World 1 combat balance at version 157. The saved spawn edits do not affect the caves. Keep only the combat fields in the fixture. Read-only production lookup, all fights and grants use local memory.

## Checks and retries (2026-12-31 UTC)

- 07:38, repository access. Direct Git checkout unavailable in this workspace. Used GitHub file reads and verified blob hashes to assemble the server and data dependency subset. Full npm test and build need the complete checkout on GitHub Actions. Browser, device and signed-in World 1 gameplay remain outside these tests.
- 07:43, level check. Budge and Sobekar parties lost every trial at the suggested levels. Unset rows fell back to gate text while combat used the boss defaults. Retried at effective recommendations with the same seeded rotations. Both groups won 10/10.
- 07:45, encounter and reward check. Eighteen guards in the beetle dens inherited full boss stats by species. Used the existing relic room rule to identify their actual rank. In the original model, a hard pull in the Orrery failed. Retest with ten seeds and two target orders to distinguish a tactical risk from a broken encounter.
- 07:47, repeatability check. The first simulations bypassed on-hit effects and a stored special random callback varied between runs. Routed hits through combatLoot.strike and supplied seeded random callbacks. Repeated both revisions. The old Grandiose took hits without dealing any party damage in ten fights. Normal hit flinches were interrupting telegraphs. Protected committed attacks while preserving explicit stuns. Reran the ladder.
- 07:50, verification. 24 local tests passed including the data-only subset of instance-levels and actual four-player grants. Two-client movement, chat and health smoke passed. The report gives methods and results.

## Review and release

Reviewed twelve recent entries covering instance tiers, Falenstine, matchmaking, combat reach and performance. Proposed check for review only — exercise a partially configured ladder with a shared monster species and a live four-way kill payout, and compare both the gate and dashboard against the server. Static level checks alone missed each of these differences.

Awaiting owner review of the tested PR commit. No merge or deployment.

## Tester

- 2026-12-31 07:51 UTC, iteration 1, class fixture review. Loading `{classId: cls}` returned `null` from `Progress.classId` in all five cases because the getter reads the skills record. Retried with `{skills: {classId: cls}}` and got all five expected IDs. Reported to implementer. The combat model separately assigned the class to each fighter and used class weapon families without talents.
- 2026-12-31 07:54 UTC, iteration 2. Independently reran `node --test tests/tmp-subset.mjs tests/instance-progression.test.js server/tests/{instance-levels,instance-gameplay,stat-overrides}.test.js` on c384f06. All 24 passed. The two-client `node server/scripts/smoke.mjs` passed movement, chat and health checks. All 2,871 combinations of 99 hunter levels and 29 instances obeyed the queue reach rule. The partial local checkout excludes browser-dependent catalog tests and the full CI build.
- `node scripts/audit-instance-gameplay.mjs` verified the normalized class IDs and talent budgets and reproduced byte-identical JSON. Verified 31 relic posts, 1,179 equipment checks with zero locked items, 808 individual wins, 290 of 290 prepared group boss wins and 257 of 290 entry gear group wins. Smaller enemies first improved pack wins from 289 to 290. Supplied solo wins totaled 1,276 of 1,450. These simulated fights start with fresh resources.

## Iteration 2

2026-12-31 07:53 UTC. The simulation now loads the class through blankSkills and asserts the normalized class and talent budget. The supplied solo trial spends class-specific attribute and weapon ranks and can use up to five large health potions. The group comparison uses the same basic rotation as iteration 1. Apply queue reach before capping at 99 so level 89 hunters no longer get the level 330 encounters by default. See [the 29-instance table](../instance-gameplay/README.md) for the outcome.

## Iteration 3

2026-12-31 08:03 UTC. The first full checkout on PR #1049 failed two catalog checks with “Cannot read properties of undefined (reading 'get')” in rosterRows. Rift waves use per-species counts with no fixed spawn map. Restored the catalog level fallback for these entries, preserving individual ranks at permanent posts. Both affected tests and the new mixed-roster regression passed locally using the server stats in place of browser-only render definitions. Full verification on the updated PR uses the actual client definitions.

### Tester

2026-12-31 08:04 UTC, iteration 3. Reviewed 0c3c358. Rift has no permanent post map, so using wave counts and the catalog level preserves the per-level rows in fixed encounters. Independently ran `node --test tests/tmp-catalog.mjs server/tests/instance-gameplay.test.js` and `node server/scripts/smoke.mjs`. All seven tests and two-client movement, chat and health checks passed. The temporary catalog module differs only in its DEFS import, replaced by copied server stats. Also verified all five species against the exact Rift wave totals and catalog levels with both default settings and version 157. No combat simulation changes.
