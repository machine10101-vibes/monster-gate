# 2026-12-25 — Colosseum champions, practice and class balance

- Request: "Continue to improve on the PVP system".
- Why this: with few hunters online, whoever signed up mostly stood on a list. And simulated fights showed that who won was largely settled by class: mages won 0 to 15% of duels, rangers 71 to 100%.

## What it does

- Ten champions, two of each class (`src/data/champions.js`), fight on World 1 (`server/pvpChampions.js`, `server/pvpBrain.js`, `server/arenaPaths.js`). They take the hunter's own level, health and weight of gear, walk round obstacles, cast their class's skills, evade, chase shrines, and obey the same limits as hunters. They are shown to the match they are in and to nobody else.
- A Practice page on the Colosseum board (`src/ui/coliseumPractice.js`): 1v1, 2v2 or 3v3, Easy, Even or Hard, and in 1v1 the champion to face. Champions fill the places a party leaves. The choice is remembered in the browser.
- Practice is for nothing: no Combat Points, no record, nothing written.
- A hunter on the list for a real match can practice meanwhile and keeps the place. When opponents are found the offer stands over the fight, and going in ends the practice.
- Champions wear a small crown by their name on the opening, the bars and the results, and have no hunter menu.
- Fairer classes: blows go by the weapon's standing and the class's own craft stat, armour counts for part of what it did, small wounds add up exactly, spirit comes back faster, and about 40 skill numbers were changed. `node server/scripts/arena-balance.mjs [fights] [levels] [easy|even|hard]` measures it.
- At most 48 champions at once. A tick with 60 of them took 3.5 ms at the middle and 5.5 ms at the 95th percentile here.
- No migration. No edge function changed. No save or inventory touched.

## Balance, champions on Hard, 240 duels a level

| Level | Warrior | Paladin | Ranger | Rogue | Mage | A fight lasts (middle) |
|---|---|---|---|---|---|---|
| 5 | 57% | 66% | 38% | 50% | 40% | 17 s |
| 15 | 29% | 63% | 65% | 57% | 36% | 37 s |
| 40 | 59% | 48% | 48% | 44% | 51% | 48 s |
| 80 | 66% | 48% | 53% | 31% | 52% | 74 s |

Warriors around level 15 and rogues at level 80 are still behind. Each class fought 96 duels a level, so a figure can be 5 points out either way by chance.

## Failures and retries

- 2026-12-24, champions, iteration 1. They came out without body armour. Cause: `SETS` in the catalogue is a list, and was read as a table. `setById` used. Passed.
- 2026-12-24, champions, iteration 1. At level 1 they had no skill. Cause: none of their own is learned that early. They fall back on the first skills of their class. Passed.
- 2026-12-24, balance, iteration 1. Mages won about nothing. Causes: the weight of a blow ignored a bow's and a staff's own scale and craft stat, healing was not softened as blows are, spirit came back at 4 a second. All three corrected.
- 2026-12-24, server tests, iteration 1. Two failed: "higher weapon damage matters" (both blows met the new limit) and mending (45 instead of over 50). Cause: rules changed on purpose. Tests adjusted, and every piece of armour made to count again.
- 2026-12-24, load, iteration 1. 60 champions cost 5.3 ms a tick. Cause: `Math.hypot` and sight worked out again for the same pair. Both replaced: 3.5 ms.
- 2026-12-25, browser, iteration 1. Portraits on the Practice page were black. Cause: a roster look was handed to a painter that wants colours. `lookOptions` used, with a test.
- 2026-12-25, browser, iteration 1. Champions stood bald and without armour on every screen. Cause: World 1 sent piece ids where screens draw by set. `armor` now names sets, `combatArmor` pieces. A test puts every champion's armour to the painters at six levels.
- 2026-12-25, browser, iteration 1. An offer that came during practice was hidden behind the opening screen. Cause: no stacking order. Card raised and moved to the top; the list's pill moved beneath the hunter's plate, clear of the clock.
- 2026-12-25, review. `paintBoard` read `queue` before it was declared, which would have stopped the board. Seen before it was run. Corrected.
- 2026-12-25, new client tests, iteration 1. 4 of 8 failed. Cause: the test called a method the client does not have and put `again` in the wrong place. Corrected. Passed.
- 2026-12-25, full suite, iteration 1. "meteor does not end a fight alone". Cause: raised to 2.9 blows, over the arena's own limit of 2.6. Put back; a stronger burn instead.
- 2026-12-25, balance, iteration 2. Rangers won 81% and warriors 18% at level 15, twice. Cause: every poison tick and wolf bite was rounded up to a whole health, two or three times its worth on small numbers. What is too little to count is now kept and counts with the next. Rangers 65%, warriors 29%.
- 2026-12-25, full suite, iteration 2. Started while the first run was still going, so both wrote to the same logs. Both stopped, and run once more alone.

## Checks

- `npm test` in four parts on the final code: 3,559 passed, none failed. `npm run build`, `npm run test:persistence` (62), `node server/scripts/smoke.mjs` and the browser smoke (move, evade, attack, fall and return, village talk and quest) passed.
- Again with main at `be4ac0c` merged in: 3,569 passed, none failed; build, persistence (62), server smoke and browser smoke passed.
- Real matches on a local World 1 with two browsers, one an emulated phone (`agent-logs/pvp-coliseums/match.mjs`): 1v1, 2v2 as a party and 3v3; a champion chosen by name; Fight again alone and as a party; practice while on the 1v1 list, the offer over it, and the real match that followed. No page errors.
- Both screens drew the same champions, armour, companion, health and shrines at the same moment, and the same results. While champions ran, the two screens were up to 10 m apart for a second or so, as each page drew about one frame a second here; they agreed once near.
- A match won with real key presses. Points, record and battle list were the same after it as before, and health was back to what it was in the village.
- Pictures: `practice-board.jpg`, `practice-opening.jpg`, `practice-offer-phone.jpg`, `practice-both-screens.jpg`, `practice-results.jpg` in `agent-logs/pvp-coliseums/`.
- Seen once, not explained: after a long run of matches the opening screen was still up on one page 76 seconds into a match whose clock the test script had moved. Four more tries, one of them with the same steps, showed it leaving on time. Taken for a stalled page; worth watching for on the live game.
- Not checked: a real phone, a real graphics card, and how fair the classes feel between people. The balance is measured between champions only.

## Reflection

- Look at what World 1 sends as other screens draw it, not only as World 1 reads it. The bare champions passed every server test.
- Before starting a suite, check that the last one has ended.

## Release status

- Approved by the owner ("Yes merge publish and deploy"). #908 squash merged to main as `3286902` on 2026-12-25 after `test-and-build` and `verify` passed.
- Published: the Pages run (51715578864) and World 1 production verification (51715578856) passed. `monstergate.online/version.json` answers `3286902`; the live site opens without page errors and carries the champions.
- World 1 redeployed on Render at that commit (`dep-dcmuf0btqb8s73b9unag`, live 03:49 UTC, nobody online). `/healthz` answers build `32869021ee51`; the startup log shows no errors.
- No migration and no edge function changed.
- Not checked on the live game: a practice match, as that needs a signed-in hunter.
