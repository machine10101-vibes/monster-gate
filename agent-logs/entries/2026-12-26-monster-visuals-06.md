# Monster visuals, the sixth ten (51 to 60 of the owner's checklist)

Started 2026-12-26. Branch `claude/monster-visuals-06-179828486111617`, on top of the fifth ten (`2026-12-26-monster-visuals-05.md`). The
same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before and
after pictures sent to the owner. They go live once all ten are done.

## 51. The Holy Juggernaut (`src/entities/juggernautForm.js`, `juggernaut.js`)

- Body: 128704 triangles; there is one of him. A walking castle in courses of white marble: a crenellated gorget, a rose window in an azure
  arch on his breast, a bastion with lancet windows on either shoulder and a blue-roofed spire behind each, forearms like towers and shins like
  fluted columns; a helm with a cross of light for a visor and gold walls for a crown; a rose window with twenty rays behind it, turning slowly;
  suns on the plates over his thighs; the banner of Dawnspire and two smaller ones down his back. Dawnbreaker is a chapel on a haft.
- Movement: he stands with the maul on its foot at his right side, clear of his face, and takes it in both hands to fight. Each of World 1's six
  attacks and Heaven's Hammer has its own poses: Judgment from over his crown to the floor, Dawnsweep level right round him, the Crusade
  behind his forearm with the maul trailing, Smite held to the light and levelled at the mark, Consecrate with the foot of the maul driven into
  the floor, Dawnfall down on one knee behind it. Left alone he looks down either side of the hall, bows with his fist on the window in his breast,
  lifts his face to the light, or weighs the maul in both hands. Banners swing; his skirts heap up when he goes down.
- His windows brighten as a blow gathers. Damage, timing, size and the marked ground are as they were.
- Death: down on one knee beside the planted maul, fist on his breast, he bows; the spires fall, then the sun from behind his head, then the maul;
  and the light goes up out of him.
- The old builder is gone from `throneLordModels.js`, which is now the Shadow King's alone; he is the same to the last corner (compared by hash).
  A staff planted beside one who kneels is now set down exactly, whatever his size (`throneguard.js`). The codex speaks of him as he is now.
- Tests: `holy-juggernaut-model` (6, new); he is in `monster-steps` and `monster-same-view`, and in `boss-specials` by his own poses.

## 52. The Demon Knight Throneguard (`src/entities/hellguardForm.js`, `hellguard.js`; `hellForm.js` is Hellspire's shared kit)

- Body: 102580 triangles (65916 before); there are eleven in the halls, no more than four or five in one. A bull in black iron: a bull's helm with
  ringed horns, a ring in the nose, fire in the eyes and a mane; a furnace behind iron ribs in his breastplate; two tusks on either
  shoulder; saw-edged vambraces; hooves shod in iron; a torn tabard, and a horned skull burnt into a blood-red cape. A bull's skull is bolted
  to his shield, and his cleaver is sawn along the back, its edge glowing. As tall as he was.
- Movement: he stands square with the edge of the cleaver before him, paws the ground, tosses his horns and looks along the hall; he runs low behind
  shield and horns. Three blows where he had one: a hew right across from far behind him, a rip upward from the floor, and a toss of
  the horns with the shield thrown wide. His charge and his hellfire have poses of their own. The fire in him draws like a bellows and roars as a
  blow gathers. Damage, timing and size are as they were.
- Death: the fire roars up and goes out as he drops to both knees and his horns sink; shield and cleaver fall, he goes over on his face, and the helm
  breaks off and rolls. What rises from him is fire, not Dawnspire's light (`knightAI.js`).
- The old builder is gone from `throneGuards.js`; the Hellcaster, Malgrath and the Shadow King are the same to the last corner (compared by hash).
  The codex speaks of him as he is now.
- Tests: `hell-guards-model` (4, new); he is in `weapon-grips`, `monster-steps` and `monster-same-view`. `limb-joints` takes the Hellcaster for its example
  of the old rig in his place.

## 53. The Demon Knight Hellcaster (`src/entities/hellcasterForm.js`, `hellcaster.js`)

- Body: 91734 triangles (77710 before); there are three or four in a hall. The priest of the furnaces, no longer a knight in a hood: a goat's skull in a
  blood-red cowl, fire deep in its sockets, two ringed horns grown up through the cloth and a flame in an iron cup between them; robes in rags that
  smoulder along their hems, a strip with three marks burnt in it, a bull's head on his breast, branding irons and a chained book at his belt, three
  tallow candles on either shoulder, a cape in two tails with holes burnt in it. The sleeve of his left arm has burnt away and that hand is red hot
  under the coal. The Hellbrand is a horned skull in iron claws on a twist of black iron.
- Fire: the flames on the staff and between his horns are carved three times each and shown by turns, stand up straight however he bends, and lean
  back from the way he goes (`flame` and `flicker` in `hellForm.js`, for the rest of Hellspire too).
- Movement: stooped over the coal, the staff upright in his other hand. To throw, the fire on the staff leaps up and goes over into the coal as he
  lifts it high over his head, swelling; he hurls it overarm, and another kindles from a spark. Left alone he mutters at the coal, looks along the
  hall by the light of the brand, or bows over the fire and rocks. Damage, timing, reach, size and the marked line are as they were.
- Death: every fire on him roars up at once and goes out, and there is nobody in the robes: they fall in a heap, and the hood comes down in front of
  them and stays sitting there, looking out. The coal rolls away and goes black.
- The old builder, coal and staff are gone from `throneGuards.js`, `knightAI.js` and `weaponsThrone.js`; Malgrath and the Shadow King are the same
  to the last corner (compared by hash). The codex speaks of him as he is now.
- Tests: `hell-guards-model` (4 more); he is in `weapon-grips` (staves), `monster-steps` and `monster-same-view`. `limb-joints` takes the Shadow King
  for its example of the old rig in his place.

## 54. Malgrath, the Hell Marshal (`src/entities/hellMarshalForm.js`, `hellMarshal.js`)

