# Monster visuals, the seventh ten (61 to 70 of the owner's checklist)

Started 2026-12-27. Branch `claude/monster-visuals-07-179831261020751`, on top of the sixth ten (`2026-12-26-monster-visuals-06.md`). The
same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before and
after pictures sent to the owner. They go live once all ten are done.

## 61. Bellwarden, the Drowned Belfry (`src/entities/bellwardenForm.js`, `bellwarden.js`, `crabLegs.js`)

- Body: 133528 triangles (the budget is 165000); there is one of it. A hermit crab in crimson and bone, the Shellscuttlers' great elder, with the top of a drowned church on its back: a rose window
  that burns sea-green over the door it lives behind, lancets down three sides between stepped buttresses, an open belfry with one corner fallen away, a slate spire that has lost its point and shows its
  timbers, a fish for a weathervane, pinnacles, gargoyles, weed at the eaves, barnacles and coral. The great bell can be seen through the arches, green with its old metal bright where it
  has been rung. One claw is a warted crusher with a broken fetter on it, the other a long pair of shears. As tall and as wide as it was.
- Movement: it turns its side to where it is going and goes there on three nails and three, the tower rocking a beat behind; the bell hangs plumb whatever the tower does, and the anchor swings on its
  chain. Each of World 1's five attacks and the Drowned Bells has its own poses: the crusher from over its head to the floor; once right round with both claws out for the sweep; reared up and dropped for
  the toll, the bell at the end of its swing as it lands; low behind both claws for the surge; shut in its church and out of the door for the spray; both claws, twice, for the special. Struck, it flinches.
  Alone it shuts itself in and peeps out, wipes its eyes, rings its bell, hauls its church about or eats. Its windows brighten as a blow gathers.
- Death: the legs give and the church comes down on its own foot; it sways, and goes over on its side with the crab in it; the bell tolls twice, the legs draw in, and the lights go out.
- Damage, timing, reach and marked ground are as they were.
- `crabLegs.js`: the legs that it and the Shellscuttler share. `bellwardenModel.js` is gone.
- Tests: `bellwarden-model` (9, new); it is in `monster-steps` and `monster-same-view`; `den-monsters` looks at its new joints.
- Pull request #761 (open, not mine) details the old models in `bellwardenModel.js`, which no longer exists.

## Failures and retries

- 2026-12-27 01:11, 61, iteration 1, `shellscuttler-model` after its legs were moved to `crabLegs.js`. Exact error: "cos is not defined" (5 of 6). Root cause: a name still used was
  taken out of the file's list. Retry: put back. Outcome: 6/6.
- 2026-12-27 01:13, 61, iteration 1, film of the Drowned Bells. Exact error: "TypeError: Cannot read properties of undefined (reading 'forEach')". Root cause: `bossSpecialPoses.js` still moved the old
  claws. Retry: only the shudder of the tower is left there. Outcome: filmed.
- 2026-12-27 01:16, 61, iteration 2, measured. The crusher went 1.3 m into the floor as it struck, nails 0.6 m as it whirled or drew its legs in, and a nail jumped 4 m when it set off on a turn. Root causes:
  the claw swings round its shoulder with nothing to stop it; two poses of the legs were mixed; its nails are set so wide that its body turned faster than they could follow. Retry: a claw stops
  at the floor, the legs have one pose at a time, and it steps quicker and swings its side round slower. Outcome: the claw right; the legs worse (3 m), as a turn was mixed angle by angle.
- 2026-12-27 01:18, 61, iteration 3, measured. Retry: mixed as whole turns. Outcome: nothing more than 0.13 m under the floor, and no nail slides at 0.6 to 4 m/s, straight or turning.
- 2026-12-27 01:19, 61, iteration 3, its tests. Exact errors: "does not provide an export named 'bossSpecialOf'"; "the tower stands on the ground, upright (0.952, 0.05 m)"; "'shuts' !== 'rings'"; "it stands on
  its own foot". Root causes: a name I guessed; the test looked when it was already coming out; the two that were compared had stood there for different times; as it died the tower was held 0.5 m
  up by its claws. Retry: the right name; the test looks while it is shut in and gives both the same time; the claws are laid on the floor. Outcome: 8 of 9.
- 2026-12-27 01:20, 61, iteration 4, its tests. Exact error: "it lies -1.67 m from the ground". Root cause: the legs it falls on went through the floor. Retry: they are drawn in before it as it goes over.
  Outcome: legs clear.
- 2026-12-27 01:22, 61, iteration 5, the four test groups. Exact errors: "it lies -0.15 m from the ground"; "it lies at -0.323 m". Root causes: an arm, the anchor and the weed went a little into the floor. Retry: each
  is kept off it. Outcome: once more "it lies 0.12 m from the ground", the arm held up a little too high; put right, 9/9 and 3/3.
- 2026-12-27 01:27, 61, the last pictures. They showed it shut in its church. Root cause: they were taken while it was left alone. Retry: standing ready to fight. Outcome: taken.

## Checks

- 61, 2026-12-27 01:32: four groups 220/220 (every monster's model test), 231/231, 64/64, 166/166 (every monster's walk); `npm run build` passes; seen beside an orc, in the codex and the portrait,
  enraged, and its den photographed with no console errors. The full suite and the smoke check are due with the ten.

## Release

Not released yet.
