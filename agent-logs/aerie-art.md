# The Thunderhold Aerie — art pass (2026-12-23)

Visual only. No change to combat, stats, skills, hit shapes, AI timing, drops, the server, `src/data`, the walkable
floor, colliders, spawn points, gates or model scales. Files: `src/entities/skyrendModel.js`,
`src/world/skyrendDen.js`, `tests/aerie-art.test.js`, harness and pictures in `agent-logs/aerie-art/`.

## What changed
**Skyrend, the Tempest Gryphon** (same rig, pivots, parts, scale 2)
- Wings: every flight feather is banded at the same places (barred slate, one broad white bar, a black end with a
  pale fringe), so folded or spread the bands join into clean arcs instead of the old blue-grey checker. Two stepped
  rows of pale-fringed coverts lie over the feather roots under a dark leading edge. The random glow specks on the
  primaries are now threads of lightning along alternate shafts and along the leading edge of the wing.
- Body: contour feathers in overlapping rows (shadowed root, pale tip edge); the breast, lower neck and trousers are
  white barred with slate chevrons instead of random blotches; black-tipped feathers where plumage meets fur.
- Head: larger skull, dark slate crown, a heavy scowling brow, a lit eye with a slit pupil, falcon eye-stripe and
  moustache, swept ear tufts, a deeper beak with bare yellow skin at its root, nostrils and a black hooked tip.
- Storm: taller copper crest, copper quills down the nape and along the spine, a fuller two-tier storm-cloud mane,
  a heavier sparking tail tuft.
- Lion half: tabby storm stripes on the fur, dark socks, hock tufts, black horn claws; the eagle's toes are
  knuckled and end in long black hooked claws.

**Stormfledgling** (same rig, pivots, parts, scale 1.4)
- A slate-blue back and crown over a pale body, a barred bib, a dark mask through lit eyes with pupils, scowling
  brows, ear tufts, a yellow-rooted beak with a small black hook, banded wing feathers under a row of coverts,
  a tidy double row of copper-sheathed pin feathers, black claws, a bigger cloud tuft on the tail.

**The den**
- Chalk at last reads as chalk: the floor and cliffs use the smooth sand tile tinted to cream (the stone tile only
  took 55% of a tint on its sides, which is why the walls stayed dark grey). The flat green, gravel and dark-stone
  tile patches are gone; turf is a soft green-grey stain toward the arena's rim, and worn ground is paler.
- Strata: a mesh of thin grey bedding seams and courses of dark flint nodules on every cliff face (3 meshes), the
  beds dipping gently so courses run on from face to face. The voxel chalk of arches, spires and cairn got the same
  beds and flint.
- Height and storm: the arena's cliff wall has fallen away east and west (a broken lip of chalk, then a long drop),
  so the storm sky shows at eye level. The sky dome now reaches below the horizon with a pale band of far weather
  and a sea of cloud sinking into the dark. Rain 420 -> 520 drops. Two lights added to the existing torch-light
  list at the gaps (no new real-time lights).
- The great nest is rebuilt: a woven wall of thick branches in eight coils, low toward the arena and high behind,
  bristling with broken ends, torn-up trees with roots in the air, a bed of down strewn with moulted feathers,
  two storm-blue eggs and a hatched shell, ribcages, shields, taller banners and two copper rods.
- Lightning: soot-star strike marks with glowing fulgurite veins on the arena floor and in the roosts (instead of
  dark tile patches); the spires have burnt crowns and a copper strap winding down to earth; scorch streaks keep a
  glowing core. Roost nests hold clutches of eggs and shed feathers; great feathers lie about the arena and roosts.
- Small scatter props (bones, rocks, tufts, strike marks, feathers) are now instanced.