- Body: 117396 triangles (88346 before); there is one in the hall. The ram to the Throneguard's bull: ridged horns that curl round before his face, a
  crown of iron spires with hellfire standing in it, a demon's skull with sawn-off horns biting into either shoulder, black plate that has split over
  the fire and been stapled shut, a brown fleece, ram's horns at the elbows and knees, a buckle of a ram's skull, three horns on a chain, a black cape
  with the red skull. Under the crown is a death mask of pale iron, beard and all: the man he was. A waved sword with fire down the middle, and
  the Fang, a demon's horn made into a blade, sheathed at his belt. The shield is gone.
- Movement: very straight at his ease, his hand on the hilt of the Fang; he draws it when somebody comes for him and sheathes it when they have gone.
  Three blows for World 1's one attack: the sword from over his head, sword and Fang shut from either side, and his brow, as a ram butts. In the
  tour he charges horns down and drives the sword into the floor. The fire in the crown leaps as each blow gathers. Left alone he sends his company
  down the hall with a fling of his arm, looks down at the Fang, or rolls his neck under the horns. Damage, timing, reach and size are as they were.
- Death: he will not kneel. His legs give and he stands up again; the crown goes up twice as high and out; the mask falls off him; he goes over
  backward, all of a piece.
- `standing` in `hellguard.js` is the upright fire that the Hellcaster and Malgrath share. The Hellcaster lifts his fist as he bows over the coal: the
  butt of his staff met the floor and the staff tipped over.

## 55. The Shadow King (`src/entities/shadowKingForm.js`, `shadowKing.js`)

- Body: 93442 triangles (82384 before); there is one in the hall, as tall as he was. Black iron with nobody in it: a masked helm with two slits of light, and
  behind it, clear of it, a black sun of nine rays, which is his crown; a wing of five iron feathers on either shoulder, feathers at the elbows, hips and
  knees; the hands of a dead man clasped round his breast from behind, with cold light between them; where his waist should be, a twist of dark that
  turns; skirts and a cloak that end in wisps, with the eclipse on the cloak; the old king's broken gold crown on a chain at his hip. Duskreaver as it was.
- Movement: he fights with the sword at arm's length, by his cheek with its point at them, and his other hand open: it goes down to the floor and up for the
  Grasp and the Blade Storm, and what lies under the floor comes up with it. The Reaping goes right round him; the Execution is the length of him and the sword;
  for the Shadowstep he goes down on his fingertips and is where the point is; the Dread and the Nightfall go into the floor; for the Eclipse he shuts
  like a fist and is flung open. The wings lift as a blow gathers and beat down with it, the sun swells, the dark in him turns faster. Left alone he
  looks at you like a crow, in jerks, head on one side (the sun stays upright); looks into his hand; lays it on the old crown; shakes his wings out.
  Damage, timing, reach and size are as they were.
- Death: the light flares, gutters and goes out, and the armour comes down where it stood, a piece at a time; the old crown rolls out last.
- He was the last on the knights' old rig: `src/entities/knights.js` and `throneLordModels.js` are gone, and with them the old poses in `knightAI.js`, his row in
  `limbJoints.js`, the old Demon Knight's sword and shield in `knightWeapons.js`, and the helpers of `knightKit.js` that nothing else used. The studio of the
  throne instances (`agent-logs/throne-instances/models.mjs`, `hall.mjs`) builds the new ones.
- `throneGuards.js` had no users left and is gone, and so is the way of dying in `throneAI.js` that only the old Malgrath had. The Shadow King is the same to the last
  corner (compared by hash). The codex speaks of Malgrath as he is now.
- Tests: `hell-guards-model` (4 more); he is in `weapon-grips` (both blades up and forward as he comes on), `monster-steps` and `monster-same-view`.

## 56. The Tusk Beetle (`src/entities/tuskBeetleForm.js`, `tuskBeetle.js`, `ironhidePaint.js`)

- Body: 77856 triangles (37484 before; the wolves and the tiger have 51000 to 85000), as long and as high as it was. A horned beetle in wine-dark lacquer with black
  flames and a thin gold rim: two long ivory-tipped horns that arch forward from its shield over a forked one on its nose, the two tusks it is named for, ruby eyes cut
  in facets, feelers that end in fans, fur at its collar and under its legs. The wing cases are hollow and lift off a pair of clear honey-coloured wings.
  Each leg has a gold knee, spines, and three beads and two claws for a foot; the forelegs are shovels.
- Movement: it goes on two sets of three legs, each foot planted where it falls, the hip turned to face it. Three blows where there was one: it gores from under with
  both tusks; it swings its whole self round behind one of them, to either side; or it throws its wing cases open and rams with the wings going. The same blow and the same side on every
  screen. Left alone it smells the air with its fans spread, draws a foreleg down over a feeler, digs, or shakes its wings out and folds them away.
  Struck down it is thrown on its back, spins there on its own wings till they stop, and its legs fold. Damage, timing, reach and size are as they were.
- The Battle Beetle a hunter rides keeps its own body and gait, now in `src/entities/beetleMount.js`; compared by hash with the one that is live, standing and at five speeds, it is
  the same to the last corner. The wild one's old body is gone from `varkarnModel.js`, and its old movement from `tuskbeetleAI.js`.
- `ironhidePaint.js` has the colours and finishes it will share with Varkarn. The codex speaks of it as it is now.
- Tests: `tusk-beetle-model` (5); it is in `monster-steps` and `monster-same-view`; its drawing budget in `den-monsters` is 82000, and that test now measures what stands lowest
  by the carving itself and not by a box round it.

## 57. Varkarn the Unbreakable (`src/entities/varkarnForm.js`, `varkarn.js`)

- Body: 177342 triangles (165856 before; his budget is 178000), the size he was. A mammoth and a beetle in one: a high domed head with a mask edged in gold, a forked horn
  over it and heavy gold brows over ruby eyes cut in facets, two long tusks that sweep out and in again with two gold bands on each, a trunk of seven armoured links, a neck
  with a ruff, five lapped plates in wine-dark lacquer with gold hems, spines on each, two great curved shoulder horns, amber growing out from under the plates, and
  long hair to his knees. Six elephant's legs with gold bands and ivory nails.
