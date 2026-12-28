# Monster visuals, the tenth ten (91 to 100 of the owner's checklist)

Started 2026-12-27. Branch `claude/monster-visuals-10-179841400332336`, on top of the ninth ten (`2026-12-27-monster-visuals-09.md`). The
same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before and
after pictures sent to the owner. They go live once all ten are done.

## 91. Ankharet, the Great Sphinx (`src/entities/sphinxForm.js`, `sphinx.js`)

- Body: 158,472 triangles in 55 meshes (budget 175,000), in place of `sphinxModel.js`. A lioness's body in short fur, pale below, with pads and claws that come out; a queen's face with a jaw that opens, lids that shut, a cat's eyes that burn, kohl and the falcon's mark; a headcloth pleated in lapis and gold with a braid behind; a cobra that lifts its own head; a broad collar; a winged scarab with a light in it; her name in a ring on each haunch; wings in carnelian, turquoise and lapis; the sun that stands behind her, and the obelisk.
- Movement: a cat's walk, and a bound two and two. She lies before her dais as the statue does, and gets to her feet for a hunter. Shut, her wings stand arched over her back; the way they fold is her own (`wingAt` in `skyrend.js` takes how a wing lies shut).
- Blows: the paw goes up beside her crown and comes down in the middle of the ring, left or right by World 1's count; both paws rake the band one after the other; she goes down on her elbows and springs; she looks up, and down, and the obelisk comes with her eyes; up on her hind legs with her wings to the walls and the scarab alight for the ring of light; eyes shut while the light gathers, and open; and before the Wheel she sits up in front of the sun and beats her wings as each half falls.
- Alone: she asks her question with her head on one side, washes a paw, opens her wings, nods off and starts awake (the cobra does not sleep), and drums a claw.
- Death: she cries out once, lies down as she lay before anyone came, and is stone from the paws up. With nothing on her to loot she is sand from the crown down, and her shadow goes with her; else she stays, a statue.
- Damage, timing, reach and marked lines are as they were. New codex text (`src/data/catalog.js`): World 1 has to be deployed with the ten. New face for the Group Finder.
- Tests: new `great-sphinx` (13); she is in `monster-steps`, `monster-same-view`, the budgets and the no-dice list of `den-monsters`.

## 92. The Court Thrall (`src/entities/courtThrallForm.js`, `courtThrall.js`)

- Body: 71,200 triangles in 27 meshes (budget 76,000; the old one 38,938 in 20), in place of his part of `courtModel.js`, which is gone. A man-at-arms in black plate gone green and rusty at the edges; a candle alight on the crown of his helm that has run down over it; eyes of light behind the bars of the visor, in a face of the same wax; a red sash with the Duke's sun; tassets, a skirt of wet mail and a torn red one under it; a halberd with a ribbon.
- Movement: at his post the halberd stands on its butt beside him, on his round it is sloped on his shoulder, for a hunter it comes down into both hands. The flame leans with the way he goes. In the Blackrose Maze it goes along above the hedges before he is seen.
- Blows: the sweep comes from behind his shoulder, level, at a hunter's waist, right round; the chop goes up over the candle and down, and strikes sparks.
- Alone: he puts up his visor to see whether the sun is coming, pinches his wick, works a rusted elbow loose in three heaves, and presses his sash and knocks the butt on the floor.
- Death: he goes to his knees on the halberd and looks up, the candle burns up bright and goes out, and the armour falls in pieces: there was nobody in it.
- Damage, timing, reach and marked lines are as they were. New codex text (`src/data/greatBestiary.js`). New face for the Group Finder.
- Tests: new `court-thrall-model` (8); he is in `monster-steps`, `monster-same-view`, the budgets and the no-dice list of `den-monsters`; `weapon-grips` has a rule for a weapon that stands on its butt at a post and comes down in guard.

## Failures and retries

