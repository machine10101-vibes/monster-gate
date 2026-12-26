# 2026-12-25 — The hunter: a more human body, smoother skin, better movement

- Request: "I want to do a visual improvement on the hunter improve on the realistic body detail and resolution as
  well as movement".
- Branch: `claude/hunter-body`, from main `331ae893`.

## What changed

### Body (`src/entities/humanoid.js`, `hunterReal.js`, `hunterHead.js`, `hunterForm.js`, `armorFit.js`)

- **One human shape for every hunter.** An armoured hunter was already laid out by the tailor's map (`armorFit.js`)
  with a waist, sloped shoulders and smooth lighting; a hunter with a slot bare took an older, boxier, flat-lit path
  for that part. Every `hd` + `real` part now takes the fitted path, dressed or not.
- **Head and neck.** `REAL.headScale` 0.76 → 0.70 and `REAL.headY` 20 → 21.4: the hunter is about seven heads tall
  (was about six and a half) and the head stands clear of the shoulders on a neck (the neck column in `realTorso` is
  two rows taller). The neck is kept out of `torsoBounds`, the box a hand has to stay clear of.
- **Face.** Narrower jaw and chin, a fuller cheekbone line, a slightly stronger brow ridge; almond eyes one voxel
  tall under a lash line (white, iris, pupil-dark iris, white) instead of five-by-two dark rectangles; one brow
  stroke instead of a two-row bar; quieter lips. Skin is shaded by which way the mass around a voxel faces
  (`facing`), not by its own step, and its speckle is lower, so a cheek shades as a curve.
- **Hands.** The fist is cut one voxel inside the old block all round, with deeper finger partings.
- **Anatomy.** `TORSO`, `ARM_SHAPE` and `LEG` curves: a waist drawn in further under a fuller chest, shoulder
  blades and seat, a deltoid and a biceps over a narrower elbow, a fuller thigh and calf over a narrower knee and
  ankle.
- **A bare trunk has its own shape** (after the owner's note, failure 12). The curves above, and `chestSqueeze`
  (0.84), make room for a cuirass. With no cuirass the trunk is laid out by `TORSO_BARE` at `REAL.bareSqueeze` (1):
  waist 13 voxels, chest 15, belt 16. Its tunic skirt is painted as wide as its belt (`realTorso`, half-width 8 for
  7.2) and a thigh with no armour on it comes in a little at the top (`LEG_BARE`), so the thighs run up under the
  skirt. The frame test's cap on the trunk (16.5 voxels, which the carry and reach bounds are built on) holds.
- **Resolution.** The voxel size is unchanged (1.5 cm), so is the triangle count. What changed is what the same
  triangles show:
  - the unarmoured body and the sculpted head are lit with smooth normals (`softenNormals`) and softer corner
    shadow, as armoured parts already were;
  - `relaxSurface` (new, `armorFit.js`) moves every mesh corner that lies on the hunter's own skin along the slope
    of the mass around it to where that mass is half full, which turns a flight of one-voxel stairs into the slope
    it stands for. Corners that share a place move together (no seams). It is for skin only (face, scalp, neck,
    hands, bare limbs, bare or under an open helm): hair and everything worn keep their edges, fine features are
    shaved less than they are filled, and the nose is left out altogether (`fineFeatures`, `hunterHead.js`). Each of
    those limits is there because the wider version looked worse (failures 4, 5 and 9 below).
  - A real 2x voxel pass was not done: it is four times the triangles per hunter (about 100k → 400k).

### Movement (`src/entities/player.js`, `hunterIdle.js`)

Other players are drawn by a real `Player` (`RemoteHunter`), so all of this shows on both screens.

- **A carried weapon rides steady.** A sword, one-handed hammer, dagger or wand in the fist is fixed to the forearm,
  which swings; the blade waved through 0.96 rad a stride at a walk and 1.08 at a run. The wrist now gives as the arm
  swings (`wristGive`, read from the arm as it is this frame): 0.11 and 0.13 rad. The weapon arm swings 0.7 as far.
  Blades held up at guard (the starter blade, relics, grand weapons: `BLADES`) have their own carriage and get the
  same give: 0.31 / 0.45 rad → 0.19 / 0.18.
- **Arms at a run.** The elbows fold at a run, which left the forearm hanging and the upper arm pointing back (up to
  1.55 rad behind the body). The forearms now come up in front as the elbows fold (`tuck`): at most about 0.93.
- **Head.** It followed 45% of the shoulders' counter-turn: 0.23 rad of yaw a stride at a walk, 0.32 at a run. The
  rest of the stride's twist is now taken out at the neck (0.04 and 0.08), and the head counter-rolls against the
  chest and hips so it rides level.
- **Standing.** The head swept left and right on a sine and never nodded. It now uses `IdleLife` (the idle already
  written for the character screen): glances that go somewhere and rest, nods, a tipped head, breathing in the
  chest and shoulders, the odd shoulder roll or neck stretch. Only at ease (`calm`): not in a swing, a cast, behind
  a shield or in the saddle, and with a monster within 8 m the eyes stay on it. The breath stays out of a swing
  altogether (`easy`). The rhythm is seeded from the
  hunter's look and class, so the same hunter has the same habits on every screen (the moment-to-moment glance is
  not synchronised between clients; it carries no game state).

