# Environment visuals, pass 2: rocks, ice and shore

- Task: work down the "Environment and terrain visuals checklist" (1,153 cards). This pass covers its 67 rock, ice, ore
  and shore cards. Pass 1 (86 plant cards) is in `2026-12-26-environment-visuals-plants.md`.
- Branch: `claude/gifted-ptolemy-eb2tua`
- Release status: not released. The 67 cards are claimed as "doing" on the checklist; they are marked done once live.

## What changed

- `src/world/facetRock.js`, `src/world/rockLooks.js` (new): rocks are built as true cut stone. Each crag's planes become
  whole faces with worn bevels, chipped corners, bedding courses, cracks, lichen and a thickness of moss, snow or ash.
  Every look the old voxel sculptor had (grey, sand, butte, basalt, snow, beach, jungle, pond, basin, magma, cyclops) is
  there, so rocks in lands, arenas and dens all follow.
- `src/world/cutKit.js` (new): the `Cutter`, a bench for hard things (lumps, crystals, tubes, timbers, slabs, sheets,
  heaps, balls, snow lying on things), meant for the built things of pass 4 as well. `src/world/boneKit.js` (new): bones,
  rib cages and skulls.
- Ice and snow (`arcticModels.js`, `driftModel.js`): ice clusters and spires, icicles, drifts, cairn, snowman, igloo, rib
  cage, tusk, yeti nest, frozen logs, windbreak, floes, fishing holes.
- Fire lands (`volcanicModels.js`): obsidian spires, magma vents, ash mounds, charred logs, ribs, skull piles.
- Lands (`landModels.js`, `casindoraLandModels.js`): desert glass, sastrugi, pressure ridges, lava cracks, hoodoos.
- `src/world/oreRocks.js` (new, out of `gatherModels.js`): ore rocks and their worked stumps, mine cart, timber frame,
  ore heap. The carried ore chunks are items and stay as they were.
- `src/world/shoreModels.js` (new): pebbles, driftwood, beach finds, shells, starfish, crabs, purple crystal.
  `src/world/tentModel.js` (new): the ridge tent used by villages, camps, traders and pirates, with a snowed-on kind.
- Sizes and feet of all pieces were measured before and after and match to within a few hand's breadths, so colliders fit.

## Fault found and fixed on the way

- Icicle rows on the eastern shore (`eastCoast.js`) hung in the air over open snow. They now hang from an undercut ledge of
  rock, and the ledge is solid along its whole length (it had one collider in its middle).

## Seen, left for the ground pass

- On the eastern snow shore some half-metre ground steps show as loose upright boards of sand and earth
  (about x 640-655, z -150). They belong to the ground mesh, not to this pass.

## Cost

- Triangles per piece fell almost everywhere: ore rocks 13-15k to about 2k, obsidian spires 10k to 870, yeti nest 22k to
  2.9k, igloo 7.9k to 1.3k, tent 12k to 2.4k. Building every world model takes about 5.5 s in Node, was about 6.4 s.
  A few tiny shore pieces grew (starfish about 350 to 940).

## Checks

- `npm run build`: passes. `node server/scripts/smoke.mjs`: passes.
- `npm test`: 3,933 pass, 0 fail, on a copy taken just before the icicle ledge and the shell colours. On the final code:
  build, smoke and 40 test files that touch the world's pieces, 394 pass, 0 fail.
- Core loop in a real browser (move, attack, evade, quest, village, going into a den): all pass.
- Every piece photographed beside its old self, and in the game in the snow, fire, desert, shore and mine lands.

## Failures

| Time (UTC) | Iteration | Tried | Error | Root cause | Retry | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-26 03:52 and 03:54 | 1 | Swapped in new arctic, then volcanic builders | `SyntaxError: Identifier 'BONE' has already been declared` (twice) | Both files already had a `BONE` palette | Named the shared one `BONES` | Passed |
| 2026-12-26 04:01 | 1 | Nearest tests on the new rocks | `not ok 61 - desert cacti, scrub and buttes are whole models` | The test counted voxel corners (over 2,500); a butte cut from whole faces has fewer | Test now measures that a butte stands over 4 m tall and 3.8 m wide and still has over 1,500 vertices | Passed |

## Release

Live since 2026-12-27 with #966 (`ad5c427a`). The release is written up in `2026-12-26-environment-visuals-second-look.md`.
