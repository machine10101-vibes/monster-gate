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

## 75. One-Eyed Hurler (`src/entities/cyclopsHurlerForm.js`, `cyclopsHurler.js`)

- Body: about 56900 triangles (budget 58000). Leaner and paler than the Brute, bent into the straps of a creel woven of withies with four boulders in it, the two on top loose. His throwing arm is half as thick again as the other, bound to the elbow, with a red whorl on the shoulder; a red hand is printed on his chest;
  a red headband with a flint in it, hair in ropes with bone beads, a red loincloth with a border of teeth, stone rings. The next stone is always in his right hand (the old one had none to be seen).
- Movement: two throws. Over his head: the stone right back behind him, his left hand out at whoever it is for, his front foot off the ground, and all of him goes after it. Or flat, from low behind his knee, with his whole back. The stone leaves his hand as it is let go; then he feels over his shoulder into the creel and has the next
  round before him 1.2 seconds after the throw, whatever World 1 has him do meanwhile. The creel knocks against his back and the loose stones jump as he treads.
- The stone in the air is the one that was in his hand, as big as it was there (`hurledStone.js`), for every player.
- Alone: he tosses the stone in his palm and catches it, twice; turns it about before his eye; shades the eye and looks along the horizon; hitches the creel higher.
- Struck, he claps his free hand over the eye. Dead, he goes down on his face; the stone rolls out of his hand and the two loose ones out over his head.
- Damage, timing and reach are as they were. New codex text (`src/data/catalog.js`). The old Hurler is out of `cyclopsModel.js` and `giantModel.js`.
- Tests: `cyclops-model` 10 (4 new: both throws and the stone that flies, the next one out of the creel, the toss, hurt and death); he is in `monster-steps`, `monster-same-view` and the no-dice list of `den-monsters`.

## 76. Brakk, the Herdmaster (`src/entities/herdmasterForm.js`, `herdmaster.js`, `plantedStaff.js`)

- Body: 122468 triangles (budget 125000). Broader than his Brutes and half a head higher: a ram's skull for a helm with its horns curled past his jaw, its fleece down his back with the forelegs knotted through a copper ring on his breast, a grey beard in three plaits, banded tusks and a nose ring, spiked bracers,
  a kilt of fleece over strips of hide, a herd bell at his right hip, and at his left a pouch with a live lamb in it, forelegs over the rim. The wool is curls, not noise. The crook is a whole ash with an iron hook, two bells and a notch for every ram he has lost.
- Movement: he walks by the crook. It stands where he set it down while he goes past it, slides through his fist, and is swung forward with his left foot (`plantedStaff.js`, made to be used again). Two blows, both with two hands, the crook run out through his fists for reach: over his head and into the floor before him, or level from his right to his left;
  and what the hook has hold of he hauls in, ploughing the floor.
- Alone: he scratches the lamb behind the ears; leans on the crook with a hand on his hip; knocks it on the floor twice so that the bells ring; calls the herd, to one side and to the other. The lamb looks about, looks up at him, and ducks into the pouch when he fights.
- Struck, he puts his fist over his eye. Dead, he goes down on his face; the lamb jumps out of the pouch, runs off, stops, comes back and lies down by his head.
- Damage, timing and reach are as they were. New codex text. The old Brakk is out of `cyclopsModel.js` and `giantModel.js`.
- A fighter who carries a weapon may now say how far the arm that holds it swings as he walks (`carry` in `fighterMoves.js`); all others are as they were.
- Tests: `cyclops-model` 14 (4 new: the crook stays planted, both blows and the haul, the lamb alive and dead, hurt); he is in `monster-steps`, `monster-same-view` and the no-dice list of `den-monsters`.

## 77. Mogra, the Stone-Seer (`src/entities/stoneSeerForm.js`, `stoneSeer.js`)

