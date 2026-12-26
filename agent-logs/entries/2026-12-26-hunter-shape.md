# 2026-12-26 — The hunter's shape: chest, shoulders, waist and legs in one line

- Request: "I want you to do another round of hunter character visual improvements making the body shape more human
  realistic chest shoulders waste and legs all blending together properly to me before and after screenshots".
- Branch: `claude/hunter-shape`, from main `52040c94`.

## What changed

All of it is in the client's figure builder (`src/entities/armorFit.js`, `hunterReal.js`, `humanoid.js`). No server,
database or save change. Skeleton, joints, height and the box a hand has to stay clear of are the same.

- **The body is shaped by curves alone.** The unarmoured trunk used to be painted with its own steps (a belt wider than
  the waist, a skirt wider than the belt) and then fitted. It is now painted as a plain block (`block` in `realTorso`
  and `realLeg`) and `TRUNK`, `ARM_PLAIN` and `LEG_BARE` do all the shaping.
  - Trunk: ribs that spread to the armpits, a waist, hips; from the side a chest, a belly, shoulder blades and a hollow
    back. `relief` puts the breast muscles, breastbone and spine in the surface.
  - Shoulders: the yoke falls from the neck, the crown of the arm meets it, and the round runs down into the arm. The
    arm fills out to meet the shoulder leathers, which are drawn in (`ARM_PLAIN` at row 21).
  - Hips and legs: `TORSO_SEAT` rounds off under the belt between two thighs that come in to the midline and close in a
    dome inside the trunk, so the belt sits on a hip and there is no gap, shelf or flat top.
  - Straps, boot wraps and bands lie close to the limb instead of ringing it (`proud`, `flush`).
- **The one-voxel stairs are out of the outline.** `smoothField` works out a whole limb's surface with its steps drawn
  out, `laySmooth` lays the mesh on it and lights it by it. Cloth, leather and skin give all the way, worn armour half
  (`WORN` 0.5), buckles and studs a third, glowing parts and hair not at all. It replaces `relaxSurface`, which did skin
  only. Pieces a limb is cut into share the surface, so they meet edge to edge, and the round end inside a joint grows
  out of it (`onto`).
- **Fine trim is drawn on the fitted body** (`trimTorso`): the cowl's edge is a level roll round the neck, and the
  warrior's chest plate is a true diamond.
- **The mage's robe** hangs clear of the thighs (`TORSO_SKIRT`, `LEG_ROBED`) and shows an under-robe where it parts.
- **Armoured trunks** got the same V from chest to waist, inside the clearance the arms swing in.
- **Townsfolk** drawn in high detail share the body and changed with it. The low-detail figures did not: geometry
  hashes of seven of them are identical to main's.

## Measurements

| | main | this branch |
|---|---|---|
| triangles, no armour / steel / budgecloth (`buildtime.mjs`) | 108,000 / 127,308 / 165,552 | 106,524 / 128,796 / 167,334 |
| time to build one, same order, middle of three runs taken in turn | 176 / 198 / 237 ms | 194 / 211 / 266 ms |
| down the outside of the arm from its widest, per 3 cm | 0, 0, 0, −1.5, −1.5, 0, −1.5 cm | −0.1, −1.0, −0.8, −0.6, −0.6, −0.8 cm |

## Tests

- `tests/hunter-body-motion.test.js`:
  - new, "neck, shoulders, chest, waist, hips and legs run into one another": chest and hips wider than the waist, a
    hollow back, no ledge down the outline from belt to knee, thighs that close inside the trunk, a sloping shoulder
    line, no ledge from the shoulder into the arm. Fails on main's shape.
  - replaced, "bare skin has its voxel steps taken out; what is worn keeps its edges" (it pinned the rule this change
    drops) by "the smoothing takes the steps out of a surface, spares what it is told to, and leaves no seam where a
    limb is cut".
- `tests/hunter-motion.test.js`: "the hunter stands with a narrow gap between the legs" now asks for thighs that meet
  without running through each other, and the same 4–12 cm of air between the legs from the knee down.

## Failures

1. 2026-12-26, first version. The shoulder caps tilted up at the outside, thigh tops covered the belt, the scarf was
   buried and straps stood out like rings. Cause: the curves were laid over a body that was already shaped. Retry:
   paint a plain block, new lift for the arm. Fixed.
2. `relaxSurface` on cloth left sawtooth edges. Cause: each corner was moved alone, from voxel density, and stopped half
   a step short. Retry: smooth the whole surface at once (`smoothField`). Fixed.
3. Dark flecks after smoothing. Cause: the light still came from the voxels. Retry: normals from the smoothed surface.
   Fixed.
