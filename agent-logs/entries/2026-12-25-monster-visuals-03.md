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

## 24. Keep Warden

- Body: `src/entities/keepWardenForm.js`, 103,908 triangles (the old one was a grey copy of the old Demon Knight). Half of the
  Demon Knight and half of the Holy Knight, cut along a ragged seam and held by a weld and iron staples: black iron, horns and
  fire on the side of the sword, white plate, gold and blue light on the side of the hammer. A stone with a rune of the
  Monster Gate is let into his breastplate, a rag of a white knight's cape hangs from one shoulder, his tabard is sewn from
  two, the keys of both keeps swing at his belt, and the ash of the field is on him. His weapons are the sword and the hammer he
  drops (Ashen Brand, Fieldwarden Balance).
- Movement: `src/entities/keepWarden.js`. A weapon in each fist (`second` in `fighterMoves.js`: the shield's place holds a weapon, kept
  out of the ground, and the fist turns with it). World 1 picks one of three blows: the sword across, the hammer down, or both
  flung wide and shut like a gate. The landing tour's rush, smite and hellfire have poses. The fire rises with the sword and
  the light with the hammer. Left alone he looks from keep to keep, weighs one weapon against the other, or knocks them together.
- Death: he kneels, the weld burns through, and each half falls to its own side (`boneFall.js`: a piece may now come off
  another that is already down, and a big one touches the ground where it is carved to).
- Put right on the way: the Demon Knight's fallen sword lay on its edge, and the sparks that gather on the Holy Knight's hammer
  were red instead of gold.
- Off the knights' list in `limbJoints.js`. Nothing in the game uses the old Demon Knight's body now but the throne guards' parts.
- Tests: `keep-warden-model` (new, 4 tests); he walks in `monster-steps`, and is in `monster-same-view` and `weapon-grips`.

## 25. Lesser Demon

- Body: `src/entities/lesserDemonForm.js`, 33,964 triangles (59,620 before). Starved and long-armed: red hide over its ribs,
  burnt to soot at the hands, the shins and the end of the tail with embers in the cracks, a mark burnt into its breast, bone
  spurs down its spine, ridged horns swept back with the right one broken off, a torn ear, an iron ring in the other, two long
  fangs, hocked legs on three clawed toes, a barbed tail, a rag of sacking. Its shackles are riveted, with hot runes in them.
- Movement: `src/entities/lesserDemon.js`. Bent over on its toes about its business, bent right down at a run. World 1 picks
  one of three blows, from either hand by turns: a rake down over the shoulder, both hands across, or the chain swung round its
  head and brought down. It shrieks with its arms wide as it catches sight of a hunter. Left alone it sniffs the smoke,
  wrenches at a shackle, or hones its claws on the rock. The fire in it breathes, flares as it draws back and goes out in death.
- Its chains are real ones: `src/entities/chainHang.js` hangs each from its shackle as a run of points that fall, swing, lie on
  the ground and are dragged. The shackles slip toward the elbow with an arm up. The Greater Demon can have the same.
- Death: flung back, its legs fold, it goes over on its side and curls up, and burns away.
- The Greater Demon still has the old body until its turn; `demonAI.js` sends each to its own. The bestiary's words follow.
- Tests: `lesser-demon-model` (new, 8 tests); it walks in `monster-steps` and is in `monster-same-view`; the old rig's tests in
  `demons` now hold the Greater alone.

## 26. Dark Elf Scout

- Body: `src/entities/darkElfScoutForm.js` over a dark elf that the Rogue and the Mage will share (`src/entities/elfForm.js`),
  49,400 triangles. Lean and long in the leg where he was an orc's body squeezed narrow: a narrow face with slanting lit eyes,
  a stroke of paint under each and a mark on his brow, long ears with gold in them, silver hair in a gold band with a tail that
  swings. A wolf's pelt on one shoulder with its paw hanging down, gilded steel lapped on the other, a leather jerkin with
  knives in the strap, a scarf, his bedroll, a violet cloak, a kilt of pelts and pointed boots. His blade is a crescent as long as
  his arm, its inner edge lit jade.
- Movement: `src/entities/darkElfScout.js` on `src/entities/elfRig.js` and `src/entities/darkElves.js`. Low and on the balls of
  his feet. World 1 picks one of three cuts: down from overhead, up and across him, or a thrust from almost on the ground. The
  jade edge and his eyes blaze as a cut gathers. Left alone he crouches to read the ground, listens, or turns the blade in the
  light. His cloak, hair and ears move with him.
