# Monster visuals, the ninth ten (81 to 90 of the owner's checklist)

Started 2026-12-27. Branch `claude/monster-visuals-09-17983729392283`, on top of the eighth ten (`2026-12-27-monster-visuals-08.md`). The
same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before and
after pictures sent to the owner. They go live once all ten are done.

## 81. Skorr, the Furnace Warden (`src/entities/furnaceWardenForm.js`, `furnaceWarden.js`)

- Body: 81396 triangles in 49 meshes (budget 105000), in place of a stiff doll with a lantern for a head. He is a furnace that got up: a barrel of a body bound in riveted iron hoops, a door in his belly with a grate and the fire behind it, a helm like a boiler with a chimney on it, two flues on his back, a brazier of
  burning coals on each anvil of a shoulder, crusted rock in every gap of the iron, clawed iron feet. The maul is a bundle of basalt columns hooped with iron, with the melt between them.
- Movement: the cinderkin's rig, heavy from foot to foot. The side blow goes round at the end of one arm; the overhead goes up in one hand and comes down with both on the haft. The door in his belly, the fire in his shoulders and the light in his seams answer each blow. The maul is carried out to his right, up and forward, clear of his face.
- Alone: he opens the door in his belly and looks to his fire, knocks the maul with his knuckles to hear if it rings true, clears his flues, and stamps the clinker off his foot.
- Death: the hoops burst off him first, then the door, the maul and the arms; what is left sits down and goes out.
- Damage, timing, reach and marked lines are as they were. New codex text (`src/data/catalog.js`): World 1 has to be deployed with the ten. His name hangs 0.2 m higher (`plateY`, `src/entities/pirateAI.js`), clear of his chimney.
- The old builder, its head and its colours are gone from `cinderModel.js` and `giantModel.js`; what the last two of the cinderkin still use stays until their turn.
- Tests: new `furnace-warden-model` (8: his body, the maul clear of his face, his walk, both blows, his habits, his hurt, his death); `weapon-grips` watches his habits; he is in `monster-steps`, `monster-same-view` and the no-dice list of `den-monsters`.

## 82. Ashara, the Flamecaller (`src/entities/flamecallerForm.js`, `flamecaller.js`)

- Body: 66078 triangles in 57 meshes (budget 88000), in place of a broad doll in a short skirt with a torch before its face. A tall, narrow queen of black glass: a bodice of scales, a collar of glass splinters, a polished face with long burning eyes, a crown of seven blades with a flame on each, hair of fire down her back, a pleated gown of ash
  that burns at the hem with plates of glass and letters of fire down the front of it, two wings of ash. The brand is taller than she is, with four claws; over her left palm a white sun turns in a ring.
- Movement: she walks with the brand planted on the floor. The seven flames play a tune, one note after another, on World 1's clock, so everyone sees the same note. Two throws: the sun taken up in the claws and slung, both hands on the haft; or brought to her lips and sung away through the ring. Then she tips the brand over her palm, a drop
  of fire falls into the empty ring, and it is a sun. What flies is that sun (`src/entities/hurledStone.js`).
- She only ever had one throw to show, as nothing told the game that she had two; now it does (`STROKES` in `src/entities/serverAnim.js`).
- Alone: sings with her arms wide and the sun over her head, lights with a fingertip the flame that has gone out, draws a line of fire on the floor with the foot of the brand, holds the sun up in the claws to look about her.
- Death: the seven go out one by one, all she wears burns away, and the dark glass that is left stands a moment and breaks.
- Damage, timing, reach and marked lines are as they were. New codex text: World 1 has to be deployed with the ten. Her name hangs at 7.1 m (was 6.0): she is 7.4 m to the tips of her flames.
- The old builder, head and brand are gone from `cinderModel.js` and `giantModel.js`.
- Tests: new `flamecaller-model` (9); she is in `monster-steps`, `monster-same-view` and the no-dice list of `den-monsters`.

## Failures and retries

