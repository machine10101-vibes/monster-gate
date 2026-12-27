# Environment visuals, pass 5: the dens

Task: go down the environment and terrain checklist (1,153 cards) and visually improve every piece. Pass 5 is the 596 cards of
the dens. Branch `claude/gifted-ptolemy-eb2tua`. Live since 2026-12-27.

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
- **Castle Sangrave** (87 cards): every piece rebuilt with the joinery, by the part of the castle it stands in
  (`castleStone`, `castleGarden`, `castleWalls`, `castleHall`, `castleChapel`, `castleGaol`, `castleKitchen`, `castleStable`,
  `castleLibrary`, shared parts in `castleKit`; `castleProps.js` still gives all the names). Ashlar piers and arches with their
  joints, leaded lancets and a rose window, laid tables, books, armour, hedges and briars in single leaves and roses. The floor's
  drawing: a mown lawn and flagged path, woven carpets with thorns and crescents, loose straw with shadows, bone paving with
  knuckles. No piece has more triangles than before (176 kinds: 457,746 before, 298,848 now); layout, lights and colliders as they were.

- **The Drowned Grotto and what grows in the sea** (28 cards): 12 pieces in `tideProps.js` (dragon arches and spouts, serpent lamps,
  fluted columns, the fallen king and his trident, the Tide's Heart, hoards) and 15 in `seaProps.js` (corals, fans, sponges, anemones,
  kelp, crystals, stacks), with the hand tools of `tideKit.js`. The land is one eased skin (`tideLand.js`): the causeway follows a
  smooth outline that covers every cell a hunter may stand on, its kerb is laid round that edge, the wave inlaid along it has rounded
  bends, the platform's dragon is cut in tiles, and the water's foam follows the same edge. Heights, ways, colliders, lights, posts and
  where each prop stands are the same as before (0 of 13,600 heights differ). The entrance draws 1,062,719 triangles in 153 calls
  where it drew 1,347,889 in 171. The charter's ship and sea came with the passes on built things and on water.
- **The Starfall Orrery** (58 cards): every builder in `orreryProps.js` and the floors, walls and spring in `starfallOrrery.js`, with the
  shared brass, lamps, signs and gears in `orreryKit.js` and the floors' inlay in `orreryFloorKit.js`. 534,620 triangles over one set of
  pieces before, 274,956 now. Layout, colliders, lights, pivots and speeds are untouched.
- **The Darksycle Den** (14 cards): 13 pieces in `darksycleProps.js` and the land in `darksycleLand.js`: bedded rock, slate worn pale down
  the way, a nest of black glass, dusk running through the cracks with the heartbeat from the nest to the gate, the moon's cleft. 0 of
  16,512 heights differ; ways, colliders, lights, spawn and all 139 repeated pieces' places are the same. The entrance draws 522,287
  triangles in 83 calls where it drew 388,084 in 107.
- **The Budge Nest** (15 cards): 14 pieces in `nestProps.js` with the hand tools of `nestKit.js`, and the land in `nestLand.js`: slabs laid
  up the climb with turf in their joints, alpine grass over tilted beds of gneiss, limestone and slate, straw trodden round the nest and
  raked by claws. `easedLand` can now run a climbing floor halfway between its steps. The cloud sea is in billows, no longer in squares.
  0 of 8,320 heights differ; ways, colliders, lights, posts and spawn are the same. The entrance draws 869,111 triangles in 76 calls
  where it drew 993,544 in 102.
  An old fault was mended on the way: the two springs behind the nest had cut a trench 9 m deep through ground that hunters walk on
  (37 cells). They now fall from the crag's crest into pools at its foot, and a test holds that ground lies under every walkable cell.
- **Castle Hollowmere** (55 cards): 62 builders, now in six files by room (`hollowmereStone`, `Graves`, `Yards`, `Hall`, `Wings`,
  `Chapel`) with their shared parts in `hollowmereKit.js`; `hollowmereProps.js` hands on the same names. 381,358 triangles over one set
  of pieces before, 210,888 now. The floors and walls are redrawn in `hollowmere.js`: one set of flags where two lay over each other,
  veined marble, a gold-leaf sun, tiles, boards, carpets worn through as threads. Layout, colliders and lights are untouched. The entrance draws
  316,334 triangles where it drew 402,007. Its floor shader took a quarter to a half longer per frame on the software renderer: to be
  looked at on a weak graphics card.
