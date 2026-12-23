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

---

# Round 2 (2026-12-23)

Start: `892d9507` merged into the worktree branch (the branch stood at `bc6cbeaf`, which did not have round 1).
Briefs: `denbrief/brief.md` and `denbrief/round2.md`. Files touched: `src/world/quagmawDen.js`,
`src/entities/quagmawModel.js`, `tests/fen-art.test.js`, this log, `agent-logs/fen-art/` (harness and pictures).
`quagmawAI.js`, `boglingAI.js`, `src/data`, `server/` and `sky.js` are untouched.

## What changed

**The cavern's water (weak spot 1).** New fragment shader on the same single sheet: lighter open water with broad
pale pools of light drifting over it, duckweed rafts and drifts, rings at the banks, gas-bubble rings, lantern
streaks, slow glints on the world clock, and a lair glow round the nest that turns to fire with her rage. The water
is clearer over twelve pale sunken things (three punts' ribs, four skeletons, five root stumps) laid round the mire,
ankle-high at most and with no colliders. Hall lilies are in rafts now (flat pads between the modelled ones).
Baked lantern light on the water 0.13 -> 0.2. The cavern's light lifts as the hunter comes in (hemisphere
0.8 -> 1.12, sun 0.42 -> 0.68, haze 22/84 -> 30/96), blended over 12 m at the mouth through the same `denMood` hook.

**The banks (weak spot 2).** Closed cells are no longer mossed stone with grey stone sides and earth caps: they are
one mud (the sand tile, tinted dark, the only tile the shared mesher keeps the same all the way down a wall). Over
them, merged into one mesh per 36 m band (`quagmaw-banks`, 5 meshes, about 190k triangles): moss cushions and peat
hummocks on every top within 8 cells of the open floor, sedge tufts, roots lying on the tops, dead snags, and on
every face a moss lip with hanging strands, mid-wall moss, bog-oak roots coming out of the bank into the water, and
bracket fungi (some foxfire). The four great pillars are now drawn as the round-1 root column on a low peat mound
with knotted roots and a mossed crown (the model used to be buried in a 15 m terrain column).

**The landing (weak spot 3).** One calm olive peat tone instead of the green speckle; the boardwalk runs on over it
to the gate; the brown patch is a peat cutting: rows of turves laid out to dry, four beehive turf stacks on the
bank beside it with a turf-spade, and a small wisp shrine in the west bank.

**Light (weak spot 4).** No new lights and no new see-through layers (3 transparent materials before and after).
The particles' one Points mesh goes 300 -> 372: 20 more wisps over the mire, 52 fireflies at the reed edges. One
more baked light spot at the shrine and one at the lair (64 -> 66; baked into tints, not real-time).

**Quagmaw (weak spot 5).** Pale wet rim along the back of all three necks, the spine, shoulders, haunches and
tail; a brighter lateral line; five lily pads and a weed mat on her back; pale throat pouches on the gator and the
eel; larger, raised eyes with a bone ring on the gator and a crown of photophores on the eel. 133,200 -> 134,296
triangles, 46 meshes both. No named part, pivot, vent or mouth point moved (pinned by the existing test).

**Boglings (weak spot 6).** Wider back stripe with a dark edge and a row of cream blotches each side. Paint only:
8,276 triangles, 15 meshes, unchanged.