- Death: his knees give, he goes down on his face, his cloak settles over him, the blade rings beside him and the light goes out.
- He is off the warband's rig (`limbJoints.js`); the bestiary's words now tell his cuts apart.
- Tests: `dark-elves-model` (new, 4 tests); he is in `monster-steps`, `monster-same-view` and the long watch of `weapon-grips`.

## 27. Dark Elf Rogue

- Body: `src/entities/darkElfRogueForm.js` over the shared elf, 45,552 triangles. A deep hood edged with gold with a violet stone at
  its peak, silver swept back from his temples and two silver plaits, a crimson mask with lit eyes over it, a scarf, a black jack
  with crossed straps of phials and spikes, blackened steel on his shoulders, forearms, knees and shins with gold rims, a coat
  cut to the calf and lined with crimson, and a hooked dagger with a violet edge in each hand.
- Movement: `src/entities/darkElfRogue.js`. Bent low between two blades. World 1 picks one of three: both from wide open to
  crossed; right round in the air with both out; or up with both overhead and straight down. Left alone he looks over each
  shoulder, hones one blade on the other, or tries the point. The two ends of his scarf are real links that hang, flap as he
  walks and stream straight out as he runs (`stream` in `elfRig.js`; `leap` there takes him off the ground).
- Death: flung on his back, both daggers ring down either side of him, the ends of the scarf thrown up past his head.
- He is off the warband's rig. `dropHeld` in `fighterMoves.js` can now drop a second weapon. The bestiary's words tell his blows apart.
- Tests: `dark-elves-model` (6 tests now); he is in `monster-steps`, `monster-same-view` and the long watch of `weapon-grips`,
  which now looks at both weapons of whoever has two. That found the Keep Warden's hammer a hair short of the owner's rule (forward
  0.40) in two of his habits; both are put right.

## 28. Dark Elf Mage

- Body: `src/entities/darkElfMageForm.js` over the shared elf, 51,850 triangles with his shards. A branching gold crown, silver hair to
  the waist, a bare face with lit eyes, a velvet mantle with a standing collar, a horned skull on one shoulder and raw crystal
  growing from the other, wide lined sleeves, a robe to the ground with a panel of lit runes, a book and a scroll at his belt, and a
  tall staff whose crystal sits in two gold and two silver claws. Three splinters of the same crystal go slowly round him.
- Movement: `src/entities/darkElfMage.js`. Upright, in short steps, the staff beside him. World 1 picks one of two casts: the
  bolt gathers over his raised palm and is flung, or over the staff held high in both hands and is loosed as it comes down level. The
  shards rush in to the light as it gathers and burst out as it goes. Left alone he turns a shard over his palm, bows his head to the
  staff, or writes in the air. World 1's shot, its damage and its timing are as they were.
- Death: down on his knees and over on his face; the staff falls from his hand and the shards drop where they were and bounce.
- Shared: a skirt can be a `long` robe (`drape.js`): it goes over the knee and the ankle of each leg, hangs straight down from a knee
  that is ahead, and gathers on the floor in a crouch (`gatherRobe`). For the other robed ones on the list.
- He is off the warband's rig; the bestiary's words tell his casts apart. The old elf bodies in `darkRaiders.js` go when the last
  of the three dark dwarves there is rebuilt.
- Tests: `dark-elves-model` (8 tests now); he is in `monster-steps` and `monster-same-view`.

## 29. Dark Dwarf Warrior

- Body: `src/entities/darkDwarfWarriorForm.js` over a shared dwarf, `src/entities/dwarfForm.js` (bones, skin, face, jaw, beard, boots,
  belt and metals, for the Cannoneer and the Hunter as well); 64,658 triangles. Black iron riveted with brass, red enamel on his breast,
  shoulders, elbows and knees, a black pelt round his neck, mail and a red apron, a horned helm with a tall red crest, a silver beard
  in three plaits that lies out over his breastplate, and a great hammer with a rune alight on each face.
- Movement: `src/entities/dwarfRig.js` (beard, shoulder iron) and `src/entities/darkDwarfWarrior.js`. He carries the hammer in both
  hands, about the middle of the haft, up and forward. World 1 picks one of three blows: over his head and into the ground, across him
  from the hip, or up off the ground. The runes blaze and spit sparks as he gathers. Left alone he strokes his beard, beats his
  breastplate or hefts the hammer. World 1's blow, its damage and its timing are as they were.