- **Loomdeep** (49 cards): 48 builders in `loomProps.js` with their shared silk, webs and bands in `loomKit.js`; 395,050 triangles over
  one set of pieces before, 227,702 now. Root pillars, silk falls, looms, combs, skeps, idols, the nine curtains as pleated torn silk;
  its rock comes from `buildLoomShoulder`. Floors and walls redrawn in `loomdeep.js`: sagging webs, combs, tiles, rugs with woven
  borders. Layout, colliders, wards and lights untouched. The entrance draws 450,295 triangles where it drew 563,005. Seen with the curtains shut only.
- **The Frozen Throne** (6 cards): its columns, icicle fringes, throne, cold-fire braziers and hunters locked in clear ice rebuilt in
  `iceProps.js`, with a new `buildIceFall` for the three frozen falls. `iceLand.js` draws the glacier: walls in beds of blue, white and
  silted ice that break in facets, wind-worked snow, clear ice and split slate underfoot, the frozen lake with a true shore, and light
  at the bottom of the crevasses. It is built on first entry and has a cold light of its own. Heights, ways, colliders, lights, posts and
  the spawn compared with the old den: no difference in 9,600 cells.
- **Velthra's Briarheart Hollow** (5 cards): root arches, vault ribs, throne and sap pools rebuilt in `velthraProps.js`, with root
  columns, crooked wall roots and hanging fringes that are new, and the land in `velthraLand.js` (loam, moss, elm leaves, roots, sap in
  the cracks round the pools, a meadow where the light comes down). The throne always stood buried in the wall with a vault rib through
  it; it now has an alcove, drawn only: heights, ways, blocks, lights and posts are the same as before, compared cell by cell.
- **Mushrooms** (`mushrooms.js`): the small and the giant ones, in the caves, the woods and the dens, are round-capped with gills,
  skirts and warts; they were stacked cubes. `models.js` hands them on under their old names.
- **What every den shares** (`denLifeProps.js`, 6 cards): stalagmites, loose stones, candles, coral, shells and the boss's gold, and the
  bats, gulls, jellyfish and fish that move in the air and the water. Where they stand and how they move is as it was.
- **Casindora's four open caverns** (the Durnhal Deeps, the Falenstine Sewers, the Copperhold Deep Mine, the Blackrock Delve): their
  land is one eased skin to each (`cavernLand.js`), every room its own ground: dwarf flags with bronze let in, moss threaded with light,
  seams of crystal, flowstone round the lake, basalt over fire, old bones; herringbone brick and blind arches; trodden earth with the
  ore of each gallery in its walls; black slabs, iron plate and the King's runner. `cavernDen.js` dresses them where they were dressed
  before, with a light and an air to each room. New pieces: glowing caps, crystals, drains, cistern piers and pit timbers
  (`cavernProps.js`); the Delve's pillars, banners, cages, anvils, crucibles, slag, racks, trestles, gates, furnaces, panels, spillways,
  foundry stacks and the Black Throne (`delveProps.js`). The sewers' channel runs with sludge. Rock south of a floor is kept under the
  camera's line of sight. Open heights, ways, colliders, posts, wards and ore compared with the old dens: no difference; one lamp over
  a crystal set in rock hangs 0.6 m lower.
- **Blacktide Cove, the Sunless Court and the two throne halls** (29 cards, `coveShip.js`, `coveProps.js`, `coveLand.js`, `sunlessProps.js`,
  `sunlessLand.js`, `throneProps.js`, `throneKit.js`): the Sovereign Tide and her wreckage planked and gilt, the crew's goods in real
  joinery, a floor of scalloped rock, shingle and drifted sand with each camp's own litter on it, and a tide that runs up the beach
  along a smooth shore; the court in black glass and silver under the phases of the moon; both keeps' walls, columns and thrones cut
  as stone. Props, colliders, lights, guards and wards stand where they stood. In 18 views beside the old game the court draws 32 to
  58% fewer triangles, the halls 40 to 60% fewer, the cove between 15% fewer (the beach) and 56% more (its side caves).
- **The Riddle Tomb and Hellmaw** (48 cards, `tombStone.js`, `tombGoods.js`, `tombLand.js`, `hellBones.js`, `hellWork.js`, `hellLand.js`):
  painted pillars, coffins, shrines and hoards over flagstones, drifted sand and walls painted with a procession; horned iron, cells,
  pyres and the Pit's own throne in eased beds of black rock split by fire. In 16 views beside the old game the tomb draws 43 to 69%
  fewer triangles, Hellmaw between the same and 41% more. All 353 colliders stand where they stood. The mist and the halo over the tomb's
  moon pool were cut off by its water; they are laid over it now.
