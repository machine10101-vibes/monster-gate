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
- `src/world/arenas/`: all 23 set pieces of the five coliseums rebuilt (`pieces/*.js`, with `pieceKit.js`), each to the same
  measure as the obstacle it stands for; the crowd, the dead of Gravehollow, their pennants and the flagstaffs
  (`folk.js`); the coffin, stones, roses, embers, candles, ferns and trees (`litter.js`). A seat in the crowd takes about
  390 triangles, a set piece a third of what it did.
- Casindora and the harbours: `dwarfHold.js`, `mineKit.js`, `casindoraWay.js`, `cyclopsCamp.js`, `casindoraHouses.js`,
  `coveMouth.js`, `quayKit.js`, `galleon.js`, `galleonWreck.js`, `shoreShack.js` hold the rebuilt pieces; the old files
  still export them under the same names.
- Jungle, tribe and elves: `ruinProps.js`, `corsairProps.js`, `tribeKit.js`, `elvenKit.js`. The skulls on the skull totems
  now face the way the totem is placed.
- The coliseums themselves (`src/world/arenas/`): stands, lords' boxes and back walls (`stands.js`), corner towers
  (`towers.js`), gatehouses and awnings (`gates.js`), braziers (`lamps.js`), shrines and their four signs
  (`shrineStone.js`). `themes.js` only holds data now, and the voxel carver they shared (`carve.js`) is gone.
- Their floors are painted 40 pixels to the metre in place of 16. A quick coat goes down at once, in half the time the old
  floor took, and `floorWorker.js` lays the fine one (and the horizon) beside the game. The painters are free of three
  (`floorPaint.js`, `skylinePaint.js`, `pigment.js`), so the worker is 29 KB. Pits have built sides, the water, clouds,
  moon and stars are smooth, the walls and banners are painted finer.
- Falenstine (`falenstineHalls.js`, `falenstineProps.js`, `falenstineKit.js`), the Exchange (`exchangeModels.js`), the
  smithies (`smithyHall.js`), both stables (`stableKit.js`, `ridingHall.js`, `ridingInterior.js`, `ridingYard.js`), the
  storage crate, the hunter's fire, the placed Monster Gate (`runeGateModel.js`) and the sign-up board (`signupBoard.js`).
- `joinery.js`: every tiled roof has dark boards under it.
- Gilantre, the vault, roadside, camps, leather shop and weaver: `gilantreKit.js`, `vaultKit.js`, `roadsideKit.js`.

## Checks

- 2026-12-26, stage 1 (village and orc camp): build pass, smoke pass, 80 related tests pass, 0 fail.
- 2026-12-26, stage 2 (vale and war gear): build pass, smoke pass, 46 related tests pass, 0 fail.
- 2026-12-26, stage 3 (castles): build pass, smoke pass, 65 related tests pass, 0 fail.
- 2026-12-26, stage 4 (arenas): build pass, smoke pass, 108 related tests pass, 0 fail, on the exact tree committed. All
  five coliseums looked over in the running game.
- 2026-12-26, stage 5 (Casindora, harbours, jungle, tribe, elves, Gilantre, camps): build pass, smoke pass, 400 tests pass,
  0 fail in the 41 files that touch them, on the exact tree committed. Every piece looked over beside its old self. The
  whole suite and the browser core loop are still to run for this pass.
