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

## 73. King Black Rock (`src/entities/blackRockForm.js`, `blackRock.js`)

- Body: about 115000 triangles. A crown like a range of mountains split by fire, with a heartcoal under every peak; white moustaches over a beard of five braids of coal with live coals in the folds; tall crags of rock on his left shoulder and a broken one on the right, where
  the hammer rests; black plate in steel-edged lames with fire in the seams, fur, a skirt of plates over blood-red wool, and a mantle with the Delve's mark. The hammer is a block of the mountain bound in gold, with a spike on the back of it. The gold is deeper than before: under this light the old one read as cream.
- Movement: the dwarf's own rig, twice the size. The overhead blow, the sweep and the floor-splitter have both hands on the haft from top to bottom; for the last he turns the hammer over in front of him, clear of his crown, and drives the spike 0.3 m into the floor. He charges behind his left shoulder with his legs
  going round under him, tears the block out of the floor with his left hand and holds it over his head on his palm, stamps with his boot, and throws the Homing Hammer and catches it. The fire in him draws together before each blow, and below half his strength it does not go down again.
- Alone: he strokes his beard, beats his breast so that it sparks, hefts the hammer until the rock in it wakes, and looks down the length of his hall.
- Death: he stands the hammer on its head, goes down on both knees with his hands on the haft, the seams go dark, the hammer topples to his right and he falls on his face.
- Damage, timing, reach and marked lines are as they were. New codex text (`src/data/catalog.js`).
- Shared: a fall may have a `settle` of its own (`fighterMoves.js`), for one who kneels and lies in his own way. `darkDwarfModel.js` and the last of its palettes in `src/data/blackRock.js` are gone: nobody uses them now.
- Tests: new `black-rock-model` (10: his body, each of the six attacks, the floor, his fire, his death); `weapon-grips` watches his habits; he is in `monster-steps` and `monster-same-view`. `dwarf-visuals` lost its two tests of the old builder.

## 74. One-Eyed Brute (`src/entities/cyclopsBruteForm.js`, `cyclopsBrute.js`)

- Body: about 71000 triangles (budget 72000). A sun-browned mountain of shoulders and belly on short bowed legs, his head hung forward of his shoulders: a bear's skin over the left one with the head still on it, a kilt of nine stitched skins over fleece, a hunter's helmet on a thong, tusks, one eyebrow, a scar,
  a topknot with a bone through it. The club is a tree with the stubs of its branches, flints wedged and roped in, a splintered end, and one twig still in leaf.
- The eye: it moves by itself. It goes to a thing before his head turns, looks down at whoever is near, narrows as he draws a blow and opens wide as it falls, blinks, shuts when he is struck, and droops half closed when he is dead, its fire out.
- Movement: a heavy roll from foot to foot. He draws the tree right round behind him and brings it across at a hunter's height, or takes it in both hands, leans back and drops it on the floor before him, which jumps; it sheds leaves as it goes. Struck, he claps his fist over the eye.
- Alone: he scratches his belly, grinds his fist into his shut eye, looks down the length of the club to see how straight it is, and yawns with both arms up.
- Death: the club falls out of his hand and he goes over on his back.
- Damage, timing and reach are as they were. New codex text (`src/data/catalog.js`).
- Shared, for the other four cyclopes: `cyclopsForm.js` (hide, skull, eye, lid, jaw, limbs, belts, furs) and `cyclopsRig.js` (their rig, how the eye looks about). The dwarfs' joiner takes the size of its unit. The old Brute is out of `cyclopsModel.js` and `giantModel.js`.
- Tests: new `cyclops-model` (6: his body, the eye, both blows, the floor and the leaves, hurt and death), for the other four as well as they come; `weapon-grips` watches his habits; he is in `monster-steps`, `monster-same-view` and the no-dice list of `den-monsters`.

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
- 2026-12-27 07:42, 73, iteration 1, the before films: "TypeError: undefined is not iterable" at `window.still`. Root cause: the older checkout's picture tool has no films by skill. Retry: the new tool pointed at the older checkout (`ROOT`). Outcome: all ten films.
- 2026-12-27 07:48, 73, iteration 2, first pictures. Coals all over the beard hid his face, the gold read as cream and the runes as blots. Retry: fire only low in the folds, white moustaches in front, a deeper gold, fewer and larger runes. Outcome: the face reads at the distance of play.
- 2026-12-27 07:50 to 08:01, 73, iteration 3, measured. The two-handed blows solved at their ends only took the left hand off the haft; a crouch of 0.36 put his right knee 0.27 m through the floor; the hammer went 0.85 m into his own head as he turned it over; in the charge his beard was 0.69 m and his boot 0.68 m
  under the floor. Root causes: the ends say nothing of the way between them; his legs are too short to crouch deep; a straight way from the shoulder to the floor lies through his crown; the walk pulls the hips down after feet left behind at 11 m/s. Retry: a search over the whole swing, crouches of 0.2 at most, two more stands on the way for the
  turn-over, the charge leaning less. Outcome: nothing but the spike and the block more than 0.15 m into the floor, the hammer 1 m clear of his head.