## Cost (measured in the browser by agent-logs/aerie-art/models.mjs and look.mjs)
| | before | after | change |
|---|---|---|---|
| Skyrend | 125,316 tris, 32 meshes | 135,852 tris, 33 meshes | +8.4%, +1 |
| Stormfledgling | 11,848 tris, 15 meshes | 12,744 tris, 15 meshes | +7.6%, 0 |
| Den group (terrain, props, sky; no monsters) | 641,339 tris, 235 meshes | 692,739 tris, 185 meshes | +8.0%, -50 |
Torch-light list 27 -> 29 entries (the game still lights the nearest three). No textures, no dependencies.

## What I looked at
Contact sheets of both models beside an Orc Warrior on a plain stage (3/4, side, back, front, head, fore and hind
quarters, gameplay distance), the fledgling through hop, peckwind, gust, sparkwind, and Skyrend through walk,
enraged, dying, dead and the windup, early, middle and end of all six skills (rake, pounce, gale, storm, clap,
tempest): no part detached or missing in any. In the den (guest hunt, `?debug=1&photo=1`, fixed cameras): entry,
first gallery, two roosts, minion close, arena, arena from high, boss close, boss at gameplay distance, nest,
spire, the east edge and the west gap. Three rounds of looking for the models, four for the den.
Kept pairs: `agent-logs/aerie-art/{before,after}-{model-boss,model-fledge,arena-high,nest,roost,boss}.jpg`, plus
`after-edge.jpg` (the fallen cliff; there was no such view before).

## Failures and retries
- Models r1: the beak's hook was a heavy black ball; the lightning "veins" I threaded on the breast and behind the
  eye read as noise. Cause: hook too thick and dark from its root; one-voxel glow dots on a barred surface. Fix:
  slimmer hook, gold fading to horn; veins removed. Sparks that floated above mane and quill tips now sit on them.
- Fledgling r2: beak tip a big dark block, pin-feather sheaths merged into one orange slab, mask too wide. Fix:
  small hook, thinner and wider-spaced quills with shorter sheaths, narrower mask.
- Den r1: strata visible on half the faces only. Cause: wrong winding for faces looking +x and -z (back-face
  culled). Fix: flip those quads.
- Den r2: strata still mostly hidden. Cause: the terrain's own walls stand 0.04 outside the cell; my bands were at
  0.035. Fix: 0.075.
- Den r1/r2: walls stayed dark however high the tint. Cause: terrain.js gives stone sides only 55% of the tint.
  Fix: the sand tile, which takes the full tint, tinted from yellow to cream.
- Den r1: strike marks too black with strong blue dots (read as spiders), feathers too big, nest wall near black.
  Fix: greyer soot, fewer and dimmer veins, smaller and fewer feathers, lighter wood.
- Harness: the first den run was photographed red (the hunter was being pecked) and the second timed out at 110 s
  (a den run takes about 3 minutes here, not 1). Fix: monsters pinned to their posts and `player.hurt` stubbed on
  entering; longer timeout. The `entry` view is still tinted red before and after (some screen effect I did not
  trace), so I did not keep that pair.
- Harness: both scripts wrote `<tag>-boss.jpg`, so the den shot overwrote the model sheet. Fix: model sheets are
  named `<tag>-model-*`; the "before" model sheet was re-rendered from HEAD's model file.

## Checks
- `node --test tests/aerie-art.test.js tests/skyrend-den.test.js tests/skyrend-gear.test.js tests/dens.test.js
  tests/monster-trophies.test.js tests/monster-armor.test.js`: 36 tests, 36 pass, 0 fail.
- `npm run build`: built OK.

## Not checked
- The full `npm test`, `node server/scripts/smoke.mjs` and the persistence tests (left to the lead after the merge).
- A real phone, or any GPU other than SwiftShader; frame rate was not measured, only triangles and meshes.
- The bestiary/catalog and trophy pictures of the two monsters were not rendered. Their bounds grew only by the ear
  tufts and a slightly larger tail tuft, so framing should hold, but it is unseen.
