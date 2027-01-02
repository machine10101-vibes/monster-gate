# Gidra, the third continent

- Task and branch: 2027-01-01, `claude/gidra-continent-17988094039540`, from 2575e358e. Owner's request: a third continent called Gidra above the other two, near the middle and a little to the right, with a very unusual shape and a detailed, well blended environment, on every map. No cities, towns or monsters yet.
- Shape: a hydra asleep in the sea. Four necks end in four heads (each with a lake for an eye), a clawed foreleg reaches south-east, the tail coils round a lagoon in the south-west, and a mountain with a lake in its crown stands in the middle. Sixteen by ten tiles at x 864 to 3168, z -2304 to -864 (`src/data/gidra.js`).
- Ground: `gidraTerrain.js` makes each tile from its position alone, so every player sees the same land. Twelve countries blend half way between their lines: Hydra's Heart, Petalfall Vale, Emberleaf Wood, Prism Reach, Jade Pillars, Opaline Terraces, Glimmercap Hollows, Anvil Causeway, Sunmane, Bonewhite Strand, Heatherclaw Moor and Coral Coil. Nine rivers, thirteen lakes, offshore islands.
- Environment: about 50 new model sets and thirteen landmarks (`gidraTrees.js`, `gidraGrowth.js`, `gidraLandmarks.js`, `gidraModels.js`), placed by `gidraDress.js`. Drifting petals, leaves, lights and steam (`gidraAir.js`).
- Streaming: Casindora's stream, water and map code now take a continent as a setting (`gidraLand.js`). Gidra is built round the hunter and never at load.
- Maps: the world map, minimap, zoomed photographs, World Creator tab, place names, and the guild master's spawn and resource maps. The picture comes from `node scripts/gidra-map.mjs`.
- The way there, added so the land can be reached: Captain Isolde Vane at Windward Haven, a crossing scene, Hydra's Landing with its pier and mate, and a portal above the beach.
- World 1: the allowed z now reaches -2500 in `server/protocol.js`, `server/persistence/schema.js` and `supabase/functions/_shared/statBounds.js`. World 1 and the functions that import statBounds must be deployed with this.

## Failures and retries (UTC, 2027-01-01)

- 13:17, iteration 1, first import of the generator: `ReferenceError: Cannot access 'codeGrid' before initialization`. Root cause: `continents.js` asked the generator for the tile grid while the generator was importing it. Retry: the grid is a literal in `gidra.js`, and a test holds it against the ground. Passed.
- 13:29, iteration 1, generator timing: 298 ms a tile. Root cause: every country's rules ran for every cell. Retry: only the countries near a cell are asked. Passed.
- 13:51, iteration 2, `pkill -f gidra/shot.mjs`: exit code 143. Root cause: the pattern matched its own shell. Retry: stop my own processes by id.
- 14:04, iteration 2, photographs of the Opaline Terraces: blue gaps and loose blocks at the stairs. Root cause: cells marked as sheer wall beside smooth pools leave no wall between them. Retry: smooth stairs with lower steps. Passed.
- 14:04, iteration 3, triangle counts: 1.57 million in Emberleaf Wood from the game camera against 1.16 million in Casindora's forest. Retry: fewer, larger leaf sprays, lighter bamboo, thinner woods.
- 14:05, iteration 3, tests/gidra.test.js: ENOENT, scripts/gidra-map.thumb. Root cause: the map picture had not been drawn again since the script began to write that file. Retry: ran the script. Passed.
- 14:08, iteration 3, tests/world-map-zoom.test.js: expected text `blendIntoDrawn(drawn, ...)` was not in `mapCasPreview.js`. Root cause: the call moved into the continent's settings. Retry: the test reads both files. Passed.
- 14:12, iteration 3, World Creator: Gidra's tiles were plain green. Root cause: unbuilt tiles are painted from their biome colour, which does not know Gidra's. Retry: they are cut from its map picture. Passed.
- 14:48, iteration 4, whole suite: 6,265 of 6,266 passed. tests/dens.test.js pins every landing World 1 accepts and lacked `gidra-in` and `gidra-out`. Root cause: I did not search the tests for landing lists when adding the two. Retry: added them. Passed.
- 14:48, iteration 4, `npm run test:persistence`: two files failed with ERR_MODULE_NOT_FOUND for `@supabase/supabase-js`. Root cause: its packages were not installed in this checkout. Retry: `npm ci --prefix server/persistence`, then 63 of 63 passed.
- 14:50, iteration 5, merging main (two new gates in Casindora): conflicts in both far map pictures and the landing list in tests/dens.test.js. Retry: kept main's landing list with Gidra's two added, and took the pictures again with `node scripts/far-map.mjs`.
- 15:27, iteration 6, looking at the pictures: a yellow sand edge beside the waterfalls in the snow. Root cause: river banks took the country's beach everywhere. Retry: wet stone high on the mountain; map picture made again.
- 15:35 to 16:07, iteration 6, the world map: "The Jade Pillars" stood on Glimmercap's land and hid its name. Root cause: the map sets a landmark's name beside its point, which is wrong for a whole country. Moving the two names only swapped the fault. Retry: names of countries may lie on the middle of their land (`area` in `layoutPlaymapLabels`), and their spots were searched for over map widths of 720 to 1,000. tests/gidra.test.js now holds this. On a narrow phone map some names still wait until the map is zoomed.