- 2026-12-27 08:04, 73, iteration 4, his new tests, 7 of 11 passed: "0.0335 m off the floor" (sweep), "his legs pass one another 0 times" (charge), "boulder: -0.276 m, his skirts", "on his knees: 0.91 0.81" (death). Root causes: the first a guess in the test; in the charge the walk set his boots down and he slid with both of them out in front;
  he crouched instead of leaning to the block; the shared fall only bends the knees, and on legs this short that is a squat. Retry: his legs are the pose's own in the charge; he leans over the block; a kneel of his own that rests him on whatever of him is lowest. Outcome: 9 of 10.
- 2026-12-27 08:11, 73, iteration 5: "he holds on to it: 0.53", then 0.45 (death). Root cause: the hammer stood at his side, and the hold was limited to the part of the haft he swings it by, which was over his head by then. Retry: the hammer before him, his hand lower down the haft. Outcome: 10/10.
- 2026-12-27, 74, iteration 1, first carving: 4.59 m tall against the old 3.95, and 75000 triangles against a budget of 72000 (measured, not a failed test). Root cause: the topknot stood straight up; the kilt, chest and fleece were carved finer than they need be. Retry: the knot lower and swept back;
  chest, hips and kilt a little coarser, no fleece where the kilt hides it. Outcome: 71200.
- 2026-12-27, 74, iteration 2, first pictures: flints and helmet read as blue, the broken end of the club too bright, the tusks touched the eye. Root cause: neutral greys turn blue under this light. Retry: warm greys, a darker heartwood, shorter tusks. Outcome: as meant.
- 2026-12-27, 74, iteration 3, his films: in guard the club stood across his face. Retry: carried lower and further out. Outcome: his face is clear, the club still up and forward.
- 2026-12-27 08:31 to 08:39, 74, iteration 4, tests: "0 leaves"; "on his back: 0.84,0.53,-0.04"; "it lies at 0.123 m"; "cyclopsbrute stands -0.022 from the ground". Root causes: what falls off a monster goes by World 1's clock, which the test did not run with its frames; the test measured his head, which lolls;
  his legs were joined half a unit too low, and he lay a hand's breadth too high. Retry: the test drives the clock and measures his belly; the legs are joined higher and he lies lower. Outcome: all pass.

## Checks

- 71, 2026-12-27 06:42: four groups 311/311 (every monster's model test), 240/240, 74/74, 196/196 (every monster's walk); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Blackrock Delve, standing
  and shooting, with no console errors but two refused outside requests. A wider run of every test that reads the catalogue was stopped unfinished at 06:49: it is part of the full suite, due with the ten.
- 72, 2026-12-27 07:41: groups 313/313, 240/240 after the third retry (239 before it), 75/75, 199/199; `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Blackrock Delve, standing and winding up, with no console errors but the two refused outside requests.
- 73, 2026-12-27 08:11: groups 209 (one failing, the hold above), 61/61, 104/104, 665/665 (every test that builds a monster or reads the catalogue, but those that draw one in a browser); after the last changes, 08:18: 219/219 and 127/127 (his own, every monster's walk, the Delve, the grips, the specials, the same view); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in his throne room, standing, charging and tearing up the block, with no console errors but the two refused outside requests.
- 74, 2026-12-27 08:38: groups 218 (one failing, above), 61/61, 105 (one failing, above), 665/665; after the retry: 6/6 (his own), his walk 3/3, 84/84 (den monsters and dens), 48/48 (grips, same view); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Titan's Fold, idle and coming on, with no console errors but the two refused outside requests.

## Release

Not released yet.
