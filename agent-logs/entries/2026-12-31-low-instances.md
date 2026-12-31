# Two instances for younger hunters on Noreldin: the Rimewake (20) and the Dry Cistern (30)

Task: "make a couple low level instances, one for level 20 and one for level 30, both on the Noreldin continent: one in the icy
area above Gilantre and one in the desert area by the Oasis."

## What was decided
- Snow is level 20, desert is level 30. Three bosses in each (two before the master), two warded halls, about the third of the
  length of the great instances: an evening's run for a small party.
- **The Rimewake**: gate "The Frozen Prow" at Icewind Reach (532, -58), north of Gilantre. Brineback the Ice-Breaker (walrus, 19),
  Sigrunn Palefrost the Shieldmaiden (19), Jarl Hrodvar the Icebound (20). Guards: Rimewake Raider, Rimewake Skald.
- **The Dry Cistern**: gate "The Broken Wellhead" on the sand north-east of the Oasis (80, 385). Harrat the Wellbreaker (29), Old
  Urnback the Cistern Tortoise (29), Nazreth the Viper Queen (30). Guards: Dustviper Cutthroat, Dustviper Charmer.
- Both ride on the grand instances' shared boss system (`src/data/grandBosses.js`), warded dens (`src/world/wardedDen.js`), private
  party copies, finder and teleport landings, so nothing new was needed on the server but data.

## What was made
- Data: `lowBosses.js`, `lowDens.js`, `lowGear.js`, `lowQuests.js`, `lowBestiary.js`, `bossShapes.js`; rows in instances, finder tips,
  quest places, trophies, procs, wards, den floors.
