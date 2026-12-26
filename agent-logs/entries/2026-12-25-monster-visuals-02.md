# Monster visuals, the second ten (11 to 20 of the owner's checklist)

Started 2026-12-25. Branch `claude/monster-visuals-02-179820655816961`, on top of the first ten
(`2026-12-25-monster-visuals-01.md`). The same treatment for each: a new carved body, its own way of moving, a pose for each
blow, for being hurt and for dying, and before and after pictures sent to the owner. They go live once all ten are done.

## Shared parts

- `src/entities/seaGear.js`: what men who went to sea wear (skirts and sleeves of a captain's coat, sash, tricorne, boots,
  cutlass), moved out of `pirateForm.js` so that the other pirates can wear it in their own colours and state. The Pirate's
  geometry is the same to the byte before and after (hash `0ad66f49ba158c70a4774729c9fc9cf5`).
- `src/entities/boneForm.js`: a man's bones on the joints of `manForm.js`: skull, jaw, ribs, spine, hips, long bones, hands, feet.
- `src/entities/boneFall.js`: how bones come apart and settle, by fixed steps from the moment of death so that every screen
  sees the same.
- The studio (`agent-logs/monster-visuals/studio.mjs`) no longer leaves the ghost of a blade hanging in its films.

## 11. Cursed Pirate

- Body: `src/entities/cursedPirateForm.js`, 49,500 triangles. A skeleton in a rotted captain's coat that hangs open on his
  ribs, a bitten tricorne, weed and barnacles, a ship's timber for a left leg, green fire behind his breastbone and in his eyes.
- Movement: `src/entities/cursedPirate.js` over `man.js`. He drops onto the stump and heaves over it, his skull and jaw
  rattle, and he pushes his jaw back in place, tries his timber on the ground or listens out to sea. The combo is a flat cut
  (solo goes on to a backhand and a chop), Grave Smash is two-handed from overhead with the fire in him flaring.
- Death: he sinks onto his folding legs and comes apart, one bone after another, the skull rolling off last.
- `pirateAI.js`: `cursedLight` (wisps, blade light and glow) is now shared by him and the Drowned Deckhand; `kind.apart` in
  `dead`. Off `PIRATE_RIG` in `limbJoints.js`.
- Tests: walks in `monster-steps`; `monster-dice` now compares where the bones are on two screens.

## 12. Cow

- Body: `src/entities/cowForm.js`, 37,000 triangles in 25 pieces (the old one, `cowModel.js`, was 41,836 and is gone). Deep
  barrel, square hips, withers, dewlap, a long head with a heavy-lidded eye, cloven hooves with dewclaws, udder, tasselled tail,
  studded collar, brass bell and ear tag. Three coats as before, better marked: ragged black patches that differ from side to
  side, russet with a white face, fawn with a dark muzzle.
- Movement: `src/entities/cow.js`. Grazing she tears a mouthful, chews it with her jaw going round and moves on; standing she
  chews the cud, looks about, lows, swats a fly off her flank with her nose or stamps one off her belly. She ambles on four
  beats and bolts with a buck, her tail up and her bell flying. Struck down she goes on her knees and over on her side.
- `farmAI.js` keeps what she thinks. `footfall.js`: a pose may have a leg in hand itself (`held`), for the stamp and the buck.
- The studio takes `SECS` and `AFTER`, to film habits that come round only now and then.
- Tests: walks in `monster-steps`.

## 13. Bengal Tiger

- Body: `src/entities/tigerForm.js`, 66,000 triangles in 29 pieces (the old one, `tigerModel.js`, was 77,370 and is gone).
  Heavy in the shoulder and forearm, stripes that fork and close as a tiger's do and are different on each side, white ruff,
  amber eyes ringed in black, long fangs, claws. Shoulder blades, loin and rump are joints of their own.
