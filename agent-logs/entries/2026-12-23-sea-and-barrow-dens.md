# The Drowned Grotto, the Antlered Barrow and the Sunken Belfry, rebuilt with their monsters

Task: the same visual upgrade the Ironhide Hollow, the Titan's Fold and the Emberdeep had, for the Drowned Grotto, the Antlered Barrow and the Sunken Belfry, and for their bosses and lesser monsters, with before and after images.

## What changed

Looks only: no map, guard post, price, drop, stat or skill changed, and nothing in `server/` or `src/data/`. Some of the new props stop a hunter where nothing stood before; a test walks each den and reaches every post, the boss and the gate.

- **The Drowned Grotto** (`src/world/tideDen.js`, `tideProps.js`, `seaProps.js`): a paved way over the water with inlaid tide lines, dragon-bone arches, spiral-carved stones, sea lanterns, coral gardens, kelp, clams, a sunken colonnade, dragon-headed spouts, a mosaic whirlpool on the platform and the Tide's Heart shell behind Grandiose.
- **The Antlered Barrow** (`morrowgauntDen.js`, `barrowProps.js`): dressed-stone walls and flags, a knotwork line of grave-fire down the passage, trilithons with caged lanterns, stag totems, a grave ship, biers, hounds' lairs, a triple spiral on the chamber floor under a shaft of moonlight, and the cairn throne.
- **The Sunken Belfry** (`bellwardenDen.js`, `belfryProps.js`): a boardwalk with storm lamps through coves and wrecks, then the drowned church: chequered nave, brass mariner's star, pillars, organ, pews, stained glass, the altar and an east window open to the sea.
- **Grandiose, Morrowgaunt, Bellwarden, the Gloamhounds and the three Shellscuttlers** are carved again (`grandioseModel.js`, `morrowgauntModel.js`, `bellwardenModel.js`) on the same joints, so every walk and attack works as before. The bestiary, portraits and trophies use the same builders.
- The gate scenes on Wyndmere Moor and Greywatch Strand use the new stones and wreck.
- Health bars: Bellwarden's stands above its new weathercock (10.6 to 11.9 m) and Grandiose's above his new horns (7.6 to 8.8). Grandiose's bestiary card no longer cuts off his face, which it did before this change too.
- **Every rebuilt den now draws only the props in sight** (`propYard` in `denCraft.js`): each copy is checked against the picture and the fog, where before whole 46 m stretches were drawn. The Ironhide Hollow, which left nothing out, gains too.

## Cost

| | before | now |
|---|---|---|
| Grandiose | 140k triangles, 52 meshes | 144k, 52 |
| Morrowgaunt | 89k, 37 | 118k, 33 |
| Bellwarden | 114k, 24 | 153k, 24 |
| Gloamhound | 13k, 15 | 44k, 16 |
| Shellscuttler | 10k, 24 | 28k to 30k, 21 |

The Belfry's first cove from the game's own camera: 427k triangles in 316 draws before the rebuild, 1,602k in 429 when first rebuilt, 1,002k in 356 now. The heaviest picture, a low camera looking down the whole Grotto, is 1,763k. The live Ironhide Hollow's same view is 1,144k. Not measured on a real graphics card.

## Checks

- `npm test`: 2,746 tests, 0 failures on the finished work; 2,759, 0 failures after merging the mage elementals from `main`.
- `npm run build`, `node server/scripts/smoke.mjs`: pass.
- `node agent-logs/den-looks/shaders.mjs`: all 54 shaders of four dens compile. `npm run test:shaders` could not run here (`SKIP shader-compile-test: puppeteer-core not installed`), so it is not counted.
- New tests: the arches of the three dens span the way with their legs stopped and the middle clear; whatever a den leaves undrawn is off the picture or past the fog and comes back; the five models keep their joints, budgets and feet on the ground; Bellwarden's effects start at its bell, spire and claws; no shader variable is a reserved word.
- Photographed in a local hunt with no console errors: every view in `agent-logs/den-looks/views.mjs` that is on the sheets, both gate scenes, attack and walk poses, and each monster beside an Orc Warrior.
- Before and after: `agent-logs/den-looks/{grotto,barrow,belfry}-before-after.jpg`, `agent-logs/den-monsters/sea-and-barrow-{bosses,packs}.jpg`.

Not checked: a full fight with each boss on World 1, and two players side by side. The dens and models come from fixed seeds and World 1's clock, which the tests cover.

## Failures and retries (all 2026-12-23)

