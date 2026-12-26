# Environment visuals: second look at rocks and everything that grows

Task: after the five passes over the environment and terrain checklist, go back over what still fell short beside the newer
pieces: moss on the rocks, and every tree, bush, stump, log and lily pad still drawn as stacks of cubes. Branch
`claude/gifted-ptolemy-eb2tua`. Not released yet.

## What was done

- **Moss** (`fde88693`): it lies on the rocks in crowded cushions that sag over the lips, not as flat green facets.
- **Conifers** (`coniferKit.js`): pine, snow pine, frost pine and stormcrown have round stems with bare stubs, and boughs of hanging
  needles that thin toward the tip, with snow lying along the top. The two whorl helpers of the tree kit they replace are gone.
- **Leafy trees, bushes and wood** (`grownMesh.js`): a shape modelled on a grid is now drawn as one closed, rounded skin over it, each
  face in its own colour and with leaf, bark or snow on it. Used by oaks, maples, birches, giants, every wood that can be felled, the
  Worldheart, palms, jungle trees, mangroves, bamboo, bananas, bushes, stumps, dead and ash trees, cacti, frost bushes and flowers, and
  the trees round the Verdant arena.
- **Fallen logs and lily pads** (`models.js`): built by hand. The log has a round, ridged trunk, a patch weathered bare, ringed ends, moss
  cushions, ferns and bracket fungus; the pads are ribbed, notched and turned up at the rim, with a lily of three rings of petals.
- **Where a hunter stands to chop** (`chopStand.js`): bark was only felt for between 0.5 and 1.1 m up and through 1.5 m of wood, so in the
  thickest trunks a buried axe head went unnoticed. It is now felt for down to the ground and through the whole trunk.

## Cost

Triangles of one shape, old and new: pine 1,892 and 1,793; bush 1,382 and 1,444; stump 3,018 and 2,776; log 3,442 and 1,555; lily pad 956 and
345; palm 3,988 and 3,978; broadleaf 3,466 and 3,668. Higher: snow pine 1,540 and 2,441, giant 12,330 and 13,856, jungle giant 9,410 and
10,778, mangrove 4,390 and 5,538. `tests/grown-plants.test.js` holds each kind to a ceiling.

## Failures

- 2026-12-26, trees, iteration 1. Error: `tests/wood-chop.test.js`, `8 of 156 cuts miss or bury the head` (7 allowed). Cause: on the baobab and
  the Worldheart the axe leaves the wood below half a metre, where `chopStand` did not look; the old cubes were so large that their
  faces reached up into the band it did look at. First attempt (a limit that grows with the trunk, finer steps) left 7, and finer turns
  made it 8 again. Retry: the band reaches the ground. Outcome: all 156 cuts land.
- 2026-12-26, trees, iteration 2. Error: `tests/grown-plants.test.js`, `bush 1 solid: aSkin`. Cause: the bush was handed over as two meshes, its
  leaves without a skin. Outcome: joined into one, which also saves a draw.
- 2026-12-26, photographing the running game. The page did not finish loading and the camera script gave up after five minutes. Cause:
  unknown; the module server answered and the page was idle. Retry: started again. Outcome: loaded in 42 seconds.

## Checks

Each commit's exact files were built, smoke-tested and tested apart from the working folder.

| Commit | Build | Smoke | Tests |
| --- | --- | --- | --- |
| `fde88693` | passed | passed | 305 passed, 0 failed |
| Trees | passed | passed | 405 passed, 0 failed |

- Looked at in the running game: an oak wood, a snowy land, the jungle, a beach, the ash road, the desert, a river wood and Silverleaf.
- Persistence is not touched, so its tests were not run.

## Release

Not released. Committed to the feature branch.
