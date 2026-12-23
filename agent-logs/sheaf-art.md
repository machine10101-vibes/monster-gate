# The Last Sheaf: art pass

Task: graphics and visual improvements of the Last Sheaf (den, Grimthresh, Strawlings, crows, thrown bale), one of
three dens done in parallel. Visual only. Branch `worktree-agent-afecfd19835de455b`.

Files changed: `src/entities/grimthreshModel.js`, `src/world/grimthreshDen.js`. New: `tests/sheaf-art.test.js`,
`agent-logs/sheaf-art/` (harnesses and the before/after pictures), this log. No shared file, no data file, no
AI file and nothing under `server/` was touched.

## What changed

### Grimthresh
- Colour is laid in flat ramps (the orc way) instead of a random speckle on every voxel, and the model is
  greedy-meshed, so shapes read as shapes.
- A slate-blue greatcoat with pleated tails, oxblood lining, lapels, toggles, patches and a charred hem, in place
  of the brown speckled one. Wicker basket hips with a plaited rim and a rope belt.
- A two-tier thatch mantle of straw hanks over the shoulders, a sack scarf, a rounded bale on his back.
- Thicker arms and legs made of bound straw bundles with twine ties, wicker bracers and knee-cops, bigger twig
  hands.
- A tall crooked hat with a rust band, mustard patch, crow feathers, a wheat spray and a nest; the brim rides up at
  the front so the carved, glowing gourd face shows from the game camera.
- A wider scythe blade with a bright edge.
- Same rig, same joints, pivots, part names and scale (1.8).

### Strawling
- Barn-red ragged coat over a stitched sack belly with a mustard patch, straw ruff at the collar, twine belt.
- A lumpy sack head cut from a finer block (voxels 0.8 the size) so the face reads: two mismatched bone buttons
  with a lit ember behind the holes and a white glint, a stitched grin, a knot nose, a slate brow patch, and a
  crooked hat with a crow feather.
- Bound straw legs with a knee patch and broom feet; red sleeves; sickles.
- Same joints, pivots, part names and scale (0.95). The head's mesh hangs on the same head joint.

### Crows and the thrown bale
- Flat tones (no speckle); the bale has rounded edges and twine. Same sizes.

### The den
- Floor: one painted sheet over the terrain (drawn in code at build, 6 pixels a stride, nothing fetched). Trodden
  earth strewn with straw down the way; each threshing floor is a round of oak boards in a stone kerb with chaff
  and grain heaps; the harvest hall is boarded inside a stone kerb with flagstones round its rim, a sun-wheel
  inlaid where Grimthresh stands and the boards scorched round the pit. The 0.2 m chaff cubes are gone.
