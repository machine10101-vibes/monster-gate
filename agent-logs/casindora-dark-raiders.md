# Casindora raiders

- Branch codex/casindora-dark-raiders, iteration 2. Gameplay commit da889cf018c531b32116daf674ce1872e0e7e2ef.
- One level 6 Dark Elf Scout and one level 7 Dark Dwarf Cannoneer per Casindora war camp. Two existing Orc Scout posts change hands in each camp. No net population increase.
- npm run build, npm test (107 local tests), node --test server/tests/orc*.test.js (8 tests) and node server/scripts/smoke.mjs passed. Guest on High walked, rolled, attacked and advanced Mira's quest from 0 to 1. Both models rendered in WebGL. See failures.md for the stale checkout retry.
- Risk concerns encounter balance. No auth, schema or save changes. Awaiting human merge review and production publishing.
