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

## 72. Gorrim, the Slagmaster (`src/entities/slagmasterForm.js`, `slagmaster.js`)

- Body: about 71000 triangles, in place of a stiff doll. A horned iron mask with fire behind the slit and a grate for a jaw; a beard of forge fire in three braids bound in hot rings; a bare, burnt chest and left arm with a scorched hide over
  the shoulder; a right arm cast in iron, spiked, with fire in its joints; a smith's apron whose hem smoulders; a crucible of live slag on his back with two smoking pipes; tongs and a hammer on his belt; and the axe with two heads, slagglass in both.
- Movement: the dwarf's own rig. The chop goes from over his shoulder into the floor with both hands on the haft, the sweep goes right across him at the end of the iron arm. As he gathers everything on him blazes up; as he strikes the slag leaps out of the pot. The pot, the beard and the apron swing after him.
- Alone: he turns the axe over, hitches the crucible up his back, slaps out the sparks on his apron, and blows smoke through the grate.
- Death: the axe goes first, then his knees; he falls on his face and the slag runs out of the pot over his head.
- Damage, timing, reach and marked lines are as they were. World 1 sends him two blows; the lunge in the offline test mode has no pose of its own, as with the others who have two. New codex text (`src/data/catalog.js`).
- The old builder, its axe and its colours are gone from `darkDwarfModel.js` and `src/data/blackRock.js`; what the king still uses stays until his turn.
- Tests: `blackrock-dwarves-model` takes him in, with new ones for the iron arm and for both blows and the slag; `weapon-grips` watches his habits; he is in `monster-steps` and `monster-same-view`.

## Failures and retries

- 2026-12-27 06:24, 71, iteration 1, measured. In the fall his hip went 0.09 m into the floor, and his habits showed at the wrong times. Root causes: laid down as thin as a man; the habits' timing was written in seconds where the kit counts from 0 to 1, and a habit
  was looked up by the wrong number. Retry: thicker lying down; the timing and the number put right. Outcome: nothing deeper than 0.055 m as he lands.
- 2026-12-27 06:25, 71, iteration 2, his new tests. The hand was up to 0.15 m off the crank and let go of it as the blow ended, with the string jumping to drawn; "darkdwarfbolt: 0.9", the light did not go out of him in death. Root causes: the hand was aimed at where
  the crank had been a frame before; the reload counted on a number that is gone once the blow is over; he had no `gather` and `fade`. Retry: aimed one frame ahead, counted from the shot itself, three turns instead of four, both added. Outcome: 9/9.
- 2026-12-27 06:36, 71, iteration 3, first pictures: the quilting of the coat read as noise. Retry: larger lozenges and calmer hide. Outcome: it reads as quilting at the distance of play.
- 2026-12-27, before 07:24, 72, iteration 1, first pictures and measurements. The beard read as tartan, the axe hid his face, the bare arm was lost in brown and the belt hammer looked blue; the apron went 0.135 m and the right knee 0.122 m into the floor in the
  chop. Root causes: too many colours and rings; the axe held too close; one brown for skin, pad and cuff; steel under this light; a hem and a crouch too low. Retry: fewer colours and rings, axe further out, ruddier skin, his own iron, a shorter apron, a shallower crouch.
  Outcome: all read well; nothing deeper than 0.026 m.
- 2026-12-27 07:30, 72, iteration 2, his new tests. "at -0.05 his left hand is 0.13 m off the haft" (0.197 m at worst). Root cause: the chop had been solved at its two ends only, and between them the haft swung out of the left hand's reach. Retry: a search over the
  whole swing instead of its ends. The first answer brought the axe through his own head (0.21 of the way in); the second counted that too. Outcome: 0.02 m at worst, the head clear, the axe on the floor. Three limits in the tests were guesses for a bigger dwarf and were set to his size.
- 2026-12-27 07:35, 72, iteration 3, test groups: `weapon-grips`, "slagmaster m1 at 26.1 s: up 0.87, forward 0.40". Root cause: he leans back to blow smoke and the axe goes with him. Retry: the wrist gives as he leans. Outcome: 0.44 at least.

## Checks

- 71, 2026-12-27 06:42: four groups 311/311 (every monster's model test), 240/240, 74/74, 196/196 (every monster's walk); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Blackrock Delve, standing
  and shooting, with no console errors but two refused outside requests. A wider run of every test that reads the catalogue was stopped unfinished at 06:49: it is part of the full suite, due with the ten.
- 72, 2026-12-27 07:41: groups 313/313, 240/240 after the third retry (239 before it), 75/75, 199/199; `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Blackrock Delve, standing and winding up, with no console errors but the two refused outside requests.

## Release

Not released yet.
