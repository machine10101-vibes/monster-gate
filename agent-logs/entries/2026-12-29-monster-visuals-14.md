# Monster visuals, the fourteenth ten (131 to 140 of the owner's checklist)

Started 2026-12-29. Branch `claude/monster-visuals-14-179853450330673`, from main at `ef9f4258` (the thirteenth ten, `2026-12-28-monster-visuals-13.md`).
The same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before
and after pictures sent to the owner. They go live once all ten are done.

## 131. Orsolen, the Mad Starwright (`src/entities/grand/orsolenForm.js`, `grand/orsolen.js`)

- Body: 148,400 triangles as built in 59 meshes, in place of the one in `grand/bosses/starwright.js`. An old elf bent forward over what he is thinking about: spectacles with his eyes swimming in them and three more glasses to bring down, hair that stands on end, chalk and star charts on a blue velvet robe in tiers, a leather apron with his tools in it, a toothed wheel for a collar, rolled plans and a set square in the quiver on his back, a gimballed little sun at the top of his staff and a spanner half as long as he is.
- He goes on the kit's man (`man.js`). His staff walks with him: its foot stands on the floor while he goes by it, and is put on ahead. The things that go round him (a moon, a wheel, a world in a ring) keep their own time by World 1's clock.
- Blows: Gear Orbit is stirred up out of the air with the staff and sent round him; Loose Gear is let off the pin with the spanner and rolls; the Falling Sphere is unhooked from its chain, and he looks up, and gets down; for the Spark Gap he puts the spanner across, and is part of it; Unfinished is everything out of the workshop, thrown over his shoulder. Damage, timing and reach are as they were.
- Alone: he counts off what goes round him with the spanner, and loses count; scratches under his cap with the jaw of it; brings his glasses down one after another to look at something, and gives it a tap; and winds his staff up with it, so that everything goes round faster.
- Death: he is on his knees, the staff goes, then the spanner; he feels in his robe on the one side and on the other, and there it is: the drawing he was looking for. He holds it up.
- `dropHeld` (`fighterMoves.js`) can lay a thing down on a tilt (`tilt`), for a staff that lies on the rings at its top.
- Codex: his spanner is in the text. World 1 has to be deployed with the ten. New face for the Group Finder.
- Tests: new `starwright-model` (13); he is in `monster-steps`, `monster-same-view` and in the no-dice list of `den-monsters`, and has a test of his own in `weapon-grips`; `grand-bosses` had him already.

## 132. Auronax, the Sunwound Wyrm (`src/entities/grand/auronaxForm.js`, `grand/auronax.js`)

- Body: 389,470 triangles as built in 53 meshes, in place of `grand/wyrmForm.js` (removed: nothing else used it). His shoulders and his hips stand each on two legs, and between them the length of him is wound twice round a burning sun. Gold scale by scale, a pale banded throat and belly, blue horns, a crown of rays that lifts when he is roused, blue points down his back, and wings that open like a peacock's fans.
- He is a spring and keeps his length: when his two ends are drawn together he stands out wider, when they part the coil closes on what is in it, and every step, blow and breath goes through it. Neck, coil and tail are strung link by link anew in every frame. He walks on planted feet.
- Blows: the bite goes back in an S and is let go over and down; the breath's light goes round him link by link and up his neck; for the Tail Wheel he sits down on the sun with his feet drawn up and goes round on it like a top; for the Wingbeat he is up on his hind legs with both fans wide, and brings them together in front of him; for the Falling Works he tries to unwind, calls the roof down, and springs back; for the Twelve Strokes he is the hand of the clock. Damage, timing and reach are as they were.
- For a hunter he goes low, with his head down, the rays up and the fans half open over his back.
- Alone: he looks round into his own coils and breathes on what is there; tries to unwind, and cannot; opens his fans and cools himself; nods off until it ticks. Death: the spring goes, the coils fall open, the sun comes up out of them, and he watches it go and puts his head down.
- Codex: his text says what he is now. World 1 has to be deployed with the ten. New face for the Group Finder.
- Tests: new `sunwyrm-model` (10); he is in `monster-steps`, `monster-same-view` and in the no-dice list of `den-monsters`; `grand-bosses` had him already.
- The studio puts the orc up by the head of a very long body; beside its middle it stood behind it.

## Failures

(Times are UTC.)

