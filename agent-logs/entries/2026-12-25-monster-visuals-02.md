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

## Failures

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
