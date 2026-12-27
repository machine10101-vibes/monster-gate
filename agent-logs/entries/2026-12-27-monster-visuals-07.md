# Monster visuals, the seventh ten (61 to 70 of the owner's checklist)

Started 2026-12-27. Branch `claude/monster-visuals-07-179831261020751`, on top of the sixth ten (`2026-12-26-monster-visuals-06.md`). The
same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before and
after pictures sent to the owner. They go live once all ten are done.

## 61. Bellwarden, the Drowned Belfry (`src/entities/bellwardenForm.js`, `bellwarden.js`, `crabLegs.js`)

- Body: 133528 triangles (the budget is 165000); there is one of it. A hermit crab in crimson and bone, the Shellscuttlers' great elder, with the top of a drowned church on its back: a rose window
  that burns sea-green over the door it lives behind, lancets down three sides between stepped buttresses, an open belfry with one corner fallen away, a slate spire that has lost its point and shows its
  timbers, a fish for a weathervane, pinnacles, gargoyles, weed at the eaves, barnacles and coral. The great bell can be seen through the arches, green with its old metal bright where it
  has been rung. One claw is a warted crusher with a broken fetter on it, the other a long pair of shears. As tall and as wide as it was.
- Movement: it turns its side to where it is going and goes there on three nails and three, the tower rocking a beat behind; the bell hangs plumb whatever the tower does, and the anchor swings on its
  chain. Each of World 1's five attacks and the Drowned Bells has its own poses: the crusher from over its head to the floor; once right round with both claws out for the sweep; reared up and dropped for
  the toll, the bell at the end of its swing as it lands; low behind both claws for the surge; shut in its church and out of the door for the spray; both claws, twice, for the special. Struck, it flinches.
  Alone it shuts itself in and peeps out, wipes its eyes, rings its bell, hauls its church about or eats. Its windows brighten as a blow gathers.
- Death: the legs give and the church comes down on its own foot; it sways, and goes over on its side with the crab in it; the bell tolls twice, the legs draw in, and the lights go out.
- Damage, timing, reach and marked ground are as they were.
- `crabLegs.js`: the legs that it and the Shellscuttler share. `bellwardenModel.js` is gone.
- Tests: `bellwarden-model` (9, new); it is in `monster-steps` and `monster-same-view`; `den-monsters` looks at its new joints.
- Pull request #761 (open, not mine) details the old models in `bellwardenModel.js`, which no longer exists.

## 62. The Thornling (`src/entities/thornlingForm.js`, `thornling.js`, `briarPaint.js`)

- Body: 36426 triangles (the budget is 38000). A cage of red-thorned canes with a glowing seed burning inside it, the mask of a mantis with amber eyes on a stalk, thorn mandibles, leafy feelers, two
  serrated scythes for forelegs, a curled fern for a tail and a rose in bloom on its back: crimson, blush or dusk, by its number on World 1, so everyone sees the same one.
- Movement: it goes on six canes, three and three, its face held still on the hunter. World 1 now shows three attacks where it showed one: the head shoots out and snaps; it rears with both scythes folded, opens them
  and brings them down; or the rose clenches to a bud, the seed goes white, and it bursts open at the hunter. Struck, the rose snaps shut. Alone it folds up into a rose bush, draws a scythe through its
  jaws, rocks as a mantis does, or shakes its leaves off.
- Death: its forelegs go, then the rest, sliding out until it lies flat; the seed gutters out, it withers, and the petals come down round it.
- Damage, timing and reach are as they were. Its codex entry (`src/data/catalog.js`) tells of the rose and the scythes: World 1 has to be deployed with the ten.
- `footfall.js`: a leg may hang from a `swivel` that turns to face its foot. Only the Thornling's do.
- `briarPaint.js` is for Velthra too. The old Thornling is out of `velthraModel.js`.
- Tests: `thornling-model` (6, new); it is in `monster-steps`, `monster-same-view` and `den-monsters`. `agent-logs/den-looks` can photograph the Briarheart Hollow.

## 63. Velthra, the Briar Queen (`src/entities/velthraForm.js`, `velthra.js`)