- Walking the den by hand: movement, attack, evade and the fight itself were not played. The walkable mask and
  colliders are untouched (the test pins the open-cell count), but wall heights changed at the two gaps: `heightAt`
  on those non-walkable cells is now low or far below the floor. If anything (camera, a knocked-back body, a
  projectile) reads terrain height outside the walkable floor there, it should be looked at.
- Footstep or other sounds keyed to the ground tile, if any exist (I found none): the floor tile is now SAND.
- The gate on Highreach Downs was not re-photographed; only its chalk cairn changes (new beds and flint).
- World 1 with two clients side by side. Everything placed is from fixed hashes or the world clock; no Math.random.

---

# Round 2 (2026-12-23)

Task: the lead's seven weak spots in the round-1 pictures (flat wallpaper cliffs, plain floor, flat grey mood, square
stacks at the fallen edges, one red picture, the models from the game camera, the gate cairn outside). Visual only.
Files: `src/world/skyrendDen.js`, `src/entities/skyrendModel.js`, `tests/aerie-art.test.js`, the two harnesses in
`agent-logs/aerie-art/`, this log. No AI file, no `src/data`, no `server/`, no shared file was touched.

## What changed
Den (`src/world/skyrendDen.js`)
- Cliffs: the thin flint dashes are gone. Every wall face in sight of open ground is clad in a skin cut into relief
  by the chalk's beds: soft beds in four tones lie back, hard bands stand out as ledges with a lit top, some columns
  swell out as buttresses, scree banks the foot, a sod of turf hangs over the brow, and the beds dip gently so the
  courses run on round corners. One 256x512 painted chalk picture (beds, seams, flint nodules with rust, joints,
  rain streaks, pits) repeats along it. Outward corners are mitred so no terrain shows through.
- Cliff form: benches a fledgling can perch on along the galleries, the arena's first step broken into shelves of
  three heights, 16 niches cut low into the wall. Only non-walkable cells changed height, and none is higher than
  it was. The open-cell mask, colliders, spawn, gates and posts are untouched (the test still pins 4,540 cells).
- Roosts: up to 24 ledges carry a small nest with an egg, with white streaks painted down the rock under them and
  droppings on the floor below. 67 tufts of grass and thrift on the brows; 39 fallen chalk blocks at wall feet
  (small, hard against the wall, no colliders).
- Floor and cliff tops: one painted 720x1440 picture laid a finger (0.02) over the terrain as an opaque overlay.
  Floor: worn chalk slabs with joints, some shattered; the worn path up the galleries; damp and lichen by the walls;
  scree; rain puddles (the arena's four pools, whose props are gone, and smaller ones all the way up) whose water
  moves, rings with rain and catches the lightning; shed feathers, old bones and rib cages, soot stars under and beside the strike props, talon rakes; and
  in the arena a scoured ring where Skyrend fights, a trampled band round it and a berm of litter beyond, turf
  outside that. Tops: wind-combed turf with thrift, bare chalk at the edges, slump cracks, painted nests, burns,
  bones and feathers.
- Mood: the aerie sets `game.sky.denMood` (cold blue-grey storm light, pale key, weather-coloured fog) so it looks
  the same at every hour. Far lightning on World 1's clock (`worldSeconds()`, 3.7 s slots, 74% of them, a stuttering
  flash from a seeded side): it glows inside the cloud band of the sky dome and the cloud sea and washes over rock
  more than 1.2 m above the floor, never the floor itself. Peak wash 0.5 (far) or 0.8 (a strike on the spires) of the
  rock's own colour, blue-white. The sky dome is a full sphere now and runs on the shared clock (it used `+= dt`).
- The fallen edges: the 14 m square terrain columns that swallowed the sculpted spires are gone (the spires stand
  whole on low footings; their collider circles are unchanged), the wall stumps step down to the gap, and beyond
  each gap stand two sculpted chalk stacks and a sea arch with turf caps, over an opaque rolling cloud sea 12.5 m
  under the floor (the drop was a dark void 46 m down).