## Measurements

| | before | after |
|---|---|---|
| Heads tall (bald warrior) | about 6.5 | about 7.1 |
| Bare trunk, voxels wide: waist / chest / belt / skirt | 12 / 14 / 16 / 14 | 13 / 15 / 16 / 16 |
| Triangles, bare / steel / budgecloth | 105,840 / 127,068 / 165,248 | 108,000 / 127,308 / 165,552 |
| Carried sword pitch over a stride, walk / run | 0.96 / 1.08 rad | 0.11 / 0.13 rad |
| Head yaw over a stride, walk / run | 0.23 / 0.32 rad | 0.04 / 0.08 rad |
| Upper arm furthest back at a run (iron sword / starter blade) | 1.55 / 1.55 rad | 1.13 / 1.13 rad |
| Starter blade pitch over a stride, walk / run | 0.31 / 0.45 rad | 0.19 / 0.18 rad |
| Standing 12 s: head pitch / roll span | 0 / 0 | 0.40 / 0.08 rad |

Build time per hunter is in the verification section.

## Tools (kept in `agent-logs/hunter-body/`)

- `body.mjs`: `ROOT=<checkout> node agent-logs/hunter-body/body.mjs <out-dir> [kit[:set][:pose],...]` — the hunter on
  a plain stage: front, three-quarter, side, back, then face, chest, hand, arm, legs and feet close up.
- `motion.mjs`: `node agent-logs/hunter-body/motion.mjs <out-dir> [weapon] [idle|walk|run|all]` — film strips of the
  real Player with the numbers above.
- `buildtime.mjs`: `node agent-logs/hunter-body/buildtime.mjs <checkout>` — build time and triangles.
- `carry.mjs`: `node agent-logs/hunter-body/carry.mjs <checkout> <held,...>` — weapon, arms and head over a stride at
  a walk, a run and a sprint, with the tests' own driver.
- `world1.mjs`: `ROOT=<checkout> OUT=<dir> node agent-logs/hunter-body/world1.mjs` — two hunters on a local World 1;
  each screen's view of the other, standing and running. About nine minutes here: with two software-rendered
  browsers the hunters take three to five minutes to come online.

## Failures

1. **Three body tests failed after the first body pass** (iteration 1, about 13:40 UTC).
   - `tests/hunter-form.test.js` "sculpting leaves hair and worn gear…": `the bare side has an ear`. Root cause: the
     ear hung from the cheek's half-width, which I had narrowed; it no longer reached past the block. Fix: the ear
     hangs from the skull's side (`Math.max(hw, 5.25)`). Passed.
   - `tests/hunter-form.test.js` "a bare hand is a closed fist…": `rounded, not whittled away`. The test pinned the
     fist to the old 10 x 8 x 12 block; the fist is now 8 x 8 x 10 on purpose. Test updated to the new size and the
     parting rows it has. Passed.
   - `tests/hunter-clearance.test.js` "a free fist drawn into the chest…": the second `clearFreeHand` returned true.
     Root cause: not the body. `clearTorso` compared `point.z >= front` exactly; the fitted chest's front is
     `0.165000006…`, the solver puts the fist at `0.215`, and the fist read as still inside by rounding. Armoured
     hunters already had this chest, so the hand was being re-solved every frame for them. Fix: a 0.1 mm tolerance.
     Also the taller neck had raised the chest's box by 6 cm; it is capped at the shoulders. Passed.
2. **`tests/armor-fit.test.js` "an open helm leaves the eyes clear…"**: `mithril: eye 0 at 0.063 (bare 0.105)`
   (iteration 1). I first read it as a hole in the helmed face and spent several steps on that. Root cause: the test
   shoots a ray at a fixed point in metres in the head's parent frame, which was the top row of the old two-row eye
   at the old head scale; at the new scale that point is the dark slot the helm's brow already left above the lashes
   (it is there on main too, at the same place relative to the helm). Fix: the test's point follows
   `REAL.headScale` and sits in the middle of the eye row. Passed.
