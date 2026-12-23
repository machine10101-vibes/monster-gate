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

CHECKS_HERE

## Failures and retries

- 2026-12-23, monsters, iteration 1. Attempt: carve at the finest scale with corner shading. Error: Urgoth 298k and Brakk 200k triangles, 3 to 7 s to build. Cause: every voxel had its own shade and its own corner darkening, so no faces merged, and normals were worked out for voxels nobody sees. Retry: flat tones, one shade step per face, normals only where the paint asks, empty blocks skipped. Outcome: 165.6k and 114.8k, about 1 s.
- 2026-12-23, monsters, iteration 1. Attempt: cracks cut into the basalt by plate distance. Error (seen in pictures): lava spread into spots and sheets. Cause: a crack running along the surface opened over its whole width. Retry: also test the plate a step in and out along the normal. Outcome: thin seams.
- 2026-12-23, photographer, iteration 2. Attempt: portraits from `/admin/` as a blank page. Error: no output, stopped at 110 s. Cause: after merging main that page no longer finishes loading in the sandbox. Retry: open a plain source file from the dev server. Outcome: six pictures in under 15 s.
- 2026-12-23, new test, iteration 2. Attempt: `parts.boulder` on the Hurler, and the lowest point of each whole model. Error: `cyclopshurler has nothing to throw`, `cyclopsking stands -0.13 from the ground`, `cyclopsbrute stands -0.475 from the ground`. Cause: the Hurler's stone is `bag`; a boss's boulder hangs hidden below its feet, in the old models too; positions were read before they were updated. Retry: check the right parts, after updating them. Outcome: passes.

## Reflection

The two costliest mistakes were found only after ten models were carved. Measuring triangles on the first finished model would have caught both at once.

RELEASE_HERE
