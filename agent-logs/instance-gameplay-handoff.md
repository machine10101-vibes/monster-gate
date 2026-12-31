# Instance gameplay audit

- Task and branch — 29-instance combat and reward balance, `fix/instance-gameplay-audit`, base be0131c.
- Iteration 3. Use the combat subset of World 1 version 157 with real AI and legal loadouts. Accept when each advertised level matches the encounter capped at 99, every eligible boss pays the dashboard amount, and no instance loses a relic source. A prepared group should win at least 8 of 10 final fights and handle each individual spawn. Earlier-instance equipment is allowed. Inspect solo, unprepared groups and hard packs separately.
- Implementer — gate and finder corrections, split beetle ranks, preserve committed attacks, award bosses 2× and elite guards 1.5× level pay. Keep loot odds, XP settings and existing saves intact. See the tested commit in the PR.
- Tester — independently run the local combat tests and two-client smoke test, check reproducibility of the simulation, record results below and in the entry. Run full CI on the PR.
- Risk — gameplay and economy. No changes to persistence, auth, infrastructure or live configuration.
- Release — pending human approval. No deployment.

## Tester

Iteration 2 passed independently on c384f06 at 2026-12-31 07:54 UTC. All 24 focused tests, the two-client smoke check and 2,871 queue recommendations passed. The class fixture now verifies the normalized class and talent budget. The audit reproduced byte-identical results, including 290 prepared party wins and 808 successful individual encounters. Complete checkout CI and owner review remain pending.

Iteration 3 passed independent local review at 0c3c358, 2026-12-31 08:04 UTC. All seven catalog and gameplay checks and the two-client smoke test passed. Each of the five Rift species matched its wave count and catalog level with default settings and the World 1 fixture. The local harness substitutes server stats for browser render definitions. Full browser-dependent verification remains with CI.
