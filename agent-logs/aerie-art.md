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