- **`wardedDen.js`** takes a den's own ground and walls (`land`) in place of its painted cells.
- **Still pools** (`poolSheet`): water no longer shows its light as thin scribbled lines, its rings stay whole, and it runs on under an
  eased bank instead of ending in steps.
- **Shared fix, `prism` in `plantKit.js`:** its faces were wound inward, and the materials draw front faces only, so every thorn, dry stalk,
  barnacle and glowing crystal tip cut with it showed its far inner side. Turned outward. Never released.

### Castle Falenstine

- Fifteen rooms that shared one grey floor and one grey wall now each have their own: pale flags and a red runner in the Great Hall,
  brick in the kitchens, plum and white marble with a crowned runner in the Throne Room, a sunburst in the ballroom, stained glass in
  the chapel, brass-laid plates in the treasury, the heavens in the observatory and a map to walk on in the war room.
- Walls of ashlar, brick, timber, marble, oak panelling and painted stars, with windows, buttresses, corbels and beam ends above.
- What hangs on them is new: candles, tapestries, portraits, mirrors, trophies, arms racks, pans, books, niches of gold, a star dial, a
  war map, shields and drapes. The banners moved from the open floor onto the walls.
- Stairs run up under an arch and down into a lit well. Each room has its own light, dust and halos.
- Only the hunter's storey is drawn, and the outer side the camera looks in through is left out. The rooms are built on first entry.
- The plan, the heights, the doorways, the lights, the ways out and the castle's folk are as they were.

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
| `be53a427` | passed | passed | 105 passed, 0 failed |
| `4f468149` | passed | passed | 231 passed, 0 failed |
| `53316a51` | passed | passed | 152 passed, 0 failed |
| `e685fbed`, `e1019310` | passed | passed | 159 passed, 0 failed |
| `af9fcc70` | passed | passed | 923 passed, 0 failed |
| `156f35a0` | passed | passed | 163 passed, 0 failed |
| `fdc78989` | passed | passed | 158 passed, 0 failed |
| `d0acdea6` | passed | passed | 324 passed, 0 failed |
| `5f7d7575` | passed | passed | 468 passed, 0 failed |
| `4e773b02` | passed | passed | 216 passed, 0 failed |
| `18661223` | passed | passed | 221 passed, 0 failed |
| `b671aa20` | passed | passed | 264 passed, 0 failed |
| `d4a3cad6` | passed | passed | 213 passed, 0 failed |
| `1a53c48b` | passed | passed | 226 passed, 0 failed |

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
- 2026-12-26, floors of the belfry, the basin and the throne keeps, iteration 1. Error: `tests/glow-nan-guard.test.js`, `every GLSL
  pow() base is guarded against negative values`, three lines (`bellwardenDen.js:561`, `gorgeLand.js:52`, `throneFloor.js:381`).
  Cause: none of the three could go below nought, but the test wants the guard written; it was not in the sets run for those commits.
  Retry: guarded; every test that reads the whole source is now part of each commit's set. Outcome: passes.

- 2026-12-26, the Drowned Grotto's pieces, iterations 1 to 3. A clam's mantle and the kerbs came out dark. Cause: two shells wound the
  wrong way. Sponge throats stood out of leaning pipes. Cause: the throat was set upright. The arch's scales read as a twisted rope.
  Cause: they were painted corner by corner. Outcome: turned; the throat follows the lean; the necks have their own scaled shell.
- 2026-12-26, the Drowned Grotto's floor, iteration 1. The mosaic's joints shone and its stones were dark. Cause: the edge test for the
  joints was the wrong way round. Outcome: fixed, and the same in the causeway's side.
- 2026-12-26, the Drowned Grotto, staged run 1. Error: `tests/den-looks.test.js`, 2 failed: `its stone has its markings`, `The Drowned
  Grotto has the land's own ground`. Cause: both looked for the old floor and the skin laid over it, now one eased land. Outcome: the
  first asks for the causeway, the second keeps to the two dens it still holds for, and a new test checks that stone lies under every
  cell a hunter may stand on, level with the floor the game knows, with no face folded over.
- 2026-12-26, the Darksycle Den's land, iterations 1 and 2. The rock's beds stood out in front of the moon in the cleft, the nest's glass
  was ruled with stripes, and the cracks swelled into blots. Causes: the sky hung flush with a wall that now has relief; rings drawn
  about a point far off; the usual measure of a cell's edge is not in metres where two of its points lie close. Outcome: the sky hangs
  0.6 m out inside the cleft's own throat, the glass is cut in facets, and the cracks go by the true distance.