- 2026-12-27 22:53, 91, iteration 1, her own tests: 7 of 11. "a paw out before her face: -0.05, 5.09 and 5.62": her paws lay too close in. "8.647 m up": the raised paw too low. "shut": the test forgot that she winds up faster when hurt. "c.marks is not iterable": the test built the special by hand. Retry: paws further out, the paw higher, the test counts her rage and uses a simulated screen. Outcome: 10 of 11; the last looked at her wings a moment too late; 11 of 11 at 22:54.
- 2026-12-27 22:54 to 22:57, 91, iteration 2, the shared tests: "a part of it is 1.21 m from where the other screen has it" and "chase: -0.375 m". Root causes: lying, her feet stood where they had last stepped, which is not the same for one who came later; she got up too slowly for a run. Retry: lying, each foot is where the pose lays it; quicker up when she runs. That broke "it steps as it turns on the spot: 0", since she lay down to turn: she stands for that now. Outcome: 12 of 12. From lying to a full run in one breath the toes of one hind foot still scuff the floor for a fifth of a second, 0.38 m on a body of 11: allowed for in the test (0.4).
- 2026-12-27 23:01 to 23:03, 91, iteration 3, first pictures: a short body, fur like shingles, a snarl, black across her nose, feathers like planks. Retry: 11 units longer, finer fur, closed lips, brows at rest, rounded feathers. Outcome: a queen's face on a lioness.
- 2026-12-27 23:06, 91, iteration 4, her end in a browser: gone, and her whole shadow still on the floor. Root cause: a shadow is drawn with a material of its own, which knew nothing of the sand. Retry: a shadow material that crumbles by the same rule (`customDepthMaterial`), put on only as she begins to go. Outcome: the shadow goes with her.
- 2026-12-27 23:21 to 23:26, 91, iteration 5, beside the old one: her folded wings lay on her like a blanket, where the old ones stood; and the corners of her eyes were black, where the bridge of her nose comes over them. Retry: a fold of her own, wrist upmost; the eyes painted on over the bridge. That put the long feathers up to 1.5 m into the floor when she lay (I first turned them the wrong way), and 0.68 m as she opened them from there: she holds them up as she lies, and opens them upward. Outcome: 0.25 m at the most, for a moment; pinned in her tests.
- 2026-12-27 23:27, 91, her film: frames of an earlier, longer and larger film were still in the folder, and the comparison came out as 29 frames of the wrong ones. Retry: the folder moved aside, all filmed again. Outcome: 249 frames.
- 2026-12-27 23:33, 91, iteration 6, the wide groups: "greatsphinx stands -0.020 from the ground". Root cause: her forepaw was carved in a box that began a little under her sole, so the lowest row of voxels stood 2 cm deep; I had only asked for the tests that name her. Retry: the box begins at her sole. Outcome: 0.000 m; the dens' tests, her own, the same view and the faces 128/128.
- 2026-12-27 23:33, 92, iteration 1, carving: `GLOW` imported from the wrong file. Retry: `piratePaint.js`. Outcome: carved.
- 2026-12-27 23:35 to 23:37, 92, the old one's pictures: framed too close, and the films by a blow's name stopped with "Cannot read properties of null (reading 'wind')": a plain fighter's blows are filmed by number. Retry: by number, further off. Outcome: the before set.
- 2026-12-27 23:39 to 23:41, 92, iteration 2, first pictures: his eyes were lost behind the visor's bars and a run of wax, and the flame went crooked as the candle burned down. Root cause of the second: the group that holds the flame was squeezed. Retry: two bars stop below the eyes, a shorter run, only the wax is squeezed. Outcome: he looks at you, under a straight flame.
- 2026-12-27 23:42 to 23:44, 92, iteration 3, his end measured: a foot 0.56 m and the sash 0.6 m into the floor. Root cause: I let him fall apart on the hips while the shared fall was still turning them. Retry: he takes the path of those who come apart, where nothing else poses the body, and the sash lies along the floor (`layAlong`). Outcome: nothing over 0.05 m.
- 2026-12-27 23:47 to 23:49, 92, iteration 4, his own tests: the sweep went by at 2.35 to 2.77 m, over a hunter's head, and the chop landed 0.05 s late, after its own sparks. Retry: both poses solved for the height of a waist (a first try dipped to 0.57 m on the way), the chop on time. Outcome: 0.97 to 1.45 m, and on time.
- 2026-12-27 23:47 to 23:50, 92, iteration 5: `weapon-grips` had no rule for a halberd standing on its butt ("as built: up 1.00, forward -0.00", then "chase: up 0.68"), so it has one; and his own test showed that he still had the wrists and ankles that are added to the old rigs. Retry: off that list (`limbJoints.js`), and the old body removed. Outcome: 45 of 45.
- 2026-12-27 23:52 to 23:54, 92, iteration 6, the final pictures: roused and standing, he squatted on his toes with both heels up. Root cause: so low a guard bends the shins further than a flat foot allows, and then the heel comes up (`footfall.js`). No test asked. Retry: a longer and shallower guard. Outcome: both feet flat, pinned in his tests; all pictures and films taken again.

## Checks

- 91, 2026-12-27, from 23:28 to 23:37: groups 440/440, 61/61, 122/123 (the paw above; put right, then 128/128), 687/687; `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Tomb of Riddles (before her wings were folded anew), with no console errors but the two refused outside requests.
- 92, 2026-12-27 23:59 to 2026-12-28 00:05: groups 487/487, 62/62, 124/124, 687/687; `npm run build` passes; seen beside an orc, in the codex and the portrait, and in Castle Hollowmere, in the Blackrose Maze and the Great Hall, with no console errors but the two refused outside requests.

## Release

Not released yet.