- Body: 178084 triangles (the budget is 180000), 51 pieces; there is one of her. A mantis of elm and bramble: a mask of pale horn with amber eyes under a crown of six crimson roses and a coronet of thorns, a collar of leaves,
  a throat of lapped sleeves over a heart of sap, two serrated scythes of blackthorn, a belly woven of canes with the seeds of her brood glowing through it under plates of bark, a train of roots,
  and four long legs that end in roots. Under the veined leaves on her back are folded two fans of petals with an eye on each. Six more roses on her are in bud.
- Movement: she stalks on two feet or more, rocking, with her face held still on the hunter. Each of World 1's six attacks and the Crossing Scythes has its own poses: the scythes cut across in turn, three times and
  five in her rage, each as it lands; one driven home at the full stretch of her body; both raised over her crown and plunged into the ground while the briars run; her head thrown back, and her wings
  beating the pollen off her crown; up on her wings and down on both scythes; shut like a bud, and flung open; and the special with both great eyes open behind her. Struck, she recoils with her arms up.
  Below half health every bud on her opens and turns blood red, and her wings stand open. Alone she cleans a scythe in her jaws, sways as a branch does, shows her wings, bends round to her brood, or puts
  her face to the ground.
- Death: she rears with her wings open, her forelegs go and she comes down over them, her legs draw in as a dead insect's do, the seeds gutter out and she withers.
- Damage, timing, reach and marked ground are as they were. Her codex entry (`src/data/catalog.js`) tells of the seeds and the wings.
- `velthraAI.js` has her solo brain and what bursts out round her; how she is posed is no longer in it. `velthraModel.js` is gone.
- Tests: `velthra-model` (12, new); she is in `monster-steps`, `monster-same-view` and `den-monsters`.

## Failures and retries

- 2026-12-27 01:11, 61, iteration 1, `shellscuttler-model` after its legs were moved to `crabLegs.js`. Exact error: "cos is not defined" (5 of 6). Root cause: a name still used was
  taken out of the file's list. Retry: put back. Outcome: 6/6.
- 2026-12-27 01:13, 61, iteration 1, film of the Drowned Bells. Exact error: "TypeError: Cannot read properties of undefined (reading 'forEach')". Root cause: `bossSpecialPoses.js` still moved the old
  claws. Retry: only the shudder of the tower is left there. Outcome: filmed.
- 2026-12-27 01:16, 61, iteration 2, measured. The crusher went 1.3 m into the floor as it struck, nails 0.6 m as it whirled or drew its legs in, and a nail jumped 4 m when it set off on a turn. Root causes:
  the claw swings round its shoulder with nothing to stop it; two poses of the legs were mixed; its nails are set so wide that its body turned faster than they could follow. Retry: a claw stops
  at the floor, the legs have one pose at a time, and it steps quicker and swings its side round slower. Outcome: the claw right; the legs worse (3 m), as a turn was mixed angle by angle.
- 2026-12-27 01:18, 61, iteration 3, measured. Retry: mixed as whole turns. Outcome: nothing more than 0.13 m under the floor, and no nail slides at 0.6 to 4 m/s, straight or turning.
- 2026-12-27 01:19, 61, iteration 3, its tests. Exact errors: "does not provide an export named 'bossSpecialOf'"; "the tower stands on the ground, upright (0.952, 0.05 m)"; "'shuts' !== 'rings'"; "it stands on
  its own foot". Root causes: a name I guessed; the test looked when it was already coming out; the two that were compared had stood there for different times; as it died the tower was held 0.5 m
  up by its claws. Retry: the right name; the test looks while it is shut in and gives both the same time; the claws are laid on the floor. Outcome: 8 of 9.
- 2026-12-27 01:20, 61, iteration 4, its tests. Exact error: "it lies -1.67 m from the ground". Root cause: the legs it falls on went through the floor. Retry: they are drawn in before it as it goes over.
  Outcome: legs clear.
- 2026-12-27 01:22, 61, iteration 5, the four test groups. Exact errors: "it lies -0.15 m from the ground"; "it lies at -0.323 m". Root causes: an arm, the anchor and the weed went a little into the floor. Retry: each
  is kept off it. Outcome: once more "it lies 0.12 m from the ground", the arm held up a little too high; put right, 9/9 and 3/3.
