# 2026-12-24 — Class skills and power shrines in the Colosseum

- Request: "Add class skills and power-up shrines to the arena".
- World 1 decides everything: whether a hunter knows the skill, their cooldown and beat, whom it reaches when it gets there, what it leaves on them, and who was first to a shrine. Screens send what was pressed and play what World 1 tells them, so everybody in a match sees the same.

## What it does

- All 86 class skills can be cast in a match (`src/data/arenaSkills.js`, `server/pvpSkills.js`). They are counted in blows of the hunter's own weapon, so no class wins by its weapon alone. Talents and potions still count for nothing there.
- Skills aim at the opponent who is picked, or the nearest in reach and sight. Shots can be rolled under or left behind a column, meteors walked out from under. A stun lasts 1.5 seconds at most, and cannot follow another for 3 seconds. No blow of a skill takes more than 60% of a hunter's full health.
- A hidden rogue has no name, ring, arrow or mark on the other side's screens until somebody stands within 3 metres.
- Two power shrines in every coliseum (`server/pvpShrines.js`, `src/world/arenas/shrine.js`). One at a time wakes for 5 seconds in sight of everybody, burns for 22, and gives its power to whoever reaches it first: Might (30% harder blows), Warding (35% less damage), Haste (faster feet, blows and skills) or Renewal (healing). The next is always the one on the other side. Sudden death puts them out.
- On screen: the shrine under the clock with its time, an arrow to it, signs beside each health bar, the hunter's own powers and ailments with their time, cooldowns counted in seconds, the skill's name in the battle line, and Skills, Healed and Shrines in the results.
- What a hunter had running before a match (cooldowns, buffs, companion, spirit) is put by and comes back after it. Nothing of it is saved. No migration.

## Failures and retries

- 2026-12-24, World 1 tests, iteration 1. 41 of 45 passed. (a) "no class has much more to throw than another": the mage's best five skills came to 2.20 blows a second against the rogue's 1.05. Cause: open-world numbers carried over. Eased nine ranged skills. (b) Two tests stood a hunter behind a column. Positions corrected. (c) The test helper did not count a state's time running out. Passed.
- 2026-12-24, local match, iteration 1. "Stay inside the Colosseum." again and again. Cause: the test put the hunters down on the Crucible's lava. Stood them on open ground. Gone.
- 2026-12-24, local match, iteration 1. Heartseeker took 15 of 20 health in one shot. Cause: 3.4 blows for one skill. Ultimates eased to 2.6 at most, and the 60% rule added on World 1. Passed.
- 2026-12-24, local match, iteration 1. `src/systems/coliseum.js` used `ARENA_CENTRE` without importing it. Seen before it was run. Import added.
- 2026-12-24, stealth, iteration 1. The rogue stayed faint after stealth had ended on World 1. Cause: the open-world timer runs longer than the arena's. A skill's timers now end with the arena's.
- 2026-12-24, phone, iteration 1. The hunter's status chips lay over the companion's command bar, and showed over "Rotate your device". Moved to the left under the bars on short screens, hidden while the phone is upright.
- 2026-12-24, new client tests, iteration 1. Two of 13 failed. Cause: the stand-in game lacked `level`, `attrRank` and `gearBonus`, and gave `screenOf` a third value. Stand-in corrected. Passed.

- 2026-12-24, full suite, iteration 1. 3,192 passed, 2 failed. (a) `apple-compat`: `Object.hasOwn` in `src/data/arenaSkills.js` and `src/systems/arenaCast.js`, which older iPhones lack, so arena skills would not have worked there. (b) `glow-nan-guard`: `pow(1.0 - vU.y, ...)` in `src/world/arenas/shrine.js`, which can draw black patches. Cause: neither rule remembered in new files. Both corrected, both tests pass.
- 2026-12-24, local 2v2, iteration 1. Ann's four skills took 40 health from two stand-ins who never moved, in about 6 seconds. Cause: Rain of Arrows dealt 2.8 blows in 2.4 seconds, where other ordinary ground skills deal 2 to 2.7 in 5 or 6. Eased from 0.7 to 0.5 a tick, and a test now holds every ordinary ground skill to 0.9 blows a second and 2.7 in all.
- 2026-12-24, phone buttons, iteration 1. Bea's taps cast nothing. Cause: the match was already won and the results lay over the buttons. Retried in a longer match: all five buttons cast.

## Checks

- Real matches on a local World 1 with two browsers watching each other (`agent-logs/pvp-coliseums/match.mjs`), one of them an emulated phone: all 86 skills cast once each, every cast told to both screens, none refused, no page errors. Meteors, burns, companions, stealth and shrines looked the same on both.
- Cast with real key presses (Z, X, V, U, I) and by tapping the five phone buttons. Both results screens looked at, 1v1 and 2v2.
- After leaving a match: all cooldowns as before it, all five skills cast as usual in the village, no arena messages sent.
- On top of main at `4542697`: `npm test` in four parts, 3,428 passed, none failed. `npm run build`, `npm run test:persistence` (62), `node server/scripts/smoke.mjs` and the browser smoke (move, evade, attack, fall and return, village talk and quest) passed.
- Pictures: `agent-logs/pvp-coliseums/skills-both-screens.jpg`, `skills-hud.jpg`, `skills-phone.jpg`, `skills-results.jpg`, `shrine-frostfang.jpg`.
- Not checked: a real phone, a real graphics card, 3v3 with everybody casting, and how fair the classes feel between people. The numbers are weighed by test only.

## Reflection

- New files under `src` should be put through `tests/apple-compat.test.js` and `tests/glow-nan-guard.test.js` as soon as they are written; both faults sat there until the full suite.

## Release status

- Approved by the owner on 2026-12-24. Merged to main as `1e105a8` (#895) after `test-and-build`, `verify` and `verify-xp-persistence` passed.
- Pages run 51593126086 and World 1 production verification run 51593126035 passed. The live game page holds the arena skills and shrines; `version.json` showed `3ba226e`, the release note merged right after this one, which includes it.
- World 1 redeployed by hand on Render (`dep-dcmhskvlot8c739rtvlg`), with nobody online. Live at 13:31 UTC; `/healthz` ok on build `3ba226e8b9c4`, no errors in the start log.
- No migration and no edge function changed.
- Not done: a signed-in match on the live game.
