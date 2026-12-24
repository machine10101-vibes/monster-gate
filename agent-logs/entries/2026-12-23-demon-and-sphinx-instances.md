# The Hellmaw and the Tomb of Riddles: two new instances on Casindora

Task: "two more instances we need one with a giant demon boss … on the second continent … one with a giant Sphinx boss both instances should have a mini boss and defending mobs we need to create monster Part weapons and armor sets for both as well as five rear drops per boss", then "Both of these will be on the second continent".

Read as: both on Casindora; one mini boss in each; five *rare* drops on each main boss, one weapon for each class. The mini bosses drop parts, the rare one a kill in four.

## What was built

| | The Tomb of Riddles | The Hellmaw |
|---|---|---|
| Where | the Buried Sphinx, southern dunes | the Broken Seal, ash country |
| Level | 90 | 95 |
| Boss | Ankharet, the Great Sphinx (level 230, 5,500 hp) | Malzagoth, the Pit Tyrant (level 245, 5,900 hp) |
| Mini boss | Horemkhu, the Sun-Vizier | Krazhul, the Chain-Warden |
| Mobs | Tomb Jackals, Embalmers | Hellmaw Ravagers, Hellcallers |
| Parts | Grave Linen, Jackal's Fang, Sphinx Plume | Hellhide, Ravager's Claw, Pit Tyrant's Horn |
| Suits | Sunlord Plate, Jackalhide Leathers, Riddlekeeper Robes | Pitforged Plate, Ravagerhide Leathers, Soulflame Robes |
| Shield | Winged Sun Aegis | Fiendmask Shield |
| Forged weapons | Khopesh of the Watch, Tooth of the Watch, Scarab Mace in one hand and in two, Sun-Disc Staff, Falconwing Longbow | Gaolbreaker, Hookclaw, Skullbrand Hammer in one hand and in two, Soulcage Staff, Hornspan Longbow |
| Rare drops, 1 in 50 each | Sunset Khopesh, Obelisk of Judgment, Wings of Ankharet, The Answered Riddle, Claw of the Question | Hellcleave, The Broken Seal, Wingrend, Crown of the Pit, Tyrant's Fang |

- Each den is three halls of a crew behind a ward, then the boss, on the machinery of the Titan's Fold and the Emberdeep (`src/data/casindoraDens.js`, `src/world/wardedDen.js`). Each boss has six attacks, the last only when enraged.
- Each has a gate on the open land with its own scenery (`src/world/gateLandmarks.js`), a gate quest, map marks, class trophies, bestiary cards and minimap labels.
- The forged gear stands above every other monster's, the Hellmaw's above the Tomb's. Both dens' weapons carry their boss's own proc when they are the rare ones: Eye of the Sun and Hellgate.
- The suits are a painted body under sculpted pieces hung on the joints (`src/entities/regalia.js`, `armorPit.js`, `armorTomb.js`), so they show wherever a hunter is drawn.
- World 1 runs both dens (`server/content.js`, `world.js`, `monsterMotion.js`, `combat-loot.js`). Its hit limits are 4% higher for a Mage's and a Paladin's spells, because the Soulflame Robes give 40% spell damage where the best before gave 32%.

## Cost

Triangles of each monster, beside those already live: Great Sphinx 159k, Pit Tyrant 165k (Magma Lord 155k, Cyclops King 166k); Sun-Vizier 91k, Chain-Warden 90k; Tomb Jackal 52k, Embalmer 55k, Ravager 67k, Hellcaller 40k (Cinder Thrall 56k, Orc Warrior 38k).

Views, same size and settings: the Hellmaw's heaviest hall 1.89M triangles in 586 calls, the Emberdeep's 1.94M in 670; boss halls 1.13M (Hellmaw) and up to 0.97M (Tomb), the Emberdeep's 1.44M. The Hellmaw's gate from the game's camera 2.04M in 245 calls, the Emberdeep's gate in the same land 2.88M in 324; from afar 4.18M and 4.58M. The Broken Seal itself is 99k in 24 pieces and the Buried Sphinx 67k in 15.

Building a hunter in a new suit: 0.7 to 1.3 s the first time, 0.17 to 0.21 s after (Cindercrust Plate 0.7 s and 0.37 s). In Node, on the test machine.

## Checks

On the source as merged with main (`df214878`), 2026-12-23, unless a line says otherwise:

