# Monster visuals, the fourth ten (31 to 40 of the owner's checklist)

Started 2026-12-26. Branch `claude/monster-visuals-04-179825342522687`, from the third ten (`2026-12-25-monster-visuals-03.md`). The
same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before and
after pictures sent to the owner. They go live once all ten are done.

## 31. Dark Dwarf Hunter

- Body: `src/entities/darkDwarfHunterForm.js` over the shared dwarf; 78,448 triangles. He wears the bear he killed: its jaws are his hood,
  its paws are tied on his chest and its hide hangs down his back. Green wool and leather under it, fur leggings, a jaw trap, a knife and a
  quiver, a dark beard bound in green, one eye lit and the other behind a brass glass. His crossbow is a stag's antlers on a stock of oak.
- Movement: `src/entities/darkDwarfHunter.js`. World 1 picks one of two shots: from his cheek, or down on one knee. The string and the bolt
  are pieces of their own: the string leaps forward, his left hand goes out for it, hauls it back and another bolt is on it. Left alone he
  reads the ground with his fingers, tries the wind or looks along the bow. World 1's shot, its damage and its timing are as they were.
- Death: onto his knees and his face, the bear's hide over him, the crossbow beside him.
- He was the last on the old raiders' body: `src/entities/darkRaiders.js` is gone, and so are the parts of the orcs' movement in
  `monsters.js` that only the dark folk used. The orcs move as they did.
- Tests: 1 more in `dark-dwarves-model` (both shots, the string and the hand that draws it), and he is in the others there; he is in
  `monster-steps` and `monster-same-view`, and out of the tests of the old rig (`dark-elf-art`, `dwarf-visuals`, `orc-warband`).

## 32. Greater Demon

- Body: `src/entities/greaterDemonForm.js`; about 55,000 triangles and his chains. A hunched blood-red hulk, half grown over with black
  rock that glows in the cracks, with a split down his breast and the fire showing through. Great ringed horns, a brass nose ring, the
  stumps of wings, cloven hooves, a tail with a knot of rock on it, a girdle of skulls, and hot runes on his shackles.
- Movement: `src/entities/greaterDemon.js`. World 1 picks one of four blows: both fists from over his head, the chain on either wrist
  swung round at the length of his arm, or a hoof lifted and stamped. He bellows with his arms wide when he sees a hunter, and left alone
  he paws the rock, jerks at his shackles, beats his breast or sniffs the air. World 1's blow, its damage and its timing are as they were.
- Death: onto his knees and his face; the chains go slack, the fire goes out and he burns away.
- `src/entities/demonModel.js` keeps only his size and the demons' colours; the old sculpt is gone.
- Chains (`chainHang.js`), the Lesser Demon's too: every link now lies on the ground under it, where before all lay at the height under
  the wrist, and links on the ground slowly come to lie the same way on every screen.
- Tests: `greater-demon-model` (8 new), and he is in `monster-steps` and `monster-same-view`. The old rig's tests came out of `demons`.

## 33. Lava Budge Dragon

- Body: `src/entities/lavaBudgeForm.js`; 87,482 triangles in 66 pieces. The Budge Dragon as the volcano left it: crimson scales with
  molten veins, slabs of black crust over its back, charred leaf blades with glowing ribs, a burnt frill, three smoking chimneys, a
  bull's horns with hot tips, a tusked under-hung jaw, ragged wings with an ember hem and a lava clot at the end of its tail.
- Movement: `src/entities/lavaBudge.js` over the dragons' own (`dragonMoves.js`). World 1 picks one of four blows: a bite with the horns
  first, the tail, both forefeet, or a gout of flame. Left alone it shakes off embers, noses the ground or lets off steam. World 1's blow,
  its damage and its timing are as they were.
