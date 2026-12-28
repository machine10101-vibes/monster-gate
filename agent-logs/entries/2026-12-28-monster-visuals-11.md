# Monster visuals, the eleventh ten (101 to 110 of the owner's checklist)

Started 2026-12-28. Branch `claude/monster-visuals-11-179843125422108`, on top of the tenth ten (`2026-12-27-monster-visuals-10.md`). The
same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before and
after pictures sent to the owner. They go live once all ten are done.

## 101. Doctor Malachai Thorne (`src/entities/doctorThorneForm.js`, `doctorThorne.js`)

- Body: about 90,000 triangles in 53 meshes (budget 94,000), in place of his part of `courtModel.js`, which is gone. A mask of waxed leather with a beak as long as his arm, stitched, tipped in silver, and two round green glasses; a tall hat with a wide brim, a sprig of flowers in the band and a prescription; a waxed coat with a short cape, an apron that has seen work, phials on a strap; on his back a copper still in a frame, with a chimney that smokes and five flasks on arms that stand out behind his hat; a bow saw as long as he is tall; and up his left sleeve, a leech.
- Movement: he goes like a heron, his beak before him, and looks at you with one glass and then with the other. The still sways and the phials knock.
- Blows: he has the black flask off the strap, shakes it by his ear, and throws it over his arm; for Miasma he takes himself by the beak, breathes in, and breathes it out from one side round to the other; the saw goes across before him at a waist's height and back again, because that is how a saw works; the leech goes out of his sleeve the length of the lance, has hold, and drinks on the way home; for the cruel medicine he bows, and the five go up off his back and come down on the five marks.
- Below half his health one of the glasses breaks, and there is an eye behind it, crying.
- Alone: he reads a letter; he holds a phial up to the light and shakes his head at it; he puts his arm up and the leech comes out and has a look at him.
- Death: he takes off his hat, and then the mask. There is an old man in it. He reads his letter once more, lies down, and what is left in the still runs out over the floor; and flowers come up out of it, all round him.
- Damage, timing, reach and marked ground are as they were. New codex text (`src/data/greatBestiary.js`): World 1 has to be deployed with the ten. New face for the Group Finder.
- Tests: new `doctor-thorne-model` (10); he is in `monster-steps`, `monster-same-view`, the budgets and the no-dice list of `den-monsters`, and in `weapon-grips` by a rule of his own: the saw up at his side whatever the other hand is doing, and up for a hunter.

## 102. Old Patchwork, the Stitched Giant (`src/entities/patchworkForm.js`, `patchwork.js`)

- Body: about 73,000 triangles in 47 meshes (budget 76,000), in place of his part of `courtModel.js`, which is gone. There are three in it, and you can tell them apart: a ruddy blacksmith (the right of his chest and face, and one huge arm with an anchor on it, held on with an iron ring), a pale dancing-master (half a waxed moustache, a brass button for an eye, a long thin arm in a lace cuff, a bare foot in a bandage with the label still on its toe), and a good part of a chestnut cart horse (a leg with a hock, white feather and a shod hoof, an ear, a tail, and the mane down his back). A horse collar whose hames are two copper rods on china; a copper porthole with his heart in it; ticking breeches; a hospital sheet and a rope; and on his back the oak table he was made on.
- Movement: they have never walked anywhere together. The hoof is picked up high and put down hard, the bare foot is brought after it, and the rest of him rolls from the one to the other. His heart goes, twice and a wait, and his light with it; now and then it walks up between the rods.
- Blows: the big fist goes up over his head with the hoof, and both come down, and it runs out over the floor from under it; the haymaker is one long low swing that takes him round after it; for the Galvanic Burst every loose nail in the room gets up off the floor and goes round him, and then it goes out along the floor by the six marked lines and nowhere else; he has the table off his back, over his head and away, over and over, flat on its back in the middle of its ring, and the rods fetch it home, with a clang; for the Heartquake he hits himself on the heart, lub, dub, and the hoof comes down with the third, and it goes out in a ring.
- Below half his health the button hangs on its thread and there is an eye behind it; the thin arm is only just on, with light in the gap; the stitches hang, and the rods do not stop.
- Alone: he looks at one hand, and at the other, and tries them palm to palm; his heart stops, and he thumps it till it goes; the leg paws the ground by itself, and he pats it till it is quiet.
- Death: it all goes out of the rods; the table stands behind him; he sits down against it, looks at the one hand and the other, and holds the one with the other; his heart goes slower, and stops. Then there are three of them again: a horse of light is off at a gallop round him and away, the second goes up in three-time and the third straight up.
- Damage, timing, reach and marked ground are as they were. New codex text (`src/data/greatBestiary.js`): World 1 has to be deployed with the ten. New face for the Group Finder.
- Tests: new `patchwork-model` (11); he is in `monster-steps`, `monster-same-view`, and the budgets and the no-dice list of `den-monsters`. He holds no weapon, so there is nothing of his for `weapon-grips`.

