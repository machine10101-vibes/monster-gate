# Environment visuals, pass 1: trees, plants, flowers and water plants

Task: visually improve every piece on the environment and terrain checklist (1,153 cards), tracked on that page.
This entry covers the first group: 86 cards of trees, plants, flowers, water plants, logs and stumps.

## What changed

- `src/world/plantKit.js` (new): `Sprout` builds thin leaves, blades, petals, stems, cut crystals and thorns. `join()`
  merges a plant's parts, so each tree is one solid draw.
- `src/engine/greedyMesh.js` (new): the merging mesher moved out of the jungle models so all plants can use it.
- `src/world/treeKit.js`: leaf sprigs for crowns, bough tips for conifers, hanging strands, forking twigs, icicles.
- `src/world/leafRing.js` (new): a tree keeps its finest leaves last in its index. Each tile draws its trees without
  them, and only the trees near the hunter get them. Felled trees lose theirs, and a streamed-out tile takes its own along.
- Rebuilt with these: all woodland and woodcutting trees, the Worldheart, palms, bamboo, jungle trees and plants, snow
  pines, dead and burnt trees, cacti, scrub, thorn and ember plants, frost flowers, 18 land flowers, dune grass, ferns, bushes,
  tufts, reeds, lilies, cattails, seaweed, all mushrooms, logs, stumps and the stump a felled tree leaves, and the blades,
  leaves and pebbles of the ground cover.
- `tests/leaf-ring.test.js` (new).

Nothing about where things stand, what blocks a step, or what can be felled has changed.

## Cost

Measured in the same wood in Goldmead at high quality, old game beside new: 23.7M triangles before and 24.6M after for
the whole scene, with about a quarter fewer draw calls.

## Failures

- 2026-12-26, plants, iteration 1: leaves drew nearly black. Cause: underside sheets shaded the faces above them. Fixed by
  offsetting the underside and leaning leaf normals to the sky. Outcome: fixed.
- 2026-12-26, plants, iteration 2: `ReferenceError: bundle is not defined` in `buildWorldheart` after an import change. Fixed
  by moving that builder to `join`/`smooth`. Outcome: fixed.
- 2026-12-26, plants, iteration 3: `npm test` had 6 failures, all from `ReferenceError: fade is not defined` in
  `buildDuneGrass` (`landModels.js` did not import it). Fixed the import and reran the affected files: 81 pass, 0 fail.
- 2026-12-26, plants, iteration 4: triangles in dense woods rose 25%. Cause: loose leaves on every tree out to the horizon.
  Fixed with the leaf ring. Its first version skipped grove trees, because they are placed as landscape detail; they are now
  included.
- 2026-12-26, plants, iteration 5: `npm run build` failed after a clean-up: `leaf` and `clump` had been taken out of
  `jungleModels.js` as unused. Cause: the search for users covered that file only, and missed its export list, which the
  jungle ships and the arenas read. Both put back as they were; the build and tests passed on the next run. Lesson: search
  all of `src/` and the export list before calling a function unused.

## Checks

- `npm test`: 3,933 pass, 0 fail (before the clean-up of unused code). After it, the 60 test files that touch the edited
  models were run again: 553 pass, 0 fail, and 43 more in the land, tree and leaf-ring files pass.
- `npm run build`: passes. `node server/scripts/smoke.mjs`: passes.
- Core loop in the browser: moving, attacking, evading, talking to a villager and taking a quest, moving it on, and
  walking into two dens all pass, with no page errors.
- Old and new game photographed side by side in Goldmead, Canopy, Rimefang, Cinderfall, Glassroad, Seawind and the second
  continent's marsh and woods; low quality, dusk and night looked at in Goldmead.
- A tree felled and regrown in the game: its leaves go and come back with it.
- Persistence is not touched, so its tests were not run.

## Release

Live since 2026-12-27 with #966 (`ad5c427a`). The release is written up in `2026-12-26-environment-visuals-second-look.md`.
