# Monster visuals, the twelfth ten (111 to 120 of the owner's checklist)

Started 2026-12-28. Branch `claude/monster-visuals-12-17984569171890`, from main at `7a51a90d` (the eleventh ten, `2026-12-28-monster-visuals-11.md`).
The same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before
and after pictures sent to the owner. They go live once all ten are done.

## 111. Quill Marrow, the Beekeeper (`src/entities/quillForm.js`, `quillmarrow.js`)

- Body: about 59,000 triangles in 34 meshes (budget 64,000), in place of his part of `broodModel.js`. A thin man, bent, in a wide straw hat with a cage of blue wire hung from it for a veil, and behind the wire a beard of bees; a long pale coat, open, and comb where his ribs were, running down the inside of it; gauntlets with string round them; on his back a straw skep in a frame, with a board for them to land on and honey under it; a copper smoker on a chain of 40 links; and a honey dipper as tall as he is. New: 96 bees, each of them a place of her own to sit and a round of her own to fly.
- Movement: at his post he leans on the dipper with its foot on the floor; with a hunter there he has it up and out to his right, so that his face is to be seen. The smoker swings on its chain behind his step; the coat hangs from his shoulders and gathers on the floor when he goes down. Some of the bees are always up. More of them are when he is struck, at every blow, and the worse he is hurt.
- Blows: for the Smoke Censer he takes it round his head once, short, and then lets out the chain, and it goes round at the height of a hunter's chest by the edge of its ring; to send the swarm he puts the dipper up, they come to the honey till there is no more of it to be seen, and he points it, and they go down the marked line and come home by themselves; for the Honey Mire the dipper goes over his shoulder into the skep and what is on it is thrown to the marked place; for the Sting Rain they go up in a pillar and come down on the six marked places; and for the Hivequake he knocks on the floor with the dipper, and comb comes up out of it in clusters, in the ring that is marked and nowhere else.
- Alone: he has a bee on his knuckle, and asks her how she is; he lifts his hat to you, and there is comb on the crown of his head; he has a puff of his own smoker; he holds his breath, and one after another they all sit down, and then he breathes out.
- Death: he breathes out, and they all go, up, and take the hat with them, veil and all. There is nobody in the coat. It comes down by itself, with the skep and the smoker beside it, and the hat comes down on it. After a while one of them comes back and sits on it.
- Damage, timing, reach and marked ground are as they were. New codex text (`src/data/greatBestiary.js`): World 1 has to be deployed with the ten. New face for the Group Finder.
- Tests: new `quillmarrow-model` (10); he is in `monster-steps`, `monster-same-view`, the budgets, joints and no-dice list of `den-monsters`, and in `weapon-grips` by a rule of his own: the dipper on its foot when he is alone, and never far off upright.

## Failures and retries

- 2026-12-28 10:57 to 11:00, 111, iteration 1, first pictures: the dipper stood between his face and whoever looked at him, and in the blows it drooped. Root cause: arms set by eye. Retry: every pose of the arm solved for where the dipper has to be. Outcome: off his face, and up.
- 2026-12-28 11:05 to 11:24, 111, iteration 2, his own tests: a wrong name for the foot of the dipper, a count that began at the wrong end, and a swarm a metre wider than the line on the floor. Root cause: two were the tests' own; the third was the width each bee kept from the next. Retry: the swarm drawn in, and less wobble. Outcome: 9 of 10, the tenth a limit on the height of the empty coat (1.56 m with the skep's frame behind it), now 1.7.
- 2026-12-28 11:24, 111, iteration 3, the comb of the Hivequake looked like flowerpots. Root cause: one cell by itself is a pot. Retry: clusters of six cells of different heights, one capped and one empty. Outcome: comb.
- 2026-12-28 11:27 to 11:35, 111, iteration 4, the shared tests: his boots 1 cm in the floor, the skirts of the coat 0.24 m in it when he crouched, and at the end the dipper 0.24 m in it. Root cause: a sole a fifth of a unit thin; a long coat hung as a short one; and at the end his trunk was squashed with everything that hung on it, the arm and the dipper too, which bent them out of shape. Retry: a thicker sole; the cloth for long robes, which gathers on the floor; and only the coat goes flat. Outcome: nothing under the floor, 320 of 320.

## Checks

- 111, 2026-12-28 11:40 to 11:47, on top of main at `7a51a90d`: groups 709/709, 73/73, 144/144, 688/688; `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Loomdeep, standing, at the Hivequake and at his end, with no console errors but the two refused outside requests.

## Release

Not released yet.