- `dragonMoves.js` and `dragonBlow.js`: a dragon may have its own list of blows, its own landing and its own habits.
- Death: down on its belly, its fire going out, and it goes to cinders.
- The old budge rig is gone (`src/entities/budgeModel.js`); every budge dragon is on the dragons' rig now.
- Tests: `budge-model` (9) and `budge-nest-art` (2) rewritten for the new body, and it is in `great-dragons` and `monster-same-view`.

## 34. Giant Snow Wolf

- Body: `src/entities/snowWolfForm.js`; about 85,000 triangles in 30 pieces. A wolf the size of a horse, half claimed by the glacier:
  a hump of shoulder and a mane in frozen locks, blades of ice on its spine and shoulders, icicles on its jaw and heels, forelegs cased
  in ice, sabre fangs, a slate cape over snow-white fur, and an old cut over a blind left eye.
- Movement: `src/entities/snowWolf.js`. World 1 picks one of four blows: it bites and shakes, rears up and comes down with both
  forepaws so that the ice cracks, rakes with its right paw, or hooks up on its fangs from below. Left alone it lies down and keeps
  watch, howls frost, digs, reads the ground or shakes off snow. World 1's blow, its damage and its timing are as they were.
- `src/entities/wolfRig.js`: how a wolf goes, taken out of `timberWolf.js` so that both use it. The Timberfang Wolf looks and goes as it
  did, but for its legs, which now keep their bend as it starts to fall.