- Barrow, iteration 1. Attempt: photograph the den. Error: `SyntaxError: Identifier 'BEDS' has already been declared`, and two browsers beside it timed out. Cause: two lists with one name. Retry: renamed the hounds' to `LAIRS`; load the module in a test before starting browsers. Outcome: passes.
- Belfry, iteration 1. Attempt: photograph the den. Error: the floor and walls had no markings and the console said nothing. Compiled apart: `ERROR: 'long' : Illegal use of reserved word`. Cause: a shader variable named `long`; the game's renderer does not report a shader that will not compile, it leaves the mesh out. Retry: renamed; `shaders.mjs` now compiles every den's shaders and a test looks for reserved words. Outcome: drawn.
- Belfry, iteration 2. Attempt: run the guard test. Error: a `pow` with no guard against a negative base. Cause: `pow(near, 1.7)`. Retry: `max(near, 0.0)`. Outcome: passes.
- Shader check, iteration 1. Attempt: list the dens to compile. Error: `titanfoldDen.js` and `emberdeepDen.js` not found. Cause: both are built by `wardedDen.js`. Retry: took them off the list. Outcome: runs.
- Morrowgaunt's old portraits, iteration 1. Error: blank pictures. Cause: the photographer's stand-in had no `yawRate` or `m.t`, so its rotation was not a number. Retry: added both and shot every old portrait again. Outcome: shown.
- Tests, iteration 1. Error: two failed, `the trilithons of Morrowgaunt's den…` and `a den's drifting bits…`. Cause: they quoted lines of the old dens' source. Retry: the first is now a test of what the arches do, the second lists the dens under the clock rule they use. Outcome: pass.
- Arch test, iteration 1. Error: `a leg at 1342.7,944.3 stops a hunter`. Cause: in the Grotto the legs stand in water no hunter can enter. Retry: a leg is stopped or stands where nobody walks. Outcome: passes.
- Wrecks, iteration 1. Error: seen in the pictures and then measured, the hulls hung 26 to 39 cm over the ground. Cause: a wrong origin in `buildWreck`. Retry: settled hull, mast and nets together. Outcome: they rest in the sand.
- Cost, iteration 1. Error: the Grotto and Belfry drew about three times what the Ironhide Hollow does. Cause: corals tinted voxel by voxel could not be joined, and whole stretches were drawn off screen. Retry 1: `castCalm` joins near-identical tones, about a quarter fewer. Retry 2: draw only the copies in sight. Outcome: the gameplay view fell from 1,602k to 1,002k.
- After the release, iteration 1. Attempt: explain the lost chequer. Guess: tints over 2.0 are cut off by the new shader's one byte. Measured: 0.8% of the Belfry's cells, so no. Guess 2: cells under the sea's surface take a sea bed's colour. Measured: none in the Belfry. Retry: hide the den's own markings and look at the bare floor. Outcome: dark blobs in place of squares, so the colours were blended between cells.

## Reflection

The cost was measured last, after three dens were dressed. The triangle count of a den belongs beside its first pictures. Proposal, for a person to approve before it goes in `AGENTS.md`: "Measure a rebuilt den's triangles from the game's own camera, beside a live den's, before dressing the next one."

A merge that passes every test can still change how a den looks. The pictures should be taken again on the merged code when another change to ground, light or materials has landed.

## Release

PR #863, merged to `main` as `86fb4977` on 2026-12-23. `test-and-build` and `verify` passed before the merge.

- GitHub Pages: the run for `86fb4977` passed `verify` and `build-and-publish`; `https://monstergate.online/version.json` showed build `86fb497` at 16:00 UTC.
- Client only: no World 1 deploy, migration or edge function was needed. World 1's `/healthz` answered `ok`.

### Put right after the release

PR #860, a new way of drawing the ground, reached `main` while #863 waited for its checks. Each was tested without the other. Photographed together, the marble of the drowned church had lost its chequer and the walls of the Barrow and the Grotto their moss.

- Cause: the new ground shader blends each cell's colour into the next and lays its own large cracks over it. That suits open land. These three dens paint every slab, joint and patch of moss themselves.
- Change: `ownStone`, an option of `buildTerrainMeshes`, draws a land cell by cell in its own colours. The three dens use it. The Ironhide Hollow, the Titan's Fold, the Emberdeep and the Darksycle Den were compared both ways and stay on the new ground, which suits them.
- Test: the three dens keep the colour painted on every cell, and the church's slabs differ. It fails without the change.
- Photographed again: the three dens match the pictures in `agent-logs/den-looks/`, with no console errors. The gate scenes on the strand and the moor stand well on the new ground.
- Released: PR #868, merged as `af527efe`, after 2,795 tests with 0 failures, build and smoke check. Its Pages run passed `verify` and `build-and-publish`; at 16:45 UTC the site showed build `303b5af`, the next commit on `main`, which holds it. Client only.