- Body: 66990 triangles (budget 75000). She was a grey body in a kilt whose staff covered her face. Now an old seer going back to rock: bent double, a ring of seven standing stones grown out of her back, moss on her shoulders, five stones for a crown, clay round an eye that is white and all but blind, two banded plaits, a collar of knucklebones,
  a robe black with soot with a burning eye and a tally down the front of it, and a staff with a standing stone held in its roots.
- What she sees by floats over her left palm: a mossy boulder with an eye cut in it that burns, turns, blinks and shuts. Three knucklebones go round it. Hunting, it is the stone that looks at whoever is hunted.
- Movement: she walks by the staff, planted, as Brakk does by his crook (`plantedStaff.js`). Two throws: pushed from beside her shoulder, or lifted over her head and brought down as the staff strikes the floor. What flies is that very stone, eye and all (`hurledStone.js`). Then she holds her hand out over the floor and the next breaks up through it, its eye shut until it is up.
- Alone: she casts the knucklebones on the floor, bends and reads them; holds the stone up to her eye, and it turns round and looks back; sends it up to look all round while her own eye is shut; leans her ear to the staff.
- Struck, she puts her hand over her eye and the stone sinks. Dead, she goes down on her face and the ring of stones stands up on her back as it would on a hill; the stone rolls away and its eye goes out.
- Damage, timing and reach are as they were. New codex text. The old Mogra is out of `cyclopsModel.js` and `giantModel.js`; on World 1 both her throws are told apart (`serverAnim.js`).
- A fighter may now say how much of its swing his free arm keeps (`offers` in `fighterMoves.js`), for one that holds something out on its palm; all others are as they were.
- Tests: `cyclops-model` 20 (6 new: the stone over her palm, its look, both throws, the next out of the floor, what she does alone, hurt and dead; the planted staff is now tried on both); she is in `monster-steps`, `monster-same-view` and the no-dice list of `den-monsters`. `monster-steps` leaves out what says that it is rising out of the ground.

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
- 2026-12-27, before 08:49, 75, iteration 1, first carving: "Cannot read properties of undefined (reading 'length')" in `toneAt`. Root cause: `ell()` keeps only the options it knows, so the number of each stone was lost. Retry: the number is added to the finished shape. Outcome: carved.
- 2026-12-27, before 08:49, the picture tool: "page.goto: net::ERR_UNSAFE_PORT at http://127.0.0.1:6566/". Root cause: it takes a port at random from 4900 to 8899, and Chromium refuses a few of those. Retry: from 7000 up (`agent-logs/monster-visuals/studio.mjs`). Outcome: no more refused.
- 2026-12-27 08:49 to 08:55, 75, iteration 2, measured. The first poses for the throws, solved one at a time, had the stone behind him at the moment it was let go ("SPAWN 0.57 3.48 -1.65"). Root causes: the trace gave him a shorter windup than he has (0.62 for 0.8 seconds), and the stroke ran to its end before the stone left. Retry: his own windup, a slower
  stroke whose middle is the letting go, both throws searched over the whole swing. Outcome: the stone leaves 2 m before him, over his head or at his shoulder.
- 2026-12-27 08:55, 75, his films: none were made ("cannot access 'fa/cyclopshurler-blow0'"). Root cause: the list was given with spaces where the script wants commas. Retry: commas. Outcome: all films.
- 2026-12-27 08:56, 75, iteration 3, films: the creel vanished as he died and the stone stayed by his hand. Root cause: the shared fall passes no side, so the creel's angle was not a number. Retry: the side read from the monster itself, the stone thrown further out. Outcome: the creel stays on his back, the stones roll.
- 2026-12-27 08:58, 75, iteration 4, his tests: "58164 triangles", "hurt, -0.39" (the lid), "0.987 m from it" (his hand from the eye). Root causes: the creel carved too finely; the eye was not told that he was struck; the pose solved for a guess at where the eye is. Retry: a coarser creel, the eye told, the hand aimed at the eye itself. Outcome: 8 of 10.
- 2026-12-27, before 09:06, 75, iteration 5: "stands 3.83 m tall", "a stone on the floor: 0.232", then the creel "1.463 to 2.675". Root causes: the first and last were guesses in the test (his back is 1.4 m up as he lies); the stones rested on the corners of their boxes instead of on themselves. Retry: the stones measured by their own shape, the two limits set from him.
  Outcome: 10/10.