- 2026-12-27 01:27, 61, the last pictures. They showed it shut in its church. Root cause: they were taken while it was left alone. Retry: standing ready to fight. Outcome: taken.
- 2026-12-27 01:38, 62, iteration 1, first pictures. The seed could not be seen for the canes, the thorns and the rose were pink, and a frond hung in the air. Retry: thinner canes, a bigger seed, darker reds, the fern
  rolled the other way. Outcome: right.
- 2026-12-27 01:43, 62, iteration 1, films. Two of its attacks looked the same, and it died standing on its own legs and jaws. Root causes: it had no entry in the table of World 1's attack looks
  (`serverAnim.js`); its legs were counted among what held it up. Retry: three looks; its body is laid down first and the legs after. Outcome: right, once the legs slid out flat (01:45).
- 2026-12-27 01:45, 62, iteration 2, film of its habits. As a rose bush it stood on its jaws. Retry: its chin is held off the ground. Outcome: its cage is 0.01 m from the ground.
- 2026-12-27 01:47, 62, iteration 2, its tests. Exact errors: "thornling stands -0.016 from the ground"; "blow 1 goes -0.20 m into the floor"; "it is 1.51 m high"; "windup: -0.187 m". Root causes: the points of its feet
  were longer than was written down; reared up, a hind foot is level with its hip, so the least error to the side swung the leg right round, and it lunged further than its hind legs reach; its feelers
  stood up when it was dead. Retry: the foot's height; a hip that turns to face the foot (`swivel`); it rears higher and lunges less; the feelers wilt. Outcome: nothing more than 0.01 m under the floor.
- 2026-12-27 01:49 to 01:53, 62, iteration 3, its tests. Exact errors: "a petal is 0.14 m up"; "it goes -0.14 m into the floor"; "it is 1.31 m high". Root causes: the test took the ground to be at 0, and a body
  never lies lower than the water (0.1 m); falling petals turned with the body they fell from; one feeler still stood. Retry: measured from where it lies; the petals turn by the level of the
  ground; the feelers droop further. Outcome: 6/6.
- 2026-12-27 02:03, 63, before pictures. Exact error: "page.evaluate: TypeError: Cannot read properties of null (reading 'wind')". Root cause: the films were asked for with spaces between them, and the studio takes commas.
  Retry: commas. Outcome: filmed.
- 2026-12-27 02:15 to 02:23, 63, iteration 1, pictures. The angry roses were coral, and the calm ones pink where the codex says blood-red. Root cause: the game's tone mapping lightens red. Retry: much darker dyes. Outcome: crimson, and
  blood red.
- 2026-12-27 02:18, 63, iteration 1, her tests. Exact errors: "a scythe is folded in front of her"; "she rises from 7.4 to 8.0 m"; "she puts her face near the ground". Root causes: the test's own limits, and it wound the angry
  queen up for as long as a calm one, which World 1 does not. Retry: her own shorter windup. Outcome: 12/12.
- 2026-12-27 02:21, 63, iteration 2, the four test groups. Exact error: "Expected values to be strictly equal: 'scents' !== 'cleans'", in one run of two. Root cause: a new monster begins at a random moment of its first three
  seconds, so two in one test were compared at different times; the game itself goes by World 1's clock. Retry: the test starts both at 0, and so does Bellwarden's, which had the same fault. Outcome: 12/12
  three times over, 9/9.

## Checks

- 61, 2026-12-27 01:32: four groups 220/220 (every monster's model test), 231/231, 64/64, 166/166 (every monster's walk); `npm run build` passes; seen beside an orc, in the codex and the portrait,
  enraged, and its den photographed with no console errors. The full suite and the smoke check are due with the ten.
- 62, 2026-12-27 01:59: four groups 218/218 (every monster's model test), 232/232, 65/65, 169/169 (every monster's walk); `npm run build` passes; no foot slides at 0.8 to 4.2 m/s, straight or turning; seen beside an orc,
  in the codex and the portrait, and in the Briarheart Hollow with no console errors.
- 63, 2026-12-27 02:21: four groups 239/240 (the test above; 12/12 once put right), 232/232, 66/66, 172/172 (every monster's walk); after the last colours and the codex text, her own, the den's, the codex's and the budgets' tests 51/51;
  `npm run build` passes; no foot slides at 1.2 to 4.2 m/s, straight or turning; seen beside an orc, in the codex and the portrait, enraged, and in the Briarheart Hollow with no console errors.

## Release

Not released yet.