- Movement: two sets of three legs, each foot planted till its turn; the trunk's links follow one another like a rope; the plates ripple as he goes, stand when he is roused and
  clap shut when he is struck, and a wave of light runs down them as his health grows back. Gore: tusks to the sand, then up. Trunk: he coils and goes right round, stamping, the
  trunk flung out (either way round, the same on every screen). Charge: he scrapes the floor, rolls up his trunk and gallops. Quake: up on his hind legs with his trunk
  over his head, and down on the stroke. Rain of Spines: he crouches, shakes and bucks, the spines are gone from his back, and they grow again from his shoulders to his tail.
  Alone he throws sand over his back, smells the air, rubs his tusks on the floor or shakes himself. Struck down he bellows, his forelegs go, and he rolls on his side with
  his amber going out. Damage, timing, reach and size are as they were.
- `varkarnModel.js` is gone, and his old movement from `varkarnAI.js`. The codex speaks of him as he is now.
- `footfall.js` (how feet are planted), for what has more than four legs only: a first step is timed to the stride it is part of; a set that had to wait goes as soon as the other
  is down; a foot twisted too far round steps. New setting `round`: how far a body may turn over a standing foot. The scorpion and the Tusk Beetle pass their tests with it.
- The studio carries him in his charge and his gore as World 1 does.
- Tests: `varkarn-model` (7); he is in `monster-steps` and `monster-same-view`; `den-monsters` looks at his new joints.

## 58. The Gloamhound (`src/entities/gloamhoundForm.js`, `gloamhound.js`, `barrowPaint.js`, `looseChain.js`)

- Body: 44264 triangles (its budget is 48000), the size it was. A running hound: black hide over bare bone, open ribs with the grave-fire inside them, a wasp waist with a rag of
  linen, a bare skull with burning eyes and a barrow mark on the brow, a bronze collar with spikes, a grave lantern under the throat, the chain it has broken, linen wraps and bronze
  cuffs on bare shins, and a tail that ends in fire.
- Movement: on the wolves' rig (`wolfRig.js`), so its paws stay where they are set down. The lantern, the chain and the rag swing by themselves (`looseChain.js`: a chain that hangs in
  the world, lies on the floor and against the breast). Pounce: it crouches and leaps, forepaws first. Bite: it lunges, shuts its jaws and wrenches. New, chain lash: it draws the
  chain back over its shoulder and cracks it out past its jaws as the blow lands. Which one it does goes by World 1's count of its blows, the same on every screen. Alone it bays,
  lies down, scratches at its collar, noses along or shakes itself. Struck down it falls on its side, its fire goes out, and lantern and chain come to rest.
  Damage, timing, reach and size are as they were.
- `barrowPaint.js` holds the barrow's colours, for Morrowgaunt too. The hound's part of `morrowgauntModel.js` and its old movement in `gloamhoundAI.js` are gone. The codex speaks of it as
  it is now.
- `wolfRig.js` takes a kind's own names for its blows, own joints and own fire. The Timber Wolf and the Giant Snow Wolf pass their tests with it.
- Tests: `gloamhound-model` (6); it is in `monster-steps` and `monster-same-view`; `den-monsters` looks at its new joints.

## 59. Morrowgaunt, the Barrow Stag (`src/entities/morrowgauntForm.js`, `morrowgaunt.js`)

- Body: 124910 triangles in 56 pieces (his budget is 130000), the size he was. A bare skull on a shaggy black neck; great palmed antlers, brown and mossy at the root and pale at the
  points, a grave candle at every fork, four bronze lanterns and torn shrouds hanging from them; the hide torn from his flanks, so that the ribs stand open on the fire inside; the king's
  bronze torc and sun disc, his pall over the loins, the stump of his spear in the back; bone legs in grave linen on cracked bronze hooves.
- Movement: on planted hooves (`footfall.js`). Sweep: he drops his crown and mows with it from one side to the other, either way, as World 1's count of his blows has it. Stamp: up on his
  hind legs, striking at the air, and down with both hooves. Charge: he paws, lowers his crown and gallops; a ghost of cold light is left where he springs from and every 4.6 m. Toll: he
  shakes his crown so that the lanterns ring. Bellow: head low, jaws wide. The Pale Hunt: he rears and calls, and tosses his crown at each stag as it goes by. Below half his health every
  point of the crown is alight. Lanterns and shrouds swing by themselves. Alone he bells, grazes, listens, thrashes the ground with his antlers or shakes himself. Struck down he goes to
  his knees, folds his hind legs as a deer does and rolls over on his side, one antler holding up his head, and his fire goes out. Damage, timing, reach and size are as they were.
- The ghosts were white where several stood behind one another. They are drawn as the hunters' after-images are (`engine/afterimage.js`, `ghostMaterial`), and go with him when he is
  taken off the screen.
- `footfall.js`: one that turns on the spot steps when a foot is twisted nearly as far as an ankle goes, and takes the foot across from it along if that is half as far. Every walker passes.
- `morrowgauntModel.js` and the poses in `morrowgauntAI.js` are gone. The green light of his special is a third of what it was, as it dyed his black hide. The codex speaks of him as he is now.
- The studio (`agent-logs/monster-visuals/studio.mjs`): `HP=0.4` films a boss that rages; his charge and his sweep carry him as World 1 does.
- Tests: `morrowgaunt-model` (8); he is in `monster-steps` and `monster-same-view`; `den-monsters` looks at his new joints.

## 60. The Shellscuttler (`src/entities/shellscuttlerForm.js`, `shellscuttler.js`, `belfryPaint.js`)

