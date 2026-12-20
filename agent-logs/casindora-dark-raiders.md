# Casindora raiders

- Branch codex/casindora-dark-raiders, iteration 2. Gameplay commit da889cf018c531b32116daf674ce1872e0e7e2ef.
- One level 6 Dark Elf Scout and one level 7 Dark Dwarf Cannoneer per Casindora war camp. Two existing Orc Scout posts change hands in each camp. No net population increase.
- npm run build, npm test (107 local tests), node --test server/tests/orc*.test.js (8 tests) and node server/scripts/smoke.mjs passed. Guest on High walked, rolled, attacked and advanced Mira's quest from 0 to 1. Both models rendered in WebGL. See failures.md for the stale checkout retry.
- Risk concerns encounter balance. No auth, schema or save changes. Awaiting human merge review and production publishing.

## 2026-12-20 20:41 UTC — Dark Elf Rogue and Dark Dwarf Hunter
- Added the level 7 Rogue and level 8 Hunter to the same three Casindora camps, replacing two more scout slots. Both count for the existing hunts. Reused gear materials, geometry caching and the server dodge check. No account or schema edits.
- Production build, 118 available tests and two-client movement/chat smoke passed. Verified both models in WebGL. Review combined camp difficulty before release. Emberjaw's two new sentries keep their existing stationary posts until alerted.
- Proposed check for partial workspaces after the missing admin page and earlier boot failures. Verify every Vite entry and dependency path before launching browser tests. Handoff for human merge review after CI.