- 2026-12-27 09:10, 76, iteration 1, first carving: "TypeError: s.d is not a function", then "ReferenceError: x is not defined". Root causes: `cut` takes the shape first and I gave it a name; a side left out of the plaits. Retry: both put right. Outcome: carved.
- 2026-12-27 09:13, 76, iteration 2, first pictures. The wool looked like bricks, the horns stood out as balls and posts, thin scars read as dotted noise. Root causes: wool from a product of waves; horns rooted outside the skull and more than a whole turn long; lines thinner than two voxels. Retry: curls from scattered cells, horns rooted in the skull and
  shorter, no scars. Outcome: it reads as fleece and horn at the distance of play.
- 2026-12-27 09:16, 76, iteration 3, solving the blows. The overhead one came out as a slanting chop with his left hand 0.33 m off the crook. Root cause: the poses did not say that both hands are on it. Retry: said so, and searched again over the whole swing. Outcome: within 0.05 m, and straight before him.
- 2026-12-27 09:22, 76, iteration 4, measured. The foot of the crook went 0.12 m into the floor as he stood and 0.32 m as he ran; the lamb, his head and his skirt 0.2 to 0.3 m as he fell. Root causes: the crook was set by the floor before his feet were, which lets the whole of him down a little; the length to its foot was short by the iron on it; the lamb was
  squashed with the pouch under him. Retry: the crook knows how far he is let down, the length put right, only the pouch itself goes flat, his head thrown back as he lands. Outcome: the crook within 0.03 m of the floor; in the fall nothing deeper than 0.13 m, for a moment.
