# 2026-12-25 — The Darksycle Dragon, sculpted and animated anew

- Asked for: "major improvements on the darksycle dragon Visuals and movement animation".
- Client drawing only. His health, level, attacks, their timing and their reach are as they were.
- Later the same day Volcanum was given the same (`2026-12-25-volcanum.md`), and what the two share was renamed: `darksycleAnim.js` is now `dragonMoves.js`, `darksycleWing.js` is `dragonSail.js`, and `tests/darksycle-dragon.test.js` is `tests/great-dragons.test.js`. The names below are the ones of the time.

## How he looks now

- `src/entities/darksycleForm.js`: a whole new body, carved at the warband's voxel density. Overlapping slate plates, belly bands, a glowing blue heart whose crystal spreads into the plates round it, four eyes a side, crystal antlers, crest and tail blade, ivory teeth and claws, violet facets.
- `src/entities/darksycleWing.js`: bat's wings on a shoulder, an elbow and a wrist, four fingers each, with one skin stretched between the fingers and the flank. The skin is drawn again every frame, so it folds, billows and lies on the floor instead of passing through it.
- `src/entities/darksycle.js`: the skeleton. Five neck bones, eight tail bones, four joints in each leg.
- 144,000 triangles in 44 pieces (before: 48,000 in 34). Every piece but the skin of the wings is carved once and shared. His pose costs 0.6 to 0.9 ms a frame here.

## How he moves now

- `src/entities/darksycleAnim.js`. Before, he hung in the air and bobbed, with his legs swinging under him. Now he stands on the ground.
- Each foot is set down on the ground under it and stays there until its next step; the leg is worked out from the foot up. Four beats to a walk, two feet always down, on slopes too. The neck, spine and tail follow the turn he makes.
- At rest his wings are folded on his flanks; hunting, they are raised and beat slowly. In the air they carry him.
- Bite, tail lash, slam, the Crystal Cage (`bossSpecialPoses.js`), being hit and dying each have their own movement. Struck down, his neck, tail and wings come to lie on the floor.
- Everything runs from World 1's clock, his state and his path, so every player sees the same dragon. A test holds that for a screen that has watched him for a while beside one that has just met him.
- `monsters.js`: Volcanum had shared the old movement. His part is now his alone, with the choices for the other dragon taken out. Every joint and every effect of his was compared with `main` over ten states: the same to six decimals.

## Failures and retries

All on 2026-12-25 (UTC), Darksycle Dragon.

- Iteration 1, first run of the movement probe. `TypeError: Cannot read properties of undefined (reading '0')` in `darksycleWing.js`. Cause: `wing.forEach(drapeWing)` passed the list index as the floor. Retry with a plain loop: passed.
- Iteration 2, first film of the Crystal Cage. He turned right round once on coming out of it. Cause: the tail lash he does offline was played on every `recover`. Only what he wound up himself is followed through now, and a test holds it.
- Iteration 2, `tests/dragon-wings.test.js`: 3 of 16 failed ("the joints only move 0.34", "folds to dive", "a dying dragon lets its wings fall shut"). Two were real: his wings beat too little on the hunt and stayed stiff in death; both changed. The third expected a dive to bend the joints down; his wings fold flat, elbow back and wrist forward, so for him the test now asks for that. Volcanum's check is as it was.
- Iteration 3, `tests/darksycle-dragon.test.js`, new: 4 of 11 failed ("he never floats": for a moment all four feet were off the ground; two screens differed). Limiting it to two feet at a time passed the tests, but the probe showed feet trailing up to 1.2 m behind and paws 0.3 m in the ground. Causes: the first foot of a walk stepped twice, first steps aimed at a stride he had not reached yet, and the one furthest behind had to wait its turn. All three changed: at most 0.4 m behind at a hunt's pace.
- Iteration 4, pictures from the den in the game itself. Three takes: the usual camera left him off the top of the picture, the free camera cannot look flat enough, and two runs wrote to one folder. The last take places the camera behind the hunter.

## Checks

- `tests/darksycle-dragon.test.js`, new, 11 tests: how he stands, no planted foot slides, two feet always down, footing on a hill, wings and body never through the floor, no stray spin, the fall, and two screens alike.
- `npm test`, in two halves side by side, 3,147 passed, 0 failed. Server tests: 485 passed, 0 failed. `npm run build` and `node server/scripts/smoke.mjs`: passed.
- Looked at in software-drawn Chromium: stills from seven sides, one beside an orc under the same light, and films of idle, stroll, walk, chase, turn, flight, bite, lash, slam, Crystal Cage, hurt and death (`agent-logs/darksycle-dragon/studio.mjs`). His card and his turning picture in the codex, which the admin Content tab shows as well.
- The game itself as a guest, in his den: standing, sickle wind-up and throw, flight, struck down. No page errors.
- Not checked: two real players watching him on World 1 at once (held by a test instead), a real graphics card or a phone, the landing page's boss scene by eye (its tests pass), a full hunt played by hand. Movement, evade, quests and the village were not played: none of their code changed.

## Reflection

- A test for "nothing floats" was met by a change that made the walk worse. The probe that measures how far each foot is off its mark caught it. Measure the thing that is wanted, not only the fault last seen.

## Release

- Merged and published together with Volcanum: see `2026-12-25-volcanum.md`.
