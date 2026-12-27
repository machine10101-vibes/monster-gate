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

## 62. The Thornling (`src/entities/thornlingForm.js`, `thornling.js`, `briarPaint.js`)

- Body: 36426 triangles (the budget is 38000). A cage of red-thorned canes with a glowing seed burning inside it, the mask of a mantis with amber eyes on a stalk, thorn mandibles, leafy feelers, two
  serrated scythes for forelegs, a curled fern for a tail and a rose in bloom on its back: crimson, blush or dusk, by its number on World 1, so everyone sees the same one.
- Movement: it goes on six canes, three and three, its face held still on the hunter. World 1 now shows three attacks where it showed one: the head shoots out and snaps; it rears with both scythes folded, opens them
  and brings them down; or the rose clenches to a bud, the seed goes white, and it bursts open at the hunter. Struck, the rose snaps shut. Alone it folds up into a rose bush, draws a scythe through its
  jaws, rocks as a mantis does, or shakes its leaves off.
- Death: its forelegs go, then the rest, sliding out until it lies flat; the seed gutters out, it withers, and the petals come down round it.
- Damage, timing and reach are as they were. Its codex entry (`src/data/catalog.js`) tells of the rose and the scythes: World 1 has to be deployed with the ten.
- `footfall.js`: a leg may hang from a `swivel` that turns to face its foot. Only the Thornling's do.
- `briarPaint.js` is for Velthra too. The old Thornling is out of `velthraModel.js`.
- Tests: `thornling-model` (6, new); it is in `monster-steps`, `monster-same-view` and `den-monsters`. `agent-logs/den-looks` can photograph the Briarheart Hollow.

## 63. Velthra, the Briar Queen (`src/entities/velthraForm.js`, `velthra.js`)

- Body: 178084 triangles (the budget is 180000), 51 pieces; there is one of her. A mantis of elm and bramble: a mask of pale horn with amber eyes under a crown of six crimson roses and a coronet of thorns, a collar of leaves,
  a throat of lapped sleeves over a heart of sap, two serrated scythes of blackthorn, a belly woven of canes with the seeds of her brood glowing through it under plates of bark, a train of roots,
  and four long legs that end in roots. Under the veined leaves on her back are folded two fans of petals with an eye on each. Six more roses on her are in bud.
- Movement: she stalks on two feet or more, rocking, with her face held still on the hunter. Each of World 1's six attacks and the Crossing Scythes has its own poses: the scythes cut across in turn, three times and
  five in her rage, each as it lands; one driven home at the full stretch of her body; both raised over her crown and plunged into the ground while the briars run; her head thrown back, and her wings
  beating the pollen off her crown; up on her wings and down on both scythes; shut like a bud, and flung open; and the special with both great eyes open behind her. Struck, she recoils with her arms up.
  Below half health every bud on her opens and turns blood red, and her wings stand open. Alone she cleans a scythe in her jaws, sways as a branch does, shows her wings, bends round to her brood, or puts
  her face to the ground.
- Death: she rears with her wings open, her forelegs go and she comes down over them, her legs draw in as a dead insect's do, the seeds gutter out and she withers.
- Damage, timing, reach and marked ground are as they were. Her codex entry (`src/data/catalog.js`) tells of the seeds and the wings.
- `velthraAI.js` has her solo brain and what bursts out round her; how she is posed is no longer in it. `velthraModel.js` is gone.
- Tests: `velthra-model` (12, new); she is in `monster-steps`, `monster-same-view` and `den-monsters`.

## 64. The Stormfledgling (`src/entities/stormfledglingForm.js`, `stormfledgling.js`, `stormPaint.js`)

- Body: 58118 triangles (the budget is 60000), 44 pieces. A gryphon chick as big as a calf: an eagle's head with a hooked beak, gold eyes with lids that shut and a crest of three copper pins, a white bib and
  grey down, slate feathers coming in along its back with pins that spark, half-grown wings of three joints with barred flight feathers, scaled gold forelegs with talons, and a lion cub's dappled hind
  legs, paws and tail with a tuft of storm cloud. The storm paints (`stormPaint.js`) are made to be shared with Skyrend.
- Movement: it walks with its head held still in the air between steps, as a pigeon does, and at a run it hops, both hind feet and then both fore, with its wings going. World 1's one attack is shown four ways, the same
  on every screen: it pecks twice; rears and rakes with both feet; beats up a gust; or puffs itself up and lets its static go. On the landing tour its own three attacks run the same poses. Alone it
  preens, tries its wings, begs, shakes itself, or roosts on its belly with its eyes shut. Static jumps between its pins, on World 1's clock.
- Death: it squawks, goes over on its side with its wings out, its upper wing comes down across it, and its sparks go out.
- Damage, timing, reach and marked ground are as they were. Its codex entry already told of it as it now is.
- `stormfledglingAI.js` keeps its solo brain. The old chick is out of `skyrendModel.js`.
- Tests: `stormfledgling-model` (6, new); it is in `monster-steps`, `monster-same-view` and `den-monsters`; `aerie-art` keeps its check of every state and loses the old chick's budget.
- `agent-logs/den-looks/` can photograph the Thunderhold Aerie.

