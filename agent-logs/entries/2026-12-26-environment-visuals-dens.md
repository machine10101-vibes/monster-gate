# Environment visuals, pass 5: the dens

Task: go down the environment and terrain checklist (1,153 cards) and visually improve every piece. Pass 5 is the 596 cards of
the dens. Branch `claude/gifted-ptolemy-eb2tua`. Not released yet.

## What was done

- **Shared shells and effects** (`e5461652`): `denCraft.js` holds the pieces of shader that the dens' floors and walls share.
- **The aerie and the throne floors** (`94388878`): Skyrend's land and pieces, and the floors of the two throne halls.
- **The volcano and Varkarn's hollow** (`a196daeb`).
- **The Drowned Belfry and Morrowgaunt's barrow** (`dc9c0afe`): 41 pieces.
- **Grimthresh's cellars, the Last Sheaf** (`be2b1d43`): 20 pieces in `sheafProps.js` from the hand tools of `sheafKit.js`; the floor and the
  loft drawn by one shader (`sheafFloor.js`); the walls lined with field stone, burned boards, posts and rails along an eased line,
  the loft's timbers, the gallery and the lantern strings (`sheafWalls.js`). `grimthreshDen.js` keeps the placing and the
  colliders and went from 3,062 lines to under 1,000. No collider moved: the test that pins all 13 of them is unchanged.
- **The Titan's Fold and Emberdeep**: 49 pieces in `foldProps.js` and `emberProps.js`; their floors' cracks, straw, fire channels and
  painted eye drawn finer.
- **Quagmaw's Drowned Fen**: 26 pieces in `fenProps.js` (boardwalk, lanterns, bog oaks, reeds, foxfire, drowned things, what grows on
  the banks); the banks and the bed as one eased skin over the den's heights, and bog water with leaves of duckweed, lamp streaks and
  rings (`fenLand.js`). The eased ground first made for the aerie is now a shared builder (`easedLand.js`): the aerie's own ground
  came out of it number for number as before (1,619,160 compared). `quagmawDen.js` went from 2,038 lines to under 870; the plan, the
  heights the game is told, the colliders and the lights are as they were.
- **Sobekar's Primeval Basin**: 8 pieces in `gorgeProps.js` (rib arches, nests and eggs, amber, cycads, horsetails, a horned giant's
  skull, bone piles, the great ribs) and the land in `gorgeLand.js`: banded walls with fossils, moss and weeping seams, a trodden way
  with raptor prints, scraped nesting grounds, a sandy shore, sun through leaves. Two old faults went with it: the great ribs stood
  inside square rock pillars and the side falls were buried in the cliff. Now the ribs stand free and the falls break over a shelf.
  What the game is told (heights, ways, water, lights, posts, colliders) was compared with the old den cell by cell: the same.
  The moss and the data sheets the fen and the gorge share moved into `easedLand.js`.

## Checks

Each commit was built, smoke-checked and tested as an exact copy of what was staged.

| Commit | Build | Server smoke | Tests |
| --- | --- | --- | --- |
| `e5461652` | passed | passed | 281 passed, 0 failed |
| `94388878` | passed | passed | 98 passed, 0 failed |
| `a196daeb` | passed | passed | 224 passed, 0 failed |
| `dc9c0afe` | passed | passed | 148 passed, 0 failed |
| `be2b1d43` | passed | passed | 166 passed, 0 failed |
| `68b36616`, `2be79fb2` | passed | passed | 155 passed, 0 failed |
| the Primeval Basin | passed | passed | 105 passed, 0 failed |

Every piece and den was looked at beside the game as it was before this work. The Last Sheaf draws 453,467 triangles where it drew
501,616 at the hall's door, and between 5% fewer and 7% more in four other views before the corn was thinned.

Still to run before a release: the whole test suite and the browser core loop on the release commit.

## Failures

- 2026-12-26, volcano and Varkarn, iteration 1. Approach: bent four-cornered faces. Error: `faces are lit from behind`
  (`buildScoriaOutcrop(2)`, `buildSandOutcrop(2)`, 1 each; earlier `buildAmberCluster(1)`, 6). Cause: a bent cell folds one half
  under. Retry: `formKit.js` cuts such a cell from its other corner. Outcome: fixed.
- 2026-12-26, the Last Sheaf's pieces, iteration 1. Error: `ReferenceError: mix is not defined at thatchSlope (tribeKit.js:208)`.
  Cause: a missing import. Outcome: fixed.
- 2026-12-26, the Last Sheaf's floor, iteration 1. Error: `SyntaxError: Unexpected identifier 'edge'`. Cause: backquotes in a
  comment inside a shader written as a template string. Outcome: fixed.
- 2026-12-26, the Last Sheaf's floor, iteration 2. Error: `face 33 is not folded over` from the new floor test. Cause: the same
  fault as in the first entry: where a wall's easing bends a cell inward, its first half set the direction of both, so the cell
  faced down and would have been a hole. Retry: the cell is cut along its better diagonal and takes its direction from the whole.
  Outcome: fixed, 0 folded faces.
- 2026-12-26, photographing dens, iterations 1 to 4. Error: props black when a den was not the first one drawn. First guess
  (skins not ordered early enough) and second guess (the software renderer's two-step pipelines) were both wrong. Cause: the
  scratch viewer loaded `skins.js` twice, under two addresses, and only one copy was painted in time. The game loads it once,
  orders the skins while the world is built and waits for them, so it never showed this. Outcome: viewer fixed; no change to the game.
- 2026-12-26, the Drowned Fen, iteration 1. Error: `tests/aerie-art.test.js` 1 of 7 failed. Cause: the line it reads had moved from
  `skyrendLand.js` to `easedLand.js`. Outcome: the test reads the new file. Also `tests/fen-art.test.js` 1 of 6 failed: the bank
  dressing is now drawn as instances, named by an option. Outcome: the test asks for that.
- 2026-12-26, the Drowned Fen, iteration 1. The entrance drew 1,707,111 triangles where it drew 1,087,818. Cause: 460 leaves of the
  detailed lily pad. Retry: a light raft of leaves of the fen's own, fewer sides on moss and roots. Outcome: about as before.
- 2026-12-26, the Primeval Basin, iteration 1. Error: `tests/den-pieces.test.js`: `buildBasinRock(1) solid: aSkin`. Cause: that boulder
  is a sculpted rock from the rocks pass, with its own look and test. Iteration 2, off the list: `each builder is listed here` failed.
  Outcome: the boulder's builder stays in `sobekarDen.js`, where it was.
- 2026-12-26, the Primeval Basin's shore, iterations 1 and 2. Sand met earth in square steps. Cause: the mask was held apart by which
  cells were flooded. Outcome: the mask goes by distance alone; no steps.

Proposed improvement (needs approval): a line in the art notes that eased or bent grid cells must be cut along the diagonal that
keeps both halves facing out, since this fault has now come up three times.