- 2026-12-27 09:23, 76, iteration 5, measured: the planted crook slid 0.27 m at a walk and 0.69 m at a run. Root cause: it was pulled toward him while it stood. Retry: a longer way it may lean, a slower pull. Outcome: 0.18 and 0.23 m, while he goes over three times as far.
- 2026-12-27 09:25 to 09:26, 76, iteration 6, his tests, 11 of 14. "-0.029 m" (the crook's foot at a run), "hauled in from 4.18 m to 4.16" (the sweep), "his fist came to 0.897 m of its head". Root causes: all three were guesses in the tests; the second measured from after the hook had gone round. Then "it lies on the floor: -0.081": the lamb lay too low. Retry:
  limits set from him, measured from the moment of the blow, the lamb lies higher. Outcome: 13 of 14.
- 2026-12-27 09:26, 76, taking the old Brakk out of `cyclopsModel.js` by script: `crownForm`, which the King wears, went with him. Seen in the script's own list before anything was run. Root cause: it did not count a name after three dots as a use. Retry: the file put back, the script mended. Outcome: only his own five pieces went.
- 2026-12-27 09:32, 76, his tests: "it ran 4.87 m from his head and came back to 3.68". Root cause: he falls to one side or to the other, and the lamb came back to one place. Retry: it goes to where his head lies. Outcome: 14/14.
- 2026-12-27 09:43, 77, iteration 1, first pictures. The marks on her robe glowed like writing on a sign, the robe was as grey as her skin, the staff stood before her face, the ring on her back was hidden by her head. Retry: one burning eye and a red panel, a black robe, longer stones set higher, the staff further out. Outcome: each reads by itself.
- 2026-12-27 09:43 to 09:48, 77, the stance solver ran for 280 seconds and did nothing. Root cause: a stray `cat` in my command waited for input. Retry: stopped, run again without it. Outcome: solved.
- 2026-12-27 09:51, 77, pictures: "does not provide an export named 'STONE_SEER_SCALE'". Root cause: the name is STONESEER_SCALE. Retry: put right. Outcome: drawn.
- 2026-12-27 09:52, 77, iteration 2, her tests, 14 of 20: the stone 0.26 m over her hand at a run; "3 times in six seconds" and the staff sliding 0.43 m; the lifted throw leaving 1.74 m to her left; the next stone breaking the floor before her palm was over it; her hand 1.29 m from her eye. Root causes: the arm that offers the stone swung as an empty one does;
  the staff could not lean as far as her stride is long; nothing brought the stone in; the times were too short; the pose was aimed at a guess. Retry: `offers`, a longer lean, the stone comes in before her as it goes, a later second stone, the hand aimed at the eye itself. Outcome: 19 of 20.
- 2026-12-27 09:54 to 09:55, 77, iteration 3: "drawn back beside her first: 1.59", then "it leaves from before her: 1.10". Root causes: her palm faced forward from the start, so the stone was never behind it; then it turned too late. Retry: the palm tilts back and goes over in the stroke, the arm no later than the shoulders. Traced over the whole throw. Outcome: from 0.5 m to 2.1 m before her.
- 2026-12-27 10:00, 77, iteration 4, the shared tests: "attack: -1.046 m" (through the floor). Root cause: the next stone does come through the floor. Retry: it says so while it rises, and the test leaves that out, and nothing else. Outcome: passes.
- 2026-12-27 10:01 to 10:03, 77, iteration 5: "it lies at 0.121 m", then 0.129 when I lowered her. Root cause: the lowest point was her stone; she herself lay 0.1 m over the floor, held up by nothing. Retry: every piece measured, and she lies on her head and her robe. Then "-0.127 m": the cloth as drawn hangs lower than its bare shape. Retry: 0.03 m higher. Outcome: 310/310.

## Checks

- 71, 2026-12-27 06:42: four groups 311/311 (every monster's model test), 240/240, 74/74, 196/196 (every monster's walk); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Blackrock Delve, standing
  and shooting, with no console errors but two refused outside requests. A wider run of every test that reads the catalogue was stopped unfinished at 06:49: it is part of the full suite, due with the ten.
- 72, 2026-12-27 07:41: groups 313/313, 240/240 after the third retry (239 before it), 75/75, 199/199; `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Blackrock Delve, standing and winding up, with no console errors but the two refused outside requests.
- 73, 2026-12-27 08:11: groups 209 (one failing, the hold above), 61/61, 104/104, 665/665 (every test that builds a monster or reads the catalogue, but those that draw one in a browser); after the last changes, 08:18: 219/219 and 127/127 (his own, every monster's walk, the Delve, the grips, the specials, the same view); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in his throne room, standing, charging and tearing up the block, with no console errors but the two refused outside requests.
- 74, 2026-12-27 08:38: groups 218 (one failing, above), 61/61, 105 (one failing, above), 665/665; after the retry: 6/6 (his own), his walk 3/3, 84/84 (den monsters and dens), 48/48 (grips, same view); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Titan's Fold, idle and coming on, with no console errors but the two refused outside requests.
- 75, 2026-12-27, before 09:06: groups 225 (one failing, a guess in his own test, above), 61/61, 106/106, 665/665; after the retry his own 10/10; `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Titan's Fold, idle and winding up to throw, with no console errors but the two refused outside requests.
- 76, 2026-12-27 09:32: groups 232 (one failing, the lamb, above), 61/61, 107/107, 665/665; after the retry his own 14/14, and 207/207 and 102/102 at 09:37 (every monster's walk, same view, den monsters, grips); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Titan's Fold, idle and coming on, with no console errors but the two refused outside requests.
- 77, 2026-12-27 10:00: groups 241 (one failing, the rising stone, above), 61/61, 108/108, 665/665; after the retries, 10:04: 310/310 (the cyclopes, every monster's walk, same view); 62/62 at 10:07 (den monsters, dens, their gear, grips); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Titan's Fold, idle and winding up to throw, with no console errors but the two refused outside requests.

## Release

Not released yet.
