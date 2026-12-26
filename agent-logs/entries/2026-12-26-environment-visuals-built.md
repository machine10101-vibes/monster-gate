# Environment visuals, pass 4: built things

Task: visually improve every built piece on the environment checklist (349 cards), keeping each one's size, place and
light. Passes 1-3 (plants, rocks, ground and water) are in earlier entries of this branch.

## What changed

- `src/engine/skinPaint.js`, `src/engine/skins.js`: painted stuffs (wood, sawn ends, bark, straw, stone, marble, clay,
  plaster, iron, brass, cloth, leather, bone, ice, rope and more) that every built face can wear, with grain along the
  piece, worn corners, dark joints, relief and shine. Painted in the start-up worker with the other sheets.
- `src/engine/greedyMesh.js`: voxel models are drawn as whole boards and blocks that know what they are made of; the
  colour speckle that stood in for grain is gone, so the same model takes 4 to 12 times fewer triangles.
- `src/world/joinery.js`: a kit that builds from whole parts: timbers, boards, turned work, laid stone, shingles, cloth,
  rope and chain. `furnish.js` has the shared furniture, `houseKit.js` the houses.
- `src/world/villageProps.js`, `src/world/orcCamp.js`: the village set and the orc camp rebuilt with it.
- `src/world/valeModels.js`, `src/world/warGear.js`: the vale of battle and the war gear round it (tents, stacks, kilns,
  carts, walls, beacon, headframe, blades, shields, banners, siege engines) rebuilt from whole parts.
- `src/world/dawnspire.js`, `src/world/hellspire.js`, `src/world/castleParts.js`: both throne castles rebuilt in laid stone:
  walls, towers, gatehouse, keep, fountain and statue. They stand on the same ground and keep the same obstacles.
  `falenstineKit.js`, `falenstineWalls.js` and `dwarfKit.js` hold the stonework they share with the towns. What the throne
  halls and arenas still cut in voxels stays in `holyCastle.js` and `demonFortress.js`.

## Checks

- 2026-12-26, stage 1 (village and orc camp): build pass, smoke pass, 80 related tests pass, 0 fail.
- 2026-12-26, stage 2 (vale and war gear): build pass, smoke pass, 46 related tests pass, 0 fail.
- 2026-12-26, stage 3 (castles): build pass, smoke pass, 65 related tests pass, 0 fail. The whole suite, the browser core
  loop and an in-game look are still to run for this pass.

## Failures

- 2026-12-26, task pass 4, iteration 1. Approach: the guild sign's frame drawn through `timber` with a wrapped wall.
  Error: `aSkin holds a number that is none` in `tests/joinery.test.js`. Root cause: the wrapper's depth had no default, so
  the grain direction became NaN. Retry: default depth 0. Outcome: fixed.
- 2026-12-26, task pass 4, iteration 1. Approach: `greedyBuild` called without a tolerance. Error: `a post takes 832
  triangles`. Root cause: `tol` undefined, so no two faces compared as equal. Retry: default 9. Outcome: fixed.
- 2026-12-26, task pass 4, iteration 1. Approach: new tests over the vale pieces. Error: `tuft false solid: aSkin`. Root
  cause: `prism` wrote its pointed faces straight into the buffers, so a `Joiner` gave them no skin and ignored its frame;
  a part whose skin list is short may not draw at all. Retry: a `tip` cut that both kits have. Outcome: fixed, tested.
- 2026-12-26, task pass 4, iteration 1. Approach: the same tests. Error: `kiln false solid: 180 faces are lit from behind`.
  Root cause: the stones of a round wall that draws in kept the depth of its foot, so their sides crossed over. Retry: take
  the depth at each height. Outcome: fixed.