- 2026-12-26, stage 6a (the coliseums' own stone, floors and shrines): build pass, smoke pass, 325 tests pass, 0 fail, on
  the exact tree committed. All five looked over in the running game under their own skies, two pairs of shrines burning.
- 2026-12-26, stage 6b (Falenstine and the town pieces): build pass, smoke pass, 982 tests pass, 0 fail in the 105 files
  that touch them, on the exact tree committed. Town, castle, castle rooms, market, stable and board looked over in the
  running game.
- 2026-12-26, whole suite on the frozen commit `b98f8dbd`: 3,954 tests pass, 0 fail, 0 skipped.
- 2026-12-26, browser core loop on the same commit: move, attack, evade, a quest given and moved on, a town talked in, two
  dens walked into; no page errors.
- 2026-12-26, stage 7 (shores, cliff lips, lines between grounds): build pass, smoke pass, 513 tests pass, 0 fail in the
  63 files that touch the ground and coast, on the exact tree committed. Beaches of both continents looked over.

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
- 2026-12-26 07:00 UTC, task pass 4, iteration 2. Approach: every arena piece put through `tests/joinery.test.js`. Error:
  `anvil solid 0: aSkin holds a number that is none`. Root cause: `of(stuff, 'x')` kept the axis' name where a direction was
  needed. Retry: `of()` turns the name into a direction. Outcome: fixed, tested.
- 2026-12-26 07:00 UTC, task pass 4, iteration 2. Approach: `tests/arena-carving.test.js` on the new pieces. Errors: `grand's
  rack fills 72% of its ground`, `gravehollow's deadtree reaches 0.63 m past its own edge`. Root cause: feet of the rack too
  short, a lantern hung too far out. Retry: longer feet, lanterns nearer the bole. Outcome: fixed.
- 2026-12-26 07:05 UTC, task pass 4, iteration 2. Approach: uneven round shapes turned about an axis given as a list. Error:
  none thrown; skulls came out wide instead of deep. Root cause: `turn()` compared the axis by identity, so width and depth
  changed places. Retry: compare by value. Outcome: fixed.
- 2026-12-26 07:30 UTC, task pass 4, iteration 3. Approach: `tests/windward-fleet.test.js` with the rebuilt boats. Error: `not
  averaged down` (16,062 and 13,764 corners where 20,000 were asked). Root cause: the count stood for one square per voxel
  face; faces of one plank are now drawn as one. Retry: ask for 12,000. Outcome: passes; the boats keep every plank.
- 2026-12-26 07:50 UTC, task pass 4, iteration 4. Approach: a drum of the crucible's tower with its centre given as two
  numbers. Error: `computeBoundingSphere: Computed radius is NaN`. Root cause: the third number was undefined. Retry: give
  all three. Outcome: fixed.
- 2026-12-26 08:00 UTC, task pass 4, iteration 4. Approach: removing the unused block size `V`. Error: `'./arenas/pieces.js'
  does not provide an export named 'V'` in the build and seven test files. Root cause: `battlefield.js` still spaced its
  rail posts and flags by it. Retry: the two lengths in metres there. Outcome: fixed.
- 2026-12-26 08:00 UTC, task pass 4, iteration 4. Approach: round sparks over the shrines. Error: `every GLSL pow() base is
  guarded`: `shrine.js:109: pow(1.0 - d, ...)`. Root cause: no `max()` round the base. Retry: guarded. Outcome: fixed.
- 2026-12-26 08:10 UTC, task pass 4, iteration 4. Approach: the lightning sign as two many-cornered faces a side. Error:
  `sign of haste: 2 faces are lit from behind`. Root cause: drawn in from its edge, the outline is no longer convex.
  Retry: four faces. Outcome: fixed.
- 2026-12-26 09:20 UTC, task pass 4, iteration 5. Approach: Falenstine's new keep in the running game. Error: none thrown;
  stones stood in front of the window glass, and daylight showed between roof tiles. Root cause: a stone's depth varied
  past the depth of the glass; nothing lay under the tiles. Retry: a cap on the stones, boards under every tiled slope.
  Outcome: fixed, looked over again, roof tested.
- 2026-12-26 08:21 UTC, task pass 4, iteration 5. Approach: refresh the frozen copy with `rsync` before the full run. Error:
  `rsync: command not found`; the run started on old code. Root cause: the tool is not in this container and the script
  did not stop at the failure. Retry: `git archive` of the commit into a new folder, compared with the tree before the run.
  Outcome: fixed; the numbers above are from that run.
- 2026-12-26 08:50 UTC, task pass 4, iteration 5. Approach: a gentler wander for shorelines. Error: none thrown; beaches
  that shelve half a unit a cell were still drawn in teeth. Root cause: where the waterline and a step under it share a
  corner, `relaxLedges` followed whichever came first. Retry: the waterline goes first. Outcome: fixed, tested.

Improvement proposed (needs approval before any rule changes): three of these failures were a number that is none in a skin.
Put every new builder through `sound()` in `tests/joinery.test.js` before the first picture of it is taken.

## Release

Live since 2026-12-27 with #966 (`ad5c427a`). The release is written up in `2026-12-26-environment-visuals-second-look.md`.