- Body: 28100 to 30300 triangles by its shell (the budget is 34000). A hermit crab in polished crimson and bone with violet skin at the joints: a great warted crusher, a long pair of shears with
  a saw's edge, six stilt legs that end in nails, whips of feelers, and amber eyes under slanted lids on banded stalks. It lives in a ship's stern lantern that still burns, a diver's copper
  helmet with the light behind its bars, or a wine jar with an octopus painted on it and a bite out of the lip; from each trails a broken chain, an air hose, or a net float on a rope.
- Which shell goes by the number at the end of its name on World 1, so every hunter sees the same one on the same crab. Before, it went by the order in which each screen built them.
- Movement: it turns its side to where it is going and scuttles there three nails and three, eyes on the hunter, and squares up to strike. World 1's count of its blows decides which: it snaps
  with the crusher; rears and claps both claws down; or ducks into its shell and shoots out claws first. Struck, it flinches into its shell. Alone it hides and peeps out, wipes an eye with the
  shears, eats off the floor or hitches up its shell; each eye looks about for itself. Struck down it goes over with its shell, its legs draw in and its light goes out.
- It is drawn at 1.25 and no longer 1.15 times its model, whose body is slighter; with its legs out it takes up as much room as before. Damage, timing, reach and the circle it stands in are
  as they were.
- `footfall.js`: `aside`, for one whose body is turned away from where it is going. No other monster has it, and none goes differently for it.
- The old crab is gone from `bellwardenModel.js`, its poses from `shellscuttlerAI.js`. `belfryPaint.js` has the colours and the barnacles, weed, starfish and coral that Bellwarden (61) will share.
- The studio: `ID=crab_2` gives a monster its World 1 name, for one whose looks go by it.
- Tests: `shellscuttler-model` (6); it is in `monster-steps` and `monster-same-view`; `den-monsters` looks at its new joints.
- Pull request #761 (open, not mine) details the old crab in `bellwardenModel.js`; that part of it has nothing left to change.

## Failures and retries

- 2026-12-26 11:45, 51, iteration 1, first pictures. Exact error: "TypeError: rig.hold is not a function". Root cause: the new body under the old
  lord's animation, which holds a weapon another way. Retry: his own animation wired in first. Outcome: pictures taken.
- 2026-12-26 11:46, 51, iteration 1, pictures. Black holes round the panes of the breast window. Root cause: the glass was cut deeper than the paint
  under it reaches. Retry: cut half as deep. Outcome: reads as glass.
- 2026-12-26 11:49, 51, iteration 1, the fitted poses. The head of the maul turned over between the gathering and the landing of four blows. Root
  cause: the fitting tool took either side of the head for its face. Retry: fitted with the side that is up. Outcome: the face lands.
- 2026-12-26 11:51, 51, iteration 2, habits. The first sheet showed another monster. Root cause: the script does not take a relative path for its
  picture, and an old one was read. Retry: the whole path. Outcome: his own; and they showed the maul hiding his face, so it is now held further out.
- 2026-12-26 11:52, 51, iteration 2, his tests. Exact errors: "m1 at 2.7 s: its foot is at -0.17667208089166708"; "down on one knee". Root causes: his arm
  drifts as he breathes and the maul could not slide in his fist; my limit was more than his short legs can give. Retry: it slides 0.16 m; the limit
  0.5 m. Outcome: the foot stays on the floor.
- 2026-12-26 11:57, 51, iteration 3, films of his death. The maul stood before his face, and the sun fell through his back. Root cause: both hands on a maul
  before him, and too little push. Retry: he kneels beside it, fist on his breast; the sun is thrown clear. Outcome: right in the films.
- 2026-12-26 11:58, 51, iteration 3, his tests. Exact errors: "the head of it is 1.6435236243476594 m to his right"; "halo lies on the floor:
  0.909311700297097 1.3854267072205495". Root causes: the test looked while he was lifting the maul to weigh it; the sun, falling from 5 m on its
  rim, needs 1.1 s. Retry: looked at only while it stands; the pieces let go sooner. Outcome: 6/6.
- 2026-12-26 11:59, 51, iteration 4, `monster-steps`. Exact errors: "it runs: a planted foot slides at 0.78 m/s"; "windup: -0.528 m". Root causes: a full
  stride is more than legs under such a bulk reach; his skirts hang nearly to the floor and went into it in a crouch. Retry: a stride of 0.92; the
  skirts gather to the height of his hips. Outcome: pass.
- 2026-12-26 12:04, 51, iteration 5, `monster-steps`. Exact error: "it lies 6.40 m high". Root cause: the maul stayed standing beside him. Retry: his fist
  opens at the end and it goes over. Outcome: pass.
- 2026-12-26 15:37, 52, iteration 1, first pictures. The fire in his breast could not be seen, the red rims were coral and everywhere, his face was
  sunk between his shoulders. Root cause: gaps between the ribs under a voxel wide; reds come out lighter than painted; the neck too low. Retry: three
  thinner ribs over a deeper hole, darker red and bright iron on most rims, the neck up and forward. Outcome: all three read.
- 2026-12-26 15:38, 52, iteration 1, the fitted poses. Two gathering poses were written into the blows that follow them. Root cause: the fitting tool needs
  the name of a pose that is shared. Retry: named, and fitted again. Outcome: every pose within 6 cm of its mark.
- 2026-12-26 15:39, 52, iteration 1, films. He turned his back in the hew. Root cause: his waist and hips both turned too far. Retry: a quarter less of
  each. Outcome: he hews across with his face to the front.
- 2026-12-26 15:40, 52, iteration 2, his tests. Exact errors: "he is on his knees: 1.399793511391274 to 1.7297500000000001"; "it lies at -0.216 m";
  "his horns go down, forward and up". Root causes: the height of his hips was added twice, so he knelt in the air; his hands went into the floor
  as he fell; my limit on the horns was 7 cm too low. Retry: added once; his arms lie along the floor; the limit 2.8 m. Outcome: the first still failed.
- 2026-12-26 15:41, 52, iteration 3, his tests. Exact error: "he is on his knees: 1.399793511391274 to 1.141100158588888". Root cause: the test
  measured his hips, which drop little on legs so short; his knees were on the floor. Retry: the test measures knees and feet. Outcome: pass.
