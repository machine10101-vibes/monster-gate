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

## 122. The Winder (`src/entities/grand/winderForm.js`, `grand/mobs/springwinder.js`)

- Body: 61,280 triangles as built in 34 meshes (budget 64,000), in place of its part of `grand/mobs/orreryGuard.js`. A stooped boiler of brass and blue leather: a fire door in its belly, a chimney with a copper flap, an open toothed drum on its back with a blued mainspring in it, a pressure needle, a red valve wheel, a square pin on the breast to wind it by, alarm bells on its cap, goggles, a copper nose, a forked white beard, coiled springs for shins, nailed boots, and a winding key three metres long.
- It goes on the kit's man (`man.js`). Calm, its key stands on the floor beside it; for a hunter it goes over the shoulder. The mainspring is wound a tooth at a time before every blow and runs down with it.
- Blows: overhead, from the side, and with the fire door banged open, a blast of some four metres out of its belly. Damage, timing and reach are as they were.
- Alone: it winds itself up; stokes itself with coal; nods off until its own alarm rings; puts an ear to its key.
- Seeing somebody, and struck, its alarm rings. Death: it rocks back and sits down, the spring flies out of it, its head ticks down, the door falls open, the fire goes out and the key falls beside it.
- Nothing wears `grand/mobs/orreryGuard.js` any more: it is removed, and what the castle's guards shared with it stands in `castleGuard.js`. Two things nobody uses are out of `grand/orreryKit.js`.
- New codex text: World 1 has to be deployed with the ten. New face for the Group Finder.
- Tests: new `springwinder-model` (9); it is in `monster-steps`, `monster-same-view` and in the budgets and no-dice list of `den-monsters`, and has a test of its own in `weapon-grips`; `grand-bosses` had it already.

## Failures and retries

- 2026-12-28 16:30 to 16:32, 121, iteration 1, its own tests: 6 of 10 failed. The two eyes were not the greatest of the stars; the stars turned with it a little; the astrolabe was beside its face and not before it; it counted over too narrow a piece of sky; struck, its hood stayed up; dead, its sleeves were 0.23 to 0.31 m in the floor. Root cause: the turn of the sky was taken in the wrong order and from the wrong yaw; arms set by eye; sleeves that hung as if it still stood. Retry: the sky turned back by the yaw that is drawn; the arms solved for where the hands have to be; the sleeves laid out along the floor. Outcome: 10 of 10.
- 2026-12-28 16:33 to 16:34, 121, iteration 2, the steps: `chase: -0.163 m` and `it lies 4.60 m high`. Root cause: the lines of its last figure were waiting unseen at the middle of the model, which the test counts; and its stars do rise 4.6 m, as they are meant to. Retry: the lines are switched off until it is dead; the row says nothing of how it ends. Outcome: passes.
- 2026-12-28 16:41 to 16:44, 121, iteration 3, first pictures: the staff across its face, white fingers, too bright a blue, and the star hard to see in the astrolabe before it is thrown. Root cause: a pose set for the side; pale colours wash out in the game's light. Retry: the staff out to the right, a deeper blue, stars only at the fingers' ends, a larger star in front of the ring. Outcome: a face, and a warning. Moving the staff made its counting 0.468 m wide where its test asks for 0.5: more of a turn at the waist.
- 2026-12-29 03:18 to 03:20, 122, iteration 1, first pictures: the bow of its key lay across its face, its left hand looked like a claw, the key stopped 0.075 m over the floor in the overhead blow, and its hand dropped between the pouch and the door as it stoked. (Two of the picture scripts were also started at once and met on one port: "Port 4391 is already in use"; run again one after the other.) Root cause: the pose was solved for the front view; a hunter's palm on a giant's arm; the two halves of the habit did not overlap. Retry: the key out over the right shoulder, a mitt of its own, the pose solved anew, the halves overlapping. Outcome: a clear face, and the key meets the floor.
- 2026-12-29 03:22, 122, iteration 2, its own tests: 3 of 9 failed: "it waited 0 frames between teeth", "both hands are within 0.83 m of its grip", and its spring flew 6.9 m. Root cause: too many teeth for a windup of 0.55 s; the test measured to the wrong place on the key; too hard a throw. Retry: four teeth, three and three; the distance to the line of the grip; a softer throw. Then the free hand was 0.47 to 0.65 m from the key while it listened, the key lay "0.12" high (the test world's floor is 0.1), and `weapon-grips` found it leaning forward as it wound itself: the arm solved with the key before it, measured from its own floor, and leaning back. Outcome: they pass.
- 2026-12-29 03:23, 122, iteration 3, its end: as it sat down its hands went 0.28 m and its boots 0.22 m into the floor. Root cause: arms and legs followed the fall late. Retry: arms out and forward, legs out sooner. Outcome: 0.15 m at most, for a moment.
- 2026-12-29 03:33, 122, iteration 4, its groups: `den-monsters`, "springwinder stands -0.013 from the ground". Root cause: its soles were carved a hundredth of a metre too deep. Retry: the block they are carved from ends higher up. Outcome: -0.0085; 18/18.

## Checks

- 121, 2026-12-28 16:48 to 17:01: its groups, 2309/2309 (its own tests 10/10, the den monsters, the steps, the same view, the grips, the joints and the rest that touch it); `npm run build` passes. Seen beside an orc, in the codex and the portrait, and in the Orrery, waiting, in a fight and to the end of its death, with no console errors but the two refused outside requests.
- 122, 2026-12-29 03:28 to 03:39: its groups, 854/854, 77/77, 154/155 and 1236/1236; `npm run build` passes. The one that failed is iteration 4 above. After that was put right at 03:38: its own tests and the den monsters 27/27, and its rows in the steps, the same view, the grips and the grand bosses 5/5. Seen beside an orc, in the codex and the portrait, and in the Orrery, waiting, in a fight and to the end of its death, with no console errors but the two refused outside requests.

## Release

Not released yet.