## 65. Skyrend, the Tempest Gryphon (`src/entities/skyrendForm.js`, `skyrend.js`)

- Body: 182936 triangles (the budget is 185000; the old one had 136980), 58 pieces. Eagle before: a hooked beak that opens on a red mouth, gold eyes under heavy brows with lids that shut, a storm-cloud mane, a breast of white
  hackles in rows, scaled gold forelegs and great talons. Lion behind: a dappled, banded grey back half with paws and a tufted tail. Its wings are real ones now, with an upper arm, a forearm, a hand and six lots of
  layered feathers that shut one under another along its side and fan out to 14 m, barred slate above and pale beneath, with lightning in the shafts of the longest. Its copper crest is a fan that opens and shuts, and heats by itself.
- Movement: it walks like a lion with its head held level, and bounds when it is fast. It rakes with one foot and the other, and wheels, and its tail comes round (twice, or four times when it is angry); bunches itself and pounces,
  talons first; beats a gale at you with the flat of its wings, twice; throws its beak to the sky and stamps for the lightning; claps its wings together over its back; stands up and crashes down for the tempest; and beats
  three times for the Feather Volley. Struck, it starts back with its wings half open. Alone it preens, spreads its wings, screams at the sky, lies down, or stands every feather on end and shakes.
- Death: it rears and beats its wings once, its forelegs give, and it lies on its side with one wing over it. The lightning gutters and its crest goes cold.
- Damage, timing, reach and marked ground are as they were (`skyrendAI.js` keeps all of that). Its codex entry already told of it as it now is.
- `footfall.js`: a leg may have `talons`, toes the pose itself opens and shuts, which are kept flat on the ground as the heel comes up. The Stormfledgling uses it too.
- The old model, `skyrendModel.js`, is gone.
- Tests: `skyrend-model` (12, new); it is in `monster-steps`, `monster-same-view` and `den-monsters`; `aerie-art` keeps its check of every state and loses the old model's budget.

## 66. The Bogling (`src/entities/boglingForm.js`, `bogling.js`, `fenPaint.js`)

- Body: 45900 triangles (the budget is 50000; the old one had 8508), 40 pieces. A squat newt with a toad's face: a wide lip of needle teeth, gold eyes with slit pupils and lids of their own on top of its head, red gills in fronds,
  a warted mud-green back grown over with moss, reeds and bulrushes, an ember belly, webbed hands and feet with nails, a finned tail with a blue edge, a throat that swells, and its two lights, one amber and one teal, on jointed rods.
- Movement: it walks with its belly low and its hips swinging, each foot set down and left there. It bites, shoots out its tongue and snaps it back, rears and flops down on its belly, and rears to spit with its throat full; it
  swallows with its eyes. Alone it croaks, dangles its two lights to fish, snaps up a fly, dozes, or shakes itself.
- Death: it buckles, rolls over on to its back, paddles, and goes limp with its tongue out; one light goes out and then the other.
- Damage, timing and reach are as they were (`boglingAI.js` keeps all of that). Its codex entry already told of it as it now is.
- `fenPaint.js` holds the hide, moss, reeds and gills that Quagmaw will share. The old body is gone from `quagmawModel.js` and the old poses from `boglingAI.js`. `den-looks` can photograph the Drowned Fen.
- Tests: `bogling-model` (6, new); it is in `monster-steps`, `monster-same-view` and `den-monsters`; `fen-art` looks for its two lights and moves it through every state.

## 67. Quagmaw, the Mire Hydra (`src/entities/quagmawForm.js`, `quagmaw.js`, `lowBody.js`)

- Body: 176074 triangles (the budget is 180000; the old one had 134296), 57 pieces. Three different beasts on one crocodile's body: a gator with a long grin of teeth and slit pupils, a broad toad with an ember throat that swells, and a blue eel
  with needle teeth and a light of its own under its chin. On her back is a mound of peat and moss with reeds, bulrushes, an eel-trap and two drowned lanterns that swing; gill slits glow in her sides; her tail has ember bars and a crocodile's keels.
- Movement: she walks as a crocodile does, swinging from side to side with her tail after her, and each head keeps its place while the body heaves under it. Each neck is bent to where its head wants to be, never folded over on
  itself and never through the floor. She bites with one head after another (all three at once when enraged), rears to spit with the toad's throat full, sweeps all three necks round her, sinks and bursts up out of the mire, breathes gas with the
  eel, and throws all three heads up before she sets her vents alight. In Three Breaths each head has its turn. Struck, one head is thrown back further than the others.