- 2026-12-26 15:42, 52, iteration 4, `weapon-grips`. Exact error: "demonthroneguard as built: up -0.54, forward 0.81". Root cause: he stood with the
  point of the cleaver low and ran with it behind him, and a blade is carried up and forward here. Retry: both holds changed to the rule.
  Outcome: 58/58 in that group.
- 2026-12-26 15:52, 53, iteration 1, first pictures. His eyes were round as an owl's, embers stood on his cheeks, and the fires were one pale
  colour. Root cause: sockets cut round and level; the burnt edge of the hood runs beside the mask; too much of the ramp's bright end. Retry: slanted
  sockets under a heavy brow, no embers round the face, darker fire. Outcome: a goat's skull with fire in it.
- 2026-12-26 15:55, 53, iteration 1, films. The coal went behind his back to be thrown and could not be seen; dead, the hood stood on its horns with
  the open neck up. Root cause: a throw drawn back behind the ear; a piece that is laid the nearest way up. Retry: he lifts the coal over his head; the
  hood was thrown face up and sank into the robes, then let go sooner, forward and upright. Outcome: it sits before them and looks out.
- 2026-12-26 15:56, 53, iteration 2, the fitted poses. Exact error: "FileNotFoundError: [Errno 2] No such file or directory: '.../src/entities/src/entities/hellcaster.js'".
  Root cause: the fitting tool takes the file's name, not its path. Retry: the name. Outcome: fitted; then once more with the elbow out, as his arm lay
  across his chest.
- 2026-12-26 15:57, 53, iteration 2, films of the old one. Exact error: "page.evaluate: TypeError: undefined is not iterable". Root cause: the films were
  named with spaces between them, not commas. Retry: commas. Outcome: filmed.
- 2026-12-26 15:59, 53, iteration 3, all four test groups. Exact error: "SyntaxError: Unexpected identifier 's'". Root cause: an apostrophe in the codex
  text that was not escaped. Retry: escaped. Outcome: 176 of 180 pass.
- 2026-12-26 15:59, 53, iteration 3, his tests. Exact errors: "lit by their own fire"; "lifted high: 1.8760751379038652 to 2.287473549977212"; "the body lies
  on the ground: -0.3320395551057922"; "it lies at -0.332 m". Root causes: the crust of the coal is not fire; the test looked after the arm had started
  down; his cape and the irons at his belt went into the floor as he fell in. Retry: the test names the crust and takes the highest the coal gets; the
  chest lies flat, the belt goes flat with the robes, and the cape settles on them. Outcome: 62/62, 59/59, 56/56, 6/6.
- 2026-12-26 16:13, 54, iteration 1, first pictures. The ram's horns stood over the crown and hid it, the mark on the cape shouted, the fire in the
  sword was pale as bone, and the mask was a muddle. Root cause: horns drawn from the top of his head; bright reds and yellows over broad areas; too
  many features in a face ten voxels wide. Retry: horns out and forward, darker reds and fire, a plainer and larger mask. Outcome: crown and face read.
- 2026-12-26 16:17, 54, iteration 1, pictures. His beard was a bunch of grapes. Root cause: every curl of it was a ball. Retry: five ringlets with two bands.
  Outcome: a beard beaten out of iron.
- 2026-12-26 16:20, 54, iteration 2, the four test groups. Exact error: "cd: /tmp/.../580993542216/scratchpad/four: No such file or directory". Root cause: a
  replacement in the script changed the number in the folder's name too. Retry: only the name of the monster. Outcome: they ran.
- 2026-12-26 16:20, 54, iteration 2, the four test groups. Exact errors: "the fire stands over the crown: 3.778401328498968"; "his legs give: 3.0628105850630902 to
  3.0308272558455434"; "hellmarshal as built 2 !== 1"; "attack: -0.118 m"; "it lies at -0.257 m"; "demonhellcaster idle: up 0.90". Root causes: a limit of mine
  set too high; he hardly sank; the Fang at his belt was counted as if in his hand; skirts nearly to the floor; his cape swung down through it as he fell;
  the Hellcaster's staff tipped as he bowed, which shows only at some of the phases a monster is given by chance. Retry: he sinks almost to a knee;
  shorter skirts; the cape lies flat; a blade that is not in the hand is not counted; the Hellcaster's fist lifts. Outcome: 64/66, 59/59, 57/57, 3/3.
- 2026-12-26 16:23, 54, iteration 2, measuring the staff. Exact error: "ReferenceError: by is not defined". Root cause: a variable left out of my script. Retry: put in.
  Outcome: measured; at its least it stands 0.95 upright over 50 seconds (0.87 before).
- 2026-12-26 16:25, 54, iteration 3, the four test groups. Exact errors: "hellmarshal chase: up 0.16, forward 0.98"; "his legs give: 3.0628105850630902 to
  2.765248713582659". Root causes: the Fang was level as he ran; a limit set from his running height, which is bent. Retry: the Fang tipped up; limits set from what
  the films show. Outcome: 66/66, 59/59, 57/57, 3/3.
- 2026-12-26 16:44, 55, iteration 1, films. In the Dread and the Nightfall the sword lay along the floor; dead, his skirts stood up like a tent. Root cause: a
  weapon may go into the floor only as far as it is told, and he was told 0.3 m; the skirts stayed on his hips. Retry: 1.2 m; the skirts and the old crown fall by
  themselves. The first edit of the three did not save, as its text did not match. Outcome: both right.
- 2026-12-26 16:46, 55, iteration 2, his tests. Exact errors: "before him, over the floor: -4.641264942556692,6.478231052037409
  0.08467428090472229,5.329319543447323"; "down 4.317709903134474 and up 4.318778225454284"; "the armL lies on the floor: 0.25119271940196364 1.628880814381314".
  Root causes: the two ends of the Reaping were fitted with the arm bent two different ways, so the sword dipped between them; the test did not say where the
  Blade Storm was aimed; his arms fell bent and lay on their elbows. Retry: the first end fitted again from the second; the test says it; the arms fall
  straight. Outcome: 7 of 8.