- Death: over on his back, arms wide; the hammer falls beside him and its runes go out.
- `darkElves.js` is `darkFolk.js` now and holds the dwarves too. His old body is out of `darkRaiders.js`; the rest goes with the Hunter's.
- `agent-logs/monster-visuals/fitpose.mjs`: finds the arm's angles for a two-handed stance, both hands on the haft and no arm in the body.
- Tests: `dark-dwarves-model` (5 tests, new); he is in `monster-steps`, `monster-same-view` and `weapon-grips`, and out of the tests of
  the old rig (`dwarf-visuals`, `limb-joints`, `orc-warband`).

## 30. Dark Dwarf Cannoneer

- Body: `src/entities/darkDwarfCannoneerForm.js` over the shared dwarf; 72,616 triangles. A gunner black with soot: a quilted jack and a
  scorched leather apron, bare arms, leather shoulders ribbed with brass, a keg of powder on his back, charges on a belt across him, a
  net of shot at his hip, goggles that shine, a miner's lamp on a horned helm, and lit slow-match wound into a forked red beard. His
  cannon is a bronze and iron mouth on a pole, with teeth round it, eyes behind them and fire in the slots of its sides.
- Movement: `src/entities/darkDwarfCannoneer.js`. Both hands on the pole. World 1 picks one of two shots: from the hip, or up beside his
  cheek. Either throws the mouth of it up and him back on his heels. Left alone he looks along the barrel, shakes his powder by his ear or
  hitches the cannon up. His match smokes. World 1's shot, its damage and its timing are as they were.
- Death: onto his knees and his face, the keg uppermost; the cannon falls beside him and its fire goes out.
- `fitpose.mjs` can hold a gun with its back up (`top`).
- Tests: 1 more in `dark-dwarves-model`, and he is in the others there; he is in `monster-steps` and `monster-same-view`, and out of the
  tests of the old rig (`dwarf-visuals`, the last of `orc-warband`).

## Checks

- 2026-12-26 00:37, after 21: `snow-yeti-model`, `monster-steps`, `monster-same-view`, `monster-blows`, `limb-joints`,
  `ice-den`, `frozen-throne-art`, `weapon-rig`: 249 pass, 0 fail.
- 2026-12-26 01:00, after 22: `demon-knight-model`, `monster-steps`, `monster-same-view`, `monster-blows`, `limb-joints`,
  `weapon-grips`, `server-anim`, `monster-dice`, `pirate-cove`, `mg-slice`, `mg-sys`, `throne-halls`, `daggers`: all pass. The whole suite, build and smoke run once the ten are done.
- 2026-12-26 01:12, after 23: `holy-knight-model`, `demon-knight-model`, `monster-steps`, `monster-same-view`,
  `monster-blows`, `limb-joints`, `weapon-grips`, `server-anim`, `monster-dice`, `pirate-cove`, `mg-slice`, `mg-sys`,
  `throne-halls`, `daggers`: all pass, 0 fail.
- 2026-12-26 01:26, after 24: `keep-warden-model`, `weapon-grips`, `monster-same-view`, `limb-joints`, `holy-knight-model`,
  `demon-knight-model`, `monster-steps`, `monster-blows`, `server-anim`, `monster-dice`, `mg-slice`, `mg-sys`, `throne-halls`,
  `daggers`, `rare-procs`, `pirate-cove`: 340 pass, 0 fail.
- 2026-12-26 01:47, after 25: `lesser-demon-model`, `demons`: 18 pass, 0 fail; all `monster-*`, `server-anim`, `catalog*`,
  `snow-yeti-model`, `strike*`, `blow*`, `admin-content`, `material-models`: 287 pass, 0 fail.

- 2026-12-26, after 26: `dark-elves-model`, `orc-warband`, `weapon-grips`, `monster-steps`, `monster-same-view`: 109 pass, 0 fail;
  `monster-blows`, `limb-joints`, `server-anim`, `monster-dice`, `catalog*`, `strike*`, `blow*`, `admin-content`, `daggers`,
  `orc-warlock`: all pass, 0 fail.