- Light: every lantern and candle throws a warm pool on the floor (a second small picture added as glow in the
  floor's shader), lights the walls and props near it (a per-vertex / per-instance glow number) and has a soft
  halo in the air. No new real-time light: the same three torch lights, which now have 42 spots to choose from
  instead of 34.
- Walls: the grey speckled rock is now dark basalt, lined with a stone footing, upright planks sooty at the top, a
  rail and charred posts (three courses of field stone in the hall). One merged mesh for each stretch of the den.
- Props, all flat-toned and greedy-meshed: bale stacks with twine and round bales, tithe carts, grain sacks, tool
  racks, carved gourd lanterns, lantern posts, lanterns and hung tools on the granary frames and hall posts,
  thicker dead corn with broad leaves. They stand at the spots the old bales and candles stood at.
- Props are drawn instanced, batched by prop and by stretch of the den.
- Outside: the barn ruin's boards go barn red, oak, then charred (it was all black); the scarecrow was rebuilt;
  sacks by the bales and gourds at the scarecrow's foot.

## Numbers

| | before | after |
|---|---|---|
| Grimthresh | 147,480 tris, 45 meshes | 158,160 tris (+7.2%), 49 meshes |
| Strawling | 6,584 tris, 7 meshes | 8,798 tris (+33.6%), 7 meshes |
| Thrown bale | 2,944 tris | 3,532 tris (+20%) |
| Crow perched / flying | 424 / 1,196 | 424 / 1,196 |
| Den, triangles drawn | 1,154,413 | 931,367 (-19%) |
| Den, meshes | 324 | 198 (-126) |
| Den, light spots | 34 | 42 |
| Den, Points clouds | 3 | 4 (the halos) |

Den numbers are from the running game (`look.mjs`, guest hunt inside the den, 16 monsters present both times).
The den adds two canvas textures made at build (540x1080 floor, 180x360 light).

## What I looked at

- Model sheets (front, 3/4, side, back, face, walk, beside an orc warrior, gameplay distance) before and after
  three rounds; boss state sheet (walk, enraged walk, every skill's wind-up and strike) and Strawling state sheet
  after the last boss change.
- The den in the real game through fixed cameras and the game's own camera, before and after, at noon and at
  midnight (the den's light follows the hour), plus quick looks at the den built on its own (`den.mjs`) in four
  rounds, once under flat bright light to inspect the props.
- The menu pictures of both monsters as the catalog draws them (`thumbs.mjs`): both framed whole.
- Final pairs: `agent-logs/sheaf-art/before-*.jpg` and `after-*.jpg` (boss, strawling, floor-1, hall, boss-game,
  views). `*-views.jpg` is six views: game camera in the hall, hall from the side, second threshing floor, the
  barn, and the hall and first threshing floor at midnight.

## Checks

- `node agent-logs/sheaf-art/colliders.mjs`: builds the den from the committed source and from the working tree
  with a recording world and compares. Same 65 colliders inside, same 53 at the barn, same heights at 1.8 million
  sample points, same returned fields (spawn, gate, posts, nest and the rest). Run again on the final source.
- `node --test tests/grimthresh-den.test.js tests/grimthresh-gear.test.js tests/dens.test.js tests/sheaf-art.test.js tests/gaps-sync.test.js tests/budge-nest.test.js tests/pirate-cove.test.js tests/sobekar-den.test.js tests/sunless-court.test.js`: 89 pass, 0 fail.
- `npm test`: 2535 pass, 0 fail.
- `npm run build`: passes.

## Failures and retries

1. `ReferenceError: jitter is not defined` (crow feathers, old Strawling code) after removing the import. Cause:
   two callers left. Fix: rewrote both in flat tones.
2. `TypeError: Cannot read properties of undefined (reading '0')` in `instantiate` for the Strawling's head-only
   kind. Cause: its spec named a parent ('body') that kind does not have. Fix: `parent: null` for that kind.
3. Strawling at double resolution was 17,878 triangles (+172%); at 1.25 it was 12,986. Cause: resolution costs
   everywhere. Fix: body at the old resolution, head alone finer; then trimmed tatters, ruff and feet to get from
   10,342 to 8,798.
4. Strawling grin came out as a dark blob twice. Cause: stamps three voxels thick, then dark eye sockets and a
   dark nose knot joining it. Fix: painted one voxel at a time on the front of the sack, lighter sockets and nose.
5. I ran `git stash push` on the model file once by mistake (the worktree rules say not to). Restored at once with
   `git stash apply <sha>` and dropped that one tagged entry; nothing was lost and no one else's entry was touched.
6. `ReferenceError: TILE is not defined` on the first den render. Cause: I dropped the materials import while
   editing imports. Fix: restored it. The harness now prints page errors at once instead of timing out.
7. Bare dirt walls showed blue-grey stone below their top yard. Cause: the shared terrain mesher gives DIRT sides
   STONE after three segments. Fix (no shared-file change): the den's walls use BASALT, whose sides are basalt.
8. A bulk `sed` meant for one Strawling loop also changed two loops in Grimthresh (`k < 14` to `k < 13`). Caught
   in the diff a few minutes later; restored; triangle count back to 158,160.
9. The first "before" den pictures and my first "after" ones were not comparable. Cause: the den's light follows
   the world clock and the runs fell at different hours. Fix: the harness pins the hour (noon, then midnight) and
   I re-took the "before" set from the committed source at the same hours.
10. `colliders.mjs` first failed with "Failed to resolve module specifier 'three'". Cause: bare imports inside
    `page.evaluate`. Fix: moved the page code into a module file.
11. One barn picture showed sea instead of grass. Cause: shot before the land had streamed in. Fix: a wait.

## Not checked

- Not played by hand: no fight was fought. Movement, attack, evade, the gate in and out were not exercised beyond
  the harness entering the den. The collider and height comparison is the evidence that the ground is unchanged.
- Frame rate was not measured (software renderer here). The triangle and mesh counts are the only cost evidence;
  the floor's extra texture lookups and the halos' overdraw are unmeasured.
- Phones and low quality settings were not looked at.
- `node server/scripts/smoke.mjs` and `npm run test:persistence` were not run (nothing server-side changed).
- Death and stagger poses were checked for finite matrices only, not looked at.
- The attack VFX colours in the AI files were left as they were.

## Weak spots

- From the game camera in the narrow way the tops of the walls fill much of the screen as plain dark basalt.
- The barn ruin outside is better but still mostly a dark shape; it was only a small part of this pass.
- Dead corn is still lacy up close.
- The altar was not re-sculpted and I have no good picture of it.

---

# Round 2

Branch `worktree-agent-a6df2fa9a41f4d746`, started from `892d9507` (the worktree was behind it; `git merge --no-edit
892d9507` fast-forwarded). Files touched: `src/world/grimthreshDen.js`, `src/entities/grimthreshModel.js`,
`tests/sheaf-art.test.js`, this log and the harness under `agent-logs/sheaf-art/`. Nothing in `src/data`, `server/`,
the AI files, `fx.js`, `monsters.js` or the sky was edited.

## What changed

The way down and the threshing floors (weak spots 1, 2, 5)
- The den sets `game.sky.denMood` every frame it is shown: a warm lantern light (hemisphere 0.78, a low warm sun
  0.5, brown fog from 22 to 84). Noon and midnight now look almost the same inside. No light was added.
- The wall tops within eleven strides of the open floor are drawn as a barn loft seen from above instead of black
  basalt: the floor mesh gained a level deck per bay (4 by 6 strides) painted with tie beams, purlins, loft boards,
  thatch, loose hay, cobwebbed dark bays and a wall plate, plus the short steps between bays. On it: tie beams
  with king posts, hanging sheaves, loft crows, stooks, sacks, bales and gourds.
- Strings of harvest lanterns hang across the way (one about every fourteen strides) and across each threshing
  floor. They are opaque boxes in the walls' mesh; each adds a pool of painted light and a candidate torch spot.
- The way's floor is brighter, with a trodden trail, cart ruts and more straw. The granary frames have a thatch cap.
- Dead corn is rebuilt in bigger voxels as bound shocks and tight stands: 1,918 to 2,336 triangles a clump where
  it was 3,932 to 4,992, and it reads as full bundles, not lace.

The harvest hall (weak spot 4)
- The altar is re-sculpted and stands in front of the far wall (it was mostly buried in it): a wicker sun-wheel
  thirteen metres across before a lit copper sunburst, ringed with sheaves, a tithe banner either side, corn
  dollies, a dais, an oak board under a red cloth, a carved lit gourd, gourds, loaves, apples, cobs, sheaves,
  twelve candles and two candle-trees. 23,866 triangles where the old one was 31,606.
- A loft gallery runs round the far half of the hall wall: boards on joists and braces, a rail, a lantern under
  every joist, tithe banners and drying sheaves. All merged into the walls' mesh.
- The effigy pit and the feet of the four posts are no longer hidden. They were closed cells, so the terrain drew
  a twelve metre basalt pillar on each (one stood right in front of the altar). They are now drawn at floor level.
  ONLY THE DRAWING CHANGED: `H`, `heightAt`, `walkable` and every collider are as before (see `colliders.mjs`).
- The posts show sound oak between the burns.

The tithe barn outside (weak spot 3)
- Rebuilt as a standing barn 12.5 m to the ridge (the old ruin was 7.5 m): stone footing, oak frame, barn-red
  boards, a sagging thatch with holes down to the rafters, the far right corner burned to ribs, a lit loft window
  under a hoist beam, a lantern either side of the door, crows on the ridge. Same footprint, same colliders.
- A tithe cart tipped on its tail lies in the burned bay, inside the walls where nobody can walk.
- Sixteen patches of stubble with cut sheaves and small shocks run in rows either side of the lane. They have no
  colliders (they are shin to knee high) and keep off the gate's clear ground.
- The scarecrow wears a red patched coat, a mustard scarf and a pale stitched sack head.

Grimthresh (weak spot 6)
- The hat is pushed back (0.2 rad baked into the brim) and its front brim is shorter and turned up; the face is
  carved turned up 0.28 rad. From the game camera the face is now in view; before, the brim covered it.
- Eyes a little larger with white-hot centres and scorched rims; the brim's underside, the scarf and the straw
  nearest the face are painted fire-lit.
- From above: a wheat wreath with rose hips round the crown, three stitched patches on the brim, red tithe
  ribbons on the shoulders, a red tithe cloth with a sun-wheel over the bale on his back.

Strawlings and crows (weak spot 7)
- Strawling: hat pushed back with its front turned up, a red band, a stitched pale hem and a mustard patch; a
  dim red glowing rim round each button eye.
- Crows: a blue sheen down crown and back, a pale wing bar, a bone beak. Colours only; the same triangles.

## Numbers (before is 892d9507)

| | before | after | allowed |
|---|---|---|---|
| Grimthresh triangles / meshes | 158,160 / 49 | 159,834 / 49 | about 181,900 / 52 |
| Strawling triangles / meshes | 8,798 / 7 | 8,856 / 7 | about 10,100 / 10 |
| Thrown bale | 3,532 | 3,532 | about 4,060 |
| Crow perched / flying | 424 / 1,196 | 424 / 1,196 | about 487 / 1,375 |
| Den triangles drawn (in game) | 931,367 | 752,057 | about 1,117,600 |
| Den meshes | 198 | 202 | 213 |
| Den Points objects | 4 | 4 | no more than round 1 |
| Real-time lights added | | 0 | 0 |
| Candidate light spots | 42 | 46 | (the same three torch lights choose) |

Outside the den (not in the den's count): barn 16,294 to 32,080 triangles, scarecrow 2,760 to 3,062, new cart
3,942, new stubble 700 to 1,056 a patch, sixteen patches.

Tests: `tests/sheaf-art.test.js` budgets are now 165,000 / 52 for Grimthresh, 9,200 / 8 for a Strawling, 3,700 for
the bale, 450 and 1,260 for the crows; a new test covers the loft painting and the deck.

## What I looked at

Real game (guest hunt, `look.mjs`), hour pinned: outside at 17:30, noon and midnight; inside at noon and midnight.
Views: the barn from near, far, left, behind and from the game camera; the entry, the way at four places from the
game camera, a threshing floor, the hall, the backdrop, the altar, the gallery, the boss from the camera pulled back.
Model sheets (`models.mjs`): boss and Strawling from four sides and close; both from the game camera's angle (53
degrees, and 40 pulled back); crows perched and flying from that angle; every windup and strike; enraged idle,
walk, every enraged windup and strike; recover; death at 0.7 s, 1.5 s and 2.6 s; Strawling death at 0.25 s and
0.6 s; both menu pictures (`thumbs.mjs`, the catalog's own framing). Neither model has a stagger state; "recover"
is the nearest and is on the sheet.

Pairs kept: `r2-before-way.jpg` / `r2-after-way.jpg`, `-hall`, `-barn`, `-models-above`, `-models`.

## Failures and retries

1. Worktree was at an older commit with no `agent-logs/sheaf-art/`. Fix: merged `892d9507` as the brief says.
2. Loft texture came out as huge blocks. Cause: the UV inset was in cells, not texture units. Fix: `0.03 / cw`.
3. Step sides between bays faced inward. Cause: winding worked out wrong by hand. Fix: reversed before first render.
4. Loft was a jumble of stepped stripes. Cause: one deck height per cell. Fix: one height per 4 by 6 bay.
5. Lantern boxes rendered pinkish white three times. Cause: glow 2.2, then 1.1, then 0.62 on pale colours under
   the game's tone mapping. Fix: deeper orange, glow 0.42, every face one colour.
6. First corn rebuild was heavier than the old corn (3.2k to 5.3k). Cause: 0.12 m voxels. Fix: 0.2 m voxels.
7. `proptris.mjs` (a scratch counter) failed with "Cannot find package 'three'". Cause: its patched copy of the
   den file was written outside the worktree. Fix: wrote the copy inside it and deleted it after each run.
8. Lantern strings between the hall's four posts crossed Grimthresh and the telegraph view. Removed.
9. `boss-game` showed no boss. Cause: at the default reach he is out of frame. Fix: added `boss-zoom`.
10. New views (far barn, gallery, boss-zoom) had no "before". Fix: wrote the committed den file over the working
    one from `git show`, shot those views, copied the working file back. No stash was used.
11. First outside picture of a run showed sea for ground. Cause: shot before the fields were drawn (same as round
    1, item 11). Fix: a warm-up shot that is thrown away.
12. The cart could not be seen in the burned bay. Cause: dark wood behind a wall stub and hay heaps. Fix: lower
    stub, no heap under it, lighter wood and red side boards.
13. Strawling eye rims read as orange goggles; the wreath read as popcorn; scorched rims swallowed the grin's
    glow. Fix: dimmer narrower rims; thinner ears in one tone each; scorch round the eyes only.
14. Death frames on the stage sheet sat off-centre. Cause: `dead()` places the body in world space. Fix: the stage
    re-centres it. Harness only.

## Not checked

- Not played by hand: no fight was fought, nothing was walked. `colliders.mjs` is the evidence the ground is the
  same (colliders, heights at a quarter stride, walkable cells, returned fields: "nothing gameplay reads has
  changed").
- Frame rate not measured (software renderer). The counts above are the only cost evidence. The floor mesh went
  from one quad to 17,646 triangles for the loft deck; its texture is the same size.
- Phones and low quality settings not looked at.
- `node server/scripts/smoke.mjs` and `npm run test:persistence` not run (nothing server-side changed).
- The hall with other hunters, and the attack VFX against the new backdrop, were not looked at in motion. Still
  frames only.
- The barn was not looked at from Hollin Farm or Marrow Farm, only from within about 35 m.

## Weak spots left

- Lantern boxes on the strings still read pale peach, not deep orange.
- The carved eyes are in view from the game camera but small at fighting distance; the whole face reads as a lit
  gourd more than as a grin.
- The cart can only be seen from the east or from behind the barn, or from above; from the lane the front wall
  hides it.
- Stubble and shocks can be walked through.
- The hall's ceiling is still plain dark above the gallery.
- The entry hall's side walls are still mostly dark basalt.