- 2026-12-26 16:47, 55, iteration 2, tracing the fall. The sword jumped up 0.7 m as he let go of it. Root cause: its point was under the floor as it hung. Retry: he
  lowers it till the point is just over the floor. Outcome: it drops.
- 2026-12-26 16:48, 55, iteration 3, the four test groups. Exact errors: "the hip lies on the floor: -0.5604349513020399 0.8633313269032319"; "shadowking chase: up
  0.25, forward 0.96"; "orcwarrior front foot -0.5748724266600789"; "windup: -0.176 m". Root causes: his belt lay on the feathers that hang from it; he ran with
  the blade a hair too low; I had put the Orc Warrior in the test in place of the King, and an orc's foot is not posed by that code alone; his cloak
  went through the floor when he crouched. Retry: the belt falls on its back; the guard a little higher; the test keeps to the types that are left; the
  cloak gathers on the floor. Outcome: 74/74, 59/59, 58/58, 3/3.
- 2026-12-26 16:51, 55, iteration 4, final pictures. In the codex he was tiny and off centre; no test saw it. Root cause: to measure his cloak I computed its
  outline a second time, and three.js then counts every way the cloth can bend. Retry: the outline the cloth kit had taken; a test that no bend swells his
  outline. Outcome: he fills the frame; the same four groups pass.
- 2026-12-26 17:02, 56, iteration 1, first pictures. The wing cases were not there, only their thorns; the head was in the sand; the palest reds were salmon. Root cause:
  the cut that hollows them had its sign reversed, so all but the middle was cut away; the habit of digging lowered the head too far; reds come out
  lighter than painted. Retry: the sign put right, a shallower dig, darker reds. Outcome: a horned beetle.
- 2026-12-26 17:03, 56, iteration 2, triangles. 113982, two and a half times its budget. Root cause: mottled paint and fine ribs, and as much spent on what the cases
  hide as on the rest. Retry: plain colours where nobody looks, coarser under the shell, ribs painted and not carved. Outcome: 77856.
- 2026-12-26 17:07, 56, iteration 3, measuring its blows. The tusks went 0.23 m into the floor before the gore and its shield 0.12 m in the ram. Root cause: a crouch and
  a bowed head added up. Retry: less of both. Outcome: the tusks stay over the floor.
- 2026-12-26 17:09, 56, iteration 4, the four test groups. Exact errors: "tuskbeetle stands -0.036 from the ground"; "2,3 down"; "it lies 0.26 m from the ground"; "it lies at 0.259 m".
  Root causes: the soles were set 7 mm too low, and the test measured loose boxes; a third foot is up for a moment as it gets into its stride; the points
  it was laid on were guessed and not taken from the carving. Retry: the soles; exact boxes; the test looks once it is in its stride; the points taken from the
  carving. Outcome: 21/22 and 2/3.
- 2026-12-26 17:10, 56, iteration 5, `monster-steps`. Exact errors: "it lies 2.61 m high", then "it lies 2.26 m high". Root cause: its legs stood up from its belly and its head was thrown up; and a
  beetle on its back lies on its horns, no lower than it stood. Retry: legs folded, head fallen back; the test allows this one 1.25 of its height, and says
  why. Outcome: 22/22, 53/53, 59/59, 3/3.
- 2026-12-26 17:12, 56, iteration 5, films of its habits. Exact error: "ls: cannot access 'fh30/tusk*': No such file or directory". Root cause: a relative path in my command. Retry: the
  whole path. Outcome: filmed.
- 2026-12-26 17:12, 57, iteration 1, films of the old one. Exact error: "TypeError: undefined is not iterable". Root cause: the studio calls his attacks `skill:gore`, not
  `gore`. Retry: those names. Outcome: filmed.
- 2026-12-26 17:24, 57, iteration 1, triangles. 284932 against 178000. Root cause: every lock of hair and mottled patch cut fine, also where nobody looks. Retry, 17:28 to
  17:32: hair and hidden sides coarser and in plain colours, the insides of the plates cut in steps. Outcome: 239320, 208462, 188672, 187360, 177342.
- 2026-12-26 17:31, 57, iteration 2, films. He lay on his belly in the charge, and his tusks were in the floor. Root cause: his feet were told he was busy, so they shuffled
  while World 1 carried him 12 m, and his body came down for them. Retry: a charge is a run; the head keeps the tusks over the floor. Outcome: he gallops.
- 2026-12-26 17:32, 57, iteration 2, films. The gore threw his head straight up. Root cause: my check of the floor lifted it whenever his body was lower than his pose, near the
  floor or not. Retry: that is part of the height it looks for. Outcome: right in the films. (Also "./habitsk.sh: Permission denied": the script was not marked as one to run;
  run through bash.)
- 2026-12-26 17:34, 57, iteration 3, the four test groups. Exact errors: "it runs: a planted foot slides at 1.81 m/s"; "varkarn moves in it". Root causes: strides too long for his
  legs, and a slow first step that held the other three back; the test looks for something of his special in `bossSpecialPoses.js`. Retry: shorter strides; his shudder is there, as
  the Yeti King's is. Outcome: the run passes; next failed "it turns: a planted foot slides at 5.42 m/s", then 3.25 and 0.84.
- 2026-12-26 17:39, 57, iteration 4, `monster-steps`. The same error in a turn. Root cause: his hind feet are 3.5 m behind the point he turns about, and feet of the waiting set
  missed their turn and were twisted. Retry: the changes to `footfall.js` above. Outcome: no slide.
- 2026-12-26 17:40, 57, iteration 5, his tests. Exact error: "charge: -0.22 m from the floor". Root cause: as he sets off his body comes down faster than his head is lifted. Retry: the
  head goes by how fast he is coming down. Outcome: 7/7.