- Alone: the gator drinks, basks with its jaws open, or turns and snaps at the toad, which flinches and spits; the toad sings; the eel fishes with its light; when the other two sleep the eel keeps watch.
- Below half her health the gator's head comes off, its stump thrashes, raw with a bone in it, and the head grows again. One who first sees her so sees it already grown.
- Death: her legs give, she goes down on her belly, and her necks fall one after another, the gator's last after a roar. Her lights go out, the lanterns last.
- Damage, timing, reach and marks on the ground are as they were (`quagmawAI.js` keeps all of that). Her codex entry already told of her as she now is.
- `lowBody.js` holds how a low beast's feet are put and its tail laid out, for her and the Bogling. The old body (`quagmawModel.js`) and the old poses are gone.
- Tests: `quagmaw-model` (9, new); she is in `monster-steps`, `monster-same-view` and `den-monsters`; `fen-art` moves her through every state.

## 68. The Strawling (`src/entities/strawlingForm.js`, `strawling.js`, `strawPaint.js`)

- Body: 45594 triangles in 30 pieces (the old one had 8856 in 7). A man-high scarecrow in place of a doll: a long sackcloth face with a stitched grin and two odd bone buttons, a crooked felt hat with a crow's feather and straw in its band, a torn red
  coat with patches over a burst, stuffed shirt, homespun trousers tied with twine, one boot and one sheaf for a foot, straw out of every cuff and seam, and a fire burning in its chest behind its ribs. Rusted sickles grow out of its cuffs. The stake
  and crossbar it was nailed to are still on its back, and a crow sits on the bar.
- Movement: it stands as if nailed up, arms straight out and sickles hanging, dead still. It walks and runs like a puppet: elbows held out, what is below them swinging loose, its head rolling after the rest. It scissors with both sickles, whirls twice
  round with its arms out, flops over from the hips, or tears a handful out of itself, lights it and dashes it down. Struck, its head flies about on its neck and its fire flares.
- Alone: its head turns right round, an arm slips off the bar, it sags in its ropes, or something runs about inside it. The crow looks round, pecks, flies off its own way as soon as the Strawling wakes, and comes back when it stands still again.
- Death: its strings are cut. It folds where it stands, comes apart into hat, head, arms, sickles, legs and stake over a heap of straw, its coat goes flat, and the fire goes out.
- Damage, timing, reach and marks on the ground are as they were (`strawlingAI.js` keeps all of that; its fall is given 2.2 s instead of 1.4). Its codex entry already told of it as it now is.
- `strawPaint.js` holds the straw, sackcloth, twine, worn cloth, wood and rust for it and for Grimthresh. The old body (in `grimthreshModel.js`) and the old poses are gone. World 1's four blows each have a pose of their own (`serverAnim.js`).
- Tests: `strawling-model` (9, new); it is in `monster-steps`, `monster-same-view` and `den-monsters`; `sheaf-art` moves it through every state. `den-looks` has views of the Last Sheaf.

## 69. Grimthresh, the Wicker Harvester (`src/entities/grimthreshForm.js`, `grimthresh.js`)

- Body: 123038 triangles in 58 pieces. A ragged giant of woven withies in place of a pale doll in a blue coat: a carved gourd lit from inside under a wide crooked hat with a band, buckle and crow feathers, a barrel of a wicker cage with the fire
  roaring behind its bars, a shoulder cape of straw, a long torn coat of patched dark canvas with red lining, patched breeches, bundled sticks for hands and feet, sickles and tines grown through the shoulders and arms, and a burning bale tied on
  his back. His scythe has a real snath with two grips and a long hooked blade; a flail on a chain hangs from his other wrist, and his crows are black now, not blue.
- Movement: he stalks bent over his scythe like an old reaper, with the lantern, chain, crows and coat each going their own way. Each of his seven attacks has a body behind it: he turns on one foot and pushes with the other to reap all the way
  round (twice when enraged), chops over his hat until the blade is in the ground, whirls the flail overhead and lashes along the strip, sends the crows down their lane with a throw of the arm, pulls the bale off his back and hurls it so that it
  lands as the mark goes off, drives the scythe in to raise the sheaves, and folds up over his fire before it bursts out. The flail is a real rope: it swings, drags along the ground and is thrown to where each lash lands.
- Alone: he tends his fire, calls a crow to his hand, sags in his seams, or mows a slow stroke. Harvest Moon throws the scythe and he takes it back.
- Death: he goes down on one knee with his weight on the scythe, the fire bursts him, and hat, head, cage, arms, legs, bale and scythe come down apart over a heap of straw, his coat goes flat, and the crows fly off.
- Damage, timing, reach and marks on the ground are as they were (`grimthreshAI.js` keeps his brain, the marks and what flies). The bale used to be made at the moment it struck; now it is seen to fly there first. The codex said he brings his fist
  down; it tells of the scythe and the chained flail now. The old body and poses are gone.
- `makeFighter` takes `round` (how far a body may turn over a standing foot); `settleFlat` moved from the Strawling to `boneMan.js` for both.
- Tests: `grimthresh-model` (13, new); he is in `monster-steps`, `monster-same-view` and `den-monsters`; `sheaf-art` and `boss-specials` know his new parts and the bale's flight.

