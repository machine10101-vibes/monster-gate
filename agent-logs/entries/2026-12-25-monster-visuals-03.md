# Monster visuals, the third ten (21 to 30 of the owner's checklist)

Started 2026-12-25. Branch `claude/monster-visuals-03-179821673231272`, from main after the second ten
(`2026-12-25-monster-visuals-02.md`). The same treatment for each: a new carved body, its own way of moving, a pose for each
blow, for being hurt and for dying, and before and after pictures sent to the owner. They go live once all ten are done.

## Shared parts

- `under(root, balls)` in `src/entities/beastMoves.js`: how far the lowest of a few balls on a body is under the ground. A
  body raised by that lies on the ground whatever pose it has fallen into.

## 21. Ravenous Snow Yeti

- Body: `src/entities/snowYetiForm.js`, 80,216 triangles (it was 143,816). A stooped ape with arms to the ground: a dark face
  under a heavy brow, tusks, lit eyes, a mantle and fringes of locks with some frozen at the tips, ice standing out of its
  hump, claws of ice, a bare scarred chest, straps with a wolf's skull, a hide before and behind.
- Movement: `src/entities/snowYeti.js`. On two legs about its business and on its knuckles after a hunter, with all four
  planted by `footfall.js` (its arms are legs as far as `held` lets them be). Three blows on World 1, chosen by the number of
  the blow: a rake with either hand, two fists from over its head, and a seizing with a bite. Left alone it tries the wind,
  scratches its ribs, or digs and eats. It beats its chest as it sees a hunter and again at half health.
- The landing tour's own attacks (leap, boulder, breath, roar; `yetiAI.js`) have poses on the same keys.
- Death: onto its knees, then its face, and it lies on what is lowest of it.
- The Yeti King keeps the old body and `yetiAI.js` movement until his turn. The Snow Yeti is off `RIGS` in `limbJoints.js`.
- Tests: `snow-yeti-model` rewritten for the new body and movement (5 tests); it walks in `monster-steps` and is in
  `monster-same-view`; `limb-joints` keeps the claw and planted foot checks on the King.

## 22. Demon Knight

- Body: `src/entities/demonKnightForm.js`, 86,944 triangles (it was 60,724), as tall as he was. A suit of black iron edged in
  burnt copper with nothing in it but fire: a crown of iron blades, lit eyes under a frown, a breastplate split over the
  heart, horned shoulder caps on joints of their own, plates that swing over the thighs, a torn red cloth, a shield beaten into
  a demon's face, and a sword sawn down both edges with its middle cracked open.
- `src/entities/plateForm.js` holds what any knight in plate shares: his bones and size, plates, lames, rims, mail, cracks and
  gauntlets. `buildMan` takes a unit (`unit`), a shield (`shield`, kept facing where he means it to by `fighterMoves.js`) and a
  fire of his own (`burns`).
- Movement: `src/entities/demonKnight.js` on the kit's man. He comes on behind the shield on planted feet. World 1 picks one of
  three blows by the blow's number: a cut across, a hew from over his head and a ram with the shield. The landing tour's rush and
  hellfire have poses on the same keys. His fire burns low as he stands and climbs as a blow gathers; sparks run off the blade.
- Death: onto one knee, the fire blazes and goes out, and the empty suit comes apart (`boneFall.js`) and turns to ash.
- `knightAI.js` sends a knight with a `kind` to the new movement; the Holy Knight, the Keep Warden and the throne guards keep the
  old one. Off the knights' list in `limbJoints.js`.
- Put right on the way: a fighter whose sword and hand are the same joint left two trails on top of each other (`strikeFx.js`),
  and a piece already on the ground as it let go never toppled over (`boneFall.js`).
- Tests: `demon-knight-model` (new, 4 tests); he walks in `monster-steps`, and is in `monster-same-view` and `weapon-grips`;
  `limb-joints` checks the planted foot of the old knights on the Demon Throneguard instead.

## 23. Holy Knight

- Body: `src/entities/holyKnightForm.js`, 81,988 triangles (it was 35,192), as tall as he was. White plate edged in gold with
  crosses of blue light let into it: a closed helm with a comb, a crown and two great golden horns, a breastplate with the
  cross on it, round shoulder caps with a guard beside the neck, diamonds on his knees, a blue tabard, a long blue cape with a
  white cross, and a stone hammer banded in gold with runes and a cross cut into its sides.
