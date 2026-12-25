# Casindora: terrain, environment and assets

- Request: the same for the second continent as was done for Noreldin: look over all of it, improve the terrain, environment and terrain assets, and give before and after pictures.
- Branch: `claude/gifted-ptolemy-eb2tua`, from main `d4f956e2`.

## What was found, looking over all 20 by 10 tiles

| Found | Improvement |
|---|---|
| Mountains, gorges and sea cliffs showed the flat paving of bare rock stood on end, with white streaks down it | Steep ground is drawn as rock faces, in beds with lit lips, dark undercuts and clefts; snow and turf keep the ledges |
| The desert canyons were grey, with snowy pines and ice crystals growing on red rock | Banded red and tan beds, cactus and desert scrub, hoodoos |
| Mine entrances were brick boxes standing free, ore was a plain orange slab, spoil a stepped pyramid | Timbered adits under a brow of broken rock, in each canyon's own stone; veins that run aslant through the rock; heaps of broken stone |
| One lawn everywhere, with the same few flowers dotted over it | Each country has its own wildflowers in drifts (four new kinds: kingcup, cotton grass, edelweiss, verbena) |
| Villages had no farmland | 17 fields at ten settlements: wheat, barley, maize, cabbage, beans, fenced, with hay rolls |
| Nothing stood beside the roads | Walls, fences, milestones, dwarven road stones, elven stones, lanterns, idols, snow poles, ember posts, cairns, by country; Falenstine's roads too |
| Roads in the ice country were loose gravel with sandy patches | Trodden snow across the whole width |
| Snow, ash and sand were single flat tones | Wind-cut drifts, pressure ridges, pale and rust-coloured ash with glowing cracks, dunes with grass on their crests, salt plates |
| Ice cliffs rose from golden sand; hard-edged brown patches lay in the woods | Blue ice down to the water; forest floor of turf and leaves |

Code: `src/world/casindoraCharacter.js` (what the ground looks like), `casindoraWilds.js` (what stands on it), `casindoraLandModels.js` and `casindoraModels.js` (models), `src/engine/ground.js` (rock faces and snow roads, which Noreldin shares), `landDress.js` (`layFalenstineWays`).

The ground itself is unchanged: heights, paths, water, zones and walkable cells of all 184 streamed tiles were compared with main's, 0 differences. Everything is placed from its position on the continent, so every player sees the same land; solid things do not depend on graphics quality and keep off roads, fishing banks and the ground monsters walk.

## Checks

- Whole suite in three parts: 3,631 of 3,631 passed.
- After the last changes to the ice coast, the 85 test files that touch the changed code: 752 of 752 passed.
- New: `tests/casindora-character.test.js`, 10 tests. Eleven fixes were switched off one at a time in a copy: ten failed their own test. The eleventh (the first of two steps that pack a snow road) is covered by the second step, so the road stays right without it.
- `npm run build` and `node server/scripts/smoke.mjs`: passed.
- Core loop in the real game (browser, dev guest): move, attack, evade, a Copperhold villager's quest given and moved on, walking into two instances, no page errors. All passed.
- Noreldin shares the rock-face drawing: six of its steep places photographed on both versions. The desert's sea cliff is better, the rest the same.
- All 120 land tiles photographed in the game, before and after, and looked over; no "tile skipped" or page errors.
- Cost, measured at six places on High: 4% to 24% more triangles drawn in view, about 10% on average; draw calls between 2% fewer and 16% more; same memory. Making a tile's ground takes 230 ms against 222 ms, in smaller slices. Not measured: frame rate on a phone or a real graphics card.
- Not run: `npm run test:persistence` (nothing saved is touched).

Pictures: `agent-logs/casindora-audit/shots/character-*.jpg` (before left, after right).

## Left as it is

- A few small chips of sand still show at the waterline of the ice cliffs, where the sea bed itself is gently sloped sand.

## Failures and retries

- 2026-12-25T09Z, freezing a copy to photograph, iteration 1. Error: `rsync: command not found`. Root cause: not installed here. Copied with `tar`. Worked.
- 2026-12-25T09Z, mine models, iteration 1. First build of the entrance had 37,588 triangles (6,068 before). Root cause: a tint for every small cube, so no faces could be joined. Coarser grain and tints by lump: 14,500.
- 2026-12-25T09Z, mine models, iteration 2. The rock was drawn black. Root cause: a paint function was handed to a call that takes a colour. The colour is worked out first; a test now counts black corners.
- 2026-12-25T10Z, whole suite, iteration 1. Error: `not ok 625 - the new models are sound and light enough to stand in numbers`, `/flowers/verbena/0: 576` (limit 560). Root cause: one stem too many. Eleven stems; passed.
- 2026-12-25T10Z, second look at the ice cliffs, iteration 1. Rock faces broke into hard triangles with grey stone in the ice. Root cause: steepness was read from each triangle, and the coast's cells fell under several rules. Steepness now comes from the ground's smooth lie, and the edge of the ice is ice. Seen right.
- 2026-12-25T10Z, photographing beside three test processes, iteration 1. Error: `page.waitForFunction: Timeout 100000ms exceeded`. Root cause: too much running at once. Taken again with less running; worked.
- 2026-12-25T10Z, photographing all tiles, iteration 1. Error: `page.evaluate: Target crashed`. Root cause: out of memory, with six old servers still running. They were stopped.

No three failures of one kind; no rule change proposed.

## Release

- Merged main first (the Gauntlet, two dragons, Leatherworking, watching a match). No conflicts. On the merged code: `npm test` in three parts, 3,724 of 3,724 passed; build and smoke passed. The new cow herds stand nowhere near the new fields.
- PR #928 squash-merged on 2026-12-25 as `fa62237c`, once `verify` and `test-and-build` passed.
- Site: "Build and publish GitHub Pages" passed; `version.json` on monstergate.online reads `fa62237`, and the live files hold the new Casindora.
- "World 1 production verification" on the same commit passed. World 1 was not deployed: nothing in `server/`, `src/data/` or `supabase/` changed.
- Not done after the release: a walk through Casindora on the live site.
