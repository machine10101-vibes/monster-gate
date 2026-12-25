# 2026-12-25 — Noreldin: each land its own ground, roadside and growth

- Request: go over the whole of Noreldin, improve the terrain, environment and assets that can be improved, and give before and after pictures.
- Branch: `claude/gifted-ptolemy-eb2tua`, from main `791f9b25`.

## What was found, looking over all 52 lands

| Found | Improvement |
|---|---|
| Seven grass lands were the same lawn with the same daisies | Every green land has its own flowers, in drifts: poppies in Harefield, cornflowers in Longacre, bluebells, heather, buttercups and so on (14 kinds) |
| Longacre and the farm strips were bare ploughland | Rows of wheat, barley, maize, cabbage and beans, one crop to a strip; hay rolls on mown grass |
| Roads ran through open country with nothing beside them | Dry-stone walls, rail fences, milestones, snow poles, cairns, ember posts, idol stones, lanterns, by the kind of country |
| Roads in the snow were a brown strip | Trodden snow, with prints and stones in it (`LAYER.PACKED`) |
| Roads were one flat colour from edge to edge | Trodden middle, worn hems, loose stones on the steep parts |
| Cliffs looked like laid masonry | Natural broken crag (`cragAt`) |
| Bare rock patches on the hills were flat grey paint | Crags stand out of them |
| The desert was a flat sheet, and dry plants grew round the oasis | Dune crests and lee slopes, marram grass, fields of glass; the oasis is a garden with palms, reeds and flowers |
| The ice lands were even white | Wind-cut snow, drifts, pressure ridges; the open plain of Icewind is open |
| Volcanic ground was one grey | Glowing cracks and veins near the lava |
| A road's bank over a brook was a row of mismatched squares | Turf and earth, with stones holding it |

Code: `src/world/landCharacter.js` (what the ground looks like), `landDress.js` (what stands on it), `landModels.js` (the models). Heights, walkable ground and the plan the server reads are unchanged: only the drawn copy of each land (`land.look`) is painted. Everything is placed from its position, so every player gets the same land, and solid things do not depend on graphics quality.

## Checks

- Whole suite, two halves: 3,577 of 3,578 passed. The one failure, `wood-edge.test.js` "the world blends its wood edges last", counted the characters between two calls (at most 400) and the flower pass now lies between them. The order is unchanged. The test now names the only passes allowed there, which is stricter. Passes.
- After the last code changes, all 77 test files that load the changed modules: 674 of 674 passed. After that only the tint of the snow roads was darkened; the ground tests were run again on it.
- New: `tests/land-character.test.js`, 12 tests. Five fixes were switched off one at a time in a copy, and each failed its own test.
- `npm run build` and `node server/scripts/smoke.mjs`: passed.
- Core loop in the real game (browser, dev guest): move, attack, evade, a villager's quest given and moved on, walking into two instances, no page errors. All passed.
- All 52 lands photographed from above, before and after, and looked over; 12 places from the same cameras at walking height. No "skipped" warnings from the world build.
- Cost, both versions measured fresh after loading: 45.6M to 47.2M triangles over the continent (+3.6%), 10,178 to 10,399 meshes (+2.2%), same memory. Only what is near the player is drawn. Not measured: frame rate on a phone or a real graphics card.
- Not run: `npm run test:persistence` (nothing saved is touched).

Pictures: `agent-logs/noreldin-look/shots/character-1` to `character-3` (before left, after right).

## Left as it is

- A few single squares of earth or stone still show in the steep bank by Harefield's brook: they are steps in the land's height, which this change does not touch.

## Failures and retries

- 2026-12-25T06Z, reload of the photo session, iteration 1. Attempted: a second session beside the first. Error: `Port 4391 is already in use`, and the wait for it ran to its time limit. Root cause: both used the same Vite port. Retried with its own ports and a wait that notices a dead process. Passed.
- 2026-12-25T06Z, first look at the result, iteration 1. Found by eye: loose stones too harsh on roads, snow roads turned yellow, dunes invisible, too few veins, crags like gravestones. Root cause: tints judged from numbers, not from pictures. Repainted; seen again and right.
- 2026-12-25T07Z, reload, iteration 2. Error: `SyntaxError: Identifier 'duneAt' has already been declared`. Root cause: `desert.js` already had a function of that name. Imported it under another name; loaded.
- 2026-12-25T07Z, snow roads, iteration 3. Drawn as snow tinted grey they could not be told from the snow beside them; then, with their own sheet, brown squares ran down the middle. Root cause of the second: a cell away from any border takes its material from the mesh, which knows a road only as a road. The shader now asks the plan. Seen right.
- 2026-12-25T08Z, new tests, iteration 1. Error: `something solid at 650.5, 58.9 blocks a road`. Root cause: only the middle of a wall was checked, and on a bend its end reached another road. The whole length is checked now. Passed.
- 2026-12-25T08Z, new tests, iteration 1. Error: `'elven'` missing among the roadside styles. Root cause: the elven lands were taken for jungle before their own rule was reached. Rule moved first. Passed.
- 2026-12-25T08Z, new tests, iteration 1. Error: solid things differed between graphics settings. Root cause: in the test, not the game: it blended the borders after dressing the land. Put in the game's order. Passed.
- 2026-12-25T08Z, switching each fix off to see its test fail, iteration 1. All five failed, but with the whole file: `ERR_MODULE_NOT_FOUND ... statBounds.js`, so the result meant nothing. Root cause: the copy lacked `supabase/`. Copy completed, the unchanged copy passed 12 of 12, and then each fix switched off failed its own test.
- 2026-12-25T08Z, starting pictures and tests. The command was refused by a safety check because it cleared old output folders. Not retried; new empty folders were used.

- 2026-12-25T08Z, whole suite, iteration 1. Error: `not ok 1806 - the world blends its wood edges last, after everything is built`. Root cause: the test measured the gap between two calls in characters. Rewritten to name what may come between; passed.

Three failures of this task are one kind: a look judged from numbers (tints, dune heights) that a picture showed to be wrong. No rule change proposed; the photo session already in `agent-logs/noreldin-look/` is the remedy.

## Release

- Pull request #914, both required checks passed, squash-merged to main as `2d9ff364` on 2026-12-25.
- GitHub Pages run 51760302683: passed. monstergate.online serves the new world bundle (`world-DuY2-3yl.js`, which holds the new meadow pass), read back from the live site.
- World 1 production verification, run 51760302577: passed.
- No World 1 deploy, database change or edge function deploy was needed: nothing in `server/`, `src/data/` or `supabase/` changed.