- World: `rimewake.js`, `rimeLand.js`, `rimeProps.js`, `dryCistern.js`, `cisternLand.js`, `cisternProps.js`, `lowLand.js` (the floor and wall
  cutting they share), `lowGates.js` (both gates' ground) and a trail to each.
- Four quests: The Long Row (Sela Thornwick, Gilantre) and The Dry Season (Sabine Farrow, Gilantre).
- Six on-hit effects: `src/systems/lowProcs.js`.

## Checks
- `npm run build`: passes. `node server/scripts/smoke.mjs`: ok (two clients). `npm run test:persistence`: 63/63.
- `npm test`: 6,208 of 6,211 pass; the three that failed are below. They were mended while it ran, so the 135 test files that read
  what was changed were run again on the final tree: 1,260/1,260. The whole suite has not been run again in one go.
- Browser core loop (move, attack, evade, take a quest and move it on, in at a gate and walk about): all pass, at both new gates and at the Orrery and Sangrave, no page errors.
- Looked at in the game: both gates by day, every hall, both wards, nine of the ten monsters in their halls, all the gear. A wall stood
  before the camera for Harrat the Wellbreaker, who was seen only in the studio, under the same light.
- Not done: a party of two real clients through a new hall. World 1's own tests cover its spawns, wards, drops and party copies.

## Failures
Times are UTC. Task: low instances.

| When | Iteration | What was tried | Error | Root cause | Retry and outcome |
|---|---|---|---|---|---|
| 12-30 | 1 | Pictures of the halls | only fog; then `reading 'name'` | The hunter was moved, not entered; the new monsters had no codex page or model yet | `enterCave`, pages and models added; good |
| 12-30 | 1-3 | `scripts/gen-roam-spots.mjs` | `page.evaluate: Execution context was destroyed, most likely because of a navigation` (three times) | Its dev server watches the tree, and files were being edited | Ran a scratch copy with the watcher off; 379 posts |
| 12-30 | 1 | `quest-integrity` | `some quest hunts rimesinger` | No quest hunted the Skalds | An objective added; passes |
| 12-30 | 1 | `grand-gear`, "each of the twenty" | 26, not 20 | The test counts the great masters; the six new bosses share their rows | The test leaves out `LOW_BOSSES`; passes |
| 12-30 | 1 | Urnback's well-house | parts of it missing | A NaN in a carved shape deletes its voxels without a word | Clamped |
| 12-30 | 1 | Nazreth | her tail differed between two screens, and she drifted sideways | A random facing leaked into the tail; the slither moved the body, not the track | Facing used only while travelling, track fixed to the floor |
| 12-30 | 1 | Two mauls, a key blade, the Skald's boots | haft and pommel through the fist, soles 0.2 mm over the limit | Grip lengths copied from a taller weapon | Shortened; pass |
| 12-31 | 1 | `npm test`, `admin-content` | `den rimewake missing` | `activityPlace` in `server/content.js` told dens by land, and these are the first of their kind on Noreldin | It asks `CAS_DENS` now; passes |
| 12-31 | 1 | `npm test`, `balance-rescale` | `sigrunnshield health bonus is in the new scale` (5 !== 0) | Health goes in tens; two shields gave 15 and 25 | 20 and 30; passes |
| 12-31 | 1 | `npm test`, `casindora-settlements` | `rimewake: 156 open cells cannot be reached` | Brineback's breach lay 23.1 m from his floe, their radii are 23 | The breach moved 4 m nearer, floors generated again; passes |
| 12-31 | 1 | A look at the breach | mossy green stones on the ice | `instanceLife.js`'s shared rock always carries moss | Left out of both halls |
| 12-31 | 1-2 | Checklist pictures of the hall pieces | black shapes | `withSkins` samples sheets a worker has yet to paint | Wait for them; good |
| 12-31 | 2 | Main merged in (#1047, instance tiers) | Guards tiered to the first two bosses' level, health and damage | #1047 calls a monster a lieutenant from 60% of its boss's level; the guards were at 85-93% | Guards now at half their boss's level (10, 11 and 15, 16), as in the other instances; a test holds it |

Three failures here have one shape: a test that lists or measures every den, gear or boss found the new rows only in the full run.
Proposed (needs a person's yes): name in AGENTS.md the tests to run first when a den or gear is added: `admin-content`,
`balance-rescale`, `casindora-settlements`, `grand-gear`, `quest-integrity`, `den-floors`.

## Known and left
- Brineback sinks up to 0.3 m into the floor in his belly slide. Hrodvar's rising bergs hide what is behind them for about a second.
- Nazreth's tail is 12 m long and can pass through a wall when she turns beside one.
- The two boss suits draw 350,000 to 368,000 triangles each, a little over the heaviest suit before them (334,000).
- The low bosses have five attacks each and no grand finisher.

## Checklists
- 91 cards added and claimed ("doing"): monsters 10, armor 18, weapons 14, materials 6, environment and terrain 43. Icons: nothing new.
- After release all 91 were marked done. The Google Drive copies of those five lists (seven pages and their PDFs) were made
  again, uploaded, downloaded and compared byte for byte, and the older copies put in Drive's trash.

## Release status
- The owner said "Merge and publish" to the merge, the deploy and the rewards.
- Rewards: applied 07:27 UTC as `20261231072706_world_reward_low_instances`. The live function before it was byte for byte the
  one this extends, and after it is byte for byte this file. File and six tests renamed to that version.
- Main merged in: #1048 (a log) and #1047 (instance tiers).
- #1051: every check green on `d0cf27607` (the whole suite in three parts, World 1's in three parts, `verify`, `test-and-build`).
  Squash-merged 08:32 UTC as `6c1caf8c9`. Its Pages run 52932004838 and World 1 production verification run 52932004845 passed.
- #1049 (instance balance, by another session) was built on top of this and merged as `17696f649` before World 1 was deployed.
  52 instance tests, `low-dens` among them, pass on that commit.
- World 1: `17696f649` live 10:08 UTC (`dep-dcr2ifn40ujc73e2peqg`, that session's). This session started
  `dep-dcr2jme8bjmc73amvf2g` at 10:09 on the same commit without looking at the list again first, so World 1 restarted once
  more than it needed to; live 10:11, `/healthz` ok, no players on just before it.
- The live game at `/play/` has build `17696f6`, with both dens' names, bosses, gear and materials in its files.
- #1049's own World 1 production verification run 52944703831 passed too.
- No edge function uses a changed file, so none was deployed.