- Movement: `src/entities/tiger.js`. It strolls with its tail hung in a curve, hunts belly down with its blades riding up over
  its back and its hocks on the ground, and gallops with its back bending. It rakes with one paw and then the other, gathers
  and wiggles its haunches and springs, or rears up and brings both paws down. Half dead it throws up its head and roars, once.
  As it lies about it washes a paw or stretches. `tigerAI.js` keeps what it thinks and the leaf mould it throws up.
- `footfall.js`: a leg may have `toes` (a cat's, a dog's or a bird's hind leg), a joint at the end of the foot on which the
  rest of it leans, and `heels: false` for one that never lands heel first. Everyone else's feet are unchanged.
- `beastMoves.js`: `poseAt` (a run of named poses round a blow) and `glance` for others to use.
- Tests: walks in `monster-steps` (one on its toes is measured at the ball of them).

## 14. Battle Raptor

- Body: `src/entities/raptorForm.js`, 45,900 triangles in 28 pieces (the old one, `raptorModel.js`, was 108,856 in 35 and is
  gone). Lean and long, olive and khaki broken with bark-brown bars, pale plated belly, old red scars, slabs of grey stone with
  spines down its back and shins, ringed amber eye, sickles held up off the ground, and a red fan of a crest that opens.
- Movement: `src/entities/raptor.js`, on a skeleton shared with the T-Rex (`src/entities/theropod.js`): two legs that stand on
  their toes, a neck in two lengths, a tail of four that balances it. Its head snaps from thing to thing; it taps a sickle on the
  ground, sniffs, calls with its crest up; it hunts low with its neck out. It draws back like a snake, bites and worries at what
  it has hold of, or gathers and springs with both feet before it. Half dead it screams once. `raptorAI.js` keeps what it thinks.
- New: `scales.js` (scales in rows for any carved hide). `footfall.js`: `hang`, how far long toes hang down as the foot is
  carried through; 1, as it was, for everyone else.
- Tests: walks in `monster-steps`. No foot slides at 0.5 to 6 m/s; nothing goes under the floor in any blow or in its death.

## 15. Tyrant Rex

- Body: `src/entities/trexForm.js`, 87,300 triangles in 25 pieces (the old one, `trexModel.js`, was 158,074 in 22 and is gone).
  A skull half as big again on a bull's neck, a stone shelf over each ringed amber eye, moss green going to black along a
  studded back, ragged crimson slashes, old claw scars on its flanks, tan jaw and belly, two-fingered arms, column legs.
- Movement: `src/entities/trex.js`, on the raptor's skeleton. Its weight goes over each foot as it comes down, and the ground jumps
  then and not on a clock. It draws its head back, drives its jaws down and tears; rears over on one leg and stamps with the
  other; or turns right round on one foot with its tail held out, so that the tail is on its mark as World 1 lands the blow. It
  roars as it sees prey and again at half health, on its feet or walking. Standing it scents the air or growls low.
- `trexAI.js` keeps the patrol, the prey, the charge and what each blow does in the landing tour.
- `footfall.js`, for everyone: a foot is set down already pointing into a turn, so none twists past its ankle; and a leg lifted
  past the level no longer flips its foot over.
- Tests: walks in `monster-steps` (33 pass). Tests naming the raptor, T-Rex or tiger: 244 pass.

## 16. Timberfang Wolf

- Body: `src/entities/timberWolfForm.js`, 54,700 triangles in 30 pieces (42,292 in 23 before). Long legs, a deep narrow chest and
  a belly tucked up behind it, a ruff in three rows of points, a dark cape torn along its edge over grizzled grey, tawny legs,
  white feet, a long muzzle with fangs past the lip, slanted amber eyes and a black-tipped brush. The hair along its neck and
  withers is a piece of its own, and stands up when it means it.
- Movement: `src/entities/timberWolf.js`. Trots with a level back and a hanging tail; hunting, its head comes down in line with
  its spine and its tail goes out stiff. World 1's blows are three now: it snaps and worries at what it has hold of, springs up
  and hangs on by its teeth, or goes in under the guard with its head on one side. Half dead, it calls the pack. Alone it sits
  down and howls (heard only from near by), reads the ground with its nose, or shakes itself from its head to its tail.
- The pack's brain (`wolfAI.js`) is unchanged. The Giant Snow Wolf keeps its old body and movement until its own turn.
- Tests: walks in `monster-steps`; `timber-wolf` asks for four pads on the ground. Tests naming a wolf, with the steps: 269 pass.

## 17. Grizzly Bear

- Body: `src/entities/grizzlyForm.js`, about 92,600 triangles in 23 pieces (131,542 before). A hump of muscle over the
  shoulders, silver at the ends of its hair there and along its back, near black down its legs, long hair swinging under its
  belly and down the backs of its legs, five ivory claws a foot, a broad dished face with its lip up; one eye is blind, with
  three old claw marks through it, and one ear torn.
- Movement: `src/entities/grizzly.js`. It rolls from shoulder to shoulder with its head low, and charges at a gallop. World 1's
  one blow is three now: it stands to its full height and drops both paws; hooks one paw round from out wide (left or right, the
  same on every screen); or takes hold and shakes. It bellows as it sets off after someone and again when it is half dead. Alone
  it stands up to look and smell about, digs, and shakes out its coat.
- `bearAI.js` keeps its brain for the landing tour, its voice and the weight of its landing; `bearModel.js` is gone, and the
  colours of the pelt and claw drops are in `materialsForest.js`.
- Shared feet (`footfall.js`): a leg can be let out wider to the side (`wide`), a paw can go up past the shoulder, and a body can
  be told at which pace it gallops (`gallops`). Nothing else uses them, and the rest keep the old numbers.
- Tests: walks in `monster-steps`; `grizzly-bear` asks that all four pads are down, that the blow and the paw are the same on
  every screen, and that the slam is down as the wound lands. Tests naming a bear: 158 pass; `monster-steps` for
  the bear at 60 starting points, and for every walker at 9: no failure.

## 18. Desert Scorpion

- Body: `src/entities/scorpionForm.js`, about 40,300 triangles in 36 pieces (11,104 before). A shield of a head with two eyes on a
  mound and three at each corner, seven plates lapping down its back, eight jointed legs with hooks for feet, two arms with
  swollen red-brown pincers half as long as the rest of it, and a tail of five toothed links with a bulb of venom that glows
  between its ribs and a black hooked barb.
- Movement: `src/entities/scorpion.js`. Every foot is planted: two sets of four, turn and turn about, the hips turning to face
  wherever each foot stands. World 1's blow is three: the tail is drawn up, whips down over its head and pumps; one arm (left or
  right, the same on every screen) shoots out, shuts and shakes; or it gets up with both pincers wide and brings them down and
  together. Alone it feels the sand, cleans a pincer in its jaws, or rattles its tail. Dead, it is thrown on its back and its
  legs curl in one after another.