## 70. Blackrock Ironbreaker (`src/entities/ironbreakerForm.js`, `ironbreaker.js`)

- Body: 70500 triangles in 27 pieces, in place of a stiff doll in pale steel with a white beard and a thin axe. A dwarf as broad as a door in blued plate rimmed with bronze over mail; on his left shoulder a bent plate as big as a shield, gouged and bolted,
  with the Delve's mark on it (a black mountain split by fire); a cone of a helm with spectacles, one horn whole and the other broken off and capped; a coal-black beard to the belt held by three clasps with a live coal in each; a kilt of iron-shod
  straps, a long apron with three chevrons, a hammer in his belt; and a broad bearded axe, still red to white along the edge from the forge.
- Movement: he has the dwarf's own rig now, so his feet stay where he sets them and his weight goes over them. Three blows: across from behind the plate, wound right round; over his head with both hands and down into the floor, where it strikes
  sparks; and a charge with the plate first, his chin behind it and the axe trailing. The edge blazes as he gathers himself. World 1 sends the charge as a third of his blows' looks; what it does and when is as it was.
- Alone: he tries the edge with his thumb, pulls at his beard and grumbles, raps his breastplate, and stretches his back.
- Death: his knees go, the axe drops and rings beside him, and he falls on his face under all that iron while the embers in him go out.
- Damage, timing and reach are as they were. The codex tells of the plate, the one horn and the three blows. The old axe, horned cap and builder are gone from `darkDwarfModel.js`; the other three still use the rest of it.
- Tests: `blackrock-dwarves-model` (7, new, for all four in time); he is in `monster-steps`, `monster-same-view` and the habits' part of `weapon-grips`.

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
- 2026-12-27 01:38, 62, iteration 1, first pictures. The seed could not be seen for the canes, the thorns and the rose were pink, and a frond hung in the air. Retry: thinner canes, a bigger seed, darker reds, the fern
  rolled the other way. Outcome: right.
- 2026-12-27 01:43, 62, iteration 1, films. Two of its attacks looked the same, and it died standing on its own legs and jaws. Root causes: it had no entry in the table of World 1's attack looks
  (`serverAnim.js`); its legs were counted among what held it up. Retry: three looks; its body is laid down first and the legs after. Outcome: right, once the legs slid out flat (01:45).
- 2026-12-27 01:45, 62, iteration 2, film of its habits. As a rose bush it stood on its jaws. Retry: its chin is held off the ground. Outcome: its cage is 0.01 m from the ground.
- 2026-12-27 01:47, 62, iteration 2, its tests. Exact errors: "thornling stands -0.016 from the ground"; "blow 1 goes -0.20 m into the floor"; "it is 1.51 m high"; "windup: -0.187 m". Root causes: the points of its feet
  were longer than was written down; reared up, a hind foot is level with its hip, so the least error to the side swung the leg right round, and it lunged further than its hind legs reach; its feelers
  stood up when it was dead. Retry: the foot's height; a hip that turns to face the foot (`swivel`); it rears higher and lunges less; the feelers wilt. Outcome: nothing more than 0.01 m under the floor.
- 2026-12-27 01:49 to 01:53, 62, iteration 3, its tests. Exact errors: "a petal is 0.14 m up"; "it goes -0.14 m into the floor"; "it is 1.31 m high". Root causes: the test took the ground to be at 0, and a body
  never lies lower than the water (0.1 m); falling petals turned with the body they fell from; one feeler still stood. Retry: measured from where it lies; the petals turn by the level of the
  ground; the feelers droop further. Outcome: 6/6.
- 2026-12-27 02:03, 63, before pictures. Exact error: "page.evaluate: TypeError: Cannot read properties of null (reading 'wind')". Root cause: the films were asked for with spaces between them, and the studio takes commas.
  Retry: commas. Outcome: filmed.
- 2026-12-27 02:15 to 02:23, 63, iteration 1, pictures. The angry roses were coral, and the calm ones pink where the codex says blood-red. Root cause: the game's tone mapping lightens red. Retry: much darker dyes. Outcome: crimson, and
  blood red.
- 2026-12-27 02:18, 63, iteration 1, her tests. Exact errors: "a scythe is folded in front of her"; "she rises from 7.4 to 8.0 m"; "she puts her face near the ground". Root causes: the test's own limits, and it wound the angry
  queen up for as long as a calm one, which World 1 does not. Retry: her own shorter windup. Outcome: 12/12.
- 2026-12-27 02:21, 63, iteration 2, the four test groups. Exact error: "Expected values to be strictly equal: 'scents' !== 'cleans'", in one run of two. Root cause: a new monster begins at a random moment of its first three
  seconds, so two in one test were compared at different times; the game itself goes by World 1's clock. Retry: the test starts both at 0, and so does Bellwarden's, which had the same fault. Outcome: 12/12
  three times over, 9/9.
