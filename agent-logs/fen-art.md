# The Drowned Fen — art pass (den, Bogling, Quagmaw)

Date: 2026-12-23. Branch `worktree-agent-a90ddb61109b16e36`. Visual only: no combat, stats, AI timing, hit shapes,
drops, server or `src/data` change. The fen's floor plan (`planQuagmawDen`) is byte-for-byte what it was (checked
against a copy of the starting commit: open 4752, walk 323, mire 253, pool 112, hall 3006 cells, same hash).

## What changed
### The den (`src/world/quagmawDen.js`)
- Light: the fen now has its own light (`MOOD`): dark green haze instead of the shared purple cave fog, a pale
  green glow from above, the same at every hour (before, the indoor light followed the hour outside). Needs a
  12-line hook in the shared `src/world/sky.js` (`denMood`, set by the den's update each frame, used once).
- Water: new shader in 20 cm pixels: tea-green shallows over the silt, near-black pools and mire, dull duckweed
  rafts along the banks only (none on open water, so the green attack marks stay unmistakable), broken glints,
  rings lapping off banks/boardwalk/roots, a pale silt line at the edge, distance haze, and lantern/wisp light baked
  onto the water per vertex. Runs on World 1's clock now (it used each screen's own `dt`).
- Mist: two drifting layers over all the water (the water mesh, lifted), lit by the same baked lamplight; replaces
  the single plane over the cavern.
- Banks: closed cells next to the water step up in two ledges of cut peat and mossed stone before the full wall,
  lighter low down and darker above; no more plain green "grass" walls. Only closed (never walkable) cells changed
  height. Lamplight is baked into the terrain tint round every lantern, wisp-pool and foxfire patch.
- Boardwalk: bleached, worn boards, moss creeping in, mooring stakes with rope and candle-lanterns.
- New dressing: drowned trees on stilt roots (on the banks, so no new colliders), glowing foxfire along the lip of
  the banks and round the great roots, reed beds on the ledges as well as in the water, lilies in drifts, drowned
  lanterns adrift in two rings round the mire (so there is light wherever the fight goes). 38 more light spots for
  the existing 3-light torch system (27 -> 65 spots; no new real-time lights).
- Reed clumps are now sticks (10 triangles a stem) instead of 6 cm voxel columns, and every repeated prop is an
  `InstancedMesh` per 36-cell band of the fen.
- The exit gate steps aside while the camera is behind it (as the root arches do): on arrival the gate's roof
  used to fill the lower half of the screen and hide the hunter.

### Bogling (`src/entities/quagmawModel.js`)
- A newt's orange warning stripe down the back and tail between dark lines, a saw crest, banded legs with orange
  toes, big glowing lamp eyes with slit pupils, a pale lip and a tongue, bigger lure bulbs, pale belly.

### Quagmaw (`src/entities/quagmawModel.js`)
- Scales in rows with a shadow line, seams, blotches and wet lit crowns instead of speckle; dark saddles across the
  back and tail; pale lateral line; much lighter banded belly.
- Three heads that read as three animals: green gator with bone scutes and gold eyes, ochre toad with yellow
  warts, yolk throat and big eyes, blue-black eel with lit photophores and pale aqua belly; each neck turns to its
  head's colours on the way up, with dark rings. Heads sculpted 1.22x (about the neck top; jaw hinge scaled with it).
- Taller dorsal plates placed between the spine vents, mud and weed draped on the necks.
- Colours are a local copy of `QUAG` with the hide/belly/peat/moss lifted; `src/data/quagmaw.js` is untouched.

### AI files (colour only)
- `quagmawAI.js`, `boglingAI.js`: the windup glow on the body is ~40% of what it was. At full strength it washed
  the whole model to one flat pale green for every windup (see the bite row of before-models-quagmaw.jpg).