3. **My own new tests were empty at first** (`tests/hunter-body-motion.test.js`): the driver did not set `mvz`,
   `accSm`, `yawRate`, everything went NaN, the stride loop never ran and three checks passed on nothing. Found
   because the standing test reported `NaN`. Fix: the driver sets them, and `stride` asserts it measured a whole
   stride. Then confirmed on the commit before the movement work that tests 3 to 6 fail there (0.97 rad, 0.227 rad,
   1.55 rad, "nods through 0.00").
4. **Step removal, iteration 1**: on the whole head with no guard, the nose shrank to a spike and the ears
   flattened (thin parts have little mass, so the half-full surface is inside them). A guard on the local density
   switched off most of the skull as well. Fix: the guard reads the wider density (`density(R)`, radius 2): under
   0.15 nothing moves, over 0.22 everything does.
5. **Step removal, iteration 2**: applied to every fitted part, it frayed the fur trim and plate edges of the steel
   set and roughened its helm. Fix: only corners where every voxel that meets is skin-coloured (`skinTest`) move.
   The steel sheet then differs from the one before the pass by 63 pixels of 1.6 million.
6. **A full test run was started while I was still changing `humanoid.js`.** Its result would not have described the
   final code; stopped it (exit 144, my own stop) and ran it again after the last commit.

7. **Full suite, first run on the finished code: 3,783 pass, 1 fail.** `tests/weapon-rig.test.js` "back carry and
   wrist grips stay aligned across the weapon catalog": `sandwormhammer_twohand step 3 support gap 0.060`. Root
   cause: on main the far hand of a two-handed swing already sits 0.4 mm inside the test's 6 cm limit (0.0596); the
   new breathing lifted the shoulders 0.5 mm in the middle of a swing. First attempt (chest lean and girdle lift out
   of a swing) did not move it; logging every gap over 4.5 cm on main and here showed all of them 0.5 mm wider, which
   pointed at the two lines left (`armRz/armLz` and `m.upper.position.y`). With all four out of a swing (`easy`) the
   gaps are main's to four decimals. Passed.
8. **The two-client check failed twice before it ran.** First with no output inside 285 s, then with
   `page.waitForFunction: Timeout 240000ms exceeded` at the wait for "online". Root cause: I had left out three steps
   of the login the Glassfall check uses (unfreeze saves, `sessionOnly = false`, the session token set again after
   entering the world), and two software-rendered browsers need 150 to 330 s to come online here, more than one
   foreground command allows. Fix: the steps restored, progress marks added, run in the background.