- 2026-12-27 16:20, 81, iteration 1, first pictures: the iron as pale as the old one's, a long apron that hid his short legs, the vents and shoulders all alight, no eyes to be seen. Root causes: the iron's ramp began too light; heat the same all over. Retry: longer legs, blacker iron, a short apron, calmer vents, slit eyes. Outcome: reads at once.
- 2026-12-27 16:21 to 16:24, 81, iteration 2, solving the overhead blow with both hands on the haft from top to bottom: cost 3.5 to 4.4, the left hand 0.29 m off, the arm through his chest. Root cause: his arms are too short to reach round that barrel over his head. Retry: up in one hand, and the left takes hold on the way down. Outcome: cost 0.94, the hand 0.06 off.
- 2026-12-27 16:25, 81, iteration 3, his films: the maul hung before his face. Retry: solved again, out to his right. That put it out of reach of his left fist in the knocking habit; it has a pose of its own now, with the maul held before him (16:27).
- 2026-12-27 16:26 to 16:27, 81, iteration 4: the foot he stamps with never left the floor. Root cause: a standing foot is held down by `footfall.js` whatever the pose says. Retry: the habit says that the foot is held (`walk.legs[0].held`). Outcome: the foot goes up and comes down.
- 2026-12-27 16:28, 81, iteration 5, the tests that build him: five fail with "both is not defined". Root cause: I took an import out of `cinderModel.js` that was only used through a spread, which my search for unused names does not see. Also "furnacewarden stands -0.013 from the ground" and "recover: -0.100 m". Root cause: his soles are carved 0.3 of a unit deeper than I had written, and
  changing that one number alone moves nothing. Retry: the import back; his hip raised with the sole. Outcome: 16/16 (den monsters) and his walk 3/3 at 16:31.
- 2026-12-27 16:33, 81, iteration 6, his own tests, 6 of 8. Root causes, both mine: the heart of the fire has a crust of rock on it too; the door goes along as he leans back, so its place in the world is not a fixed one. Retry: the test looks at what each is made of and hung from. Outcome: 8/8.
- 2026-12-27 16:47, 82, iteration 1, first build: 67 meshes, and a boss may have fewer than 60. Root cause: fire and glass in one piece make two meshes. Retry: legs and feet of plain glass, the two locks one piece, later the plates before the gown one with it. Outcome: 57.
- 2026-12-27 16:48 to 16:50, 82, iteration 2, first pictures: wings nearly all orange, the plates hidden in the gown, a big smeared mouth, the claws of the brand before her face. Retry: strips that burn at their ends only, plates that follow the gown, thin lips, the brand 7 units longer. Outcome: clear, but for the mouth (iteration 6).
- 2026-12-27 16:52, 82, iteration 3, her own tests, 7 of 9: "78 of 1417 looks at the gown meet a thigh" running; "1 !== 2" throws. Root causes: the gown began to give way to her legs too far down; she was missing from `STROKES`. Retry: six, then four ways of hanging the gown measured. Outcome: 12 to 15 of about 1385 running, 1 to 4 of 1415 walking. The first of
  them, pushed forward for good, covered her best but slid off to the front in the film.
- 2026-12-27 16:55, 82, iteration 4: `weapon-grips` failed, "flamecaller idle: up 0.90", as she bends to draw her line, and "up 1.00, forward 0.01" in the list of those who carry a blade in guard, where I had put her by mistake. Retry: the line begins with the brand nearer upright; she is out of that list. Outcome: 61/61 for that group.
- 2026-12-27 16:55 to 17:00, 82, iteration 5: the slung sun left from 2 m to her side. Root cause: the two ends of the sling were solved each by itself, and the way between them doubled back on itself. Retry: the whole swing solved as one path. Outcome: one arc, cost 14.96 to 1.38; the sun leaves from before her.
- 2026-12-27 17:01 to 17:03, 82, iteration 6, final pictures: a muddy face, and the brand across it. Retry: a polished, paler face, dark lips, the brand further out to her right. Outcome: reads at once; 9/9.

## Checks

- 81, 2026-12-27, from 16:33 to 16:39: groups 261/261, 61/61, 112/112, 677/677; `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Emberdeep, idle and coming on, with no console errors but the two refused outside requests. After that only the height of his name was changed.
- 82, 2026-12-27, from 17:06 to 17:12: groups 273/273, 61/61, 113/113, 677/677; `npm run build` passes; seen beside an orc, in the codex and the portrait, and in the Emberdeep, idle and throwing, with no console errors but the two refused outside requests.

## Release

Not released yet.