- 2026-12-26 17:48, 58, iteration 1, counting triangles. Exact error: "TypeError: Cannot read properties of undefined (reading 'position')". Root cause: my script read a joint as one
  geometry; it is a solid and a glowing one. Retry: both are counted. Outcome: counted.
- 2026-12-26 17:54, 58, iteration 1, pictures. The fire was pale grey, the ears were reddish sticks, the whole nose was black, the chain was one lump and the rag looked like more ribs. Root
  cause: the fire's colour went through the tone mapping; the rest was drawn too thin or too close. Retry, 17:55: fire outside the tone mapping, wider torn ears, a small nose hole, open
  links, darker linen. Outcome: right in the pictures.
- 2026-12-26 17:55, 58, iteration 2, films. Lantern and chain flew over its head in the bite and the pounce, and the lash was not seen in front of it. Root causes: too little drag; the
  chain was pulled round the far side. Retry, 17:56 and 17:57: more drag, the breast keeps the chain out, less pull upward, measured frame by frame. Outcome: the chain's end is 2.5 m in
  front of it 0.03 s after the blow lands, 0.25 m past its jaws.
- 2026-12-26 17:58, 58, iteration 3, its tests. The lantern's test failed on the length of a link. Root cause: the test allowed 2 mm, and the hound swells a little as it breathes. Retry:
  1 cm. Outcome: 6/6.
- 2026-12-26 18:00, 58, iteration 3, `limb-joints`. Exact error: "Cannot read properties of undefined (reading 'legs')". Root cause: Varkarn (57) still had a line among the old jointed rigs,
  though his new body has its own joints; that test was not among the ones I ran for him. Retry: the line is gone, and `limb-joints` is run for each monster from now on. Outcome: passes.
- 2026-12-26 18:08, 58, iteration 4, its tests, run again as I committed. Exact error: "The expression evaluated to a falsy value: assert.ok(Math.hypot(at(p.lamp).x - at(p.lamp, -0.25).x,
  at(p.lamp).z - at(p.lamp, -0.25).z) < 0.06)", in 3 runs of 7. The commit a5d93872 was pushed with it, as the command did not stop at a failed test. Root cause: what a monster does when left alone
  goes by World 1's clock, and the test ran on the real one, so it depended on the time of day whether the hound stood still. Retry: the test has its own clock, which goes on with the
  frames, and watches a whole minute. From now on the commit runs only if the tests pass. Outcome: 6/6 at twelve different times, with this ten's other model tests (61/61 each time).

- 2026-12-26 18:20, 59, iteration 1, first pictures. The fire in his ribs was a white blur, the bronze was all verdigris, his hooves were mint green lumps, moss hid the points of his crown and
  the pall could not be seen. Root cause: six ribs with gaps too narrow; the hound's fire has white in it, and he is five times as big; the pall hung inside his thighs. Retry, 18:21: five
  ribs, fire without the white, bronze with little green, thinner cracks, moss only along the beam, the pall outside. Outcome: all of it reads.
- 2026-12-26 18:22, 59, iteration 1, films. In the special he reared far too high and was dyed green; in the charge he flashed white. Root causes: the old pose of the special was laid over the
  new one, and its light is bright on black hide; the ghosts add up where they stand behind one another (the old one did the same). Retry, 18:23 to 18:29: the old pose is gone but for a
  shudder, a third of the light, the ghosts above. Outcome: right in the films.
- 2026-12-26 18:25, 59, iteration 2, the fall measured. His legs went 2.4 m into the floor as he rolled over and lay 0.9 m in it. Root cause: his hind shins folded straight down and not
  forward under him, and nothing kept the legs over the floor. Retry, 18:26 and 18:27: folded as a deer folds them, the folded legs bear him up, a leg is lifted till it lies on the floor.
  Outcome: legs and body on the floor.
- 2026-12-26 18:27, 59, iteration 2, films. Lying dead, his neck spun round. Root cause: each frame propped up the crown from where the last frame had left it. Retry, 18:28: a lying pose
  searched for once and eased into. Outcome: his head rests on one antler.
- 2026-12-26 18:29, 59, iteration 3, `monster-steps`. Exact errors: "it turns on the spot: a planted foot slides at 0.80 m/s"; "it lies at -0.241 m". Root causes: a foot stepped only when it
  was left behind, not when it was twisted, and the two feet across from each other went one at a time; the lying pose did not count his skull. Two retries did nothing for the
  first (sooner steps for a walk, 18:30; twisted feet step, 18:31). Retry, 18:32: the change to `footfall.js` above; the pose with skull and jaw in it. Outcome: 156/156.
- 2026-12-26 18:33, 59, iteration 4, his tests. Exact errors: "a joint has something on it"; "his muzzle goes from 1.7 to 9.1 m"; "his head comes to rest: 19.8 m/s". Root causes: the test took
  the pairs of shrouds for joints; my limit was lower than his crown lets him graze; the crown hit the floor as he landed and was flung up. Retry, 18:34: the pairs opened; 2 m; he turns his
  crown as he begins to go over. Outcome: 16/16 with `den-monsters`.
- 2026-12-26 18:34, 59, iteration 4, the four test groups. Exact error: "morrowgaunt has something out in the world". Root cause: the first ghost was left only after 4.6 m. Retry, 18:37: one is
  left where he springs from. Outcome: 46/46 in the three files that look at it.
- 2026-12-26 18:50, 60, iteration 1, first pictures. The eyes were shut, it lay low with its soft body bare, the helmet's bars hid the glass. Root causes: the lid was cut on the wrong side; the
  shell sat too far back. Retry, 18:51: all three changed. Outcome: right in the pictures.
- 2026-12-26 18:52, 60, iteration 1, films. The third blow was the first again. Root cause: `serverAnim.js` did not say that it has three strokes, and the studio asks there. Retry, 18:52: it does.
  Outcome: three blows.
