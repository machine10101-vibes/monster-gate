# The monsters of the Ironhide Hollow, the Titan's Fold and the Emberdeep, sculpted again

Task: improve the detail of the mobs, mini bosses and bosses of the three dens, with before and after pictures, then merge and publish.

## What changed

- `src/entities/giantForm.js` (new): a sculpting kit. A part is a set of rounded shapes blended into one another; each voxel near the skin is painted from where it lies on the form (its slope, its crease, how far along a horn it is), in flat tones so neighbouring faces still merge.
- `src/entities/giantBody.js` (new): the giants' bodies: muscle, fists that close round a haft, feet with toes, cloth that hangs in folds, wool and shaggy fur.
- `src/entities/cyclopsModel.js` (new): the One-Eyed Brute and Hurler, Brakk, Mogra and Urgoth. Real faces (lids, iris, tusks, brows), Brakk's ram skull and fleeces, Mogra's moss-grown standing stones and braids, Urgoth's crown of beaten shields and coat of hides.
- `src/entities/cinderModel.js` (new): the Cinder Thrall, Ember Caster, Skorr, Ashara and Kharzul. Cooled basalt plates with fire only in the seams between them; a thrall's ribs over its core, Skorr as a walking furnace with a grate and chimneys, Ashara's crown and burning hair, Kharzul's helm, volcano shoulders and rune-cut skirt.
- `src/entities/varkarnModel.js`: Varkarn and the Tusk Beetle rebuilt with the same kit: lapped plates with raised gold rims and chased gold, ringed ivory, faceted ruby eyes in gold sockets, amber in the seams. The battle beetle a hunter rides comes from the same builder and changed with it; its saddle top is within 0.035 m of where it was.
- `src/entities/giantModel.js`: only the rig and the ten builders are left; the old carving code is gone.
- `greedyMesh.js` and `pirates.js`: a part may ask for flat corner shading (`flat`), which lets a finer model merge into fewer triangles. Every other model is built as before.

Joints, scales, hit reach, skills, drops, names and data are unchanged. Nothing in `server/`, `src/data/`, the database or the edge functions changed.

## Cost (triangles, old to new)

| Monster | Old | New |
| --- | --- | --- |
| One-Eyed Brute | 52.1k | 65.2k |
| One-Eyed Hurler | 42.4k | 49.7k |
| Brakk the Herdmaster | 64.7k | 114.8k |
| Mogra the Stone-Seer | 51.9k | 64.0k |
| Urgoth the Cyclops King | 97.2k | 165.6k |
| Cinder Thrall | 30.0k | 56.3k |
| Ember Caster | 23.1k | 52.3k |
| Skorr the Furnace Warden | 54.6k | 94.1k |
| Ashara the Flamecaller | 56.1k | 77.0k |
| Kharzul the Magma Lord | 89.4k | 155.0k |
| Varkarn | 168.1k | 165.9k |
| Tusk Beetle | 21.4k | 37.5k |

`tests/den-monsters.test.js` pins a budget for each.

## Pictures

`agent-logs/den-monsters/`: `fold-guards.jpg`, `fold-bosses.jpg`, `deep-guards.jpg`, `deep-bosses.jpg`, `hollow.jpg`, `faces.jpg`. Taken with `models.mjs` beside them, the old models from a checkout of the commit before.

In the game, the heaviest view of each den (high quality, shadows included): the Fold's third hall 538 draw calls and 2.3 M triangles (1.9 M before), the Emberdeep's third hall 552 and 1.9 M (1.5 M before, in its first hall), the Hollow's first bend 678 and 1.8 M.

## Checks

- Full `npm test`, run in four parts on a clean checkout: 2,714 of 2,714 passed. That checkout moved on to the amber fix below while two parts were still running, so the 40 test files that touch these models were run again on the final code: 324 of 324 passed.
- `npm run build` and `node server/scripts/smoke.mjs`: pass.
- New `tests/den-monsters.test.js` (6 tests): drawing budgets, joints and props, the ridden beetle's joints, feet on the ground, no dice or clocks in the shapes, the kit's pivots.
- Pictures: every monster front, back, close up and beside the Orc Warrior under the same light; windups, strokes, casts and strides on the stage; guards and bosses standing in their real dens. No page errors.
- Persistence tests not run: nothing there changed.

Not checked: frame rate on a real graphics card (the sandbox draws in software), a full fight against each boss, and a hunter sitting on the new battle beetle (its saddle height was measured instead).

## Failures and retries

- 2026-12-23, monsters, iteration 1. Attempt: carve at the finest scale with corner shading. Error: Urgoth 298k and Brakk 200k triangles, 3 to 7 s to build. Cause: every voxel had its own shade and its own corner darkening, so no faces merged, and normals were worked out for voxels nobody sees. Retry: flat tones, one shade step per face, normals only where the paint asks, empty blocks skipped. Outcome: 165.6k and 114.8k, about 1 s.
- 2026-12-23, monsters, iteration 1. Attempt: cracks cut into the basalt by plate distance. Error (seen in pictures): lava spread into spots and sheets. Cause: a crack running along the surface opened over its whole width. Retry: also test the plate a step in and out along the normal. Outcome: thin seams.
- 2026-12-23, photographer, iteration 2. Attempt: portraits from `/admin/` as a blank page. Error: no output, stopped at 110 s. Cause: after merging main that page no longer finishes loading in the sandbox. Retry: open a plain source file from the dev server. Outcome: six pictures in under 15 s.
- 2026-12-23, new test, iteration 2. Attempt: `parts.boulder` on the Hurler, and the lowest point of each whole model. Error: `cyclopshurler has nothing to throw`, `cyclopsking stands -0.13 from the ground`, `cyclopsbrute stands -0.475 from the ground`. Cause: the Hurler's stone is `bag`; a boss's boulder hangs hidden below its feet, in the old models too; positions were read before they were updated. Retry: check the right parts, after updating them. Outcome: passes.

- 2026-12-23, Varkarn, iteration 3. Attempt: crystal drawn with the beasts' shared glow material. Error (seen in the den): the amber on the shells came out pale cream. Cause: that material goes through the screen's tone curve, which bleaches bright colours; the stage has weaker light and hid it. Retry: the two draw their crystal outside the curve, as the giants already do with fire. Outcome: amber in the den.

## Reflection

The two costliest mistakes were found only after ten models were carved. Measuring triangles on the first finished model would have caught both at once.

## Release

- 2026-12-23: PR #848 squash-merged as `fb051df1` once `test-and-build` and `verify` passed.
- Site: `build-and-publish` passed, and monstergate.online answered with build `fb051df` at 13:10 UTC. `verify` on main passed at 13:14 UTC.
- World 1: no deploy. The change has nothing in `server/` or `src/data/`; `/healthz` answers `ok`.
- No database, edge function or package change.