9. **The two-client check then failed on the game**: `running, an upper arm goes 1.53 rad back on the own screen`
   (1.47 on the other). Root cause: a new hunter carries the starter blade, which is on `BLADES`; I had left that
   carriage out of both the run tuck and the wrist give, and my tests only carried iron weapons. Fix: the free arm
   tucks beside a guarded blade and the blade gets the wrist give; `blade` added to both tests. Rerun: 0 problems
   (1.11 on the runner's own screen).
10. **Step removal, iterations 3 to 6** (the limit for one problem). On the report's close-ups the hair fringe had
    grown small spikes and the nose was a thin point in profile. (3) skin only on the bare head as well: hair clean.
    (4) a wider guard ramp: no visible change to the nose. (5) shave less than fill near fine features (`keep³`):
    still a beak; a zoom showed the tip itself was untouched and everything round it had receded. (6) the nose left
    out by where it is (`fineFeatures`): the nose is the stepped nose it was, in a smooth face. Stopped there.
11. **A slip of my own**: one verification command set its output folder inside the first of three background
    groups only, so the persistence, smoke and quest logs were written as `/v-pers.log`, `/v-smoke.log` and
    `/v-quest.log` at the container's root. Their results were read from there. Removing them was refused by the
    command safety check (a path at `/`), so they are still there; the container is temporary.

12. **The owner, on the first pictures: "the torso proportions are too small and the legs don't seem right at the
    hips."** Both true, and my first-pass test had pinned the fault in (`shoulders <= 15 voxels`). Root cause:
    putting every unarmoured hunter on the fitted path put it on curves drawn for wearing armour. Measured row by
    row (main → first pass): waist 12 → 10 voxels, chest 14 → 13, belt 16 → 14, skirt 14 → 13, over thighs that
    span 17.8; and the head had become smaller, so the trunk read smaller still.
    - Iteration 1: a fuller `TORSO_BARE` and thigh tops kept wide (rows 29 to 35). The trunk changed little and the
      thigh not at all: a bare leg's mesh ends at the hip, so those rows are not drawn.
    - Iteration 2: `bareSqueeze` 0.95, then 1. Better, but the waist stayed 11: the painted body already has a
      waist, and the curve drew it in a second time. Curves made nearly flat: waist 13, chest 15.
    - Iteration 3: the belt came to 17 voxels and `tests/hunter-form.test.js` "the built hunter keeps its frame"
      failed (`warrior torso width 16.99`, then `mage torso width 16.99` from the robe). That cap is what the back
      carry and hand clearance are built on, so it stays: the belt rows are held at 16.
    - Iteration 4: with the cap, the pelvis cannot be as wide as the thighs (16.5 against 17.8), so the two meet
      from both sides: the skirt is painted to the belt's width (16) and the bare thigh's outside comes in from row
      22 to the hip (`LEG_BARE`, outer side only; the inner side has its own curve). Passed; the new test fails on
      the first pass (`warrior trunk is 13.99 voxels wide`).
    - The hunters in the game wear starter armour, so their trunk is the armoured one, and my first pass had drawn
      that waist in too (0.85 → 0.81 of the block). Put back to main's numbers.

## Verification

The whole suite, the build, persistence, smoke, quest check and the two-hunter check were run on `42c5309a` (the
trunk and hips). One commit came after it, which puts three numbers of the armoured waist back to main's; after it
the 89 test files that load the hunter's body or pose code and the armour sheets were run again. The whole suite was
also run on two earlier commits: 3,783 pass and 1 fail (failure 7), then 3,784 pass.

| Check | Result |
|---|---|
| Whole suite (`tests/` and `server/tests/`, 89 parallel groups), on `42c5309a` | 3,784 pass, 0 fail |
| The 89 test files that load the hunter's body or pose code, on the last commit | 810 pass, 0 fail |
| `npm run build`, on the last commit | built |
| `npm run test:persistence` | 62 pass, 0 fail |
| `node server/scripts/smoke.mjs` | `smoke ok: two clients … move + chat in sync, /healthz ok` |
| `node tests/quest-check.mjs` | exit 0 |
| Armour sheets on the new body: iron, steel, holyset, magmaset, budgecloth, noviceleather | 6 sets, 0 page errors, 141,465 triangles on average; steel and budgecloth looked at: they fit, helms sit on the smaller head |
| Body sheets: warrior, bald warrior, mage, a run pose; mithril before the trunk change | 0 page errors |
| Two hunters on a local World 1 (`world1.mjs`) | see below |

Build time for one hunter (median of 7, `buildtime.mjs`, last commit, machine idle), before → after: bare 145 →
222 ms, steel 218 → 255 ms, budgecloth 261 → 304 ms. It is paid once when a hunter appears or changes gear, not
every frame; the bare hunter pays most because all of it now takes the fitted path and its skin is smoothed.
Triangles: bare 105,840 → 108,000 (+2%), steel 127,068 → 127,308, budgecloth 165,248 → 165,552, so the cost of
drawing a hunter each frame is all but unchanged; frames a second were not measured in a browser here (the
browsers in this container draw in software, which says nothing about a player's machine).

Two hunters on a local World 1, each screen asked what it shows of both: the same body on both screens (126,884
triangles, head at the same height and scale); standing, the watched hunter's head moves (yaw 0.33, pitch 0.31 rad
over 8 s) and the shoulders breathe on the other player's screen as on its own; running, the other screen sees the
run with the arm no further back than the runner's own screen shows (1.12 rad there, 1.05 on the other; 1.53 and
1.47 before failure 9 was fixed). 0 problems, 0 page errors. Pictures:
`agent-logs/hunter-body/two-*.jpg`. What is not the same on both screens, by design: the moment a hunter glances or
nods (each screen runs the idle from the same seed but its own clock).

Not checked: production World 1 (nothing in `server/` or `src/data` changed, so there is nothing to deploy); other
races' or monsters' bodies (only `hd` + `real` hunters take the new path); the look on a phone-sized screen.

## Checks before the release

- 2026-12-26, on the branch with main as of `737ada27` merged in: the whole suite 3,910 pass, 0 fail;
  `npm run build` built; `npm run test:persistence` 62 pass, 0 fail; `node server/scripts/smoke.mjs` ok;
  `node tests/quest-check.mjs` exit 0. Main's new commits touch none of the hunter's files; the one that came after
  (`48f09ee6`) is a release note alone.

## Release status

- Pull request 936, checks passed (test-and-build, verify), squash merged as `184157b737b34e96ee61926ca24fb1e5896149c0` at
  01:12 UTC on 26 December 2026.
- Build and publish GitHub Pages: success (01:13 UTC). The published build (`gh-pages` `d6c35be6`) holds the new hunter
  code (`bareSqueeze` is in its `assets/hen-*.js`). World 1 production verification: success (01:24 UTC).
- No World 1 deploy: nothing in `server/` or `src/data` changed. No edge function or migration.
- Not looked at: the live site in a browser from here (its domain is not one this container may reach).
