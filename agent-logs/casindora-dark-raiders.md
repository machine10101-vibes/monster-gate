# Casindora raiders

- Branch codex/casindora-dark-raiders, iteration 2. Gameplay commit da889cf018c531b32116daf674ce1872e0e7e2ef.
- One level 6 Dark Elf Scout and one level 7 Dark Dwarf Cannoneer per Casindora war camp. Two existing Orc Scout posts change hands in each camp. No net population increase.
- npm run build, npm test (107 local tests), node --test server/tests/orc*.test.js (8 tests) and node server/scripts/smoke.mjs passed. Guest on High walked, rolled, attacked and advanced Mira's quest from 0 to 1. Both models rendered in WebGL. See failures.md for the stale checkout retry.
- Risk concerns encounter balance. No auth, schema or save changes. Awaiting human merge review and production publishing.

## 2026-12-20 20:41 UTC — Dark Elf Rogue and Dark Dwarf Hunter
- Added the level 7 Rogue and level 8 Hunter to the same three Casindora camps, replacing two more scout slots. Both count for the existing hunts. Reused gear materials, geometry caching and the server dodge check. No account or schema edits.
- Production build, 118 available tests and two-client movement/chat smoke passed. Verified both models in WebGL. Review combined camp difficulty before release. Emberjaw's two new sentries keep their existing stationary posts until alerted.
- Proposed check for partial workspaces after the missing admin page and earlier boot failures. Verify every Vite entry and dependency path before launching browser tests. Handoff for human merge review after CI.

## 2026-12-20 21:19 UTC — Casindora visual revision, PR #727
- Rebuilt the Dark Elf Scout and Rogue and the Dark Dwarf Cannoneer and Hunter on the orc rig, with distinct heads, weapons and gear. Recorded orcs as the visual standard for new enemies in AGENTS.md. Combat stats, posts and rewards unchanged.
- Reviewed WebGL lineup and paired views. Production build, 119 available tests, server two-client smoke and High graphics guest walk, evade, attack and Mira quest step 0 to 1 passed. This visual revision is on the PR branch for human review before publishing.

## 2026-12-20 22:40 UTC — Casindora camp guards, PR #727
- Added level 8 Dark Elf Mage at Emberjaw and level 8 Dark Dwarf Warrior at Ashfang and Sandtusk. Solo adds one guard to the six existing posts. World 1 reuses the second warrior post and its sampled patrol. Included drops, quests, bestiary and ledger. No migrations.
- Compared with the Orc Scout in WebGL and checked windups. Production build, 119 available tests including ranged dodges, server smoke and High graphics guest walk, evade, attack and Mira quest step 0 to 1 passed. Review the added solo guard for encounter balance before release. PR branch only.
