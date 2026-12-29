# Monster visuals, the thirteenth ten (121 to 130 of the owner's checklist)

Started 2026-12-28. Branch `claude/monster-visuals-13-179851390329352`, from main at `a2c2b66a` (the twelfth ten, `2026-12-28-monster-visuals-12.md`).
The same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before
and after pictures sent to the owner. They go live once all ten are done.

## 121. Lost Star-Reader (`src/entities/grand/starReaderForm.js`, `grand/mobs/starReader.js`)

- Body: 42,884 triangles as built in 41 meshes (budget 44,000), in place of its part of `grand/mobs/orreryGuard.js`. A tall thin robe of midnight velvet with nobody in it: its face is a globe of night with the stars on it, its hands are night with a star at each finger's end, and it goes out into stars at the hem. Behind the hood a brass star chart as wide as a shield; at its left wrist an astrolabe on a ring; its staff is a sextant with the pole star at the top.
- It goes on the kit's man (`man.js`), by its staff, which stands on the floor. The stars in the hood stay where they are in the sky and it turns about them; the chart goes round once in World 1's day. Both are the same for everybody.
- For a hunter it brings its face down, and two of the stars draw together and look.
- Blows: it has two ways to throw the same star. It holds the astrolabe up before its face, takes your height and lets the star out of that; or it reaches one down with the end of its staff. What flies at you is the pole star, with three motes going round behind it, in place of a splinter of light. Damage, timing and reach are as they were.
- Alone: it takes a reading; counts them with the end of its staff, loses its place and starts again; tells somebody's fortune; drops one, and puts it back.
- Struck, its hood goes back and its chart spins. Death: there is nobody in the robe. The stars go up out of it and stand over it for a while as a new figure, with lines between them; the robe comes down by itself, the slippers stay where they were, and the chart rolls off.
- The Winder still wears its part of `orreryGuard.js`.
- New codex text: World 1 has to be deployed with the ten. New face for the Group Finder.
- Tests: new `starreader-model` (10); it is in `monster-steps`, `monster-same-view` and in the budgets and no-dice list of `den-monsters`, and has a test of its own in `weapon-grips`; `grand-bosses` had it already.

## Failures and retries

- 2026-12-28 16:30 to 16:32, 121, iteration 1, its own tests: 6 of 10 failed. The two eyes were not the greatest of the stars; the stars turned with it a little; the astrolabe was beside its face and not before it; it counted over too narrow a piece of sky; struck, its hood stayed up; dead, its sleeves were 0.23 to 0.31 m in the floor. Root cause: the turn of the sky was taken in the wrong order and from the wrong yaw; arms set by eye; sleeves that hung as if it still stood. Retry: the sky turned back by the yaw that is drawn; the arms solved for where the hands have to be; the sleeves laid out along the floor. Outcome: 10 of 10.
- 2026-12-28 16:33 to 16:34, 121, iteration 2, the steps: `chase: -0.163 m` and `it lies 4.60 m high`. Root cause: the lines of its last figure were waiting unseen at the middle of the model, which the test counts; and its stars do rise 4.6 m, as they are meant to. Retry: the lines are switched off until it is dead; the row says nothing of how it ends. Outcome: passes.
- 2026-12-28 16:41 to 16:44, 121, iteration 3, first pictures: the staff across its face, white fingers, too bright a blue, and the star hard to see in the astrolabe before it is thrown. Root cause: a pose set for the side; pale colours wash out in the game's light. Retry: the staff out to the right, a deeper blue, stars only at the fingers' ends, a larger star in front of the ring. Outcome: a face, and a warning. Moving the staff made its counting 0.468 m wide where its test asks for 0.5: more of a turn at the waist.

## Checks

- 121, 2026-12-28 16:48 to 17:01: its groups, 2309/2309 (its own tests 10/10, the den monsters, the steps, the same view, the grips, the joints and the rest that touch it); `npm run build` passes. Seen beside an orc, in the codex and the portrait, and in the Orrery, waiting, in a fight and to the end of its death, with no console errors but the two refused outside requests.

## Release

Not released yet.