- `npm test`, every file, in parts: 2,917 pass, 0 fail. `npm run build`: pass. `node server/scripts/smoke.mjs`: "smoke ok". `npm run test:persistence`: 62 pass, 0 fail.
- `node agent-logs/den-looks/shaders.mjs`: all 79 shaders of six dens compile, 25 of them these two dens'. `npm run test:shaders` was not run: `puppeteer-core` is not installed here.
- Two hunters on a local World 1 watching each other, `agent-logs/giant-dens/world1.mjs` with `DEN=hellmaw` and `DEN=riddletomb`: "NO PROBLEMS" in both. The same crew, mini boss and boss on both screens, 0 apart, nothing local; the same bolts, and the same eight boss states.
- Two hunters in the new gear, `agent-logs/pit-sphinx/world1-gear.mjs`: "both screens agree" for six suits, 22 weapons and both hit effects, with no page errors.
- The gear drawn in the bag, the character sheet and portrait (`world1-gear.mjs`). Before the merge only: `worn.mjs` and the character-select camp (`camp.mjs`).
- Gear from every side, hands and held weapons (`gear.mjs`). Before the merge only, and their models have not changed since: the monsters beside an Orc Warrior, at rest and through each stroke (`models.mjs`).
- Not checked: a real graphics card, a phone, or the live database. The migration has only been read by the tests.

## Failures and retries (all 2026-12-23)

- Catalog rows, iteration 1. Attempt: insert all rows with one script. Error: `AssertionError` on an anchor found twice. Cause: the anchor text repeats in the file. Retry: longer anchors, one script for each file. Outcome: applied.
- Sites, iteration 1. Attempt: look for flat ground for the gates. Error: every answer was sea. Cause: `groundAt` takes the continent's cells, not world coordinates. Retry: convert first. Outcome: both sites found.
- Tomb Jackal, iteration 1. Error: `TypeError … at toneAt`. Cause: `%` of a negative number gave a negative index. Retry: a true modulo. Outcome: builds.
- Gear photographer, iteration 1. Error: 110 s limit reached with no picture. Cause: the dev server compiled everything afresh. Retry: bundle first with `vite build`. Outcome: about 40 s.
- Gate photographer, iterations 1 to 3. Error: `Cannot read properties of undefined (reading 'x')`, then `'outerGate'` twice. Cause: wrong names for where a den is kept. Retry: read them from `world.casDens`. Outcome: runs.
- Suits, iteration 1. Error: measured at 360k to 440k triangles worn, against 183k for the Cindercrust Plate. Cause: noise in the paint kept neighbouring faces from joining. Retry: paint in steps, a coarser grain, and a mesher that joins sloped faces in runs. Outcome: 248k to 293k, a third of it a shield the hunter does not show; every other fine weapon got 3% to 12% lighter too.
- Shields, iteration 1. Error: gauntlets came through the back of a raised shield. Cause: the new gauntlets are thicker than any before. Retry: hold the shield further out when either is worn. Outcome: clear in every pose photographed.
- First full test run, iteration 1. Error: 30 of 2,828 failed. Most were lists and counts of the gear and dens that the new content belongs in. Six were faults in this work:
  - World 1 refused honest hits (`sobekarfang (dot, weapon 7) at 33 points … Hit is too strong.`). Cause: the robes' spell bonus is above what `server/damageCheck.js` allowed for. Raised by the same 4%.
  - `icons.js` used `Object.hasOwn`, which older iPhones lack. Replaced.
  - The fourteen new blades and hammers had no slash colour of their own. Added.
  - `ankharetmaul step 3 support gap 0.074`: the second hand did not reach the haft. Cause: the haft ran 2 cm too far down. Shortened.
  - Eight sculpts had a few voxels touching nothing. Dropped, and a test now looks for them.
  - The lion on the Sunset Khopesh touched the hunter's upper fist. Raised.
  Outcome: all six fixed; the later full runs are under Checks.
- Full test run 2. Error: 1 of 2,860 failed, `apple-compat`: a second `Object.hasOwn`, in `weaponModels.js`. Cause: only the file named by the first failure was searched. Retry: search all of `src/`. Outcome: passes.
- Gauntlets, seen in the two-hunter pictures. Error: a raised fist ended in a plain block. Cause: the sculpt stopped at the knuckles. Retry: four armoured fingers round the fist on all six suits (`fingers` in `regalia.js`). Outcome: closed gauntlets from every side, shields still clear of them.
- Pitforged Plate, found by timing. Error: 1.5 s to build every time, against 0.3 to 0.4 s for older suits. Cause: a hunter carries two shields, each sculpted and meshed anew, and the Fiendmask worked out its relief for every voxel of a column. Retry: mesh a fine shield once and copy it, work a column out once. Outcome: 0.2 s after the first.
- Camp pictures, iteration 1. Error: 112 s limit reached with no picture. Cause: a second browser was compiling at the same time. Retry: alone. Outcome: about 100 s, all four pictures.

### Merging main (from 19:50 UTC)