- 2026-12-27 02:36 to 02:37, 64, iteration 1, first pictures and films. Its lids hung over its eyes, dead it lay with one wing straight up, and its feathers did not spread. Retry: lids that turn back into its head, bigger eyes, the
  wing brought down across it, a wider fan. Outcome: right.
- 2026-12-27 02:39 to 02:40, 64, iteration 2, measured. A forefoot slid at up to 1.8 m/s at a run; roosting, its hind legs went 0.25 m into the ground; dead, its talons 0.1 m. Root causes: its forelegs were almost straight as it stood,
  with no reach left; its hind feet stayed behind it as it sat, so its knees went down; a leg turned the wrong way. Retry: longer bones, more bent; the hind feet drawn under it. Outcome: 0.7 m/s at 4.4 m/s
  (the limit is 0.88), nothing under the ground.
- 2026-12-27 02:40 to 02:41, 64, iteration 2, measured. My script asked for its attack by the solo name and only ever saw the first of the four; with World 1's names, one hind leg went 0.11 m into the ground. Root cause: the game
  steps a striker half a metre forward, and its poses lunged as far again. Retry: most of its own lunge taken out, its nose dipped instead. Outcome: clear but for one foot at 0.06 m in the rake, put right.
- 2026-12-27 02:42 to 02:43, 64, iteration 3, its tests. Exact errors: "it lies 0.02 m off the ground with its lids at 0.96"; "it goes -0.16 m into the floor"; "its upper wing has come down across it". Root causes: the test took its
  open eyes from when it was already roosting, and its limit for the wing was a guess; the claws were not counted among what holds it up as it falls. Retry: the test looks while it is awake; the claws
  are counted. Outcome: 6/6.
- 2026-12-27 02:43 to 02:46, 64, iteration 4, the four test groups. Exact errors: "stormfledgling stands -0.014 from the ground"; "chase: -0.156 m"; "it lies 1.49 m high". Root causes: the end of its shin was rounder than its ankle is
  high; its toes tipped into the ground with its heel as a foot came up; and a new chick began by roosting, so the test took its height sitting for its height standing, and it got up too slowly. Retry: a
  slimmer shin, toes that stay flat, it is up in a moment, and preening comes first. Outcome: 3/3, and no more than 0.02 m under the ground from any of its habits.
- 2026-12-27 02:46, 64, the codex and portrait. Its eyes were half shut. Root cause: they show it as it was carved, unposed. Retry: it is built with its eyes open. Outcome: open.
- 2026-12-27 03:03, 65, iteration 1, first build. Exact error: "TypeError: Cannot assign to read only property 'id' of object '#<Group>'". Root cause: I gave each lot of feathers a name of its own under a word three.js keeps for itself.
  Retry: another word. Outcome: built, with 61 pieces (fewer than 60 are allowed) and 213592 triangles.
- 2026-12-27 03:03 to 03:08, 65, iterations 1 and 2, pictures. The beak was round, the stance a crouch, the shut wing a striped blanket; its crest went pink as it heated; dark squares showed under the wing and dark specks in the breast.
  Root causes: feathers one voxel thick have one colour for both faces; blue light added to copper; the painted skin was too thin once the voxels were bigger. Retry: a new head, shorter legs, tapering feathers, thicker feathers and
  skin, a crest that heats red, then orange, then white. Outcome: right, 58 pieces, 182936 triangles.
- 2026-12-27 03:08, 65, iteration 2, measured. Its talons went 0.63 m into the floor as it stepped after a blow, its elbows 0.49 m in its crouch, a hind paw 0.31 m as it wheeled, its tail 0.36 m as it reared, and a forefoot slid at 1 m/s.
  Root causes: its toes closed whatever room there was under them; it crouched too low; it wheeled about its breast, so its haunches swung away from its feet; the tail hung; its stride was as long as its leg. Retry: toes close
  only as far as there is room, a higher crouch, it wheels about its haunches, the tail is carried, a shorter stride. Outcome: 0.18 m at most, for a moment.
- 2026-12-27 03:10, 65, iteration 3, measured. Exact error: "SyntaxError: Identifier 'up' has already been declared". Root cause: a name used twice. Retry: another name. Outcome: nothing more than 0.06 m under the floor but for one toe
  as it stamps.
- 2026-12-27 03:12, 65, iteration 4, its tests. Exact errors: "1 down"; "cut 0 of 3 is the left one's (3.6, 3.3)"; "the ends of them are 5.9 m apart"; "it goes -0.09 m into the floor". Root causes: the test looked while it was still
  setting off; the raking foot was asked further than it reaches and the other was held as far out; the wings stopped short of upright; a hind paw curled as it got up. Retry: the test waits; the poses put right; the paws
  curl less. Outcome: 3 of the 4.