- Death: its forelegs go, it rolls over on its side and goes to snow.
- The old wolf body and its movement are gone (`src/entities/wolfModel.js`, and that part of `wolfAI.js`; the pack's brain is untouched).
- Tests: `snow-wolf-model` (6 new), and it is in `monster-steps` and `monster-same-view`.

## Checks

- 2026-12-26 03:20, Dark Dwarf Hunter: `dark-dwarves-model`, `orc-warband`, `dwarf-visuals`, `dark-elf-art`, `limb-joints`, `server-anim`,
  `monster-blows`, `monster-dice` 192 pass; `monster-steps`, `monster-same-view`, `weapon-grips`, `catalog*` 117 pass; 0 fail. No part of
  him goes under the ground in either shot or in death. Pictures beside an orc and films looked at.
- 2026-12-26 03:45, Greater Demon: `greater-demon-model`, `lesser-demon-model`, `demons`, `monster-steps`, `monster-same-view` 137 pass; then the
  whole suite with both of them in it: 4,016 tests pass, 0 fail. Dips under the ground measured in every shot; pictures and films looked at.
- 2026-12-26 04:03, Lava Budge Dragon: the whole suite with it: 4,032 tests pass, 0 fail. No difference between two screens; the lowest part
  of it in any blow is 0.05 m under the ground. Pictures beside an orc, in the codex and as a portrait, and films, looked at.
- 2026-12-26 04:13, Giant Snow Wolf: `snow-wolf-model`, `timber-wolf`, `frozen-throne-art`, `monster-steps`, `monster-same-view`, `ice-den` 148
  pass, 0 fail; two screens differ by 0.01 m. Pictures beside an orc, in the codex and as a portrait, films of every blow and habit, and the
  Timberfang Wolf's leap, looked at.

## Failures and retries

- 2026-12-26 02:56, 31, iteration 1, his new tests. Exact errors: "and he is on his knee for it: 1.2510865435798995,0.41905056560172954,
  0.9177676447791328,0.35738805914280297"; "darkdwarfhunter: nothing of him goes into it: -0.24652377793515556". Root causes: his foot was
  not far enough back for the knee to come down; on his back he lay on his quiver, which went into the ground. Retry: the foot back and the
  hips lower; he falls on his face, so that the bear's hide lies over him. Outcome: all pass.
- 2026-12-26 03:05, 31, iteration 1, first pictures: the bear's muzzle and teeth hid his face, and dead his hide stood out behind him like a
  board. Root causes: the bear's head sat too low and too far forward; the hide was held at the angle it hangs at on a man who stands.
  Retry: the head higher and further back with shorter teeth, his eye larger, the hide let down onto his legs. Outcome: both read right.
- 2026-12-26 02:50, 32, iteration 1, first film of his fourth blow. Exact error: "page.evaluate: TypeError: undefined is not iterable
  (cannot read property Symbol(Symbol.iterator))". Root cause: `studio.mjs` knew only three blows. Retry: it films four. Outcome: filmed.
- 2026-12-26 03:12, 32, iteration 1, his new tests. Exact errors: "chase 2: its end drags: 0 of 240"; "greaterdemon: a part of it is
  0.30 m from where the other screen has it (it is 7.8 m)"; "footR 0.45798604249783403"; "its tail lies along it: 1.3079532441693453".
  Root causes: on a slope the whole chain lay at the height of the ground under the wrist; a chain on the ground stayed where chance had
  put it, which differs between screens; the test measured his ankle, which rises when he tilts a hoof that is still on the ground; the
  tail lies over his legs, a little higher than the test allowed. Retry: each link has its own ground and creeps to the same place on every
  screen; the test measures the hoof, and allows the tail 1.45 m (he is 5.5 m long). Outcome: all pass, 0.08 m between screens.
- 2026-12-26 03:05, 33, iteration 1, first run. Exact error: "ReferenceError: floor is not defined" (`dragonMoves.js`). Root cause: `floor`
  was not among the names taken from Math. Retry: added. Outcome: runs.
- 2026-12-26 03:10, 33, iteration 1, first pictures: the hide was too busy and the crust was lost in it; the chimneys stood behind the wings
  and their throats were black. Root causes: too many veins and a wide range of colour; short chimneys; the carver leaves what is deep
  inside a shape unpainted. Retry: fewer veins, a black of its own for the crust, taller chimneys with their throats cut out of them.
  Outcome: all read right.
- 2026-12-26 03:25, 33, iteration 2, its tests. Exact errors: "80 pieces"; "and first 0.06 m down"; "1 puffs"; "out of its mouth:
  0.09,0.02,2.87"; "all of him is down: 0.66". Root causes: every glowing piece is drawn a second time; the forefeet landed a little late;
  the test stood World 1's clock still; its jaws were on the ground as it spat; the limit was for a grown dragon. Retry: no glow on the
  small limb pieces (66 now), the test's clock runs, the head higher for the spit, the limit by its size. Outcome: all pass.
- 2026-12-26 03:35, 33, iteration 2, parts under the ground: its jaw 0.23 m in the slam and 0.11 m in the spit. Root cause: the poses were
  written for a longer neck. Retry: the head higher in both. Outcome: 0.05 m at most.
- 2026-12-26 03:40, 33, iteration 2, codex picture. Exact error: "page.evaluate: SyntaxError: Unexpected identifier 's'". Root cause: an
  apostrophe in a single-quoted description. Retry: reworded. Outcome: loads.
- 2026-12-26 04:07, 34, iteration 1, `timber-wolf` and `monster-steps`. Exact error: "undefined is not iterable (cannot read property
  Symbol(Symbol.iterator))". Root cause: the shared rig reads where a wolf's feet stand from its frame, and the Timberfang's had none.
  Retry: added. Outcome: pass.
- 2026-12-26 04:09, 34, iteration 1, parts under the ground: hind toes 0.28 m in the blows, 0.35 m as it fell. Root causes: long claws hang
  down as the foot is carried; its hind legs straightened at once as it fell. Retry: toes hang less; its legs start from how they stood.
  Outcome: 0.13 m at most, for an instant as it leaps.
- 2026-12-26 04:11, 34, iteration 2, its tests. Exact errors: "windup: -0.200 m"; "from 1.23 up to 2.69"; "from its mouth"; "2 !== 1".
  Root causes: its tail brushed the ground as it crouched; the limit was too high; the test took the ice it digs up for its breath; a
  plume of dust from its feet was counted as a crack. Retry: the tail hangs higher with shorter icicles; the test tells the two apart by
  colour and counts cracks. Outcome: all pass.

## Release

Not released yet.