**The glade (weak spot 7).** Looked at for the first time. It was the gate, reeds and lantern posts on plain grass,
with the mire pools hidden behind the gate. Added two small black seeps with lilies either side of the path in
front (outside the gate's lane) and seven foxfire clusters among the reeds' feet. No colliders added.

**Weak spot 8.** `grep -rn "quagmaw-vault-root" src tests server` finds nothing. Now also a test.

## Numbers (same harness, same machine, noon pinned)

| | 892d9507 | round 2 | |
|---|---|---|---|
| den triangles | 1,201,941 | 1,409,509 | +17.3% (budget about +20%) |
| den meshes | 212 | 222 | +10 (budget +15) |
| den baked light spots | 64 | 66 | real-time lights added: 0 |
| Quagmaw | 133,200 / 46 meshes | 134,296 / 46 | +0.8%, +0 |
| Bogling | 8,276 / 15 | 8,276 / 15 | 0 |

Frame (draw calls / triangles, renderer.info, 1280x720, swiftshader):

| view | before | after |
|---|---|---|
| arrive | 134 / 491,142 | 141 / 587,366 |
| land | 146 / 510,284 | 153 / 605,668 |
| entry | 421 / 1,053,769 | 428 / 1,228,077 |
| approach | 256 / 1,045,984 | 264 / 1,251,890 |
| game-hollow | 347 / 872,376 | 356 / 1,026,956 |
| game-mouth | 313 / 1,080,800 | 312 / 1,204,760 |
| game-bank | 251 / 946,412 | 254 / 1,058,248 |
| arena | 223 / 1,092,160 | 229 / 1,228,636 |
| boss-game | 231 / 932,564 | 231 / 1,017,428 |
| game-mire | 237 / 1,059,692 | 244 / 1,159,534 |

(Monsters wander between runs, so a view with Quagmaw in it one time and not the next moves by her 134k.)

The floor the game is told about is identical: the harness now sums `den.heightAt` and `den.walkable` over all
16,200 cells and counts the world's colliders. Before and after: height sum 118065564, hash 1652979639, walkable
4752, colliders 46784.

## What I looked at
Den, five passes (a1, a2, a3, a4/a5, f/g), each as game-camera and fixed views: glade, arrive, land, entry,
approach, game-hollow, game-mouth, game-bank, banks, arena, boss-game, game-mire. Models, two passes (m1, m2):
turnarounds, every state, and new sheets from the game camera's angle on a floor the colour of the round-1 water
(Quagmaw: front, front-left, side, behind, walk, each of the six windups, enraged, dead at 0.8/1.6/2.6 s; Bogling:
idle, behind, walk, each windup, dead), and the menu picture (the catalog's own `buildSubject` and stage at 512 px,
four turns each).

Pictures kept (`agent-logs/fen-art/`): `r2-before-*` / `r2-after-*` for `boss-game`, `arena`, `arrive`,
`game-mouth`, `quagmaw-game`. The before pictures in the folder were re-shot at the end from an untouched copy of
`892d9507` with the final harness (so the camera, the hour and the stage floor match the after pictures); the first
before pictures, taken before any edit, are what the work was judged against while it was going on.

## Failures and retries
1. Worktree did not contain round 1 (`agent-logs/fen-art/` missing). Cause: branch cut from `bc6cbeaf`. Retry:
   `git merge --no-edit 892d9507` as round2.md says.
2. `beam()` (the oriented box the roots are made of) drew inside out. Cause: I built the frame with the up vector
   pointing down and wound the faces clockwise. Retry: side = (-dz, 0, dx), up = side x dir, faces checked by hand.
3. First den pass (a1): moss was flat bright green boxes on "table legs", turves read grey, the cavern rim read as
   blue slate, 13 m roots stood as black poles in front of the camera, and the den had 231 meshes (+19, over
   budget). Causes: my vertex colours come out about twice as light as the same hex on tinted terrain; strands
   were as thick as the cushions; the roots ran the full height of tall faces; lilies were spread across every
   band's bucket. Retry: darker palette, tapered mounds, thin strands, roots emerge 2-4 m up tall faces, lilies in
   two batches (222 meshes).
4. Second pass (a2): 1,450,979 triangles (+20.7%, over budget) and the walls still grey stone below the top three
   metres. Cause: the shared mesher (`terrain.js`) swaps earth for stone below the third metre of any wall and
   only tints side faces by 55%. Retry: mud is the sand tile (keeps its own face and full tint); fewer strands,
   clumps and tufts (1,409,509).
5. Lamp light on the bank dressing was added, which greyed it. Retry: it multiplies now.
6. Turves read first as black holes (a3), then as cream tiles (a4). Cause: `toneAt` dims by 0.3 on open cells and
   I had not allowed for it either time. Retry: mid browns (a5).
7. **The pillars' height, caught late.** Drawing the pillars as a root on a low mound meant `heightAt` said 2.5-3 m
   where it used to say 15 m, and the game stops a shot in flight on `heightAt` (`main.js`, projectile loop): the
   pillars would have stopped being cover. Cause: I treated closed cells' heights as visual only. Retry: the den
   keeps the column's height for those cells in `pillarH` and `heightAt` returns it; the mound is only what is
   drawn. Same mistake, smaller, on the landing: I had set the board cells to the deck height (up to 6 cm off the
   old floor). Retry: floor formula restored, boards laid 4 cm higher instead. The floor checksum above was added
   to prove both.
8. `models.mjs` passed `!!o.dim` to the stage, so the water-coloured floor was never used on the first game-camera
   sheets. Retry: pass `o.dim`; sheets re-shot (the before sheet from the base copy too).
9. Harness: `glade-game` (follow camera in the glade) shows the gate on blue with no ground, on the base commit as
   well as here, and `glade` shows no ground when it is the first picture taken. Cause not established (the
   overworld ground is not in the picture yet when the shot is taken straight after loading; the same view taken
   later in a run has it). Not retried further; the glade was judged from the fixed `glade` view with ground.
10. The harness's hour pin: I could not confirm that `?hour=12` alone holds the hour in this harness (the game
    sets the sky from the world clock each frame), so `look.mjs` now pins noon itself (`sky.setHour(12)` each
    frame). The first before pictures were taken without that.

## Checks run (on the final code)
- `npm test`: 2543 tests, 2543 pass, 0 fail (430 s).
- `npm run build`: built (only the existing INEFFECTIVE_DYNAMIC_IMPORT warnings).
- `node --test tests/fen-art.test.js`: 4 pass (budgets re-pinned: Bogling <= 8,700, Quagmaw <= 138,000; a new
  round-2 test pins the pillar heights, the landing floor, the merged bank mesh, no light classes, the gate line,
  the update signature, the gone `quagmaw-vault-root` and guarded `pow()`).
- Browser (Playwright, swiftshader), base copy and this branch: den numbers and the floor checksum above.

## Not checked
- A real GPU or phone: swiftshader only. Frame time is not measured; triangles and draw calls are (above).
- Online (World 1) play and other hunters' view; solo guest hunt only.
- `node server/scripts/smoke.mjs` and `npm run test:persistence`: not run (no server, save or data change).
- Movement, attack, evade, quest progress and village by hand: not played. The den was entered, the hunter was
  moved by the harness, 17 monsters spawned and fought the parked hunter.
- Quagmaw's windups, rage and death were looked at on the model stage from the game camera's angle, not during a
  real fight in the den (one den picture, `game-mire`, has her mid-fight).
- The trophy/menu screens themselves were not opened in the browser; the menu picture was rendered with the
  catalog's own builder and lights.
- A shot fired at a pillar now stops at the edge of the old column (as before), which is up to about 1.5 m short
  of the root that is drawn there (my estimate from the layout). Not looked at in play.