- Warm accents: 16 old hunters' braziers in the niches (emissive coals and flame, embers rising, and an entry each
  in the den's torch-light list, 29 -> 45 entries; the game still lights the nearest three: no new lights).
- Weather: 22 loose feathers tumbling across the arena and the roosts on the shared clock; rain slanted harder.
- The two pictures are painted in slices while the browser is idle after the world loads (`requestIdleCallback`);
  whatever is left is finished on the first frame inside. Painting everything at once took 0.86-1.0 s in headless
  Chromium here, which is why it is not done in one go at world build.
Gate on Highreach Downs
- The cairn is rebuilt from dry-laid chalk blocks (own size, set and tone each; flint seams, moss on the weather
  side, lichen), with feathers and a bone on cords from the copper rod, a lit hunters' lantern, a bowl of offerings
  and crossed bones at its foot, three tumbled blocks and five thrift tufts beside it. Same place, same collider.
- The three "scorched turf" discs read as green mould from the game camera. They are now seven-rayed stars of burnt
  ground: glassy black, cracked charcoal, an ash ring, singed straw at the ragged edge, cinders and a few glass beads.
Models (`src/entities/skyrendModel.js`)
- Skyrend from above: two pale chevrons on the mantle; a white band then black tips where feather gives way to fur;
  a dark line down the lion's spine with broad swept bars across the loins and haunches (the old top was speckle);
  a ringed tail; a white wing bar along the greater coverts. Talons longer, arched and drawn to a needle, on all
  four feet.
- Storm-charged feather tips: the dark ends of the nine primaries are a new rig part `w3t` on each hand (parent
  `w3`, same pivot) wearing the crest's material, so they light with the crest in every windup and stay lit while it
  rages, with no change to the AI. The wing's lightning thread stops short of them.
- Stormfledgling: a pale chevron and dark spine line on the back, barred haunches, a ringed tail, sharper claws.
- No part, pivot, scale or field the AI reads was renamed or moved; `parts` has the same keys.

## Cost (same harnesses; "before" is 892d9507)
| | before | after | change | limit |
|---|---|---|---|---|
| Skyrend | 135,852 tris, 33 meshes | 136,980 tris, 35 meshes | +0.8%, +2 | +15%, +3 |
| Stormfledgling | 12,744 tris, 15 meshes | 12,784 tris, 15 meshes | +0.3%, 0 | +15%, +3 |
| Den group (no monsters) | 692,739 tris, 185 meshes | 808,289 tris, 190 meshes | +16.7%, +5 | +20%, +15 |
Den by part, after: terrain 287,142 (was 313,136) in 120 meshes; cliff skin about 51,000 in 3 (old strata 18,554 in
3); painted ground 21,982 in 3; instanced scatter about 190,000 in 18 (was 103,844 in 10); cloud sea 2; wind feathers
1,672 in 1. Two textures made in code (256x512 and 720x1440 RGBA with mipmaps, about 6 MB of GPU memory together).
See-through layers: none added (the skin, the ground, the cloud sea and the stacks are opaque); the four translucent
rain-pool props were removed. No network textures, no dependencies, no real-time lights, no `pow()` in the den's
shaders, no `Math.random`.
Outside the den group (not in the table): the cairn, three scorch stars, three chalk blocks and five tufts at the
gate on Highreach Downs; not measured separately.

## What I looked at (hour pinned to noon for every before/after)
- Den, the game's own follow camera (hunter looking north): entry, first gallery, both roosts, arena mouth, mid
  arena, west and east edges, nest. Fixed cameras: the round-1 set plus `wall`, `tops`, `stacks`, `stacks-east`,
  `sea`. Seven rounds of looking at the den.
