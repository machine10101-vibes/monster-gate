# Environment visuals: second look at rocks and everything that grows

Task: after the five passes over the environment and terrain checklist, go back over what still fell short beside the newer
pieces: moss on the rocks, and every tree, bush, stump, log and lily pad still drawn as stacks of cubes. Branch
`claude/gifted-ptolemy-eb2tua`. Live since 2026-12-27.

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
- **The hunter camp's ground** (new `src/world/campGround.js`; `campScenery.js`, `camp.js`, `campMark.js`): the character screen stood on
  square steps, each a flat colour. It is now one eased skin over the same heights, painted to the pixel: turf that lies with the land, trodden
  earth with pebbles pressed into it, whole flagstones with moss in their joints, soot round the fire, sand and a wet bed at the pond, and
  layered rock on the cliff. Its grass is tapered blades in place of stacked boxes. The rune circle under a hunter has clean edges.
- **Flowers** (`landModels.js`, `plantKit.js`): bluebells, foxgloves, heather, lupins, thrift, lantana and verbena had little boxes for heads. They now
  have flared bells with pointed lobes, buds, and round heads of small florets, within the same limit of 560 triangles a clump.
- **Snow and ash drifts** (`driftModel.js`, new `wearGround.js`): they were patchworks of flat grey tiles lying on smooth snow. A drift is now one
  smooth swell with a true edge along its crest, and its hem has the ground's own colour. Each copy also wears the tint of the ground under it,
  on both continents, so it blends in every land. Used by the snow mounds, the wind ridges (sastrugi) and the ash mounds.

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
- 2026-12-26, hunter camp, iterations 1 to 4. Error: `tests/camp-scenery.test.js`, first `pos.count > 20000` (it counted the corners of the old
  square columns), then `no step at -10, -31.6`, `no step at -9.4, -31.5`, `no step at -10.0, -29.8` and `no step at -22.6, -19.6`. Cause: the new check
  forbade steep ground, but the cliff, the banks beside the gate and the pond's bowl are steep by design; each retry only moved the area it
  looked at. Outcome: it now asks what was meant, that the ground is one skin with shared corners and is level under the hunters.
- 2026-12-26, flowers, iteration 1. Error: `tests/land-character.test.js`, `/flowers/foxglove/0: 730` (560 allowed), and the bells' lobes faced inward.
  Cause: five-sided bells, and one face wound the wrong way. Outcome: four-sided bells and one round head in place of four lumps; 495 to 558
  triangles, every face outward.
- 2026-12-27, drifts, iteration 1. Error: none thrown; in the running game the new drifts lay on the snow as pale patches. Cause: the lands tint
  their ground, and a drift kept the untinted snow colour. Retry: each copy takes the tint under it. Outcome: ground and drift within about 10 to 20
  of 255 of each other at the edge at noon, where the lee is meant to be darker.

## Checks

Each commit's exact files were built, smoke-tested and tested apart from the working folder.

| Commit | Build | Smoke | Tests |
| --- | --- | --- | --- |
| `fde88693` | passed | passed | 305 passed, 0 failed |
| `ec12d002` (trees) | passed | passed | 405 passed, 0 failed |
| `5399d935` (with the latest `main` merged in) | passed | passed | whole suite: 4,362 passed, 0 failed |
| `6c080bab` (camp and flowers) | passed | passed | whole suite: 4,362 passed, 0 failed |
| `64176020` (drifts) | passed | passed | whole suite: 4,364 passed, 0 failed |
| `366fb072` (with #963 and #964 merged in) | passed | passed | whole suite: 4,462 passed, 0 failed |

- Looked at in the running game: an oak wood, a snowy land, the jungle, a beach, the ash road, the desert, a river wood and Silverleaf.
- Core loop played in a browser on `6c080bab`, `64176020` and `366fb072`: moving, attacking, evading, a quest taken from its giver and moved on by reaching
  its place, and walking into two dens; no page errors.
- The checklist page holds an after-picture and a note for each of its 1,153 cards. They stay at "doing" until this is live.
- Persistence is not touched, so its tests were not run.

## Release

All five passes and the second look are live since 2026-12-27.

- Pull request #966, squash-merged at 02:47 UTC as `ad5c427a`. Its checks `test-and-build`, `verify` and `verify-xp-persistence` passed.
- Pages: run 52046413361 passed and GitHub's rollout ended at 02:49 UTC. The live site serves the files of the tested build under the same names, and
  opens in a browser with no page errors and no missing files. The first look, a minute too early, still found the build before; it was repeated.
- World 1: verification run 52046413330 on `main` passed. `src/data/falenstine.js` changed (wall banners moved, which World 1 does not read), so it was
  deployed on Render, `dep-dco7rc4s728c7389c0m0`, live at 02:55 UTC. `/healthz` answers with build `ad5c427accf8`. The restart waited until
  nobody was online.
- No migration and no edge function.
- The checklist page shows all 1,153 cards as done, with an after-picture and a note each.

Not measured: frame rate on phones and tablets.

## A check that ran out of time

- 2026-12-27 03:31 UTC, release note (#968), iteration 1. Error: `test-and-build`: `The action 'Run tests' has timed out after 25 minutes.` All 4,462 tests had
  passed, 0 failed, in the same second. Root cause: the step runs close to its limit, and how long it takes goes by the runner. Tests that this work did
  not touch took 1.5 times as long as on the quickest run of the day (3,549 s against 2,324 s added up). The step took 16 min and 18 min on quick runners,
  23 min 53 s on #963 and 24 min 44 s on #966. The tests this work and #963 brought since add about 4 percent. Retry reason: nothing in the code is
  at fault. Outcome: this note is only on `main` if the check passed on the next run.
- Four tests of skills, armour and weapons are over a quarter of the whole time.
- Proposed improvement (needs approval): split that step in parallel parts with `--test-shard`, before slow runners hold up more good pull requests.