- `scorpionAI.js` keeps its brain for the landing tour; `desertBeasts.js` is gone.
- Shared feet (`footfall.js`): any monster with more than four legs now walks in two sets with a ripple from back to front, and
  shuffles a whole set at a time when it turns where it stands. Two and four legs are as they were.
- Tiger: its forelegs no longer go 0.09 m into the ground when it stretches.
- Tests: `desert-scorpion` (new, 4), a row in `monster-steps`; both pass, and 9 starting points of 9. The four other tests naming
  a scorpion: 38 pass.

## 19. Oasis Crocodile

- Body: `src/entities/crocForm.js`, about 52,000 triangles in 23 pieces (13,454 before). A long flat head with raised eyes and
  nostrils and a jaw that shuts on a row of teeth of every length, a back of keeled plates in rows, two crests down the tail
  running into one, a pale ribbed belly, short bent legs with webbed clawed feet.
- Movement: `src/entities/croc.js`. At rest it lies on its belly, sometimes with its mouth wide open to cool, sometimes lifting
  head and tail to bellow; to go anywhere it gets up and walks high, body swinging against tail, or gallops. In the pool it
  floats with its eyes and back out, legs laid back, the tail driving it. World 1's blow is three: a bite from one side and a
  wrench; a lunge off the ground, jaws first; or a bite and a death roll, right over once. Dead, it rolls on its back.