## Failures and retries

All times UTC; the task is this one, the number the monster.

- 2026-12-28 04:20 to 04:32, 101, iteration 1, his arms: turned straight from one pose into the next, the saw went over and through his hat between the two. Root cause: the two sets of arm angles lie far apart, and the way between them is not the way of an arm. Retry: a middle pose is solved too, close to both, and he goes through all three. Outcome: it clears his hat, beak and coat all the way.
- 2026-12-28 04:32 to 04:36, 101, iteration 2, his own tests: 6 of 10. Two faults of the tests' own (a field's name, and the leech measured before it was out) and one of the test field; and in his end he hung about 2 m over the floor. Root cause: only what goes under the floor is lifted, nothing brings a body down. Retry: he comes down as he kneels. Outcome: 10 of 10.
- 2026-12-28 04:36, 101, iteration 3, the other bosses' tests: "links is not defined", for Old Patchwork. Root cause: I had taken an import out of `courtModel.js` that a script of mine called unused, and it is used in a form the script does not read. Retry: put back. Outcome: the great bosses' tests pass.
- 2026-12-28 04:38 to 04:41, 101, iteration 4, first films: the mask's lower beak stayed on the old man's face when the mask came off. Root cause: `buildMan` hangs any piece called `jaw` on the head itself. Retry: the piece has another name. Also a leech like a fireball (solid colours now), flowers as large as his head (smaller, and more), and a still that showed its plain back (it turns round as it stands). Outcome: his end reads.
- 2026-12-28 04:39, 101, the studio: "Port 4390 is already in use", two runs on one port. Retry: a port each. Outcome: filmed.
- 2026-12-28 04:42, 101, iteration 5, his letter and his phial close by: the leech was looking out of the same sleeve and got in the way of both. Retry: it draws in while that hand has something in it. Outcome: seen again, clear.
- 2026-12-28 06:20, 101, main merged into the branch: both sides had `2026-12-27-monster-visuals-10.md` and `weapon-grips.test.js`. Root cause: the tenth ten went into main as one commit. Retry: main's, which holds all of the branch's. Outcome: no marks of a conflict left.
- 2026-12-28 06:35 to 06:37, 102, iteration 1, first pictures: the collar hid the window with his heart in it, the sheet hid his legs, and as built one shin and the tail were under the floor. Root cause: drawn piece by piece, not one over another. Retry: a longer waist and legs, the collar higher, the hem and the tail shorter. Outcome: the lowest of him as built is the hoof, 8 mm under.
- 2026-12-28 06:38 to 06:41, 102, iteration 2, films close by: his skin, the collar and the coat were too much of one brown; the pawing leg did not leave the floor; the hand did not reach the leg but went round behind him. Root cause: three ramps too near each other; a foot is only carried by the pose in a blow unless it is told so (`held`); and the elbow was given the wrong side to go to. Retry: paler skin, black leather, redder horse; `held` for that leg while it paws; the elbow outward. Outcome: seen, all three.
- 2026-12-28 06:42, 102, iteration 3, his old body taken out of `courtModel.js`: "faceShapes is not defined", for Lady Evaine. The same fault as Doctor Thorne's `links` above: my script did not read a name after three dots. Retry: put back, and the script reads those now. Outcome: she and the Duke are built as before, and it reports nothing unused.
- 2026-12-28 06:43 to 06:44, 102, iteration 4, his own tests: 8 of 11. Two were the tests' own measures; the third was not: his fist came down 1.6 m short of the middle of the ring it is marked with. Root cause: he struck from where he stood. Retry: he steps into it with the hoof. Outcome: 0.7 m short, 11 of 11; his knee went 0.3 m into the floor at first, and he does not go down so far now.
- 2026-12-28 06:44 to 06:45, 102, iteration 5, `monster-steps`: "galvanic: -0.257 m". Root cause: a nail getting up turned about its middle, and its point went through the floor. Retry: it gets up on its point. Outcome: passes.

## Checks

- 101, 2026-12-28 06:20 to 06:27, on top of main at `2b03e4c6`: groups 590/590, 67/67, 133/133, 688/688; `npm run build` passes; seen beside an orc, in the codex and the portrait, at a third of his health, and in Castle Hollowmere's Infirmary, standing and at his Miasma, with no console errors but the two refused outside requests.
- 102, 2026-12-28 06:48 to 06:55, same base: groups 603/603, 67/67, 134/134, 688/688; `npm run build` passes; seen beside an orc, in the codex and the portrait, below half his health, and in Castle Hollowmere's Stitchery, standing and fighting, with no console errors but the two refused outside requests.

## Release

Not released yet.