4. The seat read as a wedge. Retry: `TORSO_SEAT`, inner thighs to the midline. Fixed.
5. `TypeError: Cannot read properties of undefined (reading 'NaN') at laySmooth` building `warrior:steel`. Cause: the
   helmed head still passed its old argument where the field goes. Fixed (`skinField`).
6. Two settings for armour softness looked the same. Cause: `finishFit` clears the armour mark before the smoothing read
   it. Fixed: the field is worked out first.
7. First test run, 6 failures. Three described the old look (updated, above). Three were real and fixed in the code:
   - "the chest plates fit the original animation envelope" and "every set keeps the clearance the arms swing in"
     (`yetileather: chest -0.283..0.283`): the new chest curve was too wide under a cuirass.
   - "another hunter's steps through a swing are the same on this screen as on their own" (`at most 19 cm apart`):
     flattening straps had also shortened the boot by 3 cm, and the feet are planted by the boot's length. The first
     guess, the trunk's box, was tried at three values and ruled out. The toe keeps its length now.
8. Sawtooth edges in a bent elbow and knee. Cause: the round end inside the joint was left as built. A second laying of
   the mesh would have looked corners up by places that had already moved; one lookup with a fallback was used. Fixed.
9. Ragged wrists, then flickering ones on wide sleeves. Cause: the arm was smoothed with the block hand on it, not the
   fist; and the hidden round end of a wide sleeve was as wide as the fist. Fixed: the arm is smoothed with its fist on
   (`withTip`) and the hidden end stays two voxels inside the hand (`limbPiece`, `hand`).
10. The new shoulder test failed on good code (`a ledge of 3.0 cm on the arm, 3.0 cm under the shoulder`): it measured
    the round at the top as a ledge. It starts at the widest point now.
11. Full suite, "Ironhide keeps torso clearance and the crown above the trunk on both mounts" (back -26, expected -27).
    Cause: `WORN` smoothing rounds the tips of the cuirass's back spines by 7 mm (26.29 cm against 27.00; exactly 27.00
    with `WORN` 0 in a scratch copy, and on the low-detail figure). The clearance the test guards is kept, so the test
    now lets the detailed figure sit closer and never further out, as the steel plates' test already does.

## Tools

- `[SCALE=2] ROOT=<checkout> node agent-logs/hunter-shape/shape.mjs <out> [kit[:set or bald][:pose],…]`: the whole
  figure and the trunk from four sides, dressed and in clay.
- Pictures (before above or left, after below or right): `agent-logs/hunter-shape/1-body.jpg`, `2-trunk.jpg`,
  `3-clay.jpg`, `4-classes.jpg`, `5-armour.jpg`.

## Verification

On `31de7f65` (the last commit that changes `src/`):

- Full suite (`npm test`'s files, split over three runners): 3,949 pass, 1 fail (failure 11). That file, corrected in
  `749d5b81`: 4 pass, 0 fail. The rest of the suite was not run again, as only that test and the log changed.
- `npm run build`: passes. `npm run test:persistence`: 62 pass, 0 fail. `node server/scripts/smoke.mjs`: "smoke ok: two
  clients". `node tests/quest-check.mjs`: exit 0.
- Looked at: all five classes, townsfolk, the starter sets and twelve armour sets beside main; standing, running and
  arms out.
- Not measured: frame rate on a real phone or graphics card. The triangle counts are within 1.5% of main's.
- Two hunters on a local World 1 (`agent-logs/hunter-body/world1.mjs`): 0 problems in 385 s. Each is 128,108 triangles on
  both screens; standing, breathing, glancing and running are seen by the other. Picture: `6-in-game.jpg` (left one
  player's screen, right the other's).
- PR #940's own checks (`test-and-build`, `verify`) on `ba0bfcaa`: success. Main then gained the Group Finder (#939) and a
  release note (#941); no file is shared with this branch. Main was merged in and tested again before the merge.

## Release

- Asked for by the owner: "Yes, merge and publish when the tests pass".
- PR #940 squash-merged as `9f971c0b` on 2026-12-26, after `test-and-build` and `verify` passed on `fd0ba383` (this branch
  with the Group Finder merged in). Main gained one more commit in between, a log file only (#942).
- Published to GitHub Pages at 03:12 UTC (`7bb98f0e` on `gh-pages`). The published files hold the new arm curve; so does
  the next publish, `967467ab`, made from #943 on top of this.
- World 1 production verification on `9f971c0b`: success.
- No World 1 redeploy and no migration: this change is client only.
- monstergate.online itself was not opened: this environment's network does not allow it.