- 2026-12-26 02:10, after 27: `dark-elves-model`, `orc-warband`, `weapon-grips`, `keep-warden-model`, `monster-steps`,
  `monster-same-view`: 119 pass, 0 fail; `monster-blows`, `limb-joints`, `server-anim`, `catalog*`, `strike*`, `blow*`, `admin-content`,
  `daggers`, `monster-dice`, `orc-warlock`: all pass, 0 fail.

- 2026-12-26 02:20, after 28: `dark-elves-model`, `orc-warband`, `weapon-grips`, `keep-warden-model`, `monster-blows`, `limb-joints`,
  `server-anim`, `monster-dice`, `monster-steps`, `monster-same-view`: 297 pass, 0 fail; `catalog*`, `strike*`, `blow*`,
  `admin-content`, `daggers`, `orc-warlock`, `demon*`, `holy*`: 41 pass, 0 fail.

- 29, 2026-12-26 02:40: `dark-dwarves-model` 5, `limb-joints` 7, `monster-steps` 72; `weapon-grips`, `dwarf-visuals`, `orc-warband`,
  `dark-elves-model` 24; `monster-same-view`, `monster-blows`, `server-anim`, `monster-dice`, `catalog*`: all pass. Nothing of him goes
  more than 0.05 m under the ground in a blow, and nothing in his death.