## Checks

- `npm run build` and `node server/scripts/smoke.mjs` passed. After merging main: whole suite 6,415 of 6,415, persistence 63 of 63, build and smoke passed (15:21).
- `tests/gidra.test.js` is new: the tile grid against the ground, sea on every edge, the same tile from two makers, a walk from the landing that reaches every landmark and lake and over 92% of the land, the map picture against the ground, labels, both admin maps, the landings and the pier.
- Casindora's ground was fingerprinted before and after its code was made general: identical.
- In the browser, as a guest: every country and landmark by day, four places at night, the pier, the captain, the crossing from Windward Haven to the landing, minimap, world map whole and zoomed to photographs, World Creator. No page errors.
- Cost from the game camera: Emberleaf Wood 1.03 million triangles and Jade Pillars 0.81 million, against 1.16 million in Casindora's forest.
- Columns of the Anvil Causeway stand as obstacles, so about three quarters of it can be walked.
- Not checked: a real phone, and two players on World 1 together.

## Release

- The owner asked to merge and publish on 2027-01-01. Before merging, on 40ce75381 with main merged in: build and smoke passed, whole suite 6,418 of 6,418, persistence 63 of 63 (16:38), and every check on #1063 passed.
- Merged as 620e11598 (#1063) at 16:39. "Build and publish GitHub Pages" (53167309231) and "World 1 production verification" (53167309192) passed. monstergate.online serves Gidra's map picture, data and terrain files.
- World 1: a Render deploy of 620e11598 that this task has no record of starting (dep-dcrtvatckfvc73e4iv5g) went live at 17:19. This task's own deploy of the same commit (dep-dcs3vn2jnfac73ahlp20) went live on 2027-01-02 at 00:09. `/healthz` reports build 620e11598487.
- Supabase: the `admin` function updated itself to version 51 at 16:40. Its ten source files match main, with the new northern limit, and a call without sign-in answers 401. No other function needed it, and there was no database migration.
- Not checked after the release: playing on Gidra on the live site, a real phone, and two players on World 1 together.

## Checklists

- 54 cards added to the end of the environment checklist under "Gidra", with pictures, and marked done on 2027-01-02.
- The environment list's Google Drive copies were renewed on 2027-01-02: four pages and four PDFs, 1,308 of 1,308 done. `pdf.mjs` passed all four. The eight copies they replace are in the trash.