## Numbers (before -> after)
| | triangles | meshes |
|---|---|---|
| Bogling | 7,880 -> 8,276 (+5.0%) | 15 -> 15 |
| Quagmaw | 125,764 -> 133,200 (+5.9%) | 47 -> 46 |
| Den (all, instances counted) | 1,760,375 -> 1,201,941 (-31.7%) | 481 -> 212 |

Last frame of the same run (wreck view, swiftshader): before 138 calls / 422,690 tris; after 135 calls / 652,548
tris. (Views differ a lot: the old entry-side views ran 327 calls / 746,474 tris.)

## What I looked at
`agent-logs/fen-art/look.mjs` (guest hunt, fixed cameras + the game's own camera) and `models.mjs` (contact sheets
beside an Orc Warrior, bright stage and fen light, every windup/strike, enraged, death). Three rounds:
1. Models r1: good. Den r1: far too bright and neon (flat green grass ledges, loud duckweed, lamp glow blown out).
2. Den r2: grass tiles off the banks, tints and baked light down, duckweed dulled and kept to the shallows; scale
   row shadows softened on the hydra. Hunter hard to see in the arena; arrival view blocked by the gate.
3. Den r3: floating lanterns round the mire, gate steps aside, landing tiles, deep-water shoals.
Before pictures were re-shot at the end from a copy of the starting commit with the final cameras.
Pairs: `agent-logs/fen-art/{before,after}-{walk,approach,arena,boss,models-quagmaw,models-bogling}.jpg`.

## Failures and retries
1. Model sheets overwrote the den's `before-bogling.jpg` (same file name from two scripts). Cause: both wrote
   `<tag>-bogling.jpg`. Retry: sheets are named `<tag>-sheet-*`; re-shot.
2. `approach` camera sat inside a wall/lantern; `entry` camera sat inside the exit gate's portal effect (and the
   parked hunter stood in the gate); `wreck` camera sat inside the boss. Cause: cameras picked from the layout
   without looking. Retry: moved each, parked the hunter at local 45,168.
3. Den r1 too bright (see above). Cause: tints, baked light and duckweed all pushed at once. Retry: r2.
4. Den triangle count read 529k after instancing. Cause: my counter took each instanced geometry once. Retry:
   multiply by `count`; real figure 1.20M.
5. `tests/fen-art.test.js` first run failed on the floor-plan counts. Cause: I had written placeholder numbers.
   Retry: measured them on the starting commit and on this branch (identical) and pinned those.
6. A Bash call that mixed a heredoc with a `git` command in the main checkout was refused (worktree isolation), so
   the helper script in it was never written. Retry: wrote it with the Write tool, used `git archive` here.

## Checks run
- `node --test tests/fen-art.test.js tests/quagmaw-den.test.js tests/quagmaw-gear.test.js tests/dens.test.js
  tests/gaps-sync.test.js tests/budge-nest.test.js`: 47 tests, 47 pass.
- `npm run build`: built (only the existing dynamic-import warnings).
- Browser (Playwright, swiftshader): den entered, 17 monsters, no page errors other than the fonts vite refuses
  to serve from the shared node_modules symlink (403, harness only).

## Not checked
- Full `npm test`, `node server/scripts/smoke.mjs`, `npm run test:persistence` (lead runs the suite after merging).
- A real phone or GPU: only swiftshader. `InstancedMesh` with `world.mats.solid` rendered correctly here, but frame
  time on a phone is unmeasured; the two mist layers and the water shader add transparent overdraw.
- World 1 (online) play; only the solo guest hunt. The den's update is the same call in both.
- Menu pictures (bestiary/catalog, trophies) in the browser: builders are the same and the model's bounds grew
  only by the larger heads, but I did not open those screens.
- The saltmarsh glade outside the gate (`placeFenGate`): it uses the new reed clumps and lantern post, not looked at.
- Movement/attack/evade/quest/village by hand.
- Pale Boglings in `after-walk.jpg` are the game's shared hit flash (`flash > 0` in monsters.js), not their paint.
