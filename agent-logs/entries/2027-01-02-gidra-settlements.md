# Gidra's cities, towns, camps, people and wildlife

- Task and branch: 2027-01-02, `claude/gidra-settlements-179888023429929`, from 28bab5a29. Owner's request: "a very exciting ecosystem on the new continent Gidra filled with NPCs, encampments, towns and cities".
- Settlements: 32 in all. Three cities (Rosamere, Asharra, Hydra's Landing), ten towns, four villages, seven friendly camps and eight hostile camps. Every one of the twelve countries has people, in a style of its own (`src/data/gidraSettlements.js`).
- Roads: 25, with three stone bridges, lamps, signposts and cairns. They join every friendly settlement to the landing.
- How it is made: `gidraTownPlan.js` works each plan out from the data alone. The ground (`gidraTerrain.js`), the buildings (`gidraTowns.js`) and the tests read the same plan, so every player sees the same town.
- New models: 12 house families, the great halls, street furniture, and the camps of the orcs, dark elves and pirates (`gidraHouses.js`, `gidraHalls.js`, `gidraStreet.js`, `gidraCamps.js`).
- People: 248, of whom 163 have names and lines of their own (`gidraFolk.js`). Merchants, trainers, taverns, stables, forges, storage and alchemy work as elsewhere. The Exchange is not offered, because World 1 only accepts it near Gilantre.
- Monsters: 226 posts in 45 regions, all of kinds the game already had. `scripts/gen-gidra-posts.mjs` finds their ground in the built world, well away from every friendly gate, and `gen-roam-spots.mjs wild_gid-` samples where they amble.
- Cyclopes stood only in the Titan's Fold before; four now hold Stonefist in the open. They drop hides and knuckles, no gear.
- Four herds of cows graze near Silkreed, Maplehearth, the Windtents and Torwick.
- Maps: all settlements are on the world map and named on arrival. Country names are placed before city names, and a city with no room on a small map gives way until the map is nearer.

## Failures and retries (UTC, 2027-01-02)

- Iteration 1, planning the Jade Road: no way could be found. Root cause: Highveil stood on a rock pillar. Retry: moved the village. Passed.
- Iteration 1, first town plans: no houses. Root cause: the front margin, the rim and round claims ruled out every plot. Retry: loosened the three rules, and gave towns ring streets on larger ground. Passed.
- Iteration 2, model viewer: `ERR undefined`. Root cause: `gidraCamps.js` imported `IRON_DARK` from a file that does not export it. Retry: imported it from `dwarfKit.js`. Passed.
- 09:36, iteration 2, `folkDefs('coilhaven')`: "no stall for Finn Marrow". Root cause: two of its three stalls had no room in the ring. Retry: tried radii and angles until all three fitted. Passed.
- 09:50, iteration 3, first run of the post finder: no ground for 22 monsters. Root cause: four regions lay over the sea, and the tops of basalt columns are marked MINE, which the finder refused. Retry: listed the best open ground of each country and moved them, and allowed column tops on Gidra. All 226 found ground.
- 09:53, iteration 3, second run of the post finder: "Execution context was destroyed". Root cause: Vite reloaded the page when a source file was edited during the run. Retry: no live reload in `scripts/built-world.mjs`. Passed.
- 09:54, iteration 3, `tests/gidra.test.js`: "Petalfall Vale was pushed off its land". Root cause: city names were placed before country names. Retry: countries first, and six of their spots searched for again. Passed.
- 10:05, iteration 4, two players on a local World 1: "Cannot assign to property 'transport'". Root cause: my harness attached the connection before the world view existed. Retry: set the view up first.