- 2026-12-26, the Budge Nest's land, iteration 1. Error: `tests/den-looks.test.js`, 2 failed: `its stone has its markings`, and the new
  floor test, `ground under 1221, 809: undefined`. Causes: the first looked for the old skin; the second found the springs' trenches
  through the summit, a fault as old as the den. Outcome: the first asks for the eased ground, the springs stop where a hunter may stand.
- 2026-12-26, the Frozen Throne's pieces, iteration 1. Error: positions held `NaN`. Cause: `go(a, b)` called without its third
  argument. Outcome: fixed.
- 2026-12-26, the Frozen Throne's pieces, iteration 2. Error: `buildIcePillar(1) glow: 204 faces are lit from behind`. First guess (the
  glowing cracks) was wrong: turning them changed nothing. Cause: `prism` in `plantKit.js` wound all its faces inward, and
  `joinery.test.js` let every cut off that check, not only the leaves. Retry: the winding is turned and the test now holds every cut but
  leaves and blooms to it. Outcome: fixed; of 1,077 pieces built with a plain seed, only two leafy ones have faces lit from both sides.
- 2026-12-26, comparing the Frozen Throne with the old one, iteration 1. Error: the first "same" was about Darksycle's den. Cause: the
  copied script's den name was replaced on the wrong line. Retry: name put right, real ice models handed in. Outcome: no difference.
- 2026-12-26, the Briarheart Hollow, iterations 1 to 3. Roots came out as square planks, then `curve(P, n)` failed: `Cannot read
  properties of undefined (reading '0')`. Causes: few sides painted one flat colour each; two kits export a `curve` and the wrong one
  was taken. Outcome: `root` paints corner by corner with ridges and grooves; the right `curve`.
- 2026-12-26, the Briarheart Hollow's land, iteration 1. The walls looked like polished brass, the ground roots like contour lines and
  the leaves stood in a grid. Causes: roots drawn as the zero line of a noise, bark without grooves, too little scatter. Outcome: roots
  run in lanes with bark on them, the leaves lie three deep on turned grids. One light was lost in the move and found by the comparison.
- 2026-12-26, the Briarheart Hollow's land, iteration 2. Error: `SyntaxError: Unexpected identifier 'size'`. Cause: backquotes in a
  shader comment, the second time in this pass. Outcome: taken out.
- 2026-12-26, photographing the Briarheart Hollow. Error: `DEN is not defined`. Cause: another file in the shared folder was half
  written at that moment. Retry: photographed from a private copy that holds only finished files. Outcome: works.
- 2026-12-26, the caverns' land, iterations 1 to 3. A view of the Deeps cost 1.2 to 1.35 million triangles, the lake's terraces looked
  like contour lines, and rock before the camera hid half the picture. Causes: every face of the rock cut fine however far from a floor,
  and drawn as one mesh; terraces too narrow; rock rising to full height five cells south of a floor. Outcome: fine faces only within
  four cells of a floor, the land cut in squares of 36 m, wider terraces, and rock that climbs with its distance; a view now costs 0.18
  to 0.35 million, and a test holds the rock under the camera's sight.
- 2026-12-26, the caverns' pieces, iteration 1. The drains' slime could not be seen from the front and the pit caps' boards stood on
  edge. Causes: a sheet wound the wrong way; a bar's height runs along its `up`. Outcome: both turned.
- 2026-12-26, the Blackrock Delve, iteration 1. Error: `tests/blackrock-delve.test.js`, 1 failed: `its halls are cut, not grown`. Cause:
  it looked for the old name of the call that builds the throne. Outcome: it asks for the new one.
- 2026-12-26, Hellmaw, iteration 1. The drawn rock stood up to 1.5 m over the height the camera is told, so the camera could end up in
  stone. Cause: the heights of its shelves were rounded to the nearest, up as well as down. Outcome: rounded down; of 6,933 open cells
  641 now put the camera in rock, where 1,013 did in the old game.
- 2026-12-26, Castle Falenstine, iteration 1. Rooms had the wrong walls and the tall outer wall was open to black where the low walls
  between rooms met it. Causes: a room was asked for by the wrong kind of coordinate; nothing was built above those ends. Outcome: put
  right, buttresses carry on up to the roof, and a test holds every room, lamp and hanging to the plan's walls.

Proposed improvement (needs approval): a line in the art notes that eased or bent grid cells must be cut along the diagonal that
keeps both halves facing out, since this fault has now come up three times.

## Release

Live since 2026-12-27 with #966 (`ad5c427a`). The release is written up in `2026-12-26-environment-visuals-second-look.md`.
