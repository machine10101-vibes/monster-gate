# Monster visuals, the eighth ten (71 to 80 of the owner's checklist)

Started 2026-12-27. Branch `claude/monster-visuals-08-179835223824326`, on top of the seventh ten (`2026-12-27-monster-visuals-07.md`). The
same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before and
after pictures sent to the owner. They go live once all ten are done.

## 71. Blackrock Arbalest (`src/entities/arbalestForm.js`, `arbalest.js`)

- Body: 84488 triangles in 25 pieces, in place of a stiff doll with a toy of a crossbow. A soot-black cowl that droops behind, an iron band and the Delve's mark on it; slagglass in a bronze rim over the eye he aims with (the old one had a green glass there); a red scarf;
  an ash-grey beard in two plaits with the points of quarrels on the ends; a quilted coat to the knee; iron on his shoulders; quarrels, a horn of oil and a belt hook; and on his back a pavise, the tall painted shield a crossbowman loads behind.
  His crossbow is black iron, as broad as he is, with slagglass burning in the stock. The string, the crank and the quarrel move on their own.
- Movement: he has the dwarf's own rig, so his feet stay where he sets them. Two shots where there was one: from the shoulder, or squatting behind the bow. It kicks up, he brings it down, takes the crank on its side and winds the string back with three turns, his
  hand on the handle all the way, and a new quarrel lies in the groove. World 1 sends the second shot as half of his shots' looks; the bolt leaves the bow's own muzzle. What it does and when is as it was.
- Alone: he tries the crank, looks along the rail, and hitches the shield higher on his back.
- Death: he drops the bow, his knees go, and he falls on his face with the shield clapping down on top of him.
- Damage, timing, reach and marked lines are as they were. His codex entry (`src/data/catalog.js`) tells of the eyeglass, the shield, the two shots and the crank: World 1 has to be deployed with the ten.
- Shared: `delvePaint.js` holds the Delve's colours and mark, for all four of its dwarves; in `fighterMoves.js` a weapon can say that the left hand is `beside` its haft (on a crank); in `pirateAI.js` a fighter may have several `shots`. The old
  builder, its crossbow and its aiming poses are gone from `darkDwarfModel.js`, `pirates.js` and `limbJoints.js`.
- Tests: `blackrock-dwarves-model` takes him in, with new ones for the crank and the shield; `weapon-grips` has one for a crossbow carried level; he is in `monster-steps` and `monster-same-view`.

## Failures and retries

- 2026-12-27 06:24, 71, iteration 1, measured. In the fall his hip went 0.09 m into the floor, and his habits showed at the wrong times. Root causes: laid down as thin as a man; the habits' timing was written in seconds where the kit counts from 0 to 1, and a habit
  was looked up by the wrong number. Retry: thicker lying down; the timing and the number put right. Outcome: nothing deeper than 0.055 m as he lands.
- 2026-12-27 06:25, 71, iteration 2, his new tests. The hand was up to 0.15 m off the crank and let go of it as the blow ended, with the string jumping to drawn; "darkdwarfbolt: 0.9", the light did not go out of him in death. Root causes: the hand was aimed at where
  the crank had been a frame before; the reload counted on a number that is gone once the blow is over; he had no `gather` and `fade`. Retry: aimed one frame ahead, counted from the shot itself, three turns instead of four, both added. Outcome: 9/9.
- 2026-12-27 06:36, 71, iteration 3, first pictures: the quilting of the coat read as noise. Retry: larger lozenges and calmer hide. Outcome: it reads as quilting at the distance of play.

## Checks

- 71, 2026-12-27 06:42: four groups 311/311 (every monster's model test), 240/240, 74/74, 196/196 (every monster's walk); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Blackrock Delve, standing
  and shooting, with no console errors but two refused outside requests. A wider run of every test that reads the catalogue was stopped unfinished at 06:49: it is part of the full suite, due with the ten.

## Release

Not released yet.