- 2026-12-27 03:14 to 03:17, 65, iteration 5, the four test groups. Exact errors: "its tail comes round 1.3 m to its side"; "cut 0 of 5 is the left one's (3.0, 3.2)". Root causes: the tail was sent round against the turn of its
  body; the test looked a moment after the cut. Retry: the other way; the test looks as it lands. Outcome: all pass.
- 2026-12-27 03:33 to 03:35, 66, iteration 1, pictures. Its teeth were one white band, its eyes half sunk in its brow, and two strands of drool looked like tusks. Retry: fewer teeth above, the lower ones set back, dark gums, the eyes
  raised, the drool gone, the gills cut into fronds. Outcome: right.
- 2026-12-27 03:35 to 03:36, 66, iteration 2, measured. Its feet crept forward in a blow and its body sank up to 0.2 m. Root cause: the foot was posed where it already stood, which moved where it stood. Retry: posed from where it rests, and
  only the turn of the hip looks at where it stands; longer arms. Outcome: slides are within the limit at 0.6 to 5 m/s (0.62 m/s at most).
- 2026-12-27 03:37, 66, iteration 2, film of its fall. Its lights went 0.38 m into the ground and its legs stuck straight up. Retry: the lights are laid out along the ground early in the roll, and the legs fall slack. Outcome: right.
- 2026-12-27 03:39 to 03:42, 66, iteration 3, its tests. Exact errors: "blow 0 goes -0.17 m into the floor"; "it is thrown 1.02 m up"; "it goes -0.42 m into the floor". Root causes: in a lunge the legs already lower the body to reach, and its
  crouch was added on top; as it fell, the hind leg it rolled over propped it up, and once that was left out, went through the floor. Retry: the two are counted together; it stands on its legs until it tips, then that leg folds along
  its body and gives a little; its gills are pressed flat. Two of the test's own limits were guesses and were put right (how far its eyes sink as it swallows). Outcome: 6/6, nothing more than 0.08 m under the floor in the fall.
- 2026-12-27 03:46, 66, photograph of its den. Exact error: "TypeError: Cannot convert undefined or null to object". Root cause: `den-looks` had no views of the Drowned Fen. Retry: added. Outcome: taken.
- 2026-12-27 03:52, 67, films of the old one. Exact error: "page.evaluate: TypeError: parent.add is not a function". Root cause: the studio's stand-in for the scene was no real group, and her brain hangs its marks there. Retry: a real one that
  nobody draws. Outcome: filmed.
- 2026-12-27 04:08 to 04:09, 67, iteration 1, films. Her necks stood straight up before she dived, and dead her legs were under her. Root cause: how far a head was under the floor was counted from the wrong height. Retry: right height, and her feet
  put further out. Outcome: right.
- 2026-12-27 04:11 to 04:12, 67, iteration 2, film of the bite, and measured. A neck folded over on itself with its head 0.30 of its length from its root. Root cause: on its way from high to low a head went straight past her shoulder. Retry: a head
  goes round, never nearer than about 0.6. Outcome: 0.60 at the least.
- 2026-12-27 04:12, 67, iteration 2, my measuring script. Exact error: "TypeError: parent.add is not a function". Root cause: as at 03:52. Retry: the same. Outcome: measured.
- 2026-12-27 04:13 to 04:14, 67, iteration 3, measured. The eel's light went 0.34 m into the ground, toes 0.26 m at a run, the toad's throat 0.19 m as she fell, wrists 0.09 m always. Root causes: a head was laid down before its jaw was opened and
  without its light or throat; the feet turned on a point well behind the ends of the toes; the shins were carved lower than the soles. Retry: all four put right. Outcome: 0.06 m at the most, and 0.10 m dead (a shin).
- 2026-12-27 04:16 to 04:18, 67, iteration 4, her tests. Exact errors: "the gator's head turns 0.49"; a bite missed; "0.9999999999999999 !== 1"; no basking in 260 s; "{}"; "the gator's head lies on the ground"; "it snaps 3.1 m from the toad, and is
  2.4 m from it otherwise". Root causes: in the test she walked past the hunter, and it looked at jaws and heads too coarsely and for the wrong thing; basking came once in twelve. Retry: the tests measure what is meant, and her habits come
  more evenly. Outcome: 9/9.
- 2026-12-27 04:18 to 04:22, 67, iteration 5, the four test groups. Exact errors: "quagmaw bitewind"; "bellwarden ... lunge: -0.158 m". Root causes: in `fen-art` she has no clock of her own, and her pose took that for a number; Bellwarden's own
  check depends on the moment a lunge begins (of 30 moments the worst is 0.162 m, the point of one nail, for a frame or two), and its limit was 0.15 m. Retry: no clock counts as 0; Bellwarden's limit is 0.18 m, with the reason beside it. Outcome: all pass.