- `oasiscrocAI.js` keeps its brain for the landing tour; `oasiscrocModel.js` is gone.
- Shared: a monster can say how readily its body comes down for a foot out of reach (`give` in `footfall.js`), and that it is
  not to be tipped as a whole when it speeds up (`level` from its animation); both are off for all others. The codex shows the
  whole length of it (`src/ui/catalog.js`).
- Tests: `oasis-croc` 9 pass (4 new), a row in `monster-steps` (3 pass, and 9 starting points of 9).

## 20. Sand Spine Worm

- Body: `src/entities/sandwormForm.js`, 178,000 triangles in 30 pieces when every ring shows; the rings that are deep in the sand
  are not drawn (111,908 in 10 pieces before). Sixteen plated rings that lap one over the next, larger and smaller copies of
  three carvings, bone spines in iron-grey sockets, a pointed tail; the head is a maw of five petals, each a jaw of its own with
  a talon and rows of fangs, about a red ribbed throat with a tongue. Shut, it is a beak.
- Movement: `src/entities/sandworm.js`. It has no joints: each ring sits on a line and faces along it. As it goes, the line is
  the way it has come, and every ring comes up out of the sand and goes in again where the one before did. Where it fights, it
  is a neck that stands up out of a hole and sways after the hunter. Waiting, it lies half buried and now and then lifts its
  head to look about, or gapes at the sky. Sand is heaped wherever it goes through the ground.
- World 1's blow is three now: a bite from above with a swallow that goes down its body; a slam along the ground; a rake from
  one side right across. Dead, it flings itself up, sways and falls its whole length with its maw open.
- `sandwormAI.js` keeps its brain for the landing tour, whose own moves (bursting out, diving, spewing) have poses here too;
  `sandwormModel.js` is gone. The codex text says what its head is now.
- `studio.mjs`: `STATE` says what a still finds a monster doing.
- Tests: `sandworm` 8 pass (new); with `oasis-croc`, `monster-steps` and `desert-scorpion`, 66 pass.

## Failures