- 2026-12-29 07:46 to 07:52, 131, iteration 1. Approach: his body and the things he throws, built. Exact failures: `66 meshes` (a boss may have 60); what he throws took 1005 ms to carve in one go, in the middle of the fight. Root cause: every piece with a speck of light on it is drawn twice; all of it was carved at the first throw. Retry: the smallest specks are painted, not lit; each thing is carved by itself, one every half a second once he is there. Outcome: 59 meshes, no wait.
- 2026-12-29 07:50 to 07:55, 131, iteration 2. Approach: his moves and his death looked at frame by frame. Exact failures, seen: the spanner went over his head instead of under his cap, and across his face as he cranked; the dropped staff's rings were 0.28 m in the floor; the cut end of a thigh showed grey at a bent knee; the robe stood out like a cone as he knelt. Root cause: his hands were placed from the shoulder and not from where the end of the tool has to be; a staff with rings at its top does not lie flat. Retry: his hands are worked out from the jaw of the spanner; `tilt`; a ball over the knee; the robe is drawn in. Outcome: right in the pictures.
- 2026-12-29 07:55 to 07:56, 131, iteration 3. Approach: the steps and the grips with him in them. Exact failures: `loosegear: -0.480 m`, `fallingsphere: -0.174 m`, `unfinished: -0.236 m`, `starwright idle: the spanner is up 0.00`. Root cause: what is heeled over reaches further down than what stands; what goes away sank instead of going flat; he carries the spanner level when he is left alone. Retry: lifted by how far it is tilted, and flattened; the limit for the spanner at rest is a little under level. Outcome: both pass.
- 2026-12-29 08:27, 131, iteration 4. Approach: his pictures. Exact failure: seen, from where the game looks the sphere on his staff stood in front of his face, and in the codex the spanner did. Root cause: he held both straight before him. Retry: the staff stands out to his side, and the spanner is out to the other. Outcome: his face is clear from every side.
- 2026-12-29 08:10 to 08:20, 132, iteration 1. Approach: his poses looked at frame by frame. Exact failures, seen: the wings clapped backwards; shut, the fans stood up over his head; dead, they stuck up from the floor; the tail was 23.5 m long, and the ring it sweeps ends at 15.5 m. Root cause: the sign of the sweep; a fold that was not far enough; too many links. Retry: turned round, folded further, laid flat, fewer links and a curl in the tail as it goes round. Outcome: right in the pictures.
- 2026-12-29 08:19 to 08:21, 132, iteration 2. Approach: his feet and his own tests. Exact failures: `-0.944` m under the floor as built; his feet 1 unit up and 4 units out; `tailwheel at -0.98: toesL -0.39`; the bite landed 14.5 m out, where the mark is 8.4 m away and 4.6 m round. Root cause: the blades of the fans had not been drawn once when he was built; the leg solver bends a leg in one plane, and his hips, knees and feet were not in one; his long claws hung as a paw's toes do; the neck was let go straight ahead. Retry: he is stood up at the end of being built; the hips and shoulders are over his feet; his toes hang less (`hang`); the bite goes over and down. Outcome: 10.4 to 10.8 m, inside the mark; his feet are on the floor.
- 2026-12-29 08:21 to 08:25, 132, iteration 3. Approach: the steps, the grand bosses and his own tests. Exact failures: `tailwheel: -0.405 m`, `fallingworks: -0.282 m`, `his head is down: 5.7`, `and he is on the floor by the coil of him: 1.26`, `on whoever is there: 10.4/1.2 ... of 8.4`, `out to 94 and back to 57`. Root cause: where his coil goes under him the points on his back are under it, and only the link was kept off the floor; the works stood in the floor by one figure for all of them; the last four were the tests' own, tighter than what they are there for. Retry: the points are counted; each of the works stands by how far down it goes itself; the tests ask for what matters (the bite within half the mark's width of the middle of it). Outcome: all pass.
- 2026-12-29 08:47, 132, iteration 4. Approach: his pictures. Exact failure: seen, beside the old one his fans were hardly there, folded small as he hunted, and his portrait was mostly neck. Root cause: he opened them only to strike. Retry: half open and up over his back for as long as he hunts and is not in a hurry; the portrait nearer, from three quarters. Outcome: right in the pictures.

## Checks

- 131 and 132, 2026-12-29 08:59 to 09:12 UTC, on the tree that is committed (but for this entry): four groups of tests that touch the monsters, 989 + 82 + 165 + 1,231 = 2,467 passed, 0 failed, 0 skipped, both model test files among them; `npm run build` exit 0. The whole suite and `node server/scripts/smoke.mjs` are run before the release.
- Both seen in the Starfall Orrery itself, beside an orc, in the codex and in their portraits; the only console errors were the two requests to outside hosts that this machine is not let make (403).

## Release

Not released yet.