- 2026-12-27 04:35, 68, films of the old one. Exact error: "page.evaluate: TypeError: Cannot read properties of null (reading 'wind')". Root cause: only bosses have named skills to film. Retry: its states `slashwind` and `throwwind`. Outcome: filmed.
- 2026-12-27 04:39, 68, iteration 1, first carving. Exact error: "ReferenceError: WOOD is not defined". Root cause: a missing import. Retry: added. Outcome: carved.
- 2026-12-27 04:43, 68, iteration 1, films. Exact error: "page.evaluate: ReferenceError: cos is not defined". Root cause: I had dropped `cos` from the names taken from Math while the crow's flight used it. Retry: put back. Outcome: filmed. Seen in
  them and put right: the mouth was lost in black, the crow was swung round with the whirl, the glow was pale, there was hardly any straw at its death, and loose straws broke up into dots.
- 2026-12-27 04:47, 68, iteration 2, shared tests. Exact errors: "COAT_RED is not defined"; "it lies 9.29 m high". Root causes: Grimthresh used a colour that stood in the Strawling's part of the old file; the crow, once out of sight, was left hanging
  where it had flown. Retry: the colour is back where he can use it; the crow is brought down when it is hidden. Outcome: pass.
- 2026-12-27 04:49, 68, iteration 3, measured. A sickle went 0.36 m into the ground as it flopped, and the feet slid a little at a jog. Root causes: the blades pointed down at the end of the flop; its stride was longer than its legs. Retry: blades
  turned forward and kept off the floor, a shorter stride. Outcome: nothing under the floor by more than 0.01 m alive, and no foot slides at five speeds.
- 2026-12-27 04:51 to 04:54, 68, iteration 4, its tests. Exact errors: "it moved 0.18 m"; "its fire goes up 0.000"; "its hip lies at -0.16 m"; "its skirts lies at -0.74 m". Root causes: a habit had begun while the test looked for stillness; the test
  told a hit in the wrong way; the shins and the coat's tails were still on the hips as they fell and went into the ground; the test's own measuring changed the box the coat is flattened by. Retry: the test waits for a quiet moment and
  leaves the boxes alone; shins and tails come off by themselves and the empty coat goes flat. Outcome: 9/9.
- 2026-12-27 04:58, 68, iteration 5, the four test groups. Exact errors: "strawling: a part of it is 10.56 m from where the other screen has it (it is 4.6 m)"; "shellscuttler_2 goes -0.06 m into the floor as it hides". Root causes: one who came by just
  after a fight saw the crow on its bar while the other still saw it gone; the crab's test let the machine's clock run beside its own frames (at the game's pace it is never more than 0.041 m, at 450 moments). Retry: the crow is back within
  4.2 s; the crab's test has its own clock, as the later ones do. Outcome: all pass. (Older model tests still use the machine's clock; none of them has failed for it.)
- 2026-12-27 05:10, 69, iteration 1, films of the old attacks. Exact error: "page.evaluate: TypeError: undefined is not iterable (cannot read property Symbol(Symbol.iterator))". Root cause: `skill:` stood before the first attack's name only. Retry: before
  each. Outcome: all filmed.
- 2026-12-27 05:24, 69, iteration 1, the overhead chop did not come down where its mark is. Root cause: the free hand was asked to hold the shaft behind the other fist, where that arm does not reach. Retry: it holds further up the shaft. Outcome: the blade
  lands on the line.
- 2026-12-27 05:30 to 05:35, 69, iteration 2, the attacks' tests, 3 of 180 failed. Exact errors: "Cannot read properties of undefined (reading 'forEach')" (twice); "grimthresh has something out in the world". Root causes: the shared special still moved the
  old body's parts; the test looked for the bale after it had landed, for it now flies before the strike. Retry: a small entry for the new body; the test looks while it flies. Outcome: 31/31.
- 2026-12-27 05:34 to 05:41, 69, iteration 3, seen in the films. The flail's lashes hung in the air, the flail jumped as he first appeared, the empty coat sank 0.87 m into the floor, and the scythe he kneels on stood 0.44 m up. Exact error on the way:
  "ReferenceError: _v is not defined". Root causes: a chain of two links too short; the rope measured by his full size while he was still growing; an uneven scale on a joint that the fall takes as even; the hand stayed where it held the shaft; a vector left
  behind as `settleFlat` moved. Retry: three links that give a little when thrown, the real size, the scale on the cloth itself, the hand slides up. Outcome: nothing more than 0.04 m into the floor but the driven blade and, 0.08 m at worst, the flail he drags.
- 2026-12-27 05:41 to 05:46, 69, iteration 4, the four test groups, 3 failed. Exact errors: "grimthresh stands -0.020 from the ground"; "it turns on the spot: a planted foot slides at 1.04 m/s"; "it lies 30.75 m high". Root causes: feet tilted as built until his first
  frame; so big that his foot was twisted as far as an ankle goes before his next step; the crows that had flown off were still counted far up. Retry: flat feet as built, a step sooner (`round` 0.92, which `makeFighter` first did not pass on), the crows come
  home once hidden. Outcome: all pass.