- `src/entities/knightRig.js` holds what the two knights share (joints for the caps and thigh plates, the heavy tread, going
  down on a knee), and `joinKnight` in `plateForm.js` puts a knight's pieces together, so the Keep Warden can use both sets.
- Movement: `src/entities/holyKnight.js`. The hammer is held by the middle of its haft in both fists, standing, walking and
  chasing, and through the blows. World 1 picks one of three by the blow's number: down from over his head, a level sweep, and
  an upswing from beside his knee. The landing tour's smite holds it up to the sky. The cape hangs from a joint of its own and
  streams behind him; the light in his crosses climbs as a blow gathers.
- Death: he plants the hammer on its head and kneels at it, the light goes up out of him, and he falls on his face with the
  cape over him, then goes in motes of light.
- Off the knights' list in `limbJoints.js`; the Keep Warden and the throne guards keep the old movement for now.
- Tests: `holy-knight-model` (new, 4 tests); he walks in `monster-steps`, and is in `monster-same-view` and `weapon-grips`.

## Checks

- 2026-12-26 00:37, after 21: `snow-yeti-model`, `monster-steps`, `monster-same-view`, `monster-blows`, `limb-joints`,
  `ice-den`, `frozen-throne-art`, `weapon-rig`: 249 pass, 0 fail.
- 2026-12-26 01:00, after 22: `demon-knight-model`, `monster-steps`, `monster-same-view`, `monster-blows`, `limb-joints`,
  `weapon-grips`, `server-anim`, `monster-dice`, `pirate-cove`, `mg-slice`, `mg-sys`, `throne-halls`, `daggers`: all pass. The whole suite, build and smoke run once the ten are done.
- 2026-12-26 01:12, after 23: `holy-knight-model`, `demon-knight-model`, `monster-steps`, `monster-same-view`,
  `monster-blows`, `limb-joints`, `weapon-grips`, `server-anim`, `monster-dice`, `pirate-cove`, `mg-slice`, `mg-sys`,
  `throne-halls`, `daggers`: all pass, 0 fail.

## Failures and retries

- 2026-12-25 16:53, Snow Yeti, iteration 1. Its new tests. Exact errors: "it runs: a planted foot slides at 2.95 m/s"; "idle:
  -0.274 m"; "it lies at -0.292 m". Root causes: its hands were set down further ahead than its arms reach; the locks on its
  shins were longer than its legs; and its head was not among what it lies on. Retry: the hands rest 0.26 m nearer, the locks
  are shorter, and the head has two balls of its own. Outcome: one failure left.
- 2026-12-25 16:55, Snow Yeti, iteration 2. Exact error: "chase: -0.310 m". Root cause: as it goes down on its knuckles the
  check that keeps a hand out of the ground ran before the arm was put between its two poses, and did not know of the thumb.
  Retry: it runs last, with the thumb and the heel of the hand. Outcome: 0.10 m at the worst, all pass.
- 2026-12-25 17:00, release of the second ten. Attempt: start the World 1 deploy. Exact error: "an approval request was still
  unanswered". Root cause: the session was restarted while the request waited. Retry: asked again on 2026-12-26 00:36 with the
  same service. Outcome: the deploy ran.
- 2026-12-26 00:48, Demon Knight, iteration 1. Exact errors: "demonknight chase: up 0.95, forward 0.18"; "demonknight m1 at
  7.8 s: up 0.76, forward 0.40"; and a knee 0.37 m up as he kneels. Root causes: his sword leaned out to the side as he ran, not
  forward; one habit held it across him; his back foot was bent so that he knelt on his toes. Retry: the hold turned in, the
  habit's sword lowered to the front, the foot laid on its instep. Outcome: all pass.
- 2026-12-26 01:03, Holy Knight, iteration 1. His new tests. Exact errors: "idle: his left hand is 0.2687009642420102 m from the
  haft"; "holyknight m1 at 13.0 s: up 0.90, forward 0.39"; and parts of him up to 0.45 m under the floor as he falls. Root causes:
  the fist that carries the hammer was so far out to the side that the other arm could not reach the haft; one habit stood the
  hammer up straight; and he was lifted clear of the floor by how deep he lay before he was let down, not after. Retry: a
  search over the arm's angles for a hold both hands reach, for standing, chasing and each drawn-back blow; the habit's
  hammer tipped forward; the lift measured last. Outcome: all pass; nothing of him goes more than 0.05 m under the floor.

## Release

Not released yet: seven more to go.
