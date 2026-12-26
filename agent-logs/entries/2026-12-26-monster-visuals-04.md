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

## Checks

- 2026-12-26 03:20, Dark Dwarf Hunter: `dark-dwarves-model`, `orc-warband`, `dwarf-visuals`, `dark-elf-art`, `limb-joints`, `server-anim`,
  `monster-blows`, `monster-dice` 192 pass; `monster-steps`, `monster-same-view`, `weapon-grips`, `catalog*` 117 pass; 0 fail. No part of
  him goes under the ground in either shot or in death. Pictures beside an orc and films looked at.

## Failures and retries

- 2026-12-26 02:56, 31, iteration 1, his new tests. Exact errors: "and he is on his knee for it: 1.2510865435798995,0.41905056560172954,
  0.9177676447791328,0.35738805914280297"; "darkdwarfhunter: nothing of him goes into it: -0.24652377793515556". Root causes: his foot was
  not far enough back for the knee to come down; on his back he lay on his quiver, which went into the ground. Retry: the foot back and the
  hips lower; he falls on his face, so that the bear's hide lies over him. Outcome: all pass.
- 2026-12-26 03:05, 31, iteration 1, first pictures: the bear's muzzle and teeth hid his face, and dead his hide stood out behind him like a
  board. Root causes: the bear's head sat too low and too far forward; the hide was held at the angle it hangs at on a man who stands.
  Retry: the head higher and further back with shorter teeth, his eye larger, the hide let down onto his legs. Outcome: both read right.

## Release

Not released yet.