(Times in this section were written from memory and are approximate. Where one was later than the commit that holds it, it was
changed on 2026-12-26 to "by" that commit's time.)

- 2026-12-25 14:20, Cursed Pirate, iteration 1. Approach: the fire in him goes out with `smooth((u - 0.3) / 0.35)`. Result: a
  green streak out of his chest in the death film. Cause: `smooth` is not held to 0..1, so the scale ran far below zero.
  Retry: `ramp`, which is. Outcome: fixed.
- 2026-12-25 14:35, Cursed Pirate, iteration 1. Approach: his hips sink before his legs let go. Result: `dead foot1 -0.21@0.47`
  in the floor check. Cause: the legs sank with them. Retry: they fold by as much as he sinks. Outcome: nothing under the floor.
- 2026-12-25 14:40, Cursed Pirate, iteration 2. Approach: the length of his leg read each frame while it folds. Result: `it lies
  at NaN m`. Cause: once a foot has let go its place is no longer from the knee. Retry: read once, as he dies. Outcome: fixed.
- 2026-12-25 14:45, Cursed Pirate, iteration 3. Approach: `monster-dice` compared the bones exactly after 0.2 s of life.
  Result: `the bones fly the same way` failed by about 4 mm. Cause: he was still easing out of the pose he was made in, which
  is not shared; measured alike on both screens after 3 s. Retry: 5 s of life, and within 1 mm. Outcome: passes.
- 2026-12-25 14:20, Bengal Tiger, iteration 1. Approach: its forepaws reach 0.7 m forward while the body goes 0.4 m forward and
  up. Result: `blow0 foot1 -0.12@0.00` and the tail under the floor. Cause: the planted feet could not be reached, so the body
  was brought down 0.4 m and the raised paw with it. Retry: it goes lower and less far. Outcome: nothing under the floor.
- 2026-12-25 14:25, Bengal Tiger, iteration 2. Approach: hind toes tipped about the ankle as it springs. Result: monster-steps
  `windup: -0.096 m`. Cause: tipping about the ankle drives the toes into the ground. Retry: about the ball of the toes. Outcome:
  passes.
- 2026-12-25 14:28, Bengal Tiger, iteration 3. Approach: one first seen in the middle of a blow takes its pose at once. Result:
  `attack: -0.289 m`. Cause: feet that had not stepped yet pulled the body down. Retry: it comes into the pose over 0.4 s and
  does not fly. Outcome: passes.
- 2026-12-25 14:35, Bengal Tiger, iteration 3. Approach: carved to a live cat's proportions. Result: beside the old one it looked
  slight. Cause: seen from above, thin legs and a small head read as a leopard. Retry: limbs a quarter thicker, head and paws
  bigger, stripes broader, mouth open. Outcome: heavier than the old one and still a cat.
- 2026-12-25 14:30, Cow, iteration 1. Approach: loft rows given from the top down. Result: `TypeError: Cannot read properties of
  undefined (reading '1')` in `loft`. Cause: it wants them in rising order. Retry: `tube` sorts them. Outcome: carved.
- 2026-12-25 14:32, Cow, iteration 1. Approach: forelegs hung from the elbow, just long enough to reach the ground. Result: a
  planted foot slid at 1.4 to 3.6 m/s and her body sank 0.19 m. Cause: no length left over to stride with. Retry: hung from the
  shoulder blade as a cow's are, and a shorter stride. Outcome: 0.00 to 0.33 m/s up to her full speed.
- 2026-12-25 14:32, Cow, iteration 2. Approach: her hind feet stay planted as she bucks. Result: `0.341 m off a slope`. Cause: the
  buck lifts her quarters higher than her legs reach. Retry: the pose takes the hind legs in hand and throws them out behind.
  Result: `chase: -0.103 m`, a hoof driven into the ground as it left it. Retry: the hock folds first. Outcome: passes.
- 2026-12-25 14:34, Battle Raptor, iteration 1. Approach: the shake of its head after a bite is `worry * sin(hit?.s * 46)`.
  Result: the studio printed `NaN,NaN,NaN m` and an empty picture. Cause: 0 times NaN with no blow running. Retry: only while it
  bites. Outcome: fixed.
- 2026-12-25 14:36, Battle Raptor, iteration 1. Approach: carved to a live raptor's proportions. Result: slight beside the old one
  and its crest in splinters. Retry: a third wider, head half as big again, the crest's ribs set out as one fan. Outcome: holds
  its own beside the old one and an orc.
- 2026-12-25 14:40, Battle Raptor, iteration 2. Approach: its toes hang as a tiger's do as a foot is carried through. Result:
  `chase foot0 -0.15`. Cause: they are 0.4 m long. Retry: `hang` 0.3 and a higher step. Outcome: nothing under the floor.
- 2026-12-25 14:43, Battle Raptor, iteration 2. Approach: legs turned to set angles as it dies. Result: `foot1 -0.61` under the
  floor. Cause: they straightened while its hips sank. Retry: its feet stay planted until it is a fifth of the way over, then it
  tucks them. Outcome: nothing under the floor, on either side.
- 2026-12-25 14:50, Tyrant Rex, iteration 1. Approach: the raptor's build made larger. Result: lighter than the old one and too
  like the raptor. Retry: skull a third bigger, trunk and legs a fifth thicker, legs green, brow horns laid back. Outcome: heavier.
- 2026-12-25 14:51, Tyrant Rex, iteration 1. Approach: jaws driven down 0.36 rad with the neck out. Result: `jaw -0.57@0.10` under
  the floor in its bite and -0.49 in its charge. Cause: the bigger skull reaches lower. Retry: shallower. Outcome: clear.
- 2026-12-25 14:52, Tyrant Rex, iteration 2. Approach: feet planted as every monster's are. Result: monster-steps `it turns: a
  planted foot slides at 0.84 m/s`. Cause: at so slow a stride it turns 1.1 rad over one foot, and the ankle gives only 0.7.
  Retry: lift that foot sooner. Result: the same, the other being in the air. Retry: every foot is set down turned toward where
  the body will face in the middle of its stand. Outcome: 33 of 33 pass.
- 2026-12-25 14:54, Tyrant Rex, iteration 2. Approach: foot lifted 0.72 m of the model in the stomp. Result: its toes turned over
  between two frames. Cause: `poseFoot` read the thigh's angle from Euler angles, which are given the other way about past the
  level. Retry: read for that. Outcome: smooth, in the raptor's leap as well.
- 2026-12-25 15:00, Timberfang Wolf, iteration 1. Approach: black, white and orange-tawny coat. Result: a wild dog with a
  badger's face. Retry: every ramp brought toward grey, the flank's tawny band and the bars on its brow taken out, legs longer,
  brush fuller. Outcome: a grey wolf.
- 2026-12-25 15:03, Timberfang Wolf, iteration 1. Approach: feet lifted 0.18 of the leg at a run. Result: a hind knee came up
  through its back. Retry: 0.13, and shorter strides. Outcome: clear, and its slide at 4.6 m/s went from 0.20 to 0.00 m/s.
- 2026-12-25 15:08, Grizzly Bear, iteration 1. Approach: a narrow hump, orange browns. Result: a camel's back, and the wrong
  bear. Retry: a broad hump that runs down into the back, greyer browns, thicker legs. Outcome: a grizzly.
- 2026-12-25 15:10, Grizzly Bear, iteration 1. Approach: paws sent up and out for the slam and the hook. Result: they stopped at
  the chest. Root cause: `bendLeg` held every leg to 0.8 rad to the side, and took a foot above its joint for one below. Retry:
  `wide`, and a reach that goes on round. Outcome: paws at its head in the slam, an arm straight out in the hook.
- 2026-12-25 15:17, Grizzly Bear, iteration 2. Approach: a round milky eye and pink scars. Result: a flat white block, more clown
  than killer. Retry: a heavier brow, narrower eyes with a lid, darker and thinner scars, a longer muzzle in creases. Outcome:
  reads as a snarl.
- 2026-12-25 15:22, Grizzly Bear, iteration 3. Check: `monster-steps`, one run in about nine. Exact error: "it turns on the spot: a
  planted foot slides at 1.31 m/s". Root cause: one that turned about on the spot still counted as at rest, so it got up on its
  hind legs or began to dig in the middle of it. Retry: `carriage` calls nobody still who is turning, for every beast. Outcome:
  60 starting points of 60 for the bear, 9 of 9 for every other walker.
- 2026-12-25 15:32, Desert Scorpion, iteration 1. Approach: arms folded in front of the face, pincers in the colours of the body.
  Result: one brown heap at the front. Retry: arms carried wide and forward, pincers red-brown. Outcome: reads at a glance.
- 2026-12-25 15:36, Desert Scorpion, iteration 1. Check: lowest point through each blow. Result: a folded pincer 0.38 m under the
  floor. Root cause: a joint turned about an arm that is tipped up goes down as it folds. Retry: folded arms are carried level,
  the wrist levelled against the body. Outcome: clear.
- 2026-12-25 15:44, Desert Scorpion, iteration 2. Same check. Result: hind feet 0.14 m under as it gets up. Root cause: the hip
  was turned toward the foot without the pitch of the body, and `bendLeg` held what was left over to 0.8 rad. Retry: the foot is
  found in the body's own space, and the leg let out to 1.5. Outcome: 0.05 m at the worst.
- 2026-12-25 16:02, Desert Scorpion, iteration 3. Check: its new tests, whose result was not looked at before the commit
  `8cbb0b86`. Exact errors: "0 down" (feet, as it sets off and at a run) and "down to 0.86 m" (the sting). Root cause: at a run
  a foot stood for 0.36 of its stride, as a dog's does, and the second set was lifted before the first was down; the other test
  measured the joint and not the point of the barb. Retry: it stands for 0.6 and steps quicker, one set waits for the other, and
  the point is measured. Outcome: 4 of 4 pass, 9 starting points of 9, never fewer than three feet down.
- 2026-12-25, Oasis Crocodile, iterations 1-4. `monster-steps`: "a planted foot slides at 2.09 m/s", "idle: -0.113 m", "it lies
  1.09 m high". Causes: its body was centred on its hips and not on where its feet rest, so its front legs were at full
  stretch; its toes were given as half as long as they are carved; the shared lean when speeding up put its tail 0.2 m into the
  ground; its legs went straight on the way to being laid back. Each put right in turn; the limit for what lies dead on its back
  is now 0.8 m for one that lies on its belly all day. Outcome: 3 pass.
- 2026-12-25 16:01, Sand Spine Worm, iteration 1. Filming its death. Exact error: "TypeError: w.landAt is not a function". Root
  cause: the studio's stand-in world had no lands, which only this monster asks about. Retry: it has now. Outcome: filmed.
- 2026-12-25 16:20, Sand Spine Worm, iteration 2. Its new tests. Exact errors: "waiting: ring 1 is 1.28 m from the one before";
  "it rears high"; "blow 2 at 0.02: the heads are 1.49 m apart". Root causes: on its first frame the body was sized by a scale
  the game had not set yet (a real fault, put right); the test set the blow's number in the wrong place; and it compared two
  frame rates at moments that one of them never draws. Retry: each put right. Outcome: 8 pass.
- by 2026-12-25 16:57, the second ten together, iteration 1. Check: the whole suite on current main. Exact errors: "tiger.attack ...
  crack, debris, plume" twice on one screen and once on the other; "timberwolf.attack slashArc (0).1: 0.174 and 0.354";
  "Cannot read properties of undefined (reading 'legs')" (`limb-joints`). Root causes: what a monster does of its own accord was
  drawn from `m.phase`, which on World 1 is counted from how long a screen has seen the monster in its state, so two hunters saw
  it look about, scratch and gape at different moments (15 of the 20 finished ones, ten of them live); and the crocodile was
  still on the list of bodies whose limbs are cut, though its own feet are carved. Retry: `ownPhase` in `monsterDice.js`, from
  the monster's id, for all thirteen bodies that asked; the crocodile is off the list. New test `monster-same-view`: 23
  monsters, two screens that came at different times (15 of the first 20 fail without the change). Outcome: 23 pass.
- by 2026-12-25 16:57, same run. "sunlessduke: every attack it has" failed once: the test lets the server choose its attacks by
  chance and one did not come up. Nothing here touches it; 12 of 12 passes alone. Left as it is.

## Checks before the release

- 2026-12-25, on `039fba14` (or its parent, which differs in white space): `npm test` 3840 of 3840 pass; `npm run build` ok;
  `node server/scripts/smoke.mjs` ok; all ten looked at in a guest world, with no page errors.

## Release status

- Pull request 934, checks passed (test-and-build, verify), squash merged as `737ada2718739a35e22e3455a348a50bbb57a74b` at
  16:57 UTC on 25 December 2026.
- Build and publish GitHub Pages: success (16:59 UTC). World 1 production verification: success (17:17 UTC).
- World 1 deploy, since `src/data/catalog.js` changed: `dep-dcngnsrtqb8s73d1irbg`, asked for at 17:00 UTC on 25 December and
  started at 00:36 UTC on 26 December, after a restart of the session had cut off the first request. Live: `/healthz` answers
  with build `737ada271873`.
- No edge function or migration.
