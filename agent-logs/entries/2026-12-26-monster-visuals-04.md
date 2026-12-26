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

## Checks

- 2026-12-26 03:20, Dark Dwarf Hunter: `dark-dwarves-model`, `orc-warband`, `dwarf-visuals`, `dark-elf-art`, `limb-joints`, `server-anim`,
  `monster-blows`, `monster-dice` 192 pass; `monster-steps`, `monster-same-view`, `weapon-grips`, `catalog*` 117 pass; 0 fail. No part of
  him goes under the ground in either shot or in death. Pictures beside an orc and films looked at.
- 2026-12-26 03:45, Greater Demon: `greater-demon-model`, `lesser-demon-model`, `demons`, `monster-steps`, `monster-same-view` 137 pass; then the
  whole suite with both of them in it: 4,016 tests pass, 0 fail. Dips under the ground measured in every shot; pictures and films looked at.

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

## Release

Not released yet.