- 2026-12-26 18:54, 60, iteration 2, its tests. Exact errors: "shellscuttler_0: blow 2 goes -0.26 m into the floor"; "shellscuttler_0 goes -0.21 m into the floor as it hides". Root causes: the
  shears pointed down as it shut its door with them, and the legs were not folded tight. Retry, 18:54: drawn up as it goes in, folded tighter. Outcome: down to 0.14 m; the feet are set after the
  pose, so holding it off the floor in the pose did not help, and the glass float hung 0.14 m into the floor. Retry, 18:55: held off the floor last of all, the float tied in shorter. Outcome: 0.03 m.
- 2026-12-26 18:55, 60, iteration 2, its tests. Exact error: "draws -0.30,-0.25,-0.54 m into its shell". Root cause: the test measured how far it leans back in the world, not how far it goes
  into its shell. Retry: it measures that. Outcome: 6/6.
- 2026-12-26 18:57, 60, iteration 3, `monster-steps`. Exact error: "it walks: a planted foot slides at 1.34 m/s", then "it runs: a planted foot slides at 4.08 m/s". Root cause: the turn that puts
  its side forward is inside the model, and `footfall.js` set the feet as if it were not turned, so the front legs were stretched out straight. Retry, 18:58: longer shins, a shorter stride (cured the
  walk alone); 18:59: `aside`. Outcome: no slide.
- 2026-12-26 19:05, 60, iteration 4, the four test groups, after a wider stance and a bigger crusher. Exact errors: "blow 0 goes -0.10 m into the floor"; "it turns: a planted foot slides at
  1.07 m/s"; "idle: -0.101 m"; and all crabs without a name had the same shell. Root causes: the crusher and the feeding shears came too low, and the helmet's back edge rocked down; the hind legs
  could not reach in a turn; three times a whole number is always the same out of three. Retry, 19:08: claws higher, sooner steps (did nothing for the turn); 19:09: hind legs less far out, the shell
  rocks back less, a shallower crouch, another sum. Outcome: 668/668.
- 2026-12-26 19:35, 54, found by the "verify" check of pull request #963 (1 of 4361; the other check and my own full run passed). Exact error: "hellmarshal chase: up 0.25, forward 0.97" in
  `weapon-grips`. Root cause: Malgrath's Fang sank to 0.245 where more than 0.25 is asked, when a breath and a step fell together, in about 1 run of 40; the breath goes by World 1's clock and by a
  random number each monster is made with, and the test set neither. Retry, 2026-12-27 00:57: the Fang tipped 7 degrees further up. Outcome: 0.35, but his own test failed, "its point is toward
  them". Retry, 01:01: 3 degrees up and 8 toward the hunter (0.28 at worst over 80 moments); the test sets clock and number, at the moments where the old hold sank. Outcome: the old hold fails
  every time, the new one passes. All other blades measured at 40 moments: the lowest is the First Mate's, 0.28.

## Checks

- 52, 2026-12-26 15:44: four groups 58/58, 59/59, 55/55, 6/6; `npm run build` passes. The full suite and the smoke check are due with the ten.
- 53, 2026-12-26 16:04: four groups 62/62, 59/59, 56/56, 6/6; `npm run build` passes; photographed in the hall, no console errors.
- 54, 2026-12-26 16:28: four groups 66/66, 59/59, 57/57, 3/3; `npm run build` passes; photographed in the hall, no console errors.
- 55, 2026-12-26 16:54: four groups 74/74, 59/59, 58/58, 3/3; `npm run build` passes; photographed in the hall, no console errors.
- 56, 2026-12-26 17:14: four groups 22/22, 53/53, 59/59, 3/3; `npm run build` passes; photographed in the burrow, no console errors.
- 57, 2026-12-26 17:42: four groups 29/29, 233/233, 60/60, 154/154 (every monster's walk, as `footfall.js` changed); `npm run build` passes; photographed in his vault.
- 58, 2026-12-26 18:06: four groups 35/35, 213/213, 61/61, 157/157, and `limb-joints` passes; `npm run build` passes; photographed in the barrow. 18:10: `gloamhound-model`
  with its own clock 6/6 at twelve times.
- 59, 2026-12-26 18:37: four groups 205/205 (every monster's model test), 218/219, 62/62, 160/160; the one that failed passes with the change above (46/46 in the three files it touches);
  `npm run build` passes; photographed in the barrow, no console errors.
- 60, 2026-12-26 19:12: four groups 211/211 (every monster's model test), 231/231, 63/63, 163/163 (every monster's walk, as `footfall.js` changed); `npm run build` passes; photographed in the
  belfry and the grotto, no console errors.
- The ten, merged with main (6c9f06b6), 2026-12-26 19:31: the full suite 4361/4361, `npm run build` and `node server/scripts/smoke.mjs` pass. After the change to the Fang, 2026-12-27 01:01:
  `weapon-grips`, `hell-guards-model`, `throne-gear`, `throne-halls`, `throne-crew` 51/51, `monster-same-view` 63/63, his walk 3/3; the full suite runs in the pull request's checks.

## Release

- Approval: the owner's standing word for this list, "merge and publish after every 10".
- On the branch with main merged in, at `6c9f06b6`: the whole suite 4,361 pass, 0 fail; `npm run build` and `node server/scripts/smoke.mjs` ok.
- PR #963: `test-and-build` and `verify` passed (Supabase Preview skipped, no migration). Squash-merged as `9dcbd6b9`, 2026-12-27 01:26 UTC.
- Site: "Build and publish GitHub Pages" succeeded at 01:27 UTC. "World 1 production verification" succeeded at 01:43 UTC.
- World 1: deployed on Render because `src/data` changed (`dep-dco6jnt6e07s739r94v0`, asked for at 01:29 UTC); live by 01:32 UTC, `/healthz` ok
  with build `9dcbd6b9bc12`.
- No migration and no edge function in this release.
- The owner's checklist: all ten marked done, with their new pictures.
- Left alone: PR #761 (Grandiose's grotto) and PR #862 (Blacktide Cove and its crew) are other people's work, still open, and overlap with
  monsters rebuilt in this list.