Main had gained the two throne instances (#877) and armour fitted to the hunter (#879). 24 files conflicted; both sides were kept in each.

- Maps, iteration 1. Attempt: keep the interiors where they were planned, at x 3290 and 3540. Error: `tests/throne-halls.test.js`, "nobody else lives there: 39 !== 19" and "23 !== 19". Cause: the live throne halls stand on the same ground, so my demons stood in both. Retry: move the Hellmaw to x 3690 and the Tomb to x 3940; the throne halls stay. Outcome: passes, and `tests/giant-dens.test.js` now measures every Casindora den against the throne halls too.
- Migration, found by reading. Error: this branch's copy of `grant_world_reward` was written before the throne gear and would have taken twenty live items off the list World 1 may grant. Cause: each migration restates the whole list. Retry: written again on top of `20261223173054`. Outcome: a test shows it only adds its own twenty.
- Hellcaller, found by reading. Error: two different bolts were named `hellbolt`. Cause: the throne's knights took the name first. Retry: this one is `pitbolt`. Outcome: both draw their own.
- Throne test, iteration 1. Error: `relichellmawonesword can be granted` failed. Cause: it looked for every reward in the throne's own migration. Retry: it looks in the newest. Outcome: passes.
- Suits on the fitted body, iteration 1. Error: dark sleeve showed through the Jackalhide's linen bracers, and up to 1 cm of it through three other suits' (measured 0.3 to 1.1 units of 1.5 cm). Cause: the fitted arm is wider than the one the pieces were made to. Retry: the four bracers let out by that much. Outcome: none stands out, and a test measures it. The test's own first two runs failed: it counted the hand as sleeve, then built the plain body that hunters never wear.
- Two-hunter den checks after the merge, iteration 1. Attempt: both dens at the same time. Errors: `page.evaluate: Target crashed` in the Tomb, and "hellmaw_chainwarden_15 is missing from Ann's screen". Cause: each check opens two full game pages, and four of them ran this machine out of memory (`Memory cgroup out of memory: Killed process 4225 (chrome-headless)`); both Hellmaw screens were still showing the first hall's 15 monsters when they were compared. Retry: one den at a time. Outcome: "NO PROBLEMS" in both, 24 monsters on each screen at the mini boss.

## Reflection

The numbers a new best-in-slot piece touches are not all in the catalog: World 1's hit limits follow the strongest gear there is. The test that plays every hit caught it, so no rule is needed.

Two proposals from earlier entries are still waiting for a person (two browsers at most; measure a den's cost before dressing the next). Both were followed here.

## Release status

Approved by the owner on 2026-12-24: "Merge and publish and update database and deploy".

- Database: the live `grant_world_reward` was the same as the file of `20261223173054` before, so the migration adds twenty ids and changes nothing else. Applied as `20261224003808` and the file renamed to match; the live function is the same as the file after it, with the same permissions.
- No edge function: none of their files changed. `_shared/ledger.js` reads the catalog, but only the dashboard page loads it, not a function.
- PR #881 squash-merged as `1e1def19` once `test-and-build`, `verify` and `verify-xp-persistence` passed.
- Site: `Build and publish GitHub Pages` (run 51477075682) and the production verification (51477075777) passed; `version.json` on monstergate.online reads `1e1def1`, and both bosses, both mini bosses and the forged gear are in its scripts. The Supabase check on main passed with the renamed migration.
- World 1: Render deploy `dep-dcm785oae00c7390ug40` live at 01:25 UTC on 2026-12-24, with nobody online. `/healthz` answers `ok`, build `1e1def19dcd5`.
- Not checked: a phone, a real graphics card, or a hunter walking into either den on the live world.
- Release note #882, 2026-12-24 01:36 UTC, iteration 1. Attempt: merge once its checks are green. Error: `The action 'Run tests' has timed out after 10 minutes.` in `test-and-build`. Cause: a slow GitHub machine. All 2,917 tests had passed, in 607 s; the same code took 383 s on #881, and the thirteen runs before it 357 to 583 s. Retry: the check runs again with this note.
- Release note #882, 01:48 UTC, iteration 2. Same error, with 2,775 tests done. Cause: a slow machine again, on a suite that has grown close to the limit. Every test took about 1.6 (first run) and 1.7 (second) times as long as on #881, evenly, so no test is stuck. The `verify` job, which has no such limit, passed all 2,917 on the same commit in 467 s. Retry: once more with this note, then ask the owner about the limit. No test or limit was changed.
- Proposal, for a person to decide: the limit in `.github/workflows/verify-pr.yml` is 10 minutes and good runs already take up to 9.7. Raise it to 15, or split the tests over two jobs.
