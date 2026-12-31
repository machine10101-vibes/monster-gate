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