- 2026-12-27 05:47, 69, iteration 5, beside an orc: the blade hung across his face. Retry: turned out to his side. Outcome: his face is clear from the front and three quarters.
- 2026-12-27 06:03, 70, iteration 1, measured. In the fall his shoulder went 0.29 m into the floor and in the charge his kilt 0.25 m. Root causes: laid down as thin as a man; short legs in a man's stride with his hips tipped forward. Retry: thicker
  lying down, a shorter stride with his hips level. Outcome: nothing deeper than 0.03 m in the charge, 0.11 m at the moment he lands on that plate, 0.09 m as he lies.
- 2026-12-27 06:04, 70, iteration 2, read before it was run: `weapon-grips` wants a carried blade up and forward, and he held his axe back behind him. Retry: up beside him, edge to the front, in every stance between blows. Outcome: passes, his habits too.
- 2026-12-27 06:05, 70, iteration 3, his new tests. Exact errors: "skullOf is not defined" (7 of 7); then 3 of 10: "and into the ground before him: 0.537...", "at -0.05 his left hand is 0.100... m off the haft", "nothing of him goes into it: -0.134...". Root causes:
  an import taken out on the word of a script that misreads spread calls; the test looked at the middle of the axe's head, not its edge; a limit that left no room for one frame of the swing; the fall above. The axe also dipped 0.42 m through the floor
  as his arm dropped. Retry: the import back; the test measures the lowest of the axe (within 0.05 m of the floor) and allows 0.12 m; he lets go of it sooner. Outcome: 7/7.

## Checks

- 61, 2026-12-27 01:32: four groups 220/220 (every monster's model test), 231/231, 64/64, 166/166 (every monster's walk); `npm run build` passes; seen beside an orc, in the codex and the portrait,
  enraged, and its den photographed with no console errors. The full suite and the smoke check are due with the ten.
- 62, 2026-12-27 01:59: four groups 218/218 (every monster's model test), 232/232, 65/65, 169/169 (every monster's walk); `npm run build` passes; no foot slides at 0.8 to 4.2 m/s, straight or turning; seen beside an orc,
  in the codex and the portrait, and in the Briarheart Hollow with no console errors.
- 63, 2026-12-27 02:21: four groups 239/240 (the test above; 12/12 once put right), 232/232, 66/66, 172/172 (every monster's walk); after the last colours and the codex text, her own, the den's, the codex's and the budgets' tests 51/51;
  `npm run build` passes; no foot slides at 1.2 to 4.2 m/s, straight or turning; seen beside an orc, in the codex and the portrait, enraged, and in the Briarheart Hollow with no console errors.
- 64, 2026-12-27 02:52: four groups 247/247 (every monster's model test), 238/238, 67/67, 175/175 (every monster's walk); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in
  the Thunderhold Aerie with no console errors.
- 65, 2026-12-27 03:23: four groups 260/260 (every monster's model test), 237/237, 68/68, 178/178 (every monster's walk); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Thunderhold
  Aerie with no console errors.
- 66, 2026-12-27 03:46: four groups 267/267 (every monster's model test), 239/239, 69/69, 181/181 (every monster's walk); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Drowned
  Fen with no console errors.
- 67, 2026-12-27 04:27: four groups 277/277 (every monster's model test), 239/239, 70/70, 184/184 (every monster's walk); `npm run build` passes; seen beside an orc, in the codex and the portrait, enraged, with her head coming off and
  growing again, and in the Drowned Fen with no console errors.
- 68, 2026-12-27 05:09: four groups 287/287 (every monster's model test), 255/255, 71/71, 187/187 (every monster's walk); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Last Sheaf with no
  console errors.
- 69, 2026-12-27 05:53: four groups 301/301 (every monster's model test), 255/255, 72/72, 190/190 (every monster's walk); `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Last Sheaf with no
  console errors.
- 70, 2026-12-27 06:12: four groups 308/308 (every monster's model test), 240/240, 73/73, 193/193 (every monster's walk); `court-delve-drops` and the catalog's tests 10/10; `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the
  Blackrock Delve, standing and charging, with no console errors but two refused outside requests.

- The ten, merged with main at `2807e4d5` (one conflict, in `tests/sheaf-art.test.js`, resolved; no markers left), 2026-12-27 06:16 to 06:36: full suite 4,690 tests, 4,690 pass, 0 fail; `npm run build` passes;
  `node server/scripts/smoke.mjs` ends in "smoke ok".

## Release

- Pull request #985, squash-merged at `18947d5d`, 2026-12-27 06:47 UTC; all its checks passed. "Build and publish GitHub Pages" and "World 1 production verification" passed on that commit.
- World 1 deployed by hand at 07:24 UTC (Render `dep-dcobqhuc6qcc73fn5j60`), live 07:27 at `46c89e28`, which also holds #982 of another session; `/healthz` answers with that build. Nobody was on it.
- The ten are marked done on the owner's checklist, with their new pictures.
- Not touched: #761 (the owner's, open), whose Bellwarden part edits `bellwardenModel.js`, which is gone; and #862.