- A telegraph ring and band (`fx.telegraph`, Skyrend's blue 0x6ab8ff) on the fight floor before and after: both
  read clearly on the new floor (`game-tele` in the harness).
- The cliffs with the flash forced to 0.5 and to 0.8 (`flash-far`, `flash-near`): upper rock goes pale blue, the
  floor does not change, nothing whites out.
- The same two views with the clock pinned to hour 0: identical light (fog 3a4458), so the mood holds at night.
- The loose feathers move (instance 0 went 3.7 m in 0.7 s).
- Gate: `gate`, `gate-cairn`, `gate-game` before and after (two rounds on the cairn).
- Models: the round-1 sheets again plus a new `above` sheet (the follow camera's 53 degrees down: facing, from
  behind, side on, walking away, storm windup, enraged, staggering, dead; fledglings beside an orc, from behind,
  sparkwind, dead) and a `menu` sheet (the catalog's own `renderThumbNow` at 256 px for both). All six skills'
  windup/early/mid/end, walk, enraged, dying, dead: nothing detached; tips light in storm, clap and tempest windups.
  Menu pictures frame exactly as before.
- Kept pairs (`agent-logs/aerie-art/r2-{before,after}-*.jpg`): `game-entry`, `wall`, `west`, `gate-cairn`,
  `model-above`.

## The red picture
It was the `entry` view, not `west` (the composition in the lead's sheet is the entry arch). Cause: the harness, plus
a den fault that 892d9507 has since fixed. Round 1's `entry` camera stood at z 177.5, behind the den's exit rune
gate at z 176.8, so it looked through the gate's red portal. Those pictures were taken at a4a1b429, before 892d9507
taught the den to hide that gate from a camera behind it. Reproduced: with the gate forced visible, the old camera
gives the same red wash and pale squares (`entry-red` in the harness); without forcing, the gate is hidden and the
picture is clean. Not the hour, not enrage. Nothing left to fix in the den; the harness camera now stands at z 175.6.

## Failures and retries
- Worktree was at bc6cbeaf, not on 892d9507. Fix: `git merge --no-edit 892d9507`, then link `node_modules`.
- Harness: `ReferenceError: Cannot access 'GATE_VIEWS' before initialization`. Cause: used above its `const`. Moved.
- Harness: `?hour=12` did not pin the light (hour read 16.99). Cause: `main.js` sets the hour from World 1's clock
  every frame. Fix: the harness replaces `sky.setHour` after setting 12. My first shots (hour 17) were discarded.
- Harness: `gate-cairn` came out red/black. Cause: my camera was inside the outer rune gate. Re-aimed from the south.
- Den pass 1: 973,107 triangles (+40%). Cause: new props built with the plain voxel mesher and noisy colours (stacks
  about 10k each, 39 braziers-and-nests at 800+), a skin band for every bed on every face, the skin on rock nobody
  sees. Fix: flat-toned props through `greedyGeometry`, relief quantised, skin and paint only within 12 cells of open
  ground, undersides of overhangs not drawn (the camera never sees them), fewer perches. 809,421, then 808,289.
- Den pass 2: thin pale sticks the height of the wall at every outward corner. Cause: the two skins left a notch
  where the terrain's own corner (0.04 proud) showed. Fix: each band runs on past the corner by the other face's
  relief.
- Den pass 2: brow of every wall mint green; puddles white. Cause: turf tint multiplied a near-white picture; the
  puddles added 0.6 of the flash and the shot fell on a flash. Fix: darker lip tint; puddles 0.22 of the flash.
- Den pass 3: the stacks read as squat cubes and the cloud sea as dark water. Cause: the stacks' waist was below
  floor level, the sea's tones were night blue. Fix: waist and head raised into view; paler, closer tones.
- Den pass 3: black-ringed green "holes" on small cliff tops. Cause: slump cracks drawn as a closed dark ring round
  an isolated top. Fix: lighter, broken, and only where the noise allows.
- Telegraph check: nothing showed. Cause: the harness runs in photo mode, which hides telegraphs (`fx.photoMode` is
  reset from `game.photoMode` each frame). Fix: `game.photoMode = false` for that one view.
- Red reproduction, first try: pulled the follow camera in front of the gate and expected red; got none, and the gate
  read hidden. Cause: `den.update` runs before the camera update, so it sees the camera the last render left, which
  in the harness is the fixed one. Fix: understood the order, then forced the gate visible to reproduce.
- Models: Skyrend came out at 37 meshes, not 35. Cause: `Rig.extract` seals each part with a rim of its neighbours'
  voxels, and glow voxels of the hand's lightning thread fell in the tips' rim, giving the tip part a glow mesh of
  its own. Fix: the thread stops at 75% of the feather and the tips' duplicate rim-glow mesh is not added.
- `tests/aerie-art.test.js`: `136980 !== 137028` (drawn triangles against `model.tris`). Cause: `tris` still counted
  that undrawn rim. Fix: subtract it. And my new no-`pow(` check matched `Math.pow(`. Fix: `(?<!Math\.)`.
- Ground picture: a rib cage came out as a checker on a cliff top. Cause: close-set ribs turned off the texel grid.
  Fix: rib cages lie square to the texels.
- Late review: ledges up to 0.68 m proud at hunter height would swallow a body pressed to the wall (hunter radius
  0.32). Fix: nothing within 2.3 m of walkable ground stands out more than 0.3.

## Checks (on the final code)
- `npm test` (the full suite): 2,543 tests, 2,543 pass, 0 fail. Run twice: once before the last den change (the
  0.3 m cap on low relief), once after it on the final den, model and test files.
- `npm run build`: built OK, after that same last change.
- `tests/aerie-art.test.js` now pins the round-2 budgets (Skyrend < 141,000 triangles and <= 36 meshes; fledgling
  < 13,400 and <= 15), that each hand's tip part is one solid mesh on the crest's material, and that the den sets
  its own mood, lays the painted ground 0.02 up, runs lightning, sea and feathers on `worldSeconds()`, adds no
  real-time light and has no `pow()` in its shaders.
- Edited after those runs: the two harness scripts' comments and one photo-mode line in `look.mjs`, this log, and
  three comment lines in `src/world/skyrendDen.js` (no code). After that comment edit I re-ran only
  `node --test tests/aerie-art.test.js tests/skyrend-den.test.js tests/gaps-sync.test.js tests/glow-nan-guard.test.js
  tests/dens.test.js`: 35 pass, 0 fail.

## Not checked
- `node server/scripts/smoke.mjs` and `npm run test:persistence`: not run (nothing they cover was touched).
- Frame rate, a real phone, or any GPU other than SwiftShader. Only triangles, meshes and texture sizes were
  measured. The cliff and ground materials add a small fragment cost (two noise lookups in puddles only).
- Playing the den by hand: no walk-through, no real fight. Telegraphs were checked with `fx.telegraph` on the new
  floor, not Skyrend's own lightning marks (additive discs 0.12 up, so they should sit above the overlay the same
  way). Death and enrage were seen on the model stage, not in the den.
- The idle-time painting was not timed in a real session: I measured only the all-at-once cost (0.86-1.0 s here).
  In a browser without `requestIdleCallback` (Safari) all of it happens on the first frame inside the den.
- Wall heights on non-walkable cells changed again (spire footings near floor level, benches, niches, lower first
  step round the arena, a shallower drop of -14 instead of -46 at the gaps). Walking uses the open-cell mask, which
  is unchanged, but anything that reads `heightAt` off the walkable floor (the camera's wall clearance, a mark or
  projectile that lands on a wall cell) now reads the new heights. The camera pulls in less often than before.
- Fallen blocks and the gate's tumbled blocks have no colliders (none may be added): a hunter can walk through
  them. They are small and against the wall.
- The cloud sea and stacks from inside a real fight at the very edge; the far lightning's rhythm over minutes (I
  saw single frames and forced peaks, not a recording); sound.
- The world map or minimap picture of the den, if one is drawn from terrain heights.
