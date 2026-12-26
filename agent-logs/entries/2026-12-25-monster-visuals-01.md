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
  runes down its front. 48,200 triangles in 41 pieces (was one).
- Drifts with its rags a little behind it, each strip on springs of its own; leans after whoever it hunts; rears up with
  its arms over its head; swoops with both hands before it; is flung back by a blow; dies as an empty shroud coming down.
- Its purple glow while it gathers itself is dimmer than it was: at the old strength the darker robe went flat purple.

## Shared since the chicken
- `src/entities/formRig.js` (hanging carved pieces on joints), `src/entities/beastMoves.js` (springs, the shape of a World 1
  blow, how a beast carries itself, falling), `src/entities/coat.js` (feathers and fur), `src/entities/rags.js` (loose cloth).
- `src/entities/gateBrood.js` is gone: nothing in it is used any more.

## 6. Orc Scout, 7. Orc Warrior and 8. Orc Warlock
- They are the look every enemy is measured against, so their bodies stay (`src/entities/orc.js`); the lower jaw with its
  tusks and teeth and both ears are now pieces of their own (`openFace`), and the warlock wears dark breeches under his robe.
- `src/entities/orcMoves.js`: each has a calm stance, a hunting stance and a run, things he does while nothing happens (the
  scout sniffs the wind and tries his edge, the warrior hefts the axe on his shoulder, the warlock mutters over his hand),
  and blows in all he has: hack, backhand and stab; a felling blow and a sweep with both hands on the haft; fel fire
  gathered overhead out of the air and thrown.
- Struck down they go to their knees and over, arms and all come to rest on the ground, and what they held falls beside them.

## 9. Pirate
- `src/entities/pirateForm.js`, `src/entities/pirate.js`: a captain's blue coat with turned-back red cuffs, gold lace and
  epaulettes, a crossed belt and sash, a cocked hat with a badge and a red plume over a scarf, an eyepatch and a black
  beard, bucket boots, a cutlass with a basket hilt. 37,300 triangles.
- Rolls as he walks as if the ground were a deck; shades his eyes and looks out to sea, tries the edge of his cutlass;
  chops overhead, slashes across and lunges on World 1's blow; reels when struck out of a windup; goes over on his back,
  loses his cutlass and his hat. Coat skirts bend with his legs, sash and scarf swing after him.
- `src/entities/manForm.js` and `src/entities/man.js` are the body and the rig every other man-shaped monster on the list
  can be carved over.

## 10. Budge Dragon
- `src/entities/budgeForm.js`, `src/entities/budge.js`: a young one of the Giant Budge Dragon's brood. A head too big for
  its neck, great amber eyes, horns with their first tine, a frill like ears, an egg tooth, a fawn's spots down its back,
  paws it has yet to grow into, and wings like leaves just out. 67,800 triangles, the size it always was.
- Hung on the dragons' own skeleton (`src/entities/dragonBody.js`) and moved by `src/entities/dragonMoves.js`: planted feet,
  a quick short stride, wings that work as it runs; bites, lashes round with its tail or rears up and comes down on both
  forefeet on World 1's blow, with a puff of dust and no crater; falls with its neck and tail laid along the ground.
- `src/entities/dragonPaint.js`: the scales, plates, horn and leaf skin the whole brood is painted with, taken out of
  `giantBudgeForm.js`. The mother's geometry is the same to the last bit (hash before and after: 254008e6).
- The Lava Budge Dragon keeps the old body (`src/entities/budgeModel.js`) until its own turn.

## Shared since the wraith
- `src/entities/fighterMoves.js`: how anything on two legs moves and fights, on the planted feet: weight over the standing
  foot, hips against shoulders, a level head, arms and weapon that come after, a second hand that takes hold of the haft, a
  weapon that never goes into the ground, and the fall.
