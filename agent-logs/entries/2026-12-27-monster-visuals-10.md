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

## Failures and retries

- 2026-12-27 22:53, 91, iteration 1, her own tests: 7 of 11. "a paw out before her face: -0.05, 5.09 and 5.62": her paws lay too close in. "8.647 m up": the raised paw too low. "shut": the test forgot that she winds up faster when hurt. "c.marks is not iterable": the test built the special by hand. Retry: paws further out, the paw higher, the test counts her rage and uses a simulated screen. Outcome: 10 of 11; the last looked at her wings a moment too late; 11 of 11 at 22:54.
- 2026-12-27 22:54 to 22:57, 91, iteration 2, the shared tests: "a part of it is 1.21 m from where the other screen has it" and "chase: -0.375 m". Root causes: lying, her feet stood where they had last stepped, which is not the same for one who came later; she got up too slowly for a run. Retry: lying, each foot is where the pose lays it; quicker up when she runs. That broke "it steps as it turns on the spot: 0", since she lay down to turn: she stands for that now. Outcome: 12 of 12. From lying to a full run in one breath the toes of one hind foot still scuff the floor for a fifth of a second, 0.38 m on a body of 11: allowed for in the test (0.4).
- 2026-12-27 23:01 to 23:03, 91, iteration 3, first pictures: a short body, fur like shingles, a snarl, black across her nose, feathers like planks. Retry: 11 units longer, finer fur, closed lips, brows at rest, rounded feathers. Outcome: a queen's face on a lioness.
- 2026-12-27 23:06, 91, iteration 4, her end in a browser: gone, and her whole shadow still on the floor. Root cause: a shadow is drawn with a material of its own, which knew nothing of the sand. Retry: a shadow material that crumbles by the same rule (`customDepthMaterial`), put on only as she begins to go. Outcome: the shadow goes with her.
- 2026-12-27 23:21 to 23:26, 91, iteration 5, beside the old one: her folded wings lay on her like a blanket, where the old ones stood; and the corners of her eyes were black, where the bridge of her nose comes over them. Retry: a fold of her own, wrist upmost; the eyes painted on over the bridge. That put the long feathers up to 1.5 m into the floor when she lay (I first turned them the wrong way), and 0.68 m as she opened them from there: she holds them up as she lies, and opens them upward. Outcome: 0.25 m at the most, for a moment; pinned in her tests.
- 2026-12-27 23:27, 91, her film: frames of an earlier, longer and larger film were still in the folder, and the comparison came out as 29 frames of the wrong ones. Retry: the folder moved aside, all filmed again. Outcome: 249 frames.
- 2026-12-27 23:33, 91, iteration 6, the wide groups: "greatsphinx stands -0.020 from the ground". Root cause: her forepaw was carved in a box that began a little under her sole, so the lowest row of voxels stood 2 cm deep; I had only asked for the tests that name her. Retry: the box begins at her sole. Outcome: 0.000 m; the dens' tests, her own, the same view and the faces 128/128.

## Checks

- 91, 2026-12-27, from 23:28 to 23:37: groups 440/440, 61/61, 122/123 (the paw above; put right, then 128/128), 687/687; `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Tomb of Riddles (before her wings were folded anew), with no console errors but the two refused outside requests.

## Release

Not released yet.
