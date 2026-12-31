# Instance equipment audit, follow-up to #1049

- Task and branch — Review item progression across the new 31-instance roster. Branch `fix/instance-gameplay-audit`, including upstream 6c1caf8.
- Iteration 1. Require every reward to have a source, attainable requirements and effective stats on the pinned v157 ladder. Keep the first-pass party thresholds, gear and boss overrides, PvP protection, and drop probabilities intact. Compare five classes with and without earlier rare rewards.
- Implementation — use the two new instances' authored levels for early weapon recipes and class gates, add stamina savings for relic weapons, let armor over 13 defense continue to reduce monster hits up to 58%. Expose mitigation and weapon cost. See the branch commit for source and evidence.
- Tester — independently check crafting and equipment, prior regression tests, the 31-instance script and two-client smoke. Use the full PR workflows for the complete checkout.
- Risk — PvE defense changes also affect overworld hits. Relic stamina costs apply wherever used. No changes to inventory data, authentication, database, drop chances or live configuration.
- Decision and deployment — awaiting review, no production writes.

## Tester

Independent local pass on b13ca5f at 2026-12-31 09:43 UTC. All 28 focused checks, all six Smithing tests and two-client smoke passed. The 31-instance audit produced byte-identical JSON, including 310 prepared party wins, all 837 individual encounters and zero equipment locks among 1,219 items. Confirmed all 114 complete sets exceed 50% monster hit reduction within the new ceiling. The ordinary prepared kits can include earlier armor sets. The additional loot comparison varies weapons and accessories. Full checkout CI remains separate.