- `src/entities/drape.js`: skirts and robes that bend as one piece (morph targets), pushed out by the leg that goes ahead.
- `footfall.js`: the heel comes up when the shin leans far over it; shorter and quicker steps going round a bend.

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
  height set too low, then a limit guessed before measuring (the hood's peak stands 0.73 m). Height raised, limit 0.78, later 0.85 for the broader robe; passed.
- 2026-12-25, orcs, iteration 1: `Cannot create property 'v' on number '0'` in `poseFighter`. Cause: `Object.assign` put the
  sag as a number over the spring of the same name. Kept apart; passed.
- 2026-12-25, orcs, iteration 1: `Port 4953 is already in use`. Cause: two studios rolled the same port. Each is now given
  its own by `PORT`.
- 2026-12-25, orcs, iterations 1 to 3: `tests/monster-steps.test.js`: `it lies at -0.555 m`, `windup: -0.141 m`,
  `chase: -0.214 m`, and a planted foot of the warrior sliding at 0.78 m/s as he turned. Causes: arms flung out through the
  ground in the fall, shins leaning over a flat foot, the butt of the staff, and a foot left waiting too long in a bend.
  Limbs are lifted clear, the heel rises, the staff slides up through the fist, steps come quicker in a bend. The warrior's
  shin plate still dips 0.115 m under his trailing knee for a moment of the felling blow; his limit is 0.13. Passed.
- 2026-12-25, orcs, iteration 2: `tests/limb-joints.test.js`, `tests/orc-warband.test.js`, `tests/orc-scout-model.test.js`
  failed: they pinned the old rig's ankles and the number of pieces (12, 12, 17; now 15, 15, 20 with jaw and ears). Brought
  up to date; the boar's entry in `RIGS` went with his old body. Passed.
- 2026-12-25, pirate, iteration 1: `tests/weapon-grips.test.js`: `pirate as built: up -0.14, forward 0.98`, then
  `orcscout idle: up 0.95, forward 0.30`. Cause: the pirate held his cutlass low, and one of the scout's new habits held his
  axe upright, against the rule that a blade is carried up and forward (it only showed when the dice picked that habit
  within 1.5 s). Both changed, and the test now watches 45 s of standing about on three sets of dice; passed.
- 2026-12-25, Budge Dragon, iteration 1: `tests/great-dragons.test.js`: `foot 3 slid 0.034 m at 0.15 s` and `all of him is
  down: 0.48,0.18,0.59`. Causes: the stride was the big dragons', longer than its legs can reach, so feet were dragged at a
  run; and limits written for a dragon four metres high. It has a stride, a heel and a lift of its own now, and the limits go
  by size; passed. Its feet hold their mark up to 3.1 m/s, its top speed on World 1; pushed to 4.5 m/s they slip.
- 2026-12-25, Budge Dragon, iteration 2: dead, its body hung 0.16 m over the ground, and it was taken away before it had
  finished fading. It falls further and `DEATH_DUR` is 2 s; passed.

## Checks before release
- `npm test` in two halves after merging main (`d8d55dbd`): 1,690 and 2,072 tests, 3,762 passed, 0 failed.
- `npm run build`: passes. `node server/scripts/smoke.mjs`: `smoke ok: two clients, move + chat in sync, /healthz ok`.
- Nothing of this in `server/`, `src/data` or `supabase`: World 1 and the edge functions need no deploy.
- 2026-12-25, release, iteration 1: the look in the game itself timed out after 80 s waiting for the first frames
  (`page.waitForFunction: Timeout 80000ms exceeded`). Cause: the software renderer is slow to compile a cold start. Given
  longer.
- 2026-12-25 14:05, release, iteration 2: `page.waitForFunction` timed out again after 400 s, `globalThis.__game` undefined.
  Cause: not the renderer after all. The look blocks the game's servers with `page.route(/supabase|onrender/)`, and that also
  stopped the dev server's own `/node_modules/…supabase…` file, so `main.js` never ran. Retry: only addresses at `supabase.co`
  and `onrender.com` are blocked. Outcome: the game is up in 90 s.
- 2026-12-25 14:13 to 14:20, the look in the game itself, as a guest: each of the ten and the Giant Budge Dragon appears in the
  world, stands, and comes for the hunter; then all ten round the hunter at once in Whispering Wood, chasing, winding up and
  biting. 0 page errors. Their deaths were looked at in the studio, not here (`hurt` from the script does not kill online).

## Release status
- Pull request 930, checks passed (test-and-build, verify), squash merged as `d7f88cb789a5f9622500ff1195668f1890b30ec2` at
  14:20 UTC on 25 December 2026, with the Giant Budge Dragon.
- Build and publish GitHub Pages: success. World 1 production verification: success (14:35 UTC).
- No World 1 deploy, edge function or migration: nothing of this is on the server.
