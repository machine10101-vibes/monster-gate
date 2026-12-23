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

COST_REST

## Checks

CHECKS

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
  Outcome: RESULT

## Reflection

The numbers a new best-in-slot piece touches are not all in the catalog: World 1's hit limits follow the strongest gear there is. The test that plays every hit caught it, so no rule is needed.

Two proposals from earlier entries are still waiting for a person (two browsers at most; measure a den's cost before dressing the next). Both were followed here.

## Release status

On `claude/demon-and-sphinx-instances`. Not merged and not published. Publishing needs, in this order:

1. The migration `supabase/migrations/20261223200000_world_reward_pit_sphinx_gear.sql` (adds twenty ids to what World 1 may grant and changes nothing else). Not applied. Rename the file to the version Supabase records, and the tests that read it.
2. The merge and its Pages run.
3. A World 1 deploy, as `server/` and `src/data/` changed.
