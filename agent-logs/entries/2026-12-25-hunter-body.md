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
- **Resolution.** The voxel size is unchanged (1.5 cm), so is the triangle count. What changed is what the same
  triangles show:
  - the unarmoured body and the sculpted head are lit with smooth normals (`softenNormals`) and softer corner
    shadow, as armoured parts already were;
  - `relaxSurface` (new, `armorFit.js`) moves every mesh corner that lies on the hunter's own skin along the slope
    of the mass around it to where that mass is half full, which turns a flight of one-voxel stairs into the slope
    it stands for. Corners that share a place move together (no seams). Fine points (nose, ears: little mass around
    them) and everything worn keep their edges: tried on everything first, and it frayed the trim of the steel set
    (iteration 2 below).
  - A real 2x voxel pass was not done: it is four times the triangles per hunter (about 100k → 400k).

### Movement (`src/entities/player.js`, `hunterIdle.js`)

Other players are drawn by a real `Player` (`RemoteHunter`), so all of this shows on both screens.

- **A carried weapon rides steady.** A sword, one-handed hammer, dagger or wand in the fist is fixed to the forearm,
  which swings; the blade waved through 0.96 rad a stride at a walk and 1.08 at a run. The wrist now gives as the arm
  swings (`wristGive`, read from the arm as it is this frame): 0.11 and 0.13 rad. The weapon arm swings 0.7 as far.
- **Arms at a run.** The elbows fold at a run, which left the forearm hanging and the upper arm pointing back (up to
  1.55 rad behind the body). The forearms now come up in front as the elbows fold (`tuck`): at most about 0.93.
- **Head.** It followed 45% of the shoulders' counter-turn: 0.23 rad of yaw a stride at a walk, 0.32 at a run. The
  rest of the stride's twist is now taken out at the neck (0.04 and 0.08), and the head counter-rolls against the
  chest and hips so it rides level.
- **Standing.** The head swept left and right on a sine and never nodded. It now uses `IdleLife` (the idle already
  written for the character screen): glances that go somewhere and rest, nods, a tipped head, breathing in the
  chest and shoulders, the odd shoulder roll or neck stretch. Only at ease (`calm`): not in a swing, a cast, behind
  a shield or in the saddle, and with a monster within 8 m the eyes stay on it. The rhythm is seeded from the
  hunter's look and class, so the same hunter has the same habits on every screen (the moment-to-moment glance is
  not synchronised between clients; it carries no game state).

## Measurements

| | before | after |
|---|---|---|
| Heads tall (bald warrior) | about 6.5 | about 7.1 |
| Triangles, bare / steel / budgecloth | 105,840 / 127,068 / 165,248 | 106,704 / 127,336 / 165,656 |
| Carried sword pitch over a stride, walk / run | 0.96 / 1.08 rad | 0.11 / 0.13 rad |
| Head yaw over a stride, walk / run | 0.23 / 0.32 rad | 0.04 / 0.08 rad |
| Upper arm furthest back at a run | 1.55 rad | under 1.0 rad |
| Standing 12 s: head pitch / roll span | 0 / 0 | 0.40 / 0.08 rad |

Build time per hunter is in the verification section.

## Tools (kept in `agent-logs/hunter-body/`)

- `body.mjs`: `ROOT=<checkout> node agent-logs/hunter-body/body.mjs <out-dir> [kit[:set][:pose],...]` — the hunter on
  a plain stage: front, three-quarter, side, back, then face, chest, hand, arm, legs and feet close up.
- `motion.mjs`: `node agent-logs/hunter-body/motion.mjs <out-dir> [weapon] [idle|walk|run|all]` — film strips of the
  real Player with the numbers above.
- `buildtime.mjs`: `node agent-logs/hunter-body/buildtime.mjs <checkout>` — build time and triangles.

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

## Verification

See the end of this file (filled in when the runs finish).
