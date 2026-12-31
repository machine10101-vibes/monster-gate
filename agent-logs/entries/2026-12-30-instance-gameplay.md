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

- 2026-12-31 07:52 UTC, iteration 1. Ran `node --test tests/tmp-subset.mjs tests/instance-progression.test.js server/tests/{instance-levels,instance-gameplay,stat-overrides}.test.js` independently on cc19f79. All 24 passed. The temporary subset excludes browser-dependent catalog code. The two-client `node server/scripts/smoke.mjs` passed movement, chat and health checks.
- `node scripts/audit-instance-gameplay.mjs` reproduced byte-identical JSON with 29 instances, 31 relic posts, 1,179 equipment checks, zero locked items and 808 individual wins. Prepared parties won 290 of 290 boss fights. Entry gear parties won 257. Focusing the smaller enemies first brought pack wins from 289 to 290. This measures simulated fights with fresh resources per encounter.
- 2026-12-31 07:51 UTC, iteration 1, class fixture review. Loading `{classId: cls}` returned `null` from `Progress.classId` in all five cases because the getter reads the skills record. Retried with `{skills: {classId: cls}}` and got all five expected IDs. Reported to implementer. The combat model separately assigned the class to each fighter and used class weapon families without talents.
- The existing Durnhal Deeps group objective counts 12 beetles by species. Relic checks apply only to the chamber posts. Reviewed this distinction with the implementer. Full CI and browser gameplay excluded from the partial local checkout.

## Iteration 2

2026-12-31 07:53 UTC. The simulation now loads the class through blankSkills and asserts the normalized class and talent budget. The supplied solo trial spends class-specific attribute and weapon ranks and can use up to five large health potions. The group comparison uses the same basic rotation as iteration 1. Apply queue reach before capping at 99 so level 89 hunters no longer get the level 330 encounters by default. See [the 29-instance table](../instance-gameplay/README.md) for the outcome.
