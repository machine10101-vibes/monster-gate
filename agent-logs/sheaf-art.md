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