- 30, 2026-12-26 02:52: `dark-dwarves-model` 6, `orc-warband`, `dwarf-visuals`, `limb-joints` 18, `monster-steps` 75,
  `monster-same-view` 33, `monster-blows`, `server-anim`, `monster-dice` 165, `catalog*`, `weapon-grips`, `dark-elves-model` 13: all
  pass. Nothing of him goes under the ground in a shot or in his death.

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
- 2026-12-26 01:22, Keep Warden, iteration 1. His new tests. Exact errors: "idle: up 0.8349432717869497, forward
  0.19959368895438082"; "hip lies on the ground: 0.1979166402176334, 1.3401656923887737"; and the hammer 0.17 m under the ground
  as he kneels. Root causes: one habit held the hammer upright; each fallen half still rested on the corners of its boxes and
  on a shoulder cap that had already come off it; and nothing kept the hammer up in the kneel. Retry: the habit's hammer tipped
  forward, a half measured anew by its carving when something comes off it, its arm folded in, and the hammer kept off the
  ground. Outcome: all pass. (The test world's ground is at 0.1 m, so its heights are now measured from there.)
- 2026-12-26 01:40, Lesser Demon, iteration 1. Films, then its new tests. What was wrong: at a run its chains swung up past its
  shoulders; dead, it lay propped 0.35 m up on one hand; its hand stopped 0.35 m short of the shackle it wrenches at. Root causes: the
  links did not rub on each other, so a swing never died down; the arm it falls on pointed into the ground; the grip was
  guessed. Retry: friction from link to link and a smaller swing of the arms; the arm laid along the ground; a search for the
  arm's angles (0.02 m off now). Exact test errors: "chase 1.5: its end drags: 144 of 240", "its skin burns as a warning", "gone: 1".
  Root cause: the tests asked for the wrong things (at speed the end trails in the air, the glow is stored in linear light, and
  a body with loot on it stays). Retry: the tests put right. Outcome: all pass.
- 2026-12-26, Dark Elf Scout, iteration 1. Pictures, then films. What was wrong: his mouth and eyes were lost in the dark of his
  face, and dead his cloak stood up off him like a board. Root causes: the brows were carved over the eyes and the skin was a
  ramp too dark; the cloak was sent back to where it hangs on a man who stands. Retry: finer face, brows higher, eyes larger,
  the cloak let down onto him. Outcome: both read right; all tests pass first time.
- 2026-12-26 02:00, Dark Elf Rogue, iteration 1. Pictures, films, then tests. What was wrong: the mask looked like an open mouth;
  the hood stood up like a slab; his whirl did not turn him; the ends of his scarf went 0.6 m into the ground as he fell. Exact
  test errors: "then crossed: -0.7139817434290776,-0.2733806145193284 -0.7028071334474164,-0.33648225210654803"; "darkelfrogue: his
  kneeR is on the ground (0.6002623291662005)"; "keepwarden m1 at 10.8 s: up 0.73, forward 0.40". Root causes: folds painted dark in
  the middle of the mask; the crown too high; `monsters.js` sets the root's turn itself each frame; the scarf hung toward the
  ground under him; the left arm stopped short of the middle; the test asked a man on his back for flat knees. Retry: all put
  right, the spin handed over as `m.spun`. Outcome: all pass.
- 2026-12-26 02:05, 28, first film: his knees and feet came through the robe as he walked, and its hem went 0.09 to 0.18 m under the
  ground in a crouch. Root cause: skirts sway with the thigh only and keep their length. Outcome: `long` robes in `drape.js`.
- 2026-12-26 02:07, 28: "SyntaxError: Identifier '_p' has already been declared" in `fighterMoves.js`. Root cause: a new name already
  taken further down. Outcome: renamed; the film from before it was thrown away.
- 2026-12-26 02:09, 28: the shards ended 0.36 m under the ground in his death. Root cause: they hang on the model, which turns as he
  goes over. Outcome: they fall in the ground's space and are put back into the model's.
- 2026-12-26 02:14, 28: "nothing of him goes into it: -0.461" for the light he throws, out of sight and left where it was; it goes
  with his hips now. Then "-0.124" for the crystal on his shoulder: it follows the arm less as he lies.
- 2026-12-26 02:20, 29, first pictures: his beard was inside his breastplate, his knee plates came through the mail, and his left hand
  was 0.3 to 0.6 m off the haft in every blow. Root causes: the beard hung straight from his chin; the mail reached below the knee; he is
  too broad for the angles that suit a man. Retry: the beard carved to lie out over the breast and kept from swinging into it, the mail
  cut above the knee, and a search over the arm's angles. Outcome: within 0.1 m of the haft in every frame.
- 2026-12-26 02:28, 29, the same: the first angles found ran his left arm through his belly. Root cause: the search did not know where his
  body was. Retry: the search keeps both arms out of his trunk. Outcome: clear of it but for a graze in two drawn-back blows.
- 2026-12-26 02:33, 29, new tests. Exact errors: "blow 0 at -0.03: and -0.04364314456949692 m along it"; "what he held lies flat:
  0.7066666579246523". Root causes: his left hand slid up to his right in the swing; the hammer came to rest on edge. Retry: the hand kept to
  its part of the haft; the hammer turned as it falls. Outcome: all pass.
- 2026-12-26 02:36, 29, `limb-joints`. Exact errors: "darkdwarfwarrior front foot -0.5594064399085131"; "hand 0". Root cause: they test the old rig,
  which he is off. Retry: the corsair stands in for him there. Outcome: 7 pass.
- 2026-12-26 02:38, 29, films. Exact error: "Error: Port 4962 is already in use". Root cause: two film runs drew the same number out of 90.
  Retry: out of 4,000. Outcome: both ran.
- 2026-12-26 02:43, 30, first pictures. Exact error: "TypeError: Cannot read properties of undefined (reading '0')". Root cause: the smoke
  of his match asked each puff for a number it does not have (`n`, it is `k`). Outcome: they ran.
- 2026-12-26 02:46, 30, first film: the cannon went 0.61 m into the ground as he died. Root cause: he let go of it 0.24 s after the arm
  that carries it had dropped. Retry: he lets go as he is struck. Outcome: none of it goes under.
- 2026-12-26 02:49, 30, his new tests. Exact errors: "0.7773835458869812 m from shoulder to shoulder"; "what he held lies flat:
  0.6516666507720944". Root cause: the limits were the Warrior's, who is broader, and whose hammer is thinner than a cannon. Retry: 0.75 m,
  and a height of his own for the cannon. Outcome: 6 pass.

## Release

Released 2026-12-26, with the owner's standing approval to publish after every ten.

- Fresh main merged in, then the whole suite on the merged tree (`5608d077`): 4,004 tests pass, 0 fail; `npm run build` ok; server smoke ok
  (two clients, move and chat in sync, `/healthz` ok).
- PR #943: `test-and-build` and `verify` passed. Squash-merged 2026-12-26 03:20 UTC as `df88b692`.
- Website: "Build and publish GitHub Pages" passed for `df88b692`. "World 1 production verification": passed at 03:40 UTC.
- World 1: deployed `df88b692` on Render (`dep-dcnj5uavcj2c73dt2mgg`); `/healthz` shows build `df88b692637a`.
- No database migration and no edge function was needed.
- The ten are marked done on the owner's checklist, each with its new picture.
