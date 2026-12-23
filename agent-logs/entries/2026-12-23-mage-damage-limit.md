# 2026-12-23 — World 1's damage limit for Mages, and more room for Rogues

- Request: "Fix the weak weapon damage limit for mages too".
- Correction: the size given before was wrong. It counted 20% from gear; the best robes, book, ring, neck and cape give 93%, and an enchantment 10% on top. Tempest reaches 582 at level 60 and 877 at 99, where the strongest staff (68 damage) allowed 612. So well-geared Mages were refused with good staves too.
- `mageSpellBlow` (`server/damageCheck.js`): a Mage's spell limit has a floor that grows with the talent points their level has earned, up to the 63 there are to spend. It counts the best gear, Shatter, a critical bolt and an ally's strongest mark. A new Mage (120), other classes and other kinds of hit keep their limits.
- `rogueSkillBlow` (`src/systems/rogue.js`): the limit released in #822 had the same mistake (20% for gear, the best is about 40%, 50% with the relics of #830, and no ally's mark). A Rogue of about level 50 to 60 in the best gear could still have Eviscerate refused. Raised.
- Tests: `server/tests/mage-limit.test.js` (0 to 63 points, three paths, two orders, gear read from the catalog), `tests/rogue-class.test.js` with the real gear and mark.
- Running game, `foe-casts.mjs mage`: all pass. With the weakest wand and the best of the rest World 1 took Chain Lightning 150, Storm Call 164, Tempest 448; the old limit was 120.
- Main then brought the 105 class relics (#830). Their Mage helm and cape raised the best gear from 93% to 105%, and the new test refused Tempest at 35 points (954). Both limits are resized with those relics, and the Rogue test reads the catalog now too.
- Needs a World 1 deploy. No database or edge function change.
- On that main: `npm test` in two halves 1346 + 1328 = 2674 pass, 0 fail; `npm run test:persistence` 62 pass, 0 fail; build and server smoke ok.

## 2026-12-23 — Damage limits sized with too little gear
- Task: World 1's limits for Rogue skills (#822) and the size of the Mage's (#834). Iteration 1. Attempted approach: a flat 20% for gear. Exact finding: with real gear, `World 1 takes every honest Rogue skill` fails ("Hit is too strong."), and Tempest reaches 877 against 612 for the best staff. Root cause: the share for gear was assumed, not read from the catalog. Retry reason: hunters in the best gear would still be refused. Outcome: both limits sized from catalog values; the Mage test reads them, so better gear that breaks the limit fails the test. The user is told.
