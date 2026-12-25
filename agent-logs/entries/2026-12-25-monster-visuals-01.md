# Monster visuals checklist, monsters 1 to 10

The owner's list of all 149 monsters, taken from the top: each gets a body and a way of moving of its own, as the
Darksycle Dragon, Volcanum and the Giant Budge Dragon did. Merged and published after every ten (the owner, 25 December).
Branch `claude/monster-visuals-179820205124035`, on top of the Giant Budge Dragon's, which goes out with it.

## Shared by all of them
- `src/entities/footfall.js`: planted feet for two legs or four. A foot that is down stays exactly where it is until its
  turn to step; the stride comes from how fast the monster is going and how long its legs are; the body comes down as far
  as the legs need. While it stands or strikes, the pose still says where the feet belong. In the air and in death the
  legs are the pose's own.
- `agent-logs/monster-visuals/studio.mjs`: any monster in a studio, stills and contact sheets of every state World 1 sends,
  the codex card, the checklist's picture, and a probe of sliding feet and of anything under the floor.
- `tests/monster-steps.test.js`: the same probe as tests, a row for each monster that is done.

## 1. Chicken
- `src/entities/henForm.js`, `src/entities/hen.js`: a Light Sussex hen carved in eleven pieces (was one block of 2,120
  triangles): lapped feathers, black laced hackle, black fan of a tail, folding wings, beak, comb and wattles, scaled
  shanks and clawed toes. 22,150 triangles.
- Walks with her head held still over the ground and thrown forward for each step; looks about in jerks; pecks, and every
  other time scratches the ground with one foot first; flees with her neck out and her wings beating; falls on her side.
- The unused meadow fowl of `ambient.js` has the same body and walk; the old block model is gone.

## 2. Gate Slime and 3. Void Slime
- `src/entities/jellyForm.js`, `src/entities/jelly.js`: a see-through skin with what it swallowed drifting inside (bones and
  coins round a kernel; for the Void Slime a turning galaxy), eyes that look about and blink, a mouth that opens, a sprout
  that nods along behind, crystals of the Gate through the other's back. 12,700 and 15,800 triangles.
- The skin bends by morph targets (leaning, squatting, two halves of a ripple, going egg-shaped), so its shadow bends too,
  and eyes, mouth and growths are carried along by the same sums. It bounds along the ground and stays put while it is
  down; gathers itself flat before World 1's leap, stretches in the air, splashes as it lands; a blow dents it where it
  lands and runs through it; it dies as a puddle with its eyes to the sky.

## 4. Thorn Boar
- `src/entities/boarForm.js`, `src/entities/boar.js`: a wild boar under a crest of bristles in three lengths, briar grown
  over his back, open ears, tusks, four legs of three joints each. 47,000 triangles.
- Roots and sniffs, trots, and gallops with a bending spine on planted feet; paws the ground with his crest up; lunges and
  hooks upward with his tusks on World 1's blow; falls on his side.

## 5. Gate Wraith
- `src/entities/wraithForm.js`, `src/entities/wraith.js`, `src/entities/rags.js`: a torn shroud in tiers with a skull in the
  dark of its hood, burning eyes, a jaw that drops, clawed hands in broken shackles, a shard of the Gate at its throat and
  runes down its front. 45,200 triangles in 41 pieces (was one).
- Drifts with its rags a little behind it, each strip on springs of its own; leans after whoever it hunts; rears up with
  its arms over its head; swoops with both hands before it; is flung back by a blow; dies as an empty shroud coming down.
- Its purple glow while it gathers itself is dimmer than it was: at the old strength the darker robe went flat purple.

## Shared since the chicken
- `src/entities/formRig.js` (hanging carved pieces on joints), `src/entities/beastMoves.js` (springs, the shape of a World 1
  blow, how a beast carries itself, falling), `src/entities/coat.js` (feathers and fur), `src/entities/rags.js` (loose cloth).
- `src/entities/gateBrood.js` is gone: nothing in it is used any more.

## Failures and retries
- 2026-12-25, chicken, iteration 1: `path()` in `giantForm.js` given a list of radii. Error: `Cannot read properties of null
  (reading 'morphAttributes')`. Cause: the radii must be single numbers, so the piece came out empty. Fixed the calls; passed.
- 2026-12-25, boar, iterations 1 to 4: `tests/monster-steps.test.js` reported planted feet sliding at 0.85 m/s and more as he
  started, ran and spun on the spot. Cause: the first step began too late and hind feet were left behind. Steps now start
  sooner, late feet are picked up and turning on the spot steps quicker; passed.
- 2026-12-25, boar, iteration 2: he sank 0.29 m into the ground as he died. Cause: the fall turned him about his feet, not
  his side. `fallBoar` now says how high he lies; passed.
- 2026-12-25, slimes, iteration 1: `slime, windup: -0.104 m` under the floor. Cause: mouth and heart kept their full height
  while the skin was pressed flat. They now flatten with it; passed.
- 2026-12-25, wraith, iterations 1 and 2: `wraith lies at -0.093 m`, then `0.73 m high` against a limit of 0.62. Cause: lying
  height set too low, then a limit guessed before measuring (the hood's peak stands 0.73 m). Height raised, limit 0.78; passed.
